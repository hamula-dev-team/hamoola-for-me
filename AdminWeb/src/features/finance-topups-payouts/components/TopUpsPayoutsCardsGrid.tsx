import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import {
  StatusBadge,
  type StatusBadgeTone,
} from '../../../shared/components/ui/StatusBadge.tsx';
import { ProviderBrandBadge } from '../../finance-providers/index.ts';
import {
  extractNameInitials,
  formatOwnerRoleLabel,
} from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import {
  computeQueueSla,
  formatMoneyAmount,
  isPayoutActionable,
  isTopUpActionable,
  type PayoutRequestDto,
  type PayoutStatus,
  type TopUpStatus,
  type TopUpsPayoutsTabKey,
  type WalletTopUpRequestDto,
} from '../types/topupsPayouts.types.ts';

export interface TopUpsPayoutsCardsGridProps {
  tab: TopUpsPayoutsTabKey;
  topups: WalletTopUpRequestDto[];
  payouts: PayoutRequestDto[];
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  topupSlaMinutes: number;
  payoutSlaMinutes: number;
  decimalsMap: Record<string, number>;
  onInspectTopUp: (row: WalletTopUpRequestDto) => void;
  onInspectPayout: (row: PayoutRequestDto) => void;
  onClearFilters: () => void;
  onRetry: () => void;
}

function resolveTopUpTone(status: TopUpStatus): StatusBadgeTone {
  switch (status) {
    case 'ApprovedCredited':
      return 'success';
    case 'PendingFinanceReview':
    case 'PendingPayment':
      return 'info';
    case 'Rejected':
    case 'Failed':
      return 'danger';
    case 'Expired':
      return 'neutral';
  }
}

function resolvePayoutTone(status: PayoutStatus): StatusBadgeTone {
  switch (status) {
    case 'Disbursed':
      return 'success';
    case 'PendingFinanceReview':
      return 'info';
    case 'ApprovedProcessing':
      return 'warning';
    case 'Rejected':
    case 'Failed':
      return 'danger';
  }
}

function SlaPill({
  createdAtUtc,
  slaMinutes,
  active,
}: {
  createdAtUtc: string;
  slaMinutes: number;
  active: boolean;
}) {
  const { t } = useTranslation('topupsPayouts');
  const sla = computeQueueSla(createdAtUtc, slaMinutes, active);
  if (sla.state === 'Closed') {
    return (
      <span dir="ltr" className="text-[11.5px] font-medium text-ink-muted tabular-nums">
        {new Date(createdAtUtc).toLocaleDateString()}
      </span>
    );
  }
  const tone: StatusBadgeTone =
    sla.state === 'Breached'
      ? 'danger'
      : sla.state === 'NearBreach'
        ? 'warning'
        : 'neutral';
  const key =
    sla.state === 'Breached'
      ? 'sla.breached'
      : sla.state === 'NearBreach'
        ? 'sla.nearBreach'
        : 'sla.onTrack';
  return (
    <StatusBadge
      label={t(key, { minutes: sla.elapsedMinutes })}
      tone={tone}
      showDot={sla.state === 'Breached'}
    />
  );
}

/** Elevated dual-theme card grid for reviewing Wallet Top-Ups & External Payouts. */
export function TopUpsPayoutsCardsGrid({
  tab,
  topups,
  payouts,
  loading,
  apiUnavailable,
  hasActiveFilters,
  topupSlaMinutes,
  payoutSlaMinutes,
  decimalsMap,
  onInspectTopUp,
  onInspectPayout,
  onClearFilters,
  onRetry,
}: TopUpsPayoutsCardsGridProps) {
  const { t, i18n } = useTranslation(['topupsPayouts', 'userAccounts', 'common']);
  const isArabic = i18n.language === 'ar';
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = (id: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="admin-surface-card space-y-4 rounded-[16px] border border-line-subtle bg-surface p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 animate-pulse rounded-[12px] bg-line-subtle" />
                <div className="space-y-2">
                  <div className="h-3.5 w-32 animate-pulse rounded bg-line-subtle" />
                  <div className="h-3 w-20 animate-pulse rounded bg-canvas" />
                </div>
              </div>
              <div className="h-6 w-20 animate-pulse rounded-full bg-canvas" />
            </div>
            <div className="h-20 animate-pulse rounded-[12px] bg-surface-subtle" />
            <div className="h-9 animate-pulse rounded-[10px] bg-line-subtle" />
          </div>
        ))}
      </div>
    );
  }

  const count = tab === 'topups' ? topups.length : payouts.length;

  if (count === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          icon="search"
          title={t('topupsPayouts:empty.noFilterMatchesTitle')}
          description={t('topupsPayouts:empty.noFilterMatchesDescription')}
          actionLabel={t('common:actions.resetFilters')}
          onAction={onClearFilters}
        />
      );
    }

    if (apiUnavailable) {
      return (
        <EmptyState
          icon="wallet"
          title={t('topupsPayouts:empty.noBackendTitle')}
          description={t('topupsPayouts:empty.noBackendDescription')}
          actionLabel={t('common:actions.refresh')}
          onAction={onRetry}
        />
      );
    }

    return (
      <EmptyState
        icon={tab === 'topups' ? 'coins' : 'wallet'}
        title={
          tab === 'topups'
            ? t('topupsPayouts:empty.noTopUpsTitle')
            : t('topupsPayouts:empty.noPayoutsTitle')
        }
        description={
          tab === 'topups'
            ? t('topupsPayouts:empty.noTopUpsDescription')
            : t('topupsPayouts:empty.noPayoutsDescription')
        }
      />
    );
  }

  if (tab === 'topups') {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {topups.map((item) => {
          const actionable = isTopUpActionable(item.topupStatus);
          const codeLabel =
            item.requestCode || `TOP-${item.topupRequestId.slice(0, 6).toUpperCase()}`;
          const providerTitle = isArabic ? item.providerNameAr : item.providerNameEn;
          const platTitle = isArabic
            ? item.platformAccountDisplayAr
            : item.platformAccountDisplayEn;

          return (
            <article
              key={item.topupRequestId}
              className="admin-surface-card flex flex-col justify-between gap-3.5 rounded-[16px] border border-line-subtle bg-surface p-4 transition hover:border-primary/40"
            >
              {/* Header: Brand Plate + Provider + Status */}
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-3">
                  <ProviderBrandBadge
                    providerCode={item.providerCode}
                    category={item.providerCategory}
                    logoUrl={item.providerLogoUrl}
                    alt={providerTitle}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <h3 className="truncate text-[14px] font-bold text-ink">
                      {providerTitle}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-ink-muted">
                      <span>{t(`topupsPayouts:methods.${item.topupMethod}`)}</span>
                      <span>•</span>
                      <span dir="ltr" className="font-mono font-semibold tabular-nums">
                        {codeLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <StatusBadge
                  label={t(`topupsPayouts:topupStatuses.${item.topupStatus}`)}
                  tone={resolveTopUpTone(item.topupStatus)}
                  showDot={actionable}
                />
              </div>

              {/* Financial Value + Receiving Treasury + Copyable Reference */}
              <div className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[12px] font-semibold text-ink-muted">
                    {t('topupsPayouts:drawer.amountLabel')}
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono text-[17px] font-extrabold text-primary-text tabular-nums"
                  >
                    +{formatMoneyAmount(item.amount, decimalsMap, item.currencyCode)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-2 text-[12px]">
                  <span className="shrink-0 text-ink-muted">
                    {t('topupsPayouts:cards.toHamoulaAccount')}
                  </span>
                  <span className="truncate font-semibold text-ink" title={platTitle}>
                    {item.platformAccountIdentifier}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="shrink-0 text-ink-muted">
                    {t('topupsPayouts:cards.transferRef')}
                  </span>
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span
                      dir="ltr"
                      className="truncate font-mono font-bold text-ink tabular-nums"
                    >
                      {item.externalReferenceNumber || '—'}
                    </span>
                    {item.externalReferenceNumber && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(item.topupRequestId, item.externalReferenceNumber ?? '')
                        }
                        className="inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-line-subtle bg-surface px-1.5 text-[10.5px] font-semibold text-ink-secondary hover:text-ink"
                      >
                        <AppIcon name="copy" size="xs" />
                        <span>
                          {copiedId === item.topupRequestId
                            ? t('topupsPayouts:actions.copied')
                            : t('topupsPayouts:actions.copy')}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Depositor Footer + SLA + Review CTA */}
              <div className="space-y-3 pt-0.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary-border bg-primary-soft text-[11.5px] font-bold text-primary-text">
                      {extractNameInitials(item.ownerDisplayName)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-ink">
                        {item.ownerDisplayName}
                      </p>
                      <p className="truncate text-[11.5px] font-medium text-ink-muted">
                        {formatOwnerRoleLabel(item.ownerRoleLabel, t)}
                      </p>
                    </div>
                  </div>

                  <SlaPill
                    createdAtUtc={item.createdAtUtc}
                    slaMinutes={topupSlaMinutes}
                    active={actionable}
                  />
                </div>

                {item.reviewNotes && !actionable && (
                  <p className="truncate rounded-[9px] border border-line-subtle bg-canvas px-2.5 py-1.5 text-[11.5px] text-ink-secondary">
                    {item.reviewNotes}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => onInspectTopUp(item)}
                  className={`admin-btn-press flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] text-[12.5px] font-bold transition ${
                    actionable
                      ? 'bg-primary text-on-accent hover:bg-primary-hover'
                      : 'border border-line bg-surface text-ink-body hover:bg-surface-subtle'
                  }`}
                >
                  <AppIcon name={actionable ? 'shieldCheck' : 'eye'} size="xs" />
                  <span>
                    {actionable
                      ? t('topupsPayouts:actions.reviewTopUp')
                      : t('topupsPayouts:actions.view')}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  // Payout Cards
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {payouts.map((item) => {
        const actionable = isPayoutActionable(item.payoutStatus);
        const codeLabel =
          item.requestCode || `PAY-${item.payoutRequestId.slice(0, 6).toUpperCase()}`;
        const providerTitle = isArabic ? item.providerNameAr : item.providerNameEn;

        return (
          <article
            key={item.payoutRequestId}
            className="admin-surface-card flex flex-col justify-between gap-3.5 rounded-[16px] border border-line-subtle bg-surface p-4 transition hover:border-primary/40"
          >
            {/* Header: Brand Plate + Provider + Status */}
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <ProviderBrandBadge
                  providerCode={item.providerCode}
                  category={item.providerCategory}
                  logoUrl={item.providerLogoUrl}
                  alt={providerTitle}
                  size="lg"
                />
                <div className="min-w-0">
                  <h3 className="truncate text-[14px] font-bold text-ink">
                    {providerTitle}
                  </h3>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-ink-muted">
                    <span>{t(`topupsPayouts:methods.${item.payoutMethod}`)}</span>
                    <span>•</span>
                    <span dir="ltr" className="font-mono font-semibold tabular-nums">
                      {codeLabel}
                    </span>
                  </div>
                </div>
              </div>

              <StatusBadge
                label={t(`topupsPayouts:payoutStatuses.${item.payoutStatus}`)}
                tone={resolvePayoutTone(item.payoutStatus)}
                showDot={actionable}
              />
            </div>

            {/* Net Disbursement + Verified Beneficiary Account */}
            <div className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px] font-semibold text-ink-muted">
                  {t('topupsPayouts:columns.netAmount')}
                </span>
                <span
                  dir="ltr"
                  className="font-mono text-[17px] font-extrabold text-ink tabular-nums"
                >
                  {formatMoneyAmount(
                    item.netDisbursementAmount,
                    decimalsMap,
                    item.currencyCode,
                  )}
                </span>
              </div>

              <p className="text-[11px] text-ink-muted">
                {item.providerFeeAmount > 0
                  ? t('topupsPayouts:cards.grossAndFee', {
                      gross: formatMoneyAmount(
                        item.requestedAmount,
                        decimalsMap,
                        item.currencyCode,
                      ),
                      fee: formatMoneyAmount(
                        item.providerFeeAmount,
                        decimalsMap,
                        item.currencyCode,
                      ),
                    })
                  : t('topupsPayouts:cards.noFee')}
              </p>

              <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-2 text-[12px]">
                <span className="shrink-0 text-ink-muted">
                  {t('topupsPayouts:cards.beneficiaryAccount')}
                </span>
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    dir="ltr"
                    className="truncate font-mono font-bold text-ink tabular-nums"
                  >
                    {item.userAccountIdentifier}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(item.payoutRequestId, item.userAccountIdentifier)
                    }
                    className="inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-line-subtle bg-surface px-1.5 text-[10.5px] font-semibold text-ink-secondary hover:text-ink"
                  >
                    <AppIcon name="copy" size="xs" />
                    <span>
                      {copiedId === item.payoutRequestId
                        ? t('topupsPayouts:actions.copied')
                        : t('topupsPayouts:actions.copy')}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Owner Footer + SLA + Execute CTA */}
            <div className="space-y-3 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary-border bg-primary-soft text-[11.5px] font-bold text-primary-text">
                    {extractNameInitials(item.ownerDisplayName)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-bold text-ink">
                      {item.userBeneficiaryFullName || item.ownerDisplayName}
                    </p>
                    <p className="truncate text-[11.5px] font-medium text-ink-muted">
                      {formatOwnerRoleLabel(item.ownerRoleLabel, t)}
                    </p>
                  </div>
                </div>

                <SlaPill
                  createdAtUtc={item.createdAtUtc}
                  slaMinutes={payoutSlaMinutes}
                  active={actionable}
                />
              </div>

              {item.reviewNotes && !actionable && (
                <p className="truncate rounded-[9px] border border-line-subtle bg-canvas px-2.5 py-1.5 text-[11.5px] text-ink-secondary">
                  {item.reviewNotes}
                </p>
              )}

              <button
                type="button"
                onClick={() => onInspectPayout(item)}
                className={`admin-btn-press flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] text-[12.5px] font-bold transition ${
                  actionable
                    ? 'bg-primary text-on-accent hover:bg-primary-hover'
                    : 'border border-line bg-surface text-ink-body hover:bg-surface-subtle'
                }`}
              >
                <AppIcon name={actionable ? 'check' : 'eye'} size="xs" />
                <span>
                  {actionable
                    ? t('topupsPayouts:actions.reviewPayout')
                    : t('topupsPayouts:actions.view')}
                </span>
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
