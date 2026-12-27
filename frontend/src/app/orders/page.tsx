'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Receipt, RefreshCw, XCircle, CheckCircle2, Clock, MapPin } from 'lucide-react';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';
import { useApp } from '@/components/AppProvider';

export default function OrdersPage() {
  const { user, loadingAuth, notify } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.listOrders();
      setOrders(res.orders);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load orders', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, notify]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleCancel = async (orderId: string) => {
    const ok = window.confirm('Cancel this order?');
    if (!ok) return;
    setCancellingId(orderId);
    try {
      await api.cancelOrder(orderId, 'Cancelled by user');
      notify('Order cancelled', 'info');
      await loadOrders();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to cancel order', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  if (loadingAuth) return <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />;

  if (!user) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
        <Receipt className="w-12 h-12 text-[#fc8019] mx-auto" />
        <h1 className="text-xl font-bold">Sign in to track your orders</h1>
        <Link
          href="/login"
          className="inline-block px-5 py-2.5 rounded-xl bg-[#fc8019] text-white font-semibold text-sm"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Your Orders</h1>
          <p className="text-sm text-slate-500">Real-time tracking backed by the live Twiggy Genie API</p>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-slate-200 animate-pulse" />
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-3">
          <Receipt className="w-12 h-12 text-slate-300 mx-auto" />
          <p className="font-bold text-slate-800">No orders placed yet</p>
          <Link
            href="/"
            className="inline-block px-4 py-2 rounded-xl bg-[#fc8019] text-white text-sm font-semibold"
          >
            Browse Restaurants
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-lg">
                      {order.restaurant?.name || order.restaurantId}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        order.status === 'CANCELLED'
                          ? 'bg-rose-100 text-rose-700'
                          : order.status === 'DELIVERED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-orange-100 text-[#fc8019]'
                      }`}
                    >
                      {order.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 font-mono">Order ID: {order.id}</div>
                </div>

                <div className="text-right">
                  <div className="text-lg font-extrabold text-slate-900">₹{order.total}</div>
                  <div className="text-xs text-slate-500">
                    {new Date(order.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Status Stepper */}
              {order.status !== 'CANCELLED' ? (
                <div className="grid grid-cols-5 gap-2 pt-1">
                  {order.timeline.map((step) => (
                    <div key={step.step} className="flex flex-col items-center text-center gap-1">
                      <div
                        className={`w-full h-1.5 rounded-full ${
                          step.completed ? 'bg-emerald-500' : 'bg-slate-200'
                        }`}
                      />
                      <span
                        className={`text-[10px] font-semibold flex items-center gap-0.5 ${
                          step.current
                            ? 'text-[#fc8019]'
                            : step.completed
                              ? 'text-emerald-700'
                              : 'text-slate-400'
                        }`}
                      >
                        {step.completed && <CheckCircle2 className="w-3 h-3" />}
                        {step.step.replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 bg-rose-50 px-3 py-2 rounded-xl">
                  <XCircle className="w-4 h-4" />
                  Cancelled {order.cancelledAt ? `on ${new Date(order.cancelledAt).toLocaleString()}` : ''}
                </div>
              )}

              {/* Items */}
              <div className="bg-slate-50 rounded-xl p-3 space-y-1">
                {order.items.map((item) => (
                  <div key={item.dishId} className="flex justify-between text-sm text-slate-700">
                    <span>
                      {item.quantity} × {item.name}
                    </span>
                    <span className="font-semibold">₹{item.lineTotal}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs text-slate-600">
                <div className="flex flex-wrap gap-4">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#fc8019]" /> ETA: {order.etaMinutes} min
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> {order.deliveryAddress}
                  </span>
                </div>

                {order.canCancel && (
                  <button
                    type="button"
                    disabled={cancellingId === order.id}
                    onClick={() => void handleCancel(order.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    {cancellingId === order.id ? 'Cancelling...' : 'Cancel Order'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
