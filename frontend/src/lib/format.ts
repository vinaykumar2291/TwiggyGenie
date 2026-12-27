import type { Dish } from './types';

/**
 * Formats an INR amount consistently across the app (e.g., ₹99, ₹1,299).
 */
export function formatINR(amount: number | null | undefined): string {
  const safe = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

/**
 * Calculates an indicative price for two from actual dish prices when available,
 * or falls back transparently to restaurant price_band (1-4).
 */
export function calculateIndicativePriceForTwo(
  dishes?: Pick<Dish, 'price'>[] | null,
  priceBand = 2,
): { amount: number; label: string; isEstimate: true } {
  if (dishes && dishes.length > 0) {
    const sorted = [...dishes].map((d) => d.price).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const amount = Math.round((median * 2) / 10) * 10;
    return {
      amount,
      label: `${formatINR(amount)} for two (est.)`,
      isEstimate: true,
    };
  }
  const bandMap: Record<number, number> = { 1: 300, 2: 500, 3: 800, 4: 1200 };
  const amount = bandMap[priceBand] ?? 500;
  return {
    amount,
    label: `${formatINR(amount)} for two (est.)`,
    isEstimate: true,
  };
}

export function inferDishCategory(name: string): string {
  const n = name.toLowerCase();
  if (/dosa|idli|vada|upma|uttapam|pongal/.test(n)) return 'South Indian';
  if (/biryani|pulao|rice/.test(n)) return 'Biryani & Rice';
  if (/dessert|cake|halwa|jamun|payasam|kheer|ice cream|brownie|sweet|laddu|kulfi/.test(n)) return 'Desserts';
  if (/chaat|pani puri|samosa|pakora|pav|tikki|bhel|roll|momos/.test(n)) return 'Starters & Chaat';
  if (/naan|roti|paratha|kulcha|bread/.test(n)) return 'Breads';
  if (/noodle|manchurian|chilli|soup|dimsum|wok/.test(n)) return 'Asian & Wok';
  if (/salad|bowl|smoothie|juice|lassi|shake|tea|coffee|drink/.test(n)) return 'Healthy & Beverages';
  if (/curry|masala|makhani|dal|paneer|chicken|mutton|prawn|fish|korma|kadai/.test(n)) return 'Mains & Curries';
  return 'Chef Specials';
}

export function formatEta(minutes: number): string {
  const low = Math.max(10, minutes - 5);
  const high = minutes + 5;
  return `${low}–${high} mins`;
}

export const CATEGORY_ITEMS = [
  { id: 'all', label: 'All', emoji: '🍽️' },
  { id: 'Biryani', label: 'Biryani', emoji: '🍛' },
  { id: 'South Indian', label: 'South Indian', emoji: '🥞' },
  { id: 'North Indian', label: 'North Indian', emoji: '🥘' },
  { id: 'Chinese', label: 'Chinese', emoji: '🍜' },
  { id: 'Street Food', label: 'Street Food', emoji: '🌮' },
  { id: 'Desserts', label: 'Desserts', emoji: '🍰' },
  { id: 'Healthy', label: 'Healthy', emoji: '🥗' },
] as const;

export const CUISINE_GRADIENTS: Record<string, { bg: string; emoji: string; accent: string }> = {
  'South Indian': {
    bg: 'from-amber-100 via-orange-50 to-emerald-50',
    emoji: '🥞',
    accent: 'text-amber-700',
  },
  'North Indian': {
    bg: 'from-orange-100 via-amber-50 to-rose-100',
    emoji: '🥘',
    accent: 'text-orange-700',
  },
  Biryani: {
    bg: 'from-orange-200/80 via-amber-100 to-yellow-50',
    emoji: '🍛',
    accent: 'text-orange-800',
  },
  Chinese: {
    bg: 'from-rose-100 via-orange-50 to-amber-100',
    emoji: '🍜',
    accent: 'text-rose-700',
  },
  'Street Food': {
    bg: 'from-yellow-100 via-orange-100 to-red-50',
    emoji: '🌮',
    accent: 'text-orange-700',
  },
  Desserts: {
    bg: 'from-pink-100 via-rose-50 to-purple-100',
    emoji: '🍰',
    accent: 'text-pink-700',
  },
  Healthy: {
    bg: 'from-emerald-100 via-teal-50 to-lime-50',
    emoji: '🥗',
    accent: 'text-emerald-700',
  },
};

export function getCuisineVisual(cuisine?: string | null) {
  if (!cuisine) {
    return {
      bg: 'from-slate-100 via-orange-50 to-amber-50',
      emoji: '🍽️',
      accent: 'text-slate-700',
    };
  }
  return (
    CUISINE_GRADIENTS[cuisine] || {
      bg: 'from-orange-100 via-amber-50 to-slate-100',
      emoji: '🍽️',
      accent: 'text-orange-700',
    }
  );
}
