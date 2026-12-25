import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { ResizableSortableTh } from '../../../shared/components/ui/ResizableSortableTh.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { TableToolbar } from '../../../shared/components/ui/TableToolbar.tsx';
import {
  sortTableRows,
  useTablePreferences,
} from '../../../shared/hooks/useTablePreferences.ts';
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
  const table = useTablePreferences('currencies');

  const columns = useMemo(
    () => [
      { key: 'order', label: t('currencies:columns.order') },
      { key: 'currency', label: t('currencies:columns.currency'), locked: true },
      { key: 'symbol', label: t('currencies:columns.symbol') },
      { key: 'decimals', label: t('currencies:columns.decimals') },
      { key: 'minFreight', label: t('currencies:columns.minFreight') },
      { key: 'minTopup', label: t('currencies:columns.minTopup') },
      { key: 'usage', label: t('currencies:columns.usage') },
      { key: 'status', label: t('currencies:columns.status') },
      { key: 'actions', label: t('currencies:columns.actions'), locked: true },
    ],
    [t],
  );

  const baseSorted = useMemo(() => [...rows].sort((a, b) => a.sortOrder - b.sortOrder), [rows]);
  const sortedRows = useMemo(
    () =>
      table.sortState.direction
        ? sortTableRows(
            baseSorted,
            table.sortState,
            {
              order: (r) => r.sortOrder,
              currency: (r) => (isArabic ? r.nameAr : r.nameEn),
              symbol: (r) => (isArabic ? r.symbolAr : r.symbolEn),
              decimals: (r) => r.decimalPlaces,
              minFreight: (r) => r.minFreightAmount,
              minTopup: (r) => r.minTopupAmount,
              status: (r) => Number(r.isActive),
            },
            isArabic ? 'ar' : 'en',
          )
        : baseSorted,
    [baseSorted, isArabic, table.sortState],
  );
  const canDrag = !hasActiveFilters && !table.sortState.direction;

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
      <TableToolbar
        density={table.density}
        onChangeDensity={table.setDensity}
        columns={columns}
        hiddenColumns={table.hiddenColumns}
        onToggleColumn={table.toggleColumnVisibility}
        onShowAllColumns={table.showAllColumns}
        hasCustomWidths={table.hasCustomWidths}
        onResetWidths={table.resetColumnWidths}
        totalCount={sortedRows.length}
      />
      <div className="admin-table-shell max-h-[65vh]">
        <table className="admin-data-table min-w-[880px]">
          <thead>
            <tr>
              {table.isColumnVisible('order') && (
                <ResizableSortableTh
                  columnKey="order"
                  label={t('currencies:columns.order')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.order}
                  onResize={table.setColumnWidth}
                  className="w-16"
                />
              )}
              <ResizableSortableTh
                columnKey="currency"
                label={t('currencies:columns.currency')}
                sortState={table.sortState}
                onToggleSort={table.toggleSort}
                width={table.columnWidths.currency}
                onResize={table.setColumnWidth}
                align="start"
              />
              {table.isColumnVisible('symbol') && (
                <ResizableSortableTh
                  columnKey="symbol"
                  label={t('currencies:columns.symbol')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.symbol}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('decimals') && (
                <ResizableSortableTh
                  columnKey="decimals"
                  label={t('currencies:columns.decimals')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.decimals}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('minFreight') && (
                <ResizableSortableTh
                  columnKey="minFreight"
                  label={t('currencies:columns.minFreight')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.minFreight}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('minTopup') && (
                <ResizableSortableTh
                  columnKey="minTopup"
                  label={t('currencies:columns.minTopup')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.minTopup}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('usage') && (
                <th scope="col">{t('currencies:columns.usage')}</th>
              )}
              {table.isColumnVisible('status') && (
                <ResizableSortableTh
                  columnKey="status"
                  label={t('currencies:columns.status')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.status}
                  onResize={table.setColumnWidth}
                />
              )}
              <th scope="col" className="col-sticky-end w-36">
                {t('currencies:columns.actions')}
              </th>
            </tr>
          </thead>

          <tbody>
            {sortedRows.map((row) => {
              const primaryName = isArabic ? row.nameAr : row.nameEn;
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
                  draggable={canDrag}
                  onDragStart={() => {
                    if (canDrag) setDraggingCode(row.currencyCode);
                  }}
                  onDragOver={(e) => {
                    if (canDrag) {
                      e.preventDefault();
                      setDragOverCode(row.currencyCode);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverCode === row.currencyCode) setDragOverCode(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (canDrag) handleDropOn(row.currencyCode);
                  }}
                  onDragEnd={() => {
                    setDraggingCode(null);
                    setDragOverCode(null);
                  }}
                  className={`${row.isActive ? '' : 'opacity-75'} ${draggingCode === row.currencyCode ? 'opacity-50' : ''} ${
                    dragOverCode === row.currencyCode
                      ? 'outline-2 outline-dashed outline-primary'
                      : ''
                  }`}
                >
                  {table.isColumnVisible('order') && (
                    <td>
                      <div className="inline-flex items-center justify-center gap-1.5 text-[12.5px] font-semibold text-ink-muted tabular-nums">
                        <span
                          aria-label={t('currencies:columns.dragAria')}
                          className={`text-ink-faint ${
                            !canDrag
                              ? 'cursor-not-allowed opacity-40'
                              : 'cursor-grab'
                          }`}
                        >
                          <AppIcon name="gripVertical" size="xs" />
                        </span>
                        <span>{row.sortOrder}</span>
                      </div>
                    </td>
                  )}

                  <td className="col-start">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-12 shrink-0 items-center justify-center rounded-[10px] border border-primary-border bg-primary-soft font-mono text-[13px] font-extrabold tracking-wide text-primary-text">
                        {row.currencyCode}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold text-ink">
                          {primaryName}
                        </p>
                      </div>
                    </div>
                  </td>

                  {table.isColumnVisible('symbol') && (
                    <td className="text-[13.5px] font-bold text-ink">
                      <span>{symbol}</span>
                    </td>
                  )}

                  {table.isColumnVisible('decimals') && (
                    <td>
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
                  )}

                  {table.isColumnVisible('minFreight') && (
                    <td dir="ltr" className="font-mono text-[13.5px] font-bold text-ink tabular-nums whitespace-nowrap">
                      {formatCurrencyValue(
                        row.minFreightAmount,
                        row.decimalPlaces,
                        symbol,
                      )}
                    </td>
                  )}

                  {table.isColumnVisible('minTopup') && (
                    <td dir="ltr" className="font-mono text-[13.5px] font-bold text-ink tabular-nums whitespace-nowrap">
                      {formatCurrencyValue(
                        row.minTopupAmount,
                        row.decimalPlaces,
                        symbol,
                      )}
                    </td>
                  )}

                  {table.isColumnVisible('usage') && (
                    <td>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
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
                  )}

                  {table.isColumnVisible('status') && (
                    <td>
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
                  )}

                  <td className="col-sticky-end">
                    <div className="flex items-center justify-center gap-2">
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
