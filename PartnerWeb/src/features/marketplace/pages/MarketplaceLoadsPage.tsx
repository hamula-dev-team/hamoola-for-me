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
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import {
  parseMarketplaceSearchFilters,
  searchMarketplaceLoads,
  serializeMarketplaceSearchFilters,
} from '../api/marketplaceApi.ts';
import { fetchPartnerCatalogBundle } from '../api/publicCatalogsApi.ts';
import { MarketplaceFilterBar } from '../components/MarketplaceFilterBar.tsx';
import { MarketplaceLoadCard } from '../components/MarketplaceLoadCard.tsx';
import { SubmitBidModal } from '../components/SubmitBidModal.tsx';

const MarketplaceMapView = lazy(() => import('../components/MarketplaceMapView.tsx').then((module) => ({ default: module.MarketplaceMapView })));
import type { PartnerCatalogBundle } from '../types/catalogs.types.ts';
import type {
  MarketplaceLoadSummaryDto,
  MarketplaceSearchFilters,
} from '../types/marketplace.types.ts';
import {
  EMPTY_FILTER_DRAFT,
  marketplaceFilterDraftFromFilters,
  type MarketplaceFilterDraft,
  type UiLang,
} from '../utils/marketplaceFormatting.ts';

export function MarketplaceLoadsPage() {
  const { i18n, t } = useTranslation(['marketplace', 'common']);
  const lang: UiLang = i18n.language === 'en' ? 'en' : 'ar';
  const { actorUserId, partnerAccountId, accountType, actorRole } =
    usePartnerSession();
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
  const [draftState, setDraftState] =
    useState<MarketplaceFilterDraft>(() =>
      marketplaceFilterDraftFromFilters(committedFilters),
    );
  const [draftSearchQuery, setDraftSearchQuery] = useState(searchQuery);
  const filterDraft =
    draftSearchQuery === searchQuery
      ? draftState
      : marketplaceFilterDraftFromFilters(committedFilters);

  const [items, setItems] = useState<MarketplaceLoadSummaryDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<'none' | 'forbidden' | 'failed'>(
    'none',
  );
  const [biddingLoad, setBiddingLoad] =
    useState<MarketplaceLoadSummaryDto | null>(null);
  const [resultsView, setResultsView] = useState<'list' | 'map'>('list');

  const actor = useMemo(
    () => ({
      actorUserId,
      partnerAccountId,
      accountType,
      actorRole,
    }),
    [actorRole, accountType, actorUserId, partnerAccountId],
  );

  const [refreshTick, setRefreshTick] = useState(0);
  const searchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchPartnerCatalogBundle(actor, controller.signal)
      .then((bundle) => {
        setCatalogs(bundle);
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return;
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
            pushToast(
              'error',
              err.message || t(`common:errors.${err.kind}`),
            );
          }
        } else {
          setErrorState('failed');
          pushToast('error', t('common:errors.apiUnavailable'));
        }
        setItems([]);
        setMeta(null);
      })
      .finally(() => {
        if (searchAbortRef.current === controller) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [actor, committedFilters, pushToast, refreshTick, t]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setErrorState('none');
    setRefreshTick((n) => n + 1);
  }, []);

  const openBiddingCount = useMemo(
    () => items.filter((item) => item.pricingMode === 'OpenBidding').length,
    [items],
  );

  const fixedPriceCount = useMemo(
    () =>
      items.filter((item) => item.pricingMode === 'FixedPriceInstantBook')
        .length,
    [items],
  );

  const currentPage = meta?.page ?? committedFilters.page ?? 1;
  const totalCount = meta?.totalCount ?? items.length;

  const activeFilterChips = useMemo(() => {
    if (!catalogs) return [] as Array<{ key: keyof MarketplaceSearchFilters; label: string }>;
    const cityName = (id: string | undefined) => catalogs.cities.find((item) => item.cityId === id)?.[lang === 'en' ? 'nameEn' : 'nameAr'];
    const hubName = (id: string | undefined) => catalogs.logisticsHubs.find((item) => item.hubId === id)?.[lang === 'en' ? 'nameEn' : 'nameAr'];
    const regionName = (id: string | undefined) => catalogs.regions.find((item) => item.regionId === id)?.[lang === 'en' ? 'nameEn' : 'nameAr'];
    const chips: Array<{ key: keyof MarketplaceSearchFilters; label: string }> = [];
    if (committedFilters.originHubId) chips.push({ key: 'originHubId', label: `${t('marketplace:search.filters.pickupLocation')}: ${hubName(committedFilters.originHubId) ?? '—'}` });
    else if (committedFilters.originCityId) chips.push({ key: 'originCityId', label: `${t('marketplace:search.filters.pickupLocation')}: ${cityName(committedFilters.originCityId) ?? '—'}` });
    else if (committedFilters.originRegionId) chips.push({ key: 'originRegionId', label: `${t('marketplace:search.filters.pickupLocation')}: ${regionName(committedFilters.originRegionId) ?? '—'}` });
    if (committedFilters.destinationHubId) chips.push({ key: 'destinationHubId', label: `${t('marketplace:search.filters.deliveryLocation')}: ${hubName(committedFilters.destinationHubId) ?? '—'}` });
    else if (committedFilters.destinationCityId) chips.push({ key: 'destinationCityId', label: `${t('marketplace:search.filters.deliveryLocation')}: ${cityName(committedFilters.destinationCityId) ?? '—'}` });
    else if (committedFilters.destinationRegionId) chips.push({ key: 'destinationRegionId', label: `${t('marketplace:search.filters.deliveryLocation')}: ${regionName(committedFilters.destinationRegionId) ?? '—'}` });
    if (committedFilters.truckTypeId) {
      const truck = catalogs.trucks.find((item) => item.truckTypeId === committedFilters.truckTypeId);
      chips.push({ key: 'truckTypeId', label: `${t('marketplace:search.filters.truckType')}: ${truck ? (lang === 'en' ? truck.nameEn : truck.nameAr) : '—'}` });
    }
    if (committedFilters.bodyTypeId) {
      const body = catalogs.bodies.find((item) => item.bodyTypeId === committedFilters.bodyTypeId);
      chips.push({ key: 'bodyTypeId', label: `${t('marketplace:search.filters.bodyType')}: ${body ? (lang === 'en' ? body.nameEn : body.nameAr) : '—'}` });
    }
    if (committedFilters.trailerTypeId) {
      const trailer = catalogs.trailers.find((item) => item.trailerTypeId === committedFilters.trailerTypeId);
      chips.push({ key: 'trailerTypeId', label: `${t('marketplace:search.filters.trailerType')}: ${trailer ? (lang === 'en' ? trailer.nameEn : trailer.nameAr) : '—'}` });
    }
    if (committedFilters.publicLoadNumber) chips.push({ key: 'publicLoadNumber', label: `${t('marketplace:search.filters.publicLoadNumber')}: ${committedFilters.publicLoadNumber}` });
    if (committedFilters.cargoCategoryId) {
      const cat = catalogs.cargoCategories.find((item) => item.cargoCategoryId === committedFilters.cargoCategoryId);
      chips.push({ key: 'cargoCategoryId', label: `${t('marketplace:search.filters.cargoCategory')}: ${cat ? (lang === 'en' ? cat.nameEn : cat.nameAr) : '—'}` });
    }
    if (committedFilters.eitherEndCityId) chips.push({ key: 'eitherEndCityId', label: `${t('marketplace:search.filters.eitherEndCity')}: ${cityName(committedFilters.eitherEndCityId) ?? '—'}` });
    if (committedFilters.pricingMode) chips.push({ key: 'pricingMode', label: `${t('marketplace:search.filters.pricingMode')}: ${t(`marketplace:search.pricingModes.${committedFilters.pricingMode}`)}` });
    if (committedFilters.currency) chips.push({ key: 'currency', label: `${t('marketplace:search.filters.currency')}: ${committedFilters.currency}` });
    if (committedFilters.pickupDate) chips.push({ key: 'pickupDate', label: `${t('marketplace:search.filters.pickupDate')}: ${committedFilters.pickupDate}` });
    if (committedFilters.radiusCityId && committedFilters.radiusKm) chips.push({ key: 'radiusCityId', label: `${t('marketplace:search.filters.radiusKm')}: ${cityName(committedFilters.radiusCityId) ?? '—'} · ${committedFilters.radiusKm} ${t('marketplace:search.filters.km')}` });
    return chips;
  }, [catalogs, committedFilters, lang, t]);

  const handleResetFilters = () => {
    setLoading(true);
    setErrorState('none');
    setDraftSearchQuery('');
    setDraftState(EMPTY_FILTER_DRAFT);
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const handleChangeDraft = (next: MarketplaceFilterDraft) => {
    setDraftSearchQuery(searchQuery);
    setDraftState(next);
  };

  const applyUrlFilters = (nextFilters: MarketplaceSearchFilters) => {
    const serialized = serializeMarketplaceSearchFilters(nextFilters);
    setSearchParams(new URLSearchParams(serialized), { replace: true });
  };

  return (
    <PartnerShell breadcrumb={[t('common:nav.items.marketplaceLoads')]}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-extrabold tracking-tight text-ink sm:text-[22px]">
              {t('marketplace:search.pageTitle')}
            </h1>
            <p className="mt-0.5 text-[13.5px] text-ink-muted">
              {t('marketplace:search.pageSubtitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={triggerReload}
            disabled={loading}
            className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink hover:border-primary hover:text-primary-text disabled:opacity-60"
          >
            <AppIcon
              name="refresh"
              size="sm"
              className={loading ? 'animate-spin' : ''}
            />
            <span>{t('marketplace:search.refresh')}</span>
          </button>
        </header>

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiCard
            label={t('marketplace:search.kpi.totalMatching')}
            value={totalCount}
            icon="packageBox"
            tone="teal"
            loading={loading}
          />
          <KpiCard
            label={t('marketplace:search.kpi.openBidding')}
            value={openBiddingCount}
            icon="coins"
            tone="copper"
            loading={loading}
          />
          <KpiCard
            label={t('marketplace:search.kpi.fixedPrice')}
            value={fixedPriceCount}
            icon="truck"
            tone="emerald"
            loading={loading}
          />
          <KpiCard
            label={t('marketplace:search.kpi.currentPage')}
            value={currentPage}
            icon="fileText"
            tone="default"
            loading={loading}
          />
        </section>

        <MarketplaceFilterBar
          lang={lang}
          catalogs={catalogs}
          draft={filterDraft}
          loading={loading}
          onChangeDraft={handleChangeDraft}
          onApply={(nextFilters) => {
            setLoading(true);
            setErrorState('none');
            applyUrlFilters(nextFilters);
          }}
          onReset={handleResetFilters}
        />

        {activeFilterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" aria-label={t('marketplace:search.appliedFilters')}>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                aria-label={t('marketplace:search.removeFilter', { filter: chip.label })}
                onClick={() => {
                  setLoading(true);
                  applyUrlFilters({ ...committedFilters, [chip.key]: undefined, ...(chip.key === 'radiusCityId' ? { radiusKm: undefined } : {}), page: 1 });
                }}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-primary-border bg-primary-soft px-3 text-[11.5px] font-semibold text-primary-text hover:bg-primary/15"
              >
                <span>{chip.label}</span><AppIcon name="close" size="xs" />
              </button>
            ))}
            <button type="button" onClick={handleResetFilters} className="min-h-[32px] px-2 text-[11.5px] font-bold text-ink-muted underline underline-offset-2 hover:text-primary-text">{t('marketplace:search.clearAll')}</button>
          </div>
        )}

        {loading && items.length === 0 ? (
          <div className="space-y-3">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-40 animate-pulse rounded-[16px] border border-line-subtle bg-surface"
              />
            ))}
          </div>
        ) : errorState === 'forbidden' ? (
          <EmptyState
            icon="shieldWarning"
            title={t('marketplace:search.error.forbiddenTitle')}
            description={t('marketplace:search.error.forbiddenDescription')}
          />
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
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line-subtle bg-surface px-3.5 py-3">
              <p className="text-[13px] font-semibold text-ink-muted">{t('marketplace:search.resultsHeading', { count: items.length })}</p>
              <div role="group" aria-label={t('marketplace:search.viewMode')} className="inline-flex rounded-[10px] border border-line-subtle bg-surface-subtle p-1">
                <button type="button" aria-pressed={resultsView === 'list'} onClick={() => setResultsView('list')} className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-[7px] px-3 text-[12.5px] font-bold ${resultsView === 'list' ? 'bg-surface text-primary-text shadow-sm' : 'text-ink-muted'}`}>
                  <AppIcon name="fileText" size="xs" />{t('marketplace:search.listView')}
                </button>
                <button type="button" aria-pressed={resultsView === 'map'} onClick={() => setResultsView('map')} className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-[7px] px-3 text-[12.5px] font-bold ${resultsView === 'map' ? 'bg-surface text-primary-text shadow-sm' : 'text-ink-muted'}`}>
                  <AppIcon name="mapPin" size="xs" />{t('marketplace:search.mapView')}
                </button>
              </div>
            </div>

            {resultsView === 'list' ? (
              <div className="space-y-3">
                {items.map((load) => (
                  <MarketplaceLoadCard
                    key={load.publishingCycleId}
                    load={load}
                    lang={lang}
                    onInspect={(selectedLoad) => {
                      const query = serializeMarketplaceSearchFilters(committedFilters);
                      navigate(`/marketplace/loads/${encodeURIComponent(selectedLoad.publishingCycleId)}${query ? `?${query}` : ''}`);
                    }}
                    onBid={setBiddingLoad}
                  />
                ))}
              </div>
            ) : (
              <Suspense fallback={<div className="h-[360px] animate-pulse rounded-[16px] border border-line-subtle bg-surface-subtle sm:h-[480px]" />}>
                <MarketplaceMapView
                  items={items}
                  catalogs={catalogs}
                  lang={lang}
                  page={currentPage}
                  onInspect={(selectedLoad) => {
                    const query = serializeMarketplaceSearchFilters(committedFilters);
                    navigate(`/marketplace/loads/${encodeURIComponent(selectedLoad.publishingCycleId)}${query ? `?${query}` : ''}`);
                  }}
                  onBid={setBiddingLoad}
                />
              </Suspense>
            )}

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
                  onClick={() => {
                    setLoading(true);
                    setErrorState('none');
                    applyUrlFilters({
                      ...committedFilters,
                      page: Math.max(1, currentPage - 1),
                    });
                  }}
                  className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink hover:border-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t('marketplace:search.pagination.previous')}
                </button>
                <button
                  type="button"
                  disabled={loading || !meta?.hasNextPage}
                  onClick={() => {
                    setLoading(true);
                    setErrorState('none');
                    applyUrlFilters({
                      ...committedFilters,
                      page: currentPage + 1,
                    });
                  }}
                  className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink hover:border-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t('marketplace:search.pagination.next')}
                </button>
              </div>
            </footer>
          </>
        )}
      </div>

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
