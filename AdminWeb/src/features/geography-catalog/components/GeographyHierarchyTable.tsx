import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { TableToolbar } from '../../../shared/components/ui/TableToolbar.tsx';
import { useTablePreferences } from '../../../shared/hooks/useTablePreferences.ts';
import {
  type AnyGeographyRow,
  type CityDto,
  type CountryDto,
  type DistrictDto,
  type GeographyLevel,
  type LogisticsHubDto,
  type RegionDto,
  getGeographyRowId,
  isGeographyRowProtected,
} from '../types/geography.types.ts';
import { NationalFlagBadge } from './NationalFlagBadge.tsx';

export interface GeographyHierarchyTableProps {
  level: GeographyLevel;
  rows: AnyGeographyRow[];
  totalCount: number;
  selectedCountry?: CountryDto | null;
  selectedParentL1Region?: RegionDto | null;
  regionsById?: ReadonlyMap<string, RegionDto>;
  citiesById?: ReadonlyMap<string, CityDto>;
  showParentRegionColumn?: boolean;
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  canDragReorder: boolean;
  onOpenMapOverview?: () => void;
  onViewOnMap?: (row: AnyGeographyRow) => void;
  onDrillDown: (row: AnyGeographyRow) => void;
  onOpenSubRegions?: (region: RegionDto) => void;
  onEdit: (row: AnyGeographyRow) => void;
  onVerify?: (row: AnyGeographyRow) => void;
  onRequestToggle: (row: AnyGeographyRow) => void;
  onReorderIds: (orderedIds: string[]) => void;
  onAddNew: () => void;
  onResetFilters: () => void;
  onRetryFetch: () => void;
}

/**
 * Full-width hierarchical data table across Countries, Level-1/Level-2 Regions, Cities, Districts, and Logistics Hubs.
 * Renders single-language clean copy with zero permanent split-pane squeezing and opens Edit/Map modals on demand.
 */
export function GeographyHierarchyTable({
  level,
  rows,
  totalCount,
  selectedCountry,
  selectedParentL1Region,
  regionsById,
  citiesById,
  showParentRegionColumn = false,
  loading,
  apiUnavailable,
  hasActiveFilters,
  canDragReorder,
  onOpenMapOverview,
  onViewOnMap,
  onDrillDown,
  onOpenSubRegions,
  onEdit,
  onVerify,
  onRequestToggle,
  onReorderIds,
  onAddNew,
  onResetFilters,
  onRetryFetch,
}: GeographyHierarchyTableProps) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const tablePrefs = useTablePreferences(`geography-${level}`);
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

  const commitRowSwap = (fromIndex: number, toIndex: number) => {
    const ids = rows.map((r) => getGeographyRowId(level, r));
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= ids.length || toIndex >= ids.length || fromIndex === toIndex) {
      return;
    }
    const targetRow = rows[toIndex];
    if (isGeographyRowProtected(level, targetRow)) return;

    const reordered = [...ids];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);

    if (level === 'cities' || level === 'districts') {
      const pinnedIds = rows
        .filter((r) => isGeographyRowProtected(level, r))
        .map((r) => getGeographyRowId(level, r));
      const nonPinned = reordered.filter((id) => !pinnedIds.includes(id));
      onReorderIds([...nonPinned, ...pinnedIds]);
    } else {
      onReorderIds(reordered);
    }
  };

  const handleDropOnRow = (targetId: string, targetProtected: boolean) => {
    if (!draggedId || draggedId === targetId || targetProtected) {
      setDraggedId(null);
      return;
    }

    const ids = rows.map((r) => getGeographyRowId(level, r));
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    commitRowSwap(fromIdx, toIdx);
    setDraggedId(null);
  };

  const nameColumnTitle =
    level === 'countries'
      ? t('geography:columns.country')
      : level === 'regions'
        ? t('geography:columns.region')
        : level === 'cities'
          ? t('geography:columns.city')
          : level === 'logistics-hubs'
            ? t('geography:columns.hub')
            : t('geography:columns.district');

  const drillActionLabel =
    level === 'countries'
      ? t('geography:actions.openRegions')
      : level === 'regions'
        ? t('geography:actions.openCities')
        : t('geography:actions.openDistricts');

  const hasSecondaryRegionLevel = Boolean(
    selectedCountry?.secondaryRegionLabelAr?.trim(),
  );
  const secondaryLabel = isEn
    ? selectedCountry?.secondaryRegionLabelEn
    : selectedCountry?.secondaryRegionLabelAr;

  const hasL1RowsInView =
    level === 'regions' &&
    hasSecondaryRegionLevel &&
    rows.some((r) => (r as RegionDto).adminLevel === 1);

  const tableHeading =
    level === 'regions' && selectedParentL1Region && secondaryLabel
      ? secondaryLabel
      : t(`geography:levels.${level}`);

  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-[16px] font-bold text-ink">{tableHeading}</h2>
          {hasL1RowsInView && (
            <p className="text-[12px] font-medium text-ink-muted">
              {t('geography:drawer.regionScopeGuide')}
            </p>
          )}
        </div>

        {onOpenMapOverview && (
          <button
            type="button"
            onClick={onOpenMapOverview}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink transition-colors hover:border-primary hover:text-primary-text"
          >
            <AppIcon name="mapPin" size="xs" className="text-primary-text" />
            <span>{t('geography:actions.viewOnMap')}</span>
          </button>
        )}
      </div>
      <TableToolbar
        density={tablePrefs.density}
        onChangeDensity={tablePrefs.setDensity}
        totalCount={rows.length}
      />
      <div className="admin-table-shell max-h-[65vh]">
        <table className="admin-data-table min-w-[680px]">
          <thead>
            <tr>
              <th scope="col" className="w-16">
                {t('geography:columns.order')}
              </th>
              <th scope="col" className="col-start">{nameColumnTitle}</th>

              {level === 'countries' && (
                <>
                  <th scope="col">
                    {t('geography:columns.iso')}
                  </th>
                  <th scope="col">
                    {t('geography:columns.dialCode')}
                  </th>
                </>
              )}

              {showParentRegionColumn &&
                (level === 'cities' || level === 'logistics-hubs') && (
                  <th scope="col">
                    {t('geography:columns.region')}
                  </th>
                )}

              {(level === 'countries' || level === 'regions' || level === 'cities') && (
                <th scope="col">
                  {t('geography:columns.coverage')}
                </th>
              )}

              {level === 'logistics-hubs' && (
                <th scope="col">
                  {t('geography:columns.cityLink')}
                </th>
              )}

              {(level === 'cities' ||
                level === 'districts' ||
                level === 'logistics-hubs') && (
                <>
                  <th scope="col">
                    {t('geography:columns.coordinates')}
                  </th>
                  <th scope="col">
                    {t('geography:columns.radiusKm')}
                  </th>
                </>
              )}

              <th scope="col">
                {t('geography:columns.status')}
              </th>
              <th scope="col" className="col-sticky-end">
                {t('geography:columns.actions')}
              </th>
            </tr>
          </thead>

          <tbody>
            {rows.map((row, rowIndex) => {
              const id = getGeographyRowId(level, row);
              const isProtectedOther = isGeographyRowProtected(level, row);
              const isDraggable = canDragReorder && !isProtectedOther;
              const canMoveUp = isDraggable && rowIndex > 0;
              const canMoveDown =
                isDraggable &&
                rowIndex < rows.length - 1 &&
                !isGeographyRowProtected(level, rows[rowIndex + 1]);

              const primaryName = isEn ? row.nameEn : row.nameAr;

              const countryRow =
                level === 'countries' ? (row as CountryDto) : null;
              const regionRow =
                level === 'regions' ? (row as RegionDto) : null;
              const cityRow = level === 'cities' ? (row as CityDto) : null;
              const districtRow =
                level === 'districts' ? (row as DistrictDto) : null;
              const hubRow =
                level === 'logistics-hubs' ? (row as LogisticsHubDto) : null;

              const isRowNavigable =
                (level === 'countries' || level === 'regions') && !isProtectedOther;
              const isSelectableForMap =
                level === 'cities' ||
                level === 'districts' ||
                level === 'logistics-hubs';

              const linkedHubCity =
                hubRow?.cityId && citiesById ? citiesById.get(hubRow.cityId) : null;
              const rowRegion =
                (cityRow || hubRow) && regionsById
                  ? regionsById.get((cityRow ?? hubRow)!.regionId)
                  : null;
              const rowParentRegion =
                rowRegion?.parentRegionId && regionsById
                  ? regionsById.get(rowRegion.parentRegionId)
                  : null;

              return (
                <tr
                  key={id}
                  draggable={isDraggable}
                  onClick={() => {
                    if (isRowNavigable) {
                      if (
                        regionRow &&
                        regionRow.adminLevel === 1 &&
                        hasSecondaryRegionLevel &&
                        regionRow.subRegionsCount > 0 &&
                        onOpenSubRegions
                      ) {
                        onOpenSubRegions(regionRow);
                      } else {
                        onDrillDown(row);
                      }
                    } else if (isSelectableForMap && !isProtectedOther) {
                      onEdit(row);
                    }
                  }}
                  onDragStart={() => {
                    if (isDraggable) setDraggedId(id);
                  }}
                  onDragOver={(e) => {
                    if (isDraggable && !isProtectedOther) e.preventDefault();
                  }}
                  onDrop={() => handleDropOnRow(id, isProtectedOther)}
                  className={`transition-colors hover:bg-surface-subtle ${
                    (isRowNavigable || (isSelectableForMap && !isProtectedOther)) ? 'cursor-pointer' : ''
                  } ${draggedId === id ? 'opacity-50' : ''}`}
                >
                  <td
                    className="px-3 py-3.5 text-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-center gap-1 text-ink-faint">
                      {isDraggable ? (
                        <div className="inline-flex items-center gap-0.5">
                          <span
                            title={t('geography:columns.dragAria')}
                            className="cursor-grab active:cursor-grabbing"
                          >
                            <AppIcon name="gripVertical" size="sm" />
                          </span>
                          <div className="flex flex-col">
                            <button
                              type="button"
                              disabled={!canMoveUp}
                              aria-label={t('geography:columns.moveUpAria')}
                              onClick={() => commitRowSwap(rowIndex, rowIndex - 1)}
                              className="inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded text-ink-muted hover:bg-surface-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <AppIcon name="chevronDown" size="xs" className="rotate-180" />
                            </button>
                            <button
                              type="button"
                              disabled={!canMoveDown}
                              aria-label={t('geography:columns.moveDownAria')}
                              onClick={() => commitRowSwap(rowIndex, rowIndex + 1)}
                              className="inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded text-ink-muted hover:bg-surface-subtle hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <AppIcon name="chevronDown" size="xs" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <AppIcon name="lock" size="xs" />
                      )}
                      <span dir="ltr" className="text-[12px] font-semibold tabular-nums">
                        {isProtectedOther ? '—' : rowIndex + 1}
                      </span>
                    </div>
                  </td>

                  <td className="col-start">
                    <div className="flex flex-wrap items-center gap-2">
                      {countryRow && (
                        <NationalFlagBadge isoAlpha2={countryRow.isoAlpha2} />
                      )}
                      <span
                        className={`font-bold text-ink ${
                          isRowNavigable ? 'underline-offset-4 group-hover:underline hover:text-primary-text' : ''
                        }`}
                      >
                        {primaryName}
                      </span>

                      {cityRow && !cityRow.isOtherOption && cityRow.settlementKind === 'TownOrVillage' && (
                        <StatusBadge
                          label={t('geography:kinds.settlementTownOrVillage')}
                          tone="neutral"
                        />
                      )}

                      {districtRow && !districtRow.isOtherOption && districtRow.localUnitKind === 'UzlahOrSector' && (
                        <StatusBadge
                          label={t('geography:kinds.localUzlahOrSector')}
                          tone="neutral"
                        />
                      )}

                      {hubRow && (
                        <StatusBadge
                          label={t(`geography:kinds.hub${hubRow.hubKind}`)}
                          tone="info"
                        />
                      )}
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
                            label={t('geography:badges.marketHiddenHint')}
                            tone="warning"
                            title={t('geography:badges.marketHiddenTitle')}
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
                      <div className="flex flex-wrap items-center gap-2">
                        {regionRow.activeCitiesCount === 0 ? (
                          <StatusBadge
                            label={t('geography:badges.marketHiddenHint')}
                            tone="warning"
                            title={t('geography:badges.marketHiddenTitle')}
                          />
                        ) : (
                          <span className="text-[13px] font-medium text-ink-body">
                            {t('geography:badges.coverageCitiesCount', {
                              cities: regionRow.activeCitiesCount,
                            })}
                          </span>
                        )}
                        {regionRow.activeHubsCount > 0 && (
                          <StatusBadge
                            label={t('geography:badges.coverageHubsCount', {
                              hubs: regionRow.activeHubsCount,
                            })}
                            tone="info"
                          />
                        )}
                      </div>
                    </td>
                  )}

                  {showParentRegionColumn &&
                    (cityRow || hubRow) && (
                      <td className="px-4 py-3.5 text-[13px] font-medium text-ink-body">
                        {rowRegion
                          ? rowParentRegion
                            ? `${isEn ? rowParentRegion.nameEn : rowParentRegion.nameAr} • ${isEn ? rowRegion.nameEn : rowRegion.nameAr}`
                            : isEn
                              ? rowRegion.nameEn
                              : rowRegion.nameAr
                          : '—'}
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

                  {hubRow && (
                    <>
                      <td className="px-4 py-3.5 text-[13px] font-medium text-ink-body">
                        {linkedHubCity
                          ? isEn
                            ? linkedHubCity.nameEn
                            : linkedHubCity.nameAr
                          : t('geography:fields.directRegionAssociation')}
                      </td>
                      <td
                        dir="ltr"
                        className="px-4 py-3.5 font-mono text-[12.5px] text-ink-body tabular-nums"
                      >
                        {`${hubRow.centerLatitude.toFixed(4)}, ${hubRow.centerLongitude.toFixed(4)}`}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] font-semibold text-ink tabular-nums">
                        {t('geography:badges.radiusValue', {
                          km: hubRow.geofenceRadiusKm,
                        })}
                      </td>
                    </>
                  )}

                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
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

                      {!isProtectedOther &&
                        row.verificationStatus === 'NeedsReview' && (
                          <StatusBadge
                            label={t('geography:badges.needsReview')}
                            tone="warning"
                          />
                        )}

                      {!isProtectedOther && level === 'districts' && (() => {
                        const dRow = row as DistrictDto;
                        const hasCoords =
                          dRow.centerLatitude !== null &&
                          dRow.centerLongitude !== null;
                        if (dRow.verificationStatus === 'Verified' && hasCoords) {
                          return (
                            <StatusBadge
                              label={t('geography:badges.verifiedPointOnly')}
                              tone="info"
                            />
                          );
                        }
                        if (dRow.verificationStatus !== 'NeedsReview') {
                          return (
                            <StatusBadge
                              label={t('geography:badges.pendingGeoVerification')}
                              tone="warning"
                            />
                          );
                        }
                        return null;
                      })()}
                    </div>
                  </td>

                  <td
                    className="col-sticky-end"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                      {regionRow &&
                        regionRow.adminLevel === 1 &&
                        hasSecondaryRegionLevel &&
                        onOpenSubRegions && (
                          <button
                            type="button"
                            onClick={() => onOpenSubRegions(regionRow)}
                            className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-[10px] border border-line bg-surface px-2.5 text-[12px] font-bold text-ink transition-colors hover:border-primary hover:text-primary-text"
                          >
                            {t('geography:actions.openSubRegionsCount', {
                              label: secondaryLabel ?? t('geography:levels.subRegionsFallback'),
                              count: regionRow.subRegionsCount,
                            })}
                          </button>
                        )}

                      {level !== 'districts' &&
                        level !== 'logistics-hubs' &&
                        !isProtectedOther && (
                          <button
                            type="button"
                            onClick={() => onDrillDown(row)}
                            className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-[10px] border border-primary-border bg-primary-soft/60 px-2.5 text-[12px] font-bold text-primary-text transition-colors hover:bg-primary-soft"
                          >
                            {drillActionLabel}
                          </button>
                        )}

                      {!isProtectedOther && onViewOnMap && (
                        <button
                          type="button"
                          onClick={() => onViewOnMap(row)}
                          aria-label={`${t('geography:actions.view')} ${primaryName}`}
                          className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1 rounded-[10px] border border-line bg-surface px-2.5 text-[12px] font-bold text-ink transition-colors hover:border-primary hover:text-primary-text"
                        >
                          <AppIcon name="eye" size="xs" />
                          <span>{t('geography:actions.view')}</span>
                        </button>
                      )}

                      {!isProtectedOther &&
                        row.verificationStatus === 'NeedsReview' &&
                        onVerify && (
                          <button
                            type="button"
                            onClick={() => onVerify(row)}
                            className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-[10px] border border-success-border bg-success-soft px-2.5 text-[12px] font-bold text-success-strong transition-colors hover:opacity-90"
                          >
                            {t('geography:actions.approve')}
                          </button>
                        )}

                      {!isProtectedOther && (
                        <button
                          type="button"
                          onClick={() => onRequestToggle(row)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle bg-surface px-2.5 text-[12px] font-semibold text-ink-secondary hover:border-line hover:text-ink"
                        >
                          {row.isActive
                            ? t('common:actions.deactivate')
                            : t('common:actions.activate')}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onEdit(row)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1 rounded-[10px] border border-line bg-surface px-2.5 text-[12px] font-bold text-ink hover:border-primary hover:text-primary-text"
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
