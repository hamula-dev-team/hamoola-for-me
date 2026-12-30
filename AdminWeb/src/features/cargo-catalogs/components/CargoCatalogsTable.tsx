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
  type AnyCatalogRow,
  type CargoCategoryDto,
  type CargoTabKey,
  type DocumentTypeDto,
  type MeasurementUnitDto,
  type PackagingUnitDto,
  getCatalogRowId,
  isRowProtected,
  resolveCatalogAppIcon,
} from '../types/cargoCatalogs.types.ts';

export interface CargoCatalogsTableProps {
  tab: CargoTabKey;
  rows: AnyCatalogRow[];
  totalCount: number;
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  canDragReorder: boolean;
  onEdit: (row: AnyCatalogRow) => void;
  onRequestToggle: (row: AnyCatalogRow) => void;
  onReorderIds: (orderedIds: string[]) => void;
  onAddNew: () => void;
  onResetFilters: () => void;
  onRetryFetch: () => void;
}

export function CargoCatalogsTable({
  tab,
  rows,
  totalCount,
  loading,
  apiUnavailable,
  hasActiveFilters,
  canDragReorder,
  onEdit,
  onRequestToggle,
  onReorderIds,
  onAddNew,
  onResetFilters,
  onRetryFetch,
}: CargoCatalogsTableProps) {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const isEn = i18n.language.startsWith('en');
  const table = useTablePreferences(`cargo-catalog-${tab}`);

  const sortedRows = useMemo(
    () =>
      table.sortState.direction
        ? sortTableRows(
            rows,
            table.sortState,
            {
              order: (r) => r.sortOrder,
              name: (r) => (isEn ? r.nameEn : r.nameAr),
              code: (r) => r.code,
              status: (r) => Number(r.isActive),
            },
            isEn ? 'en' : 'ar',
          )
        : rows,
    [isEn, rows, table.sortState],
  );
  const effectiveDrag = canDragReorder && !table.sortState.direction;

  if (loading) {
    return (
      <div className="overflow-hidden rounded-[16px] border border-line-subtle bg-surface admin-surface-card">
        <div className="divide-y divide-line-subtle">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-4 px-5 py-4">
              <div className="h-5 w-5 animate-pulse rounded bg-line-subtle" />
              <div className="h-5 flex-1 animate-pulse rounded bg-line-subtle" />
              <div className="h-5 w-24 animate-pulse rounded bg-line-subtle" />
              <div className="h-6 w-20 animate-pulse rounded-full bg-line-subtle" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (rows.length === 0) {
    if (hasActiveFilters && totalCount > 0) {
      return (
        <EmptyState
          icon="search"
          title={t('catalogs:empty.noFilterMatchesTitle')}
          description={t('catalogs:empty.noFilterMatchesDescription')}
          actionLabel={t('common:actions.resetFilters')}
          onAction={onResetFilters}
        />
      );
    }

    if (apiUnavailable) {
      return (
        <EmptyState
          icon="info"
          title={t('catalogs:empty.noBackendTitle')}
          description={t('catalogs:empty.noBackendDescription')}
          actionLabel={t(`catalogs:addButtons.${tab}`)}
          onAction={onAddNew}
          secondaryLabel={t('common:actions.refresh')}
          onSecondaryAction={onRetryFetch}
        />
      );
    }

    return (
      <EmptyState
        icon="packageBox"
        title={t('catalogs:empty.noItemsTitle')}
        description={t('catalogs:empty.noItemsDescription')}
        actionLabel={t(`catalogs:addButtons.${tab}`)}
        onAction={onAddNew}
      />
    );
  }

  const handleDropOnRow = (targetId: string, targetProtected: boolean) => {
    if (!draggedId || draggedId === targetId || targetProtected) {
      setDraggedId(null);
      return;
    }

    const ids = rows.map((r) => getCatalogRowId(tab, r));
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedId(null);
      return;
    }

    const reordered = [...ids];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    // Keep OTHER pinned at bottom for non-unit tabs.
    if (tab !== 'units') {
      const pinnedIds = rows
        .filter(
          (r) =>
            (r as CargoCategoryDto | PackagingUnitDto | DocumentTypeDto)
              .requiresCustomDescription,
        )
        .map((r) => getCatalogRowId(tab, r));
      const nonPinned = reordered.filter((id) => !pinnedIds.includes(id));
      onReorderIds([...nonPinned, ...pinnedIds]);
    } else {
      onReorderIds(reordered);
    }
    setDraggedId(null);
  };

  return (
    <div className="overflow-hidden rounded-[16px] border border-line-subtle bg-surface admin-surface-card">
      <TableToolbar
        density={table.density}
        onChangeDensity={table.setDensity}
        hasCustomWidths={table.hasCustomWidths}
        onResetWidths={table.resetColumnWidths}
        totalCount={sortedRows.length}
      />
      <div className="admin-table-shell">
        <table className="admin-data-table min-w-[760px]">
          <thead>
            <tr>
              <ResizableSortableTh
                columnKey="order"
                label={t('catalogs:columns.order')}
                sortState={table.sortState}
                onToggleSort={table.toggleSort}
                width={table.columnWidths.order}
                onResize={table.setColumnWidth}
                className="w-16"
              />
              <ResizableSortableTh
                columnKey="name"
                label={t('catalogs:columns.name')}
                sortState={table.sortState}
                onToggleSort={table.toggleSort}
                width={table.columnWidths.name}
                onResize={table.setColumnWidth}
                align="start"
              />
              <ResizableSortableTh
                columnKey="code"
                label={t('catalogs:columns.code')}
                sortState={table.sortState}
                onToggleSort={table.toggleSort}
                width={table.columnWidths.code}
                onResize={table.setColumnWidth}
              />

              {tab === 'units' && (
                <>
                  <th scope="col">{t('catalogs:columns.symbols')}</th>
                  <th scope="col">{t('catalogs:columns.category')}</th>
                  <th scope="col">{t('catalogs:columns.conversion')}</th>
                </>
              )}

              <th scope="col">{t('catalogs:columns.visibility')}</th>

              {tab === 'cargo' && (
                <>
                  <th scope="col">{t('catalogs:columns.photoRequired')}</th>
                  <th scope="col">{t('catalogs:columns.restrictions')}</th>
                </>
              )}

              <ResizableSortableTh
                columnKey="status"
                label={t('catalogs:columns.status')}
                sortState={table.sortState}
                onToggleSort={table.toggleSort}
                width={table.columnWidths.status}
                onResize={table.setColumnWidth}
              />
              <th scope="col" className="col-sticky-end">
                {t('catalogs:columns.actions')}
              </th>
            </tr>
          </thead>

          <tbody>
            {sortedRows.map((row) => {
              const id = getCatalogRowId(tab, row);
              const protectedRow = isRowProtected(tab, row);
              const isPinnedOther =
                tab !== 'units' &&
                Boolean(
                  (row as CargoCategoryDto | PackagingUnitDto | DocumentTypeDto)
                    .requiresCustomDescription,
                );
              const isDraggable = effectiveDrag && !isPinnedOther;

              const primaryName = isEn ? row.nameEn : row.nameAr;

              const fallbackIcon =
                tab === 'units'
                  ? 'scale'
                  : tab === 'documents'
                    ? 'fileText'
                    : resolveCatalogAppIcon(
                        (row as CargoCategoryDto | PackagingUnitDto).iconKey,
                        tab === 'packaging' ? 'crate' : 'packageBox',
                      );

              return (
                <tr
                  key={id}
                  draggable={isDraggable}
                  onDragStart={() => {
                    if (isDraggable) setDraggedId(id);
                  }}
                  onDragOver={(e) => {
                    if (isDraggable && !isPinnedOther) e.preventDefault();
                  }}
                  onDrop={() => handleDropOnRow(id, isPinnedOther)}
                  className={draggedId === id ? 'opacity-50' : ''}
                >
                  {/* Drag Handle + SortOrder */}
                  <td>
                    <div className="inline-flex items-center justify-center gap-1 text-ink-faint">
                      {isDraggable ? (
                        <span
                          title={t('catalogs:columns.dragAria')}
                          className="cursor-grab active:cursor-grabbing"
                        >
                          <AppIcon name="gripVertical" size="sm" />
                        </span>
                      ) : (
                        <AppIcon name="lock" size="xs" />
                      )}
                      <span dir="ltr" className="text-[12px] font-semibold tabular-nums">
                        {row.sortOrder}
                      </span>
                    </div>
                  </td>

                  {/* Name + Monoline Icon */}
                  <td className="col-start">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-surface-subtle text-primary-text">
                        <AppIcon name={fallbackIcon} size="sm" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-ink">{primaryName}</p>
                      </div>
                    </div>
                  </td>

                  {/* Code */}
                  <td>
                    <code
                      dir="ltr"
                      className="rounded-[8px] bg-canvas px-2.5 py-1 font-mono text-[12.5px] font-semibold text-ink"
                    >
                      {row.code}
                    </code>
                  </td>

                  {/* Units specific columns */}
                  {tab === 'units' && (
                    <>
                      <td className="text-[13.5px] font-semibold text-ink-body">
                        <span>{(row as MeasurementUnitDto).symbolAr}</span>
                        <span className="mx-1 text-ink-faint">/</span>
                        <span dir="ltr">{(row as MeasurementUnitDto).symbolEn}</span>
                      </td>
                      <td>
                        <StatusBadge
                          label={
                            (row as MeasurementUnitDto).unitCategory === 'Weight'
                              ? t('catalogs:badges.weightScope')
                              : t('catalogs:badges.volumeScope')
                          }
                          tone={
                            (row as MeasurementUnitDto).unitCategory === 'Weight'
                              ? 'info'
                              : 'neutral'
                          }
                        />
                      </td>
                      <td>
                        <span
                          dir="ltr"
                          className="inline-block font-mono text-[13px] font-bold text-ink tabular-nums"
                        >
                          {(row as MeasurementUnitDto).conversionFactorToBase.toLocaleString(
                            'en-US',
                            {
                              minimumFractionDigits: 0,
                              maximumFractionDigits: 6,
                            },
                          )}
                        </span>
                      </td>
                    </>
                  )}

                  {/* Audience Visibility */}
                  <td>
                    {tab === 'cargo' ? (
                      <div className="flex flex-wrap gap-1">
                        {row.visibleToIndividualShipper && (
                          <StatusBadge
                            label={t('catalogs:badges.audienceIndividual')}
                            tone="success"
                          />
                        )}
                        {(row as CargoCategoryDto).visibleToCommercialShipper !== false && (
                          <StatusBadge
                            label={t('catalogs:badges.audienceCommercial')}
                            tone="info"
                          />
                        )}
                        {(row as CargoCategoryDto).visibleToTransportPartner !== false && (
                          <StatusBadge
                            label={t('catalogs:badges.audiencePartner')}
                            tone="neutral"
                          />
                        )}
                        {!row.visibleToIndividualShipper &&
                          (row as CargoCategoryDto).visibleToCommercialShipper === false &&
                          (row as CargoCategoryDto).visibleToTransportPartner === false && (
                            <StatusBadge
                              label={t('catalogs:badges.closedAudience')}
                              tone="warning"
                            />
                          )}
                      </div>
                    ) : (
                      <StatusBadge
                        label={
                          row.visibleToIndividualShipper
                            ? t('catalogs:badges.individualAllowed')
                            : t('catalogs:badges.commercialOnly')
                        }
                        tone={
                          row.visibleToIndividualShipper ? 'success' : 'warning'
                        }
                      />
                    )}
                  </td>

                  {/* Cargo specific flags */}
                  {tab === 'cargo' && (
                    <>
                      <td>
                        <StatusBadge
                          label={
                            (row as CargoCategoryDto).isPhotoRequired
                              ? t('catalogs:badges.photoRequiredYes')
                              : t('catalogs:badges.photoRequiredNo')
                          }
                          tone={
                            (row as CargoCategoryDto).isPhotoRequired
                              ? 'info'
                              : 'neutral'
                          }
                        />
                      </td>
                      <td>
                        {(row as CargoCategoryDto).isRestrictedOrHazardous ? (
                          <span title={t('catalogs:badges.hazardousTip')}>
                            <StatusBadge
                              label={t('catalogs:badges.hazardous')}
                              tone="warning"
                              showDot
                            />
                          </span>
                        ) : (
                          <span
                            title={t('catalogs:badges.noRestrictionsTip')}
                            className="cursor-help text-ink-faint"
                          >
                            {t('catalogs:badges.noValue')}
                          </span>
                        )}
                      </td>
                    </>
                  )}

                  {/* Active / Protected Status */}
                  <td>
                    {protectedRow ? (
                      <StatusBadge
                        label={t('catalogs:badges.protected')}
                        tone="success"
                        locked
                      />
                    ) : (
                      <StatusBadge
                        label={
                          row.isActive
                            ? t('catalogs:badges.active')
                            : t('catalogs:badges.inactive')
                        }
                        tone={row.isActive ? 'success' : 'neutral'}
                        showDot
                      />
                    )}
                  </td>

                  {/* Actions */}
                  <td className="col-sticky-end">
                    <div className="inline-flex items-center justify-center gap-2">
                      {!protectedRow && (
                        <button
                          type="button"
                          onClick={() => onRequestToggle(row)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle bg-surface px-3 text-[12.5px] font-semibold text-ink-secondary transition-colors hover:border-line hover:text-ink"
                        >
                          {row.isActive
                            ? t('common:actions.deactivate')
                            : t('common:actions.activate')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEdit(row)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-bold text-ink transition-colors hover:border-primary hover:text-primary-text"
                      >
                        <AppIcon name="edit" size="xs" />
                        <span>{t('common:actions.edit')}</span>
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
