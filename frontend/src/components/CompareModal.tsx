'use client';

import React from 'react';
import { FoodImage } from '@/components/FoodImage';
import { DietaryDot, SpiceMeter } from '@/components/DietaryBadge';
import { formatINR } from '@/lib/format';
import { useApp } from '@/components/AppProvider';

export function CompareModal() {
  const { compareModalOpen, setCompareModalOpen, compareDishes, toggleCompareDish, clearCompareDishes } =
    useApp();

  if (!compareModalOpen || compareDishes.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111827]/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setCompareModalOpen(false)}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden animate-slide-up max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#F8F9FA]">
          <div>
            <h2 className="font-extrabold text-lg text-[#111827]">Dish &amp; Safety Comparison</h2>
            <p className="text-xs text-slate-500">Comparing {compareDishes.length} dishes side by side</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearCompareDishes}
              className="text-xs font-semibold text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-xl"
            >
              Clear All
            </button>
            <button
              type="button"
              onClick={() => setCompareModalOpen(false)}
              className="text-xs font-bold bg-slate-900 text-white px-3 py-1.5 rounded-xl hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {compareDishes.map((dish) => (
              <div key={dish.id} className="bg-[#F8F9FA] rounded-2xl border border-slate-200 p-4 space-y-3 relative">
                <button
                  type="button"
                  onClick={() => toggleCompareDish(dish)}
                  className="absolute top-3 right-3 w-6 h-6 rounded-full bg-white shadow-sm border border-slate-200 text-slate-500 hover:text-rose-600 flex items-center justify-center text-xs font-bold z-10"
                >
                  ×
                </button>

                <FoodImage
                  alt={dish.name}
                  category={dish.name}
                  aspectClass="aspect-[16/9]"
                  className="rounded-xl"
                />

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <DietaryDot type={dish.veg_type} />
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums">{dish.id}</span>
                  </div>
                  <h3 className="font-bold text-sm text-[#111827] line-clamp-1">{dish.name}</h3>
                </div>

                <div className="space-y-2 text-xs pt-2 border-t border-slate-200/60">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Price</span>
                    <span className="font-extrabold text-[#111827] tabular-nums">{formatINR(dish.price)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Rating</span>
                    <span className="font-bold text-[#0F8A65]">★ {dish.rating.toFixed(1)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Prep Time</span>
                    <span className="font-semibold text-slate-700">{dish.prep_minutes} mins</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Spice Level</span>
                    <SpiceMeter level={dish.spice_level} />
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Jain Friendly</span>
                    <span className={dish.jain_friendly ? 'text-[#0F8A65] font-bold' : 'text-slate-400'}>
                      {dish.jain_friendly ? 'Yes' : 'No'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Allergens</span>
                    <span className="font-medium text-rose-600">
                      {dish.allergens.length > 0 ? dish.allergens.join(', ') : 'None'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
