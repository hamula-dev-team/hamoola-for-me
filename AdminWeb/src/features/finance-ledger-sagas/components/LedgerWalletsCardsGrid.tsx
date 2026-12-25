import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import {
  StatusBadge,
  type StatusBadgeTone,
} from '../../../shared/components/ui/StatusBadge.tsx';
import {
  ProviderBrandBadge,
  type ProviderCategory,
} from '../../finance-providers/index.ts';
import {
  extractNameInitials,
  formatOwnerRoleLabel,
} from '../../finance-user-accounts/utils/formatOwnerRole.ts';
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

export interface LedgerWalletsCardsGridProps {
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

/** Elevated Light/Dark card grid across General Ledger, User Wallets, Escrow Recoveries, and Notifications. */
export function LedgerWalletsCardsGrid({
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
}: LedgerWalletsCardsGridProps) {
  const { t, i18n } = useTranslation([
    'ledgerSagas',
    'userAccounts',
    'common',
  ]);
  const isArabic = i18n.language === 'ar';

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((idx) => (
          <div
            key={idx}
            className="admin-surface-card space-y-4 rounded-[16px] border border-line-subtle bg-surface p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="h-6 w-28 animate-pulse rounded-full bg-canvas" />
              <div className="h-4 w-32 animate-pulse rounded bg-line-subtle" />
            </div>
            <div className="h-16 animate-pulse rounded-[12px] bg-surface-subtle" />
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="h-5 w-24 animate-pulse rounded bg-line-subtle" />
              <div className="h-9 w-28 animate-pulse rounded-[10px] bg-canvas" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const rowCount =
    tab === 'ledger'
      ? commits.length
      : tab === 'wallets'
        ? wallets.length
        : tab === 'sagas'
          ? sagas.length
          : outboxMessages.length;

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
      wallets: {
        icon: 'wallet',
        title: t('ledgerSagas:empty.noWalletsTitle'),
        desc: t('ledgerSagas:empty.noWalletsDescription'),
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
    };

    const meta = emptyMap[tab];
    return (
      <EmptyState icon={meta.icon} title={meta.title} description={meta.desc} />
    );
  }

  if (tab === 'ledger') {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {commits.map((c) => {
          const movementLabel = formatCommitMovementLabel(c, t);
          const sourceLabel = formatSourceOperationLabel(
            c.sourceOperationType,
            t,
          );
          const opCode = formatFriendlyOperationCode(
            c.sourceOperationCode,
            c.sourceOperationType,
            c.sourceOperationId,
          );
          const ownerName = c.affectedOwnerDisplayName?.trim();
          const roleLabel = c.affectedOwnerRoleLabel
            ? formatOwnerRoleLabel(c.affectedOwnerRoleLabel, t)
            : null;
          const providerTitle = isArabic ? c.providerNameAr : c.providerNameEn;

          return (
            <article
              key={c.ledgerCommitId}
              className="admin-surface-card flex flex-col justify-between gap-3.5 rounded-[16px] border border-line-subtle bg-surface p-4 transition-colors hover:border-line"
            >
              {/* Top Header: Movement Type Badge + Commit Ref */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge
                    label={movementLabel}
                    tone={resolveCommitTone(c.commitType, c.sourceOperationType)}
                  />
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

                <span
                  dir="ltr"
                  className="font-mono text-[12px] font-bold text-ink-muted tabular-nums"
                >
                  {c.commitReference}
                </span>
              </div>

              {/* Affected Owner + Operation & Treasury Brand Strip */}
              <div className="space-y-2.5 rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                <div className="flex items-center justify-between gap-2">
                  {ownerName ? (
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-[12px] font-bold text-primary-text">
                        {extractNameInitials(ownerName)}
                      </span>
                      <span className="truncate text-[13.5px] font-bold text-ink">
                        {ownerName}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[13px] font-semibold text-ink-secondary">
                      {t('ledgerSagas:badges.platformLedger')}
                    </span>
                  )}

                  {roleLabel && (
                    <span className="shrink-0 rounded-full border border-line-subtle bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
                      {roleLabel}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    {c.providerCode ? (
                      <ProviderBrandBadge
                        providerCode={c.providerCode}
                        category={
                          (c.providerCategory as ProviderCategory) ?? 'Bank'
                        }
                        logoUrl={c.providerLogoUrl}
                        alt={providerTitle || c.providerCode}
                        size="md"
                      />
                    ) : (
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-line-subtle bg-surface text-ink-muted">
                        <AppIcon name="layers" size="xs" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-ink-body">
                        {sourceLabel}
                      </p>
                      {providerTitle && (
                        <p className="truncate text-[11.5px] text-ink-muted">
                          {providerTitle}
                        </p>
                      )}
                    </div>
                  </div>

                  <span
                    dir="ltr"
                    className="shrink-0 rounded-[7px] border border-line-subtle bg-surface px-2 py-0.5 font-mono text-[11.5px] font-bold text-ink-secondary tabular-nums"
                  >
                    {opCode}
                  </span>
                </div>
              </div>

              {/* Footer: Amount + Timestamp + Details CTA */}
              <div className="flex items-end justify-between gap-3 border-t border-line-subtle pt-3">
                <div>
                  <p
                    dir="ltr"
                    className="font-mono text-[16px] font-bold text-ink tabular-nums"
                  >
                    {formatMoney(
                      c.totalDebitAmount,
                      decimalsMap,
                      c.currencyCode,
                    )}
                  </p>
                  <p
                    dir="ltr"
                    className="mt-0.5 text-[11.5px] text-ink-muted tabular-nums"
                  >
                    {new Date(c.postedAtUtc).toLocaleString()}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectCommit(c)}
                  className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[12.5px] font-bold text-ink-body hover:bg-surface-subtle hover:text-ink"
                >
                  <AppIcon name="eye" size="xs" />
                  <span>{t('ledgerSagas:actions.view')}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  if (tab === 'wallets') {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {wallets.map((w) => {
          const roleLabel = formatOwnerRoleLabel(w.ownerRoleLabel, t);
          const hasHold = w.heldBalance > 0;
          const isFrozen = w.walletStatus === 'Frozen';

          return (
            <article
              key={w.walletId}
              className="admin-surface-card flex flex-col justify-between gap-3.5 rounded-[16px] border border-line-subtle bg-surface p-4 transition-colors hover:border-line"
            >
              {/* Owner Identity + Status */}
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-primary-border bg-primary-soft text-[13.5px] font-bold text-primary-text">
                    {extractNameInitials(w.ownerDisplayName)}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-[14.5px] font-bold text-ink">
                      {w.ownerDisplayName}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-line-subtle bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-ink-secondary">
                        {roleLabel}
                      </span>
                      <span
                        dir="ltr"
                        className="rounded-md bg-primary-soft px-1.5 py-0.5 font-mono text-[11px] font-bold text-primary-text"
                      >
                        {w.currencyCode}
                      </span>
                    </div>
                  </div>
                </div>

                <StatusBadge
                  label={t(`ledgerSagas:walletStatuses.${w.walletStatus}`)}
                  tone={resolveWalletTone(w.walletStatus)}
                  showDot={isFrozen}
                />
              </div>

              {/* Side-by-Side Available & Held Balance Boxes */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-[12px] border border-success-border bg-success-soft/45 p-3">
                  <p className="text-[11.5px] font-semibold text-ink-secondary">
                    {t('ledgerSagas:columns.availableBalance')}
                  </p>
                  <p
                    dir="ltr"
                    className="mt-1 font-mono text-[15px] font-bold text-ink tabular-nums"
                  >
                    {formatMoney(
                      w.availableBalance,
                      decimalsMap,
                      w.currencyCode,
                    )}
                  </p>
                </div>

                <div
                  className={`rounded-[12px] border p-3 ${
                    hasHold
                      ? 'border-copper-border bg-copper-soft'
                      : 'border-line-subtle bg-surface-subtle'
                  }`}
                >
                  <p className="text-[11.5px] font-semibold text-ink-secondary">
                    {t('ledgerSagas:columns.heldBalance')}
                  </p>
                  <p
                    dir="ltr"
                    className={`mt-1 font-mono text-[15px] font-bold tabular-nums ${
                      hasHold ? 'text-copper' : 'text-ink-secondary'
                    }`}
                  >
                    {formatMoney(w.heldBalance, decimalsMap, w.currencyCode)}
                  </p>
                </div>
              </div>

              {/* Freeze Alert or Sequence Metadata */}
              {isFrozen && w.freezeReason ? (
                <div className="flex items-center gap-2 rounded-[10px] border border-warning-border bg-warning-soft px-3 py-2 text-[12px] font-semibold text-warning-strong">
                  <AppIcon name="shieldWarning" size="xs" />
                  <span className="truncate">
                    {t('ledgerSagas:drawer.freezeReasonCurrent')}:{' '}
                    {w.freezeReason}
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 text-[11.5px] font-medium text-ink-muted">
                  <span>
                    {t('ledgerSagas:badges.lastSequence', {
                      seq: w.lastAppliedLedgerSequence,
                    })}
                  </span>
                  <span>
                    {hasHold
                      ? t('ledgerSagas:badges.activeObligation')
                      : t('ledgerSagas:badges.noObligations')}
                  </span>
                </div>
              )}

              {/* Action CTA */}
              <button
                type="button"
                onClick={() => onInspectWallet(w)}
                className="admin-btn-press inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[11px] border border-primary-border bg-primary-soft px-4 text-[13px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
              >
                <AppIcon name="wallet" size="xs" />
                <span>{t('ledgerSagas:actions.manageWallet')}</span>
              </button>
            </article>
          );
        })}
      </div>
    );
  }

  if (tab === 'sagas') {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sagas.map((saga) => {
          const isManual = saga.sagaStatus === 'ManualReview';
          const sagaLabel =
            saga.sagaCode ||
            `SAGA-${saga.compensationSagaId.replace(/-/g, '').slice(0, 6).toUpperCase()}`;

          return (
            <article
              key={saga.compensationSagaId}
              className="admin-surface-card flex flex-col justify-between gap-3.5 rounded-[16px] border border-line-subtle bg-surface p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  dir="ltr"
                  className="font-mono text-[13px] font-bold text-ink tabular-nums"
                >
                  {sagaLabel}
                </span>
                <StatusBadge
                  label={t(`ledgerSagas:sagaStatuses.${saga.sagaStatus}`)}
                  tone={resolveSagaTone(saga.sagaStatus)}
                  showDot={isManual}
                />
              </div>

              <div className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-muted">
                    {t('ledgerSagas:drawer.linkedEscrow')}
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono font-bold text-ink tabular-nums"
                  >
                    {typeof saga.escrowAmount === 'number' && saga.currencyCode
                      ? formatMoney(
                          saga.escrowAmount,
                          decimalsMap,
                          saga.currencyCode,
                        )
                      : saga.loadCode || '—'}
                  </span>
                </div>

                {saga.beneficiaryName && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-muted">
                      {t('ledgerSagas:drawer.beneficiaryLabel')}
                    </span>
                    <span className="truncate font-bold text-ink">
                      {saga.beneficiaryName}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink-muted">
                    {t('ledgerSagas:columns.attempts')}
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono font-bold text-ink tabular-nums"
                  >
                    {saga.attemptCount} / {saga.maxAttempts}
                  </span>
                </div>

                {saga.escalationReasonCode && (
                  <p className="border-t border-line-subtle pt-2 text-[12px] font-semibold text-warning-strong">
                    {formatEscalationReasonLabel(saga.escalationReasonCode, t)}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => onInspectSaga(saga)}
                className={`admin-btn-press inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[11px] px-4 text-[13px] font-bold ${
                  isManual
                    ? 'bg-primary text-on-accent hover:bg-primary-hover'
                    : 'border border-line bg-surface text-ink-body hover:bg-surface-subtle'
                }`}
              >
                <AppIcon name="eye" size="xs" />
                <span>{t('ledgerSagas:actions.inspect')}</span>
              </button>
            </article>
          );
        })}
      </div>
    );
  }

  // Tab 4: Outbox Notifications
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {outboxMessages.map((msg) => {
        const isDead = msg.messageStatus === 'DeadLetter';
        const opCode = formatFriendlyOperationCode(
          msg.sourceOperationCode,
          msg.sourceOperationType,
          msg.sourceOperationId,
        );

        return (
          <article
            key={msg.outboxMessageId}
            className="admin-surface-card flex flex-col justify-between gap-3.5 rounded-[16px] border border-line-subtle bg-surface p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-[14px] font-bold text-ink">
                  {formatOutboxEventLabel(msg.eventType, t)}
                </h3>
                <p className="mt-0.5 text-[12px] text-ink-muted">
                  {formatOutboxDestinationLabel(msg.destination, t)}
                </p>
              </div>
              <StatusBadge
                label={t(`ledgerSagas:outboxStatuses.${msg.messageStatus}`)}
                tone={resolveOutboxTone(msg.messageStatus)}
                showDot={isDead}
              />
            </div>

            <div className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">
                  {formatSourceOperationLabel(msg.sourceOperationType, t)}
                </span>
                <span
                  dir="ltr"
                  className="rounded-[6px] border border-line-subtle bg-surface px-2 py-0.5 font-mono text-[11.5px] font-bold text-ink-secondary tabular-nums"
                >
                  {opCode}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted">
                  {t('ledgerSagas:columns.attempts')}
                </span>
                <span
                  dir="ltr"
                  className="font-mono font-bold text-ink tabular-nums"
                >
                  {msg.attemptCount} / {msg.maxAttempts}
                </span>
              </div>

              {(msg.lastErrorMessage || msg.lastErrorCode) && (
                <p className="truncate border-t border-line-subtle pt-2 text-[12px] font-semibold text-danger-strong">
                  {msg.lastErrorMessage || msg.lastErrorCode}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onInspectOutbox(msg)}
              className={`admin-btn-press inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[11px] px-4 text-[13px] font-bold ${
                isDead
                  ? 'bg-primary text-on-accent hover:bg-primary-hover'
                  : 'border border-line bg-surface text-ink-body hover:bg-surface-subtle'
              }`}
            >
              <AppIcon name="eye" size="xs" />
              <span>{t('ledgerSagas:actions.inspectOutbox')}</span>
            </button>
          </article>
        );
      })}
    </div>
  );
}
