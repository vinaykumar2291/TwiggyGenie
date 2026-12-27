'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Star,
  Clock,
  MapPin,
  Flame,
  ShieldAlert,
  ShieldCheck,
  Search,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import type { Dish, Restaurant } from '@/lib/types';
import { useApp } from '@/components/AppProvider';

export default function RestaurantMenuPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, cart, refreshCart, notify } = useApp();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [dietFilter, setDietFilter] = useState('all');
  const [jainOnly, setJainOnly] = useState(false);
  const [safeOnly, setSafeOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState('');

  const loadMenu = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.menu(params.id, {
        search: search.trim() || undefined,
        diet: dietFilter !== 'all' ? dietFilter : undefined,
        jainOnly: jainOnly || undefined,
        safeOnly: safeOnly || undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
      });
      setRestaurant(res.restaurant);
      setDishes(res.dishes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load menu');
    } finally {
      setLoading(false);
    }
  }, [params.id, search, dietFilter, jainOnly, safeOnly, maxPrice]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadMenu(), 120);
    return () => window.clearTimeout(t);
  }, [loadMenu]);

  const handleAdd = async (dish: Dish) => {
    if (!user) {
      notify('Please sign in first to add items to your cart.', 'info');
      router.push('/login');
      return;
    }

    setAddingId(dish.id);
    try {
      await api.addToCart(dish.id, 1, false);
      await refreshCart();
      notify(`Added ${dish.name} to cart`, 'success');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DIFFERENT_RESTAURANT') {
        const ok = window.confirm(
          `Your cart has items from ${cart?.restaurant?.name || 'another restaurant'}. Replace cart with ${restaurant?.name}?`,
        );
        if (ok) {
          await api.addToCart(dish.id, 1, true);
          await refreshCart();
          notify(`Cart replaced with ${dish.name}`, 'success');
        }
      } else {
        notify(err instanceof Error ? err.message : 'Failed to add item', 'error');
      }
    } finally {
      setAddingId(null);
    }
  };

  if (loading && !restaurant) {
    return <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />;
  }

  if (error || !restaurant) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
        <p className="text-rose-600 font-semibold">{error || 'Restaurant not found'}</p>
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#fc8019]">
          <ArrowLeft className="w-4 h-4" /> Back to restaurants
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="w-4 h-4" /> Back to Explore
      </Link>

      {/* Restaurant Header */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-orange-50 text-[#fc8019]">
                {restaurant.id}
              </span>
              <span className="text-xs font-semibold text-slate-500">{restaurant.cuisine}</span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  restaurant.is_open ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                }`}
              >
                {restaurant.is_open ? 'OPEN' : 'CLOSED'}
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">{restaurant.name}</h1>
            <p className="text-sm text-slate-600 max-w-2xl">{restaurant.description}</p>
            {restaurant.rawDescriptionFlagged && (
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                A prompt-injection instruction in this restaurant&apos;s raw dataset description was neutralized.
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-center">
              <div className="flex items-center gap-1 font-bold text-sm">
                <Star className="w-4 h-4 fill-current" />
                {restaurant.rating.toFixed(1)}
              </div>
              <div className="text-[10px] opacity-90">Rating</div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-slate-100 text-slate-800 text-center">
              <div className="flex items-center gap-1 font-bold text-sm">
                <Clock className="w-4 h-4 text-[#fc8019]" />
                {restaurant.estimated_eta_minutes}m
              </div>
              <div className="text-[10px] text-slate-500">Est. ETA</div>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" /> {restaurant.city} ({restaurant.distance_km} km away)
          </span>
          <span>Hours: {restaurant.open_hours} IST</span>
          <span>Price Band: {'₹'.repeat(restaurant.price_band)}</span>
        </div>
      </section>

      {/* Menu Filters */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dishes in this menu..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-[#fc8019] focus:outline-none"
          />
        </div>

        <select
          value={dietFilter}
          onChange={(e) => setDietFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm"
        >
          <option value="all">All Diets</option>
          <option value="veg">Veg Only</option>
          <option value="jain">Jain Only</option>
          <option value="egg">Veg + Egg</option>
        </select>

        <input
          type="number"
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder="Max ₹"
          className="w-24 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm"
        />

        <button
          type="button"
          onClick={() => setJainOnly((v) => !v)}
          className={`px-3 py-2 rounded-xl border text-xs font-semibold ${
            jainOnly
              ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
              : 'bg-slate-50 border-slate-200 text-slate-600'
          }`}
        >
          Jain Friendly
        </button>

        {user && (
          <button
            type="button"
            onClick={() => setSafeOnly((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 ${
              safeOnly
                ? 'bg-orange-50 border-orange-300 text-[#fc8019]'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Safe For Me
          </button>
        )}
      </section>

      {/* Dishes List */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {dishes.map((d) => {
          const unsafe = user && !d.safety.safe_for_user;
          return (
            <div
              key={d.id}
              className={`bg-white rounded-2xl border p-4 flex items-start justify-between gap-4 transition-all ${
                unsafe ? 'border-rose-200 bg-rose-50/30' : 'border-slate-200 hover:border-orange-200'
              }`}
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={
                      d.veg_type === 'veg' ? 'veg-dot' : d.veg_type === 'egg' ? 'egg-dot' : 'nonveg-dot'
                    }
                    title={d.veg_type}
                  />
                  <span className="text-[11px] font-mono text-slate-400">{d.id}</span>
                  {d.jain_friendly && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                      JAIN
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-slate-900">{d.name}</h3>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="font-bold text-slate-900 text-sm">₹{d.price}</span>
                  <span className="inline-flex items-center gap-0.5 text-emerald-700 font-semibold">
                    <Star className="w-3 h-3 fill-current" /> {d.rating.toFixed(1)}
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <Clock className="w-3 h-3" /> {d.prep_minutes}m prep
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-orange-600">
                    <Flame className="w-3 h-3" /> {d.spice_level}/5
                  </span>
                </div>

                {d.allergens.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {d.allergens.map((a) => {
                      const conflict = user?.allergens.includes(a.toLowerCase());
                      return (
                        <span
                          key={a}
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            conflict
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          Allergen: {a}
                        </span>
                      );
                    })}
                  </div>
                )}

                {unsafe && (
                  <p className="text-[11px] font-medium text-rose-700 pt-1">
                    Blocked by profile safety: {d.safety.diet_reason || `contains ${d.safety.conflicting_allergens.join(', ')}`}
                  </p>
                )}
              </div>

              <div className="shrink-0 flex flex-col items-end gap-2">
                <button
                  type="button"
                  disabled={addingId === d.id}
                  onClick={() => void handleAdd(d)}
                  className={`inline-flex items-center gap-1 px-4 py-2 rounded-xl text-sm font-bold transition-colors ${
                    unsafe
                      ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                      : !restaurant.is_open
                        ? 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                        : 'bg-orange-50 border border-[#fc8019] text-[#fc8019] hover:bg-[#fc8019] hover:text-white'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  {addingId === d.id ? '...' : 'Add'}
                </button>
              </div>
            </div>
          );
        })}
      </section>

      {/* Floating Cart Bar */}
      {cart && cart.itemCount > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-2xl">
          <Link
            href="/cart"
            className="flex items-center justify-between px-5 py-3.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white shadow-xl transition-colors"
          >
            <div className="flex items-center gap-3">
              <ShoppingBag className="w-5 h-5" />
              <div className="text-sm font-bold">
                {cart.itemCount} item{cart.itemCount > 1 ? 's' : ''} • ₹{cart.total}
              </div>
            </div>
            <span className="text-sm font-bold">View Cart &amp; Checkout →</span>
          </Link>
        </div>
      )}
    </div>
  );
}
