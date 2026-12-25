import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ProviderBrandBadge } from '../../finance-providers/index.ts';
import {
  formatTreasuryMoney,
  type TreasuryAccountMonitorDto,
} from '../types/treasuryReports.types.ts';

export interface TreasuryAccountsTableProps {
  accounts: TreasuryAccountMonitorDto[];
  loading: boolean;
  apiUnavailable: boolean;
  decimalsMap: Record<string, number>;
  onOpenStatement: (account: TreasuryAccountMonitorDto) => void;
  onOpenReconcile: (account: TreasuryAccountMonitorDto) => void;
  onRetry: () => void;
}

/** Full-width table view matching the Treasury Monitor Cards. */
export function TreasuryAccountsTable({
  accounts,
  loading,
  apiUnavailable,
  decimalsMap,
  onOpenStatement,
  onOpenReconcile,
  onRetry,
}: TreasuryAccountsTableProps) {
  const { t, i18n } = useTranslation(['treasuryReports', 'common']);
  const isArabic = i18n.language === 'ar';

  if (loading) {
    return (
      <div className="admin-surface-card space-y-3 rounded-[16px] border border-line-subtle bg-surface p-5">
        {[1, 2, 3, 4].map((idx) => (
          <div key={idx} className="h-10 animate-pulse rounded bg-surface-subtle" />
        ))}
      </div>
    );
  }

  if (accounts.length === 0) {
    return apiUnavailable ? (
      <EmptyState
        icon="shieldCheck"
        title={t('treasuryReports:empty.noBackendTitle')}
        description={t('treasuryReports:empty.noBackendDesc')}
        actionLabel={t('common:actions.refresh')}
        onAction={onRetry}
      />
    ) : (
      <EmptyState
        icon="wallet"
        title={t('treasuryReports:empty.noAccountsTitle')}
        description={t('treasuryReports:empty.noAccountsDesc')}
      />
    );
  }

  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
              <th className="px-4 py-3 text-start">{t('treasuryReports:table.account')}</th>
              <th className="px-4 py-3 text-start">{t('treasuryReports:table.identifier')}</th>
              <th className="px-4 py-3 text-start">{t('treasuryReports:table.currentBalance')}</th>
              <th className="px-4 py-3 text-start">{t('treasuryReports:table.inflow')}</th>
              <th className="px-4 py-3 text-start">{t('treasuryReports:table.outflow')}</th>
              <th className="px-4 py-3 text-start">{t('treasuryReports:table.lastAudit')}</th>
              <th className="w-56 px-4 py-3 text-end">{t('treasuryReports:table.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {accounts.map((acc) => {
              const displayName = isArabic
                ? acc.accountDisplayNameAr
                : acc.accountDisplayNameEn;
              const isNegative = acc.currentLedgerBalance < 0;

              return (
                <tr key={acc.platformAccountId} className="hover:bg-surface-subtle">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <ProviderBrandBadge
                        providerCode={acc.providerCode}
                        category={acc.providerCategory}
                        logoUrl={acc.providerLogoUrl}
                        alt={displayName}
                        size="md"
                      />
                      <div>
                        <p className="text-[13px] font-bold text-ink">{displayName}</p>
                        <p className="text-[11.5px] text-ink-muted">
                          {isArabic ? acc.providerNameAr : acc.providerNameEn}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td
                    dir="ltr"
                    className="px-4 py-3.5 font-mono text-[12.5px] font-semibold text-ink-secondary tabular-nums"
                  >
                    {acc.accountNumberOrIdentifier}
                  </td>

                  <td className="px-4 py-3.5">
                    <span
                      dir="ltr"
                      className={`font-mono text-[13.5px] font-bold tabular-nums ${
                        isNegative ? 'text-danger-strong' : 'text-ink'
                      }`}
                    >
                      {formatTreasuryMoney(
                        acc.currentLedgerBalance,
                        decimalsMap,
                        acc.currencyCode,
                      )}
                    </span>
                  </td>

                  <td
                    dir="ltr"
                    className="px-4 py-3.5 font-mono text-[12.5px] font-semibold text-success-strong tabular-nums"
                  >
                    +{acc.totalInflowAmount.toLocaleString('en-US')}
                  </td>

                  <td
                    dir="ltr"
                    className="px-4 py-3.5 font-mono text-[12.5px] font-semibold text-danger-strong tabular-nums"
                  >
                    -{acc.totalOutflowAmount.toLocaleString('en-US')}
                  </td>

                  <td className="px-4 py-3.5">
                    {acc.lastReconciliationStatus === 'Matched' ? (
                      <StatusBadge
                        label={t('treasuryReports:reconciliations.matched')}
                        tone="success"
                      />
                    ) : acc.lastReconciliationStatus === 'Discrepancy' ? (
                      <StatusBadge
                        label={t('treasuryReports:reconciliations.discrepancy')}
                        tone="warning"
                        showDot
                      />
                    ) : (
                      <StatusBadge
                        label={t('treasuryReports:cards.notReconciled')}
                        tone="neutral"
                      />
                    )}
                  </td>

                  <td className="px-4 py-3.5 text-end">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenStatement(acc)}
                        className="admin-btn-press inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-line bg-surface px-2.5 text-[12px] font-bold text-ink-body hover:bg-surface-subtle"
                      >
                        <AppIcon name="fileText" size="xs" />
                        <span>{t('treasuryReports:actions.viewStatement')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReconcile(acc)}
                        className="admin-btn-press inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-primary-border bg-primary-soft px-2.5 text-[12px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
                      >
                        <AppIcon name="shieldCheck" size="xs" />
                        <span>{t('treasuryReports:actions.reconcileBank')}</span>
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
  );
}
