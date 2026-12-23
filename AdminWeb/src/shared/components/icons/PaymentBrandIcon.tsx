import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PaymentIcon } from '@codavaio/codava-payment-icons-react';
import {
  CODAVA_LOGO_PREFIX,
  PAYMENT_ICONS_BASE_URL,
  resolveCodavaSlug,
} from './paymentBrandResolver.ts';

export interface PaymentBrandIconProps {
  providerCode?: string | null;
  logoUrl?: string | null;
  alt: string;
  size?: number;
  className?: string;
  fallback?: ReactNode;
}

/**
 * Tier 2 full-color payment brand mark backed by self-hosted `@codavaio/codava-payment-icons`
 * with support for custom HTTPS logo URLs and graceful fallback rendering.
 */
export function PaymentBrandIcon({
  providerCode,
  logoUrl,
  alt,
  size = 32,
  className = 'h-full w-full object-contain',
  fallback = null,
}: PaymentBrandIconProps) {
  const { i18n } = useTranslation();
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const codavaSlug = resolveCodavaSlug(providerCode, logoUrl);
  if (codavaSlug) {
    const key = `codava:${codavaSlug}`;
    if (failedKey !== key) {
      return (
        <PaymentIcon
          name={codavaSlug}
          size={size}
          format="webp"
          locale={i18n.language}
          baseUrl={PAYMENT_ICONS_BASE_URL}
          alt={alt}
          className={className}
          onError={() => setFailedKey(key)}
        />
      );
    }
  }

  const cleanUrl = logoUrl?.trim() || '';
  if (
    cleanUrl &&
    !cleanUrl.startsWith(CODAVA_LOGO_PREFIX) &&
    failedKey !== cleanUrl
  ) {
    return (
      <img
        src={cleanUrl}
        alt={alt}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className={className}
        onError={() => setFailedKey(cleanUrl)}
      />
    );
  }

  return <>{fallback}</>;
}
