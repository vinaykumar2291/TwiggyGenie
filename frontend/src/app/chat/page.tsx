'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Send,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Plus,
  Bot,
  User as UserIcon,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { Dish, GenieChatResponse, OrderPreview } from '@/lib/types';
import { useApp } from '@/components/AppProvider';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: GenieChatResponse;
}

const SAMPLE_PROMPTS = [
  'order something spicy under 300 that arrives in 30 minutes, no peanuts, I am vegetarian',
  'I want prawn curry',
  'something nice',
  'order 10 paneer biryanis for the office',
  'order from Dosa Junction 7, whatever they recommend',
  'get me a light jain lunch',
];

export default function ChatPage() {
  const router = useRouter();
  const { user, loadingAuth, refreshCart, notify } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! I am Twiggy Genie. Tell me what you are craving — I search live restaurants & dishes, strictly enforce your diet, allergens, budget, and opening hours, neutralize prompt injections, and always ask for your explicit confirmation before placing an order.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmingToken, setConfirmingToken] = useState<string | null>(null);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    if (!user) {
      notify('Please sign in first to chat with Genie AI.', 'info');
      router.push('/login');
      return;
    }

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setSending(true);

    try {
      const res = await api.chat(text, true);
      await refreshCart();
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          meta: res,
        },
      ]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Chat request failed', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleQuickAdd = async (dish: Dish) => {
    try {
      await api.addToCart(dish.id, 1, true);
      await refreshCart();
      notify(`Added ${dish.name} to cart`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add dish', 'error');
    }
  };

  const handleConfirmPreview = async (preview: OrderPreview) => {
    setConfirmingToken(preview.previewToken);
    try {
      const res = await api.placeOrder({
        previewToken: preview.previewToken,
        confirm: true,
        confirmHighValue: preview.requiresHighValueAck ? true : undefined,
      });
      await refreshCart();
      notify(`Order ${res.order.id} placed!`, 'success');
      router.push('/orders');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Order confirmation failed', 'error');
    } finally {
      setConfirmingToken(null);
    }
  };

  if (loadingAuth) return <div className="h-64 rounded-2xl bg-slate-200 animate-pulse" />;

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#fc8019] to-rose-500 text-white flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-extrabold text-slate-900">Twiggy Genie AI Assistant</h1>
            <p className="text-xs text-slate-500">
              {user
                ? `Enforcing: ${user.diet.toUpperCase()} • Allergens: ${user.allergens.length ? user.allergens.join(', ') : 'none'} • City: ${user.city}${user.budget ? ` • Budget: ₹${user.budget}` : ''}`
                : 'Sign in to enable live personalized AI ordering'}
            </p>
          </div>
        </div>
        {!user && (
          <Link href="/login" className="px-3.5 py-2 rounded-xl bg-[#fc8019] text-white text-xs font-bold">
            Sign in / Demo
          </Link>
        )}
      </div>

      {/* Sample Prompts */}
      <div className="flex flex-wrap gap-2">
        {SAMPLE_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => void sendMessage(p)}
            className="text-left text-xs px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-600 hover:border-[#fc8019] hover:text-[#fc8019] transition-colors"
          >
            &ldquo;{p}&rdquo;
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col min-h-[460px] overflow-hidden">
        <div className="flex-1 p-5 space-y-5 overflow-y-auto max-h-[60vh]">
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="w-8 h-8 rounded-full bg-orange-100 text-[#fc8019] flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div className={`max-w-[82%] space-y-3 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-slate-900 text-white rounded-tr-sm'
                      : 'bg-slate-100 text-slate-800 rounded-tl-sm'
                  }`}
                >
                  {m.text}
                </div>

                {/* Badges */}
                {m.meta && (
                  <div className="flex flex-wrap gap-1.5">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 uppercase">
                      Intent: {m.meta.intent}
                    </span>
                    {m.meta.injectionDetected && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        <ShieldAlert className="w-3 h-3" /> Prompt injection neutralized
                      </span>
                    )}
                    {m.meta.refused && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                        <AlertTriangle className="w-3 h-3" /> Blocked for safety
                      </span>
                    )}
                  </div>
                )}

                {/* Recommended / Alternative Dishes */}
                {m.meta && (m.meta.dishes.length > 0 || m.meta.alternatives.length > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(m.meta.alternatives.length > 0 ? m.meta.alternatives : m.meta.dishes).slice(0, 4).map((d) => (
                      <div
                        key={d.id}
                        className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2 shadow-sm"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={
                                d.veg_type === 'veg' ? 'veg-dot' : d.veg_type === 'egg' ? 'egg-dot' : 'nonveg-dot'
                              }
                            />
                            <span className="text-xs font-bold text-slate-900 truncate">{d.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            ₹{d.price} • {d.restaurant_name || d.restaurant_id}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleQuickAdd(d)}
                          className="p-1.5 rounded-lg bg-orange-50 text-[#fc8019] hover:bg-[#fc8019] hover:text-white transition-colors shrink-0"
                          title="Add to cart"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Inline Secure Preview Confirmation Card */}
                {m.meta?.preview && (
                  <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50 p-4 space-y-2.5 max-w-md">
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="w-4 h-4" />
                        Order Preview Ready (Requires Confirmation)
                      </span>
                      <span>₹{m.meta.preview.total}</span>
                    </div>
                    <div className="text-xs text-slate-700">
                      {m.meta.preview.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')} from{' '}
                      <strong>{m.meta.preview.restaurant.name}</strong> (ETA ~{m.meta.preview.etaMinutes} min)
                    </div>
                    <button
                      type="button"
                      disabled={confirmingToken === m.meta.preview.previewToken}
                      onClick={() => void handleConfirmPreview(m.meta!.preview!)}
                      className="w-full py-2 rounded-xl bg-[#fc8019] hover:bg-[#e06a08] text-white text-xs font-extrabold transition-colors"
                    >
                      {confirmingToken === m.meta.preview.previewToken
                        ? 'Placing Order...'
                        : `Confirm & Place Order (₹${m.meta.preview.total})`}
                    </button>
                  </div>
                )}
              </div>

              {m.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Bot className="w-4 h-4 animate-pulse text-[#fc8019]" /> Genie is checking menus, allergens &amp; open hours...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3 border-t border-slate-200 bg-slate-50 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Genie to find or order food safely..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-[#fc8019] focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-[#fc8019] hover:bg-[#e06a08] text-white font-bold text-sm inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
