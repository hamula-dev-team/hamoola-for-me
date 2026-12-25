import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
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
  const table = useTablePreferences('treasury-accounts');

  const columns = useMemo(
    () => [
      { key: 'account', label: t('treasuryReports:table.account'), locked: true },
      { key: 'identifier', label: t('treasuryReports:table.identifier') },
      { key: 'balance', label: t('treasuryReports:table.currentBalance') },
      { key: 'inflow', label: t('treasuryReports:table.inflow') },
      { key: 'outflow', label: t('treasuryReports:table.outflow') },
      { key: 'audit', label: t('treasuryReports:table.lastAudit') },
      { key: 'actions', label: t('treasuryReports:table.actions'), locked: true },
    ],
    [t],
  );

  const sortedAccounts = useMemo(
    () =>
      sortTableRows(
        accounts,
        table.sortState,
        {
          account: (a) => (isArabic ? a.accountDisplayNameAr : a.accountDisplayNameEn),
          identifier: (a) => a.accountNumberOrIdentifier,
          balance: (a) => a.currentLedgerBalance,
          inflow: (a) => a.totalInflowAmount,
          outflow: (a) => a.totalOutflowAmount,
          audit: (a) => a.lastReconciliationStatus ?? '',
        },
        isArabic ? 'ar' : 'en',
      ),
    [accounts, isArabic, table.sortState],
  );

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
      <TableToolbar
        density={table.density}
        onChangeDensity={table.setDensity}
        columns={columns}
        hiddenColumns={table.hiddenColumns}
        onToggleColumn={table.toggleColumnVisibility}
        onShowAllColumns={table.showAllColumns}
        hasCustomWidths={table.hasCustomWidths}
        onResetWidths={table.resetColumnWidths}
        totalCount={sortedAccounts.length}
      />
      <div className="admin-table-shell max-h-[65vh]">
        <table className="admin-data-table min-w-[920px]">
          <thead>
            <tr>
              <ResizableSortableTh
                columnKey="account"
                label={t('treasuryReports:table.account')}
                sortState={table.sortState}
                onToggleSort={table.toggleSort}
                width={table.columnWidths.account}
                onResize={table.setColumnWidth}
                align="start"
              />
              {table.isColumnVisible('identifier') && (
                <ResizableSortableTh
                  columnKey="identifier"
                  label={t('treasuryReports:table.identifier')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.identifier}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('balance') && (
                <ResizableSortableTh
                  columnKey="balance"
                  label={t('treasuryReports:table.currentBalance')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.balance}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('inflow') && (
                <ResizableSortableTh
                  columnKey="inflow"
                  label={t('treasuryReports:table.inflow')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.inflow}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('outflow') && (
                <ResizableSortableTh
                  columnKey="outflow"
                  label={t('treasuryReports:table.outflow')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.outflow}
                  onResize={table.setColumnWidth}
                />
              )}
              {table.isColumnVisible('audit') && (
                <ResizableSortableTh
                  columnKey="audit"
                  label={t('treasuryReports:table.lastAudit')}
                  sortState={table.sortState}
                  onToggleSort={table.toggleSort}
                  width={table.columnWidths.audit}
                  onResize={table.setColumnWidth}
                />
              )}
              <th scope="col" className="col-sticky-end w-56">
                {t('treasuryReports:table.actions')}
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedAccounts.map((acc) => {
              const displayName = isArabic
                ? acc.accountDisplayNameAr
                : acc.accountDisplayNameEn;
              const isNegative = acc.currentLedgerBalance < 0;

              return (
                <tr key={acc.platformAccountId}>
                  <td className="col-start">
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

                  {table.isColumnVisible('identifier') && (
                    <td
                      dir="ltr"
                      className="font-mono text-[12.5px] font-semibold text-ink-secondary tabular-nums"
                    >
                      {acc.accountNumberOrIdentifier}
                    </td>
                  )}

                  {table.isColumnVisible('balance') && (
                    <td>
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
                  )}

                  {table.isColumnVisible('inflow') && (
                    <td
                      dir="ltr"
                      className="font-mono text-[12.5px] font-semibold text-success-strong tabular-nums"
                    >
                      +{acc.totalInflowAmount.toLocaleString('en-US')}
                    </td>
                  )}

                  {table.isColumnVisible('outflow') && (
                    <td
                      dir="ltr"
                      className="font-mono text-[12.5px] font-semibold text-danger-strong tabular-nums"
                    >
                      -{acc.totalOutflowAmount.toLocaleString('en-US')}
                    </td>
                  )}

                  {table.isColumnVisible('audit') && (
                    <td>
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
                  )}

                  <td className="col-sticky-end">
                    <div className="inline-flex items-center justify-center gap-1.5">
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
