import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ProviderBrandBadge } from '../../finance-providers/index.ts';
import {
  formatTreasuryMoney,
  type TreasuryReconciliationSnapshotDto,
} from '../types/treasuryReports.types.ts';

export interface ReconciliationLogTableProps {
  snapshots: TreasuryReconciliationSnapshotDto[];
  loading: boolean;
  decimalsMap: Record<string, number>;
}

/** Audit log table of recorded bank/wallet statement reconciliation certificates. */
export function ReconciliationLogTable({
  snapshots,
  loading,
  decimalsMap,
}: ReconciliationLogTableProps) {
  const { t, i18n } = useTranslation(['treasuryReports']);
  const isArabic = i18n.language === 'ar';

  if (loading) {
    return (
      <div className="admin-surface-card space-y-3 rounded-[16px] border border-line-subtle bg-surface p-5">
        {[1, 2, 3].map((idx) => (
          <div key={idx} className="h-10 animate-pulse rounded bg-surface-subtle" />
        ))}
      </div>
    );
  }

  if (snapshots.length === 0) {
    return (
      <EmptyState
        icon="shieldCheck"
        title={t('treasuryReports:reconciliations.emptyTitle')}
        description={t('treasuryReports:reconciliations.emptyDesc')}
      />
    );
  }

  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
              <th className="px-4 py-3 text-start">{t('treasuryReports:reconciliations.columns.checkedAt')}</th>
              <th className="px-4 py-3 text-start">{t('treasuryReports:reconciliations.columns.account')}</th>
              <th className="px-4 py-3 text-start">{t('treasuryReports:reconciliations.columns.ledgerBalance')}</th>
              <th className="px-4 py-3 text-start">{t('treasuryReports:reconciliations.columns.actualBalance')}</th>
              <th className="px-4 py-3 text-start">{t('treasuryReports:reconciliations.columns.variance')}</th>
              <th className="px-4 py-3 text-start">{t('treasuryReports:reconciliations.columns.status')}</th>
              <th className="px-4 py-3 text-start">{t('treasuryReports:reconciliations.columns.reference')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {snapshots.map((snap) => {
              const matched = snap.reconciliationStatus === 'Matched';
              const accName = isArabic
                ? snap.accountDisplayNameAr
                : snap.accountDisplayNameEn;
              return (
                <tr key={snap.snapshotId} className="hover:bg-surface-subtle">
                  <td dir="ltr" className="px-4 py-3 text-[12px] text-ink-muted tabular-nums">
                    {new Date(snap.checkedAtUtc).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <ProviderBrandBadge
                        providerCode={snap.providerCode}
                        category={snap.providerCategory}
                        logoUrl={snap.providerLogoUrl}
                        alt={accName}
                        size="md"
                      />
                      <div>
                        <p className="text-[13px] font-bold text-ink">{accName}</p>
                        <p dir="ltr" className="font-mono text-[11px] text-ink-muted tabular-nums">
                          {snap.accountNumberOrIdentifier}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td dir="ltr" className="px-4 py-3 font-mono text-[13px] font-semibold text-ink tabular-nums">
                    {formatTreasuryMoney(snap.ledgerBalanceAtCheck, decimalsMap, snap.currencyCode)}
                  </td>
                  <td dir="ltr" className="px-4 py-3 font-mono text-[13px] font-bold text-ink tabular-nums">
                    {formatTreasuryMoney(snap.actualReportedBalance, decimalsMap, snap.currencyCode)}
                  </td>
                  <td
                    dir="ltr"
                    className={`px-4 py-3 font-mono text-[13px] font-bold tabular-nums ${
                      matched ? 'text-success-strong' : 'text-warning-strong'
                    }`}
                  >
                    {formatTreasuryMoney(snap.varianceAmount, decimalsMap, snap.currencyCode)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={
                        matched
                          ? t('treasuryReports:reconciliations.matched')
                          : t('treasuryReports:reconciliations.discrepancy')
                      }
                      tone={matched ? 'success' : 'warning'}
                      showDot={!matched}
                    />
                  </td>
                  <td dir="ltr" className="px-4 py-3 font-mono text-[12px] text-ink-secondary">
                    {snap.statementReference || '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
