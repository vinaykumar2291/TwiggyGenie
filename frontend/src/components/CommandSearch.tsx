'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, X, Star, Clock, Sparkles, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import type { Restaurant } from '@/lib/types';
import { useApp } from './AppProvider';

export function CommandSearch() {
  const { commandOpen, setCommandOpen, selectedCity, setGenieDrawerOpen } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!commandOpen) return;
    let active = true;
    setLoading(true);
    const t = window.setTimeout(() => {
      api
        .restaurants({
          city: selectedCity,
          q: query.trim() || undefined,
          limit: 10,
        })
        .then((res) => {
          if (active) setResults(res.restaurants);
        })
        .catch(() => {
          if (active) setResults([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [commandOpen, query, selectedCity]);

  if (!commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 px-4"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200">
          <Search className="w-5 h-5 text-[#FF5200] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search restaurants, biryani, dosa, paneer..."
            className="flex-1 text-sm text-[#111827] placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-1.5">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">Searching live catalog...</div>
          ) : results.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No matches found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((r) => (
              <Link
                key={r.id}
                href={`/restaurants/${r.id}`}
                onClick={() => setCommandOpen(false)}
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-[#FFF4EE] transition-colors group"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#111827] group-hover:text-[#FF5200] truncate">
                    {r.name}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <span>{r.cuisine}</span>
                    <span>•</span>
                    <span>{r.city}</span>
                    <span className={r.is_open ? 'text-[#0F8A65] font-semibold' : 'text-rose-600 font-semibold'}>
                      {r.is_open ? 'Open' : 'Closed'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-[#0F8A65] font-bold">
                    <Star className="w-3 h-3 fill-current" />
                    {r.rating.toFixed(1)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-500 font-medium">
                    <Clock className="w-3 h-3" />
                    {r.estimated_eta_minutes}m
                  </span>
                </div>
              </Link>
            ))
          )}
        </div>

        <div className="border-t border-slate-100 bg-[#F8F9FA] px-4 py-3 flex items-center justify-between">
          <span className="text-xs text-slate-500">Need allergen-safe recommendations?</span>
          <button
            type="button"
            onClick={() => {
              setCommandOpen(false);
              setGenieDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF5200] hover:underline"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Ask AI Genie
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
