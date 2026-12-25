import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { ResizableSortableTh } from '../../../shared/components/ui/ResizableSortableTh.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { TableToolbar } from '../../../shared/components/ui/TableToolbar.tsx';
import {
  sortTableRows,
  useTablePreferences,
} from '../../../shared/hooks/useTablePreferences.ts';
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
  const table = useTablePreferences('reconciliation-log');

  const columns = useMemo(
    () => [
      { key: 'checkedAt', label: t('treasuryReports:reconciliations.columns.checkedAt'), locked: true },
      { key: 'account', label: t('treasuryReports:reconciliations.columns.account'), locked: true },
      { key: 'ledgerBalance', label: t('treasuryReports:reconciliations.columns.ledgerBalance') },
      { key: 'actualBalance', label: t('treasuryReports:reconciliations.columns.actualBalance') },
      { key: 'variance', label: t('treasuryReports:reconciliations.columns.variance') },
      { key: 'status', label: t('treasuryReports:reconciliations.columns.status') },
      { key: 'reference', label: t('treasuryReports:reconciliations.columns.reference') },
    ],
    [t],
  );

  const sortedSnapshots = useMemo(
    () =>
      sortTableRows(
        snapshots,
        table.sortState,
        {
          checkedAt: (s) => s.checkedAtUtc,
          account: (s) => (isArabic ? s.accountDisplayNameAr : s.accountDisplayNameEn),
          ledgerBalance: (s) => s.ledgerBalanceAtCheck,
          actualBalance: (s) => s.actualReportedBalance,
          variance: (s) => s.varianceAmount,
          status: (s) => s.reconciliationStatus,
          reference: (s) => s.statementReference ?? '',
        },
        isArabic ? 'ar' : 'en',
      ),
    [isArabic, snapshots, table.sortState],
  );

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
      <TableToolbar
        density={table.density}
        onChangeDensity={table.setDensity}
        columns={columns}
        hiddenColumns={table.hiddenColumns}
        onToggleColumn={table.toggleColumnVisibility}
        onShowAllColumns={table.showAllColumns}
        hasCustomWidths={table.hasCustomWidths}
        onResetWidths={table.resetColumnWidths}
        totalCount={sortedSnapshots.length}
      />
      <div className="admin-table-shell max-h-[65vh]">
        <table className="admin-data-table min-w-[880px]">
          <thead>
            <tr>
              <ResizableSortableTh
                columnKey="checkedAt"
                label={t('treasuryReports:reconciliations.columns.checkedAt')}
                sortState={table.sortState}
                onToggleSort={table.toggleSort}
                width={table.columnWidths.checkedAt}
                onResize={table.setColumnWidth}
              />
              <ResizableSortableTh
                columnKey="account"
                label={t('treasuryReports:reconciliations.columns.account')}
                sortState={table.sortState}
                onToggleSort={table.toggleSort}
                width={table.columnWidths.account}
                onResize={table.setColumnWidth}
                align="start"
              />
              {table.isColumnVisible('ledgerBalance') && (
                <ResizableSortableTh
                  columnKey="ledgerBalance"
                  label={t('treasuryReports:reconciliations.columns.ledgerBalance')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.ledgerBalance}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('actualBalance') && (
                <ResizableSortableTh
                  columnKey="actualBalance"
                  label={t('treasuryReports:reconciliations.columns.actualBalance')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.actualBalance}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('variance') && (
                <ResizableSortableTh
                  columnKey="variance"
                  label={t('treasuryReports:reconciliations.columns.variance')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.variance}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('status') && (
                <ResizableSortableTh
                  columnKey="status"
                  label={t('treasuryReports:reconciliations.columns.status')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.status}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('reference') && (
                <ResizableSortableTh
                  columnKey="reference"
                  label={t('treasuryReports:reconciliations.columns.reference')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.reference}
                  onResize={table.setColumnWidth}
                />
              )}
            </tr>
          </thead>
          <tbody>
            {sortedSnapshots.map((snap) => {
              const matched = snap.reconciliationStatus === 'Matched';
              const accName = isArabic
                ? snap.accountDisplayNameAr
                : snap.accountDisplayNameEn;
              return (
                <tr key={snap.snapshotId}>
                  <td dir="ltr" className="text-[12px] text-ink-muted tabular-nums whitespace-nowrap">
                    {new Date(snap.checkedAtUtc).toLocaleString()}
                  </td>
                  <td className="col-start">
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
                  {table.isColumnVisible('ledgerBalance') && (
                    <td dir="ltr" className="font-mono text-[13px] font-semibold text-ink tabular-nums">
                      {formatTreasuryMoney(snap.ledgerBalanceAtCheck, decimalsMap, snap.currencyCode)}
                    </td>
                  )}
                  {table.isColumnVisible('actualBalance') && (
                    <td dir="ltr" className="font-mono text-[13px] font-bold text-ink tabular-nums">
                      {formatTreasuryMoney(snap.actualReportedBalance, decimalsMap, snap.currencyCode)}
                    </td>
                  )}
                  {table.isColumnVisible('variance') && (
                    <td
                      dir="ltr"
                      className={`font-mono text-[13px] font-bold tabular-nums ${
                        matched ? 'text-success-strong' : 'text-warning-strong'
                      }`}
                    >
                      {formatTreasuryMoney(snap.varianceAmount, decimalsMap, snap.currencyCode)}
                    </td>
                  )}
                  {table.isColumnVisible('status') && (
                    <td>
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
                  )}
                  {table.isColumnVisible('reference') && (
                    <td dir="ltr" className="font-mono text-[12px] text-ink-secondary">
                      {snap.statementReference || '—'}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
