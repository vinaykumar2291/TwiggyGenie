'use client';

import React from 'react';
import { Sparkles, ShoppingBag, ArrowRight } from 'lucide-react';
import { CartDrawer } from './CartDrawer';
import { GenieDrawer } from './GenieDrawer';
import { CommandSearch } from './CommandSearch';
import { CompareModal } from './CompareModal';
import { useApp } from './AppProvider';

export function FloatingBar() {
  const { cart, setCartDrawerOpen, setGenieDrawerOpen, compareDishes, setCompareModalOpen } = useApp();

  return (
    <>
      <CartDrawer />
      <GenieDrawer />
      <CommandSearch />
      <CompareModal />

      {/* Floating Compare Bar */}
      {compareDishes.length > 0 && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#111827] text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-4 animate-slide-up">
          <span className="text-xs font-bold">Compare ({compareDishes.length}/3)</span>
          <button
            type="button"
            onClick={() => setCompareModalOpen(true)}
            className="px-3 py-1.5 rounded-xl brand-gradient text-white text-xs font-extrabold shadow-sm hover:opacity-95"
          >
            View Comparison →
          </button>
        </div>
      )}

      {/* Floating Cart Pill (Mobile/Desktop Quick Access) */}
      {cart && cart.itemCount > 0 && (
        <div className="fixed bottom-20 md:bottom-6 right-6 z-40 md:hidden">
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="flex items-center gap-2.5 px-4 py-3 rounded-2xl brand-gradient text-white shadow-2xl font-extrabold text-sm tabular-nums animate-slide-up"
          >
            <ShoppingBag className="w-5 h-5" />
            <span>{cart.itemCount} items</span>
            <span className="border-l border-white/30 pl-2.5">{cart.total}</span>
          </button>
        </div>
      )}
    </>
  );
}
