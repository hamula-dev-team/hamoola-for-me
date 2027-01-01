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
import {
  OWNER_ROLE_FILTER_KEYS,
  formatOwnerRoleLabel,
  type OwnerRoleGroup,
} from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import { financialReportsApi } from '../api/financialReportsApi.ts';
import {
  formatCleanDateTime,
  formatTreasuryMoney,
  type EscrowAgingReportDto,
  type SettlementsReportDto,
} from '../types/treasuryReports.types.ts';
import { downloadUtf8Csv } from '../utils/csvReportExporter.ts';

export interface SettlementsAndEscrowReportViewProps {
  currencyCode: string;
  decimalsMap: Record<string, number>;
  onNotify: (tone: 'success' | 'error', message: string) => void;
}

type SubTab = 'settlements' | 'escrow';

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

function formatEscrowStageLabel(stage: string, isArabic: boolean): string {
  const ar: Record<string, string> = {
    ActiveEscrowHeld: 'ضمان نشط',
    PendingRelease: 'بانتظار الإفراج',
    PartialReleased: 'إفراج جزئي',
    DisputeFrozen: 'مجمّد لنزاع',
    Released: 'تم الإفراج',
    Refunded: 'مسترد',
  };
  const en: Record<string, string> = {
    ActiveEscrowHeld: 'Active Hold',
    PendingRelease: 'Pending Release',
    PartialReleased: 'Partial Release',
    DisputeFrozen: 'Dispute Frozen',
    Released: 'Released',
    Refunded: 'Refunded',
  };
  return (isArabic ? ar : en)[stage] ?? stage;
}

/** Unified Top-Ups & Payouts Settlements + Escrow Holds Aging Report View. */
export function SettlementsAndEscrowReportView({
  currencyCode,
  decimalsMap,
  onNotify,
}: SettlementsAndEscrowReportViewProps) {
  const { t, i18n } = useTranslation(['treasuryReports', 'userAccounts']);
  const isArabic = i18n.language === 'ar';

  const [subTab, setSubTab] = useState<SubTab>('settlements');
  const [roleGroup, setRoleGroup] = useState<OwnerRoleGroup>('ALL');
  const [kindFilter, setKindFilter] = useState<'All' | 'TopUp' | 'Payout'>('All');

  const [settlements, setSettlements] = useState<SettlementsReportDto | null>(null);
  const [aging, setAging] = useState<EscrowAgingReportDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const sTable = useTablePreferences('settlements-report');
  const eTable = useTablePreferences('escrow-aging-report');

  const sColumns = useMemo(
    () => [
      { key: 'date', label: isArabic ? 'التاريخ' : 'Date', locked: true },
      { key: 'code', label: isArabic ? 'الرمز' : 'Code' },
      { key: 'user', label: isArabic ? 'المستخدم' : 'User', locked: true },
      { key: 'provider', label: isArabic ? 'المزوّد' : 'Provider' },
      { key: 'net', label: isArabic ? 'الصافي' : 'Net' },
      { key: 'sla', label: isArabic ? 'المدة' : 'SLA' },
      { key: 'status', label: isArabic ? 'الحالة' : 'Status' },
    ],
    [isArabic],
  );

  const eColumns = useMemo(
    () => [
      { key: 'load', label: isArabic ? 'الشحنة' : 'Load', locked: true },
      { key: 'owner', label: isArabic ? 'الشاحن' : 'Owner', locked: true },
      { key: 'stage', label: isArabic ? 'المرحلة' : 'Stage' },
      { key: 'days', label: isArabic ? 'العمر (يوم)' : 'Days' },
      { key: 'amount', label: isArabic ? 'المبلغ المحجوز' : 'Held Amount' },
    ],
    [isArabic],
  );

  const sortedSettlements = useMemo(
    () =>
      sortTableRows(
        settlements?.rows ?? [],
        sTable.sortState,
        {
          date: (r) => r.createdAtUtc,
          code: (r) => r.friendlyCode,
          user: (r) => r.ownerDisplayName,
          provider: (r) => (isArabic ? r.providerNameAr : r.providerNameEn),
          net: (r) => r.netAmount,
          sla: (r) => r.processingMinutes ?? -1,
          status: (r) => formatRequestStatusLabel(r.status, isArabic),
        },
        isArabic ? 'ar' : 'en',
      ),
    [isArabic, sTable.sortState, settlements?.rows],
  );

  const sortedEscrows = useMemo(
    () =>
      sortTableRows(
        aging?.items ?? [],
        eTable.sortState,
        {
          load: (i) => i.friendlyLoadCode,
          owner: (i) => i.ownerDisplayName,
          stage: (i) => formatEscrowStageLabel(i.operationStage, isArabic),
          days: (i) => i.daysOld,
          amount: (i) => i.totalHoldAmount,
        },
        isArabic ? 'ar' : 'en',
      ),
    [aging?.items, eTable.sortState, isArabic],
  );

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);
    const fromUtc = new Date(Date.now() - 60 * 86400_000).toISOString();
    const toUtc = new Date().toISOString();

    if (subTab === 'settlements') {
      void financialReportsApi
        .getSettlementsReport(
          {
            currencyCode,
            fromUtc,
            toUtc,
            kind: kindFilter,
            roleGroup: roleGroup === 'ALL' ? undefined : roleGroup,
          },
          controller.signal,
        )
        .then((res) => {
          if (!cancelled) setSettlements(res);
        })
        .catch(() => {
          if (!cancelled) setSettlements(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else {
      void financialReportsApi
        .getEscrowAgingReport(currencyCode, controller.signal)
        .then((res) => {
          if (!cancelled) setAging(res);
        })
        .catch(() => {
          if (!cancelled) setAging(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [subTab, currencyCode, kindFilter, roleGroup]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      if (subTab === 'settlements') {
        const fromUtc = new Date(Date.now() - 60 * 86400_000).toISOString();
        const toUtc = new Date().toISOString();
        await financialReportsApi.downloadSettlementsPdf({
          currencyCode,
          fromUtc,
          toUtc,
          kind: kindFilter,
          roleGroup: roleGroup === 'ALL' ? undefined : roleGroup,
          lang: isArabic ? 'ar' : 'en',
        });
      } else {
        await financialReportsApi.downloadEscrowAgingPdf(currencyCode, isArabic ? 'ar' : 'en');
      }
      onNotify('success', isArabic ? 'تم تحميل ملف PDF بنجاح.' : 'PDF downloaded.');
    } catch {
      onNotify('error', isArabic ? 'تعذّر توليد ملف PDF.' : 'PDF generation failed.');
    } finally {
      setDownloading(false);
    }
  };

  const handleExportCsv = () => {
    if (subTab === 'settlements' && settlements) {
      downloadUtf8Csv(
        `${settlements.reportReference}.csv`,
        isArabic
          ? ['التاريخ', 'الرمز', 'النوع', 'المستخدم', 'المزوّد', 'المبلغ', 'الرسوم', 'الصافي', 'الحالة']
          : ['Date', 'Code', 'Kind', 'User', 'Provider', 'Gross', 'Fee', 'Net', 'Status'],
        settlements.rows.map((r) => [
          formatCleanDateTime(r.createdAtUtc),
          r.friendlyCode,
          r.kind,
          r.ownerDisplayName,
          isArabic ? r.providerNameAr : r.providerNameEn,
          r.grossAmount,
          r.feeAmount,
          r.netAmount,
          r.status,
        ]),
      );
      onNotify('success', t('treasuryReports:toasts.exportedCsv'));
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-Tabs & Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[11px] border border-line-subtle bg-surface p-1">
          <button
            type="button"
            onClick={() => setSubTab('settlements')}
            className={`cursor-pointer rounded-[8px] px-3.5 py-1.5 text-[12.5px] font-bold transition ${
              subTab === 'settlements' ? 'bg-primary text-on-accent' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {isArabic ? 'التسويات والشحن والسحب' : 'Settlements'}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('escrow')}
            className={`cursor-pointer rounded-[8px] px-3.5 py-1.5 text-[12.5px] font-bold transition ${
              subTab === 'escrow' ? 'bg-primary text-on-accent' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {isArabic ? 'تقادم أجور الرحلات المحجوزة' : 'Escrow Aging'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownloadPdf()}
            className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
          >
            <AppIcon name="fileText" size="xs" />
            <span>{downloading ? (isArabic ? 'جارٍ التجهيز...' : 'Generating...') : 'PDF'}</span>
          </button>
          {subTab === 'settlements' && (
            <button
              type="button"
              disabled={!settlements}
              onClick={handleExportCsv}
              className="admin-btn-press inline-flex h-9 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink-body hover:bg-surface-subtle disabled:opacity-50"
            >
              CSV
            </button>
          )}
        </div>
      </div>

      {subTab === 'settlements' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {OWNER_ROLE_FILTER_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRoleGroup(key)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-[12px] font-bold transition ${
                    roleGroup === key
                      ? 'border-primary bg-primary text-on-accent'
                      : 'border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink'
                  }`}
                >
                  {key === 'ALL' ? (isArabic ? 'كل الفئات' : 'All roles') : formatOwnerRoleLabel(key, t)}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-[10px] border border-line-subtle bg-surface p-0.5">
              {(['All', 'TopUp', 'Payout'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`cursor-pointer rounded-[7px] px-3 py-1 text-[12px] font-bold transition ${
                    kindFilter === k ? 'bg-primary-soft text-primary-text' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {k === 'All' ? (isArabic ? 'الكل' : 'All') : k === 'TopUp' ? (isArabic ? 'شحن' : 'Top-Ups') : isArabic ? 'سحب' : 'Payouts'}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="h-56 animate-pulse rounded-[16px] bg-surface-subtle" />
          ) : !settlements || settlements.rows.length === 0 ? (
            <EmptyState
              icon="wallet"
              title={isArabic ? 'لا توجد تسويات مطابقة' : 'No matching settlements'}
              description={isArabic ? 'لا توجد عمليات شحن أو سحب ضمن الفلاتر الحالية.' : 'Adjust filters to view records.'}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="admin-surface-card rounded-[14px] border border-line-subtle bg-surface p-4">
                  <p className="text-[12px] text-ink-muted">{isArabic ? 'إجمالي الشحن المعتمد' : 'Approved Top-Ups'}</p>
                  <p dir="ltr" className="mt-1 text-start font-mono text-[18px] font-bold text-success-strong tabular-nums">
                    {formatTreasuryMoney(settlements.topUpApprovedTotal, decimalsMap, currencyCode)}
                  </p>
                </div>
                <div className="admin-surface-card rounded-[14px] border border-line-subtle bg-surface p-4">
                  <p className="text-[12px] text-ink-muted">{isArabic ? 'إجمالي السحب المصروف' : 'Disbursed Payouts'}</p>
                  <p dir="ltr" className="mt-1 text-start font-mono text-[18px] font-bold text-primary-text tabular-nums">
                    {formatTreasuryMoney(settlements.payoutDisbursedTotal, decimalsMap, currencyCode)}
                  </p>
                </div>
                <div className="admin-surface-card rounded-[14px] border border-line-subtle bg-surface p-4">
                  <p className="text-[12px] text-ink-muted">{isArabic ? 'رسوم السحب' : 'Payout Fees'}</p>
                  <p dir="ltr" className="mt-1 text-start font-mono text-[18px] font-bold text-ink tabular-nums">
                    {formatTreasuryMoney(settlements.totalPayoutFees, decimalsMap, currencyCode)}
                  </p>
                </div>
                <div className="admin-surface-card rounded-[14px] border border-line-subtle bg-surface p-4">
                  <p className="text-[12px] text-ink-muted">{isArabic ? 'قيد المراجعة' : 'Pending'}</p>
                  <p dir="ltr" className="mt-1 text-start font-mono text-[18px] font-bold text-ink tabular-nums">
                    {settlements.pendingCount}
                  </p>
                </div>
              </div>

              <section className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
                <TableToolbar
                  density={sTable.density}
                  onChangeDensity={sTable.setDensity}
                  columns={sColumns}
                  hiddenColumns={sTable.hiddenColumns}
                  onToggleColumn={sTable.toggleColumnVisibility}
                  onShowAllColumns={sTable.showAllColumns}
                  hasCustomWidths={sTable.hasCustomWidths}
                  onResetWidths={sTable.resetColumnWidths}
                  totalCount={sortedSettlements.length}
                />
                <div className="admin-table-shell max-h-[65vh]">
                  <table className="admin-data-table min-w-[920px]">
                    <thead>
                      <tr>
                        <ResizableSortableTh
                          columnKey="date"
                          label={isArabic ? 'التاريخ' : 'Date'}
                          sortState={sTable.sortState}
                          onToggleSort={sTable.toggleSort}
                          width={sTable.columnWidths.date}
                          onResize={sTable.setColumnWidth}
                        />
                        {sTable.isColumnVisible('code') && (
                          <ResizableSortableTh
                            columnKey="code"
                            label={isArabic ? 'الرمز' : 'Code'}
                            sortState={sTable.sortState}
                            onToggleSort={sTable.toggleSort}
                            width={sTable.columnWidths.code}
                            onResize={sTable.setColumnWidth}
                          />
                        )}
                        <ResizableSortableTh
                          columnKey="user"
                          label={isArabic ? 'المستخدم' : 'User'}
                          sortState={sTable.sortState}
                          onToggleSort={sTable.toggleSort}
                          width={sTable.columnWidths.user}
                          onResize={sTable.setColumnWidth}
                          align="start"
                        />
                        {sTable.isColumnVisible('provider') && (
                          <ResizableSortableTh
                            columnKey="provider"
                            label={isArabic ? 'المزوّد' : 'Provider'}
                            sortState={sTable.sortState}
                            onToggleSort={sTable.toggleSort}
                            width={sTable.columnWidths.provider}
                            onResize={sTable.setColumnWidth}
                            align="start"
                          />
                        )}
                        {sTable.isColumnVisible('net') && (
                          <ResizableSortableTh
                            columnKey="net"
                            label={isArabic ? 'الصافي' : 'Net'}
                            sortState={sTable.sortState}
                            onToggleSort={sTable.toggleSort}
                            width={sTable.columnWidths.net}
                            onResize={sTable.setColumnWidth}
                          />
                        )}
                        {sTable.isColumnVisible('sla') && (
                          <ResizableSortableTh
                            columnKey="sla"
                            label={isArabic ? 'المدة' : 'SLA'}
                            sortState={sTable.sortState}
                            onToggleSort={sTable.toggleSort}
                            width={sTable.columnWidths.sla}
                            onResize={sTable.setColumnWidth}
                          />
                        )}
                        {sTable.isColumnVisible('status') && (
                          <ResizableSortableTh
                            columnKey="status"
                            label={isArabic ? 'الحالة' : 'Status'}
                            sortState={sTable.sortState}
                            onToggleSort={sTable.toggleSort}
                            width={sTable.columnWidths.status}
                            onResize={sTable.setColumnWidth}
                          />
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedSettlements.map((r) => (
                        <tr key={r.requestId}>
                          <td dir="ltr" className="font-mono text-[12px] text-ink-muted tabular-nums whitespace-nowrap">
                            {formatCleanDateTime(r.createdAtUtc)}
                          </td>
                          {sTable.isColumnVisible('code') && (
                            <td dir="ltr" className="font-mono text-[12px] font-bold text-ink-secondary tabular-nums whitespace-nowrap">
                              {r.friendlyCode}
                            </td>
                          )}
                          <td className="col-start">
                            <p className="text-[13px] font-bold text-ink">{r.ownerDisplayName}</p>
                            {r.ownerRoleLabel && (
                              <p className="text-[11px] text-ink-muted">{formatOwnerRoleLabel(r.ownerRoleLabel, t)}</p>
                            )}
                          </td>
                          {sTable.isColumnVisible('provider') && (
                            <td className="col-start">
                              <div className="flex items-center gap-2">
                                <ProviderBrandBadge
                                  providerCode={r.providerCode}
                                  category={r.providerCategory}
                                  logoUrl={r.providerLogoUrl}
                                  alt=""
                                  size="md"
                                />
                                <span className="text-[12.5px] font-semibold text-ink">
                                  {isArabic ? r.providerNameAr : r.providerNameEn}
                                </span>
                              </div>
                            </td>
                          )}
                          {sTable.isColumnVisible('net') && (
                            <td dir="ltr" className="font-mono text-[13px] font-bold text-ink tabular-nums whitespace-nowrap">
                              {formatTreasuryMoney(r.netAmount, decimalsMap, r.currencyCode)}
                            </td>
                          )}
                          {sTable.isColumnVisible('sla') && (
                            <td dir="ltr" className="font-mono text-[12px] text-ink-muted tabular-nums">
                              {r.processingMinutes !== null && r.processingMinutes !== undefined
                                ? `${r.processingMinutes}m`
                                : '—'}
                            </td>
                          )}
                          {sTable.isColumnVisible('status') && (
                            <td>
                              <StatusBadge
                                label={formatRequestStatusLabel(r.status, isArabic)}
                                tone={
                                  r.status === 'ApprovedCredited' || r.status === 'Disbursed'
                                    ? 'success'
                                    : r.status === 'Rejected' || r.status === 'Failed'
                                      ? 'danger'
                                      : 'warning'
                                }
                              />
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      ) : loading ? (
        <div className="h-56 animate-pulse rounded-[16px] bg-surface-subtle" />
      ) : !aging ? (
        <EmptyState
          icon="shieldCheck"
          title={isArabic ? 'تعذّر تحميل تقرير الضمان' : 'Failed to load escrow aging'}
          description={isArabic ? 'أعد المحاولة لاحقاً.' : 'Please try again.'}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {aging.buckets.map((b) => (
              <div
                key={b.bucketKey}
                className={`admin-surface-card rounded-[14px] border bg-surface p-4 ${
                  b.bucketKey === '30_plus' && b.count > 0 ? 'border-danger-border' : 'border-line-subtle'
                }`}
              >
                <p className="text-[12px] font-medium text-ink-muted">
                  {isArabic ? b.labelAr : b.labelEn}
                </p>
                <p dir="ltr" className="mt-1 text-start font-mono text-[18px] font-bold text-ink tabular-nums">
                  {formatTreasuryMoney(b.totalHoldAmount, decimalsMap, currencyCode)}
                </p>
                <p className="mt-0.5 text-[11.5px] text-ink-muted tabular-nums">
                  {isArabic ? `${b.count} ضمان نشط` : `${b.count} active`}
                </p>
              </div>
            ))}
          </div>

          {aging.items.length === 0 ? (
            <EmptyState
              icon="shieldCheck"
              title={isArabic ? 'لا توجد ضمانات معلقة بهذه العملة' : 'No active escrow holds'}
              description={isArabic ? 'ستظهر أرصدة ضمان الشحنات النشطة مقسمة حسب عمرها الزمني هنا.' : 'Active shipment escrows appear here grouped by age.'}
            />
          ) : (
            <section className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
              <TableToolbar
                density={eTable.density}
                onChangeDensity={eTable.setDensity}
                columns={eColumns}
                hiddenColumns={eTable.hiddenColumns}
                onToggleColumn={eTable.toggleColumnVisibility}
                onShowAllColumns={eTable.showAllColumns}
                hasCustomWidths={eTable.hasCustomWidths}
                onResetWidths={eTable.resetColumnWidths}
                totalCount={sortedEscrows.length}
              />
              <div className="admin-table-shell max-h-[65vh]">
                <table className="admin-data-table min-w-[780px]">
                  <thead>
                    <tr>
                      <ResizableSortableTh
                        columnKey="load"
                        label={isArabic ? 'الشحنة' : 'Load'}
                        sortState={eTable.sortState}
                        onToggleSort={eTable.toggleSort}
                        width={eTable.columnWidths.load}
                        onResize={eTable.setColumnWidth}
                      />
                      <ResizableSortableTh
                        columnKey="owner"
                        label={isArabic ? 'الشاحن' : 'Owner'}
                        sortState={eTable.sortState}
                        onToggleSort={eTable.toggleSort}
                        width={eTable.columnWidths.owner}
                        onResize={eTable.setColumnWidth}
                        align="start"
                      />
                      {eTable.isColumnVisible('stage') && (
                        <ResizableSortableTh
                          columnKey="stage"
                          label={isArabic ? 'المرحلة' : 'Stage'}
                          sortState={eTable.sortState}
                          onToggleSort={eTable.toggleSort}
                          width={eTable.columnWidths.stage}
                          onResize={eTable.setColumnWidth}
                        />
                      )}
                      {eTable.isColumnVisible('days') && (
                        <ResizableSortableTh
                          columnKey="days"
                          label={isArabic ? 'العمر (يوم)' : 'Days'}
                          sortState={eTable.sortState}
                          onToggleSort={eTable.toggleSort}
                          width={eTable.columnWidths.days}
                          onResize={eTable.setColumnWidth}
                        />
                      )}
                      {eTable.isColumnVisible('amount') && (
                        <ResizableSortableTh
                          columnKey="amount"
                          label={isArabic ? 'المبلغ المحجوز' : 'Held Amount'}
                          sortState={eTable.sortState}
                          onToggleSort={eTable.toggleSort}
                          width={eTable.columnWidths.amount}
                          onResize={eTable.setColumnWidth}
                        />
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedEscrows.map((item) => (
                      <tr key={item.escrowOperationId}>
                        <td dir="ltr" className="font-mono text-[12px] font-bold text-ink-secondary whitespace-nowrap">
                          {item.friendlyLoadCode}
                        </td>
                        <td className="col-start text-[13px] font-bold text-ink">{item.ownerDisplayName}</td>
                        {eTable.isColumnVisible('stage') && (
                          <td>
                            <StatusBadge
                              label={formatEscrowStageLabel(item.operationStage, isArabic)}
                              tone={item.operationStage === 'DisputeFrozen' ? 'danger' : 'info'}
                            />
                          </td>
                        )}
                        {eTable.isColumnVisible('days') && (
                          <td dir="ltr" className={`font-mono text-[13px] font-bold tabular-nums ${item.daysOld > 15 ? 'text-danger-strong' : 'text-ink'}`}>
                            {item.daysOld}
                          </td>
                        )}
                        {eTable.isColumnVisible('amount') && (
                          <td dir="ltr" className="font-mono text-[13px] font-bold text-primary-text tabular-nums whitespace-nowrap">
                            {formatTreasuryMoney(item.totalHoldAmount, decimalsMap, item.currencyCode)}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
