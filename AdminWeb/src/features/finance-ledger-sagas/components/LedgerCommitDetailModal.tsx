import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  ProviderBrandBadge,
  type ProviderCategory,
} from '../../finance-providers/index.ts';
import {
  extractNameInitials,
  formatOwnerRoleLabel,
} from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import { validateReverseCommitForm } from '../schemas/ledgerSagasValidation.ts';
import {
  formatCommitActorLabel,
  formatCommitMemo,
  formatCommitMovementLabel,
  formatFriendlyOperationCode,
  formatLedgerEntryTitle,
  formatMoney,
  formatSourceOperationLabel,
  resolveCommitTone,
  type LedgerCommitDto,
  type LedgerEntryDto,
  type LedgerSagasFieldError,
} from '../types/ledgerSagas.types.ts';

export interface LedgerCommitDetailModalProps {
  commit: LedgerCommitDto | null;
  isSuperAdmin: boolean;
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onReverseCommit: (commit: LedgerCommitDto, reason: string) => void;
  onClose: () => void;
}

function resolveBucketBadgeLabel(
  entry: LedgerEntryDto,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  if (entry.balanceBucket === 'Available') {
    return t('ledgerSagas:badges.availableBucket');
  }
  if (entry.balanceBucket === 'Held') {
    return t('ledgerSagas:badges.heldBucket');
  }
  if (
    entry.accountDisplayKey === 'PlatformTreasury' ||
    entry.providerCode ||
    entry.accountCode.toUpperCase().startsWith('SYS:PLAT:')
  ) {
    return t('ledgerSagas:badges.treasuryBucket');
  }
  return t('ledgerSagas:badges.systemBucket');
}

/** Wide 2-column zero-scroll CenteredModal for Double-Entry Ledger Commit inspection & SuperAdmin counter-entry reversal. */
export function LedgerCommitDetailModal({
  commit,
  isSuperAdmin,
  decimalsMap,
  busy,
  serverError,
  onReverseCommit,
  onClose,
}: LedgerCommitDetailModalProps) {
  const { t, i18n } = useTranslation([
    'ledgerSagas',
    'userAccounts',
    'common',
  ]);
  const isArabic = i18n.language === 'ar';

  const [reversing, setReversing] = useState(false);
  const [reverseReason, setReverseReason] = useState('');
  const [fieldError, setFieldError] = useState<LedgerSagasFieldError | null>(
    null,
  );
  const [confirmOpen, setConfirmOpen] = useState(false);

  const canReverse = Boolean(
    isSuperAdmin &&
      commit &&
      !commit.reversesLedgerCommitId &&
      !commit.reversedByLedgerCommitId &&
      !commit.isReversalDisabled &&
      !commit.isSelfOwnedCommit,
  );

  const handleRequestReverseConfirm = () => {
    const err = validateReverseCommitForm(reverseReason);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    setConfirmOpen(true);
  };

  const ownerName = commit?.affectedOwnerDisplayName?.trim();
  const ownerRole = commit?.affectedOwnerRoleLabel
    ? formatOwnerRoleLabel(commit.affectedOwnerRoleLabel, t)
    : null;
  const providerTitle = commit
    ? (isArabic
        ? commit.treasuryAccountDisplayAr || commit.providerNameAr
        : commit.treasuryAccountDisplayEn || commit.providerNameEn) ?? null
    : null;

  return (
    <>
      <CenteredModal
        open={Boolean(commit)}
        size="2xl"
        title={t('ledgerSagas:drawer.ledgerTitle')}
        subtitle={
          commit
            ? `${commit.commitReference} • ${t('ledgerSagas:badges.appendOnly')}`
            : undefined
        }
        closeAriaLabel={t('ledgerSagas:drawer.closeAria')}
        onClose={onClose}
        footer={
          commit ? (
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-between">
              <div>
                {isSuperAdmin && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-copper-soft px-3 py-1 text-[11.5px] font-bold text-copper">
                    <AppIcon name="shieldCheck" size="xs" />
                    <span>{t('ledgerSagas:badges.sovereignControl')}</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {canReverse && !reversing && (
                  <button
                    type="button"
                    onClick={() => {
                      setFieldError(null);
                      setReversing(true);
                    }}
                    className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[11px] border border-danger-border bg-surface px-4 text-[13px] font-bold text-danger-strong hover:bg-danger-subtle"
                  >
                    <AppIcon name="rotateCcw" size="xs" />
                    <span>{t('ledgerSagas:actions.reverseCommit')}</span>
                  </button>
                )}

                {canReverse && reversing && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRequestReverseConfirm}
                      className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[11px] bg-danger px-4 text-[13px] font-bold text-on-accent hover:bg-danger-hover disabled:opacity-60"
                    >
                      <AppIcon name="rotateCcw" size="xs" />
                      <span>
                        {busy
                          ? t('ledgerSagas:actions.submitting')
                          : t('ledgerSagas:actions.confirmExecute')}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setReversing(false);
                        setFieldError(null);
                      }}
                      className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[11px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary hover:text-ink disabled:opacity-60"
                    >
                      {t('ledgerSagas:actions.cancel')}
                    </button>
                  </>
                )}

                {!reversing && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[11px] border border-line bg-surface px-5 text-[13px] font-semibold text-ink-body hover:bg-surface-subtle"
                  >
                    {t('ledgerSagas:actions.closeModal')}
                  </button>
                )}
              </div>
            </div>
          ) : undefined
        }
      >
        {commit && (
          <div className="space-y-3">
            {serverError && (
              <div
                role="alert"
                className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2 text-[12.5px] font-semibold text-danger-strong"
              >
                {serverError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Start Column: Operation & Wallet Owner Summary */}
              <section className="space-y-3 lg:col-span-5">
                <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
                  <div className="flex items-center justify-between gap-2 border-b border-line-subtle pb-3">
                    {ownerName ? (
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] border border-primary-border bg-primary-soft text-[12.5px] font-bold text-primary-text">
                          {extractNameInitials(ownerName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-bold text-ink">
                            {ownerName}
                          </p>
                          {ownerRole && (
                            <p className="text-[11.5px] font-semibold text-ink-muted">
                              {ownerRole}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span className="text-[13.5px] font-bold text-ink">
                        {t('ledgerSagas:badges.platformLedger')}
                      </span>
                    )}

                    <StatusBadge
                      label={formatCommitMovementLabel(commit, t)}
                      tone={resolveCommitTone(
                        commit.commitType,
                        commit.sourceOperationType,
                      )}
                    />
                  </div>

                  <dl className="divide-y divide-line-subtle text-[12.5px]">
                    <div className="flex items-center justify-between gap-2 py-2">
                      <dt className="text-ink-muted">
                        {t('ledgerSagas:drawer.sourceOperation')}
                      </dt>
                      <dd className="flex items-center gap-1.5 font-semibold text-ink">
                        <span>
                          {formatSourceOperationLabel(
                            commit.sourceOperationType,
                            t,
                          )}
                        </span>
                        <span
                          dir="ltr"
                          className="rounded-[6px] border border-line-subtle bg-surface px-1.5 py-0.5 font-mono text-[11px] font-bold text-ink-secondary tabular-nums"
                        >
                          {formatFriendlyOperationCode(
                            commit.sourceOperationCode,
                            commit.sourceOperationType,
                            commit.sourceOperationId,
                          )}
                        </span>
                      </dd>
                    </div>

                    {commit.providerCode && (
                      <div className="flex items-center justify-between gap-2 py-2">
                        <dt className="shrink-0 text-ink-muted">
                          {t('ledgerSagas:drawer.treasuryChannel')}
                        </dt>
                        <dd className="flex min-w-0 items-center gap-2">
                          <ProviderBrandBadge
                            providerCode={commit.providerCode}
                            category={
                              (commit.providerCategory as ProviderCategory) ??
                              'Bank'
                            }
                            logoUrl={commit.providerLogoUrl}
                            alt={providerTitle || commit.providerCode}
                            size="md"
                          />
                          <span className="truncate font-semibold text-ink">
                            {providerTitle || commit.providerCode}
                          </span>
                        </dd>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 py-2">
                      <dt className="text-ink-muted">
                        {t('ledgerSagas:drawer.totalBalanced')}
                      </dt>
                      <dd
                        dir="ltr"
                        className="font-mono text-[14.5px] font-bold text-primary-text tabular-nums"
                      >
                        {formatMoney(
                          commit.totalDebitAmount,
                          decimalsMap,
                          commit.currencyCode,
                        )}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2 py-2">
                      <dt className="text-ink-muted">
                        {t('ledgerSagas:columns.postedAt')}
                      </dt>
                      <dd
                        dir="ltr"
                        className="text-[12px] font-semibold text-ink tabular-nums"
                      >
                        {new Date(commit.postedAtUtc).toLocaleString()}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2 py-2">
                      <dt className="text-ink-muted">
                        {t('ledgerSagas:drawer.postedBy')}
                      </dt>
                      <dd className="truncate font-semibold text-ink">
                        {formatCommitActorLabel(commit, t)}
                      </dd>
                    </div>

                    <div className="py-2">
                      <dt className="text-ink-muted">
                        {t('ledgerSagas:drawer.accountingMemo')}
                      </dt>
                      <dd className="mt-1 line-clamp-2 text-[12px] font-medium text-ink-body">
                        {formatCommitMemo(commit.notes, t)}
                      </dd>
                    </div>
                  </dl>
                </div>

                {commit.isSelfOwnedCommit && isSuperAdmin && (
                  <div className="flex items-center gap-2 rounded-[11px] border border-warning-border bg-warning-soft px-3 py-2 text-[12px] font-semibold text-warning-strong">
                    <AppIcon name="shieldWarning" size="xs" />
                    <span>{t('ledgerSagas:drawer.selfExecutionBlocked')}</span>
                  </div>
                )}

                {commit.reversesCommitReference && (
                  <div className="rounded-[11px] border border-info-border bg-info-soft px-3 py-2 text-[12px] font-semibold text-info-strong">
                    {t('ledgerSagas:drawer.reversesNotice', {
                      ref: commit.reversesCommitReference,
                    })}
                  </div>
                )}

                {commit.reversedByCommitReference && (
                  <div className="rounded-[11px] border border-warning-border bg-warning-soft px-3 py-2 text-[12px] font-semibold text-warning-strong">
                    {t('ledgerSagas:drawer.reversedByNotice', {
                      ref: commit.reversedByCommitReference,
                    })}
                  </div>
                )}
              </section>

              {/* End Column: Balanced Double-Entry Lines + Inline Reversal Input */}
              <section className="flex flex-col justify-between gap-3 lg:col-span-7">
                <div>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[13.5px] font-bold text-ink">
                      {t('ledgerSagas:drawer.ledgerEntriesTitle')}
                    </h3>
                    <StatusBadge
                      label={`${t('ledgerSagas:badges.balanced100')} • ${formatMoney(
                        commit.totalDebitAmount,
                        decimalsMap,
                        commit.currencyCode,
                      )}`}
                      tone="success"
                    />
                  </div>

                  <div className="space-y-2">
                    {(commit.entries ?? []).map((entry) => {
                      const isCredit = entry.entrySide === 'Credit';
                      const entryTitle = formatLedgerEntryTitle(
                        entry,
                        ownerName,
                        isArabic,
                        t,
                      );
                      const entryProvTitle = isArabic
                        ? entry.providerNameAr
                        : entry.providerNameEn;

                      return (
                        <div
                          key={entry.ledgerEntryId}
                          className={`rounded-[13px] border bg-surface p-3 ${
                            isCredit
                              ? 'border-success-border'
                              : 'border-primary-border'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2.5">
                            <div className="flex min-w-0 items-center gap-2.5">
                              {entry.providerCode ? (
                                <ProviderBrandBadge
                                  providerCode={entry.providerCode}
                                  category={
                                    (entry.providerCategory as ProviderCategory) ??
                                    'Bank'
                                  }
                                  logoUrl={entry.providerLogoUrl}
                                  alt={entryProvTitle || entry.providerCode}
                                  size="md"
                                />
                              ) : (
                                <span
                                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${
                                    isCredit
                                      ? 'bg-success-soft text-success-strong'
                                      : 'bg-primary-soft text-primary-text'
                                  }`}
                                >
                                  <AppIcon
                                    name={
                                      entry.accountType === 'Wallet'
                                        ? 'wallet'
                                        : 'building'
                                    }
                                    size="xs"
                                  />
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-[13.5px] font-bold text-ink">
                                  {entryTitle}
                                </p>
                                <span className="text-[11.5px] font-semibold text-ink-muted">
                                  {resolveBucketBadgeLabel(entry, t)}
                                </span>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-2.5">
                              <StatusBadge
                                label={
                                  isCredit
                                    ? t('ledgerSagas:badges.credit')
                                    : t('ledgerSagas:badges.debit')
                                }
                                tone={isCredit ? 'success' : 'info'}
                              />
                              <span
                                dir="ltr"
                                className={`font-mono text-[14px] font-bold tabular-nums ${
                                  isCredit ? 'text-success-strong' : 'text-ink'
                                }`}
                              >
                                {isCredit ? '+ ' : ''}
                                {formatMoney(
                                  entry.amount,
                                  decimalsMap,
                                  entry.currencyCode,
                                )}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {reversing && canReverse ? (
                  <div className="rounded-[13px] border border-danger-border bg-danger-subtle p-3">
                    <label
                      htmlFor="lc-reverse-reason"
                      className="mb-1 block text-[12.5px] font-bold text-ink"
                    >
                      {t('ledgerSagas:drawer.reverseReasonLabel')}
                    </label>
                    <textarea
                      id="lc-reverse-reason"
                      name="reverseReason"
                      rows={2}
                      value={reverseReason}
                      onChange={(e) => {
                        setFieldError(null);
                        setReverseReason(e.target.value);
                      }}
                      placeholder={t(
                        'ledgerSagas:drawer.reverseReasonPlaceholder',
                      )}
                      className={`admin-input min-h-[58px] resize-none px-3 py-1.5 text-[12.5px] ${
                        fieldError?.field === 'reason'
                          ? 'admin-input--error'
                          : ''
                      }`}
                    />
                    {fieldError?.field === 'reason' && (
                      <p
                        role="alert"
                        className="mt-1 text-[11.5px] font-semibold text-danger"
                      >
                        {t(`ledgerSagas:${fieldError.messageKey}`)}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-[11px] border border-primary-border bg-primary-soft px-3 py-2 text-[12px] font-medium text-primary-text">
                    <AppIcon name="info" size="xs" />
                    <span>{t('ledgerSagas:drawer.appendOnlyNote')}</span>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </CenteredModal>

      <ConfirmDialog
        open={confirmOpen}
        tone="danger"
        title={t('ledgerSagas:actions.confirmReverseTitle')}
        description={t('ledgerSagas:actions.confirmReverseDesc')}
        confirmLabel={t('ledgerSagas:actions.confirmExecute')}
        cancelLabel={t('ledgerSagas:actions.cancel')}
        busy={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          if (commit) onReverseCommit(commit, reverseReason);
        }}
      />
    </>
  );
}
