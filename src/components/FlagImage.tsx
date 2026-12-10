import React, { useEffect, useState } from 'react';
import type { FlagSpec } from '../types/game';
import { customFlagToDataUrl, getNiemelaFlagUrls } from '../services/flagService';

interface FlagImageProps {
  flag: FlagSpec;
  alt?: string;
  className?: string;
  fallbackColor?: string;
}

export const FlagImage: React.FC<FlagImageProps> = ({
  flag,
  alt = 'Flag',
  className = 'w-10 h-7 rounded object-cover border border-white/20',
  fallbackColor = '#334155',
}) => {
  const [attempt, setAttempt] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setAttempt(0);
  }, [flag]);

  if (flag.kind === 'custom') {
    return (
      <img
        src={customFlagToDataUrl(flag.config)}
        alt={alt}
        className={className}
        draggable={false}
      />
    );
  }

  if (flag.kind === 'url') {
    if (attempt >= 2) {
      return (
        <div
          className={`${className} flex items-center justify-center text-[10px] font-bold text-white/90`}
          style={{ backgroundColor: fallbackColor }}
        >
          {alt.slice(0, 2).toUpperCase()}
        </div>
      );
    }
    return (
      <img
        src={flag.url}
        alt={alt}
        className={className}
        onError={() => setAttempt(2)}
        draggable={false}
      />
    );
  }

  const [primaryUrl, fallbackUrl] = getNiemelaFlagUrls(flag.id, flag.rev);
  if (attempt >= 2) {
    return (
      <div
        className={`${className} flex items-center justify-center text-[10px] font-bold tracking-wider text-white/90`}
        style={{ backgroundColor: fallbackColor }}
      >
        {flag.id.slice(0, 3).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={attempt === 0 ? primaryUrl : fallbackUrl}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setAttempt((prev) => (prev === 0 ? 1 : 2))}
      draggable={false}
    />
  );
};
