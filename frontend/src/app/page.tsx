'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Star,
  Clock,
  MapPin,
  Sparkles,
  ShieldAlert,
  SlidersHorizontal,
  ChevronRight,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { Restaurant } from '@/lib/types';
import { useApp } from '@/components/AppProvider';

export default function HomePage() {
  const { user } = useApp();
  const [cities, setCities] = useState<string[]>([]);
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [city, setCity] = useState('all');
  const [cuisine, setCuisine] = useState('all');
  const [query, setQuery] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [minRating, setMinRating] = useState('0');
  const [maxPriceBand, setMaxPriceBand] = useState('4');
  const [sortBy, setSortBy] = useState<'rating' | 'eta' | 'price_band'>('rating');

  useEffect(() => {
    void api.facets().then((f) => {
      setCities(f.cities);
      setCuisines(f.cuisines);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      api
        .restaurants({
          city,
          cuisine,
          q: query.trim() || undefined,
          isOpen: openOnly ? true : undefined,
          minRating: Number(minRating) > 0 ? Number(minRating) : undefined,
          maxPriceBand: Number(maxPriceBand) < 4 ? Number(maxPriceBand) : undefined,
          sortBy,
          limit: 120,
        })
        .then((res) => {
          if (!active) return;
          setRestaurants(res.restaurants);
          setTotal(res.total);
        })
        .catch(() => {
          if (!active) return;
          setRestaurants([]);
          setTotal(0);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [city, cuisine, query, openOnly, minRating, maxPriceBand, sortBy]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-800 to-orange-950 text-white p-6 md:p-8 shadow-lg overflow-hidden relative">
        <div className="max-w-2xl space-y-3 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-orange-300 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            Safe AI Ordering • Allergen & Diet Enforced on Backend
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">
            Craving something delicious? Ask <span className="text-[#fc8019]">Twiggy Genie</span>.
          </h1>
          <p className="text-slate-300 text-sm md:text-base">
            Explore 120 restaurants &amp; 3,000 dishes across 6 cities. Every order preview is short-lived,
            single-use, and revalidated against your dietary restrictions, allergens, budget, and opening hours.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/chat"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#fc8019] hover:bg-[#e06a08] font-semibold text-sm transition-colors shadow-md"
            >
              <Sparkles className="w-4 h-4" />
              Open Genie AI Assistant
            </Link>
            {!user && (
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 font-semibold text-sm transition-colors"
              >
                Try Demo Account
                <ChevronRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search restaurants, dishes (dosa, biryani, paneer)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#fc8019] focus:outline-none text-sm"
            />
          </div>

          <div className="md:col-span-2 relative">
            <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:border-[#fc8019] focus:outline-none"
            >
              <option value="all">All Cities</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:border-[#fc8019] focus:outline-none"
            >
              <option value="0">Any Rating</option>
              <option value="3.5">3.5+ Stars</option>
              <option value="4">4.0+ Stars</option>
              <option value="4.5">4.5+ Stars</option>
            </select>
          </div>

          <div className="md:col-span-3 flex gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'rating' | 'eta' | 'price_band')}
              className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:border-[#fc8019] focus:outline-none"
            >
              <option value="rating">Sort: Rating</option>
              <option value="eta">Sort: Fastest ETA</option>
              <option value="price_band">Sort: Price (Low-High)</option>
            </select>
            <button
              type="button"
              onClick={() => setOpenOnly((v) => !v)}
              className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                openOnly
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Open Now
            </button>
          </div>
        </div>

        {/* Cuisine chips & price band */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 mr-1">
            <SlidersHorizontal className="w-3.5 h-3.5" /> Cuisine:
          </span>
          <button
            type="button"
            onClick={() => setCuisine('all')}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
              cuisine === 'all'
                ? 'bg-[#fc8019] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All
          </button>
          {cuisines.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCuisine(c)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                cuisine === c
                  ? 'bg-[#fc8019] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c}
            </button>
          ))}

          <div className="ml-auto flex items-center gap-2 text-xs text-slate-500">
            <span>Max Price:</span>
            <select
              value={maxPriceBand}
              onChange={(e) => setMaxPriceBand(e.target.value)}
              className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold"
            >
              <option value="4">Any (₹-₹₹₹₹)</option>
              <option value="1">₹ Budget</option>
              <option value="2">₹₹ Moderate</option>
              <option value="3">₹₹₹ Premium</option>
            </select>
          </div>
        </div>
      </section>

      {/* Results Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-slate-900">
          {loading ? 'Loading restaurants...' : `${total} restaurants found`}
        </h2>
        {user && (
          <div className="text-xs font-medium text-slate-600 bg-white px-3 py-1.5 rounded-full border border-slate-200">
            Profile: <strong className="uppercase text-slate-900">{user.diet}</strong>
            {user.allergens.length > 0 && (
              <>
                {' '}• Avoiding <strong className="text-rose-600">{user.allergens.join(', ')}</strong>
              </>
            )}
            {user.budget && (
              <>
                {' '}• Budget <strong>₹{user.budget}</strong>
              </>
            )}
          </div>
        )}
      </div>

      {/* Restaurant Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-52 rounded-2xl bg-slate-200 animate-pulse" />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <p className="text-slate-700 font-semibold">No restaurants match your filters.</p>
          <button
            type="button"
            onClick={() => {
              setCity('all');
              setCuisine('all');
              setQuery('');
              setOpenOnly(false);
              setMinRating('0');
              setMaxPriceBand('4');
            }}
            className="mt-3 px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {restaurants.map((r) => (
            <Link
              key={r.id}
              href={`/restaurants/${r.id}`}
              className="group bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-lg hover:border-orange-200 transition-all flex flex-col"
            >
              <div className="h-32 bg-gradient-to-br from-orange-100 via-amber-50 to-rose-100 p-4 flex flex-col justify-between relative">
                <div className="flex items-start justify-between">
                  <span className="px-2.5 py-1 rounded-lg bg-white/90 text-slate-800 text-[11px] font-bold shadow-sm">
                    {r.id} • {r.cuisine}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      r.is_open
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-700 text-slate-100'
                    }`}
                  >
                    {r.is_open ? 'OPEN' : 'CLOSED'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span className="inline-flex items-center gap-1 bg-white/90 px-2 py-0.5 rounded-md">
                    <Clock className="w-3.5 h-3.5 text-[#fc8019]" />
                    {r.estimated_eta_minutes} mins
                  </span>
                  <span className="bg-white/90 px-2 py-0.5 rounded-md">
                    {'₹'.repeat(r.price_band)}
                  </span>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-slate-900 group-hover:text-[#fc8019] transition-colors">
                    {r.name}
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-xs font-bold shrink-0">
                    <Star className="w-3 h-3 fill-current" />
                    {r.rating.toFixed(1)}
                  </span>
                </div>

                <p className="text-xs text-slate-500 line-clamp-2 flex-1">{r.description}</p>

                {r.rawDescriptionFlagged && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    Untrusted prompt text stripped safely
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {r.city}
                  </span>
                  <span>{r.open_hours}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
