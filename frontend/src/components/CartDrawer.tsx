'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingBag, X, Trash2, Plus, Minus, ShieldCheck, ArrowRight } from 'lucide-react';
import { api } from '@/lib/api';
import { formatINR } from '@/lib/format';
import { useApp } from './AppProvider';

export function CartDrawer() {
  const router = useRouter();
  const { user, cart, cartDrawerOpen, setCartDrawerOpen, refreshCart, notify } = useApp();
  const [busy, setBusy] = useState(false);

  if (!cartDrawerOpen) return null;

  const handleQty = async (dishId: string, qty: number) => {
    setBusy(true);
    try {
      await api.updateCartItem(dishId, qty);
      await refreshCart();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update item', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    try {
      await api.clearCart();
      await refreshCart();
      notify('Cart cleared', 'info');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-sm flex justify-end"
      onClick={() => setCartDrawerOpen(false)}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#F8F9FA]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#FF5200]" />
            <h2 className="font-extrabold text-base text-[#111827]">Your Cart</h2>
            {cart && cart.itemCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#FF5200]/10 text-[#FF5200] text-xs font-bold tabular-nums">
                {cart.itemCount} items
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {!user ? (
            <div className="text-center py-12 space-y-3">
              <p className="text-sm font-semibold text-slate-700">Please sign in to view your cart.</p>
              <Link
                href="/login"
                onClick={() => setCartDrawerOpen(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl brand-gradient text-white text-xs font-bold"
              >
                Sign in <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : !cart || cart.items.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="font-bold text-slate-800">Your cart is empty</p>
              <p className="text-xs text-slate-500">Add delicious items from any open restaurant menu.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.restaurant && (
                <div className="bg-[#FFF4EE] border border-[#FF5200]/30 rounded-2xl p-3 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#FF5200]">
                      Ordering from
                    </div>
                    <div className="font-extrabold text-sm text-[#111827]">{cart.restaurant.name}</div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleClear()}
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:bg-rose-50 px-2.5 py-1 rounded-lg"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear
                  </button>
                </div>
              )}

              <div className="divide-y divide-slate-100">
                {cart.items.map((item) => (
                  <div key={item.dishId} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-sm text-[#111827] truncate">{item.name}</div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {formatINR(item.unitPrice)} each
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="inline-flex items-center rounded-xl border border-slate-200 bg-[#F8F9FA]">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleQty(item.dishId, item.quantity - 1)}
                          className="p-1.5 text-slate-600 hover:text-rose-600"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleQty(item.dishId, item.quantity + 1)}
                          className="p-1.5 text-slate-600 hover:text-emerald-600"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="w-16 text-right font-extrabold text-xs text-[#111827] tabular-nums">
                        {formatINR(item.lineTotal)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer & Checkout button */}
        {cart && cart.items.length > 0 && (
          <div className="p-5 border-t border-slate-200 bg-[#F8F9FA] space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-semibold tabular-nums">{formatINR(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Delivery &amp; Taxes</span>
                <span className="font-semibold tabular-nums">
                  {formatINR(cart.deliveryFee + cart.tax)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-extrabold text-[#111827]">
                <span>Total Payable</span>
                <span className="text-[#FF5200] tabular-nums">{formatINR(cart.total)}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#0F8A65] bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-200">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Dietary safety &amp; allergen guard strictly enforced on backend.
            </div>

            <Link
              href="/cart"
              onClick={() => setCartDrawerOpen(false)}
              className="w-full py-3.5 rounded-xl brand-gradient hover:opacity-95 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-opacity"
            >
              Proceed to Secure Checkout <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
