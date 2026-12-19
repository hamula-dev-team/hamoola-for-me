import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { PartnerApiError } from '../../../shared/api/httpClient.ts';
import { usePartnerSession } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PartnerShell } from '../../../shared/components/layout/PartnerShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { listMyMarketplaceBids } from '../api/marketplaceApi.ts';
import { fetchPartnerCatalogBundle } from '../api/publicCatalogsApi.ts';
import { BidCard } from '../components/BidCard.tsx';
import { ReviseBidModal } from '../components/ReviseBidModal.tsx';
import { WithdrawBidModal } from '../components/WithdrawBidModal.tsx';
import type { PartnerCatalogBundle } from '../types/catalogs.types.ts';
import type { BidDto } from '../types/marketplace.types.ts';
import type { UiLang } from '../utils/marketplaceFormatting.ts';

const BID_STATUS_FILTERS = [
  '',
  'Pending',
  'Accepted',
  'Withdrawn',
  'Rejected',
  'DisqualifiedByAdmin',
  'Expired',
] as const;

export function MyBidsPage() {
  const { i18n, t } = useTranslation(['marketplace', 'common']);
  const lang: UiLang = i18n.language === 'en' ? 'en' : 'ar';
  const navigate = useNavigate();
  const { actorUserId, partnerAccountId, accountType, actorRole } =
    usePartnerSession();
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const [catalogs, setCatalogs] = useState<PartnerCatalogBundle | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [bids, setBids] = useState<BidDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<'none' | 'forbidden' | 'failed'>(
    'none',
  );
  const [refreshTick, setRefreshTick] = useState(0);
  const [revisingBid, setRevisingBid] = useState<BidDto | null>(null);
  const [withdrawingBid, setWithdrawingBid] = useState<BidDto | null>(null);

  const actor = useMemo(
    () => ({
      actorUserId,
      partnerAccountId,
      accountType,
      actorRole,
    }),
    [actorRole, accountType, actorUserId, partnerAccountId],
  );

  const abortRef = useRef<AbortController | null>(null);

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
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    listMyMarketplaceBids(statusFilter || undefined, actor, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setBids(data);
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
        setBids([]);
      })
      .finally(() => {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [actor, pushToast, refreshTick, statusFilter, t]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setErrorState('none');
    setRefreshTick((n) => n + 1);
  }, []);

  const kpiStats = useMemo(() => {
    let pending = 0;
    let accepted = 0;
    let other = 0;
    for (const b of bids) {
      if (b.bidStatus === 'Pending') pending += 1;
      else if (b.bidStatus === 'Accepted') accepted += 1;
      else other += 1;
    }
    return {
      total: bids.length,
      pending,
      accepted,
      other,
    };
  }, [bids]);

  return (
    <PartnerShell breadcrumb={[t('common:nav.items.myBids')]}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-extrabold tracking-tight text-ink sm:text-[22px]">
              {t('marketplace:myBids.pageTitle')}
            </h1>
            <p className="mt-0.5 text-[13.5px] text-ink-muted">
              {t('marketplace:myBids.pageSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/marketplace/loads')}
              className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-primary-border bg-primary-soft px-4 text-[13.5px] font-bold text-primary-text hover:bg-primary/15"
            >
              <AppIcon name="search" size="sm" />
              <span>{t('marketplace:myBids.browseMarketplace')}</span>
            </button>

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
              <span>{t('marketplace:myBids.refresh')}</span>
            </button>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiCard
            label={t('marketplace:myBids.kpi.total')}
            value={kpiStats.total}
            icon="coins"
            tone="teal"
            loading={loading}
          />
          <KpiCard
            label={t('marketplace:myBids.kpi.pending')}
            value={kpiStats.pending}
            icon="clock"
            tone="copper"
            loading={loading}
          />
          <KpiCard
            label={t('marketplace:myBids.kpi.accepted')}
            value={kpiStats.accepted}
            icon="check"
            tone="emerald"
            loading={loading}
          />
          <KpiCard
            label={t('marketplace:myBids.kpi.closedOrModerated')}
            value={kpiStats.other}
            icon="shieldWarning"
            tone="default"
            loading={loading}
          />
        </section>

        <div className="flex flex-wrap items-center gap-2">
          {BID_STATUS_FILTERS.map((status) => {
            const active = statusFilter === status;
            const labelKey =
              status === ''
                ? 'marketplace:myBids.filters.all'
                : `marketplace:myBids.filters.${status}`;
            return (
              <button
                key={status || 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setLoading(true);
                  setErrorState('none');
                  setStatusFilter(status);
                }}
                className={`partner-btn-press inline-flex min-h-[38px] cursor-pointer items-center rounded-full border px-3.5 text-[12.5px] font-bold transition-colors ${
                  active
                    ? 'border-primary bg-primary text-on-accent'
                    : 'border-line-subtle bg-surface text-ink-secondary hover:border-primary/50 hover:text-ink'
                }`}
              >
                {t(labelKey)}
              </button>
            );
          })}
        </div>

        {loading && bids.length === 0 ? (
          <div className="space-y-3">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-36 animate-pulse rounded-[16px] border border-line-subtle bg-surface"
              />
            ))}
          </div>
        ) : errorState === 'forbidden' ? (
          <EmptyState
            icon="shieldWarning"
            title={t('marketplace:myBids.error.forbiddenTitle')}
            description={t('marketplace:myBids.error.forbiddenDescription')}
          />
        ) : errorState === 'failed' ? (
          <EmptyState
            icon="alertTriangle"
            title={t('marketplace:myBids.error.title')}
            description={t('marketplace:myBids.error.description')}
            actionLabel={t('common:actions.retry')}
            onAction={triggerReload}
          />
        ) : bids.length === 0 ? (
          <EmptyState
            icon="coins"
            title={t('marketplace:myBids.empty.title')}
            description={t('marketplace:myBids.empty.description')}
            actionLabel={t('marketplace:myBids.empty.action')}
            onAction={() => navigate('/marketplace/loads')}
          />
        ) : (
          <div className="space-y-3">
            {bids.map((bid) => (
              <BidCard
                key={bid.bidId}
                bid={bid}
                lang={lang}
                catalogs={catalogs}
                onRevise={setRevisingBid}
                onWithdraw={setWithdrawingBid}
              />
            ))}
          </div>
        )}
      </div>

      <ReviseBidModal
        key={
          revisingBid
            ? `revise-${revisingBid.bidId}-${revisingBid.bidVersion}`
            : 'revise-closed'
        }
        bid={revisingBid}
        lang={lang}
        catalogs={catalogs}
        actor={actor}
        onClose={() => setRevisingBid(null)}
        onRevised={() => {
          setRevisingBid(null);
          pushToast('success', t('marketplace:bidding.reviseSuccess'));
          triggerReload();
        }}
        onConflictRefresh={triggerReload}
      />

      <WithdrawBidModal
        key={
          withdrawingBid
            ? `withdraw-${withdrawingBid.bidId}-${withdrawingBid.bidVersion}`
            : 'withdraw-closed'
        }
        bid={withdrawingBid}
        lang={lang}
        actor={actor}
        onClose={() => setWithdrawingBid(null)}
        onWithdrawn={() => {
          setWithdrawingBid(null);
          pushToast('success', t('marketplace:bidding.withdrawSuccess'));
          triggerReload();
        }}
        onConflictRefresh={triggerReload}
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
