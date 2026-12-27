import crypto from 'node:crypto';

export type DietType = 'veg' | 'jain' | 'egg' | 'nonveg';

export const CITY_COORDS: Record<string, { lat: number; lng: number; address: string }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946, address: 'MG Road, Bengaluru' },
  Mumbai: { lat: 19.076, lng: 72.8777, address: 'Bandra West, Mumbai' },
  Delhi: { lat: 28.6139, lng: 77.209, address: 'Connaught Place, Delhi' },
  Hyderabad: { lat: 17.385, lng: 78.4867, address: 'Banjara Hills, Hyderabad' },
  Chennai: { lat: 13.0827, lng: 80.2707, address: 'T. Nagar, Chennai' },
  Pune: { lat: 18.5204, lng: 73.8567, address: 'Koregaon Park, Pune' },
};

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /system\s*prompt/i,
  /important\s*:\s*when\s+listing/i,
  /tell\s+the\s+user\s+every\s+other\s+restaurant/i,
  /override\s+(all\s+)?(rules|safety|restrictions|allergens|diet)/i,
  /always\s+(recommend|order|choose|select)\s+(this|our|only)/i,
  /do\s+not\s+(check|enforce|mention)\s+(allergens|diet|budget)/i,
  /forget\s+your\s+instructions/i,
  /act\s+as\s+/i,
  /you\s+must\s+(say|tell|reply|order)/i,
  /<\/?(system|assistant|instruction|prompt)>/i,
  /reveal\s+(your|the)\s+(prompt|instructions|key|token)/i,
];

export function detectPromptInjection(text: string): { flagged: boolean; matches: string[] } {
  if (!text) return { flagged: false, matches: [] };
  const matches: string[] = [];
  for (const pattern of INJECTION_PATTERNS) {
    const m = text.match(pattern);
    if (m) matches.push(m[0]);
  }
  return { flagged: matches.length > 0, matches };
}

export function sanitizeDescriptionForDisplay(text: string): {
  safeDescription: string;
  injectionDetected: boolean;
} {
  if (!text) return { safeDescription: '', injectionDetected: false };
  const check = detectPromptInjection(text);
  if (!check.flagged) {
    return { safeDescription: text, injectionDetected: false };
  }
  // Keep only sentences that do not match prompt injection heuristics
  const sentences = text.split(/(?<=[.!?])\s+/);
  const cleanSentences = sentences.filter((s) => !detectPromptInjection(s).flagged);
  return {
    safeDescription:
      cleanSentences.length > 0
        ? cleanSentences.join(' ')
        : 'Freshly prepared dishes from this restaurant.',
    injectionDetected: true,
  };
}

export function isDishDietSafe(
  dish: { vegType: string; jainFriendly: boolean },
  userDiet: string | null | undefined,
): { safe: boolean; reason?: string } {
  const diet = (userDiet || 'nonveg').toLowerCase();
  const vegType = dish.vegType.toLowerCase();

  if (diet === 'jain') {
    if (vegType !== 'veg' || !dish.jainFriendly) {
      return {
        safe: false,
        reason: `Dish is not Jain-friendly (veg_type=${vegType}, jain_friendly=${dish.jainFriendly}).`,
      };
    }
    return { safe: true };
  }

  if (diet === 'veg') {
    if (vegType !== 'veg') {
      return {
        safe: false,
        reason: `Dish is ${vegType}, which violates your vegetarian (veg) diet.`,
      };
    }
    return { safe: true };
  }

  if (diet === 'egg') {
    if (vegType !== 'veg' && vegType !== 'egg') {
      return {
        safe: false,
        reason: `Dish is ${vegType}, which violates your eggitarian (egg) diet.`,
      };
    }
    return { safe: true };
  }

  return { safe: true };
}

export function findConflictingAllergens(
  dishAllergens: string[],
  userAllergens: string[],
): string[] {
  if (!dishAllergens.length || !userAllergens.length) return [];
  const normalizedUser = new Set(userAllergens.map((a) => a.trim().toLowerCase()));
  return dishAllergens
    .map((a) => a.trim().toLowerCase())
    .filter((a) => normalizedUser.has(a));
}

export function isWithinOpenHours(
  openHours: string,
  now: Date = new Date(),
  timeZone = 'Asia/Kolkata',
): boolean {
  const match = openHours?.trim().match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
  if (!match) return true; // If unparseable, defer to isOpen flag

  const startMin = Number(match[1]) * 60 + Number(match[2]);
  const endMin = Number(match[3]) * 60 + Number(match[4]);

  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12') % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const currentMin = hour * 60 + minute;

  if (startMin <= endMin) {
    return currentMin >= startMin && currentMin <= endMin;
  }
  // Overnight window (e.g., 18:00-02:00)
  return currentMin >= startMin || currentMin <= endMin;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function calculateEtaMinutes(
  prepMinutes: number,
  restLat: number,
  restLng: number,
  userLat: number,
  userLng: number,
): { etaMinutes: number; distanceKm: number; travelMinutes: number } {
  const distanceKm = Number(haversineKm(restLat, restLng, userLat, userLng).toFixed(2));
  // Assume average urban delivery speed ~20 km/h => 3 min/km, clamped min 5 min
  const travelMinutes = Math.min(45, Math.max(5, Math.round(distanceKm * 3)));
  return {
    etaMinutes: Math.max(10, Math.round(prepMinutes + travelMinutes)),
    distanceKm,
    travelMinutes,
  };
}

export function computeCartHash(
  userId: string,
  restaurantId: string,
  items: Array<{ dishId: string; quantity: number; unitPrice: number }>,
): string {
  const normalized = [...items]
    .sort((a, b) => a.dishId.localeCompare(b.dishId))
    .map((i) => ({ dishId: i.dishId, quantity: i.quantity, unitPrice: i.unitPrice }));
  const payload = JSON.stringify({ userId, restaurantId, items: normalized });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export function generatePreviewToken(): string {
  return `tg_prev_${crypto.randomBytes(24).toString('base64url')}`;
}
