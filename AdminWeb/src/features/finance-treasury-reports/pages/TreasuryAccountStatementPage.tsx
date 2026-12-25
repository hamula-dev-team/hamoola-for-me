import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { getActiveAdminToken } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import {
  FilterChips,
  type FilterChipOption,
} from '../../../shared/components/ui/FilterChips.tsx';
import { ResizableSortableTh } from '../../../shared/components/ui/ResizableSortableTh.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { TableToolbar } from '../../../shared/components/ui/TableToolbar.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import {
  sortTableRows,
  useTablePreferences,
} from '../../../shared/hooks/useTablePreferences.ts';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { currenciesApi } from '../../currencies-pricing/index.ts';
import { ProviderBrandBadge } from '../../finance-providers/index.ts';
import { formatOwnerRoleLabel } from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import { financialReportsApi } from '../api/financialReportsApi.ts';
import { treasuryReportsApi } from '../api/treasuryReportsApi.ts';
import { BankReconciliationModal } from '../components/BankReconciliationModal.tsx';
import {
  formatCleanDateTime,
  formatShortTreasuryName,
  formatTreasuryMoney,
  type TreasuryAccountStatementDto,
} from '../types/treasuryReports.types.ts';
import { downloadUtf8Csv } from '../utils/csvReportExporter.ts';

type MovementFilter = 'All' | 'TopUpInflow' | 'PayoutOutflow' | 'InternalTransfer' | 'TreasuryFunding';

/** Dedicated standalone page showing full running-balance statement for one Hamoola treasury account. */
export function TreasuryAccountStatementPage() {
  const { platformAccountId = '' } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['treasuryReports', 'userAccounts', 'common']);
  const isArabic = i18n.language === 'ar';

  const [movementKind, setMovementKind] = useState<MovementFilter>('All');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);

  const [statement, setStatement] = useState<TreasuryAccountStatementDto | null>(null);
  const [decimalsMap, setDecimalsMap] = useState<Record<string, number>>({
    YER: 0,
    SAR: 2,
    USD: 2,
  });
  const [loading, setLoading] = useState(true);
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [modalBusy, setModalBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();
  const table = useTablePreferences('treasury-account-statement');

  const reloadStatement = async (kind = movementKind) => {
    if (!platformAccountId) return;
    setLoading(true);
    try {
      const [stmt, curList] = await Promise.all([
        treasuryReportsApi.getAccountStatement(platformAccountId, { movementKind: kind }),
        currenciesApi.listCurrencies().catch(() => []),
      ]);
      setStatement(stmt);
      if (Array.isArray(curList) && curList.length > 0) {
        const next: Record<string, number> = { YER: 0, SAR: 2, USD: 2 };
        for (const c of curList) next[c.currencyCode] = c.decimalPlaces;
        setDecimalsMap(next);
      }
    } catch {
      setStatement(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!platformAccountId) return;
    const controller = new AbortController();
    let cancelled = false;
    async function load() {
      try {
        const [stmt, curList] = await Promise.all([
          treasuryReportsApi.getAccountStatement(
            platformAccountId,
            { movementKind },
            controller.signal,
          ),
          currenciesApi.listCurrencies().catch(() => []),
        ]);
        if (cancelled) return;
        setStatement(stmt);
        if (Array.isArray(curList) && curList.length > 0) {
          const next: Record<string, number> = { YER: 0, SAR: 2, USD: 2 };
          for (const c of curList) next[c.currencyCode] = c.decimalPlaces;
          setDecimalsMap(next);
        }
      } catch {
        if (!cancelled) setStatement(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [platformAccountId, movementKind]);

  const handleOpenAttachment = async (url: string) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    const token = getActiveAdminToken();
    const res = await fetch(url, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    window.open(objUrl, '_blank', 'noopener,noreferrer');
  };

  const handleExportCsv = () => {
    if (!statement) return;
    downloadUtf8Csv(
      `hamoola-statement-${statement.account.accountNumberOrIdentifier}.csv`,
      [
        t('treasuryReports:statement.columns.date'),
        t('treasuryReports:statement.columns.kind'),
        t('treasuryReports:statement.columns.counterparty'),
        t('treasuryReports:statement.columns.reference'),
        t('treasuryReports:statement.columns.inflow'),
        t('treasuryReports:statement.columns.outflow'),
        t('treasuryReports:statement.columns.runningBalance'),
      ],
      filteredLines.map((l) => [
        new Date(l.postedAtUtc).toLocaleString(),
        t(`treasuryReports:statement.${l.movementKind}`),
        isArabic ? l.counterpartyNameAr : l.counterpartyNameEn,
        l.externalReference || l.friendlyOperationCode,
        l.direction === 'Inflow' ? l.amount : '',
        l.direction === 'Outflow' ? l.amount : '',
        l.runningBalance,
      ]),
    );
    pushToast('success', t('treasuryReports:toasts.exportedCsv'));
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
      setReconcileOpen(false);
      pushToast(
        snap.reconciliationStatus === 'Matched' ? 'success' : 'warning',
        snap.reconciliationStatus === 'Matched'
          ? t('treasuryReports:toasts.reconcileMatched')
          : t('treasuryReports:toasts.reconcileDiscrepancy'),
      );
      await reloadStatement();
    } catch (err) {
      setModalError(
        err instanceof CatalogApiError && err.message
          ? err.message
          : t('common:errors.unknown'),
      );
    } finally {
      setModalBusy(false);
    }
  };

  const q = deferredSearch.trim().toLowerCase();
  const filteredLines = (statement?.lines ?? []).filter((l) => {
    if (!q) return true;
    return [
      l.counterpartyNameAr,
      l.counterpartyNameEn,
      l.externalReference ?? '',
      l.friendlyOperationCode,
      l.commitReference,
      l.memo ?? '',
    ].some((text) => text.toLowerCase().includes(q));
  });

  const stmtColumns = useMemo(
    () => [
      { key: 'date', label: t('treasuryReports:statement.columns.date'), locked: true },
      { key: 'kind', label: t('treasuryReports:statement.columns.kind') },
      { key: 'counterparty', label: t('treasuryReports:statement.columns.counterparty'), locked: true },
      { key: 'reference', label: t('treasuryReports:statement.columns.reference') },
      { key: 'inflow', label: t('treasuryReports:statement.columns.inflow') },
      { key: 'outflow', label: t('treasuryReports:statement.columns.outflow') },
      { key: 'runningBalance', label: t('treasuryReports:statement.columns.runningBalance') },
      { key: 'attachment', label: t('treasuryReports:statement.columns.attachment'), locked: true },
    ],
    [t],
  );

  const sortedLines = sortTableRows(
    filteredLines,
    table.sortState,
    {
      date: (l) => l.postedAtUtc,
      kind: (l) => t(`treasuryReports:statement.${l.movementKind}`),
      counterparty: (l) => (isArabic ? l.counterpartyNameAr : l.counterpartyNameEn),
      reference: (l) => l.externalReference || l.friendlyOperationCode,
      inflow: (l) => (l.direction === 'Inflow' ? l.amount : 0),
      outflow: (l) => (l.direction === 'Outflow' ? l.amount : 0),
      runningBalance: (l) => l.runningBalance,
    },
    isArabic ? 'ar' : 'en',
  );

  const filterOptions: Array<FilterChipOption<MovementFilter>> = [
    { value: 'All', label: t('treasuryReports:statement.allMovements') },
    { value: 'TopUpInflow', label: t('treasuryReports:statement.TopUpInflow') },
    { value: 'PayoutOutflow', label: t('treasuryReports:statement.PayoutOutflow') },
    { value: 'InternalTransfer', label: t('treasuryReports:statement.InternalTransfer') },
    { value: 'TreasuryFunding', label: t('treasuryReports:statement.TreasuryFunding') },
  ];

  const account = statement?.account;
  const accountTitle = account
    ? formatShortTreasuryName(
        isArabic
          ? account.accountDisplayNameAr
          : account.accountDisplayNameEn,
        isArabic ? account.providerNameAr : account.providerNameEn,
      )
    : t('treasuryReports:statement.pageTitle');

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('treasuryReports:pageTitle'),
        accountTitle,
      ]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
      syncVersionLabel={t('treasuryReports:syncLabel')}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/finance/treasury-reports')}
            className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-bold text-ink-body hover:bg-surface-subtle"
          >
            <AppIcon name="chevronRight" size="xs" flipInRtl />
            <span>{t('treasuryReports:actions.backToTreasury')}</span>
          </button>

          {account && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setReconcileOpen(true);
                }}
                className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[13px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
              >
                <AppIcon name="shieldCheck" size="xs" />
                <span>{t('treasuryReports:actions.reconcileBank')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  void financialReportsApi
                    .downloadTreasuryStatementPdf(account.platformAccountId, {
                      movementKind,
                      lang: isArabic ? 'ar' : 'en',
                    })
                    .then(() =>
                      pushToast('success', isArabic ? 'تم تحميل كشف الحساب PDF.' : 'PDF downloaded.'),
                    )
                    .catch(() =>
                      pushToast('error', isArabic ? 'تعذّر توليد ملف PDF.' : 'PDF download failed.'),
                    );
                }}
                className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
              >
                <AppIcon name="fileText" size="xs" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink-body hover:bg-surface-subtle"
              >
                <AppIcon name="fileText" size="xs" />
                <span>{t('treasuryReports:actions.exportCsv')}</span>
              </button>
            </div>
          )}
        </div>

        {/* Account Hero Summary Card */}
        {loading ? (
          <div className="h-32 animate-pulse rounded-[16px] bg-surface-subtle" />
        ) : !statement || !account ? (
          <EmptyState
            icon="wallet"
            title={t('treasuryReports:empty.noBackendTitle')}
            description={t('treasuryReports:empty.noBackendDesc')}
            actionLabel={t('treasuryReports:actions.backToTreasury')}
            onAction={() => navigate('/finance/treasury-reports')}
          />
        ) : (
          <>
            <section className="admin-surface-card space-y-4 rounded-[16px] border border-line-subtle bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <ProviderBrandBadge
                    providerCode={account.providerCode}
                    category={account.providerCategory}
                    logoUrl={account.providerLogoUrl}
                    alt={accountTitle}
                    size="lg"
                  />
                  <div>
                    <h1 className="text-[19px] font-bold text-ink">{accountTitle}</h1>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span
                        dir="ltr"
                        className="rounded-md border border-line-subtle bg-surface-subtle px-2 py-0.5 font-mono text-[12px] font-bold text-ink-secondary tabular-nums"
                      >
                        {account.accountNumberOrIdentifier}
                      </span>
                      <StatusBadge
                        label={
                          account.lastReconciliationStatus === 'Matched'
                            ? t('treasuryReports:cards.matched100')
                            : account.lastReconciliationStatus === 'Discrepancy'
                              ? t('treasuryReports:reconciliations.discrepancy')
                              : t('treasuryReports:cards.notReconciled')
                        }
                        tone={
                          account.lastReconciliationStatus === 'Matched'
                            ? 'success'
                            : account.lastReconciliationStatus === 'Discrepancy'
                              ? 'warning'
                              : 'neutral'
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                  <p className="text-[11.5px] font-semibold text-ink-muted">
                    {t('treasuryReports:statement.closingBalance')}
                  </p>
                  <p
                    dir="ltr"
                    className={`mt-1 font-mono text-[17px] font-bold tabular-nums ${
                      statement.closingLedgerBalance < 0 ? 'text-danger-strong' : 'text-ink'
                    }`}
                  >
                    {formatTreasuryMoney(statement.closingLedgerBalance, decimalsMap, account.currencyCode)}
                  </p>
                </div>
                <div className="rounded-[12px] border border-success-border bg-success-soft/45 p-3">
                  <p className="text-[11.5px] font-semibold text-ink-secondary">
                    {t('treasuryReports:statement.periodInflow')}
                  </p>
                  <p dir="ltr" className="mt-1 font-mono text-[17px] font-bold text-success-strong tabular-nums">
                    +{formatTreasuryMoney(statement.periodInflowTotal, decimalsMap, account.currencyCode)}
                  </p>
                </div>
                <div className="rounded-[12px] border border-danger-border bg-danger-subtle p-3">
                  <p className="text-[11.5px] font-semibold text-ink-secondary">
                    {t('treasuryReports:statement.periodOutflow')}
                  </p>
                  <p dir="ltr" className="mt-1 font-mono text-[17px] font-bold text-danger-strong tabular-nums">
                    -{formatTreasuryMoney(statement.periodOutflowTotal, decimalsMap, account.currencyCode)}
                  </p>
                </div>
                <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                  <p className="text-[11.5px] font-semibold text-ink-muted">
                    {t('treasuryReports:statement.openingBalance')}
                  </p>
                  <p dir="ltr" className="mt-1 font-mono text-[17px] font-bold text-ink-secondary tabular-nums">
                    {formatTreasuryMoney(statement.openingBalanceBeforePeriod, decimalsMap, account.currencyCode)}
                  </p>
                </div>
              </div>
            </section>

            {/* Filters */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <FilterChips
                options={filterOptions}
                value={movementKind}
                onChange={setMovementKind}
                ariaLabel={t('treasuryReports:statement.filtersAria')}
              />

              <div className="relative w-full lg:w-80">
                <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-ink-faint">
                  <AppIcon name="search" size="xs" />
                </span>
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('treasuryReports:statement.searchPlaceholder')}
                  className="admin-input h-10 min-h-[40px] ps-9 text-[13px]"
                />
              </div>
            </div>

            {/* Running Balance Statement Table */}
            {filteredLines.length === 0 ? (
              <EmptyState
                icon="fileText"
                title={t('treasuryReports:statement.emptyTitle')}
                description={t('treasuryReports:statement.emptyDesc')}
              />
            ) : (
              <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
                <TableToolbar
                  density={table.density}
                  onChangeDensity={table.setDensity}
                  columns={stmtColumns}
                  hiddenColumns={table.hiddenColumns}
                  onToggleColumn={table.toggleColumnVisibility}
                  onShowAllColumns={table.showAllColumns}
                  hasCustomWidths={table.hasCustomWidths}
                  onResetWidths={table.resetColumnWidths}
                  totalCount={sortedLines.length}
                />
                <div className="admin-table-shell max-h-[65vh]">
                  <table className="admin-data-table min-w-[980px]">
                    <thead>
                      <tr>
                        <ResizableSortableTh
                          columnKey="date"
                          label={t('treasuryReports:statement.columns.date')}
                          sortState={table.sortState}
                          onToggleSort={table.toggleSort}
                          width={table.columnWidths.date}
                          onResize={table.setColumnWidth}
                        />
                        {table.isColumnVisible('kind') && (
                          <ResizableSortableTh
                            columnKey="kind"
                            label={t('treasuryReports:statement.columns.kind')}
                            sortState={table.sortState}
                            onToggleSort={table.toggleSort}
                            width={table.columnWidths.kind}
                            onResize={table.setColumnWidth}
                          />
                        )}
                        <ResizableSortableTh
                          columnKey="counterparty"
                          label={t('treasuryReports:statement.columns.counterparty')}
                          sortState={table.sortState}
                          onToggleSort={table.toggleSort}
                          width={table.columnWidths.counterparty}
                          onResize={table.setColumnWidth}
                          align="start"
                        />
                        {table.isColumnVisible('reference') && (
                          <ResizableSortableTh
                            columnKey="reference"
                            label={t('treasuryReports:statement.columns.reference')}
                            sortState={table.sortState}
                            onToggleSort={table.toggleSort}
                            width={table.columnWidths.reference}
                            onResize={table.setColumnWidth}
                          />
                        )}
                        {table.isColumnVisible('inflow') && (
                          <ResizableSortableTh
                            columnKey="inflow"
                            label={t('treasuryReports:statement.columns.inflow')}
                            sortState={table.sortState}
                            onToggleSort={table.toggleSort}
                            width={table.columnWidths.inflow}
                            onResize={table.setColumnWidth}
                          />
                        )}
                        {table.isColumnVisible('outflow') && (
                          <ResizableSortableTh
                            columnKey="outflow"
                            label={t('treasuryReports:statement.columns.outflow')}
                            sortState={table.sortState}
                            onToggleSort={table.toggleSort}
                            width={table.columnWidths.outflow}
                            onResize={table.setColumnWidth}
                          />
                        )}
                        {table.isColumnVisible('runningBalance') && (
                          <ResizableSortableTh
                            columnKey="runningBalance"
                            label={t('treasuryReports:statement.columns.runningBalance')}
                            sortState={table.sortState}
                            onToggleSort={table.toggleSort}
                            width={table.columnWidths.runningBalance}
                            onResize={table.setColumnWidth}
                          />
                        )}
                        <th scope="col" className="col-sticky-end">
                          {t('treasuryReports:statement.columns.attachment')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedLines.map((line) => {
                        const isIn = line.direction === 'Inflow';
                        const tone =
                          line.movementKind === 'TopUpInflow'
                            ? 'success'
                            : line.movementKind === 'PayoutOutflow'
                              ? 'info'
                              : line.movementKind === 'InternalTransfer'
                                ? 'warning'
                                : 'neutral';
                        return (
                          <tr key={line.ledgerEntryId}>
                            <td dir="ltr" className="font-mono text-[12px] text-ink-muted tabular-nums whitespace-nowrap">
                              {formatCleanDateTime(line.postedAtUtc)}
                            </td>
                            {table.isColumnVisible('kind') && (
                              <td>
                                <StatusBadge
                                  label={t(`treasuryReports:statement.${line.movementKind}`)}
                                  tone={tone}
                                />
                              </td>
                            )}
                            <td className="col-start">
                              <p className="text-[13px] font-bold text-ink">
                                {isArabic ? line.counterpartyNameAr : line.counterpartyNameEn}
                              </p>
                              {line.counterpartyRoleLabel && (
                                <p className="text-[11.5px] text-ink-muted">
                                  {formatOwnerRoleLabel(line.counterpartyRoleLabel, t)}
                                </p>
                              )}
                            </td>
                            {table.isColumnVisible('reference') && (
                              <td dir="ltr" className="font-mono text-[12px] font-semibold text-ink-secondary tabular-nums whitespace-nowrap">
                                {line.externalReference || line.friendlyOperationCode}
                              </td>
                            )}
                            {table.isColumnVisible('inflow') && (
                              <td dir="ltr" className="font-mono text-[13px] font-bold text-success-strong tabular-nums whitespace-nowrap">
                                {isIn
                                  ? `+${formatTreasuryMoney(line.amount, decimalsMap, line.currencyCode)}`
                                  : '—'}
                              </td>
                            )}
                            {table.isColumnVisible('outflow') && (
                              <td dir="ltr" className="font-mono text-[13px] font-bold text-danger-strong tabular-nums whitespace-nowrap">
                                {!isIn
                                  ? `-${formatTreasuryMoney(line.amount, decimalsMap, line.currencyCode)}`
                                  : '—'}
                              </td>
                            )}
                            {table.isColumnVisible('runningBalance') && (
                              <td
                                dir="ltr"
                                className={`font-mono text-[13.5px] font-bold tabular-nums whitespace-nowrap ${
                                  line.runningBalance < 0 ? 'text-danger-strong' : 'text-ink'
                                }`}
                              >
                                {formatTreasuryMoney(line.runningBalance, decimalsMap, line.currencyCode)}
                              </td>
                            )}
                            <td className="col-sticky-end">
                              {line.receiptPreviewUrl ? (
                                <button
                                  type="button"
                                  onClick={() => void handleOpenAttachment(line.receiptPreviewUrl!)}
                                  className="admin-btn-press inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 text-[11.5px] font-bold text-ink-body hover:bg-surface-subtle"
                                >
                                  <AppIcon name="eye" size="xs" />
                                  <span>
                                    {line.movementKind === 'PayoutOutflow'
                                      ? t('treasuryReports:actions.viewVoucher')
                                      : t('treasuryReports:actions.viewReceipt')}
                                  </span>
                                </button>
                              ) : (
                                <span className="text-ink-muted">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <BankReconciliationModal
        key={reconcileOpen && account ? account.platformAccountId : 'rec-stmt-closed'}
        account={reconcileOpen && account ? account : null}
        decimalsMap={decimalsMap}
        busy={modalBusy}
        serverError={modalError}
        onSubmit={(payload) => void handleSaveReconciliation(payload)}
        onClose={() => {
          setModalError(null);
          setReconcileOpen(false);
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
