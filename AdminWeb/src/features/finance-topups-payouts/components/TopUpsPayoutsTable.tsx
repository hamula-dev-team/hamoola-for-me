import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import {
  StatusBadge,
  type StatusBadgeTone,
} from '../../../shared/components/ui/StatusBadge.tsx';
import { ProviderBrandBadge } from '../../finance-providers/index.ts';
import { formatOwnerRoleLabel } from '../../finance-user-accounts/utils/formatOwnerRole.ts';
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

export interface TopUpsPayoutsTableProps {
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

function QueueSlaBadge({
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
    return <span className="text-[12px] text-ink-faint">{t('sla.closed')}</span>;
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

/** Full-width 100% operational table for Wallet Top-Ups & External Payouts. */
export function TopUpsPayoutsTable({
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
}: TopUpsPayoutsTableProps) {
  const { t, i18n } = useTranslation(['topupsPayouts', 'userAccounts', 'common']);
  const isArabic = i18n.language === 'ar';

  if (loading) {
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="divide-y divide-line-subtle">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 animate-pulse rounded-[10px] bg-line-subtle" />
                <div className="space-y-2">
                  <div className="h-3.5 w-36 animate-pulse rounded bg-line-subtle" />
                  <div className="h-3 w-24 animate-pulse rounded bg-canvas" />
                </div>
              </div>
              <div className="h-6 w-24 animate-pulse rounded-full bg-canvas" />
              <div className="h-8 w-20 animate-pulse rounded-lg bg-line-subtle" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const rowCount = tab === 'topups' ? topups.length : payouts.length;

  if (rowCount === 0) {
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
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-start">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
                <th className="px-4 py-3 text-start">
                  {t('topupsPayouts:columns.requestCode')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('topupsPayouts:columns.owner')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('topupsPayouts:columns.channelProvider')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('topupsPayouts:columns.amount')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('topupsPayouts:columns.referenceSla')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('topupsPayouts:columns.status')}
                </th>
                <th className="w-32 px-4 py-3 text-end">
                  {t('topupsPayouts:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {topups.map((item) => {
                const actionable = isTopUpActionable(item.topupStatus);
                const codeLabel =
                  item.requestCode || `#TU-${item.topupRequestId.slice(0, 6).toUpperCase()}`;
                const providerTitle = isArabic
                  ? item.providerNameAr
                  : item.providerNameEn;

                return (
                  <tr
                    key={item.topupRequestId}
                    className="transition-colors hover:bg-surface-subtle"
                  >
                    <td className="px-4 py-3.5">
                      <span
                        dir="ltr"
                        className="font-mono text-[13px] font-bold text-ink tabular-nums"
                      >
                        {codeLabel}
                      </span>
                      <p
                        dir="ltr"
                        className="mt-0.5 text-[11.5px] text-ink-muted tabular-nums"
                      >
                        {new Date(item.createdAtUtc).toLocaleDateString()}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="text-[13.5px] font-bold text-ink">
                        {item.ownerDisplayName}
                      </p>
                      <p className="text-[12px] text-ink-muted">
                        {formatOwnerRoleLabel(item.ownerRoleLabel, t)}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <ProviderBrandBadge
                          providerCode={item.providerCode}
                          category={item.providerCategory}
                          logoUrl={item.providerLogoUrl}
                          alt={providerTitle}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-ink">
                            {providerTitle}
                          </p>
                          <p className="truncate text-[12px] text-ink-muted">
                            {t(`topupsPayouts:methods.${item.topupMethod}`)}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        dir="ltr"
                        className="font-mono text-[13.5px] font-bold text-ink tabular-nums"
                      >
                        {formatMoneyAmount(item.amount, decimalsMap, item.currencyCode)}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        <p
                          dir="ltr"
                          className="font-mono text-[12.5px] font-semibold text-ink tabular-nums"
                        >
                          {item.externalReferenceNumber || '—'}
                        </p>
                        <div>
                          <QueueSlaBadge
                            createdAtUtc={item.createdAtUtc}
                            slaMinutes={topupSlaMinutes}
                            active={actionable}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={t(`topupsPayouts:topupStatuses.${item.topupStatus}`)}
                        tone={resolveTopUpTone(item.topupStatus)}
                        showDot={actionable}
                      />
                    </td>

                    <td className="px-4 py-3.5 text-end">
                      <button
                        type="button"
                        onClick={() => onInspectTopUp(item)}
                        className={`admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-bold ${
                          actionable
                            ? 'bg-primary text-on-accent hover:bg-primary-hover'
                            : 'border border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink'
                        }`}
                      >
                        <AppIcon name="eye" size="xs" />
                        <span>
                          {actionable
                            ? t('topupsPayouts:actions.review')
                            : t('topupsPayouts:actions.view')}
                        </span>
                      </button>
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

  // Tab 2: Payout Requests
  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
              <th className="px-4 py-3 text-start">
                {t('topupsPayouts:columns.requestCode')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('topupsPayouts:columns.owner')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('topupsPayouts:columns.channelProvider')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('topupsPayouts:columns.netAmount')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('topupsPayouts:columns.referenceSla')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('topupsPayouts:columns.status')}
              </th>
              <th className="w-32 px-4 py-3 text-end">
                {t('topupsPayouts:columns.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {payouts.map((item) => {
              const actionable = isPayoutActionable(item.payoutStatus);
              const codeLabel =
                item.requestCode || `#PO-${item.payoutRequestId.slice(0, 6).toUpperCase()}`;
              const providerTitle = isArabic
                ? item.providerNameAr
                : item.providerNameEn;

              return (
                <tr
                  key={item.payoutRequestId}
                  className="transition-colors hover:bg-surface-subtle"
                >
                  <td className="px-4 py-3.5">
                    <span
                      dir="ltr"
                      className="font-mono text-[13px] font-bold text-ink tabular-nums"
                    >
                      {codeLabel}
                    </span>
                    <p
                      dir="ltr"
                      className="mt-0.5 text-[11.5px] text-ink-muted tabular-nums"
                    >
                      {new Date(item.createdAtUtc).toLocaleDateString()}
                    </p>
                  </td>

                  <td className="px-4 py-3.5">
                    <p className="text-[13.5px] font-bold text-ink">
                      {item.userBeneficiaryFullName || item.ownerDisplayName}
                    </p>
                    <p
                      dir="ltr"
                      className="font-mono text-[12px] text-ink-muted tabular-nums"
                    >
                      {item.userAccountIdentifier}
                    </p>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <ProviderBrandBadge
                        providerCode={item.providerCode}
                        category={item.providerCategory}
                        logoUrl={item.providerLogoUrl}
                        alt={providerTitle}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-bold text-ink">
                          {providerTitle}
                        </p>
                        <p className="truncate text-[12px] text-ink-muted">
                          {t(`topupsPayouts:methods.${item.payoutMethod}`)}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <span
                      dir="ltr"
                      className="font-mono text-[13.5px] font-bold text-ink tabular-nums"
                    >
                      {formatMoneyAmount(
                        item.netDisbursementAmount,
                        decimalsMap,
                        item.currencyCode,
                      )}
                    </span>
                    {item.providerFeeAmount > 0 && (
                      <p
                        dir="ltr"
                        className="mt-0.5 font-mono text-[11.5px] text-ink-muted tabular-nums"
                      >
                        -{' '}
                        {formatMoneyAmount(
                          item.providerFeeAmount,
                          decimalsMap,
                          item.currencyCode,
                        )}
                      </p>
                    )}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="space-y-1">
                      <p
                        dir="ltr"
                        className="font-mono text-[12.5px] font-semibold text-ink tabular-nums"
                      >
                        {item.externalPayoutReference || '—'}
                      </p>
                      <div>
                        <QueueSlaBadge
                          createdAtUtc={item.createdAtUtc}
                          slaMinutes={payoutSlaMinutes}
                          active={actionable}
                        />
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <StatusBadge
                      label={t(`topupsPayouts:payoutStatuses.${item.payoutStatus}`)}
                      tone={resolvePayoutTone(item.payoutStatus)}
                      showDot={actionable}
                    />
                  </td>

                  <td className="px-4 py-3.5 text-end">
                    <button
                      type="button"
                      onClick={() => onInspectPayout(item)}
                      className={`admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-bold ${
                        actionable
                          ? 'bg-primary text-on-accent hover:bg-primary-hover'
                          : 'border border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink'
                      }`}
                    >
                      <AppIcon name="eye" size="xs" />
                      <span>
                        {actionable
                          ? t('topupsPayouts:actions.review')
                          : t('topupsPayouts:actions.view')}
                      </span>
                    </button>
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
