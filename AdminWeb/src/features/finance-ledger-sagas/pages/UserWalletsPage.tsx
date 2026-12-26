import { useDeferredValue, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CatalogApiError, type PaginationMeta } from '../../../shared/api/httpClient.ts';
import { useAdminSession } from '../../../shared/auth/adminSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import {
  FilterChips,
  type FilterChipOption,
} from '../../../shared/components/ui/FilterChips.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import {
  StatusBadge,
  type StatusBadgeTone,
} from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { currenciesApi } from '../../currencies-pricing/index.ts';
import { financialReportsApi } from '../../finance-treasury-reports/api/financialReportsApi.ts';
import {
  OWNER_ROLE_FILTER_KEYS,
  extractNameInitials,
  formatOwnerRoleLabel,
  type OwnerRoleGroup,
} from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import { ledgerSagasApi } from '../api/ledgerSagasApi.ts';
import { WalletGovernanceModal } from '../components/WalletGovernanceModal.tsx';
import {
  formatMoney,
  type LedgerViewMode,
  type WalletCurrencySummaryDto,
  type WalletReconciliationResultDto,
  type WalletRecordDto,
  type WalletStatus,
} from '../types/ledgerSagas.types.ts';

type StatusFilter = '' | WalletStatus;

const PAGE_SIZE = 18;
const CURRENCIES = ['ALL', 'YER', 'SAR', 'USD'] as const;

function resolveWalletTone(status: WalletStatus): StatusBadgeTone {
  switch (status) {
    case 'Active':
      return 'success';
    case 'Frozen':
      return 'warning';
    case 'Closed':
      return 'neutral';
  }
}

/** Standalone AdminWeb screen for managing all customer wallets & balances across role segments and currencies. */
export function UserWalletsPage() {
  const { t, i18n } = useTranslation(['ledgerSagas', 'userAccounts', 'common']);
  const lang: 'ar' | 'en' = i18n.language === 'en' ? 'en' : 'ar';
  const { role } = useAdminSession();
  const isSuperAdmin = role === 'SuperAdmin';

  const [viewMode, setViewMode] = useState<LedgerViewMode>('cards');
  const [roleFilter, setRoleFilter] = useState<OwnerRoleGroup>('ALL');
  const [currencyFilter, setCurrencyFilter] = useState<(typeof CURRENCIES)[number]>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [wallets, setWallets] = useState<WalletRecordDto[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [summaries, setSummaries] = useState<WalletCurrencySummaryDto[]>([]);
  const [decimalsMap, setDecimalsMap] = useState<Record<string, number>>({
    YER: 0,
    SAR: 2,
    USD: 2,
  });

  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);
  const [pdfBusyWalletId, setPdfBusyWalletId] = useState<string | null>(null);

  const [selectedWallet, setSelectedWallet] = useState<WalletRecordDto | null>(null);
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

    async function loadWallets() {
      setLoading(true);
      const [listRes, sumRes, curRes] = await Promise.allSettled([
        ledgerSagasApi.listWalletsPaged(
          {
            roleGroup: roleFilter,
            currencyCode: currencyFilter,
            status: statusFilter,
            search: deferredSearch,
            page,
            pageSize: PAGE_SIZE,
          },
          controller.signal,
        ),
        ledgerSagasApi.getWalletsSummary(controller.signal),
        currenciesApi.listCurrencies(),
      ]);

      if (cancelled) return;

      if (listRes.status === 'fulfilled') {
        setWallets(listRes.value.data);
        setMeta(listRes.value.meta);
        setApiUnavailable(false);
      } else {
        setWallets([]);
        setMeta(null);
        setApiUnavailable(true);
      }

      if (sumRes.status === 'fulfilled') {
        setSummaries(sumRes.value);
      }

      if (curRes.status === 'fulfilled') {
        const nextDecimals: Record<string, number> = { YER: 0, SAR: 2, USD: 2 };
        for (const c of curRes.value) {
          nextDecimals[c.currencyCode] = c.decimalPlaces;
        }
        setDecimalsMap(nextDecimals);
      }

      setLoading(false);
    }

    void loadWallets();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [roleFilter, currencyFilter, statusFilter, deferredSearch, page, reloadNonce]);

  const triggerReload = () => setReloadNonce((n) => n + 1);

  const selectedSummary =
    currencyFilter === 'ALL'
      ? null
      : summaries.find((s) => s.currencyCode === currencyFilter) ?? null;

  const totalWalletsCount = selectedSummary
    ? selectedSummary.totalCount
    : summaries.reduce((acc, s) => acc + s.totalCount, 0);
  const totalActiveCount = selectedSummary
    ? selectedSummary.activeCount
    : summaries.reduce((acc, s) => acc + s.activeCount, 0);
  const totalFrozenCount = selectedSummary
    ? selectedSummary.frozenCount
    : summaries.reduce((acc, s) => acc + s.frozenCount, 0);

  const totalPages = meta ? Math.max(1, Math.ceil(meta.totalCount / meta.pageSize)) : 1;

  const roleOptions: FilterChipOption<OwnerRoleGroup>[] = OWNER_ROLE_FILTER_KEYS.map(
    (key) => ({
      value: key,
      label:
        key === 'ALL'
          ? t('ledgerSagas:filters.all')
          : t(`userAccounts:roles.${key}`),
    }),
  );

  const statusOptions: FilterChipOption<StatusFilter>[] = [
    { value: '', label: t('ledgerSagas:filters.all') },
    { value: 'Active', label: t('ledgerSagas:filters.active') },
    { value: 'Frozen', label: t('ledgerSagas:filters.frozen') },
    { value: 'Closed', label: t('ledgerSagas:filters.closed') },
  ];

  const handleApiError = (err: unknown) => {
    if (err instanceof CatalogApiError) {
      if (err.kind === 'conflict') {
        setSelectedWallet(null);
        setReconcileResult(null);
        pushToast('error', t('ledgerSagas:toasts.conflictReloaded'));
        triggerReload();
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

  const handleReconcile = async (wallet: WalletRecordDto) => {
    setReconciling(true);
    try {
      const result = await ledgerSagasApi.reconcileWallet(wallet.walletId);
      setReconcileResult(result);
    } catch {
      // Keep wallet modal usable
    } finally {
      setReconciling(false);
    }
  };

  const handleInspectWallet = (wallet: WalletRecordDto) => {
    setModalError(null);
    setReconcileResult(null);
    setSelectedWallet(wallet);
    void handleReconcile(wallet);
  };

  const handleDownloadPdf = async (wallet: WalletRecordDto) => {
    setPdfBusyWalletId(wallet.walletId);
    try {
      await financialReportsApi.downloadUserStatementPdf(wallet.ownerAccountId, {
        currencyCode: wallet.currencyCode,
        lang,
      });
      pushToast('success', t('ledgerSagas:walletsPage.pdfDownloaded'));
    } catch {
      pushToast('error', t('ledgerSagas:walletsPage.pdfError'));
    } finally {
      setPdfBusyWalletId(null);
    }
  };

  const handleFreeze = async (wallet: WalletRecordDto, reason: string) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await ledgerSagasApi.freezeWallet(wallet.walletId, {
        concurrencyVersion: wallet.concurrencyVersion,
        reason,
      });
      setSelectedWallet(updated);
      triggerReload();
      pushToast('success', t('ledgerSagas:toasts.walletFrozen'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleUnfreeze = async (wallet: WalletRecordDto, reason: string) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const updated = await ledgerSagasApi.unfreezeWallet(wallet.walletId, {
        concurrencyVersion: wallet.concurrencyVersion,
        reason,
      });
      setSelectedWallet(updated);
      triggerReload();
      pushToast('success', t('ledgerSagas:toasts.walletUnfrozen'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleCloseWallet = async (wallet: WalletRecordDto, reason: string) => {
    setModalBusy(true);
    setModalError(null);
    try {
      await ledgerSagasApi.closeWallet(wallet.walletId, {
        concurrencyVersion: wallet.concurrencyVersion,
        reason,
      });
      setSelectedWallet(null);
      setReconcileResult(null);
      triggerReload();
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
      const updated = await ledgerSagasApi.postWalletAdjustment(wallet.walletId, {
        concurrencyVersion: wallet.concurrencyVersion,
        direction: payload.direction,
        amount: payload.amount,
        reason: payload.reason,
      });
      setSelectedWallet(updated);
      void handleReconcile(updated);
      triggerReload();
      pushToast('success', t('ledgerSagas:toasts.adjustmentPosted'));
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const hasActiveFilters =
    roleFilter !== 'ALL' ||
    currencyFilter !== 'ALL' ||
    statusFilter !== '' ||
    search.trim() !== '';

  const resetAllFilters = () => {
    setRoleFilter('ALL');
    setCurrencyFilter('ALL');
    setStatusFilter('');
    setSearch('');
    setPage(1);
  };

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('ledgerSagas:walletsPage.title'),
      ]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
      syncVersionLabel={t('ledgerSagas:syncLabel')}
    >
      <div className="space-y-5">
        {/* Page Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[22px] font-bold tracking-tight text-ink sm:text-[24px]">
              {t('ledgerSagas:walletsPage.title')}
            </h1>
            {isSuperAdmin && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-copper-border bg-copper-soft px-3 py-1 text-[11.5px] font-bold text-copper">
                <AppIcon name="shieldCheck" size="xs" />
                <span>{t('ledgerSagas:badges.sovereignControl')}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Currency Switcher */}
            <div
              role="group"
              aria-label={t('ledgerSagas:walletsPage.colCurrency')}
              className="inline-flex h-10 items-center rounded-[11px] border border-line-subtle bg-surface p-1"
            >
              {CURRENCIES.map((cur) => {
                const active = currencyFilter === cur;
                return (
                  <button
                    key={cur}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCurrencyFilter(cur);
                      setPage(1);
                    }}
                    className={`inline-flex h-8 cursor-pointer items-center rounded-[8px] px-2.5 text-[12px] font-bold transition ${
                      active
                        ? 'bg-primary text-on-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {cur === 'ALL' ? t('ledgerSagas:filters.all') : cur}
                  </button>
                );
              })}
            </div>

            {/* View Toggle */}
            <div
              role="group"
              aria-label={t('ledgerSagas:walletsPage.title')}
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

            <button
              type="button"
              onClick={triggerReload}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13.5px] font-semibold text-ink-body hover:bg-surface-subtle"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('common:actions.refresh')}</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon="wallet"
            label={t('ledgerSagas:walletsPage.kpiAvailable')}
            value={
              selectedSummary
                ? formatMoney(
                    selectedSummary.totalAvailable,
                    decimalsMap,
                    selectedSummary.currencyCode,
                  )
                : String(totalWalletsCount)
            }
            subtitle={
              selectedSummary
                ? t('ledgerSagas:walletsPage.kpiTotalCountSub', {
                    count: selectedSummary.totalCount,
                  })
                : t('ledgerSagas:walletsPage.kpiAllCurrenciesHint')
            }
            tone="indigo"
          />
          <KpiCard
            icon="shieldCheck"
            label={t('ledgerSagas:walletsPage.kpiHeld')}
            value={
              selectedSummary
                ? formatMoney(
                    selectedSummary.totalHeld,
                    decimalsMap,
                    selectedSummary.currencyCode,
                  )
                : String(summaries.length)
            }
            subtitle={
              selectedSummary
                ? selectedSummary.currencyCode
                : summaries.map((s) => s.currencyCode).join(' • ') || '—'
            }
            tone="copper"
          />
          <KpiCard
            icon="check"
            label={t('ledgerSagas:walletsPage.kpiActive')}
            value={String(totalActiveCount)}
            subtitle={t('ledgerSagas:walletsPage.kpiTotalCountSub', {
              count: totalWalletsCount,
            })}
            tone={totalActiveCount > 0 ? 'emerald' : 'default'}
          />
          <KpiCard
            icon="shieldWarning"
            label={t('ledgerSagas:walletsPage.kpiFrozen')}
            value={String(totalFrozenCount)}
            subtitle={t('ledgerSagas:filters.frozen')}
            tone={totalFrozenCount > 0 ? 'amber' : 'default'}
          />
        </section>

        {/* Filters Toolbar */}
        <section className="admin-surface-card space-y-3 rounded-[16px] border border-line-subtle bg-surface p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <FilterChips
              ariaLabel={t('ledgerSagas:walletsPage.colRole')}
              options={roleOptions}
              value={roleFilter}
              onChange={(next) => {
                setRoleFilter(next);
                setPage(1);
              }}
            />

            <div className="relative w-full lg:max-w-xs">
              <AppIcon
                name="search"
                size="xs"
                className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={t('ledgerSagas:walletsPage.searchPlaceholder')}
                className="admin-input h-10 min-h-[40px] ps-9 pe-3 text-[13px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3">
            <FilterChips
              ariaLabel={t('ledgerSagas:walletsPage.colStatus')}
              options={statusOptions}
              value={statusFilter}
              onChange={(next) => {
                setStatusFilter(next);
                setPage(1);
              }}
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="cursor-pointer text-[12.5px] font-bold text-primary-text hover:underline"
              >
                {t('common:actions.resetFilters')}
              </button>
            )}
          </div>
        </section>

        {/* Content: Cards or Unified Table */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="admin-surface-card h-52 animate-pulse rounded-[16px] border border-line-subtle bg-surface p-4"
              />
            ))}
          </div>
        ) : wallets.length === 0 ? (
          <EmptyState
            icon={apiUnavailable ? 'shieldWarning' : hasActiveFilters ? 'search' : 'wallet'}
            title={
              apiUnavailable
                ? t('ledgerSagas:empty.noBackendTitle')
                : hasActiveFilters
                  ? t('ledgerSagas:empty.noFilterMatchesTitle')
                  : t('ledgerSagas:empty.noWalletsTitle')
            }
            description={
              apiUnavailable
                ? t('ledgerSagas:empty.noBackendDescription')
                : hasActiveFilters
                  ? t('ledgerSagas:empty.noFilterMatchesDescription')
                  : t('ledgerSagas:empty.noWalletsDescription')
            }
            actionLabel={
              hasActiveFilters
                ? t('common:actions.resetFilters')
                : t('common:actions.refresh')
            }
            onAction={hasActiveFilters ? resetAllFilters : triggerReload}
          />
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {wallets.map((w) => {
              const roleLabel = formatOwnerRoleLabel(w.ownerRoleLabel, t);
              const hasHold = w.heldBalance > 0;
              const isFrozen = w.walletStatus === 'Frozen';
              const pdfBusy = pdfBusyWalletId === w.walletId;

              return (
                <article
                  key={w.walletId}
                  className="admin-surface-card flex flex-col justify-between gap-3.5 rounded-[16px] border border-line-subtle bg-surface p-4 transition-colors hover:border-line"
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-primary-border bg-primary-soft text-[13.5px] font-bold text-primary-text">
                        {extractNameInitials(w.ownerDisplayName)}
                      </span>
                      <div className="min-w-0">
                        <h2 className="truncate text-[14.5px] font-bold text-ink">
                          {w.ownerDisplayName}
                        </h2>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full border border-line-subtle bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-ink-secondary">
                            {roleLabel}
                          </span>
                          <span
                            dir="ltr"
                            className="rounded-md bg-primary-soft px-1.5 py-0.5 font-mono text-[11px] font-bold text-primary-text"
                          >
                            {w.currencyCode}
                          </span>
                        </div>
                      </div>
                    </div>

                    <StatusBadge
                      label={t(`ledgerSagas:walletStatuses.${w.walletStatus}`)}
                      tone={resolveWalletTone(w.walletStatus)}
                      showDot={isFrozen}
                    />
                  </div>

                  {/* 3 Balance Boxes: Available, Freight Escrow, Security Deposit */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-[12px] border border-success-border bg-success-soft/45 p-2.5">
                      <p className="truncate text-[11px] font-semibold text-ink-secondary">
                        {t('ledgerSagas:walletsPage.colAvailable')}
                      </p>
                      <p
                        dir="ltr"
                        className="mt-1 font-mono text-[13.5px] font-bold text-ink tabular-nums"
                      >
                        {formatMoney(w.availableBalance, decimalsMap, w.currencyCode)}
                      </p>
                    </div>
                    <div
                      className={`rounded-[12px] border p-2.5 ${
                        hasHold
                          ? 'border-copper-border bg-copper-soft'
                          : 'border-line-subtle bg-surface-subtle'
                      }`}
                    >
                      <p className="truncate text-[11px] font-semibold text-ink-secondary">
                        {t('ledgerSagas:walletsPage.colHeld')}
                      </p>
                      <p
                        dir="ltr"
                        className={`mt-1 font-mono text-[13.5px] font-bold tabular-nums ${
                          hasHold ? 'text-copper' : 'text-ink-secondary'
                        }`}
                      >
                        {formatMoney(w.heldBalance, decimalsMap, w.currencyCode)}
                      </p>
                    </div>
                    <div
                      className={`rounded-[12px] border p-2.5 ${
                        (w.securityDepositShortfallAmount ?? 0) > 0
                          ? 'border-danger-border bg-danger-subtle'
                          : (w.securityDepositLockedAmount ?? 0) > 0
                            ? 'border-warning-border bg-warning-soft'
                            : 'border-line-subtle bg-surface-subtle'
                      }`}
                    >
                      <p className="truncate text-[11px] font-semibold text-ink-secondary">
                        {t('ledgerSagas:walletsPage.colDeposit')}
                      </p>
                      <p
                        dir="ltr"
                        className="mt-1 font-mono text-[13.5px] font-bold text-ink tabular-nums"
                      >
                        {formatMoney(
                          w.securityDepositBalance ?? 0,
                          decimalsMap,
                          w.currencyCode,
                        )}
                      </p>
                      {(w.securityDepositShortfallAmount ?? 0) > 0 && (
                        <p className="mt-0.5 truncate text-[10.5px] font-bold text-danger-strong">
                          {t('ledgerSagas:walletsPage.shortfallTag', {
                            amount: formatMoney(
                              w.securityDepositShortfallAmount ?? 0,
                              decimalsMap,
                              w.currencyCode,
                            ),
                          })}
                        </p>
                      )}
                    </div>
                  </div>

                  {isFrozen && w.freezeReason && (
                    <div className="flex items-center gap-2 rounded-[10px] border border-warning-border bg-warning-soft px-3 py-2 text-[12px] font-semibold text-warning-strong">
                      <AppIcon name="shieldWarning" size="xs" />
                      <span className="truncate">{w.freezeReason}</span>
                    </div>
                  )}

                  {/* Direct Actions */}
                  <div className="space-y-2 border-t border-line-subtle pt-3">
                    <button
                      type="button"
                      onClick={() => handleInspectWallet(w)}
                      className="admin-btn-press inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-primary px-3 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
                    >
                      <AppIcon name="wallet" size="xs" />
                      <span>{t('ledgerSagas:actions.manageWallet')}</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <Link
                        to={`/finance/user-accounts/${encodeURIComponent(w.ownerAccountId)}`}
                        className="admin-btn-press inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 text-[12px] font-bold text-ink-body hover:bg-surface-subtle hover:text-ink"
                      >
                        <AppIcon name="building" size="xs" />
                        <span className="truncate">
                          {t('ledgerSagas:walletsPage.linkedAccountsBtn')}
                        </span>
                      </Link>

                      <button
                        type="button"
                        disabled={pdfBusy}
                        onClick={() => void handleDownloadPdf(w)}
                        className="admin-btn-press inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 text-[12px] font-bold text-ink-body hover:bg-surface-subtle hover:text-ink disabled:opacity-50"
                      >
                        <AppIcon name="fileText" size="xs" />
                        <span className="truncate">
                          {t('ledgerSagas:walletsPage.statementPdfBtn')}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="admin-table-shell">
            <div className="overflow-x-auto">
              <table className="admin-data-table w-full min-w-[920px]">
                <thead>
                  <tr>
                    <th>{t('ledgerSagas:walletsPage.colUser')}</th>
                    <th>{t('ledgerSagas:walletsPage.colRole')}</th>
                    <th>{t('ledgerSagas:walletsPage.colCurrency')}</th>
                    <th>{t('ledgerSagas:walletsPage.colAvailable')}</th>
                    <th>{t('ledgerSagas:walletsPage.colHeld')}</th>
                    <th>{t('ledgerSagas:walletsPage.colDeposit')}</th>
                    <th>{t('ledgerSagas:walletsPage.colStatus')}</th>
                    <th>{t('ledgerSagas:walletsPage.colActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {wallets.map((w) => {
                    const roleLabel = formatOwnerRoleLabel(w.ownerRoleLabel, t);
                    const pdfBusy = pdfBusyWalletId === w.walletId;
                    return (
                      <tr key={w.walletId}>
                        <td className="font-bold text-ink">{w.ownerDisplayName}</td>
                        <td>{roleLabel}</td>
                        <td>
                          <span
                            dir="ltr"
                            className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-[11.5px] font-bold text-primary-text"
                          >
                            {w.currencyCode}
                          </span>
                        </td>
                        <td>
                          <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                            {formatMoney(w.availableBalance, decimalsMap, w.currencyCode)}
                          </span>
                        </td>
                        <td>
                          <span
                            dir="ltr"
                            className={`font-mono font-bold tabular-nums ${
                              w.heldBalance > 0 ? 'text-copper' : 'text-ink-muted'
                            }`}
                          >
                            {formatMoney(w.heldBalance, decimalsMap, w.currencyCode)}
                          </span>
                        </td>
                        <td>
                          <div className="flex flex-col items-center gap-0.5">
                            <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                              {formatMoney(
                                w.securityDepositBalance ?? 0,
                                decimalsMap,
                                w.currencyCode,
                              )}
                            </span>
                            {(w.securityDepositShortfallAmount ?? 0) > 0 && (
                              <span className="text-[10.5px] font-bold text-danger-strong">
                                {t('ledgerSagas:walletsPage.shortfallTag', {
                                  amount: formatMoney(
                                    w.securityDepositShortfallAmount ?? 0,
                                    decimalsMap,
                                    w.currencyCode,
                                  ),
                                })}
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <StatusBadge
                            label={t(`ledgerSagas:walletStatuses.${w.walletStatus}`)}
                            tone={resolveWalletTone(w.walletStatus)}
                            showDot={w.walletStatus === 'Frozen'}
                          />
                        </td>
                        <td>
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleInspectWallet(w)}
                              className="admin-btn-press inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] bg-primary px-2.5 text-[11.5px] font-bold text-on-accent"
                            >
                              <AppIcon name="wallet" size="xs" />
                              <span>{t('ledgerSagas:actions.manageWallet')}</span>
                            </button>
                            <Link
                              to={`/finance/user-accounts/${encodeURIComponent(w.ownerAccountId)}`}
                              title={t('ledgerSagas:walletsPage.linkedAccountsBtn')}
                              className="admin-btn-press inline-flex h-8 items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 text-[11.5px] font-bold text-ink-body hover:bg-surface-subtle"
                            >
                              <AppIcon name="building" size="xs" />
                            </Link>
                            <button
                              type="button"
                              disabled={pdfBusy}
                              title={t('ledgerSagas:walletsPage.statementPdfBtn')}
                              onClick={() => void handleDownloadPdf(w)}
                              className="admin-btn-press inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 text-[11.5px] font-bold text-ink-body hover:bg-surface-subtle disabled:opacity-50"
                            >
                              <AppIcon name="fileText" size="xs" />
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
        )}

        {/* Pagination Bar */}
        {meta && totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line-subtle bg-surface px-4 py-3 text-[13px] font-semibold text-ink-secondary">
            <span>
              {t('ledgerSagas:walletsPage.pageOf', {
                page: meta.page,
                totalPages,
                total: meta.totalCount,
              })}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={meta.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="admin-btn-press inline-flex h-9 cursor-pointer items-center rounded-[9px] border border-line bg-surface px-3 font-bold text-ink disabled:opacity-40"
              >
                {t('ledgerSagas:walletsPage.prevPage')}
              </button>
              <button
                type="button"
                disabled={!meta.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
                className="admin-btn-press inline-flex h-9 cursor-pointer items-center rounded-[9px] border border-line bg-surface px-3 font-bold text-ink disabled:opacity-40"
              >
                {t('ledgerSagas:walletsPage.nextPage')}
              </button>
            </div>
          </div>
        )}
      </div>

      <WalletGovernanceModal
        wallet={selectedWallet}
        isSuperAdmin={isSuperAdmin}
        decimalsMap={decimalsMap}
        busy={modalBusy}
        reconciling={reconciling}
        reconcileResult={reconcileResult}
        serverError={modalError}
        onReconcile={(w) => void handleReconcile(w)}
        onFreeze={(w, r) => void handleFreeze(w, r)}
        onUnfreeze={(w, r) => void handleUnfreeze(w, r)}
        onCloseWallet={(w, r) => void handleCloseWallet(w, r)}
        onPostAdjustment={(w, p) => void handlePostAdjustment(w, p)}
        onClose={() => {
          setSelectedWallet(null);
          setReconcileResult(null);
          setModalError(null);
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
