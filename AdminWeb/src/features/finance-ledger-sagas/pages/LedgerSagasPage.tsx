import { useDeferredValue, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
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
import { ledgerSagasApi } from '../api/ledgerSagasApi.ts';
import { LedgerCommitDetailModal } from '../components/LedgerCommitDetailModal.tsx';
import { LedgerSagasTable } from '../components/LedgerSagasTable.tsx';
import { LedgerWalletsCardsGrid } from '../components/LedgerWalletsCardsGrid.tsx';
import { OutboxRetryModal } from '../components/OutboxRetryModal.tsx';
import { SagaResolutionModal } from '../components/SagaResolutionModal.tsx';
import { WalletGovernanceModal } from '../components/WalletGovernanceModal.tsx';
import {
  formatCommitMovementLabel,
  formatFriendlyOperationCode,
  formatOutboxEventLabel,
  formatSourceOperationLabel,
  type CompensationSagaDto,
  type LedgerCommitDto,
  type LedgerSagasTabKey,
  type LedgerViewMode,
  type OutboxMessageDto,
  type WalletReconciliationResultDto,
  type WalletRecordDto,
} from '../types/ledgerSagas.types.ts';

type LedgerSagasFilterKey =
  | 'all'
  | 'reversed'
  | 'adjustments'
  | 'manualReview'
  | 'retryScheduled'
  | 'completed'
  | 'deadLetter'
  | 'pendingOrRetry'
  | 'published'
  | 'active'
  | 'frozen'
  | 'closed';

const TABS: readonly LedgerSagasTabKey[] = [
  'ledger',
  'wallets',
  'sagas',
  'outbox',
] as const;

/** Screen: Double-Entry Ledger, User Wallets & Reconciliation, Escrow Recoveries & Notifications (FinanceAdmin & SuperAdmin Only). */
export function LedgerSagasPage() {
  const { t, i18n } = useTranslation(['ledgerSagas', 'userAccounts', 'common']);
  const isArabic = i18n.language === 'ar';
  const { currentStaff } = useAdminStore();
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');

  const [activeTab, setActiveTab] = useState<LedgerSagasTabKey>('ledger');
  const [viewMode, setViewMode] = useState<LedgerViewMode>('cards');
  const [filterChip, setFilterChip] = useState<LedgerSagasFilterKey>('all');
  const [roleFilter, setRoleFilter] = useState<OwnerRoleGroup>('ALL');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const [commits, setCommits] = useState<LedgerCommitDto[]>([]);
  const [sagas, setSagas] = useState<CompensationSagaDto[]>([]);
  const [outboxMessages, setOutboxMessages] = useState<OutboxMessageDto[]>([]);
  const [wallets, setWallets] = useState<WalletRecordDto[]>([]);
  const [decimalsMap, setDecimalsMap] = useState<Record<string, number>>({
    YER: 0,
    SAR: 2,
    USD: 2,
  });

  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);

  const [selectedCommit, setSelectedCommit] =
    useState<LedgerCommitDto | null>(null);
  const [selectedSaga, setSelectedSaga] =
    useState<CompensationSagaDto | null>(null);
  const [selectedOutbox, setSelectedOutbox] =
    useState<OutboxMessageDto | null>(null);
  const [selectedWallet, setSelectedWallet] =
    useState<WalletRecordDto | null>(null);

  const [modalBusy, setModalBusy] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [reconcileResult, setReconcileResult] =
    useState<WalletReconciliationResultDto | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    async function loadInitial() {
      const [cRes, sRes, oRes, wRes, curRes] = await Promise.allSettled([
        ledgerSagasApi.listLedgerCommits(controller.signal),
        ledgerSagasApi.listCompensationSagas(controller.signal),
        ledgerSagasApi.listOutboxMessages(controller.signal),
        ledgerSagasApi.listWallets(controller.signal),
        currenciesApi.listCurrencies(),
      ]);
      if (cancelled) return;

      const failedCore =
        cRes.status === 'rejected' &&
        sRes.status === 'rejected' &&
        oRes.status === 'rejected' &&
        wRes.status === 'rejected';

      setCommits(cRes.status === 'fulfilled' ? cRes.value : []);
      setSagas(sRes.status === 'fulfilled' ? sRes.value : []);
      setOutboxMessages(oRes.status === 'fulfilled' ? oRes.value : []);
      setWallets(wRes.status === 'fulfilled' ? wRes.value : []);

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
      cancelled = true;
      controller.abort();
    };
  }, []);

  const refreshAll = async () => {
    setLoading(true);
    const [cRes, sRes, oRes, wRes, curRes] = await Promise.allSettled([
      ledgerSagasApi.listLedgerCommits(),
      ledgerSagasApi.listCompensationSagas(),
      ledgerSagasApi.listOutboxMessages(),
      ledgerSagasApi.listWallets(),
      currenciesApi.listCurrencies(),
    ]);

    const failedCore =
      cRes.status === 'rejected' &&
      sRes.status === 'rejected' &&
      oRes.status === 'rejected' &&
      wRes.status === 'rejected';

    setCommits(cRes.status === 'fulfilled' ? cRes.value : []);
    setSagas(sRes.status === 'fulfilled' ? sRes.value : []);
    setOutboxMessages(oRes.status === 'fulfilled' ? oRes.value : []);
    setWallets(wRes.status === 'fulfilled' ? wRes.value : []);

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
  };

  const handleApiError = (err: unknown) => {
    if (err instanceof CatalogApiError) {
      if (err.kind === 'conflict') {
        setSelectedCommit(null);
        setSelectedSaga(null);
        setSelectedOutbox(null);
        setSelectedWallet(null);
        setReconcileResult(null);
        pushToast('error', t('ledgerSagas:toasts.conflictReloaded'));
        void refreshAll();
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
        setModalError(t('common:errors.http.forbidden'));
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
  const reversedCount = commits.filter(
    (item) =>
      Boolean(item.reversedByLedgerCommitId) ||
      Boolean(item.reversesLedgerCommitId),
  ).length;
  const adjustmentsCount = commits.filter(
    (item) =>
      item.commitType === 'Adjustment' &&
      item.sourceOperationType !== 'DevOpeningBalance',
  ).length;

  const manualReviewSagasCount = sagas.filter(
    (item) => item.sagaStatus === 'ManualReview',
  ).length;
  const retryScheduledSagasCount = sagas.filter(
    (item) => item.sagaStatus === 'RetryScheduled',
  ).length;
  const completedSagasCount = sagas.filter(
    (item) => item.sagaStatus === 'Completed',
  ).length;

  const deadLetterOutboxCount = outboxMessages.filter(
    (item) => item.messageStatus === 'DeadLetter',
  ).length;
  const pendingOutboxCount = outboxMessages.filter(
    (item) =>
      item.messageStatus === 'Pending' ||
      item.messageStatus === 'Publishing' ||
      item.messageStatus === 'RetryScheduled',
  ).length;
  const publishedOutboxCount = outboxMessages.filter(
    (item) => item.messageStatus === 'Published',
  ).length;

  const activeWalletsCount = wallets.filter(
    (item) => item.walletStatus === 'Active',
  ).length;
  const frozenWalletsCount = wallets.filter(
    (item) => item.walletStatus === 'Frozen',
  ).length;
  const closedWalletsCount = wallets.filter(
    (item) => item.walletStatus === 'Closed',
  ).length;

  // Filtering & Search
  const q = deferredSearch.trim().toLowerCase();

  const filteredCommits = commits.filter((item) => {
    if (roleFilter !== 'ALL' && normalizeOwnerRoleGroup(item.affectedOwnerRoleLabel) !== roleFilter) {
      return false;
    }
    if (
      filterChip === 'reversed' &&
      !item.reversedByLedgerCommitId &&
      !item.reversesLedgerCommitId
    ) {
      return false;
    }
    if (
      filterChip === 'adjustments' &&
      (item.commitType !== 'Adjustment' ||
        item.sourceOperationType === 'DevOpeningBalance')
    ) {
      return false;
    }
    if (!q) return true;
    return [
      item.commitReference,
      formatFriendlyOperationCode(
        item.sourceOperationCode,
        item.sourceOperationType,
        item.sourceOperationId,
      ),
      formatCommitMovementLabel(item, t),
      formatSourceOperationLabel(item.sourceOperationType, t),
      item.affectedOwnerDisplayName ?? '',
      item.providerNameAr ?? '',
      item.providerNameEn ?? '',
      item.currencyCode,
      item.createdByActorName ?? '',
      item.notes ?? '',
    ].some((text) => text.toLowerCase().includes(q));
  });

  const filteredSagas = sagas.filter((item) => {
    if (filterChip === 'manualReview' && item.sagaStatus !== 'ManualReview') {
      return false;
    }
    if (
      filterChip === 'retryScheduled' &&
      item.sagaStatus !== 'RetryScheduled' &&
      item.sagaStatus !== 'Queued' &&
      item.sagaStatus !== 'Processing'
    ) {
      return false;
    }
    if (filterChip === 'completed' && item.sagaStatus !== 'Completed') {
      return false;
    }
    if (!q) return true;
    return [
      item.sagaCode ?? '',
      item.compensationSagaId,
      item.loadCode ?? '',
      item.beneficiaryName ?? '',
      item.escalationReasonCode ?? '',
      item.adminResolutionNotes ?? '',
    ].some((text) => text.toLowerCase().includes(q));
  });

  const filteredOutbox = outboxMessages.filter((item) => {
    if (filterChip === 'deadLetter' && item.messageStatus !== 'DeadLetter') {
      return false;
    }
    if (
      filterChip === 'pendingOrRetry' &&
      item.messageStatus !== 'Pending' &&
      item.messageStatus !== 'Publishing' &&
      item.messageStatus !== 'RetryScheduled'
    ) {
      return false;
    }
    if (filterChip === 'published' && item.messageStatus !== 'Published') {
      return false;
    }
    if (!q) return true;
    return [
      formatOutboxEventLabel(item.eventType, t),
      item.destination,
      formatFriendlyOperationCode(
        item.sourceOperationCode,
        item.sourceOperationType,
        item.sourceOperationId,
      ),
      item.lastErrorCode ?? '',
      item.lastErrorMessage ?? '',
    ].some((text) => text.toLowerCase().includes(q));
  });

  const filteredWallets = wallets.filter((item) => {
    if (roleFilter !== 'ALL' && normalizeOwnerRoleGroup(item.ownerRoleLabel) !== roleFilter) {
      return false;
    }
    if (filterChip === 'active' && item.walletStatus !== 'Active') {
      return false;
    }
    if (filterChip === 'frozen' && item.walletStatus !== 'Frozen') {
      return false;
    }
    if (filterChip === 'closed' && item.walletStatus !== 'Closed') {
      return false;
    }
    if (!q) return true;
    return [
      item.ownerDisplayName,
      formatOwnerRoleLabel(item.ownerRoleLabel, t),
      item.currencyCode,
      item.walletId,
      item.freezeReason ?? '',
    ].some((text) => text.toLowerCase().includes(q));
  });

  const filterOptions: FilterChipOption<LedgerSagasFilterKey>[] = (() => {
    switch (activeTab) {
      case 'ledger':
        return [
          {
            value: 'all',
            label: t('ledgerSagas:filters.all'),
            count: commits.length,
          },
          {
            value: 'reversed',
            label: t('ledgerSagas:filters.reversed'),
            count: reversedCount,
          },
          {
            value: 'adjustments',
            label: t('ledgerSagas:filters.adjustments'),
            count: adjustmentsCount,
          },
        ];
      case 'wallets':
        return [
          {
            value: 'all',
            label: t('ledgerSagas:filters.all'),
            count: wallets.length,
          },
          {
            value: 'active',
            label: t('ledgerSagas:filters.active'),
            count: activeWalletsCount,
          },
          {
            value: 'frozen',
            label: t('ledgerSagas:filters.frozen'),
            count: frozenWalletsCount,
          },
          {
            value: 'closed',
            label: t('ledgerSagas:filters.closed'),
            count: closedWalletsCount,
          },
        ];
      case 'sagas':
        return [
          {
            value: 'all',
            label: t('ledgerSagas:filters.all'),
            count: sagas.length,
          },
          {
            value: 'manualReview',
            label: t('ledgerSagas:filters.manualReview'),
            count: manualReviewSagasCount,
          },
          {
            value: 'retryScheduled',
            label: t('ledgerSagas:filters.retryScheduled'),
            count: retryScheduledSagasCount,
          },
          {
            value: 'completed',
            label: t('ledgerSagas:filters.completed'),
            count: completedSagasCount,
          },
        ];
      case 'outbox':
        return [
          {
            value: 'all',
            label: t('ledgerSagas:filters.all'),
            count: outboxMessages.length,
          },
          {
            value: 'deadLetter',
            label: t('ledgerSagas:filters.deadLetter'),
            count: deadLetterOutboxCount,
          },
          {
            value: 'pendingOrRetry',
            label: t('ledgerSagas:filters.pendingOrRetry'),
            count: pendingOutboxCount,
          },
          {
            value: 'published',
            label: t('ledgerSagas:filters.published'),
            count: publishedOutboxCount,
          },
        ];
    }
  })();

  // Modal Lazy Detail Hydration
  const handleInspectCommit = async (commit: LedgerCommitDto) => {
    setModalError(null);
    setSelectedCommit(commit);
    if (commit.entries && commit.entries.length > 0) return;
    try {
      const detailed = await ledgerSagasApi.getLedgerCommitDetails(
        commit.ledgerCommitId,
      );
      setCommits((prev) =>
        prev.map((item) =>
          item.ledgerCommitId === detailed.ledgerCommitId ? detailed : item,
        ),
      );
      setSelectedCommit((curr) =>
        curr?.ledgerCommitId === detailed.ledgerCommitId ? detailed : curr,
      );
    } catch {
      // Keep list projection open when detail endpoint returns empty/unavailable
    }
  };

  const handleInspectSaga = async (saga: CompensationSagaDto) => {
    setModalError(null);
    setSelectedSaga(saga);
    if (saga.attempts && saga.attempts.length > 0) return;
    try {
      const detailed = await ledgerSagasApi.getCompensationSagaDetails(
        saga.compensationSagaId,
      );
      setSagas((prev) =>
        prev.map((item) =>
          item.compensationSagaId === detailed.compensationSagaId
            ? detailed
            : item,
        ),
      );
      setSelectedSaga((curr) =>
        curr?.compensationSagaId === detailed.compensationSagaId
          ? detailed
          : curr,
      );
    } catch {
      // Keep list projection open cleanly
    }
  };

  const handleInspectWallet = (wallet: WalletRecordDto) => {
    setModalError(null);
    setReconcileResult(null);
    setSelectedWallet(wallet);
    void handleReconcileWallet(wallet);
  };

  // Actions
  const handleReverseCommit = async (
    commit: LedgerCommitDto,
    reason: string,
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const createdReversal = await ledgerSagasApi.reverseLedgerCommit(
        commit.ledgerCommitId,
        { reason },
      );
      setSelectedCommit(null);
      pushToast('info', t('ledgerSagas:toasts.commitReversed'));
      if (createdReversal?.ledgerCommitId) {
        await refreshAll();
      }
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleRetrySaga = async (
    saga: CompensationSagaDto,
    payload: { additionalAttempts: number; notes: string },
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await ledgerSagasApi.retryCompensationSaga(
        saga.compensationSagaId,
        {
          concurrencyVersion: saga.concurrencyVersion,
          additionalAttempts: payload.additionalAttempts,
          notes: payload.notes,
        },
      );
      setSagas((prev) =>
        prev.map((item) =>
          item.compensationSagaId === saga.compensationSagaId ? updated : item,
        ),
      );
      setSelectedSaga(null);
      pushToast('success', t('ledgerSagas:toasts.sagaRetried'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleRequeueOutbox = async (
    message: OutboxMessageDto,
    payload: { additionalAttempts: number; reason: string },
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await ledgerSagasApi.requeueOutboxMessage(
        message.outboxMessageId,
        {
          concurrencyVersion: message.concurrencyVersion,
          additionalAttempts: payload.additionalAttempts,
          reason: payload.reason,
        },
      );
      setOutboxMessages((prev) =>
        prev.map((item) =>
          item.outboxMessageId === message.outboxMessageId ? updated : item,
        ),
      );
      setSelectedOutbox(null);
      pushToast('success', t('ledgerSagas:toasts.outboxRequeued'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleReconcileWallet = async (wallet: WalletRecordDto) => {
    setReconciling(true);
    setModalError(null);
    try {
      const result = await ledgerSagasApi.reconcileWallet(wallet.walletId);
      setReconcileResult(result);
    } catch (err) {
      handleApiError(err);
    } finally {
      setReconciling(false);
    }
  };

  const handleFreezeWallet = async (
    wallet: WalletRecordDto,
    reason: string,
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await ledgerSagasApi.freezeWallet(wallet.walletId, {
        concurrencyVersion: wallet.concurrencyVersion,
        reason,
      });
      setWallets((prev) =>
        prev.map((item) =>
          item.walletId === wallet.walletId ? updated : item,
        ),
      );
      setSelectedWallet(updated);
      pushToast('info', t('ledgerSagas:toasts.walletFrozen'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleUnfreezeWallet = async (
    wallet: WalletRecordDto,
    reason: string,
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await ledgerSagasApi.unfreezeWallet(wallet.walletId, {
        concurrencyVersion: wallet.concurrencyVersion,
        reason,
      });
      setWallets((prev) =>
        prev.map((item) =>
          item.walletId === wallet.walletId ? updated : item,
        ),
      );
      setSelectedWallet(updated);
      pushToast('success', t('ledgerSagas:toasts.walletUnfrozen'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleCloseWallet = async (
    wallet: WalletRecordDto,
    reason: string,
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await ledgerSagasApi.closeWallet(wallet.walletId, {
        concurrencyVersion: wallet.concurrencyVersion,
        reason,
      });
      setWallets((prev) =>
        prev.map((item) =>
          item.walletId === wallet.walletId ? updated : item,
        ),
      );
      setSelectedWallet(null);
      setReconcileResult(null);
      pushToast('info', t('ledgerSagas:toasts.walletClosed'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handlePostAdjustment = async (
    wallet: WalletRecordDto,
    payload: { direction: 'Credit' | 'Debit'; amount: number; reason: string },
  ) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await ledgerSagasApi.postWalletAdjustment(
        wallet.walletId,
        {
          concurrencyVersion: wallet.concurrencyVersion,
          direction: payload.direction,
          amount: payload.amount,
          reason: payload.reason,
        },
      );
      setWallets((prev) =>
        prev.map((item) =>
          item.walletId === wallet.walletId ? updated : item,
        ),
      );
      setSelectedWallet(updated);
      void handleReconcileWallet(updated);
      pushToast('success', t('ledgerSagas:toasts.adjustmentPosted'));
      void ledgerSagasApi
        .listLedgerCommits()
        .then((nextCommits) => setCommits(nextCommits))
        .catch(() => {});
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const sharedListProps = {
    tab: activeTab,
    commits: filteredCommits,
    sagas: filteredSagas,
    outboxMessages: filteredOutbox,
    wallets: filteredWallets,
    loading,
    apiUnavailable,
    hasActiveFilters: filterChip !== 'all' || roleFilter !== 'ALL' || search.trim() !== '',
    decimalsMap,
    onInspectCommit: (commit: LedgerCommitDto) =>
      void handleInspectCommit(commit),
    onInspectSaga: (saga: CompensationSagaDto) => void handleInspectSaga(saga),
    onInspectOutbox: (message: OutboxMessageDto) => {
      setModalError(null);
      setSelectedOutbox(message);
    },
    onInspectWallet: handleInspectWallet,
    onClearFilters: () => {
      setFilterChip('all');
      setRoleFilter('ALL');
      setSearch('');
    },
    onRetry: () => void refreshAll(),
  };

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('ledgerSagas:pageTitle'),
      ]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
      syncVersionLabel={t('ledgerSagas:syncLabel')}
    >
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[22px] font-bold tracking-tight text-ink sm:text-[24px]">
              {t('ledgerSagas:pageTitle')}
            </h1>
            {isSuperAdmin && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-copper-border bg-copper-soft px-3 py-1 text-[11.5px] font-bold text-copper">
                <AppIcon name="shieldCheck" size="xs" />
                <span>{t('ledgerSagas:badges.sovereignControl')}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label={t('ledgerSagas:pageTitle')}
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
                    <span>{t(`ledgerSagas:viewModes.${mode}`)}</span>
                  </button>
                );
              })}
            </div>

            <Link
              to="/finance/wallets"
              className="admin-btn-press inline-flex h-10 items-center gap-2 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[13px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
            >
              <AppIcon name="wallet" size="xs" />
              <span>{t('ledgerSagas:walletsPage.goToWallets')}</span>
            </Link>

            <button
              type="button"
              onClick={() => void refreshAll()}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13.5px] font-semibold text-ink-body hover:bg-surface-subtle"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('common:actions.refresh')}</span>
            </button>
          </div>
        </div>

        {/* 4 Interactive KPI Summary Cards */}
        <section
          aria-label={t('ledgerSagas:pageTitle')}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <KpiCard
            label={t('ledgerSagas:kpi.postedCommits')}
            value={commits.length}
            subtitle={t('ledgerSagas:kpi.postedCommitsSub', {
              reversed: reversedCount,
            })}
            icon="fileText"
            tone="indigo"
            loading={loading}
            active={activeTab === 'ledger' && filterChip === 'all'}
            onClick={() => {
              setActiveTab('ledger');
              setFilterChip('all');
            }}
          />

          <KpiCard
            label={t('ledgerSagas:kpi.walletsOverview')}
            value={wallets.length}
            subtitle={t('ledgerSagas:kpi.walletsOverviewSub', {
              active: activeWalletsCount,
              frozen: frozenWalletsCount,
            })}
            icon="wallet"
            tone="emerald"
            loading={loading}
            active={activeTab === 'wallets' && filterChip === 'all'}
            onClick={() => {
              setActiveTab('wallets');
              setFilterChip('all');
            }}
          />

          <KpiCard
            label={t('ledgerSagas:kpi.manualReviewSagas')}
            value={manualReviewSagasCount}
            subtitle={t('ledgerSagas:kpi.manualReviewSagasSub', {
              scheduled: retryScheduledSagasCount,
            })}
            icon="shieldWarning"
            tone="copper"
            loading={loading}
            active={activeTab === 'sagas' && filterChip === 'manualReview'}
            onClick={() => {
              setActiveTab('sagas');
              setFilterChip((prev) =>
                activeTab === 'sagas' && prev === 'manualReview'
                  ? 'all'
                  : 'manualReview',
              );
            }}
          />

          <KpiCard
            label={t('ledgerSagas:kpi.deadLetterOutbox')}
            value={deadLetterOutboxCount}
            subtitle={t('ledgerSagas:kpi.deadLetterOutboxSub', {
              pending: pendingOutboxCount,
            })}
            icon="alertTriangle"
            tone={deadLetterOutboxCount > 0 ? 'amber' : 'default'}
            loading={loading}
            active={activeTab === 'outbox' && filterChip === 'deadLetter'}
            onClick={() => {
              setActiveTab('outbox');
              setFilterChip((prev) =>
                activeTab === 'outbox' && prev === 'deadLetter'
                  ? 'all'
                  : 'deadLetter',
              );
            }}
          />
        </section>

        {/* 4 Underline Tabs */}
        <div className="border-b border-line">
          <nav
            aria-label={t('ledgerSagas:pageTitle')}
            className="flex flex-wrap gap-1 sm:gap-2"
          >
            {TABS.map((tabKey) => {
              const isSelected = activeTab === tabKey;
              const badgeCount = (() => {
                switch (tabKey) {
                  case 'ledger':
                    return commits.length;
                  case 'wallets':
                    return wallets.length;
                  case 'sagas':
                    return manualReviewSagasCount > 0
                      ? manualReviewSagasCount
                      : sagas.length;
                  case 'outbox':
                    return deadLetterOutboxCount > 0
                      ? deadLetterOutboxCount
                      : outboxMessages.length;
                }
              })();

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
                  <span>{t(`ledgerSagas:tabs.${tabKey}`)}</span>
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

        {/* Unified Owner Role Filter Chips (ledger & wallets tabs) */}
        {(activeTab === 'ledger' || activeTab === 'wallets') && (
          <div className="flex flex-wrap items-center gap-1.5">
            {OWNER_ROLE_FILTER_KEYS.map((key) => {
              const active = roleFilter === key;
              const count =
                activeTab === 'wallets'
                  ? key === 'ALL'
                    ? wallets.length
                    : wallets.filter((w) => normalizeOwnerRoleGroup(w.ownerRoleLabel) === key).length
                  : key === 'ALL'
                    ? commits.length
                    : commits.filter((c) => normalizeOwnerRoleGroup(c.affectedOwnerRoleLabel) === key).length;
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
        )}

        {/* Filter Chips + Search Bar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterChips
            options={filterOptions}
            value={filterChip}
            onChange={setFilterChip}
            ariaLabel={t('ledgerSagas:filters.ariaLabel')}
          />

          <div className="relative w-full lg:w-80">
            <label htmlFor="ledger-sagas-search" className="sr-only">
              {t('ledgerSagas:filters.searchPlaceholder')}
            </label>
            <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-ink-faint">
              <AppIcon name="search" size="xs" />
            </span>
            <input
              id="ledger-sagas-search"
              name="ledgerSagasSearch"
              type="search"
              data-shortcut-search="true"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('ledgerSagas:filters.searchPlaceholder')}
              className="admin-input h-10 min-h-[40px] ps-9 text-[13.5px]"
            />
          </div>
        </div>

        {/* Elevated Cards Grid (Default) or Full-Width Operational Table */}
        {viewMode === 'cards' ? (
          <LedgerWalletsCardsGrid {...sharedListProps} />
        ) : (
          <LedgerSagasTable {...sharedListProps} />
        )}
      </div>

      {/* Double-Entry Ledger Commit Inspect & SuperAdmin Counter-Entry Modal */}
      <LedgerCommitDetailModal
        key={selectedCommit ? selectedCommit.ledgerCommitId : 'lc-closed'}
        commit={selectedCommit}
        isSuperAdmin={isSuperAdmin}
        decimalsMap={decimalsMap}
        busy={modalBusy}
        serverError={modalError}
        onReverseCommit={handleReverseCommit}
        onClose={() => {
          setModalError(null);
          setSelectedCommit(null);
        }}
      />

      {/* Escrow Recovery (Saga) Timeline & Manual Retry Modal */}
      <SagaResolutionModal
        key={selectedSaga ? selectedSaga.compensationSagaId : 'sg-closed'}
        saga={selectedSaga}
        decimalsMap={decimalsMap}
        busy={modalBusy}
        serverError={modalError}
        onRetrySaga={handleRetrySaga}
        onClose={() => {
          setModalError(null);
          setSelectedSaga(null);
        }}
      />

      {/* Outbox Notification Inspect & Requeue Modal */}
      <OutboxRetryModal
        key={selectedOutbox ? selectedOutbox.outboxMessageId : 'ob-closed'}
        message={selectedOutbox}
        busy={modalBusy}
        serverError={modalError}
        onRequeue={handleRequeueOutbox}
        onClose={() => {
          setModalError(null);
          setSelectedOutbox(null);
        }}
      />

      {/* Wallet Ledger Reconciliation & Governance Modal */}
      <WalletGovernanceModal
        key={selectedWallet ? selectedWallet.walletId : 'wl-closed'}
        wallet={selectedWallet}
        isSuperAdmin={isSuperAdmin}
        decimalsMap={decimalsMap}
        busy={modalBusy}
        reconciling={reconciling}
        reconcileResult={reconcileResult}
        serverError={modalError}
        onReconcile={(w) => void handleReconcileWallet(w)}
        onFreeze={(w, r) => void handleFreezeWallet(w, r)}
        onUnfreeze={(w, r) => void handleUnfreezeWallet(w, r)}
        onCloseWallet={(w, r) => void handleCloseWallet(w, r)}
        onPostAdjustment={(w, payload) => void handlePostAdjustment(w, payload)}
        onClose={() => {
          setModalError(null);
          setReconcileResult(null);
          setSelectedWallet(null);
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
