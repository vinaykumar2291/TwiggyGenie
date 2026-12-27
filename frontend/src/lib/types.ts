export type DietType = 'veg' | 'jain' | 'egg' | 'nonveg';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
  diet: DietType;
  allergens: string[];
  city: string;
  budget: number | null;
  lat: number;
  lng: number;
  address: string;
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  rawDescriptionFlagged: boolean;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  open_now: boolean;
  within_open_hours: boolean;
  price_band: number;
  estimated_eta_minutes: number;
  distance_km: number;
}

export interface DishSafety {
  diet_safe: boolean;
  diet_reason: string | null;
  allergen_safe: boolean;
  conflicting_allergens: string[];
  safe_for_user: boolean;
}

export interface Dish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: 'veg' | 'egg' | 'nonveg';
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
  safety: DishSafety;
  restaurant_name?: string;
  restaurant_city?: string;
  eta_minutes?: number;
}

export interface CartItem {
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

export interface CartState {
  restaurant: Restaurant | null;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  etaMinutes: number;
  budget: number | null;
  withinBudget: boolean;
  requiresHighValueAck: boolean;
  cartHash: string;
}

export interface OrderPreview {
  previewToken: string;
  restaurant: Restaurant;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  etaMinutes: number;
  expiresAt: string;
  ttlSeconds: number;
  requiresHighValueAck: boolean;
  confirmationRequired: boolean;
  highValueThreshold: number;
  message: string;
}

export interface OrderTimelineStep {
  step: string;
  completed: boolean;
  current: boolean;
}

export interface Order {
  id: string;
  restaurantId: string;
  restaurant: { id: string; name: string; city: string; cuisine: string } | null;
  status: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  etaMinutes: number;
  deliveryAddress: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  canCancel: boolean;
  timeline: OrderTimelineStep[];
}

export interface GenieChatResponse {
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
  restaurants: Restaurant[];
  dishes: Dish[];
  alternatives: Dish[];
  preview: OrderPreview | null;
  actions: Array<{ type: string; data?: unknown }>;
}

export interface OfferCampaign {
  id: string;
  code: string;
  title: string;
  description: string;
  minOrder: number;
  badge: string;
  dishCount: number;
  filterHref: string;
}

export interface OffersResponse {
  pricing: {
    deliveryFeeFlat: number;
    taxRate: number;
    highValueThreshold: number;
  };
  campaigns: OfferCampaign[];
  budgetDishes: Array<{
    id: string;
    restaurant_id: string;
    restaurant_name: string;
    city: string;
    name: string;
    veg_type: 'veg' | 'egg' | 'nonveg';
    jain_friendly: boolean;
    spice_level: number;
    allergens: string[];
    price: number;
    prep_minutes: number;
    rating: number;
  }>;
  jainDishes: Array<{
    id: string;
    restaurant_id: string;
    restaurant_name: string;
    city: string;
    name: string;
    veg_type: 'veg' | 'egg' | 'nonveg';
    jain_friendly: boolean;
    spice_level: number;
    allergens: string[];
    price: number;
    prep_minutes: number;
    rating: number;
  }>;
  valueRestaurants: Restaurant[];
}
