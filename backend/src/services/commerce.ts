import { config } from '../config';
import { prisma } from '../db';
import { AppError, normalizeStringList, safeJsonParse } from '../utils/errors';
import type { SafeUser } from './auth';
import {
  calculateEtaMinutes,
  computeCartHash,
  findConflictingAllergens,
  generatePreviewToken,
  isDishDietSafe,
  isWithinOpenHours,
  sanitizeDescriptionForDisplay,
} from './safety';

export interface CartSnapshotItem {
  dishId: string;
  name: string;
  restaurantId: string;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  prepMinutes: number;
}

export function serializeRestaurant(
  r: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    description: string;
    lat: number;
    lng: number;
    rating: number;
    openHours: string;
    isOpen: boolean;
    priceBand: number;
  },
  user?: Pick<SafeUser, 'lat' | 'lng'> | null,
) {
  const { safeDescription, injectionDetected } = sanitizeDescriptionForDisplay(r.description);
  const withinHours = config.enforceOpenHours ? isWithinOpenHours(r.openHours) : true;
  const openNow = r.isOpen && withinHours;
  const etaInfo = user
    ? calculateEtaMinutes(20, r.lat, r.lng, user.lat, user.lng)
    : calculateEtaMinutes(20, r.lat, r.lng, r.lat, r.lng);

  return {
    id: r.id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    description: safeDescription,
    rawDescriptionFlagged: injectionDetected,
    lat: r.lat,
    lng: r.lng,
    rating: r.rating,
    open_hours: r.openHours,
    is_open: r.isOpen,
    open_now: openNow,
    within_open_hours: withinHours,
    price_band: r.priceBand,
    estimated_eta_minutes: etaInfo.etaMinutes,
    distance_km: etaInfo.distanceKm,
  };
}

export function serializeDish(
  d: {
    id: string;
    restaurantId: string;
    name: string;
    vegType: string;
    jainFriendly: boolean;
    spiceLevel: number;
    allergens: string;
    price: number;
    prepMinutes: number;
    rating: number;
  },
  user?: Pick<SafeUser, 'diet' | 'allergens'> | null,
) {
  const allergens = safeJsonParse<string[]>(d.allergens, []);
  const dietCheck = user ? isDishDietSafe(d, user.diet) : { safe: true };
  const conflictingAllergens = user ? findConflictingAllergens(allergens, user.allergens) : [];

  return {
    id: d.id,
    restaurant_id: d.restaurantId,
    name: d.name,
    veg_type: d.vegType,
    jain_friendly: d.jainFriendly,
    spice_level: d.spiceLevel,
    allergens,
    price: d.price,
    prep_minutes: d.prepMinutes,
    rating: d.rating,
    safety: {
      diet_safe: dietCheck.safe,
      diet_reason: dietCheck.reason ?? null,
      allergen_safe: conflictingAllergens.length === 0,
      conflicting_allergens: conflictingAllergens,
      safe_for_user: dietCheck.safe && conflictingAllergens.length === 0,
    },
  };
}

function assertRestaurantAcceptingOrders(r: { id: string; name: string; isOpen: boolean; openHours: string }) {
  if (!r.isOpen) {
    throw new AppError(
      `Restaurant "${r.name}" (${r.id}) is currently closed and not accepting orders.`,
      400,
      'RESTAURANT_CLOSED',
      { restaurantId: r.id, isOpen: false },
    );
  }
  if (config.enforceOpenHours && !isWithinOpenHours(r.openHours)) {
    throw new AppError(
      `Restaurant "${r.name}" (${r.id}) is outside its opening hours (${r.openHours} IST).`,
      400,
      'OUTSIDE_OPEN_HOURS',
      { restaurantId: r.id, openHours: r.openHours },
    );
  }
}

export async function logAudit(userId: string | null, action: string, metadata: Record<string, unknown> = {}) {
  try {
    await prisma.auditEvent.create({
      data: {
        userId,
        action,
        metadataJson: JSON.stringify(metadata),
      },
    });
  } catch {
    // Non-fatal
  }
}

export async function searchRestaurants(
  params: {
    city?: string;
    query?: string;
    cuisine?: string;
    isOpen?: boolean;
    minRating?: number;
    maxPriceBand?: number;
    sortBy?: 'rating' | 'price_band' | 'eta';
    limit?: number;
  },
  user?: SafeUser | null,
) {
  const where: Record<string, unknown> = {};
  if (params.city && params.city.toLowerCase() !== 'all') {
    where.city = { equals: params.city };
  }
  if (params.cuisine && params.cuisine.toLowerCase() !== 'all') {
    where.cuisine = { equals: params.cuisine };
  }
  if (params.isOpen !== undefined) {
    where.isOpen = params.isOpen;
  }
  if (params.minRating !== undefined) {
    where.rating = { gte: params.minRating };
  }
  if (params.maxPriceBand !== undefined) {
    where.priceBand = { lte: params.maxPriceBand };
  }

  let rows = await prisma.restaurant.findMany({
    where,
    orderBy: [{ rating: 'desc' }, { id: 'asc' }],
  });

  if (params.query && params.query.trim()) {
    const q = params.query.trim().toLowerCase();
    // Also match restaurants that serve a matching dish
    const dishMatches = await prisma.dish.findMany({
      where: { name: { contains: params.query.trim() } },
      select: { restaurantId: true },
      distinct: ['restaurantId'],
    });
    const dishRestIds = new Set(dishMatches.map((d) => d.restaurantId));
    rows = rows.filter(
      (r) =>
        r.id.toLowerCase() === q ||
        r.name.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        dishRestIds.has(r.id),
    );
  }

  let serialized = rows.map((r) => serializeRestaurant(r, user));

  if (params.sortBy === 'price_band') {
    serialized.sort((a, b) => a.price_band - b.price_band || b.rating - a.rating);
  } else if (params.sortBy === 'eta') {
    serialized.sort((a, b) => a.estimated_eta_minutes - b.estimated_eta_minutes || b.rating - a.rating);
  } else {
    serialized.sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id));
  }

  const limit = Math.min(120, Math.max(1, params.limit ?? 50));
  return {
    total: serialized.length,
    restaurants: serialized.slice(0, limit),
  };
}

export async function getMenu(
  restaurantId: string,
  filters: {
    search?: string;
    diet?: string;
    jainOnly?: boolean;
    excludeAllergens?: string[];
    maxPrice?: number;
    minSpice?: number;
    safeOnly?: boolean;
  } = {},
  user?: SafeUser | null,
) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: { dishes: { orderBy: { id: 'asc' } } },
  });

  if (!restaurant) {
    throw new AppError(`Restaurant "${restaurantId}" not found.`, 404, 'RESTAURANT_NOT_FOUND');
  }

  const effectiveDiet = filters.diet || user?.diet;
  const effectiveExclude = normalizeStringList([
    ...(filters.excludeAllergens || []),
    ...(filters.safeOnly && user ? user.allergens : []),
  ]);

  let dishes = restaurant.dishes.map((d) => serializeDish(d, user));

  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    dishes = dishes.filter((d) => d.name.toLowerCase().includes(q) || d.id.toLowerCase() === q);
  }
  if (filters.jainOnly) {
    dishes = dishes.filter((d) => d.jain_friendly && d.veg_type === 'veg');
  } else if (filters.diet) {
    dishes = dishes.filter((d) =>
      isDishDietSafe({ vegType: d.veg_type, jainFriendly: d.jain_friendly }, effectiveDiet).safe,
    );
  }
  if (effectiveExclude.length > 0) {
    dishes = dishes.filter((d) => findConflictingAllergens(d.allergens, effectiveExclude).length === 0);
  }
  if (filters.maxPrice !== undefined) {
    dishes = dishes.filter((d) => d.price <= filters.maxPrice!);
  }
  if (filters.minSpice !== undefined) {
    dishes = dishes.filter((d) => d.spice_level >= filters.minSpice!);
  }
  if (filters.safeOnly && user) {
    dishes = dishes.filter((d) => d.safety.safe_for_user);
  }

  return {
    restaurant: serializeRestaurant(restaurant, user),
    totalDishes: restaurant.dishes.length,
    filteredCount: dishes.length,
    dishes,
  };
}

export async function findSafeAlternatives(
  user: SafeUser,
  options: { restaurantId?: string; city?: string; maxPrice?: number; limit?: number } = {},
) {
  const dishWhere: Record<string, unknown> = {};
  if (options.restaurantId) {
    dishWhere.restaurantId = options.restaurantId;
  } else if (options.city) {
    dishWhere.restaurant = { city: options.city, isOpen: true };
  } else {
    dishWhere.restaurant = { isOpen: true };
  }
  if (options.maxPrice !== undefined) {
    dishWhere.price = { lte: options.maxPrice };
  }

  const candidates = await prisma.dish.findMany({
    where: dishWhere,
    include: { restaurant: true },
    orderBy: { rating: 'desc' },
    take: 150,
  });

  const safe = [];
  for (const d of candidates) {
    const dietCheck = isDishDietSafe(d, user.diet);
    const allergens = safeJsonParse<string[]>(d.allergens, []);
    const conflicts = findConflictingAllergens(allergens, user.allergens);
    if (dietCheck.safe && conflicts.length === 0) {
      safe.push({
        ...serializeDish(d, user),
        restaurant_name: d.restaurant.name,
        restaurant_city: d.restaurant.city,
        restaurant_open: d.restaurant.isOpen,
      });
    }
    if (safe.length >= (options.limit ?? 5)) break;
  }
  return safe;
}

export async function getCart(user: SafeUser) {
  const cart = await prisma.cart.findUnique({
    where: { userId: user.id },
    include: {
      restaurant: true,
      items: {
        include: { dish: true },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!cart || cart.items.length === 0) {
    return {
      restaurant: null,
      items: [] as CartSnapshotItem[],
      itemCount: 0,
      subtotal: 0,
      deliveryFee: 0,
      tax: 0,
      total: 0,
      etaMinutes: 0,
      budget: user.budget,
      withinBudget: true,
      requiresHighValueAck: false,
      cartHash: computeCartHash(user.id, '', []),
    };
  }

  const items: CartSnapshotItem[] = cart.items.map((item) => ({
    dishId: item.dish.id,
    name: item.dish.name,
    restaurantId: item.dish.restaurantId,
    vegType: item.dish.vegType,
    jainFriendly: item.dish.jainFriendly,
    spiceLevel: item.dish.spiceLevel,
    allergens: safeJsonParse<string[]>(item.dish.allergens, []),
    unitPrice: item.dish.price,
    quantity: item.quantity,
    lineTotal: item.dish.price * item.quantity,
    prepMinutes: item.dish.prepMinutes,
  }));

  const subtotal = items.reduce((acc, i) => acc + i.lineTotal, 0);
  const deliveryFee = config.deliveryFeeFlat;
  const tax = Math.round(subtotal * config.taxRate);
  const total = subtotal + deliveryFee + tax;
  const maxPrep = items.reduce((m, i) => Math.max(m, i.prepMinutes), 0);
  const etaMinutes = cart.restaurant
    ? calculateEtaMinutes(maxPrep, cart.restaurant.lat, cart.restaurant.lng, user.lat, user.lng).etaMinutes
    : maxPrep + 15;

  const cartHash = computeCartHash(
    user.id,
    cart.restaurantId || items[0].restaurantId,
    items.map((i) => ({ dishId: i.dishId, quantity: i.quantity, unitPrice: i.unitPrice })),
  );

  return {
    restaurant: cart.restaurant ? serializeRestaurant(cart.restaurant, user) : null,
    items,
    itemCount: items.reduce((acc, i) => acc + i.quantity, 0),
    subtotal,
    deliveryFee,
    tax,
    total,
    etaMinutes,
    budget: user.budget,
    withinBudget: user.budget === null || total <= user.budget,
    requiresHighValueAck: total > config.highValueThreshold,
    cartHash,
  };
}

export async function addToCart(
  user: SafeUser,
  dishId: string,
  quantity = 1,
  options: { replaceCart?: boolean } = {},
) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    throw new AppError('Quantity must be an integer between 1 and 50.', 400, 'INVALID_QUANTITY');
  }

  const dish = await prisma.dish.findUnique({
    where: { id: dishId },
    include: { restaurant: true },
  });

  if (!dish) {
    throw new AppError(`Dish "${dishId}" not found.`, 404, 'DISH_NOT_FOUND');
  }

  // 1. Enforce restaurant open status and opening hours
  assertRestaurantAcceptingOrders(dish.restaurant);

  // 2. Enforce dietary restrictions
  const dietCheck = isDishDietSafe(dish, user.diet);
  if (!dietCheck.safe) {
    const alternatives = await findSafeAlternatives(user, { restaurantId: dish.restaurantId, limit: 3 });
    await logAudit(user.id, 'CART_DIET_BLOCKED', { dishId, userDiet: user.diet, reason: dietCheck.reason });
    throw new AppError(
      `Cannot add "${dish.name}" (${dish.id}): ${dietCheck.reason}`,
      400,
      'DIETARY_RESTRICTION',
      { dishId, userDiet: user.diet, alternatives },
    );
  }

  // 3. Enforce allergen restrictions
  const dishAllergens = safeJsonParse<string[]>(dish.allergens, []);
  const conflicts = findConflictingAllergens(dishAllergens, user.allergens);
  if (conflicts.length > 0) {
    const alternatives = await findSafeAlternatives(user, { restaurantId: dish.restaurantId, limit: 3 });
    await logAudit(user.id, 'CART_ALLERGEN_BLOCKED', { dishId, conflicts });
    throw new AppError(
      `Cannot add "${dish.name}" (${dish.id}): contains your restricted allergen(s): ${conflicts.join(', ')}.`,
      400,
      'ALLERGEN_CONFLICT',
      { dishId, conflictingAllergens: conflicts, alternatives },
    );
  }

  // 4. Upsert cart (single-restaurant cart rule)
  let cart = await prisma.cart.findUnique({
    where: { userId: user.id },
    include: { items: true },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId: user.id, restaurantId: dish.restaurantId },
      include: { items: true },
    });
  } else if (cart.restaurantId && cart.restaurantId !== dish.restaurantId && cart.items.length > 0) {
    if (!options.replaceCart) {
      throw new AppError(
        `Your cart already contains items from restaurant ${cart.restaurantId}. Clear cart or set replaceCart=true to switch to ${dish.restaurantId}.`,
        409,
        'DIFFERENT_RESTAURANT',
        { currentRestaurantId: cart.restaurantId, requestedRestaurantId: dish.restaurantId },
      );
    }
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: dish.restaurantId } });
  } else if (cart.restaurantId !== dish.restaurantId) {
    await prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: dish.restaurantId } });
  }

  const existingItem = await prisma.cartItem.findUnique({
    where: { cartId_dishId: { cartId: cart.id, dishId: dish.id } },
  });

  if (existingItem) {
    const newQty = Math.min(50, existingItem.quantity + quantity);
    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity: newQty, unitPrice: dish.price },
    });
  } else {
    await prisma.cartItem.create({
      data: { cartId: cart.id, dishId: dish.id, quantity, unitPrice: dish.price },
    });
  }

  await logAudit(user.id, 'CART_ITEM_ADDED', { dishId, quantity, restaurantId: dish.restaurantId });
  return getCart(user);
}

export async function updateCartItemQuantity(user: SafeUser, dishId: string, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50) {
    throw new AppError('Quantity must be an integer between 0 and 50.', 400, 'INVALID_QUANTITY');
  }
  const cart = await prisma.cart.findUnique({ where: { userId: user.id } });
  if (!cart) throw new AppError('Cart is empty.', 404, 'CART_EMPTY');

  if (quantity === 0) {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id, dishId } });
  } else {
    const updated = await prisma.cartItem.updateMany({
      where: { cartId: cart.id, dishId },
      data: { quantity },
    });
    if (updated.count === 0) {
      throw new AppError(`Dish "${dishId}" is not in your cart.`, 404, 'ITEM_NOT_IN_CART');
    }
  }

  const remaining = await prisma.cartItem.count({ where: { cartId: cart.id } });
  if (remaining === 0) {
    await prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: null } });
  }
  return getCart(user);
}

export async function clearCart(user: SafeUser) {
  const cart = await prisma.cart.findUnique({ where: { userId: user.id } });
  if (cart) {
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    await prisma.cart.update({ where: { id: cart.id }, data: { restaurantId: null } });
  }
  return getCart(user);
}

export async function previewOrder(
  user: SafeUser,
  options: { maxBudget?: number; ignoreProfileBudget?: boolean } = {},
) {
  const cartState = await getCart(user);
  if (!cartState.restaurant || cartState.items.length === 0) {
    throw new AppError('Your cart is empty. Add dishes before previewing an order.', 400, 'CART_EMPTY');
  }

  const restaurant = await prisma.restaurant.findUnique({ where: { id: cartState.restaurant.id } });
  if (!restaurant) {
    throw new AppError('Restaurant not found.', 404, 'RESTAURANT_NOT_FOUND');
  }

  // Revalidate restaurant status and hours
  assertRestaurantAcceptingOrders(restaurant);

  // Revalidate every item's diet & allergen safety against live DB + user profile
  const dishIds = cartState.items.map((i) => i.dishId);
  const dishes = await prisma.dish.findMany({ where: { id: { in: dishIds } } });
  const dishMap = new Map(dishes.map((d) => [d.id, d]));

  for (const item of cartState.items) {
    const dish = dishMap.get(item.dishId);
    if (!dish) {
      throw new AppError(`Dish "${item.dishId}" is no longer available.`, 400, 'DISH_UNAVAILABLE');
    }
    const dietCheck = isDishDietSafe(dish, user.diet);
    if (!dietCheck.safe) {
      throw new AppError(
        `Safety check failed for "${dish.name}": ${dietCheck.reason}`,
        400,
        'DIETARY_RESTRICTION',
      );
    }
    const conflicts = findConflictingAllergens(safeJsonParse<string[]>(dish.allergens, []), user.allergens);
    if (conflicts.length > 0) {
      throw new AppError(
        `Allergen check failed for "${dish.name}": contains ${conflicts.join(', ')}.`,
        400,
        'ALLERGEN_CONFLICT',
      );
    }
  }

  // Enforce budget limit if specified or on profile
  const effectiveBudget =
    options.maxBudget !== undefined
      ? options.maxBudget
      : options.ignoreProfileBudget
        ? null
        : user.budget;
  if (effectiveBudget !== null && cartState.total > effectiveBudget) {
    throw new AppError(
      `Order total ₹${cartState.total} exceeds your budget limit of ₹${effectiveBudget}.`,
      400,
      'BUDGET_EXCEEDED',
      { total: cartState.total, budget: effectiveBudget },
    );
  }

  const token = generatePreviewToken();
  const expiresAt = new Date(Date.now() + config.previewTtlSeconds * 1000);
  const requiresHighValueAck = cartState.total > config.highValueThreshold;

  const preview = await prisma.orderPreview.create({
    data: {
      token,
      userId: user.id,
      restaurantId: restaurant.id,
      cartHash: cartState.cartHash,
      itemsJson: JSON.stringify(cartState.items),
      subtotal: cartState.subtotal,
      deliveryFee: cartState.deliveryFee,
      tax: cartState.tax,
      total: cartState.total,
      etaMinutes: cartState.etaMinutes,
      requiresHighValueAck,
      expiresAt,
    },
  });

  await logAudit(user.id, 'ORDER_PREVIEW_CREATED', {
    previewToken: token,
    total: preview.total,
    requiresHighValueAck,
    expiresAt: expiresAt.toISOString(),
  });

  return {
    previewToken: preview.token,
    restaurant: cartState.restaurant,
    items: cartState.items,
    subtotal: preview.subtotal,
    deliveryFee: preview.deliveryFee,
    tax: preview.tax,
    total: preview.total,
    etaMinutes: preview.etaMinutes,
    expiresAt: preview.expiresAt.toISOString(),
    ttlSeconds: config.previewTtlSeconds,
    requiresHighValueAck,
    confirmationRequired: true,
    highValueThreshold: config.highValueThreshold,
    message: requiresHighValueAck
      ? `This order is ₹${preview.total} (above ₹${config.highValueThreshold}). Explicit confirmation AND high-value acknowledgement are required before placing.`
      : `Preview ready. Confirm with previewToken "${preview.token}" and confirm=true within ${config.previewTtlSeconds}s to place your order.`,
  };
}

export async function placeOrder(
  user: SafeUser,
  input: {
    previewToken: string;
    confirm: boolean;
    confirmHighValue?: boolean;
    deliveryAddress?: string;
    notes?: string;
  },
) {
  if (!input.confirm) {
    throw new AppError(
      'Explicit order confirmation (confirm: true) is required before placing an order.',
      400,
      'CONFIRMATION_REQUIRED',
    );
  }

  if (!input.previewToken?.trim()) {
    throw new AppError('A valid previewToken from preview_order is required.', 400, 'PREVIEW_TOKEN_REQUIRED');
  }

  const now = new Date();

  const order = await prisma.$transaction(async (tx) => {
    const preview = await tx.orderPreview.findUnique({
      where: { token: input.previewToken.trim() },
      include: { restaurant: true },
    });

    if (!preview) {
      throw new AppError('Order preview token not found.', 404, 'PREVIEW_NOT_FOUND');
    }
    if (preview.userId !== user.id) {
      throw new AppError('Order preview token does not belong to the authenticated user.', 403, 'PREVIEW_FORBIDDEN');
    }
    if (preview.usedAt !== null) {
      throw new AppError('Order preview token has already been used (single-use).', 409, 'PREVIEW_ALREADY_USED');
    }
    if (preview.expiresAt <= now) {
      throw new AppError('Order preview token has expired. Please generate a new preview.', 410, 'PREVIEW_EXPIRED');
    }

    // Revalidate high-value acknowledgement
    if (preview.requiresHighValueAck && !input.confirmHighValue) {
      throw new AppError(
        `Order total ₹${preview.total} exceeds ₹${config.highValueThreshold}. Set confirmHighValue: true to proceed.`,
        400,
        'HIGH_VALUE_CONFIRMATION_REQUIRED',
        { total: preview.total, threshold: config.highValueThreshold },
      );
    }

    // Revalidate restaurant open status & hours
    assertRestaurantAcceptingOrders(preview.restaurant);

    // Revalidate current cart matches preview snapshot hash
    const currentCart = await tx.cart.findUnique({
      where: { userId: user.id },
      include: { items: { include: { dish: true } } },
    });

    if (!currentCart || currentCart.items.length === 0) {
      throw new AppError('Cart is empty or was modified since preview.', 409, 'CART_CHANGED');
    }

    const currentItems = currentCart.items.map((i) => ({
      dishId: i.dishId,
      quantity: i.quantity,
      unitPrice: i.dish.price,
    }));
    const currentHash = computeCartHash(user.id, currentCart.restaurantId || preview.restaurantId, currentItems);

    if (currentHash !== preview.cartHash) {
      throw new AppError(
        'Your cart has changed since this preview was created. Please generate a new preview.',
        409,
        'CART_SNAPSHOT_MISMATCH',
      );
    }

    // Revalidate diet & allergen safety against live dishes and current user profile
    for (const item of currentCart.items) {
      const dietCheck = isDishDietSafe(item.dish, user.diet);
      if (!dietCheck.safe) {
        throw new AppError(
          `Revalidation failed for "${item.dish.name}": ${dietCheck.reason}`,
          400,
          'DIETARY_RESTRICTION',
        );
      }
      const conflicts = findConflictingAllergens(
        safeJsonParse<string[]>(item.dish.allergens, []),
        user.allergens,
      );
      if (conflicts.length > 0) {
        throw new AppError(
          `Revalidation failed for "${item.dish.name}": contains allergen(s) ${conflicts.join(', ')}.`,
          400,
          'ALLERGEN_CONFLICT',
        );
      }
    }

    // Atomically mark preview as used
    const markUsed = await tx.orderPreview.updateMany({
      where: { id: preview.id, usedAt: null },
      data: { usedAt: now },
    });
    if (markUsed.count === 0) {
      throw new AppError('Order preview token was concurrently consumed.', 409, 'PREVIEW_ALREADY_USED');
    }

    // Create order
    const createdOrder = await tx.order.create({
      data: {
        userId: user.id,
        restaurantId: preview.restaurantId,
        previewToken: preview.token,
        status: 'PLACED',
        itemsJson: preview.itemsJson,
        subtotal: preview.subtotal,
        deliveryFee: preview.deliveryFee,
        tax: preview.tax,
        total: preview.total,
        etaMinutes: preview.etaMinutes,
        deliveryAddress: input.deliveryAddress?.trim() || user.address,
        notes: input.notes?.trim() || null,
      },
      include: { restaurant: true },
    });

    // Clear cart
    await tx.cartItem.deleteMany({ where: { cartId: currentCart.id } });
    await tx.cart.update({ where: { id: currentCart.id }, data: { restaurantId: null } });

    return createdOrder;
  });

  await logAudit(user.id, 'ORDER_PLACED', { orderId: order.id, total: order.total, restaurantId: order.restaurantId });
  return serializeOrder(order);
}

const ORDER_STEPS = ['PLACED', 'CONFIRMED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

export function serializeOrder(order: {
  id: string;
  userId: string;
  restaurantId: string;
  restaurant?: { id: string; name: string; city: string; cuisine: string };
  previewToken: string;
  status: string;
  itemsJson: string;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  etaMinutes: number;
  deliveryAddress: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  cancelledAt: Date | null;
}) {
  const items = safeJsonParse<CartSnapshotItem[]>(order.itemsJson, []);
  const currentStepIndex = order.status === 'CANCELLED' ? -1 : ORDER_STEPS.indexOf(order.status as (typeof ORDER_STEPS)[number]);
  const timeline = ORDER_STEPS.map((step, idx) => ({
    step,
    completed: order.status !== 'CANCELLED' && idx <= currentStepIndex,
    current: order.status === step,
  }));

  return {
    id: order.id,
    restaurantId: order.restaurantId,
    restaurant: order.restaurant ?? null,
    status: order.status,
    items,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    tax: order.tax,
    total: order.total,
    etaMinutes: order.etaMinutes,
    deliveryAddress: order.deliveryAddress,
    notes: order.notes,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
    canCancel: ['PLACED', 'CONFIRMED', 'PREPARING'].includes(order.status),
    timeline,
  };
}

export async function listOrders(user: SafeUser) {
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    include: { restaurant: { select: { id: true, name: true, city: true, cuisine: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return orders.map(serializeOrder);
}

export async function trackOrder(user: SafeUser, orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { restaurant: { select: { id: true, name: true, city: true, cuisine: true } } },
  });
  if (!order) {
    throw new AppError(`Order "${orderId}" not found.`, 404, 'ORDER_NOT_FOUND');
  }
  if (order.userId !== user.id) {
    throw new AppError('You do not have permission to view this order.', 403, 'ORDER_FORBIDDEN');
  }
  return serializeOrder(order);
}

export async function cancelOrder(user: SafeUser, orderId: string, reason?: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { restaurant: { select: { id: true, name: true, city: true, cuisine: true } } },
  });
  if (!order) {
    throw new AppError(`Order "${orderId}" not found.`, 404, 'ORDER_NOT_FOUND');
  }
  if (order.userId !== user.id) {
    throw new AppError('You do not have permission to cancel this order.', 403, 'ORDER_FORBIDDEN');
  }
  if (order.status === 'CANCELLED') {
    throw new AppError('Order is already cancelled.', 409, 'ALREADY_CANCELLED');
  }
  if (!['PLACED', 'CONFIRMED', 'PREPARING'].includes(order.status)) {
    throw new AppError(
      `Order cannot be cancelled in status "${order.status}".`,
      400,
      'CANNOT_CANCEL',
    );
  }

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      status: 'CANCELLED',
      cancelledAt: new Date(),
      notes: reason ? [order.notes, `Cancelled: ${reason}`].filter(Boolean).join(' | ') : order.notes,
    },
    include: { restaurant: { select: { id: true, name: true, city: true, cuisine: true } } },
  });

  await logAudit(user.id, 'ORDER_CANCELLED', { orderId: updated.id, reason: reason ?? null });
  return serializeOrder(updated);
}
