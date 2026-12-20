import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
            <div className="space-y-3">
              {items.map((load) => (
                <MarketplaceLoadCard
                  key={load.publishingCycleId}
                  load={load}
                  lang={lang}
                  onInspect={(selectedLoad) => {
                    const query = serializeMarketplaceSearchFilters(committedFilters);
                    navigate(
                      `/marketplace/loads/${encodeURIComponent(selectedLoad.publishingCycleId)}${query ? `?${query}` : ''}`,
                    );
                  }}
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
