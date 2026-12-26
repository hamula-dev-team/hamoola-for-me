import { useMemo, useState, type ReactNode } from 'react';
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
  getVehicleRowId,
  isVehicleRowProtected,
  type AnyVehicleRow,
  type BodyTypeDto,
  type HandlingRequirementDto,
  type TrailerTypeDto,
  type TruckTypeDto,
  type VehiclePresetDto,
  type VehiclesTabKey,
} from '../types/vehicles.types.ts';
import { VehicleAssetThumbnail } from './VehicleAssetThumbnail.tsx';

export interface VehiclesCatalogTableProps {
  tab: VehiclesTabKey;
  rows: AnyVehicleRow[];
  trucks: TruckTypeDto[];
  bodies: BodyTypeDto[];
  trailers: TrailerTypeDto[];
  presets: VehiclePresetDto[];
  handling: HandlingRequirementDto[];
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  activeTruckCount: number;
  activeBodyCount: number;
  togglingId: string | null;
  onEdit: (row: AnyVehicleRow) => void;
  onToggleActive: (row: AnyVehicleRow) => void;
  onReorder: (orderedIds: string[]) => void;
  onAddNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
}

function getRowDisplayNames(
  tab: VehiclesTabKey,
  row: AnyVehicleRow,
  isArabic: boolean,
): { primary: string; secondary: string; code?: string } {
  if (tab === 'presets') {
    const preset = row as VehiclePresetDto;
    return {
      primary: isArabic ? preset.displayNameAr : preset.displayNameEn,
      secondary: isArabic ? preset.displayNameEn : preset.displayNameAr,
    };
  }
  const typed = row as
    | TruckTypeDto
    | BodyTypeDto
    | TrailerTypeDto
    | HandlingRequirementDto;
  return {
    primary: isArabic ? typed.nameAr : typed.nameEn,
    secondary: isArabic ? typed.nameEn : typed.nameAr,
    code: typed.code,
  };
}

/** Full-width 100% vehicles & handling catalog table with DnD, protected rows, and hybrid thumbnails. */
export function VehiclesCatalogTable({
  tab,
  rows,
  trucks,
  bodies,
  trailers,
  presets,
  handling,
  loading,
  apiUnavailable,
  hasActiveFilters,
  activeTruckCount,
  activeBodyCount,
  togglingId,
  onEdit,
  onToggleActive,
  onReorder,
  onAddNew,
  onClearFilters,
  onRetry,
}: VehiclesCatalogTableProps) {
  const { t, i18n } = useTranslation(['vehicles', 'common']);
  const isArabic = i18n.language === 'ar';
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const table = useTablePreferences(`vehicles-catalog-${tab}`);

  const truckMap = new Map(trucks.map((item) => [item.truckTypeId, item]));
  const bodyMap = new Map(bodies.map((item) => [item.bodyTypeId, item]));
  const trailerMap = new Map(
    trailers.map((item) => [item.trailerTypeId, item]),
  );

  const countPresetsForTruck = (truckTypeId: string) =>
    presets.filter((p) => p.truckTypeId === truckTypeId && p.isActive).length;

  const countLinksForBody = (bodyTypeId: string) => {
    const linkedPresets = presets.filter(
      (p) => p.bodyTypeId === bodyTypeId && p.isActive,
    ).length;
    const linkedTrailers = trailers.filter(
      (tr) => tr.equivalentBodyTypeId === bodyTypeId && tr.isActive,
    ).length;
    const linkedHandling = handling.filter(
      (h) =>
        !h.appliesToAllVehicles &&
        h.compatibleBodyTypeIds.includes(bodyTypeId) &&
        h.isActive,
    ).length;
    return linkedPresets + linkedTrailers + linkedHandling;
  };

  const countPresetsForTrailer = (trailerTypeId: string) => {
    const linkedPresets = presets.filter(
      (p) => p.trailerTypeId === trailerTypeId && p.isActive,
    ).length;
    const linkedHandling = handling.filter(
      (h) =>
        !h.appliesToAllVehicles &&
        (h.compatibleTrailerTypeIds ?? []).includes(trailerTypeId) &&
        h.isActive,
    ).length;
    return linkedPresets + linkedHandling;
  };

  const baseSortedRows = [...rows].sort((a, b) => {
    const aProt = isVehicleRowProtected(tab, a);
    const bProt = isVehicleRowProtected(tab, b);
    if (aProt !== bProt) return aProt ? 1 : -1;
    return a.sortOrder - b.sortOrder;
  });

  const sortedRows = useMemo(
    () =>
      table.sortState.direction
        ? sortTableRows(
            baseSortedRows,
            table.sortState,
            {
              order: (r) => r.sortOrder,
              name: (r) => getRowDisplayNames(tab, r, isArabic).primary,
              status: (r) => Number(r.isActive),
            },
            isArabic ? 'ar' : 'en',
          )
        : baseSortedRows,
    [baseSortedRows, isArabic, tab, table.sortState],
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
                <div className="h-10 w-10 animate-pulse rounded-[10px] bg-line-subtle" />
                <div className="space-y-2">
                  <div className="h-3.5 w-36 animate-pulse rounded bg-line-subtle" />
                  <div className="h-3 w-24 animate-pulse rounded bg-canvas" />
                </div>
              </div>
              <div className="h-6 w-24 animate-pulse rounded-full bg-canvas" />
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
          title={t('vehicles:empty.noFilterMatchesTitle')}
          description={t('vehicles:empty.noFilterMatchesDescription')}
          actionLabel={t('common:actions.reset')}
          onAction={onClearFilters}
        />
      );
    }

    if (apiUnavailable) {
      return (
        <EmptyState
          icon="truck"
          title={t('vehicles:empty.noBackendTitle')}
          description={t('vehicles:empty.noBackendDescription')}
          actionLabel={t(`vehicles:addButtons.${tab}`)}
          onAction={onAddNew}
          secondaryLabel={t('common:actions.refresh')}
          onSecondaryAction={onRetry}
        />
      );
    }

    return (
      <EmptyState
        icon="truck"
        title={t('vehicles:empty.noItemsTitle')}
        description={t('vehicles:empty.noItemsDescription')}
        actionLabel={t(`vehicles:addButtons.${tab}`)}
        onAction={onAddNew}
      />
    );
  }

  const handleDropOn = (targetId: string) => {
    if (draggingId === null || draggingId === targetId) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }
    const targetRow = sortedRows.find(
      (r) => getVehicleRowId(tab, r) === targetId,
    );
    if (targetRow && isVehicleRowProtected(tab, targetRow)) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }
    const movableIds = sortedRows
      .filter((r) => !isVehicleRowProtected(tab, r))
      .map((r) => getVehicleRowId(tab, r));
    const fromIdx = movableIds.indexOf(draggingId);
    const toIdx = movableIds.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }
    const next = [...movableIds];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    const pinnedIds = sortedRows
      .filter((r) => isVehicleRowProtected(tab, r))
      .map((r) => getVehicleRowId(tab, r));
    onReorder([...next, ...pinnedIds]);
    setDraggingId(null);
    setDragOverId(null);
  };

  const renderCells = (row: AnyVehicleRow): ReactNode => {
    if (tab === 'presets') {
      const preset = row as VehiclePresetDto;
      const truck = truckMap.get(preset.truckTypeId);
      const body = preset.bodyTypeId ? bodyMap.get(preset.bodyTypeId) : undefined;
      const trailer = preset.trailerTypeId
        ? trailerMap.get(preset.trailerTypeId)
        : undefined;
      const truckName = truck
        ? isArabic
          ? truck.nameAr
          : truck.nameEn
        : t('vehicles:badges.noValue');
      const attachName = body
        ? isArabic
          ? body.nameAr
          : body.nameEn
        : trailer
          ? isArabic
            ? trailer.nameAr
            : trailer.nameEn
          : t('vehicles:badges.noValue');

      return (
        <>
          <td className="px-4 py-3.5 text-[13px] font-medium text-ink-body">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-canvas px-2 py-0.5 font-semibold text-ink">
                {truckName}
              </span>
              <span className="text-ink-faint">+</span>
              <span className="rounded-md bg-primary-soft px-2 py-0.5 font-semibold text-primary-text">
                {attachName}
              </span>
            </div>
          </td>
          <td className="px-4 py-3.5">
            <StatusBadge
              label={
                preset.visibleToIndividualShipper
                  ? t('vehicles:badges.individualAllowed')
                  : t('vehicles:badges.commercialOnly')
              }
              tone={preset.visibleToIndividualShipper ? 'success' : 'neutral'}
            />
          </td>
        </>
      );
    }

    if (tab === 'trucks') {
      const truck = row as TruckTypeDto;
      const isProtected = isVehicleRowProtected('trucks', truck);
      const categoryLabel =
        truck.structuralCategory === 'Rigid'
          ? t('vehicles:badges.rigid')
          : truck.structuralCategory === 'Articulated'
            ? t('vehicles:badges.articulated')
            : t('vehicles:badges.custom');
      const categoryTone =
        truck.structuralCategory === 'Rigid'
          ? 'info'
          : truck.structuralCategory === 'Articulated'
            ? 'warning'
            : 'neutral';

      const payloadLabel =
        isProtected ||
        (truck.defaultMinPayloadTons === 0 && truck.defaultMaxPayloadTons === 0)
          ? t('vehicles:badges.noValue')
          : t('vehicles:badges.tonsRange', {
              min: truck.defaultMinPayloadTons,
              max: truck.defaultMaxPayloadTons,
            });

      const axlesLabel =
        isProtected || truck.axleCount === null
          ? t('vehicles:badges.noValue')
          : t('vehicles:badges.axlesCount', { count: truck.axleCount });

      return (
        <>
          <td className="px-4 py-3.5">
            <StatusBadge label={categoryLabel} tone={categoryTone} />
          </td>
          <td className="px-4 py-3.5 font-mono text-[13px] font-semibold text-ink tabular-nums">
            {payloadLabel}
          </td>
          <td className="px-4 py-3.5 text-[13px] font-medium text-ink-secondary tabular-nums">
            {axlesLabel}
          </td>
          <td className="px-4 py-3.5 text-[13px] text-ink-secondary">
            {t('vehicles:badges.presetsCount', {
              count: countPresetsForTruck(truck.truckTypeId),
            })}
          </td>
        </>
      );
    }

    if (tab === 'bodies') {
      const body = row as BodyTypeDto;
      return (
        <>
          <td className="px-4 py-3.5">
            {body.requiresTemperatureControl ? (
              <StatusBadge
                label={t('vehicles:badges.tempRequired')}
                tone="info"
                showDot
              />
            ) : (
              <span className="text-[13px] font-medium text-ink-muted">
                {t('vehicles:badges.noValue')}
              </span>
            )}
          </td>
          <td className="px-4 py-3.5 text-[13px] text-ink-secondary">
            {t('vehicles:badges.linksCount', {
              count: countLinksForBody(body.bodyTypeId),
            })}
          </td>
        </>
      );
    }

    if (tab === 'trailers') {
      const trailer = row as TrailerTypeDto;
      const eqBody = trailer.equivalentBodyTypeId
        ? bodyMap.get(trailer.equivalentBodyTypeId)
        : undefined;
      const isCooled = Boolean(
        trailer.requiresTemperatureControl || eqBody?.requiresTemperatureControl,
      );
      return (
        <>
          <td className="px-4 py-3.5">
            {eqBody ? (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <StatusBadge
                  label={isArabic ? eqBody.nameAr : eqBody.nameEn}
                  tone="info"
                />
                {isCooled && (
                  <StatusBadge
                    label={t('vehicles:badges.tempRequired')}
                    tone="warning"
                  />
                )}
              </div>
            ) : isCooled ? (
              <StatusBadge
                label={t('vehicles:badges.tempRequired')}
                tone="warning"
              />
            ) : (
              <StatusBadge
                label={t('vehicles:badges.orphanWarning')}
                tone="warning"
              />
            )}
          </td>
          <td className="px-4 py-3.5 font-mono text-[13px] font-medium text-ink tabular-nums">
            {trailer.standardLengthFeet !== null
              ? t('vehicles:badges.feetSingle', {
                  feet: trailer.standardLengthFeet,
                })
              : t('vehicles:badges.noValue')}
          </td>
          <td className="px-4 py-3.5 font-mono text-[13px] font-semibold text-ink tabular-nums">
            {t('vehicles:badges.tonsSingle', { tons: trailer.maxPayloadTons })}
          </td>
          <td className="px-4 py-3.5 text-[13px] text-ink-secondary">
            {t('vehicles:badges.linksCount', {
              count: countPresetsForTrailer(trailer.trailerTypeId),
            })}
          </td>
        </>
      );
    }

    const req = row as HandlingRequirementDto;
    const linkedBodies = req.compatibleBodyTypeIds
      .map((id) => bodyMap.get(id))
      .filter((b): b is BodyTypeDto => Boolean(b));
    const linkedTrailers = (req.compatibleTrailerTypeIds ?? [])
      .map((id) => trailerMap.get(id))
      .filter((tr): tr is TrailerTypeDto => Boolean(tr));
    const mandatoryBodySet = new Set(req.mandatoryBodyTypeIds ?? []);
    const mandatoryTrailerSet = new Set(req.mandatoryTrailerTypeIds ?? []);
    const totalLinked = linkedBodies.length + linkedTrailers.length;

    return (
      <>
        <td className="px-4 py-3.5">
          {req.appliesToAllVehicles ? (
            <StatusBadge
              label={t('vehicles:badges.allVehicles')}
              tone="info"
              showDot
            />
          ) : totalLinked === 0 ? (
            <StatusBadge
              label={t('vehicles:badges.orphanWarning')}
              tone="warning"
              showDot
            />
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-1">
              {linkedBodies.slice(0, 2).map((body) => {
                const mand = mandatoryBodySet.has(body.bodyTypeId);
                return (
                  <span
                    key={`b-${body.bodyTypeId}`}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11.5px] font-semibold ${
                      mand
                        ? 'border-copper-border bg-copper-soft text-copper'
                        : 'border-line-subtle bg-surface-subtle text-ink-body'
                    }`}
                  >
                    {mand && <AppIcon name="lock" size="xs" />}
                    {isArabic ? body.nameAr : body.nameEn}
                  </span>
                );
              })}
              {linkedTrailers.slice(0, 2).map((tr) => {
                const mand = mandatoryTrailerSet.has(tr.trailerTypeId);
                return (
                  <span
                    key={`t-${tr.trailerTypeId}`}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11.5px] font-semibold ${
                      mand
                        ? 'border-copper-border bg-copper-soft text-copper'
                        : 'border-primary-border bg-primary-soft text-primary-text'
                    }`}
                  >
                    {mand && <AppIcon name="lock" size="xs" />}
                    {isArabic ? tr.nameAr : tr.nameEn}
                  </span>
                );
              })}
              {totalLinked > 4 && (
                <span className="inline-flex items-center rounded-md bg-canvas px-2 py-0.5 text-[11.5px] font-bold text-ink-secondary">
                  +{totalLinked - 4}
                </span>
              )}
            </div>
          )}
        </td>
        <td className="px-4 py-3.5">
          <StatusBadge
            label={
              req.visibleToIndividualShipper
                ? t('vehicles:badges.individualAllowed')
                : t('vehicles:badges.commercialOnly')
            }
            tone={req.visibleToIndividualShipper ? 'success' : 'neutral'}
          />
        </td>
      </>
    );
  };

  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <TableToolbar
        density={table.density}
        onChangeDensity={table.setDensity}
        hasCustomWidths={table.hasCustomWidths}
        onResetWidths={table.resetColumnWidths}
        totalCount={sortedRows.length}
      />
      <div className="admin-table-shell max-h-[65vh]">
        <table className="admin-data-table min-w-[780px]">
          <thead>
            <tr>
              <ResizableSortableTh
                columnKey="order"
                label={t('vehicles:columns.order')}
                sortState={table.sortState}
                onToggleSort={table.toggleSort}
                width={table.columnWidths.order}
                onResize={table.setColumnWidth}
                className="w-16"
              />
              <ResizableSortableTh
                columnKey="name"
                label={t('vehicles:columns.name')}
                sortState={table.sortState}
                onToggleSort={table.toggleSort}
                width={table.columnWidths.name}
                onResize={table.setColumnWidth}
                align="start"
              />
              {tab === 'presets' && (
                <>
                  <th scope="col">{t('vehicles:columns.composition')}</th>
                  <th scope="col">{t('vehicles:columns.visibility')}</th>
                </>
              )}
              {tab === 'trucks' && (
                <>
                  <th scope="col">{t('vehicles:columns.structuralCategory')}</th>
                  <th scope="col">{t('vehicles:columns.payloadRange')}</th>
                  <th scope="col">{t('vehicles:columns.axles')}</th>
                  <th scope="col">{t('vehicles:columns.linkedItems')}</th>
                </>
              )}
              {tab === 'bodies' && (
                <>
                  <th scope="col">{t('vehicles:columns.cooling')}</th>
                  <th scope="col">{t('vehicles:columns.linkedItems')}</th>
                </>
              )}
              {tab === 'trailers' && (
                <>
                  <th scope="col">{t('vehicles:columns.equivalentBody')}</th>
                  <th scope="col">{t('vehicles:columns.lengthFeet')}</th>
                  <th scope="col">{t('vehicles:columns.maxPayload')}</th>
                  <th scope="col">{t('vehicles:columns.linkedItems')}</th>
                </>
              )}
              {tab === 'handling' && (
                <>
                  <th scope="col">{t('vehicles:columns.bodyCompatibility')}</th>
                  <th scope="col">{t('vehicles:columns.visibility')}</th>
                </>
              )}
              <ResizableSortableTh
                columnKey="status"
                label={t('vehicles:columns.status')}
                sortState={table.sortState}
                onToggleSort={table.toggleSort}
                width={table.columnWidths.status}
                onResize={table.setColumnWidth}
              />
              <th scope="col" className="col-sticky-end w-36">
                {t('vehicles:columns.actions')}
              </th>
            </tr>
          </thead>

          <tbody>
            {sortedRows.map((row) => {
              const id = getVehicleRowId(tab, row);
              const isProtected = isVehicleRowProtected(tab, row);
              const names = getRowDisplayNames(tab, row, isArabic);
              const isDragging = draggingId === id;
              const isDragOver = dragOverId === id;
              const isLastProtectedTruck =
                tab === 'trucks' &&
                !isProtected &&
                row.isActive &&
                activeTruckCount <= 1;
              const isLastProtectedBody =
                tab === 'bodies' && row.isActive && activeBodyCount <= 1;
              const toggleDisabled =
                togglingId === id ||
                isProtected ||
                isLastProtectedTruck ||
                isLastProtectedBody;
              const rowImageUrl = 'imageUrl' in row ? row.imageUrl : null;
              const canRowDrag = !isProtected && canDrag;

              return (
                <tr
                  key={id}
                  draggable={canRowDrag}
                  onDragStart={() => {
                    if (canRowDrag) setDraggingId(id);
                  }}
                  onDragOver={(e) => {
                    if (canRowDrag) {
                      e.preventDefault();
                      setDragOverId(id);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverId === id) setDragOverId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (canDrag) handleDropOn(id);
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDragOverId(null);
                  }}
                  className={`${isProtected ? '' : row.isActive ? '' : 'opacity-75'} ${isDragging ? 'opacity-50' : ''} ${
                    isDragOver ? 'outline-2 outline-dashed outline-primary' : ''
                  }`}
                >
                  <td>
                    <div className="inline-flex items-center justify-center gap-1.5 text-[12.5px] font-semibold text-ink-muted tabular-nums">
                      {isProtected ? (
                        <span
                          title={t('vehicles:drawer.protectedOtherNote')}
                          className="text-ink-faint"
                        >
                          <AppIcon name="lock" size="xs" />
                        </span>
                      ) : (
                        <span
                          aria-label={t('vehicles:columns.dragAria')}
                          className={`text-ink-faint ${
                            !canDrag
                              ? 'cursor-not-allowed opacity-40'
                              : 'cursor-grab'
                          }`}
                        >
                          <AppIcon name="gripVertical" size="xs" />
                        </span>
                      )}
                      <span>{row.sortOrder}</span>
                    </div>
                  </td>

                  <td className="col-start">
                    <div className="flex items-center gap-3">
                      <VehicleAssetThumbnail
                        imageUrl={rowImageUrl}
                        iconKey={row.iconKey}
                        alt={names.primary}
                      />
                      <span className="truncate text-[14px] font-bold text-ink">
                        {names.primary}
                      </span>
                    </div>
                  </td>

                  {renderCells(row)}

                  <td>
                    {isProtected ? (
                      <StatusBadge
                        label={t('vehicles:badges.protected')}
                        tone="info"
                        locked
                        title={t('vehicles:drawer.protectedOtherNote')}
                      />
                    ) : (
                      <StatusBadge
                        label={
                          row.isActive
                            ? t('vehicles:badges.active')
                            : t('vehicles:badges.inactive')
                        }
                        tone={row.isActive ? 'success' : 'neutral'}
                        showDot
                      />
                    )}
                  </td>

                  <td className="col-sticky-end">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEdit(row)}
                        aria-label={`${t('common:actions.edit')} ${names.primary}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] font-semibold text-ink transition hover:bg-surface-subtle cursor-pointer"
                      >
                        <AppIcon name="edit" size="xs" />
                        <span>{t('common:actions.edit')}</span>
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={row.isActive}
                        aria-label={`${t('vehicles:columns.status')} ${names.primary}`}
                        disabled={toggleDisabled}
                        title={
                          isProtected
                            ? t('vehicles:validation.protectedRowLocked')
                            : isLastProtectedTruck
                              ? t('vehicles:validation.lastTruckProtected')
                              : isLastProtectedBody
                                ? t('vehicles:validation.lastBodyProtected')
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
