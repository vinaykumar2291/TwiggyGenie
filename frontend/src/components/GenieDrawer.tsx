'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Sparkles, X, Send, Bot, User as UserIcon, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { formatINR } from '@/lib/format';
import type { Dish, GenieChatResponse } from '@/lib/types';
import { useApp } from './AppProvider';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: GenieChatResponse;
}

const QUICK_CHIPS = [
  'Dinner under ₹300',
  'Pure veg biryani',
  'Spicy snacks without peanuts',
  'Track my active order',
];

export function GenieDrawer() {
  const router = useRouter();
  const { user, genieDrawerOpen, setGenieDrawerOpen, refreshCart, notify } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hi! I am AI Genie. Tell me your cravings, diet, or budget — I search live menus, enforce safety guardrails, and prepare secure order previews for you.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  if (!genieDrawerOpen) return null;

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    if (!user) {
      notify('Please sign in first to chat with AI Genie.', 'info');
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

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111827]/50 backdrop-blur-sm flex justify-end"
      onClick={() => setGenieDrawerOpen(false)}
    >
      <div
        className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#F8F9FA]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl brand-gradient text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-extrabold text-sm text-[#111827]">AI Genie Concierge</h2>
              <p className="text-[10px] text-slate-500">Live Agentic Tool Execution</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setGenieDrawerOpen(false)}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Chips */}
        <div className="px-4 py-2.5 bg-[#FFF4EE] border-b border-[#FF5200]/20 flex gap-2 overflow-x-auto no-scrollbar">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void sendMessage(chip)}
              className="px-3 py-1 rounded-full bg-white border border-[#FF5200]/30 text-[#FF5200] text-xs font-semibold whitespace-nowrap hover:bg-[#FF5200] hover:text-white transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'assistant' && (
                <div className="w-7 h-7 rounded-full bg-orange-100 text-[#FF5200] flex items-center justify-center shrink-0">
                  <Bot className="w-3.5 h-3.5" />
                </div>
              )}

              <div className={`max-w-[85%] space-y-2.5 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`px-4 py-3 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#111827] text-white rounded-tr-sm'
                      : 'bg-[#F8F9FA] text-[#111827] border border-slate-200 rounded-tl-sm'
                  }`}
                >
                  {m.text}
                </div>

                {/* Inline Recommended Dishes */}
                {m.meta && (m.meta.dishes.length > 0 || m.meta.alternatives.length > 0) && (
                  <div className="grid grid-cols-1 gap-2 pt-1">
                    {(m.meta.alternatives.length > 0 ? m.meta.alternatives : m.meta.dishes).slice(0, 3).map((d) => (
                      <div
                        key={d.id}
                        className="bg-white border border-slate-200 rounded-xl p-2.5 flex items-center justify-between gap-2 shadow-sm"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-[#111827] truncate">{d.name}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {formatINR(d.price)} • {d.restaurant_name || d.restaurant_id}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleQuickAdd(d)}
                          className="p-1.5 rounded-lg bg-[#FFF4EE] text-[#FF5200] hover:bg-[#FF5200] hover:text-white transition-colors shrink-0"
                          title="Add to cart"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {m.role === 'user' && (
                <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <UserIcon className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Bot className="w-4 h-4 animate-pulse text-[#FF5200]" /> Genie is executing MCP tools &amp; enforcing safety...
            </div>
          )}
        </div>

        {/* Input Footer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3 border-t border-slate-200 bg-[#F8F9FA] flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask AI Genie to find or order food safely..."
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm focus:border-[#FF5200] focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-4 py-2.5 rounded-xl brand-gradient text-white font-bold text-sm inline-flex items-center gap-1.5 disabled:opacity-50 shadow-sm"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
