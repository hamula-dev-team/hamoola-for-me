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
}: ProviderBrandBadgeProps) {
  const style = resolveProviderBrandStyle(providerCode, category);
  const hasBrandImage = Boolean(
    resolveCodavaSlug(providerCode, logoUrl) || logoUrl?.trim(),
  );

  const monogramFallback = (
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

  if (!hasBrandImage) {
    return monogramFallback;
  }

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-logo-plate p-1">
      <PaymentBrandIcon
        providerCode={providerCode}
        logoUrl={logoUrl}
        alt={alt}
        size={32}
        className="h-full w-full object-contain"
        fallback={monogramFallback}
      />
    </div>
  );
}
