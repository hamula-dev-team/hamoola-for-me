import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { validateRetryOrRequeueForm } from '../schemas/ledgerSagasValidation.ts';
import {
  formatMoney,
  type CompensationSagaDto,
  type LedgerSagasFieldError,
} from '../types/ledgerSagas.types.ts';

export interface SagaInspectDrawerProps {
  saga: CompensationSagaDto | null;
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onRetrySaga: (
    saga: CompensationSagaDto,
    payload: { additionalAttempts: number; notes: string },
  ) => void;
  onClose: () => void;
}

export function SagaInspectDrawer({
  saga,
  decimalsMap,
  busy,
  serverError,
  onRetrySaga,
  onClose,
}: SagaInspectDrawerProps) {
  const { t } = useTranslation(['ledgerSagas', 'common']);

  const [additionalAttempts, setAdditionalAttempts] = useState('3');
  const [notes, setNotes] = useState('');
  const [fieldError, setFieldError] = useState<LedgerSagasFieldError | null>(
    null,
  );

  const isManualReview = saga?.sagaStatus === 'ManualReview';
  const codeLabel = saga
    ? saga.sagaCode ||
      `#SG-${saga.compensationSagaId.slice(0, 6).toUpperCase()}`
    : '';

  const handleSubmitRetry = () => {
    if (!saga) return;
    const err = validateRetryOrRequeueForm({
      additionalAttempts,
      reason: notes,
    });
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    onRetrySaga(saga, {
      additionalAttempts: Number(additionalAttempts),
      notes,
    });
  };

  return (
    <SlideOverDrawer
      open={Boolean(saga)}
      title={t('ledgerSagas:drawer.sagaTitle', { code: codeLabel })}
      subtitle={
        saga ? t(`ledgerSagas:sagaStatuses.${saga.sagaStatus}`) : undefined
      }
      closeAriaLabel={t('ledgerSagas:drawer.closeAria')}
      onClose={onClose}
      footer={
        isManualReview ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleSubmitRetry}
            className="admin-btn-press flex h-10 w-full cursor-pointer items-center justify-center rounded-[10px] bg-primary px-4 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
          >
            {busy
              ? t('ledgerSagas:actions.submitting')
              : t('ledgerSagas:actions.retrySaga')}
          </button>
        ) : undefined
      }
    >
      {saga && (
        <div className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
            >
              {serverError}
            </div>
          )}

          {/* Linked Escrow Summary */}
          <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5 text-[13px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-ink-muted">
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
                  : '—'}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-ink-muted">
              {saga.loadCode ||
                (saga.escrowOperationId
                  ? `#ES-${saga.escrowOperationId.slice(0, 8)}`
                  : '—')}
              {saga.beneficiaryName ? ` • ${saga.beneficiaryName}` : ''}
            </p>
          </div>

          {/* Append-Only Attempt History */}
          <div>
            <p className="mb-2 text-[13px] font-bold text-ink">
              {t('ledgerSagas:drawer.attemptsTimeline')}
            </p>
            {(saga.attempts ?? []).length === 0 ? (
              <p className="rounded-[12px] border border-dashed border-line-subtle px-3 py-4 text-center text-[12.5px] text-ink-muted">
                {t('ledgerSagas:drawer.noAttempts')}
              </p>
            ) : (
              <div className="space-y-2">
                {(saga.attempts ?? []).map((att) => (
                  <div
                    key={att.attemptId}
                    className="rounded-[12px] border border-line-subtle bg-surface p-3 text-[12.5px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-ink">
                        #{att.attemptNumber} •{' '}
                        {t(`ledgerSagas:attemptTriggers.${att.attemptTrigger}`)}
                      </span>
                      <StatusBadge
                        label={t(
                          `ledgerSagas:attemptOutcomes.${att.attemptOutcome}`,
                        )}
                        tone={
                          att.attemptOutcome === 'Succeeded'
                            ? 'success'
                            : 'danger'
                        }
                      />
                    </div>
                    {att.failureMessage && (
                      <p className="mt-1.5 text-[12px] text-danger-strong">
                        {att.failureMessage}
                      </p>
                    )}
                    <p
                      dir="ltr"
                      className="mt-1 text-[11px] text-ink-faint tabular-nums"
                    >
                      {new Date(att.finishedAtUtc).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {isManualReview && (
            <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
              <p className="text-[13px] font-bold text-ink">
                {t('ledgerSagas:drawer.retrySectionTitle')}
              </p>

              <div>
                <label
                  htmlFor="saga-add-attempts"
                  className="mb-1 block text-[12.5px] font-semibold text-ink"
                >
                  {t('ledgerSagas:drawer.additionalAttemptsLabel')}
                </label>
                <input
                  id="saga-add-attempts"
                  name="additionalAttempts"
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
                  htmlFor="saga-resolution-notes"
                  className="mb-1 block text-[12.5px] font-semibold text-ink"
                >
                  {t('ledgerSagas:drawer.resolutionNotesLabel')}
                </label>
                <textarea
                  id="saga-resolution-notes"
                  name="resolutionNotes"
                  rows={3}
                  value={notes}
                  onChange={(e) => {
                    setFieldError(null);
                    setNotes(e.target.value);
                  }}
                  placeholder={t('ledgerSagas:drawer.resolutionNotesPlaceholder')}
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
