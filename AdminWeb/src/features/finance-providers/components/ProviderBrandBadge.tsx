import { useState } from 'react';
import {
  resolveProviderBrandStyle,
  type ProviderCategory,
} from '../types/providers.types.ts';

export interface ProviderBrandBadgeProps {
  providerCode: string;
  category: ProviderCategory;
  logoUrl?: string | null;
  alt: string;
}

/** Tier 2 full-color Yemeni/regional bank & e-wallet brand mark with optional logo URL. */
export function ProviderBrandBadge({
  providerCode,
  category,
  logoUrl,
  alt,
}: ProviderBrandBadgeProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const cleanUrl = logoUrl?.trim() || '';
  const showImg = Boolean(cleanUrl && cleanUrl !== failedUrl);
  const style = resolveProviderBrandStyle(providerCode, category);

  if (showImg) {
    return (
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-surface p-1">
        <img
          src={cleanUrl}
          alt={alt}
          className="h-full w-full object-contain"
          onError={() => setFailedUrl(cleanUrl)}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: style.bg,
        color: style.fg,
        borderColor: style.border,
      }}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border font-mono text-[12px] font-extrabold tracking-tight"
    >
      {style.monogram}
    </div>
  );
}
