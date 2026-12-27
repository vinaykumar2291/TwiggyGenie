'use client';

import { useState } from 'react';
import { getCuisineVisual } from '@/lib/format';

interface FoodImageProps {
  src?: string | null;
  alt: string;
  category?: string | null;
  aspectClass?: string;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Resilient food media component with aspect-ratio locking (prevents CLS),
 * smooth blur-up transition, and curated cuisine-specific fallbacks.
 */
export function FoodImage({
  src,
  alt,
  category,
  aspectClass = 'aspect-[16/10]',
  className = '',
  children,
}: FoodImageProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const visual = getCuisineVisual(category);

  const showImage = Boolean(src) && !failed;

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${visual.bg} ${aspectClass} ${className}`}
    >
      {showImage ? (
        <img
          src={src!}
          alt={alt}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover transition-all duration-500 ${
            loaded ? 'opacity-100 blur-0 scale-100' : 'opacity-0 blur-sm scale-105'
          }`}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center select-none">
          <div className="w-24 h-24 rounded-full bg-white/45 blur-xl absolute" />
          <span
            className="text-5xl md:text-6xl drop-shadow-sm transition-transform duration-300 group-hover:scale-110 relative z-0"
            role="img"
            aria-label={alt}
          >
            {visual.emoji}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}
