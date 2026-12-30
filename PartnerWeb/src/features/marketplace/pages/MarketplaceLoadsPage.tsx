import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  PartnerApiError,
  type PaginationMeta,
} from '../../../shared/api/httpClient.ts';
import { usePartnerSession } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PartnerShell } from '../../../shared/components/layout/PartnerShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import {
  parseMarketplaceSearchFilters,
  searchMarketplaceLoads,
  serializeMarketplaceSearchFilters,
} from '../api/marketplaceApi.ts';
import { fetchPartnerCatalogBundle } from '../api/publicCatalogsApi.ts';
import { MarketplaceCompactLoadCard } from '../components/MarketplaceCompactLoadCard.tsx';
import { MarketplaceFilterBar } from '../components/MarketplaceFilterBar.tsx';
import { MarketplaceLoadCard } from '../components/MarketplaceLoadCard.tsx';
import type { MapViewportBounds } from '../components/MarketplaceMapView.tsx';
import { SubmitBidModal } from '../components/SubmitBidModal.tsx';
import type { PartnerCatalogBundle } from '../types/catalogs.types.ts';
import type {
  MarketplaceLoadSummaryDto,
  MarketplaceSearchFilters,
} from '../types/marketplace.types.ts';
import {
  EMPTY_FILTER_DRAFT,
  formatMoneyAmount,
  formatNumeric,
  marketplaceFilterDraftFromFilters,
  type MarketplaceFilterDraft,
  type UiLang,
} from '../utils/marketplaceFormatting.ts';

const MarketplaceMapView = lazy(() =>
  import('../components/MarketplaceMapView.tsx').then((module) => ({
    default: module.MarketplaceMapView,
  })),
);

function countActiveFilters(filters: MarketplaceSearchFilters): number {
  let count = 0;
  if (filters.originRegionId || filters.originCityId || filters.originHubId) count += 1;
  if (filters.destinationRegionId || filters.destinationCityId || filters.destinationHubId) count += 1;
  if (filters.eitherEndCityId) count += 1;
  if (filters.radiusCityId && filters.radiusKm) count += 1;
  if (filters.cargoCategoryId) count += 1;
  if (filters.truckTypeId) count += 1;
  if (filters.bodyTypeId) count += 1;
  if (filters.trailerTypeId) count += 1;
  if (filters.pricingMode) count += 1;
  if (filters.currency) count += 1;
  if (filters.pickupDate) count += 1;
  if (filters.hasPhotos) count += 1;
  if (filters.sortBy && filters.sortBy !== 'newest') count += 1;
  if (filters.publicLoadNumber) count += 1;
  if (typeof filters.minLat === 'number') count += 1;
  return count;
}

export function MarketplaceLoadsPage() {
  const { i18n, t } = useTranslation(['marketplace', 'common']);
  const lang: UiLang = i18n.language === 'en' ? 'en' : 'ar';
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerSession();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = searchParams.toString();
  const committedFilters = useMemo(
    () => parseMarketplaceSearchFilters(searchQuery),
    [searchQuery],
  );
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const [catalogs, setCatalogs] = useState<PartnerCatalogBundle | null>(null);
  const [draftState, setDraftState] = useState<MarketplaceFilterDraft>(() =>
    marketplaceFilterDraftFromFilters(committedFilters),
  );
  const [draftSearchQuery, setDraftSearchQuery] = useState(searchQuery);
  const filterDraft =
    draftSearchQuery === searchQuery
      ? draftState
      : marketplaceFilterDraftFromFilters(committedFilters);

  const [quickQuery, setQuickQuery] = useState(committedFilters.publicLoadNumber ?? '');
  const [items, setItems] = useState<MarketplaceLoadSummaryDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<'none' | 'forbidden' | 'failed'>('none');
  const [biddingLoad, setBiddingLoad] = useState<MarketplaceLoadSummaryDto | null>(null);

  // Map-First defaults!
  const [resultsView, setResultsView] = useState<'map' | 'list'>('map');
  const [panelOpen, setPanelOpen] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [hoveredLoadId, setHoveredLoadId] = useState<string | null>(null);
  const [selectedLoadId, setSelectedLoadId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const activeLoadId = hoveredLoadId ?? selectedLoadId;

  const actor = useMemo(
    () => ({ actorUserId, partnerAccountId, accountType, actorRole }),
    [actorRole, accountType, actorUserId, partnerAccountId],
  );

  const [refreshTick, setRefreshTick] = useState(0);
  const searchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchPartnerCatalogBundle(actor, controller.signal)
      .then(setCatalogs)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') setCatalogs(null);
      });
    return () => controller.abort();
  }, [actor]);

  useEffect(() => {
    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    searchMarketplaceLoads(committedFilters, actor, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setItems(result.items);
        setMeta(result.meta);
        setErrorState('none');
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
        if (err instanceof PartnerApiError) {
          if (err.kind === 'forbidden') {
            setErrorState('forbidden');
          } else {
            setErrorState('failed');
            pushToast('error', err.message || t(`common:errors.${err.kind}`));
          }
        } else {
          setErrorState('failed');
          pushToast('error', t('common:errors.apiUnavailable'));
        }
        setItems([]);
        setMeta(null);
      })
      .finally(() => {
        if (searchAbortRef.current === controller) setLoading(false);
      });

    return () => controller.abort();
  }, [actor, committedFilters, pushToast, refreshTick, t]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setErrorState('none');
    setRefreshTick((n) => n + 1);
  }, []);

  const applyUrlFilters = useCallback(
    (nextFilters: MarketplaceSearchFilters) => {
      setLoading(true);
      setErrorState('none');
      const serialized = serializeMarketplaceSearchFilters(nextFilters);
      setSearchParams(new URLSearchParams(serialized), { replace: true });
    },
    [setSearchParams],
  );

  const handleResetFilters = () => {
    setQuickQuery('');
    setDraftSearchQuery('');
    setDraftState(EMPTY_FILTER_DRAFT);
    setSelectedLoadId(null);
    applyUrlFilters({});
    setFiltersOpen(false);
  };

  // Smart quick search: matches verified city/hub name first, otherwise searches by load number.
  const handleQuickSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = quickQuery.trim();
    if (!trimmed) {
      applyUrlFilters({
        ...committedFilters,
        publicLoadNumber: undefined,
        eitherEndCityId: undefined,
        page: 1,
      });
      return;
    }

    const q = trimmed.toLowerCase();
    const cityMatch = catalogs?.cities.find(
      (c) =>
        !c.isOtherOption &&
        (c.nameAr.toLowerCase().includes(q) || c.nameEn.toLowerCase().includes(q)),
    );
    const hubMatch = catalogs?.logisticsHubs.find(
      (h) => h.nameAr.toLowerCase().includes(q) || h.nameEn.toLowerCase().includes(q),
    );

    if (/^hml-/i.test(trimmed)) {
      applyUrlFilters({
        ...committedFilters,
        publicLoadNumber: trimmed,
        eitherEndCityId: undefined,
        originHubId: undefined,
        page: 1,
      });
    } else if (hubMatch) {
      applyUrlFilters({
        ...committedFilters,
        originHubId: hubMatch.hubId,
        publicLoadNumber: undefined,
        eitherEndCityId: undefined,
        page: 1,
      });
    } else if (cityMatch) {
      applyUrlFilters({
        ...committedFilters,
        eitherEndCityId: cityMatch.cityId,
        publicLoadNumber: undefined,
        originHubId: undefined,
        page: 1,
      });
    } else {
      applyUrlFilters({
        ...committedFilters,
        publicLoadNumber: trimmed,
        page: 1,
      });
    }
  };

  // Return-Load Corridor Hint: flips destination -> origin city/hub to reduce deadhead!
  const handleReturnLoadHint = () => {
    if (committedFilters.destinationCityId || committedFilters.destinationHubId) {
      applyUrlFilters({
        ...committedFilters,
        originCityId: committedFilters.destinationCityId,
        originHubId: committedFilters.destinationHubId,
        originRegionId: undefined,
        destinationCityId: undefined,
        destinationHubId: undefined,
        destinationRegionId: undefined,
        minLat: undefined,
        maxLat: undefined,
        minLng: undefined,
        maxLng: undefined,
        page: 1,
      });
      pushToast('success', t('search.mapFirst.returnLoadApplied'));
      return;
    }

    // If no destination chosen yet, flip from the currently selected load's dropoff city.
    const selected = items.find((i) => i.publishingCycleId === selectedLoadId) ?? items[0];
    if (selected?.destinationCityId) {
      applyUrlFilters({
        ...committedFilters,
        originCityId: selected.destinationCityId,
        originHubId: undefined,
        destinationCityId: undefined,
        destinationHubId: undefined,
        minLat: undefined,
        maxLat: undefined,
        minLng: undefined,
        maxLng: undefined,
        page: 1,
      });
      pushToast('success', t('search.mapFirst.returnLoadApplied'));
    } else {
      setFiltersOpen(true);
    }
  };

  const handleSearchThisArea = (bounds: MapViewportBounds) => {
    applyUrlFilters({
      ...committedFilters,
      minLat: bounds.minLat,
      maxLat: bounds.maxLat,
      minLng: bounds.minLng,
      maxLng: bounds.maxLng,
      page: 1,
    });
  };

  const handleClearBbox = () => {
    applyUrlFilters({
      ...committedFilters,
      minLat: undefined,
      maxLat: undefined,
      minLng: undefined,
      maxLng: undefined,
      page: 1,
    });
  };

  const toggleCompare = (load: MarketplaceLoadSummaryDto) => {
    setCompareIds((prev) => {
      if (prev.includes(load.publishingCycleId)) {
        return prev.filter((id) => id !== load.publishingCycleId);
      }
      if (prev.length >= 3) return prev;
      return [...prev, load.publishingCycleId];
    });
  };

  const inspectLoad = (selectedLoad: MarketplaceLoadSummaryDto) => {
    const query = serializeMarketplaceSearchFilters(committedFilters);
    navigate(
      `/marketplace/loads/${encodeURIComponent(selectedLoad.publishingCycleId)}${query ? `?${query}` : ''}`,
    );
  };

  const openBiddingCount = useMemo(
    () => items.filter((item) => item.pricingMode === 'OpenBidding').length,
    [items],
  );
  const fixedPriceCount = useMemo(
    () => items.filter((item) => item.pricingMode === 'FixedPriceInstantBook').length,
    [items],
  );
  const unmappedOnPageCount = useMemo(
    () => items.filter((item) => item.originIsPrivateLocation || !item.originPublicAnchor).length,
    [items],
  );
  const activeFilterCount = useMemo(
    () => countActiveFilters(committedFilters),
    [committedFilters],
  );
  const currentPage = meta?.page ?? committedFilters.page ?? 1;
  const totalCount = meta?.totalCount ?? items.length;
  const selectedLoad = useMemo(
    () => items.find((i) => i.publishingCycleId === selectedLoadId) ?? null,
    [items, selectedLoadId],
  );
  const comparedLoads = useMemo(
    () => items.filter((i) => compareIds.includes(i.publishingCycleId)),
    [compareIds, items],
  );
  const hasActiveBbox = typeof committedFilters.minLat === 'number';

  const activeFilterBadges = useMemo(() => {
    const badges: Array<{ key: string; label: string; onClear: () => void }> = [];
    const cityLabel = (id?: string) => {
      if (!id || !catalogs) return undefined;
      const c = catalogs.cities.find((item) => item.cityId === id);
      return c ? (lang === 'en' ? c.nameEn : c.nameAr) : undefined;
    };
    const hubLabel = (id?: string) => {
      if (!id || !catalogs) return undefined;
      const h = catalogs.logisticsHubs.find((item) => item.hubId === id);
      return h ? (lang === 'en' ? h.nameEn : h.nameAr) : undefined;
    };
    if (committedFilters.originHubId || committedFilters.originCityId) {
      const name = hubLabel(committedFilters.originHubId) ?? cityLabel(committedFilters.originCityId) ?? '—';
      badges.push({
        key: 'origin',
        label: `${t('marketplace:search.card.originLabel')}: ${name}`,
        onClear: () =>
          applyUrlFilters({
            ...committedFilters,
            originHubId: undefined,
            originCityId: undefined,
            originRegionId: undefined,
            page: 1,
          }),
      });
    }
    if (committedFilters.destinationHubId || committedFilters.destinationCityId) {
      const name =
        hubLabel(committedFilters.destinationHubId) ?? cityLabel(committedFilters.destinationCityId) ?? '—';
      badges.push({
        key: 'destination',
        label: `${t('marketplace:search.card.destinationLabel')}: ${name}`,
        onClear: () =>
          applyUrlFilters({
            ...committedFilters,
            destinationHubId: undefined,
            destinationCityId: undefined,
            destinationRegionId: undefined,
            page: 1,
          }),
      });
    }
    if (committedFilters.eitherEndCityId) {
      badges.push({
        key: 'eitherEnd',
        label: `${t('marketplace:search.filters.eitherEndCity')}: ${cityLabel(committedFilters.eitherEndCityId) ?? '—'}`,
        onClear: () => applyUrlFilters({ ...committedFilters, eitherEndCityId: undefined, page: 1 }),
      });
    }
    if (committedFilters.publicLoadNumber) {
      badges.push({
        key: 'loadNum',
        label: `#${committedFilters.publicLoadNumber}`,
        onClear: () => {
          setQuickQuery('');
          applyUrlFilters({ ...committedFilters, publicLoadNumber: undefined, page: 1 });
        },
      });
    }
    if (committedFilters.hasPhotos) {
      badges.push({
        key: 'hasPhotos',
        label: t('marketplace:search.mapFirst.hasPhotosFilter'),
        onClear: () => applyUrlFilters({ ...committedFilters, hasPhotos: undefined, page: 1 }),
      });
    }
    if (committedFilters.pricingMode) {
      badges.push({
        key: 'pricing',
        label: t(`marketplace:search.pricingModes.${committedFilters.pricingMode}`),
        onClear: () => applyUrlFilters({ ...committedFilters, pricingMode: undefined, page: 1 }),
      });
    }
    return badges;
  }, [applyUrlFilters, catalogs, committedFilters, lang, t]);

  return (
    <PartnerShell breadcrumb={[t('common:nav.items.marketplaceLoads')]}>
      <div className="space-y-3">
        {/* Compact Header Row with thin live stats strip */}
        <header className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[19px] font-extrabold tracking-tight text-ink sm:text-[21px]">
              {t('marketplace:search.pageTitle')}
            </h1>
            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold">
              <span className="inline-flex items-center gap-1 rounded-full border border-primary-border bg-primary-soft px-2.5 py-0.5 text-primary-text tabular-nums">
                {totalCount} {t('marketplace:search.mapFirst.totalChip')}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-copper-border bg-copper-soft px-2.5 py-0.5 text-copper tabular-nums">
                {openBiddingCount} {t('marketplace:search.mapFirst.biddingChip')}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-success-strong tabular-nums">
                {fixedPriceCount} {t('marketplace:search.mapFirst.fixedChip')}
              </span>
              {unmappedOnPageCount > 0 && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-notice-soft px-2.5 py-0.5 text-warning-strong tabular-nums"
                  title={t('marketplace:search.mapFirst.unmappedOnPageHint')}
                >
                  <AppIcon name="pinLocked" size="xs" />
                  {t('marketplace:search.mapFirst.unmappedOnPageBadge', { count: unmappedOnPageCount })}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Compact Map / Grid Switch */}
            <div
              role="group"
              aria-label={t('marketplace:search.viewMode')}
              className="inline-flex rounded-[10px] border border-line bg-surface p-0.5"
            >
              <button
                type="button"
                aria-pressed={resultsView === 'map'}
                onClick={() => setResultsView('map')}
                className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-bold ${
                  resultsView === 'map'
                    ? 'bg-primary text-on-accent shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <AppIcon name="mapPin" size="xs" />
                {t('marketplace:search.mapView')}
              </button>
              <button
                type="button"
                aria-pressed={resultsView === 'list'}
                onClick={() => setResultsView('list')}
                className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[8px] px-3 text-[12px] font-bold ${
                  resultsView === 'list'
                    ? 'bg-primary text-on-accent shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <AppIcon name="fileText" size="xs" />
                {t('marketplace:search.listView')}
              </button>
            </div>

            <button
              type="button"
              onClick={triggerReload}
              disabled={loading}
              aria-label={t('marketplace:search.refresh')}
              className="partner-btn-press inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[10px] border border-line bg-surface text-ink hover:border-primary hover:text-primary-text disabled:opacity-60"
            >
              <AppIcon name="refresh" size="sm" className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        {/* Error / Forbidden Gate */}
        {errorState === 'forbidden' ? (
          <EmptyState
            icon="shieldWarning"
            title={t('marketplace:search.error.forbiddenTitle')}
            description={t('marketplace:search.error.forbiddenDescription')}
          />
        ) : resultsView === 'map' ? (
          /* TRUE Map-First Hero Workspace */
          <div className="relative h-[calc(100vh-165px)] min-h-[540px] w-full overflow-hidden rounded-[18px] border border-line-subtle bg-surface shadow-sm">
            {/* Full-Bleed Map Canvas */}
            <div className="absolute inset-0">
              <Suspense
                fallback={
                  <div className="h-full w-full animate-pulse bg-surface-subtle" />
                }
              >
                <MarketplaceMapView
                  items={items}
                  catalogs={catalogs}
                  lang={lang}
                  activeLoadId={activeLoadId}
                  heroMode
                  onSelectLoadId={(cycleId) => {
                    setSelectedLoadId(cycleId);
                    setPanelOpen(true);
                  }}
                  onSearchThisArea={handleSearchThisArea}
                  hasActiveBbox={hasActiveBbox}
                  onClearBbox={handleClearBbox}
                />
              </Suspense>
            </div>

            {/* Floating Top Search Bar + Single Compact Filter Button + Return-Load Hint */}
            <div
              className={`pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col gap-2 ${
                panelOpen ? 'lg:start-[416px]' : ''
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
              <form
                onSubmit={handleQuickSearchSubmit}
                className="pointer-events-auto flex min-w-[240px] max-w-xl flex-1 items-center gap-1.5 rounded-[14px] border border-line bg-surface/95 p-1.5 shadow-lg backdrop-blur-sm"
              >
                <AppIcon name="search" size="sm" className="ms-2 shrink-0 text-ink-muted" />
                <input
                  type="search"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder={t('marketplace:search.mapFirst.quickSearchPlaceholder')}
                  className="h-9 flex-1 bg-transparent px-1.5 text-[13px] font-medium text-ink outline-none placeholder:text-ink-muted"
                />
                <button
                  type="button"
                  onClick={() => setFiltersOpen(true)}
                  className="partner-btn-press inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface-subtle px-3 text-[12px] font-bold text-ink hover:border-primary hover:text-primary-text"
                >
                  <AppIcon name="sliders" size="xs" />
                  <span>{t('marketplace:search.mapFirst.filtersBtn')}</span>
                  {activeFilterCount > 0 && (
                    <span
                      dir="ltr"
                      className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10.5px] font-extrabold text-on-accent tabular-nums"
                    >
                      {activeFilterCount}
                    </span>
                  )}
                </button>
                <button
                  type="submit"
                  className="partner-btn-press hidden h-9 shrink-0 cursor-pointer items-center rounded-[10px] bg-primary px-3.5 text-[12px] font-bold text-on-accent hover:bg-primary-hover sm:inline-flex"
                >
                  {t('marketplace:search.filters.apply')}
                </button>
              </form>

              <button
                type="button"
                onClick={handleReturnLoadHint}
                className="partner-btn-press pointer-events-auto inline-flex h-[48px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[14px] border border-copper-border bg-surface/95 px-3 text-[12px] font-bold text-copper shadow-lg backdrop-blur-sm hover:bg-copper-soft"
                title={t('marketplace:search.mapFirst.returnLoadTooltip')}
              >
                <AppIcon name="refresh" size="xs" />
                <span className="hidden md:inline">
                  {t('marketplace:search.mapFirst.returnLoadBtn')}
                </span>
              </button>

              {!panelOpen && (
                <button
                  type="button"
                  onClick={() => setPanelOpen(true)}
                  className="partner-btn-press pointer-events-auto inline-flex h-[48px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[14px] border border-primary-border bg-surface/95 px-3.5 text-[12px] font-bold text-primary-text shadow-lg backdrop-blur-sm"
                >
                  <AppIcon name="packageBox" size="xs" />
                  <span className="tabular-nums">
                    {t('marketplace:search.mapFirst.showResults', { count: items.length })}
                  </span>
                </button>
              )}
              </div>

              {activeFilterBadges.length > 0 && (
                <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
                  {activeFilterBadges.map((badge) => (
                    <button
                      key={badge.key}
                      type="button"
                      onClick={badge.onClear}
                      className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-primary-border bg-surface/95 px-2.5 text-[11.5px] font-bold text-primary-text shadow-sm backdrop-blur-xs hover:bg-primary-soft"
                    >
                      <span>{badge.label}</span>
                      <AppIcon name="close" size="xs" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex h-7 cursor-pointer items-center rounded-full border border-danger-border bg-surface/95 px-2.5 text-[11px] font-bold text-danger-strong shadow-sm hover:bg-danger-subtle"
                  >
                    {t('marketplace:search.clearAll')}
                  </button>
                </div>
              )}
            </div>

            {/* Desktop Collapsible RTL Start-Side Compact Cards Column */}
            {panelOpen && (
              <aside className="absolute bottom-3 start-3 top-3 z-20 hidden w-[392px] flex-col overflow-hidden rounded-[16px] border border-line bg-surface/96 shadow-xl backdrop-blur-md lg:flex">
                <div className="flex items-center justify-between gap-2 border-b border-line-subtle px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-extrabold text-ink">
                      {t('marketplace:search.resultsHeading', { count: items.length })}
                    </span>
                    {loading && (
                      <AppIcon name="refresh" size="xs" className="animate-spin text-primary" />
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="cursor-pointer rounded-[8px] px-2 py-1 text-[11px] font-bold text-danger-strong hover:bg-danger-subtle"
                      >
                        {t('marketplace:search.clearAll')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPanelOpen(false)}
                      aria-label={t('marketplace:search.mapFirst.hideResults')}
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[8px] text-ink-muted hover:bg-surface-subtle hover:text-ink"
                    >
                      <AppIcon name="close" size="xs" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                  {loading && items.length === 0 ? (
                    [1, 2, 3].map((k) => (
                      <div key={k} className="h-44 animate-pulse rounded-[14px] bg-surface-subtle" />
                    ))
                  ) : errorState === 'failed' ? (
                    <EmptyState
                      icon="alertTriangle"
                      title={t('marketplace:search.error.title')}
                      description={t('marketplace:search.error.description')}
                      actionLabel={t('common:actions.retry')}
                      onAction={triggerReload}
                    />
                  ) : items.length === 0 ? (
                    <EmptyState
                      icon="search"
                      title={t('marketplace:search.empty.title')}
                      description={t('marketplace:search.empty.description')}
                      actionLabel={t('marketplace:search.empty.resetAction')}
                      onAction={handleResetFilters}
                    />
                  ) : (
                    items.map((load) => (
                      <MarketplaceCompactLoadCard
                        key={load.publishingCycleId}
                        load={load}
                        lang={lang}
                        active={activeLoadId === load.publishingCycleId}
                        comparing={compareIds.includes(load.publishingCycleId)}
                        compareDisabled={compareIds.length >= 3}
                        onHover={setHoveredLoadId}
                        onSelect={(selected) => setSelectedLoadId(selected.publishingCycleId)}
                        onToggleCompare={toggleCompare}
                        onInspect={inspectLoad}
                        onBid={setBiddingLoad}
                      />
                    ))
                  )}
                </div>

                {/* Panel Pagination Footer */}
                {items.length > 0 && (
                  <div className="flex items-center justify-between gap-2 border-t border-line-subtle px-3.5 py-2 text-[11.5px]">
                    <span className="font-semibold text-ink-muted tabular-nums">
                      {t('marketplace:search.pagination.showing', {
                        page: currentPage,
                        count: items.length,
                        total: totalCount,
                      })}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={loading || currentPage <= 1}
                        onClick={() =>
                          applyUrlFilters({
                            ...committedFilters,
                            page: Math.max(1, currentPage - 1),
                          })
                        }
                        className="cursor-pointer rounded-[8px] border border-line px-2.5 py-1 font-bold text-ink disabled:opacity-40"
                      >
                        {t('marketplace:search.pagination.previous')}
                      </button>
                      <button
                        type="button"
                        disabled={loading || !meta?.hasNextPage}
                        onClick={() =>
                          applyUrlFilters({ ...committedFilters, page: currentPage + 1 })
                        }
                        className="cursor-pointer rounded-[8px] border border-line px-2.5 py-1 font-bold text-ink disabled:opacity-40"
                      >
                        {t('marketplace:search.pagination.next')}
                      </button>
                    </div>
                  </div>
                )}
              </aside>
            )}

            {/* Mobile Bottom Peek Card */}
            {selectedLoad && (
              <div className="absolute inset-x-3 bottom-3 z-20 lg:hidden">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSelectedLoadId(null)}
                    aria-label={t('common:actions.close')}
                    className="absolute -top-3 end-2 z-10 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-ink shadow-md"
                  >
                    <AppIcon name="close" size="xs" />
                  </button>
                  <MarketplaceCompactLoadCard
                    load={selectedLoad}
                    lang={lang}
                    active
                    onInspect={inspectLoad}
                    onBid={setBiddingLoad}
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          /* List / Grid View Mode */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-line-subtle bg-surface p-3">
              <form onSubmit={handleQuickSearchSubmit} className="flex flex-1 flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder={t('marketplace:search.mapFirst.quickSearchPlaceholder')}
                  className="partner-input max-w-md flex-1 px-3 text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => setFiltersOpen(true)}
                  className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-line bg-surface-subtle px-3.5 text-[12.5px] font-bold text-ink"
                >
                  <AppIcon name="sliders" size="xs" />
                  <span>{t('marketplace:search.mapFirst.filtersBtn')}</span>
                  {activeFilterCount > 0 && (
                    <span dir="ltr" className="rounded-full bg-primary px-1.5 text-[10.5px] font-extrabold text-on-accent tabular-nums">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              </form>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="cursor-pointer text-[12px] font-bold text-danger-strong hover:underline"
                >
                  {t('marketplace:search.clearAll')}
                </button>
              )}
            </div>

            {loading && items.length === 0 ? (
              <div className="grid gap-3 md:grid-cols-2">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="h-44 animate-pulse rounded-[16px] border border-line-subtle bg-surface" />
                ))}
              </div>
            ) : errorState === 'failed' ? (
              <EmptyState
                icon="alertTriangle"
                title={t('marketplace:search.error.title')}
                description={t('marketplace:search.error.description')}
                actionLabel={t('common:actions.retry')}
                onAction={triggerReload}
              />
            ) : items.length === 0 ? (
              <EmptyState
                icon="search"
                title={t('marketplace:search.empty.title')}
                description={t('marketplace:search.empty.description')}
                actionLabel={t('marketplace:search.empty.resetAction')}
                onAction={handleResetFilters}
              />
            ) : (
              <>
                <div className="space-y-3">
                  {items.map((load) => (
                    <MarketplaceLoadCard
                      key={load.publishingCycleId}
                      load={load}
                      lang={lang}
                      onInspect={inspectLoad}
                      onBid={setBiddingLoad}
                    />
                  ))}
                </div>
                <footer className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line-subtle bg-surface px-4 py-3">
                  <p className="text-[13px] font-semibold text-ink-muted">
                    {t('marketplace:search.pagination.showing', {
                      page: currentPage,
                      count: items.length,
                      total: totalCount,
                    })}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={loading || currentPage <= 1}
                      onClick={() =>
                        applyUrlFilters({ ...committedFilters, page: Math.max(1, currentPage - 1) })
                      }
                      className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink disabled:opacity-50"
                    >
                      {t('marketplace:search.pagination.previous')}
                    </button>
                    <button
                      type="button"
                      disabled={loading || !meta?.hasNextPage}
                      onClick={() =>
                        applyUrlFilters({ ...committedFilters, page: currentPage + 1 })
                      }
                      className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink disabled:opacity-50"
                    >
                      {t('marketplace:search.pagination.next')}
                    </button>
                  </div>
                </footer>
              </>
            )}
          </div>
        )}

        {/* Quick Compare Floating Bar (2–3 Loads) */}
        {comparedLoads.length > 0 && (
          <div className="fixed bottom-4 start-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-primary bg-obsidian px-4 py-2 text-obsidian-on shadow-2xl">
            <span className="text-[12.5px] font-bold tabular-nums">
              {t('marketplace:search.mapFirst.compareSelected', { count: comparedLoads.length })}
            </span>
            <button
              type="button"
              disabled={comparedLoads.length < 2}
              onClick={() => setCompareModalOpen(true)}
              className="cursor-pointer rounded-full bg-primary px-3.5 py-1 text-[12px] font-bold text-on-accent disabled:opacity-45"
            >
              {t('marketplace:search.mapFirst.compareOpen')}
            </button>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="cursor-pointer text-[11.5px] text-obsidian-on/75 hover:text-obsidian-on"
            >
              {t('marketplace:search.clearAll')}
            </button>
          </div>
        )}
      </div>

      {/* Filters Modal hosting full MarketplaceFilterBar */}
      <CenteredModal
        open={filtersOpen}
        title={t('marketplace:search.filters.heading')}
        closeAriaLabel={t('common:actions.close')}
        size="xl"
        onClose={() => setFiltersOpen(false)}
      >
        <MarketplaceFilterBar
          lang={lang}
          catalogs={catalogs}
          draft={filterDraft}
          loading={loading}
          onChangeDraft={(next) => {
            setDraftSearchQuery(searchQuery);
            setDraftState(next);
          }}
          onApply={(nextFilters) => {
            setFiltersOpen(false);
            applyUrlFilters(nextFilters);
          }}
          onReset={handleResetFilters}
        />
      </CenteredModal>

      {/* Quick Compare Modal */}
      <CenteredModal
        open={compareModalOpen}
        title={t('marketplace:search.mapFirst.compareTitle')}
        closeAriaLabel={t('common:actions.close')}
        size="xl"
        onClose={() => setCompareModalOpen(false)}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {comparedLoads.map((load) => {
            const hasAmount =
              typeof load.freightPriceAmount === 'number' && Number.isFinite(load.freightPriceAmount);
            const hasDist =
              typeof load.estimatedDistanceKm === 'number' && load.estimatedDistanceKm > 0;
            const rateKm =
              hasAmount && hasDist
                ? Math.round((load.freightPriceAmount! / load.estimatedDistanceKm!) * 10) / 10
                : null;
            return (
              <div
                key={load.publishingCycleId}
                className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4"
              >
                <div className="flex items-center justify-between">
                  <span dir="ltr" className="font-mono text-[12px] font-bold text-ink">
                    {load.publicLoadNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleCompare(load)}
                    className="cursor-pointer text-ink-muted hover:text-danger"
                    aria-label={t('common:actions.close')}
                  >
                    <AppIcon name="close" size="xs" />
                  </button>
                </div>
                <p className="text-[13.5px] font-extrabold text-ink">
                  {lang === 'en' ? load.originDisplayEn : load.originDisplayAr}{' '}
                  {lang === 'en' ? '→' : '←'}{' '}
                  {lang === 'en' ? load.destinationDisplayEn : load.destinationDisplayAr}
                </p>
                <dl className="space-y-1.5 text-[12px]">
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">
                      {t(
                        load.pricingMode === 'OpenBidding'
                          ? 'marketplace:search.card.indicativeBudget'
                          : 'marketplace:search.card.fixedPrice',
                      )}
                    </dt>
                    <dd dir="ltr" className="font-bold text-primary-text tabular-nums">
                      {hasAmount
                        ? formatMoneyAmount(load.freightPriceAmount, load.loadCurrency, lang)
                        : t('marketplace:search.card.openBiddingPrice')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">{t('marketplace:search.mapFirst.ratePerKm')}</dt>
                    <dd dir="ltr" className="font-bold text-ink tabular-nums">
                      {rateKm !== null ? `${formatNumeric(rateKm, lang, 1)} ${load.loadCurrency}` : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">{t('marketplace:details.estimatedDistance')}</dt>
                    <dd dir="ltr" className="font-bold text-ink tabular-nums">
                      {hasDist ? `${formatNumeric(load.estimatedDistanceKm, lang, 0)} ${t('marketplace:search.card.distanceUnit')}` : '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">{t('marketplace:details.itemWeight')}</dt>
                    <dd dir="ltr" className="font-bold text-ink tabular-nums">
                      {formatNumeric(load.estimatedTotalWeightKg / 1000, lang, 1)} {t('marketplace:search.mapFirst.tonUnit')}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">{t('marketplace:details.photosLabel')}</dt>
                    <dd className="font-bold text-ink tabular-nums">{load.cargoPhotoCount ?? 0}</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={() => {
                    setCompareModalOpen(false);
                    inspectLoad(load);
                  }}
                  className="partner-btn-press w-full cursor-pointer rounded-[10px] bg-primary py-2 text-[12.5px] font-bold text-on-accent"
                >
                  {t('marketplace:search.card.inspectDetails')}
                </button>
              </div>
            );
          })}
        </div>
      </CenteredModal>

      <SubmitBidModal
        key={biddingLoad?.publishingCycleId ?? 'closed'}
        load={biddingLoad}
        lang={lang}
        catalogs={catalogs}
        actor={actor}
        onClose={() => setBiddingLoad(null)}
        onSubmitted={() => {
          setBiddingLoad(null);
          pushToast('success', t('marketplace:bidding.submitSuccess'));
          triggerReload();
        }}
      />

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </PartnerShell>
  );
}
