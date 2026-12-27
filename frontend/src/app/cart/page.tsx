'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Trash2,
  Plus,
  Minus,
  ShieldCheck,
  AlertTriangle,
  Clock,
  ArrowRight,
  ShoppingBag,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { OrderPreview } from '@/lib/types';
import { useApp } from '@/components/AppProvider';

export default function CartPage() {
  const router = useRouter();
  const { user, cart, loadingAuth, refreshCart, notify } = useApp();

  const [preview, setPreview] = useState<OrderPreview | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [confirmHighValue, setConfirmHighValue] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user?.address) setDeliveryAddress(user.address);
  }, [user]);

  useEffect(() => {
    if (!preview) return;
    const tick = () => {
      const remaining = Math.max(0, Math.floor((new Date(preview.expiresAt).getTime() - Date.now()) / 1000));
      setCountdown(remaining);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [preview]);

  const handleQty = async (dishId: string, nextQty: number) => {
    setBusy(true);
    try {
      await api.updateCartItem(dishId, nextQty);
      setPreview(null);
      await refreshCart();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update cart', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    try {
      await api.clearCart();
      setPreview(null);
      await refreshCart();
      notify('Cart cleared', 'info');
    } finally {
      setBusy(false);
    }
  };

  const handlePreview = async () => {
    setBusy(true);
    setConfirmHighValue(false);
    try {
      const prev = await api.previewOrder();
      setPreview(prev);
      notify('Secure single-use order preview created!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Preview failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!preview) return;
    setBusy(true);
    try {
      const res = await api.placeOrder({
        previewToken: preview.previewToken,
        confirm: true,
        confirmHighValue: preview.requiresHighValueAck ? confirmHighValue : undefined,
        deliveryAddress: deliveryAddress.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      await refreshCart();
      setPreview(null);
      notify(`Order ${res.order.id} placed successfully!`, 'success');
      router.push('/orders');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not place order', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loadingAuth) return <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />;

  if (!user) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
        <ShoppingBag className="w-12 h-12 text-[#fc8019] mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Sign in to view your cart</h1>
        <p className="text-sm text-slate-500">
          Your cart, dietary safety profile, and single-use order preview tokens are securely bound to your account.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#fc8019] text-white font-semibold text-sm hover:bg-[#e06a08]"
        >
          Sign in / Demo Account <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
        <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto" />
        <h1 className="text-xl font-bold text-slate-900">Your cart is empty</h1>
        <p className="text-sm text-slate-500">Browse restaurants or ask Genie AI for a safe meal recommendation.</p>
        <div className="flex justify-center gap-3">
          <Link href="/" className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold">
            Explore Restaurants
          </Link>
          <Link href="/chat" className="px-4 py-2.5 rounded-xl bg-[#fc8019] text-white text-sm font-semibold">
            Ask Genie AI
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Cart Items */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">Your Cart</h1>
              {cart.restaurant && (
                <Link
                  href={`/restaurants/${cart.restaurant.id}`}
                  className="text-sm font-semibold text-[#fc8019] hover:underline"
                >
                  {cart.restaurant.name} ({cart.restaurant.id})
                </Link>
              )}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleClear()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {cart.items.map((item) => (
              <div key={item.dishId} className="py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span
                    className={
                      item.vegType === 'veg' ? 'veg-dot' : item.vegType === 'egg' ? 'egg-dot' : 'nonveg-dot'
                    }
                  />
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{item.name}</div>
                    <div className="text-xs text-slate-500">
                      ₹{item.unitPrice} each • {item.dishId}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleQty(item.dishId, item.quantity - 1)}
                      className="p-1.5 text-slate-600 hover:text-rose-600"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleQty(item.dishId, item.quantity + 1)}
                      className="p-1.5 text-slate-600 hover:text-emerald-600"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="w-16 text-right font-bold text-sm text-slate-900">₹{item.lineTotal}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Delivery Info */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="font-bold text-slate-900 text-sm">Delivery Details</h2>
          <input
            type="text"
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            placeholder="Delivery address"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-[#fc8019] focus:outline-none"
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional cooking / delivery instructions"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-[#fc8019] focus:outline-none"
          />
        </div>
      </div>

      {/* Bill & Secure Preview Checkout */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="font-extrabold text-slate-900 text-lg">Bill Summary</h2>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Item Subtotal</span>
              <span>₹{cart.subtotal}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span>₹{cart.deliveryFee}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST (5%)</span>
              <span>₹{cart.tax}</span>
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between text-base font-extrabold text-slate-900">
              <span>To Pay</span>
              <span>₹{cart.total}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-xl">
            <Clock className="w-4 h-4 text-[#fc8019]" />
            Estimated Delivery: <strong>{cart.etaMinutes} minutes</strong>
          </div>

          {cart.budget !== null && (
            <div
              className={`text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-2 ${
                cart.withinBudget
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {cart.withinBudget ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
              {cart.withinBudget
                ? `Within your budget limit (₹${cart.total} / ₹${cart.budget})`
                : `Exceeds your budget limit (₹${cart.total} > ₹${cart.budget}) — preview will be blocked`}
            </div>
          )}

          {!preview ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePreview()}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors disabled:opacity-60"
            >
              {busy ? 'Creating Secure Preview...' : 'Step 1: Generate Secure Order Preview'}
            </button>
          ) : (
            <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <ShieldCheck className="w-4 h-4" />
                  Single-Use Preview Active
                </span>
                <span className="text-xs font-mono font-bold text-emerald-900 bg-emerald-200 px-2 py-0.5 rounded-md">
                  {countdown}s left
                </span>
              </div>

              <div className="text-[11px] font-mono text-slate-600 break-all bg-white px-2.5 py-1.5 rounded-lg border border-emerald-200">
                Token: {preview.previewToken}
              </div>

              {preview.requiresHighValueAck && (
                <label className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-300 p-2.5 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmHighValue}
                    onChange={(e) => setConfirmHighValue(e.target.checked)}
                    className="mt-0.5 accent-[#fc8019]"
                  />
                  <span>
                    <strong>High-value confirmation required:</strong> This order is ₹{preview.total} (over ₹
                    {preview.highValueThreshold}). I explicitly confirm placing it.
                  </span>
                </label>
              )}

              <button
                type="button"
                disabled={busy || countdown === 0 || (preview.requiresHighValueAck && !confirmHighValue)}
                onClick={() => void handlePlaceOrder()}
                className="w-full py-3 rounded-xl bg-[#fc8019] hover:bg-[#e06a08] text-white font-extrabold text-sm transition-colors disabled:opacity-50"
              >
                {busy
                  ? 'Placing Order...'
                  : countdown === 0
                    ? 'Preview Expired'
                    : `Step 2: Confirm & Place Order (₹${preview.total})`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
