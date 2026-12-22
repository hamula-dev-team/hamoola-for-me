import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { validateReverseCommitForm } from '../schemas/ledgerSagasValidation.ts';
import {
  formatMoney,
  type LedgerCommitDto,
  type LedgerSagasFieldError,
} from '../types/ledgerSagas.types.ts';

export interface LedgerDetailDrawerProps {
  commit: LedgerCommitDto | null;
  isSuperAdmin: boolean;
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onReverseCommit: (commit: LedgerCommitDto, reason: string) => void;
  onClose: () => void;
}

export function LedgerDetailDrawer({
  commit,
  isSuperAdmin,
  decimalsMap,
  busy,
  serverError,
  onReverseCommit,
  onClose,
}: LedgerDetailDrawerProps) {
  const { t } = useTranslation(['ledgerSagas', 'common']);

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

  return (
    <>
      <SlideOverDrawer
        open={Boolean(commit)}
        title={t('ledgerSagas:drawer.ledgerTitle', {
          ref: commit?.commitReference ?? '',
        })}
        subtitle={t('ledgerSagas:badges.appendOnly')}
        closeAriaLabel={t('ledgerSagas:drawer.closeAria')}
        onClose={onClose}
        footer={
          commit && canReverse ? (
            reversing ? (
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setReversing(false);
                    setFieldError(null);
                  }}
                  className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary hover:text-ink disabled:opacity-60"
                >
                  {t('ledgerSagas:actions.cancel')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRequestReverseConfirm}
                  className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-danger px-4 text-[13px] font-bold text-on-accent hover:bg-danger-hover disabled:opacity-60"
                >
                  {t('ledgerSagas:actions.reverseCommit')}
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-bold text-copper-accent">
                  {t('ledgerSagas:badges.sovereignControl')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFieldError(null);
                    setReversing(true);
                  }}
                  className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border border-danger-border bg-surface px-4 text-[13px] font-bold text-danger-strong hover:bg-danger-subtle"
                >
                  <AppIcon name="refresh" size="xs" />
                  <span>{t('ledgerSagas:actions.reverseCommit')}</span>
                </button>
              </div>
            )
          ) : undefined
        }
      >
        {commit && (
          <div className="space-y-4">
            {serverError && (
              <div
                role="alert"
                className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
              >
                {serverError}
              </div>
            )}

            {commit.isSelfOwnedCommit && isSuperAdmin && (
              <div className="flex items-start gap-2 rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-warning-strong">
                <AppIcon name="shieldWarning" size="sm" />
                <span>{t('ledgerSagas:drawer.selfExecutionBlocked')}</span>
              </div>
            )}

            {commit.reversesCommitReference && (
              <div className="rounded-[12px] border border-info-border bg-info-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-info-strong">
                {t('ledgerSagas:drawer.reversesNotice', {
                  ref: commit.reversesCommitReference,
                })}
              </div>
            )}

            {commit.reversedByCommitReference && (
              <div className="rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-warning-strong">
                {t('ledgerSagas:drawer.reversedByNotice', {
                  ref: commit.reversedByCommitReference,
                })}
              </div>
            )}

            <dl className="divide-y divide-line-subtle rounded-[14px] border border-line-subtle bg-surface px-4 text-[13px]">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-ink-muted">
                  {t('ledgerSagas:columns.commitType')}
                </dt>
                <dd className="font-bold text-ink">
                  {t(`ledgerSagas:commitTypes.${commit.commitType}`, {
                    defaultValue: commit.commitType,
                  })}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-ink-muted">
                  {t('ledgerSagas:drawer.sourceOperation')}
                </dt>
                <dd className="font-semibold text-ink">
                  {commit.sourceOperationCode ||
                    `#${commit.sourceOperationId.slice(0, 8)}`}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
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
            </dl>

            {/* Double-Entry Lines */}
            <div>
              <p className="mb-2 text-[13px] font-bold text-ink">
                {t('ledgerSagas:drawer.ledgerEntriesTitle')}
              </p>
              <div className="space-y-2">
                {(commit.entries ?? []).map((entry) => (
                  <div
                    key={entry.ledgerEntryId}
                    className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3 text-[12.5px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-ink">
                        {entry.accountName}
                      </span>
                      <StatusBadge
                        label={
                          entry.entrySide === 'Credit'
                            ? t('ledgerSagas:badges.credit')
                            : t('ledgerSagas:badges.debit')
                        }
                        tone={entry.entrySide === 'Credit' ? 'success' : 'info'}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-ink-muted">
                      <span className="font-mono text-[11.5px]">
                        {entry.accountCode} •{' '}
                        {entry.balanceBucket === 'Available'
                          ? t('ledgerSagas:badges.availableBucket')
                          : entry.balanceBucket === 'Held'
                            ? t('ledgerSagas:badges.heldBucket')
                            : t('ledgerSagas:badges.systemBucket')}
                      </span>
                      <span
                        dir="ltr"
                        className="font-mono font-bold text-ink tabular-nums"
                      >
                        {formatMoney(
                          entry.amount,
                          decimalsMap,
                          entry.currencyCode,
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {reversing && canReverse && (
              <div className="rounded-[14px] border border-danger-border bg-danger-subtle p-3.5">
                <label
                  htmlFor="lc-reverse-reason"
                  className="mb-1.5 block text-[13px] font-bold text-ink"
                >
                  {t('ledgerSagas:drawer.reverseReasonLabel')}
                </label>
                <textarea
                  id="lc-reverse-reason"
                  name="reverseReason"
                  rows={3}
                  value={reverseReason}
                  onChange={(e) => {
                    setFieldError(null);
                    setReverseReason(e.target.value);
                  }}
                  placeholder={t('ledgerSagas:drawer.reverseReasonPlaceholder')}
                  className={`admin-input resize-none px-3 py-2 text-[13px] ${
                    fieldError?.field === 'reason' ? 'admin-input--error' : ''
                  }`}
                />
                {fieldError?.field === 'reason' && (
                  <p role="alert" className="mt-1.5 text-[12px] font-medium text-danger">
                    {t(`ledgerSagas:${fieldError.messageKey}`)}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>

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
