import { Fragment, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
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
import {
  formatDateTimeShort,
  formatMoney,
  type DisputeStatus,
  type LoadDisputeDto,
  type LoadOperationRecordDto,
  type LoadPaginationMeta,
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
  paginationMeta?: LoadPaginationMeta | null;
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  decimalsMap: Record<string, number>;
  onInspectLoad: (load: LoadOperationRecordDto) => void;
  onInspectReversal: (request: LoadReversalRequestDto) => void;
  onInspectDispute: (dispute: LoadDisputeDto) => void;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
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
  paginationMeta,
  loading,
  apiUnavailable,
  hasActiveFilters,
  decimalsMap,
  onInspectLoad,
  onInspectReversal,
  onInspectDispute,
  onPageChange,
  onPageSizeChange,
  onClearFilters,
  onRetry,
}: LoadsMarketplaceTableProps) {
  const { t, i18n } = useTranslation(['loadsMarketplace', 'common']);
  const isArabic = i18n.language === 'ar';
  const [expandedLoadIds, setExpandedLoadIds] = useState<Record<string, boolean>>({});
  const toggleExpandLoad = (loadId: string) => {
    setExpandedLoadIds((prev) => ({ ...prev, [loadId]: !prev[loadId] }));
  };
  const loadsTable = useTablePreferences('loads-marketplace');
  const reversalsTable = useTablePreferences('loads-reversals');
  const disputesTable = useTablePreferences('loads-disputes');

  const sortedLoads = useMemo(
    () =>
      sortTableRows(
        loads,
        loadsTable.sortState,
        {
          loadNumber: (r) => r.publicLoadNumber,
          route: (r) => `${r.originLabel} ${r.destinationLabel}`,
          cargo: (r) => r.estimatedTotalWeightKg,
          price: (r) => r.freightPriceAmount ?? 0,
          status: (r) => t(`loadsMarketplace:loadStatuses.${r.loadStatus}`),
        },
        isArabic ? 'ar' : 'en',
      ),
    [isArabic, loads, loadsTable.sortState, t],
  );

  const sortedReversals = useMemo(
    () =>
      sortTableRows(
        reversals,
        reversalsTable.sortState,
        {
          loadNumber: (r) => r.publicLoadNumber,
          pair: (r) => r.requestedByDisplayName,
          reason: (r) => r.reasonDetails,
          price: (r) => r.escrowTotalAmount,
          status: (r) => t(`loadsMarketplace:reversalStatuses.${r.requestStatus}`),
        },
        isArabic ? 'ar' : 'en',
      ),
    [isArabic, reversals, reversalsTable.sortState, t],
  );

  const sortedDisputes = useMemo(
    () =>
      sortTableRows(
        disputes,
        disputesTable.sortState,
        {
          code: (d) => d.disputeCode,
          category: (d) => t(`loadsMarketplace:disputeCategories.${d.disputeCategory}`),
          claim: (d) => d.claimSummary,
          price: (d) => d.escrowTotalAmount,
          status: (d) => t(`loadsMarketplace:disputeStatuses.${d.disputeStatus}`),
        },
        isArabic ? 'ar' : 'en',
      ),
    [disputes, disputesTable.sortState, isArabic, t],
  );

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

  const activeTable =
    tab === 'loads' ? loadsTable : tab === 'reversals' ? reversalsTable : disputesTable;
  const activeCount =
    tab === 'loads'
      ? (paginationMeta?.totalCount ?? sortedLoads.length)
      : tab === 'reversals'
        ? sortedReversals.length
        : sortedDisputes.length;
  const activeColumns =
    tab === 'loads'
      ? [
          { key: 'loadNumber', label: t('loadsMarketplace:columns.loadNumber'), locked: true },
          { key: 'route', label: t('loadsMarketplace:columns.route'), locked: true },
          { key: 'cargo', label: t('loadsMarketplace:columns.cargoSpec') },
          { key: 'price', label: t('loadsMarketplace:columns.price') },
          { key: 'status', label: t('loadsMarketplace:columns.status') },
          { key: 'actions', label: t('loadsMarketplace:columns.actions'), locked: true },
        ]
      : tab === 'reversals'
        ? [
            { key: 'loadNumber', label: t('loadsMarketplace:columns.loadNumber'), locked: true },
            { key: 'pair', label: t('loadsMarketplace:columns.reversalPair') },
            { key: 'reason', label: t('loadsMarketplace:columns.reversalReason') },
            { key: 'price', label: t('loadsMarketplace:columns.price') },
            { key: 'status', label: t('loadsMarketplace:columns.reversalStatus') },
            { key: 'actions', label: t('loadsMarketplace:columns.actions'), locked: true },
          ]
        : [
            { key: 'code', label: t('loadsMarketplace:columns.disputeCode'), locked: true },
            { key: 'category', label: t('loadsMarketplace:columns.disputeCategory') },
            { key: 'claim', label: t('loadsMarketplace:columns.disputeClaim') },
            { key: 'price', label: t('loadsMarketplace:columns.price') },
            { key: 'status', label: t('loadsMarketplace:columns.disputeStatus') },
            { key: 'actions', label: t('loadsMarketplace:columns.actions'), locked: true },
          ];

  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <TableToolbar
        density={activeTable.density}
        onChangeDensity={activeTable.setDensity}
        columns={activeColumns}
        hiddenColumns={activeTable.hiddenColumns}
        onToggleColumn={activeTable.toggleColumnVisibility}
        onShowAllColumns={activeTable.showAllColumns}
        hasCustomWidths={activeTable.hasCustomWidths}
        onResetWidths={activeTable.resetColumnWidths}
        totalCount={activeCount}
      />
      <div className="admin-table-shell max-h-[65vh]">
        {tab === 'loads' && (
          <table className="admin-data-table min-w-[780px]">
            <thead>
              <tr>
                <ResizableSortableTh
                  columnKey="loadNumber"
                  label={t('loadsMarketplace:columns.loadNumber')}
                  sortState={loadsTable.sortState}
                  onToggleSort={loadsTable.toggleSort}
                  width={loadsTable.columnWidths.loadNumber}
                  onResize={loadsTable.setColumnWidth}
                />
                <ResizableSortableTh
                  columnKey="route"
                  label={t('loadsMarketplace:columns.route')}
                  sortState={loadsTable.sortState}
                  onToggleSort={loadsTable.toggleSort}
                  width={loadsTable.columnWidths.route}
                  onResize={loadsTable.setColumnWidth}
                  align="start"
                />
                {loadsTable.isColumnVisible('cargo') && (
                  <ResizableSortableTh
                    columnKey="cargo"
                    label={t('loadsMarketplace:columns.cargoSpec')}
                    sortState={loadsTable.sortState}
                    onToggleSort={loadsTable.toggleSort}
                    width={loadsTable.columnWidths.cargo}
                    onResize={loadsTable.setColumnWidth}
                  />
                )}
                {loadsTable.isColumnVisible('price') && (
                  <ResizableSortableTh
                    columnKey="price"
                    label={t('loadsMarketplace:columns.price')}
                    sortState={loadsTable.sortState}
                    onToggleSort={loadsTable.toggleSort}
                    width={loadsTable.columnWidths.price}
                    onResize={loadsTable.setColumnWidth}
                  />
                )}
                {loadsTable.isColumnVisible('status') && (
                  <ResizableSortableTh
                    columnKey="status"
                    label={t('loadsMarketplace:columns.status')}
                    sortState={loadsTable.sortState}
                    onToggleSort={loadsTable.toggleSort}
                    width={loadsTable.columnWidths.status}
                    onResize={loadsTable.setColumnWidth}
                  />
                )}
                <th scope="col" className="col-sticky-end">
                  {t('loadsMarketplace:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedLoads.map((row) => {
                const currency = row.currencyCode ?? 'SAR';
                const weightTon = Math.round(
                  (row.estimatedTotalWeightKg / 1000) * 10,
                ) / 10;
                const priceLabel =
                  typeof row.freightPriceAmount === 'number' &&
                  row.freightPriceAmount > 0
                    ? formatMoney(row.freightPriceAmount, decimalsMap, currency)
                    : t('loadsMarketplace:pricingModes.OpenBidding');
                const isExpanded = Boolean(expandedLoadIds[row.loadId]);
                const visibleColCount =
                  3 +
                  (loadsTable.isColumnVisible('cargo') ? 1 : 0) +
                  (loadsTable.isColumnVisible('price') ? 1 : 0) +
                  (loadsTable.isColumnVisible('status') ? 1 : 0);

                return (
                  <Fragment key={row.loadId}>
                  <tr>
                    <td>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleExpandLoad(row.loadId)}
                          aria-expanded={isExpanded}
                          aria-label={t(
                            isExpanded
                              ? 'loadsMarketplace:actions.collapseRow'
                              : 'loadsMarketplace:actions.expandRow',
                          )}
                          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-[7px] border border-line-subtle bg-surface-subtle text-ink-muted hover:border-line hover:text-ink"
                        >
                          <AppIcon
                            name="chevronDown"
                            size="xs"
                            className={`transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
                          />
                        </button>
                        <div className="flex flex-col items-start gap-0.5 text-start">
                          <Link
                            to={`/operations/loads-marketplace/${encodeURIComponent(row.loadId)}`}
                            dir="ltr"
                            className="font-mono font-bold text-primary-text tabular-nums hover:underline"
                          >
                            {row.publicLoadNumber}
                          </Link>
                          <span className="text-[12px] text-ink-muted">
                            {row.ownerDisplayName} •{' '}
                            {t(`loadsMarketplace:sources.${row.loadSource}`)}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="col-start">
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
                    {loadsTable.isColumnVisible('cargo') && (
                      <td className="text-ink-secondary">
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
                    )}
                    {loadsTable.isColumnVisible('price') && (
                      <td>
                        <div
                          dir="ltr"
                          className="font-mono font-bold text-ink tabular-nums whitespace-nowrap"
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
                    )}
                    {loadsTable.isColumnVisible('status') && (
                      <td>
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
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
                          {row.isRestrictedOrHazardous && (
                            <StatusBadge
                              label={t(
                                'loadsMarketplace:badges.restrictedHazmat',
                              )}
                              tone="danger"
                            />
                          )}
                          {row.requiresSpecialPermit && (
                            <StatusBadge
                              label={t(
                                'loadsMarketplace:badges.specialPermit',
                              )}
                              tone="warning"
                            />
                          )}
                          {(row.cargoPhotoCount ?? 0) > 0 && (
                            <StatusBadge
                              label={t(
                                'loadsMarketplace:badges.photosCount',
                                { count: row.cargoPhotoCount },
                              )}
                              tone="neutral"
                            />
                          )}
                        </div>
                      </td>
                    )}
                    <td className="col-sticky-end">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onInspectLoad(row)}
                          className="btn-secondary inline-flex h-9 items-center gap-1 px-2.5 text-[12px]"
                        >
                          <AppIcon name="eye" size="xs" />
                          <span>{t('loadsMarketplace:actions.inspect')}</span>
                        </button>
                        <Link
                          to={`/operations/loads-marketplace/${encodeURIComponent(row.loadId)}`}
                          title={t('loadsMarketplace:actions.openFullFile')}
                          aria-label={t('loadsMarketplace:actions.openFullFile')}
                          className="btn-obsidian-soft inline-flex h-9 w-9 items-center justify-center p-0"
                        >
                          <AppIcon name="maximize" size="xs" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr className="bg-surface-subtle/65">
                      <td colSpan={visibleColCount} className="col-start px-6 py-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-4 text-[12.5px]">
                          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-ink-secondary">
                            <span>
                              <strong className="text-ink">{t('loadsMarketplace:detail.pickupWindow')}:</strong>{' '}
                              <span dir="ltr" className="tabular-nums">
                                {formatDateTimeShort(row.pickupWindowStartUtc, i18n.language)}
                              </span>
                            </span>
                            {row.estimatedDistanceKm ? (
                              <span>
                                <strong className="text-ink">{t('loadsMarketplace:units.km', { value: Math.round(row.estimatedDistanceKm) })}</strong>
                              </span>
                            ) : null}
                            {row.stopCount > 2 && (
                              <StatusBadge
                                label={t('loadsMarketplace:badges.stopsCount', { count: row.stopCount })}
                                tone="info"
                              />
                            )}
                            {row.shipperReferenceNumber && (
                              <span>
                                <strong className="text-ink">{t('loadsMarketplace:detail.referenceNumber')}:</strong>{' '}
                                <span dir="ltr" className="font-mono">{row.shipperReferenceNumber}</span>
                              </span>
                            )}
                            {row.activeAward && (
                              <span className="font-semibold text-success-strong">
                                {t('loadsMarketplace:detail.totalEscrowHeld')}:{' '}
                                <span dir="ltr" className="tabular-nums">
                                  {formatMoney(row.activeAward.totalOwnerEscrowAmount, decimalsMap, row.activeAward.currencyCode)}
                                </span>
                              </span>
                            )}
                          </div>
                          <Link
                            to={`/operations/loads-marketplace/${encodeURIComponent(row.loadId)}`}
                            className="btn-primary inline-flex h-8 items-center gap-1.5 px-3 text-[12px]"
                          >
                            <AppIcon name="maximize" size="xs" />
                            <span>{t('loadsMarketplace:actions.openFullFile')}</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}

        {tab === 'reversals' && (
          <table className="admin-data-table min-w-[780px]">
            <thead>
              <tr>
                <ResizableSortableTh
                  columnKey="loadNumber"
                  label={t('loadsMarketplace:columns.loadNumber')}
                  sortState={reversalsTable.sortState}
                  onToggleSort={reversalsTable.toggleSort}
                  width={reversalsTable.columnWidths.loadNumber}
                  onResize={reversalsTable.setColumnWidth}
                />
                {reversalsTable.isColumnVisible('pair') && (
                  <ResizableSortableTh
                    columnKey="pair"
                    label={t('loadsMarketplace:columns.reversalPair')}
                    sortState={reversalsTable.sortState}
                    onToggleSort={reversalsTable.toggleSort}
                    width={reversalsTable.columnWidths.pair}
                    onResize={reversalsTable.setColumnWidth}
                  />
                )}
                {reversalsTable.isColumnVisible('reason') && (
                  <ResizableSortableTh
                    columnKey="reason"
                    label={t('loadsMarketplace:columns.reversalReason')}
                    sortState={reversalsTable.sortState}
                    onToggleSort={reversalsTable.toggleSort}
                    width={reversalsTable.columnWidths.reason}
                    onResize={reversalsTable.setColumnWidth}
                    align="start"
                  />
                )}
                {reversalsTable.isColumnVisible('price') && (
                  <ResizableSortableTh
                    columnKey="price"
                    label={t('loadsMarketplace:columns.price')}
                    sortState={reversalsTable.sortState}
                    onToggleSort={reversalsTable.toggleSort}
                    width={reversalsTable.columnWidths.price}
                    onResize={reversalsTable.setColumnWidth}
                  />
                )}
                {reversalsTable.isColumnVisible('status') && (
                  <ResizableSortableTh
                    columnKey="status"
                    label={t('loadsMarketplace:columns.reversalStatus')}
                    sortState={reversalsTable.sortState}
                    onToggleSort={reversalsTable.toggleSort}
                    width={reversalsTable.columnWidths.status}
                    onResize={reversalsTable.setColumnWidth}
                  />
                )}
                <th scope="col" className="col-sticky-end">
                  {t('loadsMarketplace:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedReversals.map((req) => (
                <tr key={req.reversalRequestId}>
                  <td>
                    <span
                      dir="ltr"
                      className="font-mono font-bold text-ink tabular-nums"
                    >
                      {req.publicLoadNumber}
                    </span>
                    <div className="text-[12px] text-ink-muted">
                      {req.routeLabel}
                    </div>
                  </td>
                  {reversalsTable.isColumnVisible('pair') && (
                    <td className="text-ink-secondary">
                      <div className="font-semibold text-ink">
                        {req.requestedByDisplayName ||
                          t(`loadsMarketplace:actorRoles.${req.requestedByRole}`, {
                            defaultValue: req.requestedByRole,
                          })}
                      </div>
                      <div className="text-[12px] text-ink-muted">
                        ←{' '}
                        {req.counterpartyDisplayName ||
                          t(
                            req.requestedByRole === 'LoadOwner'
                              ? 'loadsMarketplace:actorRoles.WinningProvider'
                              : 'loadsMarketplace:actorRoles.LoadOwner',
                          )}
                      </div>
                    </td>
                  )}
                  {reversalsTable.isColumnVisible('reason') && (
                    <td className="col-start">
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
                  )}
                  {reversalsTable.isColumnVisible('price') && (
                    <td>
                      <span
                        dir="ltr"
                        className="font-mono font-bold text-ink tabular-nums whitespace-nowrap"
                      >
                        {formatMoney(
                          req.escrowTotalAmount,
                          decimalsMap,
                          req.currencyCode,
                        )}
                      </span>
                    </td>
                  )}
                  {reversalsTable.isColumnVisible('status') && (
                    <td>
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
                  )}
                  <td className="col-sticky-end">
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
          <table className="admin-data-table min-w-[780px]">
            <thead>
              <tr>
                <ResizableSortableTh
                  columnKey="code"
                  label={t('loadsMarketplace:columns.disputeCode')}
                  sortState={disputesTable.sortState}
                  onToggleSort={disputesTable.toggleSort}
                  width={disputesTable.columnWidths.code}
                  onResize={disputesTable.setColumnWidth}
                />
                {disputesTable.isColumnVisible('category') && (
                  <ResizableSortableTh
                    columnKey="category"
                    label={t('loadsMarketplace:columns.disputeCategory')}
                    sortState={disputesTable.sortState}
                    onToggleSort={disputesTable.toggleSort}
                    width={disputesTable.columnWidths.category}
                    onResize={disputesTable.setColumnWidth}
                  />
                )}
                {disputesTable.isColumnVisible('claim') && (
                  <ResizableSortableTh
                    columnKey="claim"
                    label={t('loadsMarketplace:columns.disputeClaim')}
                    sortState={disputesTable.sortState}
                    onToggleSort={disputesTable.toggleSort}
                    width={disputesTable.columnWidths.claim}
                    onResize={disputesTable.setColumnWidth}
                    align="start"
                  />
                )}
                {disputesTable.isColumnVisible('price') && (
                  <ResizableSortableTh
                    columnKey="price"
                    label={t('loadsMarketplace:columns.price')}
                    sortState={disputesTable.sortState}
                    onToggleSort={disputesTable.toggleSort}
                    width={disputesTable.columnWidths.price}
                    onResize={disputesTable.setColumnWidth}
                  />
                )}
                {disputesTable.isColumnVisible('status') && (
                  <ResizableSortableTh
                    columnKey="status"
                    label={t('loadsMarketplace:columns.disputeStatus')}
                    sortState={disputesTable.sortState}
                    onToggleSort={disputesTable.toggleSort}
                    width={disputesTable.columnWidths.status}
                    onResize={disputesTable.setColumnWidth}
                  />
                )}
                <th scope="col" className="col-sticky-end">
                  {t('loadsMarketplace:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedDisputes.map((d) => (
                <tr key={d.disputeId}>
                  <td>
                    <span
                      dir="ltr"
                      className="font-mono font-bold text-ink tabular-nums"
                    >
                      {d.disputeCode}
                    </span>
                    <div className="text-[12px] text-ink-muted">
                      <span dir="ltr">{d.publicLoadNumber}</span> •{' '}
                      {d.routeLabel}
                    </div>
                  </td>
                  {disputesTable.isColumnVisible('category') && (
                    <td>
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
                  )}
                  {disputesTable.isColumnVisible('claim') && (
                    <td className="col-start">
                      <div className="line-clamp-1 max-w-[260px] font-medium text-ink">
                        {d.claimSummary}
                      </div>
                      <div className="text-[12px] text-ink-muted">
                        {d.raisedByDisplayName ||
                          t(`loadsMarketplace:actorRoles.${d.raisedByRole}`, {
                            defaultValue: d.raisedByRole,
                          })}
                      </div>
                    </td>
                  )}
                  {disputesTable.isColumnVisible('price') && (
                    <td>
                      <span
                        dir="ltr"
                        className="font-mono font-bold text-ink tabular-nums whitespace-nowrap"
                      >
                        {formatMoney(
                          d.escrowTotalAmount,
                          decimalsMap,
                          d.currencyCode,
                        )}
                      </span>
                    </td>
                  )}
                  {disputesTable.isColumnVisible('status') && (
                    <td>
                      <StatusBadge
                        label={t(
                          `loadsMarketplace:disputeStatuses.${d.disputeStatus}`,
                        )}
                        tone={resolveDisputeTone(d.disputeStatus)}
                        showDot
                        pulseDot={d.disputeStatus === 'OpenPendingAdminReview'}
                      />
                    </td>
                  )}
                  <td className="col-sticky-end">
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

      {tab === 'loads' && paginationMeta && paginationMeta.totalCount > 0 && (
        <footer className="flex flex-col gap-3 border-t border-line-subtle bg-surface-subtle px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-[12.5px] font-medium text-ink-muted tabular-nums">
            {t('loadsMarketplace:pagination.summary', {
              from: (paginationMeta.page - 1) * paginationMeta.pageSize + 1,
              to: Math.min(
                paginationMeta.totalCount,
                (paginationMeta.page - 1) * paginationMeta.pageSize + loads.length,
              ),
              total: paginationMeta.totalCount,
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {onPageSizeChange && (
              <label className="flex items-center gap-2 text-[12px] font-semibold text-ink-muted">
                <span>{t('loadsMarketplace:pagination.perPage')}</span>
                <select
                  value={paginationMeta.pageSize}
                  onChange={(e) => onPageSizeChange(Number(e.target.value))}
                  className="admin-input h-8 min-h-[32px] w-auto py-0 text-[12px]"
                >
                  <option value={15}>15</option>
                  <option value={30}>30</option>
                  <option value={50}>50</option>
                </select>
              </label>
            )}
            <span className="text-[12px] font-semibold text-ink-secondary tabular-nums">
              {t('loadsMarketplace:pagination.pageOf', {
                page: paginationMeta.page,
                pages: Math.max(1, Math.ceil(paginationMeta.totalCount / paginationMeta.pageSize)),
              })}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={paginationMeta.page <= 1}
                onClick={() => onPageChange?.(paginationMeta.page - 1)}
                className="btn-secondary h-8 px-3 text-[12px] disabled:opacity-45"
              >
                {t('loadsMarketplace:pagination.prev')}
              </button>
              <button
                type="button"
                disabled={!paginationMeta.hasNextPage}
                onClick={() => onPageChange?.(paginationMeta.page + 1)}
                className="btn-secondary h-8 px-3 text-[12px] disabled:opacity-45"
              >
                {t('loadsMarketplace:pagination.next')}
              </button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
