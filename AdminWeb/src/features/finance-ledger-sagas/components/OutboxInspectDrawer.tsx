import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import { validateRetryOrRequeueForm } from '../schemas/ledgerSagasValidation.ts';
import type {
  LedgerSagasFieldError,
  OutboxMessageDto,
} from '../types/ledgerSagas.types.ts';

export interface OutboxInspectDrawerProps {
  message: OutboxMessageDto | null;
  busy: boolean;
  serverError: string | null;
  onRequeue: (
    message: OutboxMessageDto,
    payload: { additionalAttempts: number; reason: string },
  ) => void;
  onClose: () => void;
}

export function OutboxInspectDrawer({
  message,
  busy,
  serverError,
  onRequeue,
  onClose,
}: OutboxInspectDrawerProps) {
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
    <SlideOverDrawer
      open={Boolean(message)}
      title={t('ledgerSagas:drawer.outboxTitle')}
      subtitle={message?.eventType}
      closeAriaLabel={t('ledgerSagas:drawer.closeAria')}
      onClose={onClose}
      footer={
        isDead ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleSubmit}
            className="admin-btn-press flex h-10 w-full cursor-pointer items-center justify-center rounded-[10px] bg-primary px-4 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
          >
            {busy
              ? t('ledgerSagas:actions.submitting')
              : t('ledgerSagas:actions.requeueOutbox')}
          </button>
        ) : undefined
      }
    >
      {message && (
        <div className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
            >
              {serverError}
            </div>
          )}

          <dl className="divide-y divide-line-subtle rounded-[14px] border border-line-subtle bg-surface px-4 text-[13px]">
            <div className="flex items-center justify-between gap-2 py-2.5">
              <dt className="text-ink-muted">
                {t('ledgerSagas:drawer.outboxEvent')}
              </dt>
              <dd className="font-bold text-ink">{message.eventType}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <dt className="text-ink-muted">
                {t('ledgerSagas:drawer.outboxDestination')}
              </dt>
              <dd className="font-semibold text-ink">{message.destination}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <dt className="text-ink-muted">
                {t('ledgerSagas:columns.attempts')}
              </dt>
              <dd dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                {message.attemptCount} / {message.maxAttempts}
              </dd>
            </div>
          </dl>

          {(message.lastErrorMessage || message.lastErrorCode) && (
            <div className="rounded-[12px] border border-danger-border bg-danger-subtle p-3.5 text-[12.5px]">
              <p className="font-bold text-danger-strong">
                {t('ledgerSagas:drawer.outboxError')}
              </p>
              <p className="mt-1 text-danger-strong">
                {message.lastErrorMessage || message.lastErrorCode}
              </p>
            </div>
          )}

          {isDead && (
            <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
              <p className="text-[13px] font-bold text-ink">
                {t('ledgerSagas:drawer.outboxRequeueTitle')}
              </p>

              <div>
                <label
                  htmlFor="ob-attempts"
                  className="mb-1 block text-[12.5px] font-semibold text-ink"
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
                  className={`admin-input px-3 font-mono text-[13.5px] ${
                    fieldError?.field === 'additionalAttempts'
                      ? 'admin-input--error'
                      : ''
                  }`}
                />
                {fieldError?.field === 'additionalAttempts' && (
                  <p role="alert" className="mt-1 text-[12px] font-medium text-danger">
                    {t(`ledgerSagas:${fieldError.messageKey}`)}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="ob-reason"
                  className="mb-1 block text-[12.5px] font-semibold text-ink"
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
                  className={`admin-input resize-none px-3 py-2 text-[13px] ${
                    fieldError?.field === 'reason' ? 'admin-input--error' : ''
                  }`}
                />
                {fieldError?.field === 'reason' && (
                  <p role="alert" className="mt-1 text-[12px] font-medium text-danger">
                    {t(`ledgerSagas:${fieldError.messageKey}`)}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </SlideOverDrawer>
  );
}
