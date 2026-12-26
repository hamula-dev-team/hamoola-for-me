import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useDeferredValue, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import {
  FilterChips,
  type FilterChipOption,
} from '../../../shared/components/ui/FilterChips.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { vehiclesApi } from '../api/vehiclesApi.ts';
import {
  VehicleEntityDrawer,
  type VehicleDrawerPayload,
} from '../components/VehicleEntityDrawer.tsx';
import { VehiclesCatalogTable } from '../components/VehiclesCatalogTable.tsx';
import {
  getVehicleRowId,
  isVehicleRowProtected,
  type AnyVehicleRow,
  type BodyTypeDto,
  type HandlingRequirementDto,
  type TrailerTypeDto,
  type TruckTypeDto,
  type VehicleDrawerMode,
  type VehiclePresetDto,
  type VehiclesTabKey,
  type VehicleVersionsMap,
} from '../types/vehicles.types.ts';

const VEHICLE_TABS: readonly VehiclesTabKey[] = [
  'presets',
  'trucks',
  'bodies',
  'trailers',
  'handling',
] as const;

/** Screen 1.3a: Vehicles, Bodies, Trailers & Handling Requirements AdminWeb Console. */
export function VehiclesCatalogPage() {
  const { t, i18n } = useTranslation(['vehicles', 'common']);
  const isArabic = i18n.language === 'ar';

  const [activeTab, setActiveTab] = useState<VehiclesTabKey>('presets');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [activeChip, setActiveChip] = useState<string>('all');
  const [previewBodyId, setPreviewBodyId] = useState<string>('');
  const [previewTrailerId, setPreviewTrailerId] = useState<string>('');

  const [presets, setPresets] = useState<VehiclePresetDto[]>([]);
  const [trucks, setTrucks] = useState<TruckTypeDto[]>([]);
  const [bodies, setBodies] = useState<BodyTypeDto[]>([]);
  const [trailers, setTrailers] = useState<TrailerTypeDto[]>([]);
  const [handling, setHandling] = useState<HandlingRequirementDto[]>([]);
  const [versions, setVersions] = useState<VehicleVersionsMap>({});

  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);

  const [drawerMode, setDrawerMode] = useState<VehicleDrawerMode | null>(null);
  const [drawerDirty, setDrawerDirty] = useState(false);
  const [drawerSaving, setDrawerSaving] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [unsavedPromptOpen, setUnsavedPromptOpen] = useState(false);

  const [deactivateTarget, setDeactivateTarget] = useState<{
    tab: VehiclesTabKey;
    row: AnyVehicleRow;
    linkedCount: number;
  } | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      const results = await Promise.allSettled([
        vehiclesApi.getVersions(),
        vehiclesApi.listPresets(),
        vehiclesApi.listTruckTypes(),
        vehiclesApi.listBodyTypes(),
        vehiclesApi.listTrailerTypes(),
        vehiclesApi.listHandlingRequirements(),
      ]);
      if (cancelled) return;

      const [verRes, pRes, trRes, bRes, tlRes, hRes] = results;
      const anyUnavailable = results.some(
        (r) =>
          r.status === 'rejected' &&
          r.reason instanceof CatalogApiError &&
          r.reason.kind === 'apiUnavailable',
      );
      setApiUnavailable(anyUnavailable);

      if (verRes.status === 'fulfilled') setVersions(verRes.value);
      if (pRes.status === 'fulfilled') setPresets(pRes.value);
      if (trRes.status === 'fulfilled') setTrucks(trRes.value);
      if (bRes.status === 'fulfilled') setBodies(bRes.value);
      if (tlRes.status === 'fulfilled') setTrailers(tlRes.value);
      if (hRes.status === 'fulfilled') setHandling(hRes.value);

      setLoading(false);
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshAll = async () => {
    setLoading(true);
    const results = await Promise.allSettled([
      vehiclesApi.getVersions(),
      vehiclesApi.listPresets(),
      vehiclesApi.listTruckTypes(),
      vehiclesApi.listBodyTypes(),
      vehiclesApi.listTrailerTypes(),
      vehiclesApi.listHandlingRequirements(),
    ]);
    const [verRes, pRes, trRes, bRes, tlRes, hRes] = results;
    const anyUnavailable = results.some(
      (r) =>
        r.status === 'rejected' &&
        r.reason instanceof CatalogApiError &&
        r.reason.kind === 'apiUnavailable',
    );
    setApiUnavailable(anyUnavailable);
    if (verRes.status === 'fulfilled') setVersions(verRes.value);
    if (pRes.status === 'fulfilled') setPresets(pRes.value);
    if (trRes.status === 'fulfilled') setTrucks(trRes.value);
    if (bRes.status === 'fulfilled') setBodies(bRes.value);
    if (tlRes.status === 'fulfilled') setTrailers(tlRes.value);
    if (hRes.status === 'fulfilled') setHandling(hRes.value);
    setLoading(false);
  };

  // Live operational KPI aggregates
  const activePresets = presets.filter((p) => p.isActive);
  const individualPresetsCount = activePresets.filter(
    (p) => p.visibleToIndividualShipper,
  ).length;

  const activeTrucks = trucks.filter(
    (tr) => tr.isActive && tr.code.toUpperCase() !== 'OTHER',
  );
  const rigidTrucksCount = activeTrucks.filter(
    (tr) => tr.structuralCategory === 'Rigid',
  ).length;
  const articulatedTrucksCount = activeTrucks.filter(
    (tr) => tr.structuralCategory === 'Articulated',
  ).length;

  const activeBodies = bodies.filter((b) => b.isActive);
  const cooledBodyIds = new Set(
    activeBodies
      .filter((b) => b.requiresTemperatureControl)
      .map((b) => b.bodyTypeId),
  );
  const activeTrailers = trailers.filter((tr) => tr.isActive);
  const cooledTrailersCount = activeTrailers.filter(
    (tr) =>
      Boolean(tr.requiresTemperatureControl) ||
      (tr.equivalentBodyTypeId !== null &&
        cooledBodyIds.has(tr.equivalentBodyTypeId)),
  ).length;
  const totalCooledCount = cooledBodyIds.size + cooledTrailersCount;

  const activeHandling = handling.filter((h) => h.isActive);
  const allVehiclesHandlingCount = activeHandling.filter(
    (h) => h.appliesToAllVehicles,
  ).length;
  const orphanHandlingCount = handling.filter(
    (h) =>
      !h.appliesToAllVehicles &&
      h.compatibleBodyTypeIds.length === 0 &&
      (h.compatibleTrailerTypeIds?.length ?? 0) === 0,
  ).length;

  const currentTabRows: AnyVehicleRow[] =
    activeTab === 'presets'
      ? presets
      : activeTab === 'trucks'
        ? trucks
        : activeTab === 'bodies'
          ? bodies
          : activeTab === 'trailers'
            ? trailers
            : handling;

  const bodyMap = new Map(bodies.map((b) => [b.bodyTypeId, b]));
  const query = deferredSearch.trim().toLowerCase();

  const filteredRows = currentTabRows.filter((row) => {
    if (query) {
      if (activeTab === 'presets') {
        const p = row as VehiclePresetDto;
        if (
          !p.displayNameAr.toLowerCase().includes(query) &&
          !p.displayNameEn.toLowerCase().includes(query)
        ) {
          return false;
        }
      } else {
        const typed = row as
          | TruckTypeDto
          | BodyTypeDto
          | TrailerTypeDto
          | HandlingRequirementDto;
        if (
          !typed.nameAr.toLowerCase().includes(query) &&
          !typed.nameEn.toLowerCase().includes(query) &&
          !typed.code.toLowerCase().includes(query)
        ) {
          return false;
        }
      }
    }

    if (activeChip === 'active' && !row.isActive) return false;
    if (activeChip === 'inactive' && row.isActive) return false;

    if (activeTab === 'presets') {
      const p = row as VehiclePresetDto;
      if (activeChip === 'individual' && !p.visibleToIndividualShipper) {
        return false;
      }
      if (activeChip === 'commercialOnly' && p.visibleToIndividualShipper) {
        return false;
      }
    } else if (activeTab === 'trucks') {
      const tr = row as TruckTypeDto;
      if (activeChip === 'rigid' && tr.structuralCategory !== 'Rigid') {
        return false;
      }
      if (
        activeChip === 'articulated' &&
        tr.structuralCategory !== 'Articulated'
      ) {
        return false;
      }
    } else if (activeTab === 'bodies') {
      const b = row as BodyTypeDto;
      if (activeChip === 'temp' && !b.requiresTemperatureControl) {
        return false;
      }
    } else if (activeTab === 'trailers') {
      const tr = row as TrailerTypeDto;
      const eq = tr.equivalentBodyTypeId
        ? bodyMap.get(tr.equivalentBodyTypeId)
        : undefined;
      if (
        activeChip === 'temp' &&
        !tr.requiresTemperatureControl &&
        !eq?.requiresTemperatureControl
      ) {
        return false;
      }
    } else if (activeTab === 'handling') {
      const h = row as HandlingRequirementDto;
      const linkedCount =
        h.compatibleBodyTypeIds.length +
        (h.compatibleTrailerTypeIds?.length ?? 0);
      if (activeChip === 'allVehicles' && !h.appliesToAllVehicles) {
        return false;
      }
      if (
        activeChip === 'bodySpecific' &&
        (h.appliesToAllVehicles || linkedCount === 0)
      ) {
        return false;
      }
      if (
        activeChip === 'orphan' &&
        (h.appliesToAllVehicles || linkedCount > 0)
      ) {
        return false;
      }
      if (previewBodyId) {
        if (
          !h.appliesToAllVehicles &&
          !h.compatibleBodyTypeIds.includes(previewBodyId)
        ) {
          return false;
        }
      }
      if (previewTrailerId) {
        if (
          !h.appliesToAllVehicles &&
          !(h.compatibleTrailerTypeIds ?? []).includes(previewTrailerId)
        ) {
          return false;
        }
      }
    }

    return true;
  });

  const filterChipOptions: FilterChipOption<string>[] = (() => {
    const baseAll: FilterChipOption<string> = {
      value: 'all',
      label: t('vehicles:filters.all'),
    };
    const statusChips: FilterChipOption<string>[] = [
      { value: 'active', label: t('vehicles:filters.active') },
      { value: 'inactive', label: t('vehicles:filters.inactive') },
    ];
    switch (activeTab) {
      case 'presets':
        return [
          baseAll,
          { value: 'individual', label: t('vehicles:filters.individual') },
          {
            value: 'commercialOnly',
            label: t('vehicles:filters.commercialOnly'),
          },
          ...statusChips,
        ];
      case 'trucks':
        return [
          baseAll,
          { value: 'rigid', label: t('vehicles:filters.rigid') },
          { value: 'articulated', label: t('vehicles:filters.articulated') },
          ...statusChips,
        ];
      case 'bodies':
      case 'trailers':
        return [
          baseAll,
          {
            value: 'temp',
            label: t('vehicles:filters.temperatureControlled'),
          },
          ...statusChips,
        ];
      case 'handling':
        return [
          baseAll,
          { value: 'allVehicles', label: t('vehicles:filters.allVehicles') },
          {
            value: 'bodySpecific',
            label: t('vehicles:filters.bodySpecific'),
          },
          { value: 'orphan', label: t('vehicles:filters.orphanHandling') },
          ...statusChips,
        ];
    }
  })();

  const hasActiveFilters =
    Boolean(search.trim()) ||
    activeChip !== 'all' ||
    Boolean(previewBodyId) ||
    Boolean(previewTrailerId);

  const nextSortOrder =
    currentTabRows
      .filter((row) => !isVehicleRowProtected(activeTab, row))
      .reduce((max, row) => Math.max(max, row.sortOrder), 0) + 1;

  const openCreateDrawer = (tab: VehiclesTabKey = activeTab) => {
    setDrawerError(null);
    setDrawerDirty(false);
    if (tab === 'presets') setDrawerMode({ kind: 'preset' });
    else if (tab === 'trucks') setDrawerMode({ kind: 'truck' });
    else if (tab === 'bodies') setDrawerMode({ kind: 'body' });
    else if (tab === 'trailers') setDrawerMode({ kind: 'trailer' });
    else setDrawerMode({ kind: 'handling' });
  };

  const openEditDrawer = (row: AnyVehicleRow) => {
    setDrawerError(null);
    setDrawerDirty(false);
    if (activeTab === 'presets') {
      setDrawerMode({ kind: 'preset', item: row as VehiclePresetDto });
    } else if (activeTab === 'trucks') {
      setDrawerMode({ kind: 'truck', item: row as TruckTypeDto });
    } else if (activeTab === 'bodies') {
      setDrawerMode({ kind: 'body', item: row as BodyTypeDto });
    } else if (activeTab === 'trailers') {
      setDrawerMode({ kind: 'trailer', item: row as TrailerTypeDto });
    } else {
      setDrawerMode({ kind: 'handling', item: row as HandlingRequirementDto });
    }
  };

  const requestCloseDrawer = () => {
    if (drawerDirty) {
      setUnsavedPromptOpen(true);
      return;
    }
    setDrawerMode(null);
    setDrawerError(null);
  };

  const handleSaveDrawer = async (payload: VehicleDrawerPayload) => {
    setDrawerSaving(true);
    setDrawerError(null);
    try {
      let itemLabel = '';
      if (payload.kind === 'preset') {
        const saved = payload.id
          ? await vehiclesApi.updatePreset(
              payload.id,
              payload.input,
              payload.bodyIdOrNull,
              payload.trailerIdOrNull,
              payload.rowVersion,
            )
          : await vehiclesApi.createPreset(
              payload.input,
              payload.bodyIdOrNull,
              payload.trailerIdOrNull,
            );
        itemLabel = isArabic ? saved.displayNameAr : saved.displayNameEn;
      } else if (payload.kind === 'truck') {
        const saved = payload.id
          ? await vehiclesApi.updateTruckType(
              payload.id,
              payload.input,
              payload.isProtected,
              payload.rowVersion,
            )
          : await vehiclesApi.createTruckType(payload.input);
        itemLabel = isArabic ? saved.nameAr : saved.nameEn;
      } else if (payload.kind === 'body') {
        const saved = payload.id
          ? await vehiclesApi.updateBodyType(
              payload.id,
              payload.input,
              payload.rowVersion,
            )
          : await vehiclesApi.createBodyType(payload.input);
        itemLabel = isArabic ? saved.nameAr : saved.nameEn;
      } else if (payload.kind === 'trailer') {
        const saved = payload.id
          ? await vehiclesApi.updateTrailerType(
              payload.id,
              payload.input,
              payload.rowVersion,
            )
          : await vehiclesApi.createTrailerType(payload.input);
        itemLabel = isArabic ? saved.nameAr : saved.nameEn;
      } else {
        const saved = payload.id
          ? await vehiclesApi.updateHandlingRequirement(
              payload.id,
              payload.input,
              payload.isProtected,
              payload.rowVersion,
            )
          : await vehiclesApi.createHandlingRequirement(payload.input);
        itemLabel = isArabic ? saved.nameAr : saved.nameEn;
      }

      setDrawerDirty(false);
      setDrawerMode(null);
      pushToast(
        'success',
        t(payload.id ? 'vehicles:toasts.updated' : 'vehicles:toasts.created', {
          name: itemLabel,
        }),
      );
      await refreshAll();
    } catch (err) {
      if (err instanceof CatalogApiError) {
        if (err.kind === 'apiUnavailable') {
          setDrawerError(t('common:errors.apiUnavailable'));
        } else if (err.kind === 'conflict') {
          setDrawerError(err.message || t('common:errors.conflict'));
        } else if (err.kind === 'forbidden') {
          setDrawerError(t('common:errors.forbidden'));
        } else {
          setDrawerError(err.message || t('common:errors.unexpected'));
        }
      } else {
        setDrawerError(t('common:errors.unexpected'));
      }
    } finally {
      setDrawerSaving(false);
    }
  };

  const countLinkedItemsForRow = (
    tab: VehiclesTabKey,
    row: AnyVehicleRow,
  ): number => {
    if (tab === 'trucks') {
      const tr = row as TruckTypeDto;
      return presets.filter((p) => p.truckTypeId === tr.truckTypeId && p.isActive)
        .length;
    }
    if (tab === 'bodies') {
      const b = row as BodyTypeDto;
      return (
        presets.filter((p) => p.bodyTypeId === b.bodyTypeId && p.isActive)
          .length +
        trailers.filter(
          (tl) => tl.equivalentBodyTypeId === b.bodyTypeId && tl.isActive,
        ).length +
        handling.filter(
          (h) =>
            !h.appliesToAllVehicles &&
            h.compatibleBodyTypeIds.includes(b.bodyTypeId) &&
            h.isActive,
        ).length
      );
    }
    if (tab === 'trailers') {
      const tl = row as TrailerTypeDto;
      return presets.filter(
        (p) => p.trailerTypeId === tl.trailerTypeId && p.isActive,
      ).length;
    }
    return 0;
  };

  const getRowLabel = (tab: VehiclesTabKey, row: AnyVehicleRow) => {
    if (tab === 'presets') {
      const p = row as VehiclePresetDto;
      return isArabic ? p.displayNameAr : p.displayNameEn;
    }
    const typed = row as
      | TruckTypeDto
      | BodyTypeDto
      | TrailerTypeDto
      | HandlingRequirementDto;
    return isArabic ? typed.nameAr : typed.nameEn;
  };

  const executeToggleActive = async (
    tab: VehiclesTabKey,
    row: AnyVehicleRow,
  ) => {
    const id = getVehicleRowId(tab, row);
    const label = getRowLabel(tab, row);
    const nextIsActive = !row.isActive;
    setTogglingId(id);
    try {
      await vehiclesApi.toggleActive(tab, id, nextIsActive, row.rowVersion);
      pushToast(
        'success',
        t(
          nextIsActive
            ? 'vehicles:toasts.toggledActive'
            : 'vehicles:toasts.toggledInactive',
          { name: label },
        ),
      );
      await refreshAll();
    } catch (err) {
      if (err instanceof CatalogApiError) {
        if (err.kind === 'apiUnavailable') {
          pushToast('error', t('common:errors.apiUnavailable'));
        } else {
          pushToast('error', err.message || t('common:errors.unexpected'));
        }
      } else {
        pushToast('error', t('common:errors.unexpected'));
      }
    } finally {
      setTogglingId(null);
      setDeactivateTarget(null);
    }
  };

  const handleToggleRequest = (row: AnyVehicleRow) => {
    if (isVehicleRowProtected(activeTab, row)) {
      pushToast('info', t('vehicles:validation.protectedRowLocked'));
      return;
    }
    if (
      activeTab === 'trucks' &&
      row.isActive &&
      activeTrucks.length <= 1
    ) {
      pushToast('info', t('vehicles:validation.lastTruckProtected'));
      return;
    }
    if (
      activeTab === 'bodies' &&
      row.isActive &&
      activeBodies.length <= 1
    ) {
      pushToast('info', t('vehicles:validation.lastBodyProtected'));
      return;
    }
    if (row.isActive) {
      setDeactivateTarget({
        tab: activeTab,
        row,
        linkedCount: countLinkedItemsForRow(activeTab, row),
      });
      return;
    }
    void executeToggleActive(activeTab, row);
  };

  const handleReorder = async (orderedIds: string[]) => {
    try {
      await vehiclesApi.reorder(activeTab, orderedIds);
      pushToast('success', t('vehicles:toasts.reordered'));
      await refreshAll();
    } catch (err) {
      if (err instanceof CatalogApiError && err.kind !== 'apiUnavailable') {
        pushToast('error', err.message || t('common:errors.unexpected'));
      } else {
        pushToast('error', t('common:errors.apiUnavailable'));
      }
    }
  };

  const activeSyncVersion = versions[activeTab];
  const syncLabelText = activeSyncVersion
    ? `${t('vehicles:syncLabel')} v${activeSyncVersion}`
    : t('vehicles:syncLabel');

  const tabCounts: Record<VehiclesTabKey, number> = {
    presets: presets.length,
    trucks: trucks.length,
    bodies: bodies.length,
    trailers: trailers.length,
    handling: handling.length,
  };

  return (
    <AdminShell
      breadcrumb={[t('vehicles:breadcrumbSection'), t('vehicles:pageTitle')]}
      allowedRoles={['SuperAdmin', 'Admin']}
      syncVersionLabel={syncLabelText}
    >
      <div className="space-y-6">
        {/* Page Header + Primary Action CTA */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-ink">
              {t('vehicles:pageTitle')}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13.5px] font-semibold text-ink-body transition hover:bg-surface-subtle cursor-pointer"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('common:actions.refresh')}</span>
            </button>

            <button
              type="button"
              onClick={() => openCreateDrawer(activeTab)}
              className="admin-btn-press inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-[13.5px] font-bold text-on-accent shadow-xs hover:bg-primary-hover cursor-pointer"
            >
              <AppIcon name="plus" size="xs" />
              <span>{t(`vehicles:addButtons.${activeTab}`)}</span>
            </button>
          </div>
        </div>

        {/* 4 Interactive KPI Summary Cards */}
        <section
          aria-label="Vehicles Summary KPIs"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <KpiCard
            label={t('vehicles:kpi.presetsTotal')}
            value={activePresets.length}
            subtitle={t('vehicles:kpi.presetsTotalSub', {
              individual: individualPresetsCount,
            })}
            icon="truck"
            tone="indigo"
            loading={loading}
            active={activeTab === 'presets'}
            onClick={() => {
              setActiveTab('presets');
              setActiveChip('all');
              setPreviewBodyId('');
            }}
          />

          <KpiCard
            label={t('vehicles:kpi.trucksTotal')}
            value={trucks.filter((tr) => tr.isActive).length}
            subtitle={t('vehicles:kpi.trucksTotalSub', {
              rigid: rigidTrucksCount,
              articulated: articulatedTrucksCount,
            })}
            icon="layers"
            tone="default"
            loading={loading}
            active={activeTab === 'trucks'}
            onClick={() => {
              setActiveTab('trucks');
              setActiveChip('all');
              setPreviewBodyId('');
            }}
          />

          <KpiCard
            label={t('vehicles:kpi.cooledBodies')}
            value={totalCooledCount}
            subtitle={t('vehicles:kpi.cooledBodiesSub')}
            icon="bodyReefer"
            tone="emerald"
            loading={loading}
            active={activeTab === 'bodies' && activeChip === 'temp'}
            onClick={() => {
              setActiveTab('bodies');
              setActiveChip('temp');
              setPreviewBodyId('');
            }}
          />

          <KpiCard
            label={t('vehicles:kpi.handlingTotal')}
            value={activeHandling.length}
            subtitle={t('vehicles:kpi.handlingTotalSub', {
              allVehicles: allVehiclesHandlingCount,
              orphan: orphanHandlingCount,
            })}
            icon="shieldCheck"
            tone={orphanHandlingCount > 0 ? 'copper' : 'default'}
            loading={loading}
            active={activeTab === 'handling'}
            onClick={() => {
              setActiveTab('handling');
              setActiveChip(orphanHandlingCount > 0 ? 'orphan' : 'all');
              setPreviewBodyId('');
            }}
          />
        </section>

        {/* 5 Underline Navigation Tabs */}
        <div className="border-b border-line">
          <nav
            aria-label={t('vehicles:pageTitle')}
            className="flex flex-wrap gap-1 sm:gap-2"
          >
            {VEHICLE_TABS.map((tabKey) => {
              const selected = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => {
                    setActiveTab(tabKey);
                    setActiveChip('all');
                    setPreviewBodyId('');
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-3.5 py-2.5 text-[13.5px] font-bold transition cursor-pointer ${
                    selected
                      ? 'border-primary text-primary-text'
                      : 'border-transparent text-ink-muted hover:border-line hover:text-ink'
                  }`}
                >
                  <span>{t(`vehicles:tabs.${tabKey}`)}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                      selected
                        ? 'bg-primary-soft text-primary-text'
                        : 'bg-canvas text-ink-secondary'
                    }`}
                  >
                    {tabCounts[tabKey]}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Search, Filter Chips & Smart Handling Preview Selector */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterChips
            options={filterChipOptions}
            value={activeChip}
            onChange={setActiveChip}
            ariaLabel={t('vehicles:filters.ariaLabel')}
          />

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            {activeTab === 'handling' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="vh-preview-body"
                    className="shrink-0 text-[12.5px] font-semibold text-ink-secondary"
                  >
                    {t('vehicles:filters.previewBodyLabel')}:
                  </label>
                  <SearchableSelect
                    id="vh-preview-body"
                    name="previewBodyId"
                    value={previewBodyId}
                    onValueChange={(value) => {
                      setPreviewBodyId(value);
                      if (value) setPreviewTrailerId('');
                    }}
                    className="admin-input h-10 min-w-[160px] py-1.5 text-[13px]"
                  >
                    <option value="">{t('vehicles:filters.all')}</option>
                    {activeBodies.map((b) => (
                      <option key={b.bodyTypeId} value={b.bodyTypeId}>
                        {isArabic ? b.nameAr : b.nameEn}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="vh-preview-trailer"
                    className="shrink-0 text-[12.5px] font-semibold text-ink-secondary"
                  >
                    {t('vehicles:filters.previewTrailerLabel')}:
                  </label>
                  <SearchableSelect
                    id="vh-preview-trailer"
                    name="previewTrailerId"
                    value={previewTrailerId}
                    onValueChange={(value) => {
                      setPreviewTrailerId(value);
                      if (value) setPreviewBodyId('');
                    }}
                    className="admin-input h-10 min-w-[160px] py-1.5 text-[13px]"
                  >
                    <option value="">{t('vehicles:filters.all')}</option>
                    {activeTrailers.map((tr) => (
                      <option key={tr.trailerTypeId} value={tr.trailerTypeId}>
                        {isArabic ? tr.nameAr : tr.nameEn}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>
              </div>
            )}

            <div className="relative min-w-[240px]">
              <label htmlFor="vh-search" className="sr-only">
                {t('vehicles:filters.searchPlaceholder')}
              </label>
              <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-ink-faint">
                <AppIcon name="search" size="xs" />
              </span>
              <input
                id="vh-search"
                name="vehiclesSearch"
                type="search"
                data-shortcut-search="true"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('vehicles:filters.searchPlaceholder')}
                className="admin-input h-10 ps-9 text-[13.5px]"
              />
            </div>
          </div>
        </div>

        {/* Full-Width 100% Catalog Table */}
        <VehiclesCatalogTable
          tab={activeTab}
          rows={filteredRows}
          trucks={trucks}
          bodies={bodies}
          trailers={trailers}
          presets={presets}
          handling={handling}
          loading={loading}
          apiUnavailable={apiUnavailable}
          hasActiveFilters={hasActiveFilters}
          activeTruckCount={activeTrucks.length}
          activeBodyCount={activeBodies.length}
          togglingId={togglingId}
          onEdit={openEditDrawer}
          onToggleActive={handleToggleRequest}
          onReorder={(ids) => void handleReorder(ids)}
          onAddNew={() => openCreateDrawer(activeTab)}
          onClearFilters={() => {
            setSearch('');
            setActiveChip('all');
            setPreviewBodyId('');
            setPreviewTrailerId('');
          }}
          onRetry={() => void refreshAll()}
        />
      </div>

      {/* Create / Edit Slide-Over Drawer */}
      <VehicleEntityDrawer
        mode={drawerMode}
        trucks={trucks}
        bodies={bodies}
        trailers={trailers}
        nextSortOrder={nextSortOrder}
        saving={drawerSaving}
        serverError={drawerError}
        onDirtyChange={setDrawerDirty}
        onSubmit={(payload) => void handleSaveDrawer(payload)}
        onRequestClose={requestCloseDrawer}
      />

      {/* Deactivate Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        tone="danger"
        title={t('vehicles:confirm.deactivateTitle')}
        description={
          deactivateTarget
            ? deactivateTarget.linkedCount > 0
              ? t('vehicles:confirm.deactivateLinked', {
                  name: getRowLabel(
                    deactivateTarget.tab,
                    deactivateTarget.row,
                  ),
                  count: deactivateTarget.linkedCount,
                })
              : t('vehicles:confirm.deactivateGeneric', {
                  name: getRowLabel(
                    deactivateTarget.tab,
                    deactivateTarget.row,
                  ),
                })
            : ''
        }
        confirmLabel={t('common:actions.confirm')}
        cancelLabel={t('common:actions.cancel')}
        busy={togglingId !== null}
        onConfirm={() => {
          if (deactivateTarget) {
            void executeToggleActive(
              deactivateTarget.tab,
              deactivateTarget.row,
            );
          }
        }}
        onCancel={() => setDeactivateTarget(null)}
      />

      {/* Unsaved Drawer Edits Guard */}
      <ConfirmDialog
        open={unsavedPromptOpen}
        tone="warning"
        title={t('vehicles:confirm.unsavedTitle')}
        description={t('vehicles:confirm.unsavedDescription')}
        confirmLabel={t('common:actions.discard')}
        cancelLabel={t('common:actions.keepEditing')}
        onConfirm={() => {
          setUnsavedPromptOpen(false);
          setDrawerDirty(false);
          setDrawerMode(null);
          setDrawerError(null);
        }}
        onCancel={() => setUnsavedPromptOpen(false)}
      />

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </AdminShell>
  );
}
