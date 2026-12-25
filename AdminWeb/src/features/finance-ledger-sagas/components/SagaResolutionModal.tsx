import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { validateRetryOrRequeueForm } from '../schemas/ledgerSagasValidation.ts';
import {
  formatEscalationReasonLabel,
  formatMoney,
  type CompensationSagaDto,
  type LedgerSagasFieldError,
} from '../types/ledgerSagas.types.ts';

export interface SagaResolutionModalProps {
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

/** Wide 2-column zero-scroll CenteredModal for Escrow Recovery (Saga) inspection & manual retry scheduling. */
export function SagaResolutionModal({
  saga,
  decimalsMap,
  busy,
  serverError,
  onRetrySaga,
  onClose,
}: SagaResolutionModalProps) {
  const { t } = useTranslation(['ledgerSagas', 'common']);

  const [additionalAttempts, setAdditionalAttempts] = useState('3');
  const [notes, setNotes] = useState('');
  const [fieldError, setFieldError] = useState<LedgerSagasFieldError | null>(
    null,
  );

  const isManualReview = saga?.sagaStatus === 'ManualReview';
  const codeLabel = saga
    ? saga.sagaCode ||
      `SAGA-${saga.compensationSagaId.replace(/-/g, '').slice(0, 6).toUpperCase()}`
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
    <CenteredModal
      open={Boolean(saga)}
      size="lg"
      title={t('ledgerSagas:drawer.sagaTitle', { code: codeLabel })}
      subtitle={
        saga ? t(`ledgerSagas:sagaStatuses.${saga.sagaStatus}`) : undefined
      }
      closeAriaLabel={t('ledgerSagas:drawer.closeAria')}
      onClose={onClose}
      footer={
        saga ? (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {isManualReview && (
              <button
                type="button"
                disabled={busy}
                onClick={handleSubmitRetry}
                className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[11px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
              >
                <AppIcon name="refresh" size="xs" />
                <span>
                  {busy
                    ? t('ledgerSagas:actions.submitting')
                    : t('ledgerSagas:actions.retrySaga')}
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
      {saga && (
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
            {/* Start Column: Escrow Context & Attempt History */}
            <section className="space-y-3 lg:col-span-7">
              <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5 text-[12.5px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink-muted">
                    {t('ledgerSagas:drawer.linkedEscrow')}
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono text-[14px] font-bold text-ink tabular-nums"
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
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-secondary">
                  <span>{saga.beneficiaryName || saga.loadCode || '—'}</span>
                  <span dir="ltr" className="font-mono font-bold tabular-nums">
                    {t('ledgerSagas:columns.attempts')}: {saga.attemptCount} /{' '}
                    {saga.maxAttempts}
                  </span>
                </div>
                {saga.escalationReasonCode && (
                  <p className="mt-2 border-t border-line-subtle pt-2 text-[12px] font-semibold text-warning-strong">
                    {formatEscalationReasonLabel(saga.escalationReasonCode, t)}
                  </p>
                )}
              </div>

              <div>
                <p className="mb-2 text-[13px] font-bold text-ink">
                  {t('ledgerSagas:drawer.attemptsTimeline')}
                </p>
                {(saga.attempts ?? []).length === 0 ? (
                  <p className="rounded-[12px] border border-dashed border-line-subtle px-3 py-3.5 text-center text-[12px] text-ink-muted">
                    {t('ledgerSagas:drawer.noAttempts')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {(saga.attempts ?? []).slice(0, 3).map((att) => (
                      <div
                        key={att.attemptId}
                        className="rounded-[12px] border border-line-subtle bg-surface p-2.5 text-[12px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-ink">
                            #{att.attemptNumber} •{' '}
                            {t(
                              `ledgerSagas:attemptTriggers.${att.attemptTrigger}`,
                            )}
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
                          <p className="mt-1 truncate text-[11.5px] text-danger-strong">
                            {att.failureMessage}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* End Column: Retry Resolution Form or Completion Info */}
            <section className="lg:col-span-5">
              {isManualReview ? (
                <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
                  <p className="text-[13px] font-bold text-ink">
                    {t('ledgerSagas:drawer.retrySectionTitle')}
                  </p>

                  <div>
                    <label
                      htmlFor="saga-add-attempts"
                      className="mb-1 block text-[12px] font-semibold text-ink"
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
                      htmlFor="saga-resolution-notes"
                      className="mb-1 block text-[12px] font-semibold text-ink"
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
                      placeholder={t(
                        'ledgerSagas:drawer.resolutionNotesPlaceholder',
                      )}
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
                  <p>{t('ledgerSagas:drawer.sagaCompletedNote')}</p>
                  {saga.adminResolutionNotes && (
                    <p className="mt-1 text-[12px] font-normal text-ink-secondary">
                      {saga.adminResolutionNotes}
                    </p>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </CenteredModal>
  );
}
