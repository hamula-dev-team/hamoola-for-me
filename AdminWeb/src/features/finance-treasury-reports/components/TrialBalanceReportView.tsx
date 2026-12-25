import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { ResizableSortableTh } from '../../../shared/components/ui/ResizableSortableTh.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { TableToolbar } from '../../../shared/components/ui/TableToolbar.tsx';
import {
  sortTableRows,
  useTablePreferences,
} from '../../../shared/hooks/useTablePreferences.ts';
import { ProviderBrandBadge } from '../../finance-providers/index.ts';
import { financialReportsApi } from '../api/financialReportsApi.ts';
import {
  formatTreasuryMoney,
  type MultiCurrencyTrialBalanceDto,
} from '../types/treasuryReports.types.ts';

export interface TrialBalanceReportViewProps {
  decimalsMap: Record<string, number>;
  onNotify: (tone: 'success' | 'error', message: string) => void;
}

const GROUP_LABELS_AR: Record<string, string> = {
  Asset: 'أصل (خزينة)',
  Liability: 'التزام',
  Equity: 'رأس مال',
  Revenue: 'إيراد',
  Expense: 'مصروف',
};

const GROUP_LABELS_EN: Record<string, string> = {
  Asset: 'Asset',
  Liability: 'Liability',
  Equity: 'Equity',
  Revenue: 'Revenue',
  Expense: 'Expense',
};

/** Multi-currency trial balance proving Debit == Credit strictly per currency (YER | SAR | USD). */
export function TrialBalanceReportView({
  decimalsMap,
  onNotify,
}: TrialBalanceReportViewProps) {
  const { i18n } = useTranslation(['treasuryReports']);
  const isArabic = i18n.language === 'ar';

  const [report, setReport] = useState<MultiCurrencyTrialBalanceDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const table = useTablePreferences('trial-balance');

  const tbColumns = useMemo(
    () => [
      { key: 'group', label: isArabic ? 'التصنيف' : 'Group' },
      { key: 'account', label: isArabic ? 'الحساب' : 'Account', locked: true },
      { key: 'debit', label: isArabic ? 'مدين' : 'Debit' },
      { key: 'credit', label: isArabic ? 'دائن' : 'Credit' },
    ],
    [isArabic],
  );

  useEffect(() => {
    const controller = new AbortController();
    void financialReportsApi
      .getTrialBalance(controller.signal)
      .then((data) => setReport(data))
      .catch(() => setReport(null))
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await financialReportsApi.downloadTrialBalancePdf(isArabic ? 'ar' : 'en');
      onNotify('success', isArabic ? 'تم تحميل ميزان المراجعة PDF بنجاح.' : 'Trial balance PDF downloaded.');
    } catch {
      onNotify('error', isArabic ? 'تعذّر توليد ملف PDF.' : 'PDF generation failed.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-64 animate-pulse rounded-[16px] bg-surface-subtle" />
        ))}
      </div>
    );
  }

  if (!report) {
    return (
      <EmptyState
        icon="shieldCheck"
        title={isArabic ? 'تعذّر تحميل ميزان المراجعة' : 'Failed to load trial balance'}
        description={isArabic ? 'تأكد من الاتصال بالخادم ثم أعد المحاولة.' : 'Check server connection and retry.'}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span dir="ltr" className="font-mono text-[12px] font-semibold text-ink-muted">
          {report.reportReference} • {report.integrityHash}
        </span>

        <button
          type="button"
          disabled={downloading}
          onClick={() => void handleDownloadPdf()}
          className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
        >
          <AppIcon name="fileText" size="xs" />
          <span>{downloading ? (isArabic ? 'جارٍ التجهيز...' : 'Generating...') : (isArabic ? 'تحميل ميزان المراجعة PDF' : 'Download Trial Balance PDF')}</span>
        </button>
      </div>

      {/* 3 Independent Side-by-Side Currency Cards */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {report.currencies.map((cur) => (
          <article
            key={cur.currencyCode}
            className="admin-surface-card flex flex-col gap-4 rounded-[16px] border border-line-subtle bg-surface p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <span dir="ltr" className="font-mono text-[17px] font-extrabold text-primary-text">
                {cur.currencyCode}
              </span>
              <StatusBadge
                label={
                  cur.isBalanced
                    ? isArabic ? 'متزن 100%' : 'Balanced 100%'
                    : isArabic ? 'تنبيه فارق' : 'Variance'
                }
                tone={cur.isBalanced ? 'success' : 'danger'}
              />
            </div>

            <dl className="divide-y divide-line-subtle text-[13px]">
              <div className="flex items-center justify-between py-2">
                <dt className="text-ink-muted">{isArabic ? 'سيولة الخزينة' : 'Treasury Liquidity'}</dt>
                <dd dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                  {formatTreasuryMoney(cur.totalTreasuryLiquidity, decimalsMap, cur.currencyCode)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-ink-muted">{isArabic ? 'التزامات العملاء' : 'Customer Liabilities'}</dt>
                <dd dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                  {formatTreasuryMoney(cur.totalCustomerLiabilities, decimalsMap, cur.currencyCode)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-ink-muted">{isArabic ? 'إيرادات العمولات' : 'Revenue'}</dt>
                <dd dir="ltr" className="font-mono font-bold text-success-strong tabular-nums">
                  {formatTreasuryMoney(cur.totalEarnedRevenue, decimalsMap, cur.currencyCode)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-ink-muted">{isArabic ? 'نسبة التغطية' : 'Coverage'}</dt>
                <dd dir="ltr" className={`font-mono font-bold tabular-nums ${cur.coveragePercent >= 100 ? 'text-success-strong' : 'text-danger-strong'}`}>
                  {cur.coveragePercent}%
                </dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      {/* Detailed Ledger Balance Tables Per Currency */}
      {report.currencies
        .filter((c) => c.lines.length > 0)
        .map((cur) => {
          const sortedLines = sortTableRows(
            cur.lines,
            table.sortState,
            {
              group: (l) => (isArabic ? GROUP_LABELS_AR : GROUP_LABELS_EN)[l.accountGroup] ?? l.accountGroup,
              account: (l) => (isArabic ? l.labelAr : l.labelEn),
              debit: (l) => l.debitBalance,
              credit: (l) => l.creditBalance,
            },
            isArabic ? 'ar' : 'en',
          );
          return (
          <section
            key={`tbl-${cur.currencyCode}`}
            className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface"
          >
            <div className="flex items-center justify-between border-b border-line-subtle px-5 py-3">
              <h3 className="text-[14px] font-bold text-ink">
                {isArabic ? `تفصيل الميزان — ${cur.currencyCode}` : `Trial Balance Details — ${cur.currencyCode}`}
              </h3>
              <span dir="ltr" className="font-mono text-[12px] font-bold text-success-strong tabular-nums">
                {formatTreasuryMoney(cur.totalDebits, decimalsMap, cur.currencyCode)} = {formatTreasuryMoney(cur.totalCredits, decimalsMap, cur.currencyCode)}
              </span>
            </div>
            <TableToolbar
              density={table.density}
              onChangeDensity={table.setDensity}
              columns={tbColumns}
              hiddenColumns={table.hiddenColumns}
              onToggleColumn={table.toggleColumnVisibility}
              onShowAllColumns={table.showAllColumns}
              hasCustomWidths={table.hasCustomWidths}
              onResetWidths={table.resetColumnWidths}
              totalCount={sortedLines.length}
            />
            <div className="admin-table-shell max-h-[60vh]">
              <table className="admin-data-table min-w-[680px]">
                <thead>
                  <tr>
                    {table.isColumnVisible('group') && (
                      <ResizableSortableTh
                        columnKey="group"
                        label={isArabic ? 'التصنيف' : 'Group'}
                        sortState={table.sortState}
                        onToggleSort={table.toggleSort}
                        width={table.columnWidths.group}
                        onResize={table.setColumnWidth}
                      />
                    )}
                    <ResizableSortableTh
                      columnKey="account"
                      label={isArabic ? 'الحساب' : 'Account'}
                      sortState={table.sortState}
                      onToggleSort={table.toggleSort}
                      width={table.columnWidths.account}
                      onResize={table.setColumnWidth}
                      align="start"
                    />
                    {table.isColumnVisible('debit') && (
                      <ResizableSortableTh
                        columnKey="debit"
                        label={isArabic ? 'مدين' : 'Debit'}
                        sortState={table.sortState}
                        onToggleSort={table.toggleSort}
                        width={table.columnWidths.debit}
                        onResize={table.setColumnWidth}
                      />
                    )}
                    {table.isColumnVisible('credit') && (
                      <ResizableSortableTh
                        columnKey="credit"
                        label={isArabic ? 'دائن' : 'Credit'}
                        sortState={table.sortState}
                        onToggleSort={table.toggleSort}
                        width={table.columnWidths.credit}
                        onResize={table.setColumnWidth}
                      />
                    )}
                  </tr>
                </thead>
                <tbody>
                  {sortedLines.map((line) => (
                    <tr key={line.accountCode}>
                      {table.isColumnVisible('group') && (
                        <td className="text-[12px] font-semibold text-ink-muted">
                          {(isArabic ? GROUP_LABELS_AR : GROUP_LABELS_EN)[line.accountGroup] ?? line.accountGroup}
                        </td>
                      )}
                      <td className="col-start">
                        <div className="flex items-center gap-2.5">
                          {line.providerCode && (
                            <ProviderBrandBadge
                              providerCode={line.providerCode}
                              category={line.providerCategory ?? 'Bank'}
                              logoUrl={line.providerLogoUrl}
                              alt=""
                              size="md"
                            />
                          )}
                          <span className="text-[13px] font-bold text-ink">
                            {isArabic ? line.labelAr : line.labelEn}
                          </span>
                        </div>
                      </td>
                      {table.isColumnVisible('debit') && (
                        <td dir="ltr" className="font-mono text-[13px] font-bold text-ink tabular-nums">
                          {line.debitBalance > 0
                            ? formatTreasuryMoney(line.debitBalance, decimalsMap, cur.currencyCode)
                            : '—'}
                        </td>
                      )}
                      {table.isColumnVisible('credit') && (
                        <td dir="ltr" className="font-mono text-[13px] font-bold text-ink tabular-nums">
                          {line.creditBalance > 0
                            ? formatTreasuryMoney(line.creditBalance, decimalsMap, cur.currencyCode)
                            : '—'}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          );
        })}
    </div>
  );
}
