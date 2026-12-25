import { useDeferredValue, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import {
  FilterChips,
  type FilterChipOption,
} from '../../../shared/components/ui/FilterChips.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { currenciesApi } from '../../currencies-pricing/index.ts';
import {
  OWNER_ROLE_FILTER_KEYS,
  formatOwnerRoleLabel,
  normalizeOwnerRoleGroup,
  type OwnerRoleGroup,
} from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import {
  type FinancialProviderDto,
  type PlatformFinancialAccountDto,
  providersApi,
} from '../../finance-providers/index.ts';
import { settingsApi } from '../../governance-settings/index.ts';
import { topupsPayoutsApi } from '../api/topupsPayoutsApi.ts';
import { PayoutReviewModal } from '../components/PayoutReviewModal.tsx';
import { TopUpReviewModal } from '../components/TopUpReviewModal.tsx';
import { TopUpsPayoutsCardsGrid } from '../components/TopUpsPayoutsCardsGrid.tsx';
import { TopUpsPayoutsTable } from '../components/TopUpsPayoutsTable.tsx';
import {
  type ApproveTopUpChecklistPayload,
  computeQueueSla,
  DEFAULT_PAYOUT_SLA_MINUTES,
  DEFAULT_TOPUP_SLA_MINUTES,
  isPayoutActionable,
  isTopUpActionable,
  type PayoutRequestDto,
  type TopUpsPayoutsTabKey,
  type WalletTopUpRequestDto,
} from '../types/topupsPayouts.types.ts';

type QueueFilterKey =
  | 'all'
  | 'pending'
  | 'processing'
  | 'completed'
  | 'rejectedOrFailed'
  | 'slaBreached';

type QueueViewMode = 'cards' | 'table';

const QUEUE_TABS: readonly TopUpsPayoutsTabKey[] = ['topups', 'payouts'] as const;

/** Screen: Wallet Top-Up Receipt Review & External Payouts Queue (FinanceAdmin & SuperAdmin Only). */
export function TopUpsPayoutsPage() {
  const { t, i18n } = useTranslation(['topupsPayouts', 'userAccounts', 'common']);
  const isArabic = i18n.language === 'ar';

  const [activeTab, setActiveTab] = useState<TopUpsPayoutsTabKey>('topups');
  const [viewMode, setViewMode] = useState<QueueViewMode>('cards');
  const [filterChip, setFilterChip] = useState<QueueFilterKey>('all');
  const [roleFilter, setRoleFilter] = useState<OwnerRoleGroup>('ALL');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const [topups, setTopUps] = useState<WalletTopUpRequestDto[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequestDto[]>([]);
  const [providers, setProviders] = useState<FinancialProviderDto[]>([]);
  const [platformAccounts, setPlatformAccounts] = useState<
    PlatformFinancialAccountDto[]
  >([]);
  const [decimalsMap, setDecimalsMap] = useState<Record<string, number>>({
    YER: 0,
    SAR: 2,
    USD: 2,
  });
  const [topupSlaMinutes, setTopupSlaMinutes] = useState(
    DEFAULT_TOPUP_SLA_MINUTES,
  );
  const [payoutSlaMinutes, setPayoutSlaMinutes] = useState(
    DEFAULT_PAYOUT_SLA_MINUTES,
  );

  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);

  const [selectedTopUp, setSelectedTopUp] =
    useState<WalletTopUpRequestDto | null>(null);
  const [selectedPayout, setSelectedPayout] = useState<PayoutRequestDto | null>(
    null,
  );
  const [modalBusy, setModalBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      const [tuRes, poRes, prvRes, accRes, curRes, setRes] =
        await Promise.allSettled([
          topupsPayoutsApi.listTopUps(),
          topupsPayoutsApi.listPayouts(),
          providersApi.listProviders(),
          providersApi.listPlatformAccounts(),
          currenciesApi.listCurrencies(),
          settingsApi.getCurrentSnapshot(),
        ]);
      if (cancelled) return;

      const unavailable = [tuRes, poRes].some(
        (r) =>
          r.status === 'rejected' &&
          r.reason instanceof CatalogApiError &&
          r.reason.kind === 'apiUnavailable',
      );
      setApiUnavailable(unavailable);

      if (tuRes.status === 'fulfilled') setTopUps(tuRes.value);
      if (poRes.status === 'fulfilled') setPayouts(poRes.value);
      if (prvRes.status === 'fulfilled') setProviders(prvRes.value);
      if (accRes.status === 'fulfilled') setPlatformAccounts(accRes.value);

      if (curRes.status === 'fulfilled' && curRes.value.length > 0) {
        const nextMap: Record<string, number> = { YER: 0, SAR: 2, USD: 2 };
        for (const c of curRes.value) {
          nextMap[c.currencyCode] = c.decimalPlaces;
        }
        setDecimalsMap(nextMap);
      }

      if (setRes.status === 'fulfilled' && setRes.value) {
        setTopupSlaMinutes(setRes.value.topupReceiptReviewSlaMinutes);
        setPayoutSlaMinutes(setRes.value.payoutReviewSlaMinutes);
      }

      setLoading(false);
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshQueue = async () => {
    setLoading(true);
    const [tuRes, poRes, prvRes, accRes] = await Promise.allSettled([
      topupsPayoutsApi.listTopUps(),
      topupsPayoutsApi.listPayouts(),
      providersApi.listProviders(),
      providersApi.listPlatformAccounts(),
    ]);

    const unavailable = [tuRes, poRes].some(
      (r) =>
        r.status === 'rejected' &&
        r.reason instanceof CatalogApiError &&
        r.reason.kind === 'apiUnavailable',
    );
    setApiUnavailable(unavailable);

    if (tuRes.status === 'fulfilled') setTopUps(tuRes.value);
    if (poRes.status === 'fulfilled') setPayouts(poRes.value);
    if (prvRes.status === 'fulfilled') setProviders(prvRes.value);
    if (accRes.status === 'fulfilled') setPlatformAccounts(accRes.value);
    setLoading(false);
  };

  const handleApiError = (err: unknown) => {
    if (err instanceof CatalogApiError) {
      if (err.kind === 'conflict') {
        if (err.message) {
          setModalError(err.message);
          return;
        }
        setSelectedTopUp(null);
        setSelectedPayout(null);
        pushToast('error', t('topupsPayouts:toasts.conflictReloaded'));
        void refreshQueue();
        return;
      }
      if (err.kind === 'apiUnavailable') {
        setModalError(t('common:errors.network.apiUnavailable'));
        return;
      }
      if (err.kind === 'unauthorized') {
        setModalError(t('common:errors.http.unauthorized'));
        return;
      }
      if (err.kind === 'forbidden') {
        setModalError(err.message || t('common:errors.http.forbidden'));
        return;
      }
      if (err.kind === 'validation' && err.message) {
        setModalError(err.message);
        return;
      }
    }
    setModalError(t('common:errors.unknown'));
  };

  // KPI Metrics
  const pendingTopUps = topups.filter(
    (item) => item.topupStatus === 'PendingFinanceReview',
  );
  const pendingPayouts = payouts.filter((item) =>
    isPayoutActionable(item.payoutStatus),
  );
  const processingPayoutsCount = payouts.filter(
    (item) => item.payoutStatus === 'ApprovedProcessing',
  ).length;

  let slaBreachedCount = 0;
  let slaNearCount = 0;
  for (const item of topups) {
    const sla = computeQueueSla(
      item.createdAtUtc,
      topupSlaMinutes,
      isTopUpActionable(item.topupStatus),
    );
    if (sla.state === 'Breached') slaBreachedCount += 1;
    if (sla.state === 'NearBreach') slaNearCount += 1;
  }
  for (const item of payouts) {
    const sla = computeQueueSla(
      item.createdAtUtc,
      payoutSlaMinutes,
      isPayoutActionable(item.payoutStatus),
    );
    if (sla.state === 'Breached') slaBreachedCount += 1;
    if (sla.state === 'NearBreach') slaNearCount += 1;
  }

  const completedTopUpsCount = topups.filter(
    (item) => item.topupStatus === 'ApprovedCredited',
  ).length;
  const disbursedPayoutsCount = payouts.filter(
    (item) => item.payoutStatus === 'Disbursed',
  ).length;

  // Filtering & Search
  const q = deferredSearch.trim().toLowerCase();

  const filteredTopUps = topups.filter((item) => {
    if (roleFilter !== 'ALL' && normalizeOwnerRoleGroup(item.ownerRoleLabel) !== roleFilter) {
      return false;
    }
    const actionable = isTopUpActionable(item.topupStatus);
    const sla = computeQueueSla(item.createdAtUtc, topupSlaMinutes, actionable);

    if (filterChip === 'pending' && item.topupStatus !== 'PendingFinanceReview') {
      return false;
    }
    if (filterChip === 'completed' && item.topupStatus !== 'ApprovedCredited') {
      return false;
    }
    if (
      filterChip === 'rejectedOrFailed' &&
      item.topupStatus !== 'Rejected' &&
      item.topupStatus !== 'Failed' &&
      item.topupStatus !== 'Expired'
    ) {
      return false;
    }
    if (filterChip === 'slaBreached' && sla.state !== 'Breached') {
      return false;
    }

    if (!q) return true;
    const providerTitle = isArabic ? item.providerNameAr : item.providerNameEn;
    return [
      item.requestCode ?? '',
      item.ownerDisplayName,
      item.externalReferenceNumber ?? '',
      item.userAccountIdentifier ?? '',
      item.senderReferenceHint ?? '',
      providerTitle,
    ].some((text) => text.toLowerCase().includes(q));
  });

  const filteredPayouts = payouts.filter((item) => {
    if (roleFilter !== 'ALL' && normalizeOwnerRoleGroup(item.ownerRoleLabel) !== roleFilter) {
      return false;
    }
    const actionable = isPayoutActionable(item.payoutStatus);
    const sla = computeQueueSla(item.createdAtUtc, payoutSlaMinutes, actionable);

    if (filterChip === 'pending' && item.payoutStatus !== 'PendingFinanceReview') {
      return false;
    }
    if (
      filterChip === 'processing' &&
      item.payoutStatus !== 'ApprovedProcessing'
    ) {
      return false;
    }
    if (filterChip === 'completed' && item.payoutStatus !== 'Disbursed') {
      return false;
    }
    if (
      filterChip === 'rejectedOrFailed' &&
      item.payoutStatus !== 'Rejected' &&
      item.payoutStatus !== 'Failed'
    ) {
      return false;
    }
    if (filterChip === 'slaBreached' && sla.state !== 'Breached') {
      return false;
    }

    if (!q) return true;
    const providerTitle = isArabic ? item.providerNameAr : item.providerNameEn;
    return [
      item.requestCode ?? '',
      item.ownerDisplayName,
      item.userBeneficiaryFullName,
      item.userAccountIdentifier,
      item.externalPayoutReference ?? '',
      providerTitle,
    ].some((text) => text.toLowerCase().includes(q));
  });

  const filterOptions: Array<FilterChipOption<QueueFilterKey>> =
    activeTab === 'topups'
      ? [
          { value: 'all', label: t('topupsPayouts:filters.all'), count: topups.length },
          {
            value: 'pending',
            label: t('topupsPayouts:filters.pending'),
            count: pendingTopUps.length,
          },
          {
            value: 'completed',
            label: t('topupsPayouts:filters.completed'),
            count: completedTopUpsCount,
          },
          {
            value: 'rejectedOrFailed',
            label: t('topupsPayouts:filters.rejectedOrFailed'),
          },
          {
            value: 'slaBreached',
            label: t('topupsPayouts:filters.slaBreached'),
          },
        ]
      : [
          { value: 'all', label: t('topupsPayouts:filters.all'), count: payouts.length },
          {
            value: 'pending',
            label: t('topupsPayouts:filters.pending'),
            count: payouts.filter((p) => p.payoutStatus === 'PendingFinanceReview')
              .length,
          },
          {
            value: 'processing',
            label: t('topupsPayouts:filters.processing'),
            count: processingPayoutsCount,
          },
          {
            value: 'completed',
            label: t('topupsPayouts:filters.completed'),
            count: disbursedPayoutsCount,
          },
          {
            value: 'rejectedOrFailed',
            label: t('topupsPayouts:filters.rejectedOrFailed'),
          },
          {
            value: 'slaBreached',
            label: t('topupsPayouts:filters.slaBreached'),
          },
        ];

  const handleApproveTopUp = async (
    req: WalletTopUpRequestDto,
    payload: ApproveTopUpChecklistPayload,
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await topupsPayoutsApi.approveTopUp(req.topupRequestId, {
        requestVersion: req.requestVersion,
        ...payload,
      });
      setTopUps((prev) =>
        prev.map((item) =>
          item.topupRequestId === req.topupRequestId ? updated : item,
        ),
      );
      setSelectedTopUp(null);
      pushToast('success', t('topupsPayouts:toasts.topupApproved'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleRejectTopUp = async (
    req: WalletTopUpRequestDto,
    reviewNotes: string,
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await topupsPayoutsApi.rejectTopUp(req.topupRequestId, {
        requestVersion: req.requestVersion,
        reviewNotes,
      });
      setTopUps((prev) =>
        prev.map((item) =>
          item.topupRequestId === req.topupRequestId ? updated : item,
        ),
      );
      setSelectedTopUp(null);
      pushToast('info', t('topupsPayouts:toasts.topupRejected'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleHoldPayout = async (
    req: PayoutRequestDto,
    platformFinancialAccountId: string,
    reviewNotes?: string,
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await topupsPayoutsApi.holdPayoutForProcessing(
        req.payoutRequestId,
        {
          requestVersion: req.requestVersion,
          platformFinancialAccountId,
          reviewNotes,
        },
      );
      setPayouts((prev) =>
        prev.map((item) =>
          item.payoutRequestId === req.payoutRequestId ? updated : item,
        ),
      );
      setSelectedPayout(null);
      pushToast('info', t('topupsPayouts:toasts.payoutHeld'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleDisbursePayout = async (
    req: PayoutRequestDto,
    payload: {
      platformFinancialAccountId: string;
      externalPayoutReference: string;
      payoutReceiptAttachmentKey?: string;
      reviewNotes?: string;
    },
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await topupsPayoutsApi.disbursePayout(
        req.payoutRequestId,
        {
          requestVersion: req.requestVersion,
          ...payload,
        },
      );
      setPayouts((prev) =>
        prev.map((item) =>
          item.payoutRequestId === req.payoutRequestId ? updated : item,
        ),
      );
      setSelectedPayout(null);
      pushToast('success', t('topupsPayouts:toasts.payoutDisbursed'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleRejectPayout = async (
    req: PayoutRequestDto,
    reviewNotes: string,
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await topupsPayoutsApi.rejectPayout(req.payoutRequestId, {
        requestVersion: req.requestVersion,
        reviewNotes,
      });
      setPayouts((prev) =>
        prev.map((item) =>
          item.payoutRequestId === req.payoutRequestId ? updated : item,
        ),
      );
      setSelectedPayout(null);
      pushToast('info', t('topupsPayouts:toasts.payoutRejected'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleFailPayout = async (
    req: PayoutRequestDto,
    reviewNotes: string,
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await topupsPayoutsApi.failPayout(req.payoutRequestId, {
        requestVersion: req.requestVersion,
        reviewNotes,
      });
      setPayouts((prev) =>
        prev.map((item) =>
          item.payoutRequestId === req.payoutRequestId ? updated : item,
        ),
      );
      setSelectedPayout(null);
      pushToast('error', t('topupsPayouts:toasts.payoutFailed'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const sharedListProps = {
    tab: activeTab,
    topups: filteredTopUps,
    payouts: filteredPayouts,
    loading,
    apiUnavailable,
    hasActiveFilters: filterChip !== 'all' || roleFilter !== 'ALL' || search.trim() !== '',
    topupSlaMinutes,
    payoutSlaMinutes,
    decimalsMap,
    onInspectTopUp: (row: WalletTopUpRequestDto) => {
      setModalError(null);
      setSelectedTopUp(row);
    },
    onInspectPayout: (row: PayoutRequestDto) => {
      setModalError(null);
      setSelectedPayout(row);
    },
    onClearFilters: () => {
      setFilterChip('all');
      setRoleFilter('ALL');
      setSearch('');
    },
    onRetry: () => void refreshQueue(),
  };

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('topupsPayouts:pageTitle'),
      ]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
      syncVersionLabel={t('topupsPayouts:syncLabel')}
    >
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-ink sm:text-[24px]">
              {t('topupsPayouts:pageTitle')}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void refreshQueue()}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13.5px] font-semibold text-ink-body hover:bg-surface-subtle"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('common:actions.refresh')}</span>
            </button>
          </div>
        </div>

        {/* 4 Interactive KPI Summary Cards */}
        <section
          aria-label={t('topupsPayouts:pageTitle')}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <KpiCard
            label={t('topupsPayouts:kpi.pendingTopUps')}
            value={pendingTopUps.length}
            subtitle={t('topupsPayouts:kpi.pendingTopUpsSub', {
              minutes: topupSlaMinutes,
            })}
            icon="coins"
            tone="indigo"
            loading={loading}
            active={activeTab === 'topups' && filterChip === 'pending'}
            onClick={() => {
              setActiveTab('topups');
              setFilterChip((prev) =>
                activeTab === 'topups' && prev === 'pending' ? 'all' : 'pending',
              );
            }}
          />

          <KpiCard
            label={t('topupsPayouts:kpi.pendingPayouts')}
            value={pendingPayouts.length}
            subtitle={t('topupsPayouts:kpi.pendingPayoutsSub', {
              processing: processingPayoutsCount,
            })}
            icon="wallet"
            tone="copper"
            loading={loading}
            active={activeTab === 'payouts' && filterChip === 'pending'}
            onClick={() => {
              setActiveTab('payouts');
              setFilterChip((prev) =>
                activeTab === 'payouts' && prev === 'pending' ? 'all' : 'pending',
              );
            }}
          />

          <KpiCard
            label={t('topupsPayouts:kpi.slaBreached')}
            value={slaBreachedCount}
            subtitle={t('topupsPayouts:kpi.slaBreachedSub', {
              near: slaNearCount,
            })}
            icon="clock"
            tone={slaBreachedCount > 0 ? 'amber' : 'default'}
            loading={loading}
            active={filterChip === 'slaBreached'}
            onClick={() =>
              setFilterChip((prev) =>
                prev === 'slaBreached' ? 'all' : 'slaBreached',
              )
            }
          />

          <KpiCard
            label={t('topupsPayouts:kpi.completedTotal')}
            value={completedTopUpsCount + disbursedPayoutsCount}
            subtitle={t('topupsPayouts:kpi.completedTotalSub', {
              topups: completedTopUpsCount,
              payouts: disbursedPayoutsCount,
            })}
            icon="shieldCheck"
            tone="emerald"
            loading={loading}
            active={filterChip === 'completed'}
            onClick={() =>
              setFilterChip((prev) =>
                prev === 'completed' ? 'all' : 'completed',
              )
            }
          />
        </section>

        {/* 2 Underline Tabs */}
        <div className="border-b border-line">
          <nav
            aria-label={t('topupsPayouts:pageTitle')}
            className="flex flex-wrap gap-1 sm:gap-2"
          >
            {QUEUE_TABS.map((tabKey) => {
              const isSelected = activeTab === tabKey;
              const badgeCount =
                tabKey === 'topups'
                  ? pendingTopUps.length
                  : pendingPayouts.length;

              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => {
                    setActiveTab(tabKey);
                    setFilterChip('all');
                  }}
                  className={`relative inline-flex cursor-pointer items-center gap-2 px-4 py-3 text-[13.5px] font-bold transition ${
                    isSelected
                      ? 'text-primary-text after:absolute after:inset-x-2 after:bottom-0 after:h-[2.5px] after:rounded-full after:bg-primary'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>{t(`topupsPayouts:tabs.${tabKey}`)}</span>
                  <span
                    dir="ltr"
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                      isSelected
                        ? 'bg-primary-soft text-primary-text'
                        : 'bg-canvas text-ink-muted'
                    }`}
                  >
                    {badgeCount}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Unified Owner Role Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {OWNER_ROLE_FILTER_KEYS.map((key) => {
            const active = roleFilter === key;
            const list = activeTab === 'topups' ? topups : payouts;
            const count =
              key === 'ALL'
                ? list.length
                : list.filter((row) => normalizeOwnerRoleGroup(row.ownerRoleLabel) === key).length;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => setRoleFilter(key)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold transition ${
                  active
                    ? 'border-primary bg-primary text-on-accent shadow-xs'
                    : 'border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink'
                }`}
              >
                <span>
                  {key === 'ALL'
                    ? isArabic
                      ? 'كل الفئات'
                      : 'All roles'
                    : formatOwnerRoleLabel(key, t)}
                </span>
                <span
                  dir="ltr"
                  className={`rounded-full px-1.5 text-[10.5px] font-bold tabular-nums ${
                    active ? 'bg-on-accent/20 text-on-accent' : 'bg-surface-subtle text-ink-muted'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter Chips + Search Bar + Cards/Table View Switcher */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterChips
            options={filterOptions}
            value={filterChip}
            onChange={setFilterChip}
            ariaLabel={t('topupsPayouts:filters.ariaLabel')}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-72 sm:flex-initial">
              <label htmlFor="topups-payouts-search" className="sr-only">
                {t('topupsPayouts:filters.searchPlaceholder')}
              </label>
              <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-ink-faint">
                <AppIcon name="search" size="xs" />
              </span>
              <input
                id="topups-payouts-search"
                name="queueSearch"
                type="search"
                data-shortcut-search="true"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('topupsPayouts:filters.searchPlaceholder')}
                className="admin-input h-10 ps-9 text-[13.5px]"
              />
            </div>

            <div
              role="group"
              aria-label={t('topupsPayouts:pageTitle')}
              className="inline-flex h-10 items-center rounded-[11px] border border-line-subtle bg-surface p-1"
            >
              {(['cards', 'table'] as const).map((mode) => {
                const active = viewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setViewMode(mode)}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] px-3 text-[12.5px] font-bold transition ${
                      active
                        ? 'bg-primary text-on-accent shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <AppIcon
                      name={mode === 'cards' ? 'dashboard' : 'fileText'}
                      size="xs"
                    />
                    <span>{t(`topupsPayouts:viewModes.${mode}`)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Cards View (Default) or Table View */}
        {viewMode === 'cards' ? (
          <TopUpsPayoutsCardsGrid {...sharedListProps} />
        ) : (
          <TopUpsPayoutsTable {...sharedListProps} />
        )}
      </div>

      {/* Zero-Scroll Wide Rectangular Top-Up Receipt Review Modal */}
      <TopUpReviewModal
        key={selectedTopUp ? selectedTopUp.topupRequestId : 'tu-closed'}
        request={selectedTopUp}
        decimalsMap={decimalsMap}
        busy={modalBusy}
        serverError={modalError}
        onApprove={handleApproveTopUp}
        onReject={handleRejectTopUp}
        onClose={() => {
          setModalError(null);
          setSelectedTopUp(null);
        }}
      />

      {/* Zero-Scroll Wide Rectangular Payout Disbursement / Release Modal */}
      <PayoutReviewModal
        key={selectedPayout ? selectedPayout.payoutRequestId : 'po-closed'}
        request={selectedPayout}
        platformAccounts={platformAccounts}
        providers={providers}
        decimalsMap={decimalsMap}
        busy={modalBusy}
        serverError={modalError}
        onHoldForProcessing={handleHoldPayout}
        onDisburse={handleDisbursePayout}
        onReject={handleRejectPayout}
        onFail={handleFailPayout}
        onClose={() => {
          setModalError(null);
          setSelectedPayout(null);
        }}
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
