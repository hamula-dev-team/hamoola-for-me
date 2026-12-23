import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import {
  StatusBadge,
  type StatusBadgeTone,
} from '../../../shared/components/ui/StatusBadge.tsx';
import {
  formatMoney,
  type DisputeStatus,
  type LoadDisputeDto,
  type LoadOperationRecordDto,
  type LoadReversalRequestDto,
  type LoadStatus,
  type LoadsMarketplaceTabKey,
  type ReversalRequestStatus,
} from '../types/loadsMarketplace.types.ts';

export interface LoadsMarketplaceTableProps {
  tab: LoadsMarketplaceTabKey;
  loads: LoadOperationRecordDto[];
  reversals: LoadReversalRequestDto[];
  disputes: LoadDisputeDto[];
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  decimalsMap: Record<string, number>;
  onInspectLoad: (load: LoadOperationRecordDto) => void;
  onInspectReversal: (request: LoadReversalRequestDto) => void;
  onInspectDispute: (dispute: LoadDisputeDto) => void;
  onClearFilters: () => void;
  onRetry: () => void;
}

function resolveLoadTone(status: LoadStatus): StatusBadgeTone {
  switch (status) {
    case 'Published':
      return 'info';
    case 'Suspended':
      return 'warning';
    case 'EscrowFunded':
    case 'InTransit':
    case 'Completed':
      return 'success';
    case 'Disputed':
      return 'danger';
    case 'Cancelled':
    case 'Draft':
      return 'neutral';
  }
}

function resolveReversalTone(status: ReversalRequestStatus): StatusBadgeTone {
  switch (status) {
    case 'ApprovedCancelledBySuperAdmin':
      return 'success';
    case 'DisputedToAdmin':
    case 'RejectedByCounterparty':
    case 'RejectedBySuperAdmin':
      return 'danger';
    case 'EscalatedToAdminOnTimeout':
    case 'MutuallyAgreedPendingAdmin':
      return 'warning';
    case 'PendingCounterpartyResponse':
      return 'info';
  }
}

function resolveDisputeTone(status: DisputeStatus): StatusBadgeTone {
  switch (status) {
    case 'ResolvedWithSettlement':
      return 'success';
    case 'RejectedClosed':
      return 'neutral';
    case 'RecommendedForSuperAdmin':
      return 'info';
    case 'UnderInvestigation':
      return 'warning';
    case 'OpenPendingAdminReview':
      return 'danger';
  }
}

export function LoadsMarketplaceTable({
  tab,
  loads,
  reversals,
  disputes,
  loading,
  apiUnavailable,
  hasActiveFilters,
  decimalsMap,
  onInspectLoad,
  onInspectReversal,
  onInspectDispute,
  onClearFilters,
  onRetry,
}: LoadsMarketplaceTableProps) {
  const { t } = useTranslation(['loadsMarketplace', 'common']);

  if (loading) {
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface p-5">
        <div className="space-y-3">
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-12 w-full animate-pulse rounded-[10px] bg-canvas"
            />
          ))}
        </div>
      </div>
    );
  }

  const isEmpty =
    (tab === 'loads' && loads.length === 0) ||
    (tab === 'reversals' && reversals.length === 0) ||
    (tab === 'disputes' && disputes.length === 0);

  if (isEmpty) {
    if (apiUnavailable && !hasActiveFilters) {
      return (
        <EmptyState
          icon="layers"
          title={t('loadsMarketplace:empty.noBackendTitle')}
          description={t('loadsMarketplace:empty.noBackendDescription')}
          actionLabel={t('common:actions.refresh')}
          onAction={onRetry}
        />
      );
    }

    if (hasActiveFilters) {
      return (
        <EmptyState
          icon="search"
          title={t('loadsMarketplace:empty.noFilterMatchesTitle')}
          description={t('loadsMarketplace:empty.noFilterMatchesDescription')}
          actionLabel={t('common:actions.resetFilters')}
          onAction={onClearFilters}
        />
      );
    }

    const emptyCopy = (() => {
      switch (tab) {
        case 'loads':
          return {
            title: t('loadsMarketplace:empty.noLoadsTitle'),
            desc: t('loadsMarketplace:empty.noLoadsDescription'),
          };
        case 'reversals':
          return {
            title: t('loadsMarketplace:empty.noReversalsTitle'),
            desc: t('loadsMarketplace:empty.noReversalsDescription'),
          };
        case 'disputes':
          return {
            title: t('loadsMarketplace:empty.noDisputesTitle'),
            desc: t('loadsMarketplace:empty.noDisputesDescription'),
          };
      }
    })();

    return (
      <EmptyState
        icon="layers"
        title={emptyCopy.title}
        description={emptyCopy.desc}
      />
    );
  }

  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <div className="overflow-x-auto">
        {tab === 'loads' && (
          <table className="w-full min-w-[780px] border-collapse text-start text-[13.5px]">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-muted">
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.loadNumber')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.route')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.cargoSpec')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.price')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.status')}
                </th>
                <th className="px-4 py-3.5 text-end">
                  {t('loadsMarketplace:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {loads.map((row) => {
                const currency = row.currencyCode ?? 'SAR';
                const weightTon = Math.round(
                  (row.estimatedTotalWeightKg / 1000) * 10,
                ) / 10;
                const priceLabel =
                  typeof row.freightPriceAmount === 'number' &&
                  row.freightPriceAmount > 0
                    ? formatMoney(row.freightPriceAmount, decimalsMap, currency)
                    : t('loadsMarketplace:pricingModes.OpenBidding');

                return (
                  <tr
                    key={row.loadId}
                    className="transition-colors hover:bg-surface-subtle/60"
                  >
                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex flex-col gap-0.5">
                        <span
                          dir="ltr"
                          className="w-fit font-bold text-ink tabular-nums"
                        >
                          {row.publicLoadNumber}
                        </span>
                        <span className="text-[12px] text-ink-muted">
                          {row.ownerDisplayName} •{' '}
                          {t(`loadsMarketplace:sources.${row.loadSource}`)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-semibold text-ink">
                          {row.originLabel} ← {row.destinationLabel}
                        </span>
                        {row.hasCustomCatalogValues && (
                          <span className="text-[11.5px] font-semibold text-copper-text">
                            {t('loadsMarketplace:badges.customCatalogNotice')}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-middle text-ink-secondary">
                      <div>
                        {row.cargoCategoryName} •{' '}
                        <span className="tabular-nums">
                          {t('loadsMarketplace:units.weightTon', {
                            value: weightTon,
                          })}
                        </span>
                      </div>
                      {row.truckSpecificationLabel && (
                        <div className="text-[12px] text-ink-muted">
                          {row.truckSpecificationLabel}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <div
                        dir="ltr"
                        className="w-fit font-bold text-ink tabular-nums"
                      >
                        {priceLabel}
                      </div>
                      <div className="text-[11.5px] text-ink-muted">
                        {row.isNegotiable
                          ? t('loadsMarketplace:pricingModes.OpenBidding')
                          : t(
                              'loadsMarketplace:pricingModes.FixedPriceInstantBook',
                            )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          label={t(
                            `loadsMarketplace:loadStatuses.${row.loadStatus}`,
                          )}
                          tone={resolveLoadTone(row.loadStatus)}
                          showDot
                          pulseDot={row.loadStatus === 'Disputed'}
                        />
                        {row.hasActiveFinancialHold && (
                          <StatusBadge
                            label={t(
                              'loadsMarketplace:holdCategories.Financial',
                            )}
                            tone="danger"
                          />
                        )}
                        {row.hasActiveComplianceHold && (
                          <StatusBadge
                            label={t(
                              'loadsMarketplace:holdCategories.Compliance_CR',
                            )}
                            tone="warning"
                          />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-end align-middle">
                      <button
                        type="button"
                        onClick={() => onInspectLoad(row)}
                        className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink hover:bg-surface-subtle"
                      >
                        <AppIcon name="eye" size="xs" />
                        <span>{t('loadsMarketplace:actions.inspect')}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {tab === 'reversals' && (
          <table className="w-full min-w-[780px] border-collapse text-start text-[13.5px]">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-muted">
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.loadNumber')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.reversalPair')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.reversalReason')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.price')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.reversalStatus')}
                </th>
                <th className="px-4 py-3.5 text-end">
                  {t('loadsMarketplace:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {reversals.map((req) => (
                <tr
                  key={req.reversalRequestId}
                  className="transition-colors hover:bg-surface-subtle/60"
                >
                  <td className="px-4 py-3.5 align-middle">
                    <span
                      dir="ltr"
                      className="font-bold text-ink tabular-nums"
                    >
                      {req.publicLoadNumber}
                    </span>
                    <div className="text-[12px] text-ink-muted">
                      {req.routeLabel}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-middle text-ink-secondary">
                    <div className="font-semibold text-ink">
                      {req.requestedByDisplayName}
                    </div>
                    <div className="text-[12px] text-ink-muted">
                      ← {req.counterpartyDisplayName}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    <div className="line-clamp-1 max-w-[240px] font-medium text-ink">
                      {req.reasonDetails}
                    </div>
                    <div className="text-[11.5px] text-ink-muted">
                      {req.isWithinFreeReversalWindow
                        ? t('loadsMarketplace:badges.withinFreeWindow')
                        : t('loadsMarketplace:badges.afterFreeWindow', {
                            rate: Math.round(
                              req.suggestedCompensationRateSnapshot * 100,
                            ),
                          })}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    <span
                      dir="ltr"
                      className="font-bold text-ink tabular-nums"
                    >
                      {formatMoney(
                        req.escrowTotalAmount,
                        decimalsMap,
                        req.currencyCode,
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    <StatusBadge
                      label={t(
                        `loadsMarketplace:reversalStatuses.${req.requestStatus}`,
                      )}
                      tone={resolveReversalTone(req.requestStatus)}
                      showDot
                      pulseDot={
                        req.requestStatus === 'EscalatedToAdminOnTimeout' ||
                        req.requestStatus === 'DisputedToAdmin'
                      }
                    />
                  </td>
                  <td className="px-4 py-3.5 text-end align-middle">
                    <button
                      type="button"
                      onClick={() => onInspectReversal(req)}
                      className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink hover:bg-surface-subtle"
                    >
                      <AppIcon name="eye" size="xs" />
                      <span>{t('loadsMarketplace:actions.inspect')}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'disputes' && (
          <table className="w-full min-w-[780px] border-collapse text-start text-[13.5px]">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-muted">
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.disputeCode')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.disputeCategory')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.disputeClaim')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.price')}
                </th>
                <th className="px-4 py-3.5 text-start">
                  {t('loadsMarketplace:columns.disputeStatus')}
                </th>
                <th className="px-4 py-3.5 text-end">
                  {t('loadsMarketplace:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {disputes.map((d) => (
                <tr
                  key={d.disputeId}
                  className="transition-colors hover:bg-surface-subtle/60"
                >
                  <td className="px-4 py-3.5 align-middle">
                    <span
                      dir="ltr"
                      className="font-bold text-ink tabular-nums"
                    >
                      {d.disputeCode}
                    </span>
                    <div className="text-[12px] text-ink-muted">
                      <span dir="ltr">{d.publicLoadNumber}</span> •{' '}
                      {d.routeLabel}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    <StatusBadge
                      label={t(
                        `loadsMarketplace:disputeCategories.${d.disputeCategory}`,
                      )}
                      tone={
                        d.disputeCategory === 'AwardValidity'
                          ? 'warning'
                          : 'neutral'
                      }
                    />
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    <div className="line-clamp-1 max-w-[260px] font-medium text-ink">
                      {d.claimSummary}
                    </div>
                    <div className="text-[12px] text-ink-muted">
                      {d.raisedByDisplayName}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    <span
                      dir="ltr"
                      className="font-bold text-ink tabular-nums"
                    >
                      {formatMoney(
                        d.escrowTotalAmount,
                        decimalsMap,
                        d.currencyCode,
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 align-middle">
                    <StatusBadge
                      label={t(
                        `loadsMarketplace:disputeStatuses.${d.disputeStatus}`,
                      )}
                      tone={resolveDisputeTone(d.disputeStatus)}
                      showDot
                      pulseDot={d.disputeStatus === 'OpenPendingAdminReview'}
                    />
                  </td>
                  <td className="px-4 py-3.5 text-end align-middle">
                    <button
                      type="button"
                      onClick={() => onInspectDispute(d)}
                      className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink hover:bg-surface-subtle"
                    >
                      <AppIcon name="eye" size="xs" />
                      <span>{t('loadsMarketplace:actions.inspect')}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
