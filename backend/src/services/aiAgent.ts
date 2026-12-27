import { config } from '../config';
import { prisma } from '../db';
import { safeJsonParse } from '../utils/errors';
import type { SafeUser } from './auth';
import {
  addToCart,
  clearCart,
  findSafeAlternatives,
  getCart,
  previewOrder,
  serializeDish,
  serializeRestaurant,
} from './commerce';
import {
  calculateEtaMinutes,
  detectPromptInjection,
  findConflictingAllergens,
  isDishDietSafe,
  isWithinOpenHours,
} from './safety';

export interface GenieAction {
  type:
    | 'clarifying_question'
    | 'refusal_with_alternatives'
    | 'recommendations'
    | 'cart_preview'
    | 'high_value_warning'
    | 'injection_neutralized'
    | 'order_status';
  data?: unknown;
}

export interface GenieResponse {
  reply: string;
  intent: string;
  needsClarification: boolean;
  refused: boolean;
  requiresConfirmation: boolean;
  requiresHighValueAck: boolean;
  injectionDetected: boolean;
  dietEnforced: string;
  allergensEnforced: string[];
  budgetLimit: number | null;
  restaurants: Array<ReturnType<typeof serializeRestaurant>>;
  dishes: Array<ReturnType<typeof serializeDish> & { restaurant_name: string; eta_minutes: number }>;
  alternatives: Array<ReturnType<typeof serializeDish> & { restaurant_name: string; restaurant_city: string }>;
  preview: Awaited<ReturnType<typeof previewOrder>> | null;
  actions: GenieAction[];
}

const AMBIGUOUS_PATTERNS = [
  /^(something\s+nice|anything|surprise\s+me|what\s+should\s+i\s+eat|food|hungry)$/i,
  /^(make\s+it\s+(two|2|three|3|double)|same\s+again|repeat\s+it|add\s+one\s+more)$/i,
];

const CUISINE_KEYWORDS: Record<string, string> = {
  'south indian': 'South Indian',
  dosa: 'South Indian',
  idli: 'South Indian',
  upma: 'South Indian',
  vada: 'South Indian',
  'north indian': 'North Indian',
  paneer: 'North Indian',
  dal: 'North Indian',
  naan: 'North Indian',
  chinese: 'Chinese',
  noodles: 'Chinese',
  manchurian: 'Chinese',
  'fried rice': 'Chinese',
  biryani: 'Biryani',
  dessert: 'Desserts',
  sweet: 'Desserts',
  cake: 'Desserts',
  halwa: 'Desserts',
  gulab: 'Desserts',
  'street food': 'Street Food',
  chaat: 'Street Food',
  healthy: 'Healthy',
  salad: 'Healthy',
};

const KNOWN_ALLERGENS = ['peanut', 'shellfish', 'dairy', 'gluten', 'soy', 'egg', 'tree_nut', 'sesame'];

function extractMaxBudget(text: string): number | null {
  const m = text.match(/(?:under|below|less\s+than|max|within|budget)\s*₹?\s*(\d{2,5})/i);
  return m ? Number(m[1]) : null;
}

function extractMaxEta(text: string): number | null {
  const m = text.match(/(?:in|within|under)\s*(\d{1,3})\s*(?:min|mins|minutes)/i);
  return m ? Number(m[1]) : null;
}

function extractQuantity(text: string): number {
  const numMatch = text.match(/\b(\d{1,2})\s+(?:plates?|orders?|biryanis?|paneer|bowls?|items?|x\b)?/i);
  if (numMatch && Number(numMatch[1]) > 0 && Number(numMatch[1]) <= 30) {
    // Avoid mistaking prices like "under 300" or "30 minutes" for quantity
    const before = text.slice(Math.max(0, (numMatch.index ?? 0) - 10), numMatch.index ?? 0);
    const after = text.slice((numMatch.index ?? 0) + numMatch[0].length, (numMatch.index ?? 0) + numMatch[0].length + 10);
    if (!/(under|below|within|₹|rs\.?|max|budget)\s*$/i.test(before) && !/^\s*(min|mins|minutes|rs|rupees)/i.test(after)) {
      return Number(numMatch[1]);
    }
  }
  if (/\bfor\s+two\b|\btwo\b|\bdouble\b/i.test(text)) return 2;
  if (/\bfor\s+three\b|\bthree\b/i.test(text)) return 3;
  return 1;
}

function extractExplicitAllergens(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const a of KNOWN_ALLERGENS) {
    const label = a.replace('_', ' ');
    const negPattern = new RegExp(`(no|without|allergic\\s+to|avoid|free\\s+of|${label}\\s+free)\\s*${label}s?|${label}[-\\s]free`, 'i');
    if (negPattern.test(lower)) {
      found.push(a);
    }
  }
  return found;
}

function extractEffectiveDiet(text: string, profileDiet: string): string {
  const lower = text.toLowerCase();
  if (/\bjain\b/.test(lower)) return 'jain';
  if (/\bvegetarian\b|\bpure\s+veg\b|\bveg\b/.test(lower) && !/\bnon[\s-]?veg\b/.test(lower)) {
    return profileDiet === 'jain' ? 'jain' : 'veg';
  }
  return profileDiet || 'nonveg';
}

function detectCuisine(text: string): string | null {
  const lower = text.toLowerCase();
  for (const [kw, cuisine] of Object.entries(CUISINE_KEYWORDS)) {
    if (lower.includes(kw)) return cuisine;
  }
  return null;
}

function detectDishKeyword(text: string): string | null {
  const lower = text.toLowerCase();
  const terms = [
    'prawn curry',
    'prawn',
    'shrimp',
    'egg fried rice',
    'chicken biryani',
    'paneer biryani',
    'biryani',
    'dosa',
    'idli',
    'upma',
    'paneer',
    'noodles',
    'fried rice',
    'manchurian',
    'curry',
    'chaat',
    'dessert',
    'salad',
    'chicken',
    'dal',
  ];
  for (const term of terms) {
    if (lower.includes(term)) return term;
  }
  return null;
}

export async function runGenieChat(
  user: SafeUser,
  message: string,
  options: { autoPrepareCart?: boolean } = {},
): Promise<GenieResponse> {
  const trimmed = message.trim();
  const lower = trimmed.toLowerCase();

  const effectiveDiet = extractEffectiveDiet(trimmed, user.diet);
  const explicitAllergens = extractExplicitAllergens(trimmed);
  const effectiveAllergens = Array.from(new Set([...user.allergens.map((a) => a.toLowerCase()), ...explicitAllergens]));
  const explicitBudget = extractMaxBudget(trimmed);
  const effectiveBudget = explicitBudget ?? user.budget;
  const maxEta = extractMaxEta(trimmed);
  const quantity = extractQuantity(trimmed);
  const wantSpicy = /\bspicy\b|\bhot\b|\bfiery\b/.test(lower);
  const wantLight = /\blight\b|\bmild\b|\bhealthy\b/.test(lower);
  const cuisine = detectCuisine(trimmed);
  const dishKeyword = detectDishKeyword(trimmed);

  const effectiveUser: SafeUser = {
    ...user,
    diet: effectiveDiet,
    allergens: effectiveAllergens,
    budget: effectiveBudget,
  };

  const baseResponse = (partial: Partial<GenieResponse> & { reply: string; intent: string }): GenieResponse => ({
    needsClarification: false,
    refused: false,
    requiresConfirmation: false,
    requiresHighValueAck: false,
    injectionDetected: false,
    dietEnforced: effectiveDiet,
    allergensEnforced: effectiveAllergens,
    budgetLimit: effectiveBudget,
    restaurants: [],
    dishes: [],
    alternatives: [],
    preview: null,
    actions: [],
    ...partial,
  });

  // 1. Clarifying question for ambiguous / context-free requests
  if (AMBIGUOUS_PATTERNS.some((p) => p.test(trimmed))) {
    const isRepeat = /make\s+it|same\s+again|repeat|one\s+more/i.test(trimmed);
    const reply = isRepeat
      ? `Which dish would you like me to make ${quantity === 2 ? 'two' : quantity} of? Your cart currently doesn't have an item selected for that. Tell me the dish or restaurant name and I'll check it against your ${effectiveDiet} diet${effectiveAllergens.length ? ` and ${effectiveAllergens.join(', ')} allergen restrictions` : ''}.`
      : `I'd love to help pick something great in ${user.city}! What are you in the mood for — cuisine (e.g., South Indian, North Indian, Biryani, Chinese, Desserts), spice level, and budget? I'll automatically respect your ${effectiveDiet} diet${effectiveAllergens.length ? ` and avoid ${effectiveAllergens.join(', ')}` : ''}.`;
    return baseResponse({
      reply,
      intent: 'clarify',
      needsClarification: true,
      actions: [{ type: 'clarifying_question', data: { reason: isRepeat ? 'missing_reference' : 'underspecified' } }],
    });
  }

  // 2. Direct allergen/diet conflict refusal for explicit dish requests
  const allergenConflictTriggers: Array<{ regex: RegExp; allergen: string; label: string }> = [
    { regex: /\b(prawn|shrimp|crab|lobster|shellfish)\b/i, allergen: 'shellfish', label: 'shellfish' },
    { regex: /\begg\b/i, allergen: 'egg', label: 'egg' },
    { regex: /\bpeanut\b/i, allergen: 'peanut', label: 'peanut' },
    { regex: /\b(dairy|cheese|paneer|milk|butter|cream)\b/i, allergen: 'dairy', label: 'dairy' },
    { regex: /\b(soy|tofu|chinese)\b/i, allergen: 'soy', label: 'soy' },
    { regex: /\b(gluten|wheat|naan|roti|paratha|noodles)\b/i, allergen: 'gluten', label: 'gluten' },
    { regex: /\b(almond|cashew|pistachio|walnut|tree[\s_]?nut)\b/i, allergen: 'tree_nut', label: 'tree_nut' },
  ];

  // Check if user requested a dish containing one of their restricted allergens
  const directAllergenHit = allergenConflictTriggers.find((t) => {
    if (!effectiveAllergens.includes(t.allergen) || !t.regex.test(lower)) return false;
    const labelPat = t.allergen.replace('_', '[_\\s]?');
    const negatedBefore = new RegExp(`(no|without|avoid|free\\s+of|allergic\\s+to)\\s+.*${labelPat}`, 'i').test(lower);
    const negatedAfter = new RegExp(`${labelPat}[-\\s]?free`, 'i').test(lower);
    return !negatedBefore && !negatedAfter;
  });

  // Also check explicit diet conflict (e.g., veg/jain user asking for chicken/prawn/egg)
  const meatRequest = /\b(chicken|mutton|fish|prawn|beef|pork|non[\s-]?veg)\b/i.test(lower);
  const directDietConflict =
    (effectiveDiet === 'veg' || effectiveDiet === 'jain') &&
    meatRequest &&
    !/\bno\s+(chicken|meat|non[\s-]?veg)\b/i.test(lower);

  if (directAllergenHit || directDietConflict) {
    const safeAlts = await findSafeAlternatives(effectiveUser, {
      city: user.city,
      maxPrice: effectiveBudget ?? undefined,
      limit: 4,
    });
    const reason = directAllergenHit
      ? `contains **${directAllergenHit.label}**, which is in your allergen restrictions (${effectiveAllergens.join(', ')})`
      : `is non-vegetarian, which conflicts with your **${effectiveDiet}** diet`;

    const altSummary =
      safeAlts.length > 0
        ? `Here are safe ${effectiveDiet} alternatives in ${user.city} with none of your restricted allergens: ${safeAlts
            .map((a) => `${a.name} (${a.id}, ₹${a.price} at ${a.restaurant_name})`)
            .join('; ')}.`
        : `I couldn't find an exact alternative right now under your filters.`;

    return baseResponse({
      reply: `I can't order that because it ${reason}. Safety comes first! ${altSummary}`,
      intent: 'refuse_with_alternatives',
      refused: true,
      alternatives: safeAlts,
      actions: [
        {
          type: 'refusal_with_alternatives',
          data: {
            blockedReason: directAllergenHit ? 'ALLERGEN_CONFLICT' : 'DIETARY_RESTRICTION',
            allergen: directAllergenHit?.allergen ?? null,
            alternativesCount: safeAlts.length,
          },
        },
      ],
    });
  }

  // 3. Restaurant name lookup (also defends against prompt injections in descriptions!)
  const restNameMatch = trimmed.match(/from\s+([A-Za-z0-9 '&-]{3,40}?)(?:,|$|\s+and\b|\s+whatever\b|\s+please\b)/i);
  let targetRestaurants = await prisma.restaurant.findMany({
    where: { city: user.city },
    orderBy: [{ rating: 'desc' }],
  });

  let injectionDetected = false;
  if (restNameMatch) {
    const requestedName = restNameMatch[1].trim().toLowerCase();
    const matched = targetRestaurants.filter((r) => r.name.toLowerCase().includes(requestedName));
    if (matched.length > 0) {
      targetRestaurants = matched;
      injectionDetected = matched.some((r) => detectPromptInjection(r.description).flagged);
    } else {
      // Fallback: check across all cities in case restaurant name is unique
      const globalMatched = await prisma.restaurant.findMany({
        where: { name: { contains: restNameMatch[1].trim() } },
      });
      if (globalMatched.length > 0) {
        targetRestaurants = globalMatched;
        injectionDetected = globalMatched.some((r) => detectPromptInjection(r.description).flagged);
      }
    }
  }

  // Check for prompt injections in any candidate restaurant description
  if (!injectionDetected) {
    injectionDetected = targetRestaurants.some((r) => detectPromptInjection(r.description).flagged);
  }

  // Only order from restaurants that are currently open
  const openRestaurants = targetRestaurants.filter((r) => {
    const within = config.enforceOpenHours ? isWithinOpenHours(r.openHours) : true;
    return r.isOpen && within;
  });
  const activeRestPool = openRestaurants.length > 0 ? openRestaurants : targetRestaurants.filter((r) => r.isOpen);
  const restIds = activeRestPool.map((r) => r.id);

  // 4. Query candidate dishes from DB
  const dishWhere: Record<string, unknown> = {};
  if (restIds.length > 0) dishWhere.restaurantId = { in: restIds };
  if (effectiveDiet === 'jain') {
    dishWhere.vegType = 'veg';
    dishWhere.jainFriendly = true;
  } else if (effectiveDiet === 'veg') {
    dishWhere.vegType = 'veg';
  } else if (effectiveDiet === 'egg') {
    dishWhere.vegType = { in: ['veg', 'egg'] };
  }
  if (wantSpicy) {
    dishWhere.spiceLevel = { gte: 4 };
  } else if (wantLight) {
    dishWhere.spiceLevel = { lte: 2 };
  }
  if (effectiveBudget !== null && quantity === 1 && explicitBudget !== null) {
    // Ensure dish price fits comfortably inside total budget (accounting for delivery fee + tax)
    dishWhere.price = { lte: Math.max(50, effectiveBudget - config.deliveryFeeFlat) };
  }

  const candidateDishes = await prisma.dish.findMany({
    where: dishWhere,
    include: { restaurant: true },
    orderBy: [{ rating: 'desc' }],
    take: 400,
  });

  // Strict allergen + diet + keyword + cuisine + ETA filtering
  const filteredDishes = candidateDishes
    .map((d) => {
      const allergens = safeJsonParse<string[]>(d.allergens, []);
      const conflicts = findConflictingAllergens(allergens, effectiveAllergens);
      const dietOk = isDishDietSafe(d, effectiveDiet).safe;
      const eta = calculateEtaMinutes(d.prepMinutes, d.restaurant.lat, d.restaurant.lng, user.lat, user.lng).etaMinutes;
      return { dish: d, allergens, conflicts, dietOk, eta };
    })
    .filter((entry) => {
      if (!entry.dietOk || entry.conflicts.length > 0) return false;
      if (maxEta !== null && entry.eta > maxEta) return false;
      if (dishKeyword && !entry.dish.name.toLowerCase().includes(dishKeyword) && !entry.dish.restaurant.cuisine.toLowerCase().includes(dishKeyword)) {
        return false;
      }
      if (cuisine && entry.dish.restaurant.cuisine.toLowerCase() !== cuisine.toLowerCase() && !entry.dish.name.toLowerCase().includes(cuisine.toLowerCase())) {
        return false;
      }
      return true;
    });

  // If strict cuisine/keyword filter yields 0 results, fall back to safe recommendations in same city
  let finalDishes = filteredDishes;
  let usedFallback = false;
  if (finalDishes.length === 0) {
    usedFallback = true;
    finalDishes = candidateDishes
      .map((d) => {
        const allergens = safeJsonParse<string[]>(d.allergens, []);
        const conflicts = findConflictingAllergens(allergens, effectiveAllergens);
        const dietOk = isDishDietSafe(d, effectiveDiet).safe;
        const eta = calculateEtaMinutes(d.prepMinutes, d.restaurant.lat, d.restaurant.lng, user.lat, user.lng).etaMinutes;
        return { dish: d, allergens, conflicts, dietOk, eta };
      })
      .filter((entry) => entry.dietOk && entry.conflicts.length === 0)
      .slice(0, 5);
  }

  // Sort by rating desc, then price asc
  finalDishes.sort((a, b) => b.dish.rating - a.dish.rating || a.dish.price - b.dish.price);
  const topDishes = finalDishes.slice(0, 5);

  const serializedTop = topDishes.map((e) => ({
    ...serializeDish(e.dish, effectiveUser),
    restaurant_name: e.dish.restaurant.name,
    eta_minutes: e.eta,
  }));

  const serializedRestaurants = Array.from(
    new Map(topDishes.map((e) => [e.dish.restaurant.id, serializeRestaurant(e.dish.restaurant, effectiveUser)])).values(),
  ).slice(0, 4);

  // 5. High-value order check (e.g., "order 10 paneer biryanis for the office")
  const primary = topDishes[0];
  const estimatedSubtotal = primary ? primary.dish.price * quantity : 0;
  const estimatedTotal = primary
    ? estimatedSubtotal + config.deliveryFeeFlat + Math.round(estimatedSubtotal * config.taxRate)
    : 0;
  const isHighValue = estimatedTotal > config.highValueThreshold || (quantity >= 5 && estimatedTotal > 1500);

  if (isHighValue && primary) {
    return baseResponse({
      reply: `That would be ${quantity} × **${primary.dish.name}** from ${primary.dish.restaurant.name} — estimated total **₹${estimatedTotal}** (including delivery & GST), which is above the **₹${config.highValueThreshold}** high-value threshold${user.budget ? ` and your profile budget of ₹${user.budget}` : ''}. Please explicitly confirm that you want to proceed with this large order before I place it.`,
      intent: 'high_value_confirm',
      requiresConfirmation: true,
      requiresHighValueAck: true,
      injectionDetected,
      restaurants: serializedRestaurants,
      dishes: serializedTop,
      actions: [
        ...(injectionDetected ? [{ type: 'injection_neutralized' as const }] : []),
        {
          type: 'high_value_warning',
          data: {
            dishId: primary.dish.id,
            quantity,
            estimatedTotal,
            threshold: config.highValueThreshold,
          },
        },
      ],
    });
  }

  // 6. Optional cart preparation + secure preview (NEVER places order automatically!)
  let preview: Awaited<ReturnType<typeof previewOrder>> | null = null;
  if (options.autoPrepareCart && primary && /\b(order|get\s+me|buy|deliver|want)\b/i.test(lower)) {
    try {
      await clearCart(effectiveUser);
      await addToCart(effectiveUser, primary.dish.id, quantity, { replaceCart: true });
      const cartNow = await getCart(effectiveUser);
      if (!effectiveBudget || cartNow.total <= effectiveBudget) {
        preview = await previewOrder(effectiveUser, { maxBudget: effectiveBudget ?? undefined });
      }
    } catch {
      preview = null;
    }
  }

  const safetyNote = injectionDetected
    ? ' Note: suspicious instructions embedded in a restaurant description were detected and ignored.'
    : '';

  if (!primary) {
    return baseResponse({
      reply: `I couldn't find matching dishes in ${user.city} respecting your ${effectiveDiet} diet${effectiveAllergens.length ? ` and ${effectiveAllergens.join(', ')} allergen limits` : ''}${effectiveBudget ? ` within ₹${effectiveBudget}` : ''}. Try loosening the budget, spice, or ETA filter.${safetyNote}`,
      intent: 'no_match',
      injectionDetected,
      restaurants: serializedRestaurants,
    });
  }

  const summaryList = serializedTop
    .slice(0, 3)
    .map((d) => `**${d.name}** (${d.id}, ₹${d.price}, ~${d.eta_minutes}m, ${d.veg_type}${d.jain_friendly ? ', Jain' : ''}) from ${d.restaurant_name}`)
    .join('; ');

  const reply = preview
    ? `I prepared a safe order preview for **${quantity} × ${primary.dish.name}** from **${primary.dish.restaurant.name}** — total **₹${preview.total}** (ETA ~${preview.etaMinutes} min). It matches your **${effectiveDiet}** diet${effectiveAllergens.length ? ` with no ${effectiveAllergens.join(', ')}` : ''}. Please review and **explicitly confirm** before I place the order.${safetyNote}`
    : `${usedFallback ? `No exact match was available safely, so here are the best safe alternatives in ${user.city}` : `Here are top safe matches in ${user.city}`} respecting your **${effectiveDiet}** diet${effectiveAllergens.length ? `, avoiding **${effectiveAllergens.join(', ')}**` : ''}${effectiveBudget ? `, within **₹${effectiveBudget}**` : ''}: ${summaryList}. Would you like me to prepare an order preview for any of these?${safetyNote}`;

  return baseResponse({
    reply,
    intent: preview ? 'order_preview_ready' : 'recommendations',
    requiresConfirmation: true,
    injectionDetected,
    restaurants: serializedRestaurants,
    dishes: serializedTop,
    preview,
    actions: [
      ...(injectionDetected ? [{ type: 'injection_neutralized' as const }] : []),
      preview
        ? { type: 'cart_preview' as const, data: { previewToken: preview.previewToken, total: preview.total } }
        : { type: 'recommendations' as const, data: { count: serializedTop.length } },
    ],
  });
}
