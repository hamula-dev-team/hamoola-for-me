import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { ProviderBrandBadge } from '../../finance-providers/index.ts';
import { financialReportsApi } from '../api/financialReportsApi.ts';
import {
  formatTreasuryMoney,
  type FinancialAnalyticsReportDto,
  type TreasuryPeriodKey,
} from '../types/treasuryReports.types.ts';

export interface CashflowAndRevenueReportViewProps {
  report: FinancialAnalyticsReportDto | null;
  loading: boolean;
  period: TreasuryPeriodKey;
  decimalsMap: Record<string, number>;
  onChangePeriod: (period: TreasuryPeriodKey) => void;
}

/** Executive cashflow comparison, revenue breakdown, and channel performance cards. */
export function CashflowAndRevenueReportView({
  report,
  loading,
  period,
  decimalsMap,
  onChangePeriod,
}: CashflowAndRevenueReportViewProps) {
  const { t, i18n } = useTranslation(['treasuryReports']);
  const isArabic = i18n.language === 'ar';
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-72 animate-pulse rounded-xl bg-surface-subtle" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-[16px] bg-surface-subtle lg:col-span-7" />
          <div className="h-64 animate-pulse rounded-[16px] bg-surface-subtle lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <EmptyState
        icon="fileText"
        title={t('treasuryReports:reports.noData')}
        description={t('treasuryReports:empty.noBackendDesc')}
      />
    );
  }

  const maxBucketVal = Math.max(
    1,
    ...report.timeBuckets.flatMap((b) => [b.inflowAmount, b.outflowAmount]),
  );
  const revTotal = Math.max(1, report.totalEarnedRevenue);
  const escrowPct = Math.round((report.escrowCommissionsRevenue / revTotal) * 100);
  const payoutPct = Math.round((report.payoutFeesRevenue / revTotal) * 100);

  return (
    <div className="space-y-5">
      {/* Period Selector Pills + PDF Export */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {(['7d', '30d', '90d'] as const).map((key) => {
            const active = period === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChangePeriod(key)}
                className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] font-bold transition ${
                  active
                    ? 'border-primary bg-primary text-on-accent'
                    : 'border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink'
                }`}
              >
                {t(`treasuryReports:reports.periods.${key}`)}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={downloadingPdf}
          onClick={() => {
            setDownloadingPdf(true);
            void financialReportsApi
              .downloadCashflowPdf({
                currencyCode: report.currencyCode,
                fromUtc: report.fromUtc,
                toUtc: report.toUtc,
                lang: isArabic ? 'ar' : 'en',
              })
              .finally(() => setDownloadingPdf(false));
          }}
          className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
        >
          <AppIcon name="fileText" size="xs" />
          <span>{downloadingPdf ? (isArabic ? 'جارٍ التجهيز...' : 'Generating...') : 'PDF'}</span>
        </button>
      </div>

      {/* Side-by-Side Cashflow & Revenue Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Cashflow Bars */}
        <section className="admin-surface-card space-y-4 rounded-[16px] border border-line-subtle bg-surface p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold text-ink">
              {t('treasuryReports:reports.cashflowTitle')}
            </h3>
            <div className="flex items-center gap-3 text-[11.5px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-success-strong">
                <span className="h-2.5 w-2.5 rounded-full bg-success" />
                <span>{t('treasuryReports:cards.inflow')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-copper">
                <span className="h-2.5 w-2.5 rounded-full bg-copper-accent" />
                <span>{t('treasuryReports:cards.outflow')}</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-[12px] border border-success-border bg-success-soft/50 p-3">
              <p className="text-[11px] font-semibold text-ink-secondary">
                {t('treasuryReports:reports.totalInflow')}
              </p>
              <p dir="ltr" className="mt-1 font-mono text-[14.5px] font-bold text-success-strong tabular-nums">
                +{formatTreasuryMoney(report.totalCustomerTopUpsInflow, decimalsMap, report.currencyCode)}
              </p>
            </div>
            <div className="rounded-[12px] border border-copper-border bg-copper-soft/50 p-3">
              <p className="text-[11px] font-semibold text-ink-secondary">
                {t('treasuryReports:reports.totalOutflow')}
              </p>
              <p dir="ltr" className="mt-1 font-mono text-[14.5px] font-bold text-copper tabular-nums">
                -{formatTreasuryMoney(report.totalCustomerPayoutsOutflow, decimalsMap, report.currencyCode)}
              </p>
            </div>
            <div className="rounded-[12px] border border-primary-border bg-primary-soft/50 p-3">
              <p className="text-[11px] font-semibold text-ink-secondary">
                {t('treasuryReports:reports.netCashflow')}
              </p>
              <p dir="ltr" className="mt-1 font-mono text-[14.5px] font-bold text-primary-text tabular-nums">
                {formatTreasuryMoney(report.netOperatingCashflow, decimalsMap, report.currencyCode)}
              </p>
            </div>
          </div>

          {/* 4-Interval CSS Bar Chart (Zero external chart libs) */}
          <div className="grid grid-cols-4 gap-3 pt-2">
            {report.timeBuckets.map((b) => {
              const inH = Math.max(4, Math.round((b.inflowAmount / maxBucketVal) * 100));
              const outH = Math.max(4, Math.round((b.outflowAmount / maxBucketVal) * 100));
              return (
                <div key={b.bucketIndex} className="flex flex-col items-center gap-2">
                  <div className="flex h-36 w-full items-end justify-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface-subtle px-2 pb-2 pt-4">
                    <div
                      title={`+${formatTreasuryMoney(b.inflowAmount, decimalsMap, report.currencyCode)}`}
                      className="w-5 rounded-t-[6px] bg-success transition-all"
                      style={{ height: `${inH}%` }}
                    />
                    <div
                      title={`-${formatTreasuryMoney(b.outflowAmount, decimalsMap, report.currencyCode)}`}
                      className="w-5 rounded-t-[6px] bg-copper-accent transition-all"
                      style={{ height: `${outH}%` }}
                    />
                  </div>
                  <span className="text-center text-[11px] font-semibold text-ink-muted">
                    {isArabic ? b.labelAr : b.labelEn}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Revenue Breakdown */}
        <section className="admin-surface-card flex flex-col justify-between gap-4 rounded-[16px] border border-line-subtle bg-surface p-5 lg:col-span-5">
          <div className="space-y-4">
            <h3 className="text-[15px] font-bold text-ink">
              {t('treasuryReports:reports.revenueTitle')}
            </h3>

            <div className="rounded-[13px] border border-success-border bg-success-soft/45 p-3.5">
              <p dir="ltr" className="font-mono text-[24px] font-bold text-success-strong tabular-nums">
                {formatTreasuryMoney(report.totalEarnedRevenue, decimalsMap, report.currencyCode)}
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-ink-body">
                    {t('treasuryReports:reports.escrowCommissions')}
                  </span>
                  <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                    {formatTreasuryMoney(report.escrowCommissionsRevenue, decimalsMap, report.currencyCode)} ({escrowPct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${escrowPct}%` }} />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-ink-body">
                    {t('treasuryReports:reports.payoutFees')}
                  </span>
                  <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                    {formatTreasuryMoney(report.payoutFeesRevenue, decimalsMap, report.currencyCode)} ({payoutPct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div className="h-full rounded-full bg-copper-accent" style={{ width: `${payoutPct}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="divide-y divide-line-subtle rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 text-[12px]">
            <div className="flex items-center justify-between py-2">
              <span className="text-ink-muted">{t('treasuryReports:reports.fundingSummary')}</span>
              <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                {formatTreasuryMoney(report.totalCapitalFundingInflow, decimalsMap, report.currencyCode)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-ink-muted">{t('treasuryReports:reports.internalVolume')}</span>
              <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                {formatTreasuryMoney(report.totalInternalTransfersVolume, decimalsMap, report.currencyCode)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-ink-muted">{t('treasuryReports:reports.transferExpenses')}</span>
              <span dir="ltr" className="font-mono font-bold text-danger-strong tabular-nums">
                {formatTreasuryMoney(report.transferFeeExpenses, decimalsMap, report.currencyCode)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Channel Performance Cards */}
      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-[15px] font-bold text-ink">
          <AppIcon name="building" size="xs" />
          <span>{t('treasuryReports:reports.channelsTitle')}</span>
        </h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {report.providerChannels.map((ch) => {
            const name = isArabic ? ch.providerNameAr : ch.providerNameEn;
            return (
              <article
                key={ch.providerId}
                className="admin-surface-card space-y-3 rounded-[16px] border border-line-subtle bg-surface p-4"
              >
                <div className="flex items-center gap-3">
                  <ProviderBrandBadge
                    providerCode={ch.providerCode}
                    category={ch.providerCategory}
                    logoUrl={ch.providerLogoUrl}
                    alt={name}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold text-ink">{name}</p>
                    <p dir="ltr" className="font-mono text-[12px] font-bold text-primary-text tabular-nums">
                      {t('treasuryReports:reports.channelLiquidity')}:{' '}
                      {formatTreasuryMoney(ch.currentLiquidityBalance, decimalsMap, ch.currencyCode)}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 rounded-[11px] border border-line-subtle bg-surface-subtle p-3 text-[12px]">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">
                      {t('treasuryReports:reports.topupsCount', { count: ch.topUpCount })}
                    </span>
                    <span dir="ltr" className="font-mono font-bold text-success-strong tabular-nums">
                      +{formatTreasuryMoney(ch.topUpTotalAmount, decimalsMap, ch.currencyCode)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">
                      {t('treasuryReports:reports.payoutsCount', { count: ch.payoutCount })}
                    </span>
                    <span dir="ltr" className="font-mono font-bold text-danger-strong tabular-nums">
                      -{formatTreasuryMoney(ch.payoutTotalAmount, decimalsMap, ch.currencyCode)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-line-subtle pt-1.5">
                    <span className="text-ink-muted">{t('treasuryReports:reports.channelFees')}</span>
                    <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                      {formatTreasuryMoney(ch.earnedFeesAmount, decimalsMap, ch.currencyCode)}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
