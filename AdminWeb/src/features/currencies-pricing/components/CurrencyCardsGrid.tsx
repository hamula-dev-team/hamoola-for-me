import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  formatCurrencyValue,
  type CurrencyDto,
} from '../types/currencies.types.ts';

export interface CurrencyCardsGridProps {
  rows: CurrencyDto[];
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  activeFreightCount: number;
  togglingCode: string | null;
  onEdit: (currency: CurrencyDto) => void;
  onToggleActive: (currency: CurrencyDto) => void;
  onAddNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
}

/** Elevated responsive card grid for Currencies & Pricing Limits. */
export function CurrencyCardsGrid({
  rows,
  loading,
  apiUnavailable,
  hasActiveFilters,
  activeFreightCount,
  togglingCode,
  onEdit,
  onToggleActive,
  onAddNew,
  onClearFilters,
  onRetry,
}: CurrencyCardsGridProps) {
  const { t, i18n } = useTranslation(['currencies', 'common']);
  const isArabic = i18n.language === 'ar';

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((idx) => (
          <div key={idx} className="admin-surface-card h-56 animate-pulse p-5">
            <div className="h-10 w-24 rounded-[10px] bg-line-subtle" />
            <div className="mt-4 h-24 rounded-[12px] bg-surface-subtle" />
          </div>
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    if (hasActiveFilters) {
      return (
        <div className="admin-surface-card p-8">
          <EmptyState
            icon="search"
            title={t('currencies:empty.noFilterMatchesTitle')}
            description={t('currencies:empty.noFilterMatchesDescription')}
            actionLabel={t('common:actions.resetFilters')}
            onAction={onClearFilters}
          />
        </div>
      );
    }

    if (apiUnavailable) {
      return (
        <div className="admin-surface-card p-8">
          <EmptyState
            icon="coins"
            title={t('currencies:empty.noBackendTitle')}
            description={t('currencies:empty.noBackendDescription')}
            actionLabel={t('currencies:actions.addCurrency')}
            onAction={onAddNew}
            secondaryLabel={t('common:actions.refresh')}
            onSecondaryAction={onRetry}
          />
        </div>
      );
    }

    return (
      <div className="admin-surface-card p-8">
        <EmptyState
          icon="coins"
          title={t('currencies:empty.noItemsTitle')}
          description={t('currencies:empty.noItemsDescription')}
          actionLabel={t('currencies:actions.addCurrency')}
          onAction={onAddNew}
        />
      </div>
    );
  }

  const sorted = [...rows].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {sorted.map((item) => {
        const displayName = isArabic ? item.nameAr : item.nameEn;
        const symbol = isArabic ? item.symbolAr : item.symbolEn;
        const isLastFreight =
          item.isActive && item.isAllowedForFreight && activeFreightCount <= 1;
        const toggleDisabled =
          togglingCode === item.currencyCode || isLastFreight;

        const railColor = !item.isActive
          ? 'bg-ink-faint'
          : isLastFreight
            ? 'bg-warning'
            : 'bg-success';

        return (
          <article
            key={item.currencyCode}
            className={`admin-surface-card admin-surface-card-interactive flex h-full flex-col overflow-hidden ${
              item.isActive ? '' : 'opacity-80'
            }`}
          >
            <div className={`h-1.5 w-full ${railColor}`} aria-hidden="true" />

            <div className="flex flex-1 flex-col gap-3.5 p-5">
              {/* Header: ISO Code Plate + Name + Status */}
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="inline-flex h-11 min-w-[56px] shrink-0 items-center justify-center rounded-[12px] border border-primary-border bg-primary-soft px-2 font-mono text-[14px] font-extrabold text-primary-text">
                    {item.currencyCode}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-[15px] font-bold text-ink">
                      {displayName}
                    </h3>
                    <p className="mt-0.5 text-[12px] font-semibold text-ink-muted">
                      {t('currencies:cards.symbolLabel')}:{' '}
                      <span className="text-ink-body">{symbol}</span>
                    </p>
                  </div>
                </div>

                {isLastFreight ? (
                  <StatusBadge
                    label={t('currencies:badges.lastFreightLocked')}
                    tone="warning"
                    locked
                  />
                ) : (
                  <StatusBadge
                    label={
                      item.isActive
                        ? t('currencies:badges.active')
                        : t('currencies:badges.inactive')
                    }
                    tone={item.isActive ? 'success' : 'neutral'}
                    showDot
                  />
                )}
              </div>

              {/* Inset Summary Box: Decimals & Thresholds */}
              <dl className="divide-y divide-line-subtle rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-0.5 text-[12.5px]">
                <div className="flex items-center justify-between gap-2 py-2">
                  <dt className="font-semibold text-ink-muted">
                    {t('currencies:columns.decimals')}
                  </dt>
                  <dd>
                    <StatusBadge
                      label={
                        item.decimalPlaces === 0
                          ? t('currencies:badges.decimalsZero')
                          : t('currencies:badges.decimalsCount', {
                              count: item.decimalPlaces,
                            })
                      }
                      tone={item.decimalPlaces === 0 ? 'warning' : 'neutral'}
                    />
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 py-2">
                  <dt className="font-semibold text-ink-muted">
                    {t('currencies:columns.minFreight')}
                  </dt>
                  <dd
                    dir="ltr"
                    className="font-mono font-bold text-ink tabular-nums"
                  >
                    {formatCurrencyValue(
                      item.minFreightAmount,
                      item.decimalPlaces,
                      symbol,
                    )}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2 py-2">
                  <dt className="font-semibold text-ink-muted">
                    {t('currencies:columns.minTopup')}
                  </dt>
                  <dd
                    dir="ltr"
                    className="font-mono font-bold text-ink tabular-nums"
                  >
                    {formatCurrencyValue(
                      item.minTopupAmount,
                      item.decimalPlaces,
                      symbol,
                    )}
                  </dd>
                </div>
              </dl>

              {/* Scope Chips */}
              <div className="flex flex-wrap gap-1.5">
                {item.isAllowedForFreight && (
                  <StatusBadge
                    label={t('currencies:badges.freight')}
                    tone="info"
                  />
                )}
                {item.isAllowedForCargoValue && (
                  <StatusBadge
                    label={t('currencies:badges.cargoValue')}
                    tone="success"
                  />
                )}
              </div>

              {/* Footer: Sort Order + Edit + Toggle */}
              <div className="mt-auto flex items-center justify-between gap-2 border-t border-line-subtle pt-3">
                <span className="rounded-md bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-bold text-ink-muted tabular-nums">
                  #{item.sortOrder}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    aria-label={`${t('common:actions.edit')} ${displayName}`}
                    className="admin-btn-press inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] border border-line bg-surface px-2.5 text-[12px] font-semibold text-ink transition hover:border-primary/40 hover:bg-surface-subtle"
                  >
                    <AppIcon name="edit" size="xs" />
                    <span>{t('common:actions.edit')}</span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.isActive}
                    aria-label={`${t('currencies:columns.status')} ${displayName}`}
                    disabled={toggleDisabled}
                    onClick={() => onToggleActive(item)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent transition-colors ${
                      toggleDisabled
                        ? 'cursor-not-allowed opacity-50'
                        : 'cursor-pointer'
                    } ${item.isActive ? 'bg-primary' : 'bg-line'}`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-on-accent shadow-xs transition-transform ${
                        item.isActive
                          ? 'translate-x-4 rtl:-translate-x-4'
                          : 'translate-x-0.5 rtl:-translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
