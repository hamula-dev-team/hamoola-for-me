import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ProviderBrandBadge } from '../../finance-providers/index.ts';
import {
  formatShortTreasuryName,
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

/** Clean executive monitor cards for Hamoola bank, e-wallet, and remittance treasury accounts. */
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
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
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
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {accounts.map((acc) => {
        const providerName = isArabic ? acc.providerNameAr : acc.providerNameEn;
        const displayName = formatShortTreasuryName(
          isArabic ? acc.accountDisplayNameAr : acc.accountDisplayNameEn,
          providerName,
        );
        const isNegative = acc.currentLedgerBalance < 0;
        const hasActivity = acc.totalInflowAmount > 0 || acc.totalOutflowAmount > 0;
        const restrictionBadge = !acc.isActive
          ? t('treasuryReports:cards.inactiveBadge')
          : acc.isAllowedForTopup && !acc.isAllowedForPayoutSource
            ? t('treasuryReports:cards.topupOnlyBadge')
            : !acc.isAllowedForTopup && acc.isAllowedForPayoutSource
              ? t('treasuryReports:cards.payoutOnlyBadge')
              : null;

        return (
          <article
            key={acc.platformAccountId}
            className={`admin-surface-card flex flex-col overflow-hidden rounded-[16px] border bg-surface transition-colors ${
              isNegative
                ? 'border-danger-border bg-danger-subtle/20'
                : 'border-line-subtle hover:border-line'
            } ${acc.isActive ? '' : 'opacity-80'}`}
          >
            <div className="flex flex-1 flex-col gap-4 p-5">
              {/* Row 1: Brand Icon + Short Name + Currency Badge */}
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
                    <h3 className="truncate text-[14.5px] font-bold text-ink" title={displayName}>
                      {displayName}
                    </h3>
                    {/* Row 2: Account Number + subtle icon copy button */}
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span
                        dir="ltr"
                        className="truncate font-mono text-[12px] font-medium text-ink-muted tabular-nums"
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
                        title={
                          copiedId === acc.platformAccountId
                            ? t('treasuryReports:actions.copied')
                            : t('treasuryReports:actions.copy')
                        }
                        aria-label={
                          copiedId === acc.platformAccountId
                            ? t('treasuryReports:actions.copied')
                            : t('treasuryReports:actions.copy')
                        }
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[6px] text-ink-muted transition hover:bg-surface-subtle hover:text-primary-text"
                      >
                        <AppIcon
                          name={copiedId === acc.platformAccountId ? 'check' : 'copy'}
                          size="xs"
                        />
                      </button>
                    </div>
                  </div>
                </div>

                <span
                  dir="ltr"
                  className="shrink-0 rounded-md bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-bold text-ink-secondary"
                >
                  {acc.currencyCode}
                </span>
              </div>

              {/* Row 3: Crisp Balance directly on card surface (no nested bordered box) */}
              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-ink-muted">
                    {t('treasuryReports:cards.bookBalance')}
                  </span>
                  {restrictionBadge && (
                    <StatusBadge
                      label={restrictionBadge}
                      tone={acc.isActive ? 'neutral' : 'danger'}
                    />
                  )}
                </div>

                <p
                  dir="ltr"
                  className={`text-start font-mono text-[22px] font-bold tracking-tight tabular-nums ${
                    isNegative ? 'text-danger-strong' : 'text-ink'
                  }`}
                >
                  {formatTreasuryMoney(
                    acc.currentLedgerBalance,
                    decimalsMap,
                    acc.currencyCode,
                  )}
                </p>

                {hasActivity && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[12px] font-semibold">
                    {acc.totalInflowAmount > 0 && (
                      <span className="inline-flex items-center gap-1 text-success-strong">
                        <span className="font-medium text-ink-muted">{t('treasuryReports:cards.inflowShort')}</span>
                        <span dir="ltr" className="font-mono font-bold tabular-nums">
                          +{acc.totalInflowAmount.toLocaleString('en-US')}
                        </span>
                      </span>
                    )}
                    {acc.totalOutflowAmount > 0 && (
                      <span className="inline-flex items-center gap-1 text-danger-strong">
                        <span className="font-medium text-ink-muted">{t('treasuryReports:cards.outflowShort')}</span>
                        <span dir="ltr" className="font-mono font-bold tabular-nums">
                          -{acc.totalOutflowAmount.toLocaleString('en-US')}
                        </span>
                      </span>
                    )}
                  </div>
                )}

                {isNegative && (
                  <p className="pt-1 text-[11.5px] font-semibold text-danger-strong">
                    {t('treasuryReports:cards.negativeWarningShort')}
                  </p>
                )}

                {acc.lastReconciliationStatus === 'Matched' && (
                  <div className="pt-1">
                    <StatusBadge
                      label={t('treasuryReports:cards.matchedShort')}
                      tone="success"
                    />
                  </div>
                )}
                {acc.lastReconciliationStatus === 'Discrepancy' && (
                  <div className="pt-1">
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
                  </div>
                )}
              </div>

              {/* Row 4: Balanced Actions Footer */}
              <div className="mt-auto grid grid-cols-2 gap-2 border-t border-line-subtle pt-3.5">
                <button
                  type="button"
                  onClick={() => onOpenStatement(acc)}
                  className="admin-btn-press inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink-body transition hover:bg-surface-subtle hover:text-ink"
                >
                  <AppIcon name="fileText" size="xs" />
                  <span>{t('treasuryReports:actions.viewStatement')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenReconcile(acc)}
                  className="admin-btn-press inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3 text-[12.5px] font-bold text-primary-text transition hover:bg-primary hover:text-on-accent"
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
