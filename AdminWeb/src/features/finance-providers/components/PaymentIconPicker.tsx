import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { searchIcons } from '@codavaio/codava-payment-icons';
import { PaymentIcon } from '@codavaio/codava-payment-icons-react';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  CODAVA_LOGO_PREFIX,
  extractCodavaSlug,
  PAYMENT_ICONS_BASE_URL,
} from '../../../shared/components/icons/paymentBrandResolver.ts';

type PickerFilterKey =
  | 'all'
  | 'yemen-banks'
  | 'yemen-wallets'
  | 'yemen-remittance'
  | 'international';

const FILTER_OPTIONS: readonly {
  key: PickerFilterKey;
  region?: string;
  category?: string;
}[] = [
  { key: 'all' },
  { key: 'yemen-banks', region: 'yemen', category: 'banks' },
  { key: 'yemen-wallets', region: 'yemen', category: 'wallets' },
  {
    key: 'yemen-remittance',
    region: 'yemen',
    category: 'remittance-networks',
  },
  { key: 'international', region: 'international' },
] as const;

export interface PaymentIconPickerProps {
  value: string;
  onChange: (nextLogoUrl: string) => void;
}

/** Interactive searchable Tier 2 Codava Payment Icons selector for AdminWeb. */
export function PaymentIconPicker({ value, onChange }: PaymentIconPickerProps) {
  const { t, i18n } = useTranslation('providers');
  const isArabic = i18n.language === 'ar';
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<PickerFilterKey>('all');

  const selectedSlug = extractCodavaSlug(value);

  const results = useMemo(() => {
    const filterDef = FILTER_OPTIONS.find((f) => f.key === activeFilter);
    return searchIcons(query, {
      region: filterDef?.region,
      category: filterDef?.category,
      includeLegacy: false,
    }).slice(0, 36);
  }, [query, activeFilter]);

  return (
    <div
      data-testid="payment-icon-picker"
      className="space-y-2.5 rounded-[12px] border border-line-subtle bg-surface-subtle p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-bold text-ink">
          {t('logoPicker.title')}
        </span>
        {selectedSlug && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex items-center gap-1 rounded-[8px] border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-secondary transition hover:border-danger-border hover:text-danger-strong cursor-pointer"
          >
            <AppIcon name="close" size="xs" />
            <span>{t('logoPicker.clear')}</span>
          </button>
        )}
      </div>

      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 start-2.5 flex items-center text-ink-muted">
          <AppIcon name="search" size="xs" />
        </span>
        <input
          type="search"
          data-testid="payment-icon-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('logoPicker.searchPlaceholder')}
          className="admin-input h-9 ps-8 text-[12.5px]"
        />
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('logoPicker.filtersAria')}>
        {FILTER_OPTIONS.map((opt) => {
          const isActive = opt.key === activeFilter;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => setActiveFilter(opt.key)}
              className={`rounded-[8px] border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                isActive
                  ? 'border-primary bg-primary text-on-accent'
                  : 'border-line bg-surface text-ink-secondary hover:border-primary/50 hover:text-ink'
              }`}
            >
              {t(`logoPicker.filters.${opt.key}`)}
            </button>
          );
        })}
      </div>

      {results.length === 0 ? (
        <p className="py-4 text-center text-[12px] text-ink-muted">
          {t('logoPicker.noResults')}
        </p>
      ) : (
        <div className="grid max-h-[200px] grid-cols-3 gap-1.5 overflow-y-auto pe-1 sm:grid-cols-4">
          {results.map((icon) => {
            const isSelected = selectedSlug === icon.slug;
            const label = isArabic ? icon.name.ar : icon.name.en;
            return (
              <button
                key={icon.slug}
                type="button"
                title={label}
                aria-pressed={isSelected}
                onClick={() => onChange(`${CODAVA_LOGO_PREFIX}${icon.slug}`)}
                className={`flex flex-col items-center gap-1 rounded-[10px] border p-2 text-center transition cursor-pointer ${
                  isSelected
                    ? 'border-primary bg-primary-soft ring-1 ring-primary'
                    : 'border-line-subtle bg-surface hover:border-primary/50'
                }`}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-logo-plate p-0.5">
                  <PaymentIcon
                    name={icon.slug}
                    size={28}
                    format="webp"
                    locale={i18n.language}
                    baseUrl={PAYMENT_ICONS_BASE_URL}
                    alt={label}
                    className="h-full w-full object-contain"
                  />
                </span>
                <span className="line-clamp-1 w-full text-[10.5px] font-semibold text-ink">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
