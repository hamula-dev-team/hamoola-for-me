import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  type AnyGeographyRow,
  type CityDto,
  type CountryDto,
  type DistrictDto,
  type GeographyLevel,
  type RegionDto,
  getGeographyRowId,
  isGeographyRowProtected,
} from '../types/geography.types.ts';
import { NationalFlagBadge } from './NationalFlagBadge.tsx';

export interface GeographyHierarchyTableProps {
  level: GeographyLevel;
  rows: AnyGeographyRow[];
  totalCount: number;
  selectedId: string | null;
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  canDragReorder: boolean;
  onSelectRow: (row: AnyGeographyRow) => void;
  onDrillDown: (row: AnyGeographyRow) => void;
  onEdit: (row: AnyGeographyRow) => void;
  onRequestToggle: (row: AnyGeographyRow) => void;
  onReorderIds: (orderedIds: string[]) => void;
  onAddNew: () => void;
  onResetFilters: () => void;
  onRetryFetch: () => void;
}

/**
 * Hierarchical data table across Countries, Regions, Cities, and Districts.
 * Enforces pinned protected OTHER rows and zero-city coverage warnings.
 */
export function GeographyHierarchyTable({
  level,
  rows,
  totalCount,
  selectedId,
  loading,
  apiUnavailable,
  hasActiveFilters,
  canDragReorder,
  onSelectRow,
  onDrillDown,
  onEdit,
  onRequestToggle,
  onReorderIds,
  onAddNew,
  onResetFilters,
  onRetryFetch,
}: GeographyHierarchyTableProps) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const isEn = i18n.language.startsWith('en');

  if (loading) {
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="divide-y divide-line-subtle">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-4 px-5 py-4">
              <div className="h-5 w-5 animate-pulse rounded bg-line-subtle" />
              <div className="h-5 flex-1 animate-pulse rounded bg-line-subtle" />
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
          title={t('geography:empty.noFilterMatchesTitle')}
          description={t('geography:empty.noFilterMatchesDescription')}
          actionLabel={t('common:actions.resetFilters')}
          onAction={onResetFilters}
        />
      );
    }

    if (apiUnavailable) {
      return (
        <EmptyState
          icon="info"
          title={t('geography:empty.noBackendTitle')}
          description={t('geography:empty.noBackendDescription')}
          actionLabel={t(`geography:addButtons.${level}`)}
          onAction={onAddNew}
          secondaryLabel={t('common:actions.refresh')}
          onSecondaryAction={onRetryFetch}
        />
      );
    }

    return (
      <EmptyState
        icon="mapPin"
        title={t('geography:empty.noChildrenTitle')}
        description={t('geography:empty.noChildrenDescription')}
        actionLabel={t(`geography:addButtons.${level}`)}
        onAction={onAddNew}
      />
    );
  }

  const handleDropOnRow = (targetId: string, targetProtected: boolean) => {
    if (!draggedId || draggedId === targetId || targetProtected) {
      setDraggedId(null);
      return;
    }

    const ids = rows.map((r) => getGeographyRowId(level, r));
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedId(null);
      return;
    }

    const reordered = [...ids];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    if (level === 'cities' || level === 'districts') {
      const pinnedIds = rows
        .filter((r) => isGeographyRowProtected(level, r))
        .map((r) => getGeographyRowId(level, r));
      const nonPinned = reordered.filter((id) => !pinnedIds.includes(id));
      onReorderIds([...nonPinned, ...pinnedIds]);
    } else {
      onReorderIds(reordered);
    }
    setDraggedId(null);
  };

  const nameColumnTitle =
    level === 'countries'
      ? t('geography:columns.country')
      : level === 'regions'
        ? t('geography:columns.region')
        : level === 'cities'
          ? t('geography:columns.city')
          : t('geography:columns.district');

  const drillActionLabel =
    level === 'countries'
      ? t('geography:actions.openRegions')
      : level === 'regions'
        ? t('geography:actions.openCities')
        : t('geography:actions.openDistricts');

  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <div className="border-b border-line-subtle px-5 py-3.5">
        <h2 className="text-[16px] font-bold text-ink">
          {t(`geography:levels.${level}`)}
        </h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line-subtle bg-surface-subtle text-[12.5px] font-semibold text-ink-muted">
              <th className="w-14 px-3 py-3 text-center">
                {t('geography:columns.order')}
              </th>
              <th className="px-4 py-3 text-start">{nameColumnTitle}</th>

              {level === 'countries' && (
                <>
                  <th className="px-4 py-3 text-start">
                    {t('geography:columns.iso')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('geography:columns.dialCode')}
                  </th>
                </>
              )}

              {(level === 'countries' || level === 'regions' || level === 'cities') && (
                <th className="px-4 py-3 text-start">
                  {t('geography:columns.coverage')}
                </th>
              )}

              {(level === 'cities' || level === 'districts') && (
                <>
                  <th className="px-4 py-3 text-start">
                    {t('geography:columns.coordinates')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('geography:columns.radiusKm')}
                  </th>
                </>
              )}

              <th className="px-4 py-3 text-start">
                {t('geography:columns.status')}
              </th>
              <th className="px-4 py-3 text-end">
                {t('geography:columns.actions')}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-line-subtle text-[14px]">
            {rows.map((row) => {
              const id = getGeographyRowId(level, row);
              const isProtectedOther = isGeographyRowProtected(level, row);
              const isDraggable = canDragReorder && !isProtectedOther;
              const isSelected = selectedId === id;

              const primaryName = isEn ? row.nameEn : row.nameAr;
              const secondaryName = isEn ? row.nameAr : row.nameEn;

              const countryRow =
                level === 'countries' ? (row as CountryDto) : null;
              const regionRow =
                level === 'regions' ? (row as RegionDto) : null;
              const cityRow = level === 'cities' ? (row as CityDto) : null;
              const districtRow =
                level === 'districts' ? (row as DistrictDto) : null;

              const isSelectableForMap =
                level === 'cities' || level === 'districts';

              return (
                <tr
                  key={id}
                  draggable={isDraggable}
                  onClick={() => {
                    if (isSelectableForMap) onSelectRow(row);
                  }}
                  onDragStart={() => {
                    if (isDraggable) setDraggedId(id);
                  }}
                  onDragOver={(e) => {
                    if (isDraggable && !isProtectedOther) e.preventDefault();
                  }}
                  onDrop={() => handleDropOnRow(id, isProtectedOther)}
                  className={`transition-colors ${
                    isSelectableForMap ? 'cursor-pointer' : ''
                  } ${
                    isSelected
                      ? 'bg-primary-soft/70'
                      : 'hover:bg-surface-subtle'
                  } ${draggedId === id ? 'opacity-50' : ''}`}
                >
                  <td className="px-3 py-3.5 text-center">
                    <div className="inline-flex items-center justify-center gap-1 text-ink-faint">
                      {isDraggable ? (
                        <span
                          title={t('geography:columns.dragAria')}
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

                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      {countryRow && (
                        <NationalFlagBadge isoAlpha2={countryRow.isoAlpha2} />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-ink">{primaryName}</p>
                        <p className="text-[12px] text-ink-muted">
                          {secondaryName}
                        </p>
                      </div>
                    </div>
                  </td>

                  {countryRow && (
                    <>
                      <td className="px-4 py-3.5">
                        <code
                          dir="ltr"
                          className="rounded-[8px] bg-canvas px-2.5 py-1 font-mono text-[12.5px] font-semibold text-ink"
                        >
                          {countryRow.isoAlpha2} / {countryRow.isoAlpha3}
                        </code>
                      </td>
                      <td
                        dir="ltr"
                        className="px-4 py-3.5 font-mono text-[13.5px] font-semibold text-ink tabular-nums"
                      >
                        {countryRow.dialCode}
                      </td>
                      <td className="px-4 py-3.5">
                        {countryRow.activeCitiesCount === 0 ? (
                          <StatusBadge
                            label={t('geography:badges.zeroCitiesWarning')}
                            tone="warning"
                          />
                        ) : (
                          <span className="text-[13px] font-medium text-ink-body">
                            {t('geography:badges.coverageRegionsCities', {
                              regions: countryRow.regionsCount,
                              cities: countryRow.activeCitiesCount,
                            })}
                          </span>
                        )}
                      </td>
                    </>
                  )}

                  {regionRow && (
                    <td className="px-4 py-3.5">
                      {regionRow.activeCitiesCount === 0 ? (
                        <StatusBadge
                          label={t('geography:badges.zeroCitiesWarning')}
                          tone="warning"
                        />
                      ) : (
                        <span className="text-[13px] font-medium text-ink-body">
                          {t('geography:badges.coverageCitiesCount', {
                            cities: regionRow.activeCitiesCount,
                          })}
                        </span>
                      )}
                    </td>
                  )}

                  {cityRow && (
                    <>
                      <td className="px-4 py-3.5 text-[13px] font-medium text-ink-body">
                        {t('geography:badges.coverageDistrictsCount', {
                          districts: cityRow.districtsCount,
                        })}
                      </td>
                      <td
                        dir="ltr"
                        className="px-4 py-3.5 font-mono text-[12.5px] text-ink-body tabular-nums"
                      >
                        {cityRow.isOtherOption
                          ? '—'
                          : `${cityRow.centerLatitude.toFixed(4)}, ${cityRow.centerLongitude.toFixed(4)}`}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] font-semibold text-ink tabular-nums">
                        {cityRow.isOtherOption
                          ? '—'
                          : t('geography:badges.radiusValue', {
                              km: cityRow.geofenceRadiusKm,
                            })}
                      </td>
                    </>
                  )}

                  {districtRow && (
                    <>
                      <td
                        dir="ltr"
                        className="px-4 py-3.5 font-mono text-[12.5px] text-ink-body tabular-nums"
                      >
                        {districtRow.isOtherOption ? (
                          '—'
                        ) : districtRow.centerLatitude !== null &&
                          districtRow.centerLongitude !== null ? (
                          `${districtRow.centerLatitude.toFixed(4)}, ${districtRow.centerLongitude.toFixed(4)}`
                        ) : (
                          <StatusBadge
                            label={t('geography:badges.noCoords')}
                            tone="neutral"
                          />
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] font-semibold text-ink tabular-nums">
                        {districtRow.geofenceRadiusKm !== null
                          ? t('geography:badges.radiusValue', {
                              km: districtRow.geofenceRadiusKm,
                            })
                          : '—'}
                      </td>
                    </>
                  )}

                  <td className="px-4 py-3.5">
                    {isProtectedOther ? (
                      <StatusBadge
                        label={t('geography:badges.protected')}
                        tone="success"
                        locked
                      />
                    ) : (
                      <StatusBadge
                        label={
                          row.isActive
                            ? t('geography:badges.active')
                            : t('geography:badges.inactive')
                        }
                        tone={row.isActive ? 'success' : 'neutral'}
                        showDot
                      />
                    )}
                  </td>

                  <td
                    className="px-4 py-3.5 text-end"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex flex-wrap items-center justify-end gap-2">
                      {level !== 'districts' && !isProtectedOther && (
                        <button
                          type="button"
                          onClick={() => onDrillDown(row)}
                          className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-[10px] border border-primary-border bg-primary-soft/60 px-3 text-[12.5px] font-bold text-primary-text transition-colors hover:bg-primary-soft"
                        >
                          {drillActionLabel}
                        </button>
                      )}
                      {!isProtectedOther && (
                        <button
                          type="button"
                          onClick={() => onRequestToggle(row)}
                          className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle bg-surface px-3 text-[12.5px] font-semibold text-ink-secondary hover:border-line hover:text-ink"
                        >
                          {row.isActive
                            ? t('common:actions.deactivate')
                            : t('common:actions.activate')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEdit(row)}
                        className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-bold text-ink hover:border-primary hover:text-primary-text"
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
