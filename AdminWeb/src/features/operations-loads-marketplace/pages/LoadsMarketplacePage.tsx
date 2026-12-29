import { useDeferredValue, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useAdminSession } from '../../../shared/auth/adminSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import {
  FilterChips,
  type FilterChipOption,
} from '../../../shared/components/ui/FilterChips.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { currenciesApi } from '../../currencies-pricing/index.ts';
import { loadsMarketplaceApi } from '../api/loadsMarketplaceApi.ts';
import { DisputeInspectDrawer } from '../components/DisputeInspectDrawer.tsx';
import { LoadInspectDrawer } from '../components/LoadInspectDrawer.tsx';
import { LoadsMarketplaceTable } from '../components/LoadsMarketplaceTable.tsx';
import { ReversalInspectDrawer } from '../components/ReversalInspectDrawer.tsx';
import { exportLoadsToCsv } from '../utils/exportLoadsCsv.ts';
import type {
  DisputeOutcomeType,
  HoldCategory,
  LoadDisputeDto,
  LoadOperationRecordDto,
  LoadPaginationMeta,
  LoadReversalRequestDto,
  LoadsMarketplaceTabKey,
  PostReversalLoadOutcome,
  ReversalFinancialDecisionType,
} from '../types/loadsMarketplace.types.ts';

type MarketplaceFilterKey =
  | 'all'
  | 'published'
  | 'suspended'
  | 'escrowOrTransit'
  | 'disputed'
  | 'closedOrCancelled'
  | 'awaitingAdminDecision'
  | 'escalatedOrDisputed'
  | 'resolved'
  | 'openReview'
  | 'recommended';

const TABS: readonly LoadsMarketplaceTabKey[] = [
  'loads',
  'reversals',
  'disputes',
] as const;

/** Screen: Loads, Marketplace Publishing Cycles, Holds, Post-Award Reversals & Disputes. */
export function LoadsMarketplacePage() {
  const { t } = useTranslation(['loadsMarketplace', 'common']);
  const { role } = useAdminSession();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (() => {
    const p = searchParams.get('tab');
    return p === 'reversals' || p === 'disputes' ? p : 'loads';
  })();

  const [activeTab, setActiveTab] = useState<LoadsMarketplaceTabKey>(initialTab);
  const [filterChip, setFilterChip] = useState<MarketplaceFilterKey>('all');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const [currencyFilter, setCurrencyFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [pricingFilter, setPricingFilter] = useState('All');
  const [holdFilter, setHoldFilter] = useState('All');
  const [restrictedOnly, setRestrictedOnly] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [pagedLoads, setPagedLoads] = useState<LoadOperationRecordDto[]>([]);
  const [paginationMeta, setPaginationMeta] = useState<LoadPaginationMeta | null>(null);
  const [loadsLoading, setLoadsLoading] = useState(true);

  const [loads, setLoads] = useState<LoadOperationRecordDto[]>([]);
  const [reversals, setReversals] = useState<LoadReversalRequestDto[]>([]);
  const [disputes, setDisputes] = useState<LoadDisputeDto[]>([]);
  const [decimalsMap, setDecimalsMap] = useState<Record<string, number>>({
    YER: 0,
    SAR: 2,
    USD: 2,
  });

  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [selectedLoad, setSelectedLoad] =
    useState<LoadOperationRecordDto | null>(null);
  const [selectedReversal, setSelectedReversal] =
    useState<LoadReversalRequestDto | null>(null);
  const [selectedDispute, setSelectedDispute] =
    useState<LoadDisputeDto | null>(null);

  const [drawerBusy, setDrawerBusy] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  useEffect(() => {
    const controller = new AbortController();
    async function loadInitial() {
      const [lRes, rRes, dRes, curRes] = await Promise.allSettled([
        loadsMarketplaceApi.listLoadsPaged({ page: 1, pageSize: 100 }, controller.signal),
        loadsMarketplaceApi.listReversalRequests(controller.signal),
        loadsMarketplaceApi.listDisputes(controller.signal),
        currenciesApi.listPublicActiveCurrencies(),
      ]);
      if (controller.signal.aborted) return;

      const failedCore =
        lRes.status === 'rejected' &&
        rRes.status === 'rejected' &&
        dRes.status === 'rejected';

      setLoads(lRes.status === 'fulfilled' ? lRes.value.items : []);
      setReversals(rRes.status === 'fulfilled' ? rRes.value : []);
      setDisputes(dRes.status === 'fulfilled' ? dRes.value : []);

      if (curRes.status === 'fulfilled') {
        const nextDecimals: Record<string, number> = {
          YER: 0,
          SAR: 2,
          USD: 2,
        };
        for (const c of curRes.value) {
          nextDecimals[c.currencyCode] = c.decimalPlaces;
        }
        setDecimalsMap(nextDecimals);
      }

      setApiUnavailable(failedCore);
      setLoading(false);
    }

    void loadInitial();
    return () => {
      controller.abort();
    };
  }, [refreshNonce]);

  useEffect(() => {
    if (activeTab !== 'loads') return;
    const controller = new AbortController();

    const statusParam = (() => {
      switch (filterChip) {
        case 'published':
          return 'Published';
        case 'suspended':
          return 'Suspended';
        case 'escrowOrTransit':
          return 'EscrowOrTransit';
        case 'disputed':
          return 'Disputed';
        case 'closedOrCancelled':
          return 'ClosedOrCancelled';
        default:
          return undefined;
      }
    })();

    loadsMarketplaceApi
      .listLoadsPaged(
        {
          status: statusParam,
          search: deferredSearch || undefined,
          currency: currencyFilter !== 'All' ? currencyFilter : undefined,
          loadSource: sourceFilter !== 'All' ? sourceFilter : undefined,
          pricingMode: pricingFilter !== 'All' ? pricingFilter : undefined,
          holdCategory: holdFilter !== 'All' ? holdFilter : undefined,
          restrictedOnly: restrictedOnly || undefined,
          page,
          pageSize,
        },
        controller.signal,
      )
      .then((res) => {
        if (controller.signal.aborted) return;
        setPagedLoads(res.items);
        setPaginationMeta(res.meta);
        setLoadsLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setLoadsLoading(false);
      });

    return () => controller.abort();
  }, [
    activeTab,
    filterChip,
    deferredSearch,
    currencyFilter,
    sourceFilter,
    pricingFilter,
    holdFilter,
    restrictedOnly,
    page,
    pageSize,
    refreshNonce,
  ]);

  const refreshAll = async () => {
    setLoading(true);
    setRefreshNonce((n) => n + 1);
  };

  const handleApiError = (err: unknown) => {
    if (err instanceof CatalogApiError) {
      if (err.kind === 'conflict') {
        setSelectedLoad(null);
        setSelectedReversal(null);
        setSelectedDispute(null);
        pushToast('error', t('loadsMarketplace:toasts.conflictReloaded'));
        void refreshAll();
        return;
      }
      if (err.kind === 'apiUnavailable') {
        setDrawerError(t('common:errors.network.apiUnavailable'));
        return;
      }
      if (err.kind === 'unauthorized') {
        setDrawerError(t('common:errors.http.unauthorized'));
        return;
      }
      if (err.kind === 'forbidden') {
        setDrawerError(t('common:errors.http.forbidden'));
        return;
      }
      if (err.kind === 'validation' && err.message) {
        setDrawerError(err.message);
        return;
      }
    }
    setDrawerError(t('common:errors.unknown'));
  };

  // KPI Metrics
  const publishedLoads = loads.filter(
    (item) => item.loadStatus === 'Published',
  );
  const biddingPublishedCount = publishedLoads.filter(
    (item) => item.isNegotiable,
  ).length;
  const instantPublishedCount = publishedLoads.length - biddingPublishedCount;

  const heldLoads = loads.filter(
    (item) =>
      item.loadStatus === 'Suspended' ||
      item.hasActiveOperationalHold ||
      item.hasActiveFinancialHold ||
      item.hasActiveComplianceHold,
  );
  const opsHeldCount = loads.filter(
    (item) => item.hasActiveOperationalHold,
  ).length;
  const finHeldCount = loads.filter(
    (item) => item.hasActiveFinancialHold,
  ).length;
  const compHeldCount = loads.filter(
    (item) => item.hasActiveComplianceHold,
  ).length;

  const openReversals = reversals.filter(
    (item) =>
      item.requestStatus !== 'ApprovedCancelledBySuperAdmin' &&
      item.requestStatus !== 'RejectedBySuperAdmin',
  );
  const awaitingSovereignReversalsCount = reversals.filter(
    (item) =>
      item.requestStatus === 'MutuallyAgreedPendingAdmin' ||
      item.requestStatus === 'EscalatedToAdminOnTimeout' ||
      item.requestStatus === 'DisputedToAdmin',
  ).length;

  const openDisputes = disputes.filter(
    (item) =>
      item.disputeStatus !== 'ResolvedWithSettlement' &&
      item.disputeStatus !== 'RejectedClosed',
  );
  const validityDisputesCount = openDisputes.filter(
    (item) => item.disputeCategory === 'AwardValidity',
  ).length;
  const otherDisputesCount = openDisputes.length - validityDisputesCount;

  // Filtering & Search
  const q = deferredSearch.trim().toLowerCase();

  const filteredLoads = loads.filter((item) => {
    if (filterChip === 'published' && item.loadStatus !== 'Published') {
      return false;
    }
    if (
      filterChip === 'suspended' &&
      item.loadStatus !== 'Suspended' &&
      !item.hasActiveOperationalHold &&
      !item.hasActiveFinancialHold &&
      !item.hasActiveComplianceHold
    ) {
      return false;
    }
    if (
      filterChip === 'escrowOrTransit' &&
      item.loadStatus !== 'EscrowFunded' &&
      item.loadStatus !== 'InTransit'
    ) {
      return false;
    }
    if (filterChip === 'disputed' && item.loadStatus !== 'Disputed') {
      return false;
    }
    if (
      filterChip === 'closedOrCancelled' &&
      item.loadStatus !== 'Completed' &&
      item.loadStatus !== 'Cancelled'
    ) {
      return false;
    }
    if (!q) return true;
    return [
      item.publicLoadNumber,
      item.ownerDisplayName,
      item.originLabel,
      item.destinationLabel,
      item.cargoCategoryName,
      item.truckSpecificationLabel ?? '',
    ].some((text) => text.toLowerCase().includes(q));
  });

  const filteredReversals = reversals.filter((item) => {
    if (
      filterChip === 'awaitingAdminDecision' &&
      item.requestStatus !== 'MutuallyAgreedPendingAdmin' &&
      item.requestStatus !== 'EscalatedToAdminOnTimeout' &&
      item.requestStatus !== 'DisputedToAdmin'
    ) {
      return false;
    }
    if (
      filterChip === 'escalatedOrDisputed' &&
      item.requestStatus !== 'EscalatedToAdminOnTimeout' &&
      item.requestStatus !== 'DisputedToAdmin'
    ) {
      return false;
    }
    if (
      filterChip === 'resolved' &&
      item.requestStatus !== 'ApprovedCancelledBySuperAdmin' &&
      item.requestStatus !== 'RejectedBySuperAdmin'
    ) {
      return false;
    }
    if (!q) return true;
    return [
      item.publicLoadNumber,
      item.routeLabel,
      item.requestedByDisplayName,
      item.counterpartyDisplayName,
      item.reasonDetails,
    ].some((text) => text.toLowerCase().includes(q));
  });

  const filteredDisputes = disputes.filter((item) => {
    if (
      filterChip === 'openReview' &&
      item.disputeStatus !== 'OpenPendingAdminReview' &&
      item.disputeStatus !== 'UnderInvestigation'
    ) {
      return false;
    }
    if (
      filterChip === 'recommended' &&
      item.disputeStatus !== 'RecommendedForSuperAdmin'
    ) {
      return false;
    }
    if (
      filterChip === 'resolved' &&
      item.disputeStatus !== 'ResolvedWithSettlement' &&
      item.disputeStatus !== 'RejectedClosed'
    ) {
      return false;
    }
    if (!q) return true;
    return [
      item.disputeCode,
      item.publicLoadNumber,
      item.routeLabel,
      item.raisedByDisplayName,
      item.claimSummary,
    ].some((text) => text.toLowerCase().includes(q));
  });

  const filterOptions: FilterChipOption<MarketplaceFilterKey>[] = (() => {
    switch (activeTab) {
      case 'loads':
        return [
          {
            value: 'all',
            label: t('loadsMarketplace:filters.all'),
            count: loads.length,
          },
          {
            value: 'published',
            label: t('loadsMarketplace:filters.published'),
            count: publishedLoads.length,
          },
          {
            value: 'suspended',
            label: t('loadsMarketplace:filters.suspended'),
            count: heldLoads.length,
          },
          {
            value: 'escrowOrTransit',
            label: t('loadsMarketplace:filters.escrowOrTransit'),
            count: loads.filter(
              (item) =>
                item.loadStatus === 'EscrowFunded' ||
                item.loadStatus === 'InTransit',
            ).length,
          },
          {
            value: 'disputed',
            label: t('loadsMarketplace:filters.disputed'),
            count: loads.filter((item) => item.loadStatus === 'Disputed')
              .length,
          },
          {
            value: 'closedOrCancelled',
            label: t('loadsMarketplace:filters.closedOrCancelled'),
            count: loads.filter(
              (item) =>
                item.loadStatus === 'Completed' ||
                item.loadStatus === 'Cancelled',
            ).length,
          },
        ];
      case 'reversals':
        return [
          {
            value: 'all',
            label: t('loadsMarketplace:filters.all'),
            count: reversals.length,
          },
          {
            value: 'awaitingAdminDecision',
            label: t('loadsMarketplace:filters.awaitingAdminDecision'),
            count: awaitingSovereignReversalsCount,
          },
          {
            value: 'escalatedOrDisputed',
            label: t('loadsMarketplace:filters.escalatedOrDisputed'),
            count: reversals.filter(
              (item) =>
                item.requestStatus === 'EscalatedToAdminOnTimeout' ||
                item.requestStatus === 'DisputedToAdmin',
            ).length,
          },
          {
            value: 'resolved',
            label: t('loadsMarketplace:filters.resolved'),
            count: reversals.length - openReversals.length,
          },
        ];
      case 'disputes':
        return [
          {
            value: 'all',
            label: t('loadsMarketplace:filters.all'),
            count: disputes.length,
          },
          {
            value: 'openReview',
            label: t('loadsMarketplace:filters.openReview'),
            count: disputes.filter(
              (item) =>
                item.disputeStatus === 'OpenPendingAdminReview' ||
                item.disputeStatus === 'UnderInvestigation',
            ).length,
          },
          {
            value: 'recommended',
            label: t('loadsMarketplace:filters.recommended'),
            count: disputes.filter(
              (item) => item.disputeStatus === 'RecommendedForSuperAdmin',
            ).length,
          },
          {
            value: 'resolved',
            label: t('loadsMarketplace:filters.resolved'),
            count: disputes.length - openDisputes.length,
          },
        ];
    }
  })();

  // Lazy Load Inspection Hydration
  const handleInspectLoad = async (load: LoadOperationRecordDto) => {
    setDrawerError(null);
    setSelectedLoad(load);
    if (load.holds && load.cycles) return;
    try {
      const detailed = await loadsMarketplaceApi.getLoadDetails(load.loadId);
      setLoads((prev) =>
        prev.map((item) =>
          item.loadId === detailed.loadId ? detailed : item,
        ),
      );
      setSelectedLoad((curr) =>
        curr?.loadId === detailed.loadId ? detailed : curr,
      );
    } catch {
      // Retain list projection cleanly when detail endpoint isn't live yet
    }
  };

  // Drawer Mutations
  const applyUpdatedLoad = (updated: LoadOperationRecordDto) => {
    setLoads((prev) =>
      prev.map((item) => (item.loadId === updated.loadId ? updated : item)),
    );
    setPagedLoads((prev) =>
      prev.map((item) => (item.loadId === updated.loadId ? updated : item)),
    );
    setSelectedLoad(updated);
  };

  const handlePlaceHold = async (
    load: LoadOperationRecordDto,
    holdCategory: Extract<HoldCategory, 'Operational' | 'Financial'>,
    reasonNotes: string,
  ) => {
    setDrawerBusy(true);
    setDrawerError(null);
    try {
      const updated = await loadsMarketplaceApi.placeHold(load.loadId, {
        concurrencyVersion: load.draftVersion,
        holdCategory,
        reasonCode:
          holdCategory === 'Financial' ? 'FINANCIAL_HOLD' : 'ADMIN_HOLD',
        reasonNotes,
      });
      applyUpdatedLoad(updated);
      pushToast(
        'info',
        t(
          holdCategory === 'Financial'
            ? 'loadsMarketplace:toasts.financialHoldPlaced'
            : 'loadsMarketplace:toasts.operationalHoldPlaced',
        ),
      );
    } catch (err) {
      handleApiError(err);
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleLiftHold = async (
    load: LoadOperationRecordDto,
    holdId: string,
    concurrencyVersion: number,
    liftNotes: string,
  ) => {
    setDrawerBusy(true);
    setDrawerError(null);
    try {
      const updated = await loadsMarketplaceApi.liftHold(load.loadId, holdId, {
        concurrencyVersion,
        liftNotes,
      });
      applyUpdatedLoad(updated);
      pushToast('success', t('loadsMarketplace:toasts.holdLifted'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleCloseCycle = async (
    load: LoadOperationRecordDto,
    publishingCycleId: string,
    concurrencyVersion: number,
    notes: string,
  ) => {
    setDrawerBusy(true);
    setDrawerError(null);
    try {
      const updated = await loadsMarketplaceApi.closeCycleByAdmin(
        load.loadId,
        publishingCycleId,
        {
          concurrencyVersion,
          reasonCode: 'CLOSED_BY_ADMIN',
          notes,
        },
      );
      applyUpdatedLoad(updated);
      pushToast('info', t('loadsMarketplace:toasts.cycleClosed'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleDisqualifyBid = async (
    load: LoadOperationRecordDto,
    bidId: string,
    bidVersion: number,
    reason: string,
  ) => {
    setDrawerBusy(true);
    setDrawerError(null);
    try {
      const updated = await loadsMarketplaceApi.disqualifyBid(
        load.loadId,
        bidId,
        { concurrencyVersion: bidVersion, reason },
      );
      applyUpdatedLoad(updated);
      pushToast('info', t('loadsMarketplace:toasts.bidDisqualified'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleQuarantineAttachment = async (
    load: LoadOperationRecordDto,
    attachmentId: string,
    reason: string,
  ) => {
    setDrawerBusy(true);
    setDrawerError(null);
    try {
      const updated = await loadsMarketplaceApi.quarantineAttachment(
        load.loadId,
        attachmentId,
        { reason },
      );
      applyUpdatedLoad(updated);
      pushToast('info', t('loadsMarketplace:toasts.attachmentQuarantined'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleSaveTriage = async (
    req: LoadReversalRequestDto,
    triageNotes: string,
  ) => {
    setDrawerBusy(true);
    setDrawerError(null);
    try {
      const updated = await loadsMarketplaceApi.triageReversalRequest(
        req.reversalRequestId,
        { requestVersion: req.requestVersion, triageNotes },
      );
      setReversals((prev) =>
        prev.map((item) =>
          item.reversalRequestId === updated.reversalRequestId
            ? updated
            : item,
        ),
      );
      setSelectedReversal(updated);
      pushToast('success', t('loadsMarketplace:toasts.triageSaved'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleDecideReversal = async (
    req: LoadReversalRequestDto,
    payload: {
      approve: boolean;
      decisionNotes: string;
      financialDecisionType?: ReversalFinancialDecisionType;
      compensationAmount?: number;
      cancellationFeeAmount?: number;
      postReversalLoadOutcome?: PostReversalLoadOutcome;
    },
  ) => {
    setDrawerBusy(true);
    setDrawerError(null);
    try {
      const updated = await loadsMarketplaceApi.decideReversalRequest(
        req.reversalRequestId,
        {
          requestVersion: req.requestVersion,
          ...payload,
        },
      );
      setReversals((prev) =>
        prev.map((item) =>
          item.reversalRequestId === updated.reversalRequestId
            ? updated
            : item,
        ),
      );
      setSelectedReversal(null);
      pushToast(
        payload.approve ? 'success' : 'info',
        t(
          payload.approve
            ? 'loadsMarketplace:toasts.reversalApproved'
            : 'loadsMarketplace:toasts.reversalRejected',
        ),
      );
    } catch (err) {
      handleApiError(err);
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleSubmitDisputeRecommendation = async (
    dispute: LoadDisputeDto,
    payload: {
      investigationNotes: string;
      recommendedOutcome: DisputeOutcomeType;
      recommendedOwnerAmount?: number;
      recommendedProviderAmount?: number;
    },
  ) => {
    setDrawerBusy(true);
    setDrawerError(null);
    try {
      const updated = await loadsMarketplaceApi.recommendDisputeOutcome(
        dispute.disputeId,
        {
          concurrencyVersion: dispute.concurrencyVersion,
          ...payload,
        },
      );
      setDisputes((prev) =>
        prev.map((item) =>
          item.disputeId === updated.disputeId ? updated : item,
        ),
      );
      setSelectedDispute(updated);
      pushToast('success', t('loadsMarketplace:toasts.recommendationSubmitted'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setDrawerBusy(false);
    }
  };

  const handleResolveDispute = async (
    dispute: LoadDisputeDto,
    payload: {
      approveSettlement: boolean;
      finalOutcome: DisputeOutcomeType;
      ownerRefundAmount?: number;
      providerReleaseAmount?: number;
      resolutionNotes: string;
    },
  ) => {
    setDrawerBusy(true);
    setDrawerError(null);
    try {
      const updated = await loadsMarketplaceApi.resolveDispute(
        dispute.disputeId,
        {
          concurrencyVersion: dispute.concurrencyVersion,
          ...payload,
        },
      );
      setDisputes((prev) =>
        prev.map((item) =>
          item.disputeId === updated.disputeId ? updated : item,
        ),
      );
      setSelectedDispute(null);
      pushToast(
        payload.approveSettlement ? 'success' : 'info',
        t(
          payload.approveSettlement
            ? 'loadsMarketplace:toasts.disputeSettled'
            : 'loadsMarketplace:toasts.disputeRejected',
        ),
      );
    } catch (err) {
      handleApiError(err);
    } finally {
      setDrawerBusy(false);
    }
  };

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.marketplace'),
        t('loadsMarketplace:pageTitle'),
      ]}
      allowedRoles={['SuperAdmin', 'Admin', 'FinanceAdmin']}
      syncVersionLabel={t('loadsMarketplace:syncLabel')}
    >
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[22px] font-bold tracking-tight text-ink sm:text-[24px]">
              {t('loadsMarketplace:pageTitle')}
            </h1>
            {role === 'SuperAdmin' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-copper-soft px-3 py-1 text-[11.5px] font-bold text-copper-text">
                <AppIcon name="shieldCheck" size="xs" />
                <span>{t('loadsMarketplace:badges.sovereignControl')}</span>
              </span>
            )}
            {role === 'FinanceAdmin' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-[11.5px] font-bold text-primary-text">
                <AppIcon name="shieldWarning" size="xs" />
                <span>{t('loadsMarketplace:badges.financialHoldOnly')}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === 'loads' && pagedLoads.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  exportLoadsToCsv(pagedLoads);
                  pushToast('success', t('loadsMarketplace:toasts.csvExported'));
                }}
                className="btn-obsidian inline-flex h-10 items-center gap-2 px-3.5 text-[13px]"
              >
                <AppIcon name="fileText" size="xs" />
                <span>{t('loadsMarketplace:filters.exportCsv')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="btn-secondary inline-flex h-10 items-center gap-2 px-3.5 text-[13.5px]"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('common:actions.refresh')}</span>
            </button>
          </div>
        </div>

        {/* 4 Interactive KPI Summary Cards */}
        <section
          aria-label={t('loadsMarketplace:pageTitle')}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <KpiCard
            label={t('loadsMarketplace:kpi.publishedLoads')}
            value={publishedLoads.length}
            subtitle={t('loadsMarketplace:kpi.publishedLoadsSub', {
              bidding: biddingPublishedCount,
              instant: instantPublishedCount,
            })}
            icon="layers"
            tone="indigo"
            loading={loading}
            active={activeTab === 'loads' && filterChip === 'published'}
            onClick={() => {
              setActiveTab('loads');
              setFilterChip((prev) =>
                activeTab === 'loads' && prev === 'published'
                  ? 'all'
                  : 'published',
              );
            }}
          />

          <KpiCard
            label={t('loadsMarketplace:kpi.heldLoads')}
            value={heldLoads.length}
            subtitle={t('loadsMarketplace:kpi.heldLoadsSub', {
              operational: opsHeldCount,
              financial: finHeldCount,
              compliance: compHeldCount,
            })}
            icon="shieldWarning"
            tone={finHeldCount > 0 ? 'danger' : heldLoads.length > 0 ? 'amber' : 'default'}
            loading={loading}
            active={activeTab === 'loads' && filterChip === 'suspended'}
            onClick={() => {
              setActiveTab('loads');
              setSearchParams({});
              setPage(1);
              setFilterChip((prev) =>
                activeTab === 'loads' && prev === 'suspended'
                  ? 'all'
                  : 'suspended',
              );
            }}
          />

          <KpiCard
            label={t('loadsMarketplace:kpi.pendingReversals')}
            value={openReversals.length}
            subtitle={t('loadsMarketplace:kpi.pendingReversalsSub', {
              pendingDecision: awaitingSovereignReversalsCount,
            })}
            icon="refresh"
            tone={awaitingSovereignReversalsCount > 0 ? 'amber' : 'default'}
            loading={loading}
            active={
              activeTab === 'reversals' &&
              filterChip === 'awaitingAdminDecision'
            }
            onClick={() => {
              setActiveTab('reversals');
              setSearchParams({ tab: 'reversals' });
              setFilterChip('awaitingAdminDecision');
            }}
          />

          <KpiCard
            label={t('loadsMarketplace:kpi.openDisputes')}
            value={openDisputes.length}
            subtitle={t('loadsMarketplace:kpi.openDisputesSub', {
              validity: validityDisputesCount,
              other: otherDisputesCount,
            })}
            icon="alertTriangle"
            tone={openDisputes.length > 0 ? 'danger' : 'default'}
            loading={loading}
            active={activeTab === 'disputes' && filterChip === 'openReview'}
            onClick={() => {
              setActiveTab('disputes');
              setSearchParams({ tab: 'disputes' });
              setFilterChip('openReview');
            }}
          />
        </section>

        {/* 3 Underline Tabs */}
        <div className="border-b border-line">
          <nav
            aria-label={t('loadsMarketplace:pageTitle')}
            className="flex flex-wrap gap-1 sm:gap-2"
          >
            {TABS.map((tabKey) => {
              const isSelected = activeTab === tabKey;
              const badgeCount = (() => {
                switch (tabKey) {
                  case 'loads':
                    return loads.length;
                  case 'reversals':
                    return openReversals.length > 0
                      ? openReversals.length
                      : reversals.length;
                  case 'disputes':
                    return openDisputes.length > 0
                      ? openDisputes.length
                      : disputes.length;
                }
              })();

              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => {
                    setActiveTab(tabKey);
                    setSearchParams(tabKey === 'loads' ? {} : { tab: tabKey });
                    setFilterChip('all');
                    setPage(1);
                  }}
                  className={`relative inline-flex cursor-pointer items-center gap-2 px-4 py-3 text-[13.5px] font-bold transition ${
                    isSelected
                      ? 'text-primary-text after:absolute after:inset-x-2 after:bottom-0 after:h-[2.5px] after:rounded-full after:bg-primary'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>{t(`loadsMarketplace:tabs.${tabKey}`)}</span>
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

        {/* Filter Chips + Search Bar */}
        <div className="space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <FilterChips
              options={filterOptions}
              value={filterChip}
              onChange={(next) => {
                setFilterChip(next);
                setPage(1);
              }}
              ariaLabel={t('loadsMarketplace:filters.ariaLabel')}
            />

            <div className="relative w-full lg:w-80">
              <label htmlFor="loads-marketplace-search" className="sr-only">
                {t('loadsMarketplace:filters.searchPlaceholder')}
              </label>
              <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-ink-faint">
                <AppIcon name="search" size="xs" />
              </span>
              <input
                id="loads-marketplace-search"
                name="loadsMarketplaceSearch"
                type="search"
                data-shortcut-search="true"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('loadsMarketplace:filters.searchPlaceholder')}
                className="admin-input h-10 ps-9 text-[13.5px]"
              />
            </div>
          </div>

          {activeTab === 'loads' && (
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label={t('loadsMarketplace:filters.currency')}
                value={currencyFilter}
                onChange={(e) => {
                  setCurrencyFilter(e.target.value);
                  setPage(1);
                }}
                className="admin-input h-9 min-h-[36px] w-auto py-0 text-[12.5px]"
              >
                <option value="All">{t('loadsMarketplace:filters.allCurrencies')}</option>
                <option value="YER">YER</option>
                <option value="SAR">SAR</option>
                <option value="USD">USD</option>
              </select>

              <select
                aria-label={t('loadsMarketplace:filters.source')}
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value);
                  setPage(1);
                }}
                className="admin-input h-9 min-h-[36px] w-auto py-0 text-[12.5px]"
              >
                <option value="All">{t('loadsMarketplace:filters.allSources')}</option>
                <option value="ShipperLoad">{t('loadsMarketplace:sources.ShipperLoad')}</option>
                <option value="Outbound">{t('loadsMarketplace:sources.Outbound')}</option>
              </select>

              <select
                aria-label={t('loadsMarketplace:filters.pricingMode')}
                value={pricingFilter}
                onChange={(e) => {
                  setPricingFilter(e.target.value);
                  setPage(1);
                }}
                className="admin-input h-9 min-h-[36px] w-auto py-0 text-[12.5px]"
              >
                <option value="All">{t('loadsMarketplace:filters.allPricingModes')}</option>
                <option value="OpenBidding">{t('loadsMarketplace:pricingModes.OpenBidding')}</option>
                <option value="FixedPriceInstantBook">{t('loadsMarketplace:pricingModes.FixedPriceInstantBook')}</option>
              </select>

              <select
                aria-label={t('loadsMarketplace:filters.holdFilter')}
                value={holdFilter}
                onChange={(e) => {
                  setHoldFilter(e.target.value);
                  setPage(1);
                }}
                className="admin-input h-9 min-h-[36px] w-auto py-0 text-[12.5px]"
              >
                <option value="All">{t('loadsMarketplace:filters.allHolds')}</option>
                <option value="Any">{t('loadsMarketplace:filters.anyHold')}</option>
                <option value="Operational">{t('loadsMarketplace:holdCategories.Operational')}</option>
                <option value="Financial">{t('loadsMarketplace:holdCategories.Financial')}</option>
                <option value="Compliance_CR">{t('loadsMarketplace:holdCategories.Compliance_CR')}</option>
              </select>

              <button
                type="button"
                aria-pressed={restrictedOnly}
                onClick={() => {
                  setRestrictedOnly((prev) => !prev);
                  setPage(1);
                }}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border px-3 text-[12.5px] font-semibold transition ${
                  restrictedOnly
                    ? 'border-danger-border bg-danger-soft text-danger-strong'
                    : 'border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink'
                }`}
              >
                <AppIcon name="shieldWarning" size="xs" />
                <span>{t('loadsMarketplace:filters.restrictedOnly')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Full-Width Data Table */}
        <LoadsMarketplaceTable
          tab={activeTab}
          loads={activeTab === 'loads' ? pagedLoads : filteredLoads}
          reversals={filteredReversals}
          disputes={filteredDisputes}
          paginationMeta={activeTab === 'loads' ? paginationMeta : null}
          loading={loading || (activeTab === 'loads' && loadsLoading)}
          apiUnavailable={apiUnavailable}
          hasActiveFilters={
            filterChip !== 'all' ||
            search.trim() !== '' ||
            currencyFilter !== 'All' ||
            sourceFilter !== 'All' ||
            pricingFilter !== 'All' ||
            holdFilter !== 'All' ||
            restrictedOnly
          }
          decimalsMap={decimalsMap}
          onInspectLoad={(load) => void handleInspectLoad(load)}
          onInspectReversal={(req) => {
            setDrawerError(null);
            setSelectedReversal(req);
          }}
          onInspectDispute={(dispute) => {
            setDrawerError(null);
            setSelectedDispute(dispute);
          }}
          onPageChange={(nextPage) => setPage(nextPage)}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
          onClearFilters={() => {
            setFilterChip('all');
            setSearch('');
            setCurrencyFilter('All');
            setSourceFilter('All');
            setPricingFilter('All');
            setHoldFilter('All');
            setRestrictedOnly(false);
            setPage(1);
          }}
          onRetry={() => void refreshAll()}
        />
      </div>

      <LoadInspectDrawer
        key={selectedLoad ? selectedLoad.loadId : 'ld-closed'}
        load={selectedLoad}
        role={role}
        decimalsMap={decimalsMap}
        busy={drawerBusy}
        serverError={drawerError}
        onPlaceHold={(l, cat, notes) => void handlePlaceHold(l, cat, notes)}
        onLiftHold={(l, hId, ver, notes) =>
          void handleLiftHold(l, hId, ver, notes)
        }
        onCloseCycle={(l, cId, ver, notes) =>
          void handleCloseCycle(l, cId, ver, notes)
        }
        onDisqualifyBid={(l, bId, ver, reason) =>
          void handleDisqualifyBid(l, bId, ver, reason)
        }
        onQuarantineAttachment={(l, aId, reason) =>
          void handleQuarantineAttachment(l, aId, reason)
        }
        onClose={() => {
          setDrawerError(null);
          setSelectedLoad(null);
        }}
      />

      <ReversalInspectDrawer
        key={
          selectedReversal ? selectedReversal.reversalRequestId : 'rv-closed'
        }
        request={selectedReversal}
        role={role}
        decimalsMap={decimalsMap}
        busy={drawerBusy}
        serverError={drawerError}
        onSaveTriage={(req, notes) => void handleSaveTriage(req, notes)}
        onDecideReversal={(req, payload) =>
          void handleDecideReversal(req, payload)
        }
        onClose={() => {
          setDrawerError(null);
          setSelectedReversal(null);
        }}
      />

      <DisputeInspectDrawer
        key={selectedDispute ? selectedDispute.disputeId : 'dp-closed'}
        dispute={selectedDispute}
        role={role}
        decimalsMap={decimalsMap}
        busy={drawerBusy}
        serverError={drawerError}
        onSubmitRecommendation={(d, payload) =>
          void handleSubmitDisputeRecommendation(d, payload)
        }
        onResolveDispute={(d, payload) =>
          void handleResolveDispute(d, payload)
        }
        onClose={() => {
          setDrawerError(null);
          setSelectedDispute(null);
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
