import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  formatCurrencyValue,
  type CurrencyDto,
} from '../types/currencies.types.ts';

export interface CurrenciesTableProps {
  rows: CurrencyDto[];
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  activeFreightCount: number;
  togglingCode: string | null;
  onEdit: (currency: CurrencyDto) => void;
  onToggleActive: (currency: CurrencyDto) => void;
  onReorder: (orderedCodes: string[]) => void;
  onAddNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
}

/** Full-width 100% Currencies & Pricing Limits table with DnD and last-freight-currency lock. */
export function CurrenciesTable({
  rows,
  loading,
  apiUnavailable,
  hasActiveFilters,
  activeFreightCount,
  togglingCode,
  onEdit,
  onToggleActive,
  onReorder,
  onAddNew,
  onClearFilters,
  onRetry,
}: CurrenciesTableProps) {
  const { t, i18n } = useTranslation(['currencies', 'common']);
  const isArabic = i18n.language === 'ar';
  const [draggingCode, setDraggingCode] = useState<string | null>(null);
  const [dragOverCode, setDragOverCode] = useState<string | null>(null);

  const sortedRows = [...rows].sort((a, b) => a.sortOrder - b.sortOrder);

  if (loading) {
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="divide-y divide-line-subtle">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-12 animate-pulse rounded-[10px] bg-line-subtle" />
                <div className="space-y-2">
                  <div className="h-3.5 w-32 animate-pulse rounded bg-line-subtle" />
                  <div className="h-3 w-24 animate-pulse rounded bg-canvas" />
                </div>
              </div>
              <div className="h-6 w-28 animate-pulse rounded-full bg-canvas" />
              <div className="h-8 w-20 animate-pulse rounded-lg bg-line-subtle" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (sortedRows.length === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          icon="search"
          title={t('currencies:empty.noFilterMatchesTitle')}
          description={t('currencies:empty.noFilterMatchesDescription')}
          actionLabel={t('common:actions.resetFilters')}
          onAction={onClearFilters}
        />
      );
    }

    if (apiUnavailable) {
      return (
        <EmptyState
          icon="coins"
          title={t('currencies:empty.noBackendTitle')}
          description={t('currencies:empty.noBackendDescription')}
          actionLabel={t('currencies:actions.addCurrency')}
          onAction={onAddNew}
          secondaryLabel={t('common:actions.refresh')}
          onSecondaryAction={onRetry}
        />
      );
    }

    return (
      <EmptyState
        icon="coins"
        title={t('currencies:empty.noItemsTitle')}
        description={t('currencies:empty.noItemsDescription')}
        actionLabel={t('currencies:actions.addCurrency')}
        onAction={onAddNew}
      />
    );
  }

  const handleDropOn = (targetCode: string) => {
    if (!draggingCode || draggingCode === targetCode) {
      setDraggingCode(null);
      setDragOverCode(null);
      return;
    }
    const codes = sortedRows.map((r) => r.currencyCode);
    const fromIdx = codes.indexOf(draggingCode);
    const toIdx = codes.indexOf(targetCode);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggingCode(null);
      setDragOverCode(null);
      return;
    }
    const next = [...codes];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onReorder(next);
    setDraggingCode(null);
    setDragOverCode(null);
  };

  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
              <th className="w-16 px-4 py-3 text-start">
                {t('currencies:columns.order')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('currencies:columns.currency')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('currencies:columns.symbol')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('currencies:columns.decimals')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('currencies:columns.minFreight')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('currencies:columns.minTopup')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('currencies:columns.usage')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('currencies:columns.status')}
              </th>
              <th className="w-36 px-4 py-3 text-end">
                {t('currencies:columns.actions')}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-line-subtle">
            {sortedRows.map((row) => {
              const primaryName = isArabic ? row.nameAr : row.nameEn;
              const secondaryName = isArabic ? row.nameEn : row.nameAr;
              const symbol = isArabic ? row.symbolAr : row.symbolEn;
              const isLastFreightProtected =
                row.isActive &&
                row.isAllowedForFreight &&
                activeFreightCount <= 1;
              const toggleDisabled =
                togglingCode === row.currencyCode || isLastFreightProtected;

              return (
                <tr
                  key={row.currencyCode}
                  draggable={!hasActiveFilters}
                  onDragStart={() => {
                    if (!hasActiveFilters) setDraggingCode(row.currencyCode);
                  }}
                  onDragOver={(e) => {
                    if (!hasActiveFilters) {
                      e.preventDefault();
                      setDragOverCode(row.currencyCode);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverCode === row.currencyCode) setDragOverCode(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (!hasActiveFilters) handleDropOn(row.currencyCode);
                  }}
                  onDragEnd={() => {
                    setDraggingCode(null);
                    setDragOverCode(null);
                  }}
                  className={`transition-colors ${
                    row.isActive ? 'hover:bg-surface-subtle' : 'bg-surface-subtle/60 opacity-75'
                  } ${draggingCode === row.currencyCode ? 'opacity-50' : ''} ${
                    dragOverCode === row.currencyCode
                      ? 'outline-2 outline-dashed outline-primary'
                      : ''
                  }`}
                >
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-muted tabular-nums">
                      <span
                        aria-label={t('currencies:columns.dragAria')}
                        className={`text-ink-faint ${
                          hasActiveFilters
                            ? 'cursor-not-allowed opacity-40'
                            : 'cursor-grab'
                        }`}
                      >
                        <AppIcon name="gripVertical" size="xs" />
                      </span>
                      <span>{row.sortOrder}</span>
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-12 shrink-0 items-center justify-center rounded-[10px] border border-primary-border bg-primary-soft font-mono text-[13px] font-extrabold tracking-wide text-primary-text">
                        {row.currencyCode}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold text-ink">
                          {primaryName}
                        </p>
                        <p className="truncate text-[12px] text-ink-muted">
                          {secondaryName}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3.5 text-[13.5px] font-bold text-ink">
                    <span>{symbol}</span>
                    <span className="ms-1.5 text-[11.5px] font-medium text-ink-muted">
                      ({isArabic ? row.symbolEn : row.symbolAr})
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <StatusBadge
                      label={
                        row.decimalPlaces === 0
                          ? t('currencies:badges.decimalsZero')
                          : t('currencies:badges.decimalsCount', {
                              count: row.decimalPlaces,
                            })
                      }
                      tone={row.decimalPlaces === 0 ? 'warning' : 'neutral'}
                    />
                  </td>

                  <td className="px-4 py-3.5 font-mono text-[13.5px] font-bold text-ink tabular-nums">
                    {formatCurrencyValue(
                      row.minFreightAmount,
                      row.decimalPlaces,
                      symbol,
                    )}
                  </td>

                  <td className="px-4 py-3.5 font-mono text-[13.5px] font-bold text-ink tabular-nums">
                    {formatCurrencyValue(
                      row.minTopupAmount,
                      row.decimalPlaces,
                      symbol,
                    )}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {row.isAllowedForFreight && (
                        <StatusBadge
                          label={t('currencies:badges.freight')}
                          tone="info"
                        />
                      )}
                      {row.isAllowedForCargoValue && (
                        <StatusBadge
                          label={t('currencies:badges.cargoValue')}
                          tone="success"
                        />
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    {isLastFreightProtected ? (
                      <StatusBadge
                        label={t('currencies:badges.lastFreightLocked')}
                        tone="info"
                        locked
                        title={t('currencies:validation.lastFreightProtected')}
                      />
                    ) : (
                      <StatusBadge
                        label={
                          row.isActive
                            ? t('currencies:badges.active')
                            : t('currencies:badges.inactive')
                        }
                        tone={row.isActive ? 'success' : 'neutral'}
                        showDot
                      />
                    )}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onEdit(row)}
                        aria-label={`${t('common:actions.edit')} ${primaryName}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] font-semibold text-ink transition hover:bg-surface-subtle cursor-pointer"
                      >
                        <AppIcon name="edit" size="xs" />
                        <span>{t('common:actions.edit')}</span>
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={row.isActive}
                        aria-label={`${t('currencies:columns.status')} ${primaryName}`}
                        disabled={toggleDisabled}
                        title={
                          isLastFreightProtected
                            ? t('currencies:validation.lastFreightProtected')
                            : undefined
                        }
                        onClick={() => onToggleActive(row)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          toggleDisabled
                            ? 'cursor-not-allowed opacity-50'
                            : 'cursor-pointer'
                        } ${row.isActive ? 'bg-primary' : 'bg-line'}`}
                      >
                        <span
                          className={`inline-block h-5 w-5 rounded-full bg-on-accent shadow-xs transition-transform ${
                            row.isActive
                              ? 'translate-x-5 rtl:-translate-x-5'
                              : 'translate-x-0.5 rtl:-translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
