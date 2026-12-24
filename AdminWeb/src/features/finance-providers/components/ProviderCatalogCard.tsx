import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type { FinancialProviderDto } from '../types/providers.types.ts';
import { ProviderBrandBadge } from './ProviderBrandBadge.tsx';

export interface ProviderCatalogCardProps {
  provider: FinancialProviderDto;
  isArabic: boolean;
  lockedSole: boolean;
  toggling: boolean;
  onEdit: (provider: FinancialProviderDto) => void;
  onToggle: (provider: FinancialProviderDto) => void;
}

function railColor(provider: FinancialProviderDto): string {
  if (!provider.isActive) return 'bg-ink-faint';
  switch (provider.providerCategory) {
    case 'Bank':
      return 'bg-primary';
    case 'MobileEWallet':
      return 'bg-success';
    default:
      return 'bg-copper-accent';
  }
}

function categoryTone(category: FinancialProviderDto['providerCategory']) {
  if (category === 'Bank') return 'info' as const;
  if (category === 'MobileEWallet') return 'success' as const;
  return 'warning' as const;
}

/** Elevated card representing one bank, mobile wallet, or remittance network provider. */
export function ProviderCatalogCard({
  provider,
  isArabic,
  lockedSole,
  toggling,
  onEdit,
  onToggle,
}: ProviderCatalogCardProps) {
  const { t } = useTranslation(['providers', 'common']);
  const primaryName = isArabic ? provider.nameAr : provider.nameEn;
  const secondaryName = isArabic ? provider.nameEn : provider.nameAr;
  const toggleDisabled = toggling || lockedSole;

  return (
    <article
      className={`admin-surface-card admin-surface-card-interactive flex h-full flex-col overflow-hidden ${
        provider.isActive ? '' : 'opacity-80'
      }`}
    >
      <div className={`h-1.5 w-full ${railColor(provider)}`} aria-hidden="true" />

      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Header: Brand Logo + Name + Code + Status */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <ProviderBrandBadge
              providerCode={provider.providerCode}
              category={provider.providerCategory}
              logoUrl={provider.logoUrl}
              alt={primaryName}
              size="lg"
            />
            <div className="min-w-0">
              <h3
                className="line-clamp-2 text-[14.5px] font-bold leading-snug text-ink"
                title={primaryName}
              >
                {primaryName}
              </h3>
              <p
                dir="ltr"
                className="mt-0.5 truncate text-start font-mono text-[11.5px] font-semibold text-ink-muted"
                title={secondaryName}
              >
                {provider.providerCode}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            {lockedSole ? (
              <StatusBadge
                label={t('providers:badges.lastPlatformLocked')}
                tone="info"
                locked
              />
            ) : (
              <StatusBadge
                label={
                  provider.isActive
                    ? t('providers:badges.active')
                    : t('providers:badges.inactive')
                }
                tone={provider.isActive ? 'success' : 'neutral'}
                showDot
              />
            )}
          </div>
        </div>

        {/* Category + Country + Supported Currencies */}
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge
            label={t(`providers:categories.${provider.providerCategory}`)}
            tone={categoryTone(provider.providerCategory)}
          />
          <span className="rounded-md border border-line-subtle bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-bold text-ink-body">
            {provider.countryIso2}
          </span>
          <span className="mx-0.5 h-3.5 w-px bg-line-subtle" aria-hidden="true" />
          {provider.supportedCurrencies.map((code) => (
            <span
              key={code}
              className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-[11px] font-bold text-primary-text"
            >
              {code}
            </span>
          ))}
        </div>

        {/* Capabilities Inset Row */}
        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5">
          <p className="mb-1.5 text-[11px] font-bold text-ink-muted">
            {t('providers:cards.channels')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {provider.supportsManualReceiptTopup && (
              <StatusBadge
                label={t('providers:badges.manualTopup')}
                tone="neutral"
              />
            )}
            {provider.supportsApiTopup && provider.isApiEnabled && (
              <StatusBadge
                label={t('providers:badges.apiTopup')}
                tone="info"
              />
            )}
            {provider.supportsManualPayout && (
              <StatusBadge
                label={t('providers:badges.manualPayout')}
                tone="success"
              />
            )}
            {provider.supportsApiPayout && provider.isApiEnabled && (
              <StatusBadge
                label={t('providers:badges.apiPayout')}
                tone="info"
              />
            )}
          </div>
        </div>

        {/* Footer: Sort Order + Edit + Active Toggle */}
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line-subtle pt-3.5">
          <span className="inline-flex items-center gap-1 rounded-md bg-surface-subtle px-2 py-1 font-mono text-[11.5px] font-bold text-ink-muted tabular-nums">
            <span>#{provider.sortOrder}</span>
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onEdit(provider)}
              aria-label={`${t('common:actions.edit')} ${primaryName}`}
              className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink transition hover:border-primary/40 hover:bg-surface-subtle"
            >
              <AppIcon name="edit" size="xs" />
              <span>{t('common:actions.edit')}</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={provider.isActive}
              aria-label={`${t('providers:columns.status')} ${primaryName}`}
              disabled={toggleDisabled}
              title={
                lockedSole
                  ? t('providers:validation.lastPlatformTopupLocked')
                  : undefined
              }
              onClick={() => onToggle(provider)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                toggleDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
              } ${provider.isActive ? 'bg-primary' : 'bg-line'}`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-on-accent shadow-xs transition-transform ${
                  provider.isActive
                    ? 'translate-x-5 rtl:-translate-x-5'
                    : 'translate-x-0.5 rtl:-translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
