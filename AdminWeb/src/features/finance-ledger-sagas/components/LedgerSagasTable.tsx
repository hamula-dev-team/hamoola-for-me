import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import {
  StatusBadge,
  type StatusBadgeTone,
} from '../../../shared/components/ui/StatusBadge.tsx';
import {
  formatMoney,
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

/** Full-width 100% operational table across Ledger Commits, Compensation Sagas, Outbox Messages & Wallets. */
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
  const { t } = useTranslation(['ledgerSagas', 'common']);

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
      { icon: 'fileText' | 'shieldCheck' | 'mail' | 'wallet'; title: string; desc: string }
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
      <EmptyState
        icon={meta.icon}
        title={meta.title}
        description={meta.desc}
      />
    );
  }

  if (tab === 'ledger') {
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-start">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.commitRef')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.commitType')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.sourceOp')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.totalAmount')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.postedAt')}
                </th>
                <th className="w-32 px-4 py-3 text-end">
                  {t('ledgerSagas:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {commits.map((c) => (
                <tr
                  key={c.ledgerCommitId}
                  className="transition-colors hover:bg-surface-subtle"
                >
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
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

                  <td className="px-4 py-3.5">
                    <span className="text-[13.5px] font-bold text-ink">
                      {t(`ledgerSagas:commitTypes.${c.commitType}`, {
                        defaultValue: c.commitType,
                      })}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <p className="text-[13px] font-semibold text-ink-body">
                      {c.sourceOperationCode ||
                        `#${c.sourceOperationId.slice(0, 8)}`}
                    </p>
                    <p className="text-[11.5px] text-ink-muted">
                      {c.sourceOperationType}
                    </p>
                  </td>

                  <td className="px-4 py-3.5">
                    <span
                      dir="ltr"
                      className="font-mono text-[13.5px] font-bold text-ink tabular-nums"
                    >
                      {formatMoney(
                        c.totalDebitAmount,
                        decimalsMap,
                        c.currencyCode,
                      )}
                    </span>
                  </td>

                  <td
                    dir="ltr"
                    className="px-4 py-3.5 text-[12.5px] text-ink-muted tabular-nums"
                  >
                    {new Date(c.postedAtUtc).toLocaleString()}
                  </td>

                  <td className="px-4 py-3.5 text-end">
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
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (tab === 'sagas') {
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-start">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.sagaId')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.totalAmount')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.sagaStatus')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.attempts')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.escalation')}
                </th>
                <th className="w-32 px-4 py-3 text-end">
                  {t('ledgerSagas:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {sagas.map((saga) => {
                const isManual = saga.sagaStatus === 'ManualReview';
                const sagaLabel =
                  saga.sagaCode || `#SG-${saga.compensationSagaId.slice(0, 6).toUpperCase()}`;

                return (
                  <tr
                    key={saga.compensationSagaId}
                    className="transition-colors hover:bg-surface-subtle"
                  >
                    <td className="px-4 py-3.5">
                      <span
                        dir="ltr"
                        className="font-mono text-[13px] font-bold text-ink tabular-nums"
                      >
                        {sagaLabel}
                      </span>
                      <p className="mt-0.5 text-[12px] text-ink-muted">
                        {saga.loadCode ||
                          (saga.escrowOperationId
                            ? `#ES-${saga.escrowOperationId.slice(0, 6)}`
                            : '—')}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        dir="ltr"
                        className="font-mono text-[13.5px] font-bold text-ink tabular-nums"
                      >
                        {typeof saga.escrowAmount === 'number' && saga.currencyCode
                          ? formatMoney(
                              saga.escrowAmount,
                              decimalsMap,
                              saga.currencyCode,
                            )
                          : '—'}
                      </span>
                    </td>

                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={t(`ledgerSagas:sagaStatuses.${saga.sagaStatus}`)}
                        tone={resolveSagaTone(saga.sagaStatus)}
                        showDot={isManual}
                      />
                    </td>

                    <td
                      dir="ltr"
                      className="px-4 py-3.5 font-mono text-[13px] font-semibold text-ink tabular-nums"
                    >
                      {saga.attemptCount} / {saga.maxAttempts}
                    </td>

                    <td className="px-4 py-3.5 text-[12.5px] text-ink-body">
                      {saga.escalationReasonCode || '—'}
                    </td>

                    <td className="px-4 py-3.5 text-end">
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
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-start">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.eventType')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.sourceOp')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.sagaStatus')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.attempts')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('ledgerSagas:columns.lastError')}
                </th>
                <th className="w-32 px-4 py-3 text-end">
                  {t('ledgerSagas:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {outboxMessages.map((msg) => {
                const isDead = msg.messageStatus === 'DeadLetter';
                return (
                  <tr
                    key={msg.outboxMessageId}
                    className="transition-colors hover:bg-surface-subtle"
                  >
                    <td className="px-4 py-3.5">
                      <p className="text-[13.5px] font-bold text-ink">
                        {msg.eventType}
                      </p>
                      <p className="text-[12px] text-ink-muted">
                        {msg.destination}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="text-[13px] font-semibold text-ink-body">
                        {msg.sourceOperationCode ||
                          `#${msg.sourceOperationId.slice(0, 8)}`}
                      </p>
                      <p className="text-[11.5px] text-ink-muted">
                        {msg.sourceOperationType}
                      </p>
                    </td>

                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={t(`ledgerSagas:outboxStatuses.${msg.messageStatus}`)}
                        tone={resolveOutboxTone(msg.messageStatus)}
                        showDot={isDead}
                      />
                    </td>

                    <td
                      dir="ltr"
                      className="px-4 py-3.5 font-mono text-[13px] font-semibold text-ink tabular-nums"
                    >
                      {msg.attemptCount} / {msg.maxAttempts}
                    </td>

                    <td className="max-w-[260px] truncate px-4 py-3.5 text-[12.5px] text-danger-strong">
                      {msg.lastErrorMessage || msg.lastErrorCode || '—'}
                    </td>

                    <td className="px-4 py-3.5 text-end">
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

  // Tab 4: Wallets & Reconciliation
  return (
    <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
              <th className="px-4 py-3 text-start">
                {t('ledgerSagas:columns.walletOwner')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('ledgerSagas:columns.availableBalance')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('ledgerSagas:columns.heldBalance')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('ledgerSagas:columns.sagaStatus')}
              </th>
              <th className="w-32 px-4 py-3 text-end">
                {t('ledgerSagas:columns.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {wallets.map((w) => (
              <tr
                key={w.walletId}
                className="transition-colors hover:bg-surface-subtle"
              >
                <td className="px-4 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13.5px] font-bold text-ink">
                      {w.ownerDisplayName}
                    </span>
                    <span className="rounded-md bg-primary-soft px-1.5 py-0.5 font-mono text-[11px] font-bold text-primary-text">
                      {w.currencyCode}
                    </span>
                  </div>
                  {w.ownerRoleLabel && (
                    <p className="text-[12px] text-ink-muted">
                      {w.ownerRoleLabel}
                    </p>
                  )}
                </td>

                <td className="px-4 py-3.5">
                  <span
                    dir="ltr"
                    className="font-mono text-[13.5px] font-bold text-ink tabular-nums"
                  >
                    {formatMoney(w.availableBalance, decimalsMap, w.currencyCode)}
                  </span>
                </td>

                <td className="px-4 py-3.5">
                  <span
                    dir="ltr"
                    className="font-mono text-[13.5px] font-semibold text-ink-secondary tabular-nums"
                  >
                    {formatMoney(w.heldBalance, decimalsMap, w.currencyCode)}
                  </span>
                </td>

                <td className="px-4 py-3.5">
                  <StatusBadge
                    label={t(`ledgerSagas:walletStatuses.${w.walletStatus}`)}
                    tone={resolveWalletTone(w.walletStatus)}
                    showDot={w.walletStatus === 'Frozen'}
                  />
                </td>

                <td className="px-4 py-3.5 text-end">
                  <button
                    type="button"
                    onClick={() => onInspectWallet(w)}
                    className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface px-3 text-[12.5px] font-semibold text-ink-secondary hover:border-line hover:text-ink"
                  >
                    <AppIcon name="eye" size="xs" />
                    <span>{t('ledgerSagas:actions.inspect')}</span>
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
