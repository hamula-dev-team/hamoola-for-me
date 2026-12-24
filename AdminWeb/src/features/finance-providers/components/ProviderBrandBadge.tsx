import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { resolveCodavaSlug } from '../../../shared/components/icons/paymentBrandResolver.ts';
import {
  resolveProviderBrandStyle,
  type ProviderCategory,
} from '../types/providers.types.ts';

export interface ProviderBrandBadgeProps {
  providerCode: string;
  category: ProviderCategory;
  logoUrl?: string | null;
  alt: string;
  size?: 'md' | 'lg';
}

/**
 * Tier 2 full-color Yemeni/regional bank & e-wallet brand mark powered by
 * self-hosted `@codavaio/codava-payment-icons`, with custom HTTPS URL override
 * and colored monogram fallback.
 */
export function ProviderBrandBadge({
  providerCode,
  category,
  logoUrl,
  alt,
  size = 'md',
}: ProviderBrandBadgeProps) {
  const style = resolveProviderBrandStyle(providerCode, category);
  const hasBrandImage = Boolean(
    resolveCodavaSlug(providerCode, logoUrl) || logoUrl?.trim(),
  );

  const boxClass =
    size === 'lg'
      ? 'h-12 w-12 rounded-[14px] p-1.5 shadow-2xs'
      : 'h-10 w-10 rounded-[10px] p-1';
  const iconPx = size === 'lg' ? 36 : 32;
  const monogramText = size === 'lg' ? 'text-[13px]' : 'text-[12px]';

  const monogramFallback = (
    <div
      style={{
        backgroundColor: style.bg,
        color: style.fg,
        borderColor: style.border,
      }}
      className={`flex shrink-0 items-center justify-center border font-mono font-extrabold tracking-tight ${boxClass} ${monogramText}`}
    >
      {style.monogram}
    </div>
  );

  if (!hasBrandImage) {
    return monogramFallback;
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-line-subtle bg-logo-plate ${boxClass}`}
    >
      <PaymentBrandIcon
        providerCode={providerCode}
        logoUrl={logoUrl}
        alt={alt}
        size={iconPx}
        className="h-full w-full object-contain"
        fallback={monogramFallback}
      />
    </div>
  );
}
