import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { ResizableSortableTh } from '../../../shared/components/ui/ResizableSortableTh.tsx';
import {
  SearchableSelect,
  type SearchableSelectItem,
} from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { TableToolbar } from '../../../shared/components/ui/TableToolbar.tsx';
import {
  sortTableRows,
  useTablePreferences,
} from '../../../shared/hooks/useTablePreferences.ts';
import { adminUserAccountsApi } from '../../finance-user-accounts/api/userAccountsApi.ts';
import type { UserFinancialProfileSummaryDto } from '../../finance-user-accounts/types/userAccounts.types.ts';
import {
  OWNER_ROLE_FILTER_KEYS,
  formatOwnerRoleLabel,
  normalizeOwnerRoleGroup,
  type OwnerRoleGroup,
} from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import { financialReportsApi } from '../api/financialReportsApi.ts';
import {
  formatCleanDateTime,
  formatTreasuryMoney,
  type TreasuryPeriodKey,
  type UserAccountStatementDto,
} from '../types/treasuryReports.types.ts';
import { downloadUtf8Csv } from '../utils/csvReportExporter.ts';

export interface UserStatementBuilderViewProps {
  currencyCode: string;
  decimalsMap: Record<string, number>;
  initialOwnerAccountId?: string;
  initialSubAccountId?: string;
  onNotify: (tone: 'success' | 'error', message: string) => void;
}

function resolveRange(period: TreasuryPeriodKey, fromInput: string, toInput: string): { fromUtc?: string; toUtc?: string } {
  const now = new Date();
  if (period === 'all') return {};
  if (period === 'custom') {
    return {
      fromUtc: fromInput ? new Date(`${fromInput}T00:00:00.000Z`).toISOString() : undefined,
      toUtc: toInput ? new Date(`${toInput}T23:59:59.999Z`).toISOString() : undefined,
    };
  }
  const days = period === '7d' ? 7 : period === '90d' ? 90 : 30;
  return {
    fromUtc: new Date(now.getTime() - days * 86400_000).toISOString(),
    toUtc: now.toISOString(),
  };
}

function formatRequestStatusLabel(status: string, isArabic: boolean): string {
  const ar: Record<string, string> = {
    PendingPayment: 'بانتظار التحويل',
    PendingFinanceReview: 'بانتظار المراجعة',
    ApprovedProcessing: 'قيد التنفيذ',
    ApprovedCredited: 'معتمد ومقيّد',
    Disbursed: 'تم الصرف',
    Rejected: 'مرفوض',
    Failed: 'فشل',
    Expired: 'منتهي الصلاحية',
    Cancelled: 'ملغي',
  };
  const en: Record<string, string> = {
    PendingPayment: 'Pending Payment',
    PendingFinanceReview: 'Pending Review',
    ApprovedProcessing: 'Processing',
    ApprovedCredited: 'Approved',
    Disbursed: 'Disbursed',
    Rejected: 'Rejected',
    Failed: 'Failed',
    Expired: 'Expired',
    Cancelled: 'Cancelled',
  };
  return (isArabic ? ar : en)[status] ?? status;
}

/** Clean executive builder for Per-User and Per-Sub-Account (e.g. Jaib only) financial statements + PDF/CSV export. */
export function UserStatementBuilderView({
  currencyCode,
  decimalsMap,
  initialOwnerAccountId = '',
  initialSubAccountId = '',
  onNotify,
}: UserStatementBuilderViewProps) {
  const { t, i18n } = useTranslation(['treasuryReports', 'userAccounts', 'common']);
  const isArabic = i18n.language === 'ar';

  const [profiles, setProfiles] = useState<UserFinancialProfileSummaryDto[]>([]);
  const [roleFilter, setRoleFilter] = useState<OwnerRoleGroup>('ALL');
  const [ownerAccountId, setOwnerAccountId] = useState(initialOwnerAccountId);
  const [subAccountId, setSubAccountId] = useState(initialSubAccountId);
  const [period, setPeriod] = useState<TreasuryPeriodKey>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [includeFullNumbers, setIncludeFullNumbers] = useState(false);

  const [statement, setStatement] = useState<UserAccountStatementDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const table = useTablePreferences('user-statement');

  const statementColumns = useMemo(
    () => [
      { key: 'date', label: isArabic ? 'التاريخ' : 'Date', locked: true },
      { key: 'code', label: isArabic ? 'الرمز' : 'Code' },
      { key: 'description', label: isArabic ? 'البيان' : 'Description', locked: true },
      { key: 'channel', label: isArabic ? 'الحساب / القناة' : 'Account / Channel' },
      { key: 'inflow', label: isArabic ? 'وارد' : 'Inflow' },
      { key: 'outflow', label: isArabic ? 'صادر' : 'Outflow' },
      { key: 'balance', label: isArabic ? 'الرصيد' : 'Balance' },
    ],
    [isArabic],
  );

  const sortedLines = useMemo(
    () =>
      sortTableRows(
        statement?.lines ?? [],
        table.sortState,
        {
          date: (l) => l.postedAtUtc,
          code: (l) => l.friendlyOperationCode,
          description: (l) => (isArabic ? l.titleAr : l.titleEn),
          channel: (l) => (isArabic ? l.providerNameAr ?? '' : l.providerNameEn ?? ''),
          inflow: (l) => (l.direction === 'Inflow' ? l.amount : 0),
          outflow: (l) => (l.direction === 'Outflow' ? l.amount : 0),
          balance: (l) => l.runningBalance,
        },
        isArabic ? 'ar' : 'en',
      ),
    [isArabic, statement?.lines, table.sortState],
  );

  useEffect(() => {
    const controller = new AbortController();
    void adminUserAccountsApi
      .listProfiles(undefined, controller.signal)
      .then((list) => {
        setProfiles(list);
        if (!initialOwnerAccountId && list.length > 0 && !ownerAccountId) {
          setOwnerAccountId(list[0].ownerAccountId);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [initialOwnerAccountId, ownerAccountId]);

  useEffect(() => {
    if (!ownerAccountId) {
      setStatement(null);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const { fromUtc, toUtc } = resolveRange(period, fromDate, toDate);
    setLoading(true);
    void financialReportsApi
      .getUserStatement(
        ownerAccountId,
        {
          currencyCode,
          fromUtc,
          toUtc,
          userFinancialAccountId: subAccountId || undefined,
          fullAccountNumbers: includeFullNumbers,
        },
        controller.signal,
      )
      .then((data) => {
        if (!cancelled) setStatement(data);
      })
      .catch(() => {
        if (!cancelled) setStatement(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [ownerAccountId, currencyCode, subAccountId, period, fromDate, toDate, includeFullNumbers]);

  const filteredProfiles = useMemo(
    () =>
      roleFilter === 'ALL'
        ? profiles
        : profiles.filter((p) => normalizeOwnerRoleGroup(p.ownerRoleLabel) === roleFilter),
    [profiles, roleFilter],
  );

  const userItems = useMemo<SearchableSelectItem[]>(
    () =>
      filteredProfiles.map((p) => ({
        value: p.ownerAccountId,
        label: p.ownerDisplayName,
        subtitle: formatOwnerRoleLabel(p.ownerRoleLabel, t),
        keywords: `${p.ownerDisplayName} ${formatOwnerRoleLabel(p.ownerRoleLabel, t)}`,
      })),
    [filteredProfiles, t],
  );

  const subAccountItems = useMemo<SearchableSelectItem[]>(() => {
    const accounts = (statement?.availableAccounts ?? []).filter((a) => a.currencyCode === currencyCode);
    return [
      { value: '', label: isArabic ? 'جميع الحسابات المالية' : 'All linked accounts' },
      ...accounts.map((acc) => {
        const provName = isArabic ? acc.providerNameAr : acc.providerNameEn;
        return {
          value: acc.userFinancialAccountId,
          label: acc.accountAliasName?.trim() || provName,
          subtitle: `${provName} • ${acc.accountNumberOrIdentifier}`,
          keywords: `${provName} ${acc.providerCode} ${acc.accountNumberOrIdentifier}`,
          leading: (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-line bg-logo-plate p-0.5">
              <PaymentBrandIcon
                providerCode={acc.providerCode}
                logoUrl={acc.providerLogoUrl}
                alt=""
                size={18}
                fallback={<AppIcon name="wallet" size="xs" />}
              />
            </span>
          ),
        };
      }),
    ];
  }, [currencyCode, isArabic, statement?.availableAccounts]);

  const handleDownloadPdf = async () => {
    if (!ownerAccountId) return;
    setDownloadingPdf(true);
    try {
      const { fromUtc, toUtc } = resolveRange(period, fromDate, toDate);
      await financialReportsApi.downloadUserStatementPdf(ownerAccountId, {
        currencyCode,
        fromUtc,
        toUtc,
        userFinancialAccountId: subAccountId || undefined,
        fullAccountNumbers: includeFullNumbers,
        lang: isArabic ? 'ar' : 'en',
      });
      onNotify('success', isArabic ? 'تم تحميل كشف الحساب PDF بنجاح.' : 'Statement PDF downloaded.');
    } catch {
      onNotify('error', isArabic ? 'تعذّر توليد ملف PDF حالياً.' : 'Failed to download PDF.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleExportCsv = () => {
    if (!statement) return;
    downloadUtf8Csv(
      `${statement.statementReference}.csv`,
      isArabic
        ? ['التاريخ', 'الرمز', 'البيان', 'الحساب / القناة', 'وارد', 'صادر', 'الرصيد']
        : ['Date', 'Code', 'Description', 'Account', 'Inflow', 'Outflow', 'Balance'],
      statement.lines.map((l) => [
        formatCleanDateTime(l.postedAtUtc),
        l.friendlyOperationCode,
        isArabic ? l.titleAr : l.titleEn,
        isArabic ? (l.providerNameAr ?? l.treasuryAccountShortNameAr ?? '') : (l.providerNameEn ?? l.treasuryAccountShortNameEn ?? ''),
        l.direction === 'Inflow' ? l.amount : '',
        l.direction === 'Outflow' ? l.amount : '',
        l.runningBalance,
      ]),
    );
    onNotify('success', t('treasuryReports:toasts.exportedCsv'));
  };

  const isChannelScoped = statement?.filterScope && statement.filterScope !== 'AllAccounts';

  return (
    <div className="space-y-5">
      {/* Role Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        {OWNER_ROLE_FILTER_KEYS.map((key) => {
          const active = roleFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setRoleFilter(key)}
              className={`cursor-pointer rounded-full border px-3 py-1 text-[12px] font-bold transition ${
                active
                  ? 'border-primary bg-primary text-on-accent'
                  : 'border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink'
              }`}
            >
              {key === 'ALL' ? (isArabic ? 'كل الفئات' : 'All roles') : formatOwnerRoleLabel(key, t)}
            </button>
          );
        })}
      </div>

      {/* Controls Card */}
      <section className="admin-surface-card space-y-4 rounded-[16px] border border-line-subtle bg-surface p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-12">
          <div className="xl:col-span-4">
            <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
              {isArabic ? 'المستخدم' : 'User'}
            </label>
            <SearchableSelect
              value={ownerAccountId}
              onValueChange={(next) => {
                setOwnerAccountId(next);
                setSubAccountId('');
              }}
              items={userItems}
              aria-label={isArabic ? 'المستخدم' : 'User'}
              className="admin-input h-10 px-3 text-[13px] font-semibold"
            />
          </div>

          <div className="xl:col-span-4">
            <label className="mb-1 block text-[12px] font-bold text-ink-secondary">
              {isArabic ? 'الحساب المالي (الكل أو حساب محدد)' : 'Financial Account'}
            </label>
            <SearchableSelect
              value={subAccountId}
              onValueChange={setSubAccountId}
              items={subAccountItems}
              disabled={!ownerAccountId}
              aria-label={isArabic ? 'الحساب المالي' : 'Financial Account'}
              className="admin-input h-10 px-3 text-[13px] font-semibold"
            />
          </div>

          <div className="flex flex-wrap items-end gap-2 xl:col-span-4">
            <button
              type="button"
              disabled={!statement || downloadingPdf}
              onClick={() => void handleDownloadPdf()}
              className="admin-btn-press inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
            >
              <AppIcon name="fileText" size="xs" />
              <span>{downloadingPdf ? (isArabic ? 'جارٍ التجهيز...' : 'Generating...') : (isArabic ? 'تحميل PDF رسمي' : 'Download PDF')}</span>
            </button>
            <button
              type="button"
              disabled={!statement}
              onClick={handleExportCsv}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink-body hover:bg-surface-subtle disabled:opacity-50"
            >
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Period & Masking Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', '7d', '30d', '90d', 'custom'] as const).map((key) => {
              const active = period === key;
              const label =
                key === 'all'
                  ? isArabic ? 'كامل السجل' : 'All time'
                  : key === '7d'
                    ? isArabic ? '7 أيام' : '7d'
                    : key === '30d'
                      ? isArabic ? '30 يوماً' : '30d'
                      : key === '90d'
                        ? isArabic ? '90 يوماً' : '90d'
                        : isArabic ? 'فترة مخصصة' : 'Custom';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriod(key)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-[12px] font-bold transition ${
                    active
                      ? 'border-primary bg-primary-soft text-primary-text'
                      : 'border-line-subtle bg-surface-subtle text-ink-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              );
            })}
            {period === 'custom' && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="admin-input h-8 px-2.5 text-[12px]"
                />
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="admin-input h-8 px-2.5 text-[12px]"
                />
              </div>
            )}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink-secondary">
            <input
              type="checkbox"
              checked={includeFullNumbers}
              onChange={(e) => setIncludeFullNumbers(e.target.checked)}
              className="h-4 w-4 rounded border-line text-primary focus:ring-primary"
            />
            <span>{isArabic ? 'إظهار أرقام الحسابات كاملة' : 'Show full account numbers'}</span>
          </label>
        </div>
      </section>

      {/* Statement Body */}
      {loading ? (
        <div className="h-56 animate-pulse rounded-[16px] bg-surface-subtle" />
      ) : !statement ? (
        <EmptyState
          icon="fileText"
          title={isArabic ? 'اختر مستخدماً لاستعراض كشف الحساب' : 'Select a user to view statement'}
          description={isArabic ? 'يمكنك استخراج كشف شامل أو مفلتر لحساب مالي واحد فقط بصيغة PDF.' : 'Generate a full or sub-account PDF statement.'}
        />
      ) : (
        <>
          {/* 4 Summary Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="admin-surface-card rounded-[14px] border border-line-subtle bg-surface p-4">
              <p className="text-[12px] font-medium text-ink-muted">{isArabic ? 'الرصيد قبل الفترة' : 'Opening'}</p>
              <p dir="ltr" className="mt-1.5 text-start font-mono text-[19px] font-bold text-ink tabular-nums">
                {formatTreasuryMoney(statement.openingBalanceBeforePeriod, decimalsMap, currencyCode)}
              </p>
            </div>
            <div className="admin-surface-card rounded-[14px] border border-line-subtle bg-surface p-4">
              <p className="text-[12px] font-medium text-ink-muted">{isArabic ? 'إجمالي الوارد' : 'Inflow'}</p>
              <p dir="ltr" className="mt-1.5 text-start font-mono text-[19px] font-bold text-success-strong tabular-nums">
                +{formatTreasuryMoney(statement.periodInflowTotal, decimalsMap, currencyCode)}
              </p>
            </div>
            <div className="admin-surface-card rounded-[14px] border border-line-subtle bg-surface p-4">
              <p className="text-[12px] font-medium text-ink-muted">{isArabic ? 'إجمالي الصادر' : 'Outflow'}</p>
              <p dir="ltr" className="mt-1.5 text-start font-mono text-[19px] font-bold text-danger-strong tabular-nums">
                -{formatTreasuryMoney(statement.periodOutflowTotal, decimalsMap, currencyCode)}
              </p>
            </div>
            <div className="admin-surface-card rounded-[14px] border border-line-subtle bg-surface p-4">
              <p className="text-[12px] font-medium text-ink-muted">
                {isChannelScoped
                  ? isArabic ? 'صافي تدفق الحساب' : 'Net channel flow'
                  : isArabic ? 'الرصيد المتاح الختامي' : 'Closing available'}
              </p>
              <p dir="ltr" className="mt-1.5 text-start font-mono text-[19px] font-bold text-primary-text tabular-nums">
                {formatTreasuryMoney(
                  isChannelScoped ? statement.channelNetFlow : statement.closingAvailableBalance,
                  decimalsMap,
                  currencyCode,
                )}
              </p>
            </div>
          </div>

          {/* Posted Lines Table */}
          {statement.lines.length === 0 ? (
            <EmptyState
              icon="fileText"
              title={isArabic ? 'لا توجد حركات مرحلة لهذا النطاق' : 'No posted movements found'}
              description={isArabic ? 'جرّب تغيير العملة أو الحساب المالي أو الفترة الزمنية.' : 'Try changing currency, account, or date range.'}
            />
          ) : (
            <section className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
              <div className="flex items-center justify-between border-b border-line-subtle px-5 py-3">
                <h3 className="text-[14px] font-bold text-ink">
                  {isArabic ? `الحركات المرحلة (${statement.lines.length})` : `Posted Movements (${statement.lines.length})`}
                </h3>
                <span dir="ltr" className="font-mono text-[11.5px] font-semibold text-ink-muted">
                  {statement.statementReference}
                </span>
              </div>
              <TableToolbar
                density={table.density}
                onChangeDensity={table.setDensity}
                columns={statementColumns}
                hiddenColumns={table.hiddenColumns}
                onToggleColumn={table.toggleColumnVisibility}
                onShowAllColumns={table.showAllColumns}
                hasCustomWidths={table.hasCustomWidths}
                onResetWidths={table.resetColumnWidths}
                totalCount={sortedLines.length}
              />
              <div className="admin-table-shell max-h-[65vh]">
                <table className="admin-data-table min-w-[900px]">
                  <thead>
                    <tr>
                      <ResizableSortableTh
                        columnKey="date"
                        label={isArabic ? 'التاريخ' : 'Date'}
                        sortState={table.sortState}
                        onToggleSort={table.toggleSort}
                        width={table.columnWidths.date}
                        onResize={table.setColumnWidth}
                      />
                      {table.isColumnVisible('code') && (
                        <ResizableSortableTh
                          columnKey="code"
                          label={isArabic ? 'الرمز' : 'Code'}
                          sortState={table.sortState}
                          onToggleSort={table.toggleSort}
                          width={table.columnWidths.code}
                          onResize={table.setColumnWidth}
                        />
                      )}
                      <ResizableSortableTh
                        columnKey="description"
                        label={isArabic ? 'البيان' : 'Description'}
                        sortState={table.sortState}
                        onToggleSort={table.toggleSort}
                        width={table.columnWidths.description}
                        onResize={table.setColumnWidth}
                        align="start"
                      />
                      {table.isColumnVisible('channel') && (
                        <ResizableSortableTh
                          columnKey="channel"
                          label={isArabic ? 'الحساب / القناة' : 'Account / Channel'}
                          sortState={table.sortState}
                          onToggleSort={table.toggleSort}
                          width={table.columnWidths.channel}
                          onResize={table.setColumnWidth}
                          align="start"
                        />
                      )}
                      {table.isColumnVisible('inflow') && (
                        <ResizableSortableTh
                          columnKey="inflow"
                          label={isArabic ? 'وارد' : 'Inflow'}
                          sortState={table.sortState}
                          onToggleSort={table.toggleSort}
                          width={table.columnWidths.inflow}
                          onResize={table.setColumnWidth}
                        />
                      )}
                      {table.isColumnVisible('outflow') && (
                        <ResizableSortableTh
                          columnKey="outflow"
                          label={isArabic ? 'صادر' : 'Outflow'}
                          sortState={table.sortState}
                          onToggleSort={table.toggleSort}
                          width={table.columnWidths.outflow}
                          onResize={table.setColumnWidth}
                        />
                      )}
                      {table.isColumnVisible('balance') && (
                        <ResizableSortableTh
                          columnKey="balance"
                          label={isArabic ? 'الرصيد' : 'Balance'}
                          sortState={table.sortState}
                          onToggleSort={table.toggleSort}
                          width={table.columnWidths.balance}
                          onResize={table.setColumnWidth}
                        />
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedLines.map((line) => {
                      const isIn = line.direction === 'Inflow';
                      const provLabel = isArabic ? line.providerNameAr : line.providerNameEn;
                      return (
                        <tr key={line.ledgerEntryId}>
                          <td dir="ltr" className="font-mono text-[12px] text-ink-muted tabular-nums whitespace-nowrap">
                            {formatCleanDateTime(line.postedAtUtc)}
                          </td>
                          {table.isColumnVisible('code') && (
                            <td dir="ltr" className="font-mono text-[12px] font-bold text-ink-secondary tabular-nums whitespace-nowrap">
                              {line.friendlyOperationCode}
                            </td>
                          )}
                          <td className="col-start">
                            <p className="text-[13px] font-bold text-ink">{isArabic ? line.titleAr : line.titleEn}</p>
                            {line.externalReference && (
                              <p dir="ltr" className="font-mono text-[11px] text-ink-muted tabular-nums">
                                {line.externalReference}
                              </p>
                            )}
                          </td>
                          {table.isColumnVisible('channel') && (
                            <td className="col-start">
                              {provLabel ? (
                                <div className="flex items-center gap-2">
                                  {line.providerCode && (
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-[7px] border border-line bg-logo-plate p-0.5">
                                      <PaymentBrandIcon
                                        providerCode={line.providerCode}
                                        alt=""
                                        size={20}
                                        fallback={<AppIcon name="wallet" size="xs" />}
                                      />
                                    </span>
                                  )}
                                  <div className="min-w-0">
                                    <p className="truncate text-[12.5px] font-semibold text-ink">{provLabel}</p>
                                    {line.userAccountIdentifier && (
                                      <p dir="ltr" className="font-mono text-[11px] text-ink-muted tabular-nums">
                                        {line.userAccountIdentifier}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-ink-muted">—</span>
                              )}
                            </td>
                          )}
                          {table.isColumnVisible('inflow') && (
                            <td dir="ltr" className="font-mono text-[13px] font-bold text-success-strong tabular-nums whitespace-nowrap">
                              {isIn ? `+${formatTreasuryMoney(line.amount, decimalsMap, line.currencyCode)}` : '—'}
                            </td>
                          )}
                          {table.isColumnVisible('outflow') && (
                            <td dir="ltr" className="font-mono text-[13px] font-bold text-danger-strong tabular-nums whitespace-nowrap">
                              {!isIn ? `-${formatTreasuryMoney(line.amount, decimalsMap, line.currencyCode)}` : '—'}
                            </td>
                          )}
                          {table.isColumnVisible('balance') && (
                            <td dir="ltr" className="font-mono text-[13px] font-bold text-ink tabular-nums whitespace-nowrap">
                              {formatTreasuryMoney(line.runningBalance, decimalsMap, line.currencyCode)}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Non-posted Pending / Rejected Requests Section */}
          {statement.pendingOrRejectedRequests.length > 0 && (
            <section className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
              <div className="border-b border-line-subtle px-5 py-3">
                <h3 className="text-[13.5px] font-bold text-ink-secondary">
                  {isArabic
                    ? `طلبات غير مرحلة (${statement.pendingOrRejectedRequests.length})`
                    : `Non-Posted Requests (${statement.pendingOrRejectedRequests.length})`}
                </h3>
              </div>
              <div className="divide-y divide-line-subtle px-5">
                {statement.pendingOrRejectedRequests.map((r) => (
                  <div key={r.requestId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-[13px] font-bold text-ink">
                        {r.requestKind === 'TopUp' ? (isArabic ? 'طلب شحن' : 'Top-Up') : isArabic ? 'طلب سحب' : 'Payout'}{' '}
                        <span dir="ltr" className="font-mono text-[12px] text-ink-muted">
                          {r.friendlyCode}
                        </span>
                      </p>
                      <p className="text-[11.5px] text-ink-muted">
                        {isArabic ? r.providerNameAr : r.providerNameEn} • {formatCleanDateTime(r.createdAtUtc)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <StatusBadge
                        label={formatRequestStatusLabel(r.status, isArabic)}
                        tone={r.status === 'Rejected' || r.status === 'Failed' ? 'danger' : 'warning'}
                      />
                      <span dir="ltr" className="font-mono text-[13px] font-bold text-ink tabular-nums">
                        {formatTreasuryMoney(r.amount, decimalsMap, r.currencyCode)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
