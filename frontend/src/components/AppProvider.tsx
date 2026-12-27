'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '@/lib/api';
import type { CartState, Dish, Restaurant, UserProfile } from '@/lib/types';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: UserProfile | null;
  token: string | null;
  cart: CartState | null;
  loadingAuth: boolean;
  selectedCity: string;
  setSelectedCity: (city: string) => void;
  setSession: (token: string, user: UserProfile) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  notify: (message: string, type?: Toast['type']) => void;
  // Drawers & overlays
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  genieDrawerOpen: boolean;
  setGenieDrawerOpen: (open: boolean) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  // Persisted personalization
  favoriteRestaurantIds: string[];
  toggleFavoriteRestaurant: (id: string) => void;
  favoriteDishIds: string[];
  toggleFavoriteDish: (id: string) => void;
  recentlyViewed: Restaurant[];
  recordRecentlyViewed: (restaurant: Restaurant) => void;
  // Side-by-side compare
  compareDishes: Dish[];
  toggleCompareDish: (dish: Dish) => void;
  clearCompareDishes: () => void;
  compareModalOpen: boolean;
  setCompareModalOpen: (open: boolean) => void;
}

const CITY_KEY = 'twiggy_selected_city';
const FAV_REST_KEY = 'twiggy_fav_restaurants';
const FAV_DISH_KEY = 'twiggy_fav_dishes';
const RECENT_KEY = 'twiggy_recent_restaurants';

const AppContext = createContext<AppContextValue | undefined>(undefined);

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [cart, setCart] = useState<CartState | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const [selectedCity, setSelectedCityState] = useState<string>('all');
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [genieDrawerOpen, setGenieDrawerOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [favoriteRestaurantIds, setFavoriteRestaurantIds] = useState<string[]>([]);
  const [favoriteDishIds, setFavoriteDishIds] = useState<string[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<Restaurant[]>([]);

  const [compareDishes, setCompareDishes] = useState<Dish[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const notify = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  // Hydrate persisted client preferences
  useEffect(() => {
    setSelectedCityState(readStorage<string>(CITY_KEY, 'all'));
    setFavoriteRestaurantIds(readStorage<string[]>(FAV_REST_KEY, []));
    setFavoriteDishIds(readStorage<string[]>(FAV_DISH_KEY, []));
    setRecentlyViewed(readStorage<Restaurant[]>(RECENT_KEY, []));
  }, []);

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const setSelectedCity = useCallback((city: string) => {
    setSelectedCityState(city);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(CITY_KEY, JSON.stringify(city));
    }
  }, []);

  const toggleFavoriteRestaurant = useCallback(
    (id: string) => {
      setFavoriteRestaurantIds((prev) => {
        const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(FAV_REST_KEY, JSON.stringify(next));
        }
        notify(prev.includes(id) ? 'Removed from favorites' : 'Saved to favorites', 'info');
        return next;
      });
    },
    [notify],
  );

  const toggleFavoriteDish = useCallback(
    (id: string) => {
      setFavoriteDishIds((prev) => {
        const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(FAV_DISH_KEY, JSON.stringify(next));
        }
        notify(prev.includes(id) ? 'Removed dish from favorites' : 'Saved dish to favorites', 'info');
        return next;
      });
    },
    [notify],
  );

  const recordRecentlyViewed = useCallback((restaurant: Restaurant) => {
    setRecentlyViewed((prev) => {
      const next = [restaurant, ...prev.filter((r) => r.id !== restaurant.id)].slice(0, 8);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      }
      return next;
    });
  }, []);

  const toggleCompareDish = useCallback(
    (dish: Dish) => {
      setCompareDishes((prev) => {
        if (prev.some((d) => d.id === dish.id)) {
          return prev.filter((d) => d.id !== dish.id);
        }
        if (prev.length >= 3) {
          notify('You can compare up to 3 dishes at once.', 'info');
          return prev;
        }
        return [...prev, dish];
      });
    },
    [notify],
  );

  const clearCompareDishes = useCallback(() => setCompareDishes([]), []);

  const refreshCart = useCallback(async () => {
    const current = getStoredToken();
    if (!current) {
      setCart(null);
      return;
    }
    try {
      const nextCart = await api.getCart();
      setCart(nextCart);
    } catch {
      setCart(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const current = getStoredToken();
    if (!current) {
      setUser(null);
      setToken(null);
      setCart(null);
      return;
    }
    try {
      const res = await api.me();
      setUser(res.user);
      setToken(current);
      await refreshCart();
    } catch {
      setStoredToken(null);
      setUser(null);
      setToken(null);
      setCart(null);
    }
  }, [refreshCart]);

  const setSession = useCallback(
    async (newToken: string, newUser: UserProfile) => {
      setStoredToken(newToken);
      setToken(newToken);
      setUser(newUser);
      await refreshCart();
    },
    [refreshCart],
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    setCart(null);
    setCartDrawerOpen(false);
    notify('Signed out', 'info');
  }, [notify]);

  useEffect(() => {
    void (async () => {
      await refreshUser();
      setLoadingAuth(false);
    })();
  }, [refreshUser]);

  return (
    <AppContext.Provider
      value={{
        user,
        token,
        cart,
        loadingAuth,
        selectedCity,
        setSelectedCity,
        setSession,
        logout,
        refreshUser,
        refreshCart,
        notify,
        cartDrawerOpen,
        setCartDrawerOpen,
        genieDrawerOpen,
        setGenieDrawerOpen,
        commandOpen,
        setCommandOpen,
        favoriteRestaurantIds,
        toggleFavoriteRestaurant,
        favoriteDishIds,
        toggleFavoriteDish,
        recentlyViewed,
        recordRecentlyViewed,
        compareDishes,
        toggleCompareDish,
        clearCompareDishes,
        compareModalOpen,
        setCompareModalOpen,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div className="fixed bottom-20 md:bottom-5 right-4 z-[60] flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl shadow-xl text-sm font-medium border animate-slide-up pointer-events-auto ${
              t.type === 'success'
                ? 'bg-emerald-950 text-white border-emerald-700'
                : t.type === 'error'
                  ? 'bg-rose-950 text-white border-rose-700'
                  : 'bg-[#111827] text-white border-slate-700'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
