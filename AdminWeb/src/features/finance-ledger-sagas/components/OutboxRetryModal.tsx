import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { validateRetryOrRequeueForm } from '../schemas/ledgerSagasValidation.ts';
import {
  formatFriendlyOperationCode,
  formatOutboxDestinationLabel,
  formatOutboxEventLabel,
  formatSourceOperationLabel,
  type LedgerSagasFieldError,
  type OutboxMessageDto,
} from '../types/ledgerSagas.types.ts';

export interface OutboxRetryModalProps {
  message: OutboxMessageDto | null;
  busy: boolean;
  serverError: string | null;
  onRequeue: (
    message: OutboxMessageDto,
    payload: { additionalAttempts: number; reason: string },
  ) => void;
  onClose: () => void;
}

/** Wide 2-column zero-scroll CenteredModal for Financial Notification (Outbox) inspection & requeue. */
export function OutboxRetryModal({
  message,
  busy,
  serverError,
  onRequeue,
  onClose,
}: OutboxRetryModalProps) {
  const { t } = useTranslation(['ledgerSagas']);

  const [additionalAttempts, setAdditionalAttempts] = useState('3');
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState<LedgerSagasFieldError | null>(
    null,
  );

  const isDead = message?.messageStatus === 'DeadLetter';

  const handleSubmit = () => {
    if (!message) return;
    const err = validateRetryOrRequeueForm({ additionalAttempts, reason });
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    onRequeue(message, {
      additionalAttempts: Number(additionalAttempts),
      reason,
    });
  };

  return (
    <CenteredModal
      open={Boolean(message)}
      size="lg"
      title={t('ledgerSagas:drawer.outboxTitle')}
      subtitle={
        message
          ? t(`ledgerSagas:outboxStatuses.${message.messageStatus}`)
          : undefined
      }
      closeAriaLabel={t('ledgerSagas:drawer.closeAria')}
      onClose={onClose}
      footer={
        message ? (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {isDead && (
              <button
                type="button"
                disabled={busy}
                onClick={handleSubmit}
                className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[11px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
              >
                <AppIcon name="refresh" size="xs" />
                <span>
                  {busy
                    ? t('ledgerSagas:actions.submitting')
                    : t('ledgerSagas:actions.requeueOutbox')}
                </span>
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[11px] border border-line bg-surface px-5 text-[13px] font-semibold text-ink-body hover:bg-surface-subtle"
            >
              {t('ledgerSagas:actions.closeModal')}
            </button>
          </div>
        ) : undefined
      }
    >
      {message && (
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
            {/* Start Column: Notification Metadata & Last Error */}
            <section className="space-y-3 lg:col-span-6">
              <dl className="divide-y divide-line-subtle rounded-[14px] border border-line-subtle bg-surface-subtle px-4 text-[12.5px]">
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-ink-muted">
                    {t('ledgerSagas:drawer.outboxEvent')}
                  </dt>
                  <dd className="font-bold text-ink">
                    {formatOutboxEventLabel(message.eventType, t)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-ink-muted">
                    {t('ledgerSagas:drawer.outboxDestination')}
                  </dt>
                  <dd className="font-semibold text-ink">
                    {formatOutboxDestinationLabel(message.destination, t)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-ink-muted">
                    {formatSourceOperationLabel(message.sourceOperationType, t)}
                  </dt>
                  <dd
                    dir="ltr"
                    className="rounded-[6px] border border-line-subtle bg-surface px-2 py-0.5 font-mono text-[11.5px] font-bold text-ink-secondary tabular-nums"
                  >
                    {formatFriendlyOperationCode(
                      message.sourceOperationCode,
                      message.sourceOperationType,
                      message.sourceOperationId,
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-ink-muted">
                    {t('ledgerSagas:columns.attempts')}
                  </dt>
                  <dd
                    dir="ltr"
                    className="font-mono font-bold text-ink tabular-nums"
                  >
                    {message.attemptCount} / {message.maxAttempts}
                  </dd>
                </div>
              </dl>

              {(message.lastErrorMessage || message.lastErrorCode) && (
                <div className="rounded-[12px] border border-danger-border bg-danger-subtle p-3 text-[12px]">
                  <p className="font-bold text-danger-strong">
                    {t('ledgerSagas:drawer.outboxError')}
                  </p>
                  <p className="mt-1 line-clamp-3 text-danger-strong">
                    {message.lastErrorMessage || message.lastErrorCode}
                  </p>
                </div>
              )}
            </section>

            {/* End Column: Requeue Form or Delivered Summary */}
            <section className="lg:col-span-6">
              {isDead ? (
                <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
                  <p className="text-[13px] font-bold text-ink">
                    {t('ledgerSagas:drawer.outboxRequeueTitle')}
                  </p>

                  <div>
                    <label
                      htmlFor="ob-attempts"
                      className="mb-1 block text-[12px] font-semibold text-ink"
                    >
                      {t('ledgerSagas:drawer.additionalAttemptsLabel')}
                    </label>
                    <input
                      id="ob-attempts"
                      name="outboxAttempts"
                      type="number"
                      min={1}
                      max={10}
                      dir="ltr"
                      value={additionalAttempts}
                      onChange={(e) => {
                        setFieldError(null);
                        setAdditionalAttempts(e.target.value);
                      }}
                      className={`admin-input h-10 min-h-[40px] px-3 font-mono text-[13px] ${
                        fieldError?.field === 'additionalAttempts'
                          ? 'admin-input--error'
                          : ''
                      }`}
                    />
                    {fieldError?.field === 'additionalAttempts' && (
                      <p
                        role="alert"
                        className="mt-1 text-[11.5px] font-semibold text-danger"
                      >
                        {t(`ledgerSagas:${fieldError.messageKey}`)}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="ob-reason"
                      className="mb-1 block text-[12px] font-semibold text-ink"
                    >
                      {t('ledgerSagas:drawer.resolutionNotesLabel')}
                    </label>
                    <textarea
                      id="ob-reason"
                      name="outboxReason"
                      rows={3}
                      value={reason}
                      onChange={(e) => {
                        setFieldError(null);
                        setReason(e.target.value);
                      }}
                      className={`admin-input min-h-[72px] resize-none px-3 py-2 text-[12.5px] ${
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
                </div>
              ) : (
                <div className="flex h-full flex-col justify-center gap-2 rounded-[14px] border border-success-border bg-success-soft p-4 text-[12.5px] font-semibold text-success-strong">
                  <AppIcon name="checkCircle" size="sm" />
                  <p>{t('ledgerSagas:drawer.outboxDeliveredNote')}</p>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </CenteredModal>
  );
}
