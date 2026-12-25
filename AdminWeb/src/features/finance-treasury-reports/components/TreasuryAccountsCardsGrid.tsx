import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ProviderBrandBadge } from '../../finance-providers/index.ts';
import {
  formatTreasuryMoney,
  type TreasuryAccountMonitorDto,
} from '../types/treasuryReports.types.ts';

export interface TreasuryAccountsCardsGridProps {
  accounts: TreasuryAccountMonitorDto[];
  loading: boolean;
  apiUnavailable: boolean;
  decimalsMap: Record<string, number>;
  onOpenStatement: (account: TreasuryAccountMonitorDto) => void;
  onOpenReconcile: (account: TreasuryAccountMonitorDto) => void;
  onRetry: () => void;
}

function railColor(acc: TreasuryAccountMonitorDto): string {
  if (acc.currentLedgerBalance < 0) return 'bg-danger';
  if (!acc.isActive) return 'bg-ink-faint';
  if (acc.providerCategory === 'Bank') return 'bg-primary';
  if (acc.providerCategory === 'MobileEWallet') return 'bg-success';
  return 'bg-copper-accent';
}

/** Elevated dual-theme monitor cards for Hamoola bank, e-wallet, and remittance treasury accounts. */
export function TreasuryAccountsCardsGrid({
  accounts,
  loading,
  apiUnavailable,
  decimalsMap,
  onOpenStatement,
  onOpenReconcile,
  onRetry,
}: TreasuryAccountsCardsGridProps) {
  const { t, i18n } = useTranslation(['treasuryReports', 'common']);
  const isArabic = i18n.language === 'ar';
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (accountId: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedId(accountId);
    window.setTimeout(
      () => setCopiedId((prev) => (prev === accountId ? null : prev)),
      1800,
    );
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((idx) => (
          <div
            key={idx}
            className="admin-surface-card space-y-4 rounded-[16px] border border-line-subtle bg-surface p-4"
          >
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 animate-pulse rounded-[12px] bg-line-subtle" />
              <div className="space-y-2">
                <div className="h-3.5 w-36 animate-pulse rounded bg-line-subtle" />
                <div className="h-3 w-24 animate-pulse rounded bg-canvas" />
              </div>
            </div>
            <div className="h-20 animate-pulse rounded-[12px] bg-surface-subtle" />
            <div className="h-9 animate-pulse rounded-[10px] bg-line-subtle" />
          </div>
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
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {accounts.map((acc) => {
        const displayName = isArabic
          ? acc.accountDisplayNameAr
          : acc.accountDisplayNameEn;
        const isNegative = acc.currentLedgerBalance < 0;
        const limitPct =
          acc.dailyCollectionLimit && acc.dailyCollectionLimit > 0
            ? Math.min(
                100,
                Math.round(
                  (acc.todayCollectionTotal / acc.dailyCollectionLimit) * 100,
                ),
              )
            : 0;

        return (
          <article
            key={acc.platformAccountId}
            className={`admin-surface-card flex flex-col overflow-hidden rounded-[16px] border bg-surface transition-colors ${
              isNegative ? 'border-danger-border' : 'border-line-subtle hover:border-line'
            } ${acc.isActive ? '' : 'opacity-80'}`}
          >
            <div className={`h-1.5 w-full ${railColor(acc)}`} aria-hidden="true" />

            <div className="flex flex-1 flex-col gap-3.5 p-4">
              {/* Header: Provider Brand + Account Name + Currency */}
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <ProviderBrandBadge
                    providerCode={acc.providerCode}
                    category={acc.providerCategory}
                    logoUrl={acc.providerLogoUrl}
                    alt={displayName}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-[14px] font-bold text-ink">
                      {displayName}
                    </h3>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span
                        dir="ltr"
                        className="truncate font-mono text-[11.5px] font-semibold text-ink-muted tabular-nums"
                      >
                        {acc.accountNumberOrIdentifier}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            acc.platformAccountId,
                            acc.accountNumberOrIdentifier,
                          )
                        }
                        className="inline-flex h-5 cursor-pointer items-center gap-1 rounded border border-line-subtle bg-surface-subtle px-1.5 text-[10.5px] font-semibold text-ink-secondary hover:text-primary-text"
                      >
                        <AppIcon
                          name={copiedId === acc.platformAccountId ? 'check' : 'copy'}
                          size="xs"
                        />
                        <span>
                          {copiedId === acc.platformAccountId
                            ? t('treasuryReports:actions.copied')
                            : t('treasuryReports:actions.copy')}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                <span
                  dir="ltr"
                  className="shrink-0 rounded-md bg-primary-soft px-2 py-0.5 font-mono text-[11px] font-bold text-primary-text"
                >
                  {acc.currencyCode}
                </span>
              </div>

              {/* Balance Box + Inflow/Outflow */}
              <div
                className={`rounded-[12px] border p-3 ${
                  isNegative
                    ? 'border-danger-border bg-danger-subtle'
                    : 'border-line-subtle bg-surface-subtle'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-ink-muted">
                    {t('treasuryReports:cards.bookBalance')}
                  </span>
                  <div className="flex items-center gap-1">
                    {!acc.isActive && (
                      <StatusBadge
                        label={t('treasuryReports:cards.inactiveBadge')}
                        tone="neutral"
                      />
                    )}
                    {acc.isAllowedForTopup && (
                      <span className="rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-bold text-success-strong">
                        {t('treasuryReports:cards.topupBadge')}
                      </span>
                    )}
                    {acc.isAllowedForPayoutSource && (
                      <span className="rounded bg-info-soft px-1.5 py-0.5 text-[10px] font-bold text-info-strong">
                        {t('treasuryReports:cards.payoutBadge')}
                      </span>
                    )}
                  </div>
                </div>

                <p
                  dir="ltr"
                  className={`mt-1.5 font-mono text-[18px] font-bold tabular-nums ${
                    isNegative ? 'text-danger-strong' : 'text-ink'
                  }`}
                >
                  {formatTreasuryMoney(
                    acc.currentLedgerBalance,
                    decimalsMap,
                    acc.currencyCode,
                  )}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-2 text-[11.5px]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 font-semibold text-success-strong">
                    <span>{t('treasuryReports:cards.inflow')}:</span>
                    <span dir="ltr" className="font-mono font-bold tabular-nums">
                      {acc.totalInflowAmount.toLocaleString('en-US')}
                    </span>
                  </span>

                  <span className="inline-flex items-center gap-1 rounded-full bg-danger-subtle px-2 py-0.5 font-semibold text-danger-strong">
                    <span>{t('treasuryReports:cards.outflow')}:</span>
                    <span dir="ltr" className="font-mono font-bold tabular-nums">
                      {acc.totalOutflowAmount.toLocaleString('en-US')}
                    </span>
                  </span>
                </div>
              </div>

              {/* Negative Alert OR Daily Limit */}
              {isNegative ? (
                <div className="flex items-start gap-2 rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[11.5px] font-semibold text-danger-strong">
                  <AppIcon name="shieldWarning" size="xs" />
                  <span>{t('treasuryReports:cards.negativeWarning')}</span>
                </div>
              ) : acc.dailyCollectionLimit ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-ink-muted">
                    <span>{t('treasuryReports:cards.todayCollection')}</span>
                    <span dir="ltr" className="font-mono tabular-nums">
                      {acc.todayCollectionTotal.toLocaleString('en-US')} /{' '}
                      {acc.dailyCollectionLimit.toLocaleString('en-US')}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${limitPct}%` }}
                    />
                  </div>
                </div>
              ) : null}

              {/* Last Reconciliation Status */}
              <div>
                {acc.lastReconciliationStatus === 'Matched' ? (
                  <StatusBadge
                    label={t('treasuryReports:cards.matched100')}
                    tone="success"
                  />
                ) : acc.lastReconciliationStatus === 'Discrepancy' ? (
                  <StatusBadge
                    label={t('treasuryReports:cards.discrepancy', {
                      variance: formatTreasuryMoney(
                        acc.lastReconciliationVariance ?? 0,
                        decimalsMap,
                        acc.currencyCode,
                      ),
                    })}
                    tone="warning"
                    showDot
                  />
                ) : (
                  <StatusBadge
                    label={t('treasuryReports:cards.notReconciled')}
                    tone="neutral"
                  />
                )}
              </div>

              {/* Actions Footer */}
              <div className="mt-auto grid grid-cols-2 gap-2 border-t border-line-subtle pt-3">
                <button
                  type="button"
                  onClick={() => onOpenStatement(acc)}
                  className="admin-btn-press inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink-body hover:bg-surface-subtle hover:text-ink"
                >
                  <AppIcon name="fileText" size="xs" />
                  <span>{t('treasuryReports:actions.viewStatement')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenReconcile(acc)}
                  className="admin-btn-press inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3 text-[12.5px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
                >
                  <AppIcon name="shieldCheck" size="xs" />
                  <span>{t('treasuryReports:actions.reconcileBank')}</span>
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
