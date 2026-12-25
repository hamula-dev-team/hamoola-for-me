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
import {
  ProviderBrandBadge,
  type ProviderCategory,
} from '../../finance-providers/index.ts';
import { formatOwnerRoleLabel } from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import {
  formatCommitMovementLabel,
  formatEscalationReasonLabel,
  formatFriendlyOperationCode,
  formatMoney,
  formatOutboxDestinationLabel,
  formatOutboxEventLabel,
  formatSourceOperationLabel,
  resolveCommitTone,
  type CompensationSagaDto,
  type LedgerCommitDto,
  type LedgerSagasTabKey,
  type OutboxMessageDto,
  type OutboxMessageStatus,
  type SagaStatus,
  type WalletRecordDto,
  type WalletStatus,
} from '../types/ledgerSagas.types.ts';

export interface LedgerSagasTableProps {
  tab: LedgerSagasTabKey;
  commits: LedgerCommitDto[];
  sagas: CompensationSagaDto[];
  outboxMessages: OutboxMessageDto[];
  wallets: WalletRecordDto[];
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  decimalsMap: Record<string, number>;
  onInspectCommit: (commit: LedgerCommitDto) => void;
  onInspectSaga: (saga: CompensationSagaDto) => void;
  onInspectOutbox: (message: OutboxMessageDto) => void;
  onInspectWallet: (wallet: WalletRecordDto) => void;
  onClearFilters: () => void;
  onRetry: () => void;
}

function resolveSagaTone(status: SagaStatus): StatusBadgeTone {
  switch (status) {
    case 'Completed':
      return 'success';
    case 'ManualReview':
      return 'danger';
    case 'RetryScheduled':
      return 'warning';
    case 'Processing':
    case 'Queued':
      return 'info';
  }
}

function resolveOutboxTone(status: OutboxMessageStatus): StatusBadgeTone {
  switch (status) {
    case 'Published':
      return 'success';
    case 'DeadLetter':
      return 'danger';
    case 'RetryScheduled':
      return 'warning';
    case 'Pending':
    case 'Publishing':
      return 'info';
  }
}

function resolveWalletTone(status: WalletStatus): StatusBadgeTone {
  switch (status) {
    case 'Active':
      return 'success';
    case 'Frozen':
      return 'warning';
    case 'Closed':
      return 'neutral';
  }
}

/** Full-width 100% operational table across Ledger Commits, Wallets, Escrow Recoveries & Notifications. */
export function LedgerSagasTable({
  tab,
  commits,
  sagas,
  outboxMessages,
  wallets,
  loading,
  apiUnavailable,
  hasActiveFilters,
  decimalsMap,
  onInspectCommit,
  onInspectSaga,
  onInspectOutbox,
  onInspectWallet,
  onClearFilters,
  onRetry,
}: LedgerSagasTableProps) {
  const { t, i18n } = useTranslation([
    'ledgerSagas',
    'userAccounts',
    'common',
  ]);
  const isArabic = i18n.language === 'ar';
  const ledgerTable = useTablePreferences('ledger-commits');
  const sagasTable = useTablePreferences('ledger-sagas');
  const outboxTable = useTablePreferences('ledger-outbox');
  const walletsTable = useTablePreferences('ledger-wallets');

  const sortedCommits = useMemo(
    () =>
      sortTableRows(
        commits,
        ledgerTable.sortState,
        {
          ref: (c) => c.commitReference,
          type: (c) => formatCommitMovementLabel(c, t),
          owner: (c) => c.affectedOwnerDisplayName ?? '',
          source: (c) => formatSourceOperationLabel(c.sourceOperationType, t),
          amount: (c) => c.totalDebitAmount,
          postedAt: (c) => c.postedAtUtc,
        },
        isArabic ? 'ar' : 'en',
      ),
    [commits, isArabic, ledgerTable.sortState, t],
  );

  const sortedSagas = useMemo(
    () =>
      sortTableRows(
        sagas,
        sagasTable.sortState,
        {
          id: (s) => s.sagaCode || s.compensationSagaId,
          amount: (s) => s.escrowAmount ?? 0,
          status: (s) => t(`ledgerSagas:sagaStatuses.${s.sagaStatus}`),
          attempts: (s) => s.attemptCount,
          escalation: (s) => formatEscalationReasonLabel(s.escalationReasonCode, t),
        },
        isArabic ? 'ar' : 'en',
      ),
    [isArabic, sagas, sagasTable.sortState, t],
  );

  const sortedOutbox = useMemo(
    () =>
      sortTableRows(
        outboxMessages,
        outboxTable.sortState,
        {
          event: (m) => formatOutboxEventLabel(m.eventType, t),
          source: (m) => formatSourceOperationLabel(m.sourceOperationType, t),
          status: (m) => t(`ledgerSagas:outboxStatuses.${m.messageStatus}`),
          attempts: (m) => m.attemptCount,
          error: (m) => m.lastErrorMessage || m.lastErrorCode || '',
        },
        isArabic ? 'ar' : 'en',
      ),
    [isArabic, outboxMessages, outboxTable.sortState, t],
  );

  const sortedWallets = useMemo(
    () =>
      sortTableRows(
        wallets,
        walletsTable.sortState,
        {
          owner: (w) => w.ownerDisplayName,
          available: (w) => w.availableBalance,
          held: (w) => w.heldBalance,
          status: (w) => t(`ledgerSagas:walletStatuses.${w.walletStatus}`),
        },
        isArabic ? 'ar' : 'en',
      ),
    [isArabic, t, wallets, walletsTable.sortState],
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
              <div className="space-y-2">
                <div className="h-3.5 w-40 animate-pulse rounded bg-line-subtle" />
                <div className="h-3 w-28 animate-pulse rounded bg-canvas" />
              </div>
              <div className="h-6 w-24 animate-pulse rounded-full bg-canvas" />
              <div className="h-8 w-20 animate-pulse rounded-lg bg-line-subtle" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const rowCount =
    tab === 'ledger'
      ? commits.length
      : tab === 'sagas'
        ? sagas.length
        : tab === 'outbox'
          ? outboxMessages.length
          : wallets.length;

  if (rowCount === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          icon="search"
          title={t('ledgerSagas:empty.noFilterMatchesTitle')}
          description={t('ledgerSagas:empty.noFilterMatchesDescription')}
          actionLabel={t('common:actions.resetFilters')}
          onAction={onClearFilters}
        />
      );
    }

    if (apiUnavailable) {
      return (
        <EmptyState
          icon="shieldCheck"
          title={t('ledgerSagas:empty.noBackendTitle')}
          description={t('ledgerSagas:empty.noBackendDescription')}
          actionLabel={t('common:actions.refresh')}
          onAction={onRetry}
        />
      );
    }

    const emptyMap: Record<
      LedgerSagasTabKey,
      {
        icon: 'fileText' | 'shieldCheck' | 'mail' | 'wallet';
        title: string;
        desc: string;
      }
    > = {
      ledger: {
        icon: 'fileText',
        title: t('ledgerSagas:empty.noLedgerTitle'),
        desc: t('ledgerSagas:empty.noLedgerDescription'),
      },
      sagas: {
        icon: 'shieldCheck',
        title: t('ledgerSagas:empty.noSagasTitle'),
        desc: t('ledgerSagas:empty.noSagasDescription'),
      },
      outbox: {
        icon: 'mail',
        title: t('ledgerSagas:empty.noOutboxTitle'),
        desc: t('ledgerSagas:empty.noOutboxDescription'),
      },
      wallets: {
        icon: 'wallet',
        title: t('ledgerSagas:empty.noWalletsTitle'),
        desc: t('ledgerSagas:empty.noWalletsDescription'),
      },
    };

    const meta = emptyMap[tab];
    return (
      <EmptyState icon={meta.icon} title={meta.title} description={meta.desc} />
    );
  }

  if (tab === 'ledger') {
    const columns = [
      { key: 'ref', label: t('ledgerSagas:columns.commitRef'), locked: true },
      { key: 'type', label: t('ledgerSagas:columns.commitType') },
      { key: 'owner', label: t('ledgerSagas:columns.affectedOwner') },
      { key: 'source', label: t('ledgerSagas:columns.sourceOp') },
      { key: 'amount', label: t('ledgerSagas:columns.totalAmount') },
      { key: 'postedAt', label: t('ledgerSagas:columns.postedAt') },
      { key: 'actions', label: t('ledgerSagas:columns.actions'), locked: true },
    ];
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <TableToolbar
          density={ledgerTable.density}
          onChangeDensity={ledgerTable.setDensity}
          columns={columns}
          hiddenColumns={ledgerTable.hiddenColumns}
          onToggleColumn={ledgerTable.toggleColumnVisibility}
          onShowAllColumns={ledgerTable.showAllColumns}
          hasCustomWidths={ledgerTable.hasCustomWidths}
          onResetWidths={ledgerTable.resetColumnWidths}
          totalCount={sortedCommits.length}
        />
        <div className="admin-table-shell max-h-[65vh]">
          <table className="admin-data-table min-w-[960px]">
            <thead>
              <tr>
                <ResizableSortableTh
                  columnKey="ref"
                  label={t('ledgerSagas:columns.commitRef')}
                  sortState={ledgerTable.sortState}
                  onToggleSort={ledgerTable.toggleSort}
                  width={ledgerTable.columnWidths.ref}
                  onResize={ledgerTable.setColumnWidth}
                />
                {ledgerTable.isColumnVisible('type') && (
                  <ResizableSortableTh
                    columnKey="type"
                    label={t('ledgerSagas:columns.commitType')}
                    sortState={ledgerTable.sortState}
                    onToggleSort={ledgerTable.toggleSort}
                    width={ledgerTable.columnWidths.type}
                    onResize={ledgerTable.setColumnWidth}
                  />
                )}
                {ledgerTable.isColumnVisible('owner') && (
                  <ResizableSortableTh
                    columnKey="owner"
                    label={t('ledgerSagas:columns.affectedOwner')}
                    sortState={ledgerTable.sortState}
                    onToggleSort={ledgerTable.toggleSort}
                    width={ledgerTable.columnWidths.owner}
                    onResize={ledgerTable.setColumnWidth}
                    align="start"
                  />
                )}
                {ledgerTable.isColumnVisible('source') && (
                  <ResizableSortableTh
                    columnKey="source"
                    label={t('ledgerSagas:columns.sourceOp')}
                    sortState={ledgerTable.sortState}
                    onToggleSort={ledgerTable.toggleSort}
                    width={ledgerTable.columnWidths.source}
                    onResize={ledgerTable.setColumnWidth}
                    align="start"
                  />
                )}
                {ledgerTable.isColumnVisible('amount') && (
                  <ResizableSortableTh
                    columnKey="amount"
                    label={t('ledgerSagas:columns.totalAmount')}
                    sortState={ledgerTable.sortState}
                    onToggleSort={ledgerTable.toggleSort}
                    width={ledgerTable.columnWidths.amount}
                    onResize={ledgerTable.setColumnWidth}
                  />
                )}
                {ledgerTable.isColumnVisible('postedAt') && (
                  <ResizableSortableTh
                    columnKey="postedAt"
                    label={t('ledgerSagas:columns.postedAt')}
                    sortState={ledgerTable.sortState}
                    onToggleSort={ledgerTable.toggleSort}
                    width={ledgerTable.columnWidths.postedAt}
                    onResize={ledgerTable.setColumnWidth}
                  />
                )}
                <th scope="col" className="col-sticky-end w-32">
                  {t('ledgerSagas:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedCommits.map((c) => {
                const providerTitle = isArabic
                  ? c.providerNameAr
                  : c.providerNameEn;
                return (
                  <tr key={c.ledgerCommitId}>
                    <td>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        <span
                          dir="ltr"
                          className="font-mono text-[13px] font-bold text-ink tabular-nums"
                        >
                          {c.commitReference}
                        </span>
                        {c.reversedByLedgerCommitId && (
                          <StatusBadge
                            label={t('ledgerSagas:badges.reversedCommit')}
                            tone="warning"
                          />
                        )}
                        {c.reversesLedgerCommitId && (
                          <StatusBadge
                            label={t('ledgerSagas:badges.isReversalEntry')}
                            tone="info"
                          />
                        )}
                      </div>
                    </td>

                    {ledgerTable.isColumnVisible('type') && (
                      <td>
                        <StatusBadge
                          label={formatCommitMovementLabel(c, t)}
                          tone={resolveCommitTone(
                            c.commitType,
                            c.sourceOperationType,
                          )}
                        />
                      </td>
                    )}

                    {ledgerTable.isColumnVisible('owner') && (
                      <td className="col-start">
                        {c.affectedOwnerDisplayName ? (
                          <div>
                            <p className="text-[13px] font-bold text-ink">
                              {c.affectedOwnerDisplayName}
                            </p>
                            {c.affectedOwnerRoleLabel && (
                              <p className="text-[11.5px] text-ink-muted">
                                {formatOwnerRoleLabel(
                                  c.affectedOwnerRoleLabel,
                                  t,
                                )}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[12.5px] text-ink-muted">
                            {t('ledgerSagas:badges.platformLedger')}
                          </span>
                        )}
                      </td>
                    )}

                    {ledgerTable.isColumnVisible('source') && (
                      <td className="col-start">
                        <div className="flex items-center gap-2">
                          {c.providerCode && (
                            <ProviderBrandBadge
                              providerCode={c.providerCode}
                              category={
                                (c.providerCategory as ProviderCategory) ?? 'Bank'
                              }
                              logoUrl={c.providerLogoUrl}
                              alt={providerTitle || c.providerCode}
                              size="md"
                            />
                          )}
                          <div>
                            <p className="text-[13px] font-semibold text-ink-body">
                              {formatSourceOperationLabel(
                                c.sourceOperationType,
                                t,
                              )}
                            </p>
                            <p
                              dir="ltr"
                              className="font-mono text-[11.5px] font-bold text-ink-muted tabular-nums"
                            >
                              {formatFriendlyOperationCode(
                                c.sourceOperationCode,
                                c.sourceOperationType,
                                c.sourceOperationId,
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                    )}

                    {ledgerTable.isColumnVisible('amount') && (
                      <td>
                        <span
                          dir="ltr"
                          className="font-mono text-[13.5px] font-bold text-ink tabular-nums whitespace-nowrap"
                        >
                          {formatMoney(
                            c.totalDebitAmount,
                            decimalsMap,
                            c.currencyCode,
                          )}
                        </span>
                      </td>
                    )}

                    {ledgerTable.isColumnVisible('postedAt') && (
                      <td
                        dir="ltr"
                        className="text-[12.5px] text-ink-muted tabular-nums whitespace-nowrap"
                      >
                        {new Date(c.postedAtUtc).toLocaleString()}
                      </td>
                    )}

                    <td className="col-sticky-end">
                      <button
                        type="button"
                        onClick={() => onInspectCommit(c)}
                        className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface px-3 text-[12.5px] font-semibold text-ink-secondary hover:border-line hover:text-ink"
                      >
                        <AppIcon name="eye" size="xs" />
                        <span>{t('ledgerSagas:actions.view')}</span>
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

  if (tab === 'sagas') {
    const columns = [
      { key: 'id', label: t('ledgerSagas:columns.sagaId'), locked: true },
      { key: 'amount', label: t('ledgerSagas:columns.totalAmount') },
      { key: 'status', label: t('ledgerSagas:columns.sagaStatus') },
      { key: 'attempts', label: t('ledgerSagas:columns.attempts') },
      { key: 'escalation', label: t('ledgerSagas:columns.escalation') },
      { key: 'actions', label: t('ledgerSagas:columns.actions'), locked: true },
    ];
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <TableToolbar
          density={sagasTable.density}
          onChangeDensity={sagasTable.setDensity}
          columns={columns}
          hiddenColumns={sagasTable.hiddenColumns}
          onToggleColumn={sagasTable.toggleColumnVisibility}
          onShowAllColumns={sagasTable.showAllColumns}
          hasCustomWidths={sagasTable.hasCustomWidths}
          onResetWidths={sagasTable.resetColumnWidths}
          totalCount={sortedSagas.length}
        />
        <div className="admin-table-shell max-h-[65vh]">
          <table className="admin-data-table min-w-[900px]">
            <thead>
              <tr>
                <ResizableSortableTh
                  columnKey="id"
                  label={t('ledgerSagas:columns.sagaId')}
                  sortState={sagasTable.sortState}
                  onToggleSort={sagasTable.toggleSort}
                  width={sagasTable.columnWidths.id}
                  onResize={sagasTable.setColumnWidth}
                />
                {sagasTable.isColumnVisible('amount') && (
                  <ResizableSortableTh
                    columnKey="amount"
                    label={t('ledgerSagas:columns.totalAmount')}
                    sortState={sagasTable.sortState}
                    onToggleSort={sagasTable.toggleSort}
                    width={sagasTable.columnWidths.amount}
                    onResize={sagasTable.setColumnWidth}
                  />
                )}
                {sagasTable.isColumnVisible('status') && (
                  <ResizableSortableTh
                    columnKey="status"
                    label={t('ledgerSagas:columns.sagaStatus')}
                    sortState={sagasTable.sortState}
                    onToggleSort={sagasTable.toggleSort}
                    width={sagasTable.columnWidths.status}
                    onResize={sagasTable.setColumnWidth}
                  />
                )}
                {sagasTable.isColumnVisible('attempts') && (
                  <ResizableSortableTh
                    columnKey="attempts"
                    label={t('ledgerSagas:columns.attempts')}
                    sortState={sagasTable.sortState}
                    onToggleSort={sagasTable.toggleSort}
                    width={sagasTable.columnWidths.attempts}
                    onResize={sagasTable.setColumnWidth}
                  />
                )}
                {sagasTable.isColumnVisible('escalation') && (
                  <ResizableSortableTh
                    columnKey="escalation"
                    label={t('ledgerSagas:columns.escalation')}
                    sortState={sagasTable.sortState}
                    onToggleSort={sagasTable.toggleSort}
                    width={sagasTable.columnWidths.escalation}
                    onResize={sagasTable.setColumnWidth}
                  />
                )}
                <th scope="col" className="col-sticky-end w-36">
                  {t('ledgerSagas:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedSagas.map((saga) => {
                const isManual = saga.sagaStatus === 'ManualReview';
                const sagaLabel =
                  saga.sagaCode ||
                  `SAGA-${saga.compensationSagaId.replace(/-/g, '').slice(0, 6).toUpperCase()}`;

                return (
                  <tr key={saga.compensationSagaId}>
                    <td>
                      <span
                        dir="ltr"
                        className="font-mono text-[13px] font-bold text-ink tabular-nums"
                      >
                        {sagaLabel}
                      </span>
                      <p className="mt-0.5 text-[12px] text-ink-muted">
                        {saga.beneficiaryName || saga.loadCode || '—'}
                      </p>
                    </td>

                    {sagasTable.isColumnVisible('amount') && (
                      <td>
                        <span
                          dir="ltr"
                          className="font-mono text-[13.5px] font-bold text-ink tabular-nums whitespace-nowrap"
                        >
                          {typeof saga.escrowAmount === 'number' &&
                          saga.currencyCode
                            ? formatMoney(
                                saga.escrowAmount,
                                decimalsMap,
                                saga.currencyCode,
                              )
                            : '—'}
                        </span>
                      </td>
                    )}

                    {sagasTable.isColumnVisible('status') && (
                      <td>
                        <StatusBadge
                          label={t(`ledgerSagas:sagaStatuses.${saga.sagaStatus}`)}
                          tone={resolveSagaTone(saga.sagaStatus)}
                          showDot={isManual}
                        />
                      </td>
                    )}

                    {sagasTable.isColumnVisible('attempts') && (
                      <td
                        dir="ltr"
                        className="font-mono text-[13px] font-semibold text-ink tabular-nums"
                      >
                        {saga.attemptCount} / {saga.maxAttempts}
                      </td>
                    )}

                    {sagasTable.isColumnVisible('escalation') && (
                      <td className="text-[12.5px] text-ink-body">
                        {formatEscalationReasonLabel(
                          saga.escalationReasonCode,
                          t,
                        )}
                      </td>
                    )}

                    <td className="col-sticky-end">
                      <button
                        type="button"
                        onClick={() => onInspectSaga(saga)}
                        className={`admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-bold ${
                          isManual
                            ? 'bg-primary text-on-accent hover:bg-primary-hover'
                            : 'border border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink'
                        }`}
                      >
                        <AppIcon name="eye" size="xs" />
                        <span>{t('ledgerSagas:actions.inspect')}</span>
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

  if (tab === 'outbox') {
    const columns = [
      { key: 'event', label: t('ledgerSagas:columns.eventType'), locked: true },
      { key: 'source', label: t('ledgerSagas:columns.sourceOp') },
      { key: 'status', label: t('ledgerSagas:columns.sagaStatus') },
      { key: 'attempts', label: t('ledgerSagas:columns.attempts') },
      { key: 'error', label: t('ledgerSagas:columns.lastError') },
      { key: 'actions', label: t('ledgerSagas:columns.actions'), locked: true },
    ];
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <TableToolbar
          density={outboxTable.density}
          onChangeDensity={outboxTable.setDensity}
          columns={columns}
          hiddenColumns={outboxTable.hiddenColumns}
          onToggleColumn={outboxTable.toggleColumnVisibility}
          onShowAllColumns={outboxTable.showAllColumns}
          hasCustomWidths={outboxTable.hasCustomWidths}
          onResetWidths={outboxTable.resetColumnWidths}
          totalCount={sortedOutbox.length}
        />
        <div className="admin-table-shell max-h-[65vh]">
          <table className="admin-data-table min-w-[900px]">
            <thead>
              <tr>
                <ResizableSortableTh
                  columnKey="event"
                  label={t('ledgerSagas:columns.eventType')}
                  sortState={outboxTable.sortState}
                  onToggleSort={outboxTable.toggleSort}
                  width={outboxTable.columnWidths.event}
                  onResize={outboxTable.setColumnWidth}
                  align="start"
                />
                {outboxTable.isColumnVisible('source') && (
                  <ResizableSortableTh
                    columnKey="source"
                    label={t('ledgerSagas:columns.sourceOp')}
                    sortState={outboxTable.sortState}
                    onToggleSort={outboxTable.toggleSort}
                    width={outboxTable.columnWidths.source}
                    onResize={outboxTable.setColumnWidth}
                  />
                )}
                {outboxTable.isColumnVisible('status') && (
                  <ResizableSortableTh
                    columnKey="status"
                    label={t('ledgerSagas:columns.sagaStatus')}
                    sortState={outboxTable.sortState}
                    onToggleSort={outboxTable.toggleSort}
                    width={outboxTable.columnWidths.status}
                    onResize={outboxTable.setColumnWidth}
                  />
                )}
                {outboxTable.isColumnVisible('attempts') && (
                  <ResizableSortableTh
                    columnKey="attempts"
                    label={t('ledgerSagas:columns.attempts')}
                    sortState={outboxTable.sortState}
                    onToggleSort={outboxTable.toggleSort}
                    width={outboxTable.columnWidths.attempts}
                    onResize={outboxTable.setColumnWidth}
                  />
                )}
                {outboxTable.isColumnVisible('error') && (
                  <ResizableSortableTh
                    columnKey="error"
                    label={t('ledgerSagas:columns.lastError')}
                    sortState={outboxTable.sortState}
                    onToggleSort={outboxTable.toggleSort}
                    width={outboxTable.columnWidths.error}
                    onResize={outboxTable.setColumnWidth}
                    align="start"
                  />
                )}
                <th scope="col" className="col-sticky-end w-36">
                  {t('ledgerSagas:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedOutbox.map((msg) => {
                const isDead = msg.messageStatus === 'DeadLetter';
                return (
                  <tr key={msg.outboxMessageId}>
                    <td className="col-start">
                      <p className="text-[13.5px] font-bold text-ink">
                        {formatOutboxEventLabel(msg.eventType, t)}
                      </p>
                      <p className="text-[12px] text-ink-muted">
                        {formatOutboxDestinationLabel(msg.destination, t)}
                      </p>
                    </td>

                    {outboxTable.isColumnVisible('source') && (
                      <td>
                        <p className="text-[13px] font-semibold text-ink-body">
                          {formatSourceOperationLabel(msg.sourceOperationType, t)}
                        </p>
                        <p
                          dir="ltr"
                          className="font-mono text-[11.5px] font-bold text-ink-muted tabular-nums"
                        >
                          {formatFriendlyOperationCode(
                            msg.sourceOperationCode,
                            msg.sourceOperationType,
                            msg.sourceOperationId,
                          )}
                        </p>
                      </td>
                    )}

                    {outboxTable.isColumnVisible('status') && (
                      <td>
                        <StatusBadge
                          label={t(
                            `ledgerSagas:outboxStatuses.${msg.messageStatus}`,
                          )}
                          tone={resolveOutboxTone(msg.messageStatus)}
                          showDot={isDead}
                        />
                      </td>
                    )}

                    {outboxTable.isColumnVisible('attempts') && (
                      <td
                        dir="ltr"
                        className="font-mono text-[13px] font-semibold text-ink tabular-nums"
                      >
                        {msg.attemptCount} / {msg.maxAttempts}
                      </td>
                    )}

                    {outboxTable.isColumnVisible('error') && (
                      <td className="col-start max-w-[260px] truncate text-[12.5px] text-danger-strong">
                        {msg.lastErrorMessage || msg.lastErrorCode || '—'}
                      </td>
                    )}

                    <td className="col-sticky-end">
                      <button
                        type="button"
                        onClick={() => onInspectOutbox(msg)}
                        className={`admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 text-[12.5px] font-bold ${
                          isDead
                            ? 'bg-primary text-on-accent hover:bg-primary-hover'
                            : 'border border-line-subtle bg-surface text-ink-secondary hover:border-line hover:text-ink'
                        }`}
                      >
                        <AppIcon name="eye" size="xs" />
                        <span>{t('ledgerSagas:actions.inspectOutbox')}</span>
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

  // Tab 4: Wallets & Reconciliation
  const walletColumns = [
    { key: 'owner', label: t('ledgerSagas:columns.walletOwner'), locked: true },
    { key: 'available', label: t('ledgerSagas:columns.availableBalance') },
    { key: 'held', label: t('ledgerSagas:columns.heldBalance') },
    { key: 'status', label: t('ledgerSagas:columns.sagaStatus') },
    { key: 'actions', label: t('ledgerSagas:columns.actions'), locked: true },
  ];
  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <TableToolbar
        density={walletsTable.density}
        onChangeDensity={walletsTable.setDensity}
        columns={walletColumns}
        hiddenColumns={walletsTable.hiddenColumns}
        onToggleColumn={walletsTable.toggleColumnVisibility}
        onShowAllColumns={walletsTable.showAllColumns}
        hasCustomWidths={walletsTable.hasCustomWidths}
        onResetWidths={walletsTable.resetColumnWidths}
        totalCount={sortedWallets.length}
      />
      <div className="admin-table-shell max-h-[65vh]">
        <table className="admin-data-table min-w-[900px]">
          <thead>
            <tr>
              <ResizableSortableTh
                columnKey="owner"
                label={t('ledgerSagas:columns.walletOwner')}
                sortState={walletsTable.sortState}
                onToggleSort={walletsTable.toggleSort}
                width={walletsTable.columnWidths.owner}
                onResize={walletsTable.setColumnWidth}
                align="start"
              />
              {walletsTable.isColumnVisible('available') && (
                <ResizableSortableTh
                  columnKey="available"
                  label={t('ledgerSagas:columns.availableBalance')}
                  sortState={walletsTable.sortState}
                  onToggleSort={walletsTable.toggleSort}
                  width={walletsTable.columnWidths.available}
                  onResize={walletsTable.setColumnWidth}
                />
              )}
              {walletsTable.isColumnVisible('held') && (
                <ResizableSortableTh
                  columnKey="held"
                  label={t('ledgerSagas:columns.heldBalance')}
                  sortState={walletsTable.sortState}
                  onToggleSort={walletsTable.toggleSort}
                  width={walletsTable.columnWidths.held}
                  onResize={walletsTable.setColumnWidth}
                />
              )}
              {walletsTable.isColumnVisible('status') && (
                <ResizableSortableTh
                  columnKey="status"
                  label={t('ledgerSagas:columns.sagaStatus')}
                  sortState={walletsTable.sortState}
                  onToggleSort={walletsTable.toggleSort}
                  width={walletsTable.columnWidths.status}
                  onResize={walletsTable.setColumnWidth}
                />
              )}
              <th scope="col" className="col-sticky-end w-44">
                {t('ledgerSagas:columns.actions')}
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedWallets.map((w) => (
              <tr key={w.walletId}>
                <td className="col-start">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13.5px] font-bold text-ink">
                      {w.ownerDisplayName}
                    </span>
                    <span
                      dir="ltr"
                      className="rounded-md bg-primary-soft px-1.5 py-0.5 font-mono text-[11px] font-bold text-primary-text"
                    >
                      {w.currencyCode}
                    </span>
                  </div>
                  <p className="text-[12px] text-ink-muted">
                    {formatOwnerRoleLabel(w.ownerRoleLabel, t)}
                  </p>
                </td>

                {walletsTable.isColumnVisible('available') && (
                  <td>
                    <span
                      dir="ltr"
                      className="font-mono text-[13.5px] font-bold text-ink tabular-nums whitespace-nowrap"
                    >
                      {formatMoney(
                        w.availableBalance,
                        decimalsMap,
                        w.currencyCode,
                      )}
                    </span>
                  </td>
                )}

                {walletsTable.isColumnVisible('held') && (
                  <td>
                    <span
                      dir="ltr"
                      className="font-mono text-[13.5px] font-semibold text-ink-secondary tabular-nums whitespace-nowrap"
                    >
                      {formatMoney(w.heldBalance, decimalsMap, w.currencyCode)}
                    </span>
                  </td>
                )}

                {walletsTable.isColumnVisible('status') && (
                  <td>
                    <StatusBadge
                      label={t(`ledgerSagas:walletStatuses.${w.walletStatus}`)}
                      tone={resolveWalletTone(w.walletStatus)}
                      showDot={w.walletStatus === 'Frozen'}
                    />
                  </td>
                )}

                <td className="col-sticky-end">
                  <button
                    type="button"
                    onClick={() => onInspectWallet(w)}
                    className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface px-3 text-[12.5px] font-semibold text-ink-secondary hover:border-line hover:text-ink"
                  >
                    <AppIcon name="wallet" size="xs" />
                    <span>{t('ledgerSagas:actions.manageWallet')}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
