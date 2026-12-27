import type {
  CartState,
  DietType,
  Dish,
  GenieChatResponse,
  OffersResponse,
  Order,
  OrderPreview,
  Restaurant,
  UserProfile,
} from './types';

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000/api';

const TOKEN_KEY = 'twiggy_genie_token';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(message: string, status: number, code: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {},
): Promise<T> {
  const token = options.token !== undefined ? options.token : getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data.error || `Request failed (${res.status})`,
      res.status,
      data.code || 'API_ERROR',
      data.details,
    );
  }
  return data as T;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<{ token: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: { email, password },
      token: null,
    }),
  register: (payload: {
    email: string;
    password: string;
    name: string;
    diet?: DietType;
    allergens?: string[];
    city?: string;
    budget?: number | null;
  }) =>
    request<{ token: string; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: payload,
      token: null,
    }),
  evalToken: (payload: {
    email?: string;
    name?: string;
    diet?: DietType;
    allergens?: string[];
    city?: string;
    budget?: number | null;
  }) =>
    request<{ token: string; user: UserProfile }>('/eval/token', {
      method: 'POST',
      body: payload,
      token: null,
    }),
  me: () => request<{ user: UserProfile }>('/auth/me'),
  updateProfile: (payload: Partial<Pick<UserProfile, 'name' | 'diet' | 'allergens' | 'city' | 'budget' | 'address'>>) =>
    request<{ user: UserProfile }>('/auth/profile', { method: 'PATCH', body: payload }),

  // Discovery
  facets: () => request<{ cities: string[]; cuisines: string[] }>('/restaurants/meta/facets'),
  restaurants: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
    }
    const query = qs.toString();
    return request<{ total: number; restaurants: Restaurant[] }>(`/restaurants${query ? `?${query}` : ''}`);
  },
  menu: (
    restaurantId: string,
    params: Record<string, string | number | boolean | undefined> = {},
  ) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
    }
    const query = qs.toString();
    return request<{
      restaurant: Restaurant;
      totalDishes: number;
      filteredCount: number;
      dishes: Dish[];
    }>(`/restaurants/${encodeURIComponent(restaurantId)}/menu${query ? `?${query}` : ''}`);
  },

  // Cart
  getCart: () => request<CartState>('/cart'),
  addToCart: (dishId: string, quantity = 1, replaceCart = false) =>
    request<CartState>('/cart/items', { method: 'POST', body: { dishId, quantity, replaceCart } }),
  updateCartItem: (dishId: string, quantity: number) =>
    request<CartState>(`/cart/items/${encodeURIComponent(dishId)}`, { method: 'PATCH', body: { quantity } }),
  clearCart: () => request<CartState>('/cart', { method: 'DELETE' }),

  // Orders
  previewOrder: (payload: { maxBudget?: number; ignoreProfileBudget?: boolean } = {}) =>
    request<OrderPreview>('/orders/preview', { method: 'POST', body: payload }),
  placeOrder: (payload: {
    previewToken: string;
    confirm: boolean;
    confirmHighValue?: boolean;
    deliveryAddress?: string;
    notes?: string;
  }) => request<{ order: Order }>('/orders', { method: 'POST', body: payload }),
  listOrders: () => request<{ orders: Order[] }>('/orders'),
  trackOrder: (id: string) => request<{ order: Order }>(`/orders/${encodeURIComponent(id)}`),
  cancelOrder: (id: string, reason?: string) =>
    request<{ order: Order }>(`/orders/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: { reason },
    }),

  // AI Genie Chat
  chat: (message: string, autoPrepareCart = true) =>
    request<GenieChatResponse>('/chat', { method: 'POST', body: { message, autoPrepareCart } }),

  // Offers & live value bands
  offers: (city?: string) =>
    request<OffersResponse>(`/offers${city && city !== 'all' ? `?city=${encodeURIComponent(city)}` : ''}`),
};
