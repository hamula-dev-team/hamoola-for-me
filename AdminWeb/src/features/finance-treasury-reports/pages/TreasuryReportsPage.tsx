import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { currenciesApi } from '../../currencies-pricing/index.ts';
import { treasuryReportsApi } from '../api/treasuryReportsApi.ts';
import { BankReconciliationModal } from '../components/BankReconciliationModal.tsx';
import { CashflowAndRevenueReportView } from '../components/CashflowAndRevenueReportView.tsx';
import { ReconciliationLogTable } from '../components/ReconciliationLogTable.tsx';
import { SettlementsAndEscrowReportView } from '../components/SettlementsAndEscrowReportView.tsx';
import { TreasuryAccountsCardsGrid } from '../components/TreasuryAccountsCardsGrid.tsx';
import { TreasuryAccountsTable } from '../components/TreasuryAccountsTable.tsx';
import { TreasuryFundingModal } from '../components/TreasuryFundingModal.tsx';
import { TreasuryTransferModal } from '../components/TreasuryTransferModal.tsx';
import { TrialBalanceReportView } from '../components/TrialBalanceReportView.tsx';
import { UserStatementBuilderView } from '../components/UserStatementBuilderView.tsx';
import {
  formatTreasuryMoney,
  type FinancialAnalyticsReportDto,
  type TreasuryAccountMonitorDto,
  type TreasuryCurrencyOverviewDto,
  type TreasuryPeriodKey,
  type TreasuryReconciliationSnapshotDto,
  type TreasuryTabKey,
  type TreasuryViewMode,
} from '../types/treasuryReports.types.ts';
import { downloadUtf8Csv } from '../utils/csvReportExporter.ts';

const CURRENCIES = ['YER', 'SAR', 'USD'] as const;
const TABS: readonly TreasuryTabKey[] = [
  'accounts',
  'userStatements',
  'trialBalance',
  'settlements',
  'reports',
  'reconciliations',
] as const;

function resolvePeriodRange(period: TreasuryPeriodKey): { fromUtc: string; toUtc: string } {
  const now = new Date();
  const days = period === '7d' ? 7 : period === '90d' ? 90 : 30;
  const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return { fromUtc: from.toISOString(), toUtc: now.toISOString() };
}

/** Command Center: Hamoola Treasury Monitoring, Solvency, Inter-Account Transfers, Reconciliation & Financial Reports. */
export function TreasuryReportsPage() {
  const { t, i18n } = useTranslation(['treasuryReports', 'common']);
  const navigate = useNavigate();
  const { currentStaff } = useAdminStore();
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const isArabic = i18n.language === 'ar';

  const [currencyCode, setCurrencyCode] = useState<(typeof CURRENCIES)[number]>('YER');
  const [activeTab, setActiveTab] = useState<TreasuryTabKey>('accounts');
  const [viewMode, setViewMode] = useState<TreasuryViewMode>('cards');
  const [period, setPeriod] = useState<TreasuryPeriodKey>('30d');

  const [overview, setOverview] = useState<TreasuryCurrencyOverviewDto | null>(null);
  const [report, setReport] = useState<FinancialAnalyticsReportDto | null>(null);
  const [snapshots, setSnapshots] = useState<TreasuryReconciliationSnapshotDto[]>([]);
  const [decimalsMap, setDecimalsMap] = useState<Record<string, number>>({
    YER: 0,
    SAR: 2,
    USD: 2,
  });

  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);

  const [transferOpen, setTransferOpen] = useState(false);
  const [fundingOpen, setFundingOpen] = useState(false);
  const [reconcileTarget, setReconcileTarget] = useState<TreasuryAccountMonitorDto | null>(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const reloadAll = async (curr = currencyCode, per = period) => {
    setLoading(true);
    const { fromUtc, toUtc } = resolvePeriodRange(per);
    const [ovRes, repRes, snRes, curRes] = await Promise.allSettled([
      treasuryReportsApi.getOverview(curr),
      treasuryReportsApi.getCashflowReport(curr, fromUtc, toUtc),
      treasuryReportsApi.listReconciliations(curr),
      currenciesApi.listCurrencies(),
    ]);

    setOverview(ovRes.status === 'fulfilled' ? ovRes.value : null);
    setReport(repRes.status === 'fulfilled' ? repRes.value : null);
    setSnapshots(snRes.status === 'fulfilled' ? snRes.value : []);

    if (curRes.status === 'fulfilled') {
      const map: Record<string, number> = { YER: 0, SAR: 2, USD: 2 };
      for (const c of curRes.value) map[c.currencyCode] = c.decimalPlaces;
      setDecimalsMap(map);
    }

    setApiUnavailable(ovRes.status === 'rejected');
    setLoading(false);
  };

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    async function load() {
      const { fromUtc, toUtc } = resolvePeriodRange(period);
      const [ovRes, repRes, snRes, curRes] = await Promise.allSettled([
        treasuryReportsApi.getOverview(currencyCode, controller.signal),
        treasuryReportsApi.getCashflowReport(currencyCode, fromUtc, toUtc, controller.signal),
        treasuryReportsApi.listReconciliations(currencyCode, undefined, controller.signal),
        currenciesApi.listCurrencies(),
      ]);
      if (cancelled) return;
      setOverview(ovRes.status === 'fulfilled' ? ovRes.value : null);
      setReport(repRes.status === 'fulfilled' ? repRes.value : null);
      setSnapshots(snRes.status === 'fulfilled' ? snRes.value : []);
      if (curRes.status === 'fulfilled') {
        const map: Record<string, number> = { YER: 0, SAR: 2, USD: 2 };
        for (const c of curRes.value) map[c.currencyCode] = c.decimalPlaces;
        setDecimalsMap(map);
      }
      setApiUnavailable(ovRes.status === 'rejected');
      setLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [currencyCode, period]);

  const handleApiError = (err: unknown) => {
    if (err instanceof CatalogApiError && err.message) {
      setModalError(err.message);
      return;
    }
    setModalError(t('common:errors.unknown'));
  };

  const handleExportCsv = () => {
    const accounts = overview?.accounts ?? [];
    downloadUtf8Csv(
      `hamoola-treasury-${currencyCode}-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        t('treasuryReports:table.account'),
        t('treasuryReports:table.identifier'),
        t('treasuryReports:table.currentBalance'),
        t('treasuryReports:table.inflow'),
        t('treasuryReports:table.outflow'),
        t('treasuryReports:table.lastAudit'),
      ],
      accounts.map((a) => [
        isArabic ? a.accountDisplayNameAr : a.accountDisplayNameEn,
        a.accountNumberOrIdentifier,
        a.currentLedgerBalance,
        a.totalInflowAmount,
        a.totalOutflowAmount,
        a.lastReconciliationStatus ?? t('treasuryReports:cards.notReconciled'),
      ]),
    );
    pushToast('success', t('treasuryReports:toasts.exportedCsv'));
  };

  const handleSubmitTransfer = async (payload: {
    sourcePlatformAccountId: string;
    destinationPlatformAccountId: string;
    amount: number;
    transferFeeAmount: number;
    externalReference: string;
    notes: string;
  }) => {
    setModalBusy(true);
    setModalError(null);
    try {
      await treasuryReportsApi.postInternalTransfer(payload);
      setTransferOpen(false);
      pushToast('success', t('treasuryReports:toasts.transferSuccess'));
      await reloadAll();
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleSubmitFunding = async (payload: {
    targetPlatformAccountId: string;
    amount: number;
    externalReference: string;
    notes: string;
  }) => {
    setModalBusy(true);
    setModalError(null);
    try {
      await treasuryReportsApi.postTreasuryFunding(payload);
      setFundingOpen(false);
      pushToast('success', t('treasuryReports:toasts.fundingSuccess'));
      await reloadAll();
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const handleSaveReconciliation = async (payload: {
    platformAccountId: string;
    actualReportedBalance: number;
    statementReference?: string;
    notes?: string;
  }) => {
    setModalBusy(true);
    setModalError(null);
    try {
      const snap = await treasuryReportsApi.recordReconciliation(payload);
      setReconcileTarget(null);
      pushToast(
        snap.reconciliationStatus === 'Matched' ? 'success' : 'warning',
        snap.reconciliationStatus === 'Matched'
          ? t('treasuryReports:toasts.reconcileMatched')
          : t('treasuryReports:toasts.reconcileDiscrepancy'),
      );
      await reloadAll();
    } catch (err) {
      handleApiError(err);
    } finally {
      setModalBusy(false);
    }
  };

  const accounts = overview?.accounts ?? [];

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('treasuryReports:pageTitle'),
      ]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
      syncVersionLabel={t('treasuryReports:syncLabel')}
    >
      <div className="space-y-6">
        {/* Header & Action Bar */}
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[22px] font-bold tracking-tight text-ink sm:text-[24px]">
              {t('treasuryReports:pageTitle')}
            </h1>

            <div
              role="group"
              aria-label={t('treasuryReports:currencyLabel')}
              className="inline-flex rounded-[11px] border border-line-subtle bg-surface p-1"
            >
              {CURRENCIES.map((code) => {
                const active = currencyCode === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCurrencyCode(code)}
                    title={t(`treasuryReports:currencies.${code}`)}
                    className={`cursor-pointer rounded-[8px] px-3 py-1.5 font-mono text-[12.5px] font-bold transition ${
                      active
                        ? 'bg-primary text-on-accent shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setModalError(null);
                setTransferOpen(true);
              }}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('treasuryReports:actions.transferBetweenAccounts')}</span>
            </button>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setFundingOpen(true);
                }}
                className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-copper-border bg-copper-soft px-3.5 text-[13px] font-bold text-copper hover:border-copper"
              >
                <AppIcon name="plus" size="xs" />
                <span>{t('treasuryReports:actions.fundTreasury')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-semibold text-ink-body hover:bg-surface-subtle print:hidden"
            >
              <AppIcon name="fileText" size="xs" />
              <span>{t('treasuryReports:actions.exportCsv')}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-semibold text-ink-body hover:bg-surface-subtle print:hidden"
            >
              <AppIcon name="externalLink" size="xs" />
              <span>{t('treasuryReports:actions.printReport')}</span>
            </button>
          </div>
        </div>

        {/* 4 Solvency KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label={t('treasuryReports:kpi.totalLiquidity')}
            value={
              overview
                ? formatTreasuryMoney(overview.totalTreasuryLiquidity, decimalsMap, currencyCode)
                : '—'
            }
            subtitle={
              overview
                ? t('treasuryReports:kpi.totalLiquiditySub', {
                    banks: overview.banksLiquidity.toLocaleString('en-US'),
                    others: (overview.eWalletsLiquidity + overview.remittanceLiquidity).toLocaleString('en-US'),
                  })
                : undefined
            }
            icon="wallet"
            tone="indigo"
            loading={loading}
            active={activeTab === 'accounts'}
            onClick={() => setActiveTab('accounts')}
          />

          <KpiCard
            label={t('treasuryReports:kpi.customerLiabilities')}
            value={
              overview
                ? formatTreasuryMoney(overview.totalCustomerLiabilities, decimalsMap, currencyCode)
                : '—'
            }
            subtitle={
              overview
                ? t('treasuryReports:kpi.customerLiabilitiesSub', {
                    avail: overview.totalCustomerAvailableWallets.toLocaleString('en-US'),
                    held: overview.totalCustomerHeldBalances.toLocaleString('en-US'),
                  })
                : undefined
            }
            icon="users"
            tone="copper"
            loading={loading}
            onClick={() => setActiveTab('reports')}
          />

          <KpiCard
            label={t('treasuryReports:kpi.earnedRevenue')}
            value={
              overview
                ? formatTreasuryMoney(overview.earnedPlatformRevenue, decimalsMap, currencyCode)
                : '—'
            }
            subtitle={t('treasuryReports:kpi.earnedRevenueSub')}
            icon="coins"
            tone="emerald"
            loading={loading}
            active={activeTab === 'reports'}
            onClick={() => setActiveTab('reports')}
          />

          <KpiCard
            label={t('treasuryReports:kpi.coverageRatio')}
            value={overview ? `${overview.coveragePercent}%` : '—'}
            subtitle={
              overview
                ? overview.negativeAccountsCount > 0
                  ? t('treasuryReports:kpi.negativeAlert', {
                      count: overview.negativeAccountsCount,
                    })
                  : overview.netSurplusOrDeficit >= 0
                    ? t('treasuryReports:kpi.coverageSurplus', {
                        amount: `\u2066${formatTreasuryMoney(overview.netSurplusOrDeficit, decimalsMap, currencyCode)}\u2069`,
                      })
                    : t('treasuryReports:kpi.coverageDeficit', {
                        amount: `\u2066${formatTreasuryMoney(overview.netSurplusOrDeficit, decimalsMap, currencyCode)}\u2069`,
                      })
                : undefined
            }
            icon="shieldCheck"
            tone={
              overview?.solvencyStatus === 'NegativeAccountAlert'
                ? 'amber'
                : overview?.solvencyStatus === 'NeedsFunding'
                  ? 'copper'
                  : 'emerald'
            }
            loading={loading}
            active={activeTab === 'reconciliations'}
            onClick={() => setActiveTab('reconciliations')}
          />
        </section>

        {/* Underline Tabs + Cards/Table Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line">
          <nav className="flex flex-wrap gap-1 sm:gap-2">
            {TABS.map((tabKey) => {
              const selected = activeTab === tabKey;
              const badge =
                tabKey === 'accounts'
                  ? accounts.length
                  : tabKey === 'reconciliations'
                    ? snapshots.length
                    : undefined;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`relative inline-flex cursor-pointer items-center gap-2 px-4 py-3 text-[13.5px] font-bold transition ${
                    selected
                      ? 'text-primary-text after:absolute after:inset-x-2 after:bottom-0 after:h-[2.5px] after:rounded-full after:bg-primary'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span>{t(`treasuryReports:tabs.${tabKey}`)}</span>
                  {typeof badge === 'number' && (
                    <span
                      dir="ltr"
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        selected
                          ? 'bg-primary-soft text-primary-text'
                          : 'bg-canvas text-ink-muted'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {activeTab === 'accounts' && (
            <div className="mb-2 inline-flex h-9 items-center rounded-[10px] border border-line-subtle bg-surface p-0.5 print:hidden">
              {(['cards', 'table'] as const).map((mode) => {
                const active = viewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setViewMode(mode)}
                    className={`inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-[7px] px-3 text-[12px] font-bold transition ${
                      active
                        ? 'bg-primary text-on-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <AppIcon name={mode === 'cards' ? 'dashboard' : 'fileText'} size="xs" />
                    <span>{t(`treasuryReports:viewModes.${mode}`)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Tab Content */}
        {activeTab === 'accounts' &&
          (viewMode === 'cards' ? (
            <TreasuryAccountsCardsGrid
              accounts={accounts}
              loading={loading}
              apiUnavailable={apiUnavailable}
              decimalsMap={decimalsMap}
              onOpenStatement={(acc) =>
                navigate(`/finance/treasury-reports/accounts/${acc.platformAccountId}`)
              }
              onOpenReconcile={(acc) => {
                setModalError(null);
                setReconcileTarget(acc);
              }}
              onRetry={() => void reloadAll()}
            />
          ) : (
            <TreasuryAccountsTable
              accounts={accounts}
              loading={loading}
              apiUnavailable={apiUnavailable}
              decimalsMap={decimalsMap}
              onOpenStatement={(acc) =>
                navigate(`/finance/treasury-reports/accounts/${acc.platformAccountId}`)
              }
              onOpenReconcile={(acc) => {
                setModalError(null);
                setReconcileTarget(acc);
              }}
              onRetry={() => void reloadAll()}
            />
          ))}

        {activeTab === 'userStatements' && (
          <UserStatementBuilderView
            currencyCode={currencyCode}
            decimalsMap={decimalsMap}
            onNotify={(tone, msg) => pushToast(tone, msg)}
          />
        )}

        {activeTab === 'trialBalance' && (
          <TrialBalanceReportView
            decimalsMap={decimalsMap}
            onNotify={(tone, msg) => pushToast(tone, msg)}
          />
        )}

        {activeTab === 'settlements' && (
          <SettlementsAndEscrowReportView
            currencyCode={currencyCode}
            decimalsMap={decimalsMap}
            onNotify={(tone, msg) => pushToast(tone, msg)}
          />
        )}

        {activeTab === 'reports' && (
          <CashflowAndRevenueReportView
            report={report}
            loading={loading}
            period={period}
            decimalsMap={decimalsMap}
            onChangePeriod={(next) => setPeriod(next)}
          />
        )}

        {activeTab === 'reconciliations' && (
          <ReconciliationLogTable
            snapshots={snapshots}
            loading={loading}
            decimalsMap={decimalsMap}
          />
        )}
      </div>

      {/* Zero-Scroll Centered Modals */}
      <TreasuryTransferModal
        key={transferOpen ? `trn-${currencyCode}` : 'trn-closed'}
        open={transferOpen}
        currencyCode={currencyCode}
        accounts={accounts}
        decimalsMap={decimalsMap}
        busy={modalBusy}
        serverError={modalError}
        onSubmit={(payload) => void handleSubmitTransfer(payload)}
        onClose={() => {
          setModalError(null);
          setTransferOpen(false);
        }}
      />

      <TreasuryFundingModal
        key={fundingOpen ? `fnd-${currencyCode}` : 'fnd-closed'}
        open={fundingOpen}
        currencyCode={currencyCode}
        accounts={accounts}
        decimalsMap={decimalsMap}
        busy={modalBusy}
        serverError={modalError}
        onSubmit={(payload) => void handleSubmitFunding(payload)}
        onClose={() => {
          setModalError(null);
          setFundingOpen(false);
        }}
      />

      <BankReconciliationModal
        key={reconcileTarget ? reconcileTarget.platformAccountId : 'rec-closed'}
        account={reconcileTarget}
        decimalsMap={decimalsMap}
        busy={modalBusy}
        serverError={modalError}
        onSubmit={(payload) => void handleSaveReconciliation(payload)}
        onClose={() => {
          setModalError(null);
          setReconcileTarget(null);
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
