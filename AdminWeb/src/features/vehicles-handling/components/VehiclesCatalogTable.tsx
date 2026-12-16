import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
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
  togglingId: number | null;
  onEdit: (row: AnyVehicleRow) => void;
  onToggleActive: (row: AnyVehicleRow) => void;
  onReorder: (orderedIds: number[]) => void;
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
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);

  const truckMap = new Map(trucks.map((item) => [item.truckTypeId, item]));
  const bodyMap = new Map(bodies.map((item) => [item.bodyTypeId, item]));
  const trailerMap = new Map(
    trailers.map((item) => [item.trailerTypeId, item]),
  );

  const countPresetsForTruck = (truckTypeId: number) =>
    presets.filter((p) => p.truckTypeId === truckTypeId && p.isActive).length;

  const countLinksForBody = (bodyTypeId: number) => {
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

  const countPresetsForTrailer = (trailerTypeId: number) =>
    presets.filter((p) => p.trailerTypeId === trailerTypeId && p.isActive)
      .length;

  // Keep protected OTHER row pinned cleanly at the bottom for trucks & handling
  const sortedRows = [...rows].sort((a, b) => {
    const aProt = isVehicleRowProtected(tab, a);
    const bProt = isVehicleRowProtected(tab, b);
    if (aProt !== bProt) return aProt ? 1 : -1;
    return a.sortOrder - b.sortOrder;
  });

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

  const handleDropOn = (targetId: number) => {
    if (draggingId === null || draggingId === targetId) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }
    const targetRow = sortedRows.find((r) => getVehicleRowId(tab, r) === targetId);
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
        : `#${preset.truckTypeId}`;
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
        (truck.defaultMinPayloadTons === null &&
          truck.defaultMaxPayloadTons === null)
          ? t('vehicles:badges.noValue')
          : t('vehicles:badges.tonsRange', {
              min: truck.defaultMinPayloadTons ?? 0,
              max: truck.defaultMaxPayloadTons ?? truck.defaultMinPayloadTons ?? 0,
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
      return (
        <>
          <td className="px-4 py-3.5">
            {eqBody ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge
                  label={isArabic ? eqBody.nameAr : eqBody.nameEn}
                  tone="info"
                />
                {eqBody.requiresTemperatureControl && (
                  <StatusBadge
                    label={t('vehicles:badges.tempRequired')}
                    tone="warning"
                  />
                )}
              </div>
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
            {t('vehicles:badges.presetsCount', {
              count: countPresetsForTrailer(trailer.trailerTypeId),
            })}
          </td>
        </>
      );
    }

    // handling
    const req = row as HandlingRequirementDto;
    const linkedBodies = req.compatibleBodyTypeIds
      .map((id) => bodyMap.get(id))
      .filter((b): b is BodyTypeDto => Boolean(b));

    return (
      <>
        <td className="px-4 py-3.5">
          {req.appliesToAllVehicles ? (
            <StatusBadge
              label={t('vehicles:badges.allVehicles')}
              tone="info"
              showDot
            />
          ) : linkedBodies.length === 0 ? (
            <StatusBadge
              label={t('vehicles:badges.orphanWarning')}
              tone="warning"
              showDot
            />
          ) : (
            <div className="flex flex-wrap items-center gap-1">
              {linkedBodies.slice(0, 3).map((body) => (
                <span
                  key={body.bodyTypeId}
                  className="inline-flex items-center rounded-md border border-line-subtle bg-surface-subtle px-2 py-0.5 text-[11.5px] font-semibold text-ink-body"
                >
                  {isArabic ? body.nameAr : body.nameEn}
                </span>
              ))}
              {linkedBodies.length > 3 && (
                <span className="inline-flex items-center rounded-md bg-primary-soft px-2 py-0.5 text-[11.5px] font-bold text-primary-text">
                  +{linkedBodies.length - 3}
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
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
              <th className="w-16 px-4 py-3 text-start">
                {t('vehicles:columns.order')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('vehicles:columns.name')}
              </th>
              {tab === 'presets' && (
                <>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.composition')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.visibility')}
                  </th>
                </>
              )}
              {tab === 'trucks' && (
                <>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.structuralCategory')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.payloadRange')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.axles')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.linkedItems')}
                  </th>
                </>
              )}
              {tab === 'bodies' && (
                <>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.cooling')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.linkedItems')}
                  </th>
                </>
              )}
              {tab === 'trailers' && (
                <>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.equivalentBody')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.lengthFeet')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.maxPayload')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.linkedItems')}
                  </th>
                </>
              )}
              {tab === 'handling' && (
                <>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.bodyCompatibility')}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t('vehicles:columns.visibility')}
                  </th>
                </>
              )}
              <th className="px-4 py-3 text-start">
                {t('vehicles:columns.status')}
              </th>
              <th className="w-36 px-4 py-3 text-end">
                {t('vehicles:columns.actions')}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-line-subtle">
            {sortedRows.map((row) => {
              const id = getVehicleRowId(tab, row);
              const isProtected = isVehicleRowProtected(tab, row);
              const names = getRowDisplayNames(tab, row, isArabic);
              const isDragging = draggingId === id;
              const isDragOver = dragOverId === id;
              const isLastProtectedTruck =
                tab === 'trucks' && row.isActive && activeTruckCount <= 1;
              const isLastProtectedBody =
                tab === 'bodies' && row.isActive && activeBodyCount <= 1;
              const toggleDisabled =
                togglingId === id ||
                isProtected ||
                isLastProtectedTruck ||
                isLastProtectedBody;

              return (
                <tr
                  key={id}
                  draggable={!isProtected && !hasActiveFilters}
                  onDragStart={() => {
                    if (!isProtected && !hasActiveFilters) setDraggingId(id);
                  }}
                  onDragOver={(e) => {
                    if (!isProtected && !hasActiveFilters) {
                      e.preventDefault();
                      setDragOverId(id);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverId === id) setDragOverId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (!hasActiveFilters) handleDropOn(id);
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDragOverId(null);
                  }}
                  className={`transition-colors ${
                    isProtected
                      ? 'bg-surface-subtle/90'
                      : row.isActive
                        ? 'hover:bg-surface-subtle'
                        : 'bg-surface-subtle/60 opacity-75'
                  } ${isDragging ? 'opacity-50' : ''} ${
                    isDragOver ? 'outline-2 outline-dashed outline-primary' : ''
                  }`}
                >
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-muted tabular-nums">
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
                            hasActiveFilters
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

                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <VehicleAssetThumbnail
                        imageUrl={row.imageUrl}
                        iconKey={row.iconKey}
                        alt={names.primary}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[14px] font-bold text-ink">
                            {names.primary}
                          </span>
                          {names.code && (
                            <span className="rounded-md bg-canvas px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">
                              {names.code}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[12px] text-ink-muted">
                          {names.secondary}
                        </p>
                      </div>
                    </div>
                  </td>

                  {renderCells(row)}

                  <td className="px-4 py-3.5">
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

                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-2">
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
