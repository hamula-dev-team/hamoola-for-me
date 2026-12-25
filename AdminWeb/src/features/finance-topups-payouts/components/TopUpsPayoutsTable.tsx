import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { ResizableSortableTh } from '../../../shared/components/ui/ResizableSortableTh.tsx';
import {
  StatusBadge,
  type StatusBadgeTone,
} from '../../../shared/components/ui/StatusBadge.tsx';
import { TableToolbar } from '../../../shared/components/ui/TableToolbar.tsx';
import {
  sortTableRows,
  useTablePreferences,
} from '../../../shared/hooks/useTablePreferences.ts';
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
  const topupTable = useTablePreferences('topups-queue');
  const payoutTable = useTablePreferences('payouts-queue');

  const topupColumns = useMemo(
    () => [
      { key: 'code', label: t('topupsPayouts:columns.requestCode'), locked: true },
      { key: 'owner', label: t('topupsPayouts:columns.owner'), locked: true },
      { key: 'provider', label: t('topupsPayouts:columns.channelProvider') },
      { key: 'amount', label: t('topupsPayouts:columns.amount') },
      { key: 'reference', label: t('topupsPayouts:columns.referenceSla') },
      { key: 'status', label: t('topupsPayouts:columns.status') },
      { key: 'actions', label: t('topupsPayouts:columns.actions'), locked: true },
    ],
    [t],
  );

  const payoutColumns = useMemo(
    () => [
      { key: 'code', label: t('topupsPayouts:columns.requestCode'), locked: true },
      { key: 'owner', label: t('topupsPayouts:columns.owner'), locked: true },
      { key: 'provider', label: t('topupsPayouts:columns.channelProvider') },
      { key: 'amount', label: t('topupsPayouts:columns.netAmount') },
      { key: 'reference', label: t('topupsPayouts:columns.referenceSla') },
      { key: 'status', label: t('topupsPayouts:columns.status') },
      { key: 'actions', label: t('topupsPayouts:columns.actions'), locked: true },
    ],
    [t],
  );

  const sortedTopups = useMemo(
    () =>
      sortTableRows(
        topups,
        topupTable.sortState,
        {
          code: (r) => r.createdAtUtc,
          owner: (r) => r.ownerDisplayName,
          provider: (r) => (isArabic ? r.providerNameAr : r.providerNameEn),
          amount: (r) => r.amount,
          reference: (r) => r.externalReferenceNumber ?? '',
          status: (r) => t(`topupsPayouts:topupStatuses.${r.topupStatus}`),
        },
        isArabic ? 'ar' : 'en',
      ),
    [isArabic, t, topupTable.sortState, topups],
  );

  const sortedPayouts = useMemo(
    () =>
      sortTableRows(
        payouts,
        payoutTable.sortState,
        {
          code: (r) => r.createdAtUtc,
          owner: (r) => r.userBeneficiaryFullName || r.ownerDisplayName,
          provider: (r) => (isArabic ? r.providerNameAr : r.providerNameEn),
          amount: (r) => r.netDisbursementAmount,
          reference: (r) => r.externalPayoutReference ?? '',
          status: (r) => t(`topupsPayouts:payoutStatuses.${r.payoutStatus}`),
        },
        isArabic ? 'ar' : 'en',
      ),
    [isArabic, payoutTable.sortState, payouts, t],
  );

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
        <TableToolbar
          density={topupTable.density}
          onChangeDensity={topupTable.setDensity}
          columns={topupColumns}
          hiddenColumns={topupTable.hiddenColumns}
          onToggleColumn={topupTable.toggleColumnVisibility}
          onShowAllColumns={topupTable.showAllColumns}
          hasCustomWidths={topupTable.hasCustomWidths}
          onResetWidths={topupTable.resetColumnWidths}
          totalCount={sortedTopups.length}
        />
        <div className="admin-table-shell max-h-[65vh]">
          <table className="admin-data-table min-w-[920px]">
            <thead>
              <tr>
                <ResizableSortableTh
                  columnKey="code"
                  label={t('topupsPayouts:columns.requestCode')}
                  sortState={topupTable.sortState}
                  onToggleSort={topupTable.toggleSort}
                  width={topupTable.columnWidths.code}
                  onResize={topupTable.setColumnWidth}
                />
                <ResizableSortableTh
                  columnKey="owner"
                  label={t('topupsPayouts:columns.owner')}
                  sortState={topupTable.sortState}
                  onToggleSort={topupTable.toggleSort}
                  width={topupTable.columnWidths.owner}
                  onResize={topupTable.setColumnWidth}
                  align="start"
                />
                {topupTable.isColumnVisible('provider') && (
                  <ResizableSortableTh
                    columnKey="provider"
                    label={t('topupsPayouts:columns.channelProvider')}
                    sortState={topupTable.sortState}
                    onToggleSort={topupTable.toggleSort}
                    width={topupTable.columnWidths.provider}
                    onResize={topupTable.setColumnWidth}
                    align="start"
                  />
                )}
                {topupTable.isColumnVisible('amount') && (
                  <ResizableSortableTh
                    columnKey="amount"
                    label={t('topupsPayouts:columns.amount')}
                    sortState={topupTable.sortState}
                    onToggleSort={topupTable.toggleSort}
                    width={topupTable.columnWidths.amount}
                    onResize={topupTable.setColumnWidth}
                  />
                )}
                {topupTable.isColumnVisible('reference') && (
                  <ResizableSortableTh
                    columnKey="reference"
                    label={t('topupsPayouts:columns.referenceSla')}
                    sortState={topupTable.sortState}
                    onToggleSort={topupTable.toggleSort}
                    width={topupTable.columnWidths.reference}
                    onResize={topupTable.setColumnWidth}
                  />
                )}
                {topupTable.isColumnVisible('status') && (
                  <ResizableSortableTh
                    columnKey="status"
                    label={t('topupsPayouts:columns.status')}
                    sortState={topupTable.sortState}
                    onToggleSort={topupTable.toggleSort}
                    width={topupTable.columnWidths.status}
                    onResize={topupTable.setColumnWidth}
                  />
                )}
                <th scope="col" className="col-sticky-end w-32">
                  {t('topupsPayouts:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedTopups.map((item) => {
                const actionable = isTopUpActionable(item.topupStatus);
                const codeLabel =
                  item.requestCode || `#TU-${item.topupRequestId.slice(0, 6).toUpperCase()}`;
                const providerTitle = isArabic
                  ? item.providerNameAr
                  : item.providerNameEn;

                return (
                  <tr key={item.topupRequestId}>
                    <td>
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

                    <td className="col-start">
                      <p className="text-[13.5px] font-bold text-ink">
                        {item.ownerDisplayName}
                      </p>
                      <p className="text-[12px] text-ink-muted">
                        {formatOwnerRoleLabel(item.ownerRoleLabel, t)}
                      </p>
                    </td>

                    {topupTable.isColumnVisible('provider') && (
                      <td className="col-start">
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
                    )}

                    {topupTable.isColumnVisible('amount') && (
                      <td>
                        <span
                          dir="ltr"
                          className="font-mono text-[13.5px] font-bold text-ink tabular-nums whitespace-nowrap"
                        >
                          {formatMoneyAmount(item.amount, decimalsMap, item.currencyCode)}
                        </span>
                      </td>
                    )}

                    {topupTable.isColumnVisible('reference') && (
                      <td>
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
                    )}

                    {topupTable.isColumnVisible('status') && (
                      <td>
                        <StatusBadge
                          label={t(`topupsPayouts:topupStatuses.${item.topupStatus}`)}
                          tone={resolveTopUpTone(item.topupStatus)}
                          showDot={actionable}
                        />
                      </td>
                    )}

                    <td className="col-sticky-end">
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
      <TableToolbar
        density={payoutTable.density}
        onChangeDensity={payoutTable.setDensity}
        columns={payoutColumns}
        hiddenColumns={payoutTable.hiddenColumns}
        onToggleColumn={payoutTable.toggleColumnVisibility}
        onShowAllColumns={payoutTable.showAllColumns}
        hasCustomWidths={payoutTable.hasCustomWidths}
        onResetWidths={payoutTable.resetColumnWidths}
        totalCount={sortedPayouts.length}
      />
      <div className="admin-table-shell max-h-[65vh]">
        <table className="admin-data-table min-w-[960px]">
          <thead>
            <tr>
              <ResizableSortableTh
                columnKey="code"
                label={t('topupsPayouts:columns.requestCode')}
                sortState={payoutTable.sortState}
                onToggleSort={payoutTable.toggleSort}
                width={payoutTable.columnWidths.code}
                onResize={payoutTable.setColumnWidth}
              />
              <ResizableSortableTh
                columnKey="owner"
                label={t('topupsPayouts:columns.owner')}
                sortState={payoutTable.sortState}
                onToggleSort={payoutTable.toggleSort}
                width={payoutTable.columnWidths.owner}
                onResize={payoutTable.setColumnWidth}
                align="start"
              />
              {payoutTable.isColumnVisible('provider') && (
                <ResizableSortableTh
                  columnKey="provider"
                  label={t('topupsPayouts:columns.channelProvider')}
                  sortState={payoutTable.sortState}
                  onToggleSort={payoutTable.toggleSort}
                  width={payoutTable.columnWidths.provider}
                  onResize={payoutTable.setColumnWidth}
                  align="start"
                />
              )}
              {payoutTable.isColumnVisible('amount') && (
                <ResizableSortableTh
                  columnKey="amount"
                  label={t('topupsPayouts:columns.netAmount')}
                  sortState={payoutTable.sortState}
                  onToggleSort={payoutTable.toggleSort}
                  width={payoutTable.columnWidths.amount}
                  onResize={payoutTable.setColumnWidth}
                />
              )}
              {payoutTable.isColumnVisible('reference') && (
                <ResizableSortableTh
                  columnKey="reference"
                  label={t('topupsPayouts:columns.referenceSla')}
                  sortState={payoutTable.sortState}
                  onToggleSort={payoutTable.toggleSort}
                  width={payoutTable.columnWidths.reference}
                  onResize={payoutTable.setColumnWidth}
                />
              )}
              {payoutTable.isColumnVisible('status') && (
                <ResizableSortableTh
                  columnKey="status"
                  label={t('topupsPayouts:columns.status')}
                  sortState={payoutTable.sortState}
                  onToggleSort={payoutTable.toggleSort}
                  width={payoutTable.columnWidths.status}
                  onResize={payoutTable.setColumnWidth}
                />
              )}
              <th scope="col" className="col-sticky-end w-32">
                {t('topupsPayouts:columns.actions')}
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedPayouts.map((item) => {
              const actionable = isPayoutActionable(item.payoutStatus);
              const codeLabel =
                item.requestCode || `#PO-${item.payoutRequestId.slice(0, 6).toUpperCase()}`;
              const providerTitle = isArabic
                ? item.providerNameAr
                : item.providerNameEn;

              return (
                <tr key={item.payoutRequestId}>
                  <td>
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

                  <td className="col-start">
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

                  {payoutTable.isColumnVisible('provider') && (
                    <td className="col-start">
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
                  )}

                  {payoutTable.isColumnVisible('amount') && (
                    <td>
                      <span
                        dir="ltr"
                        className="font-mono text-[13.5px] font-bold text-ink tabular-nums whitespace-nowrap"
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
                  )}

                  {payoutTable.isColumnVisible('reference') && (
                    <td>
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
                  )}

                  {payoutTable.isColumnVisible('status') && (
                    <td>
                      <StatusBadge
                        label={t(`topupsPayouts:payoutStatuses.${item.payoutStatus}`)}
                        tone={resolvePayoutTone(item.payoutStatus)}
                        showDot={actionable}
                      />
                    </td>
                  )}

                  <td className="col-sticky-end">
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
