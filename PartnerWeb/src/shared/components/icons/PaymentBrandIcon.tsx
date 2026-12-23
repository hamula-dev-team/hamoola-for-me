import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { getIcon } from '@codavaio/codava-payment-icons';
import { PaymentIcon } from '@codavaio/codava-payment-icons-react';

export const CODAVA_LOGO_PREFIX = 'codava:';
export const PAYMENT_ICONS_BASE_URL = '/payment-icons';

/**
 * Default Tier 2 mapping from Hamoola seeded `provider_code` values to official
 * Codava Payment Icons slugs.
 */
export const PROVIDER_CODE_TO_CODAVA_SLUG: Readonly<Record<string, string>> = {
  AL_KURAIMI_BANK: 'al-kuraimi-islamic-microfinance-bank',
  KURIMI: 'al-kuraimi-islamic-microfinance-bank',
  MFLOOS: 'm-floos',
  JAWALI_WALLET: 'jawali',
  JAWALI: 'jawali',
  ONE_CASH_WALLET: 'one-cash',
  ONECASH: 'one-cash',
  JAIB_WALLET: 'jaib',
  JAIB: 'jaib',
  FLOOSAK_WALLET: 'floosak',
  FLOOSAK: 'floosak',
  CAC_BANK_MM: 'cac-bank',
  CAC_BANK: 'cac-bank',
  TADHAMON_BANK: 'tadhamon-bank',
  TADAMON: 'tadhamon-bank',
  CASH_PAY_WALLET: 'cash-wallet',
  CASHPAY: 'cash-wallet',
  PYES_AL_AMAL: 'pyes',
  PYESS: 'pyes',
  SABACASH_WALLET: 'saba-cash',
  SABACASH: 'saba-cash',
  SHAMIL_MONEY: 'shamil-money',
  ALSHAMEL: 'shamil-money',
  AL_NAJM_EXPRESS: 'annajm-transfer',
  AL_IMTIYAZ_EXPRESS: 'al-emtiaz-transfer',
  KURAIMI_EXPRESS: 'kuraimi-express',
  YEMEN_EXPRESS: 'yemen-express',
  AL_HAZMI_EXPRESS: 'hazmi-transfer',
};

export function extractCodavaSlug(logoUrl?: string | null): string | null {
  const trimmed = logoUrl?.trim();
  if (!trimmed || !trimmed.startsWith(CODAVA_LOGO_PREFIX)) return null;
  const slug = trimmed.slice(CODAVA_LOGO_PREFIX.length).trim().toLowerCase();
  return slug && getIcon(slug) ? slug : null;
}

export function resolveCodavaSlug(
  providerCode?: string | null,
  logoUrl?: string | null,
): string | null {
  const fromLogo = extractCodavaSlug(logoUrl);
  if (fromLogo) return fromLogo;
  const normalized = providerCode?.trim().toUpperCase();
  if (!normalized) return null;
  const mapped = PROVIDER_CODE_TO_CODAVA_SLUG[normalized];
  return mapped && getIcon(mapped) ? mapped : null;
}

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
