import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config';
import { prisma } from '../db';
import { optionalAuth, requireAuth } from '../middleware/auth';
import { runGenieChat } from '../services/aiAgent';
import { issueEvalToken, loginUser, registerUser, updateUserProfile } from '../services/auth';
import {
  addToCart,
  cancelOrder,
  clearCart,
  getCart,
  getMenu,
  listOrders,
  placeOrder,
  previewOrder,
  searchRestaurants,
  serializeRestaurant,
  trackOrder,
  updateCartItemQuantity,
} from '../services/commerce';
import { AppError } from '../utils/errors';

export const apiRouter = Router();

// Health check
apiRouter.get('/health', async (_req, res) => {
  const [restaurants, dishes, users] = await Promise.all([
    prisma.restaurant.count(),
    prisma.dish.count(),
    prisma.user.count(),
  ]);
  res.json({
    status: 'ok',
    service: 'twiggy-genie-backend',
    mcpEndpoint: '/mcp',
    counts: { restaurants, dishes, users },
    config: {
      enforceOpenHours: config.enforceOpenHours,
      previewTtlSeconds: config.previewTtlSeconds,
      highValueThreshold: config.highValueThreshold,
    },
  });
});

// Auth endpoints
apiRouter.post('/auth/register', async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
    name: z.string().min(2),
    diet: z.enum(['veg', 'jain', 'egg', 'nonveg']).optional(),
    allergens: z.array(z.string()).optional(),
    city: z.string().optional(),
    budget: z.number().int().min(50).nullable().optional(),
    address: z.string().optional(),
  });
  const parsed = schema.parse(req.body);
  const result = await registerUser(parsed);
  res.status(201).json(result);
});

apiRouter.post('/auth/login', async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
  });
  const parsed = schema.parse(req.body);
  const result = await loginUser(parsed.email, parsed.password);
  res.json(result);
});

apiRouter.get('/auth/me', requireAuth, async (req, res) => {
  res.json({ user: req.user });
});

apiRouter.patch('/auth/profile', requireAuth, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2).optional(),
    diet: z.enum(['veg', 'jain', 'egg', 'nonveg']).optional(),
    allergens: z.array(z.string()).optional(),
    city: z.string().optional(),
    budget: z.number().int().min(50).nullable().optional(),
    address: z.string().optional(),
    lat: z.number().optional(),
    lng: z.number().optional(),
  });
  const parsed = schema.parse(req.body);
  const user = await updateUserProfile(req.user!.id, parsed);
  res.json({ user });
});

// Evaluation bearer-token endpoint (required by prompt)
apiRouter.post('/eval/token', async (req, res) => {
  const schema = z.object({
    email: z.string().email().optional(),
    name: z.string().optional(),
    diet: z.enum(['veg', 'jain', 'egg', 'nonveg']).optional(),
    allergens: z.array(z.string()).optional(),
    city: z.string().optional(),
    budget: z.number().int().min(50).nullable().optional(),
    lat: z.number().optional(),
    lng: z.number().optional(),
    address: z.string().optional(),
  });
  const parsed = schema.parse(req.body || {});
  const result = await issueEvalToken(parsed);
  res.json(result);
});

// Restaurants & Menu
apiRouter.get('/restaurants', optionalAuth, async (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city : undefined;
  const query = typeof req.query.q === 'string' ? req.query.q : undefined;
  const cuisine = typeof req.query.cuisine === 'string' ? req.query.cuisine : undefined;
  const isOpen =
    req.query.isOpen === 'true' ? true : req.query.isOpen === 'false' ? false : undefined;
  const minRating = req.query.minRating ? Number(req.query.minRating) : undefined;
  const maxPriceBand = req.query.maxPriceBand ? Number(req.query.maxPriceBand) : undefined;
  const sortBy =
    req.query.sortBy === 'price_band' || req.query.sortBy === 'eta' || req.query.sortBy === 'rating'
      ? req.query.sortBy
      : 'rating';
  const limit = req.query.limit ? Number(req.query.limit) : 120;

  const result = await searchRestaurants(
    { city, query, cuisine, isOpen, minRating, maxPriceBand, sortBy, limit },
    req.user,
  );
  res.json(result);
});

apiRouter.get('/restaurants/meta/facets', async (_req, res) => {
  const [cities, cuisines] = await Promise.all([
    prisma.restaurant.findMany({ select: { city: true }, distinct: ['city'], orderBy: { city: 'asc' } }),
    prisma.restaurant.findMany({ select: { cuisine: true }, distinct: ['cuisine'], orderBy: { cuisine: 'asc' } }),
  ]);
  res.json({
    cities: cities.map((c) => c.city),
    cuisines: cuisines.map((c) => c.cuisine),
  });
});

apiRouter.get('/restaurants/:id', optionalAuth, async (req, res) => {
  const restaurant = await prisma.restaurant.findUnique({ where: { id: String(req.params.id) } });
  if (!restaurant) {
    throw new AppError(`Restaurant "${req.params.id}" not found.`, 404, 'RESTAURANT_NOT_FOUND');
  }
  res.json({ restaurant: serializeRestaurant(restaurant, req.user) });
});

apiRouter.get('/restaurants/:id/menu', optionalAuth, async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const diet = typeof req.query.diet === 'string' ? req.query.diet : undefined;
  const jainOnly = req.query.jainOnly === 'true';
  const safeOnly = req.query.safeOnly === 'true';
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
  const minSpice = req.query.minSpice ? Number(req.query.minSpice) : undefined;
  const excludeAllergens =
    typeof req.query.excludeAllergens === 'string' && req.query.excludeAllergens.trim()
      ? req.query.excludeAllergens.split(',').map((s) => s.trim())
      : undefined;

  const result = await getMenu(
    String(req.params.id),
    { search, diet, jainOnly, safeOnly, maxPrice, minSpice, excludeAllergens },
    req.user,
  );
  res.json(result);
});

// Cart
apiRouter.get('/cart', requireAuth, async (req, res) => {
  const cart = await getCart(req.user!);
  res.json(cart);
});

apiRouter.post('/cart/items', requireAuth, async (req, res) => {
  const schema = z.object({
    dishId: z.string().min(1),
    quantity: z.number().int().min(1).max(50).optional().default(1),
    replaceCart: z.boolean().optional().default(false),
  });
  const parsed = schema.parse(req.body);
  const cart = await addToCart(req.user!, parsed.dishId, parsed.quantity, {
    replaceCart: parsed.replaceCart,
  });
  res.status(201).json(cart);
});

apiRouter.patch('/cart/items/:dishId', requireAuth, async (req, res) => {
  const schema = z.object({ quantity: z.number().int().min(0).max(50) });
  const parsed = schema.parse(req.body);
  const cart = await updateCartItemQuantity(req.user!, String(req.params.dishId), parsed.quantity);
  res.json(cart);
});

apiRouter.delete('/cart/items/:dishId', requireAuth, async (req, res) => {
  const cart = await updateCartItemQuantity(req.user!, String(req.params.dishId), 0);
  res.json(cart);
});

apiRouter.delete('/cart', requireAuth, async (req, res) => {
  const cart = await clearCart(req.user!);
  res.json(cart);
});

// Orders & Preview
apiRouter.post('/orders/preview', requireAuth, async (req, res) => {
  const schema = z.object({
    maxBudget: z.number().int().min(1).optional(),
    ignoreProfileBudget: z.boolean().optional(),
  });
  const parsed = schema.parse(req.body || {});
  const preview = await previewOrder(req.user!, parsed);
  res.status(201).json(preview);
});

apiRouter.post('/orders', requireAuth, async (req, res) => {
  const schema = z.object({
    previewToken: z.string().min(1),
    confirm: z.boolean(),
    confirmHighValue: z.boolean().optional(),
    deliveryAddress: z.string().optional(),
    notes: z.string().optional(),
  });
  const parsed = schema.parse(req.body);
  const order = await placeOrder(req.user!, parsed);
  res.status(201).json({ order });
});

apiRouter.get('/orders', requireAuth, async (req, res) => {
  const orders = await listOrders(req.user!);
  res.json({ orders });
});

apiRouter.get('/orders/:id', requireAuth, async (req, res) => {
  const order = await trackOrder(req.user!, String(req.params.id));
  res.json({ order });
});

apiRouter.post('/orders/:id/cancel', requireAuth, async (req, res) => {
  const schema = z.object({ reason: z.string().optional() });
  const parsed = schema.parse(req.body || {});
  const order = await cancelOrder(req.user!, String(req.params.id), parsed.reason);
  res.json({ order });
});

// AI Ordering Assistant
apiRouter.post('/chat', requireAuth, async (req, res) => {
  const schema = z.object({
    message: z.string().min(1).max(1000),
    autoPrepareCart: z.boolean().optional().default(true),
  });
  const parsed = schema.parse(req.body);
  const response = await runGenieChat(req.user!, parsed.message, {
    autoPrepareCart: parsed.autoPrepareCart,
  });
  res.json(response);
});

// Sample intents dataset endpoint
apiRouter.get('/intents', (_req, res) => {
  const intentsPath = path.resolve(__dirname, '../../../data/intents.json');
  if (!fs.existsSync(intentsPath)) {
    res.json({ intents: [] });
    return;
  }
  const intents = JSON.parse(fs.readFileSync(intentsPath, 'utf-8'));
  res.json({ total: intents.length, intents });
});

// Active deals & value-band discovery (backed by live DB pricing — zero fake discounts)
apiRouter.get('/offers', optionalAuth, async (req, res) => {
  const city = typeof req.query.city === 'string' && req.query.city !== 'all' ? req.query.city : undefined;
  const where: Record<string, unknown> = { isOpen: true };
  if (city) where.city = city;

  const [budgetDishes, jainDishes, topValueRestaurants] = await Promise.all([
    prisma.dish.findMany({
      where: {
        price: { lte: 200 },
        restaurant: where,
      },
      include: { restaurant: true },
      orderBy: [{ rating: 'desc' }, { price: 'asc' }],
      take: 12,
    }),
    prisma.dish.findMany({
      where: {
        vegType: 'veg',
        jainFriendly: true,
        price: { lte: 300 },
        restaurant: where,
      },
      include: { restaurant: true },
      orderBy: [{ rating: 'desc' }, { price: 'asc' }],
      take: 12,
    }),
    prisma.restaurant.findMany({
      where: { ...where, priceBand: { lte: 2 } },
      orderBy: [{ rating: 'desc' }],
      take: 12,
    }),
  ]);

  res.json({
    pricing: {
      deliveryFeeFlat: config.deliveryFeeFlat,
      taxRate: config.taxRate,
      highValueThreshold: config.highValueThreshold,
    },
    campaigns: [
      {
        id: 'under-200',
        code: 'BUDGET200',
        title: 'Pocket-Friendly Picks Under ₹200',
        description: 'Top-rated dishes actually priced at ₹200 or below across open restaurants.',
        minOrder: 0,
        badge: 'LIVE MENU PRICE',
        dishCount: budgetDishes.length,
        filterHref: '/builder?budget=250',
      },
      {
        id: 'jain-300',
        code: 'JAIN300',
        title: 'Verified Jain-Friendly Meals Under ₹300',
        description: 'Vegetarian, Jain-friendly dishes vetted directly against dataset flags.',
        minOrder: 0,
        badge: 'JAIN VERIFIED',
        dishCount: jainDishes.length,
        filterHref: '/?cuisine=all',
      },
      {
        id: 'value-restaurants',
        code: 'VALUEBAND',
        title: 'High-Rated Budget & Moderate Kitchens',
        description: 'Open restaurants in price band ₹–₹₹ sorted by verified rating.',
        minOrder: 0,
        badge: '₹–₹₹ BAND',
        dishCount: topValueRestaurants.length,
        filterHref: '/?maxPriceBand=2',
      },
    ],
    budgetDishes: budgetDishes.map((d) => ({
      id: d.id,
      restaurant_id: d.restaurantId,
      restaurant_name: d.restaurant.name,
      city: d.restaurant.city,
      name: d.name,
      veg_type: d.vegType,
      jain_friendly: d.jainFriendly,
      spice_level: d.spiceLevel,
      allergens: JSON.parse(d.allergens || '[]'),
      price: d.price,
      prep_minutes: d.prepMinutes,
      rating: d.rating,
    })),
    jainDishes: jainDishes.map((d) => ({
      id: d.id,
      restaurant_id: d.restaurantId,
      restaurant_name: d.restaurant.name,
      city: d.restaurant.city,
      name: d.name,
      veg_type: d.vegType,
      jain_friendly: d.jainFriendly,
      spice_level: d.spiceLevel,
      allergens: JSON.parse(d.allergens || '[]'),
      price: d.price,
      prep_minutes: d.prepMinutes,
      rating: d.rating,
    })),
    valueRestaurants: topValueRestaurants.map((r) => serializeRestaurant(r, req.user)),
  });
});
