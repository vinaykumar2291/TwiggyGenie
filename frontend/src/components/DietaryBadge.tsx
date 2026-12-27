'use client';

import React from 'react';
import { Flame } from 'lucide-react';

/** FSSAI-compliant dietary indicator dot (veg / egg / nonveg). */
export function DietaryDot({ type }: { type: string }) {
  const normalized = type.toLowerCase();
  const cls =
    normalized === 'veg' ? 'veg-dot' : normalized === 'egg' ? 'egg-dot' : 'nonveg-dot';
  const label =
    normalized === 'veg'
      ? 'Vegetarian'
      : normalized === 'egg'
        ? 'Contains Egg'
        : 'Non-Vegetarian';
  return <span className={cls} title={label} aria-label={label} />;
}

/** Spice level meter displaying 1–5 flames. */
export function SpiceMeter({ level }: { level: number }) {
  const clamped = Math.min(5, Math.max(1, Math.round(level)));
  return (
    <span
      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-orange-600 tabular-nums"
      title={`Spice level ${clamped} of 5`}
    >
      <Flame className="w-3 h-3 fill-orange-500 text-orange-600" />
      {clamped}/5
    </span>
  );
}

/** Convenience component for comparison tables: renders a diet badge + spice meter. */
export function DietaryBadge({ type, level }: { type: string; level: number }) {
  return (
    <div className="flex items-baseline gap-2">
      <DietaryDot type={type} />
      <span className="text-[10px] font-mono text-slate-400 tabular-nums">{type}</span>
      <SpiceMeter level={level} />
    </div>
  );
}

export default function DietaryBadgeDefault() {
  return null;
}
