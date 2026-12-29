import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import type {
  SecurityDepositCaseDto,
  UncoveredClaimReviewResolution,
} from '../types/securityDeposit.types.ts';
import {
  fmtReviewDate,
  fmtSecurityMoney,
} from '../utils/securityDepositFormat.ts';

export interface ResolveUncoveredReviewModalProps {
  activeCase: SecurityDepositCaseDto | null;
  busy: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    caseId: string;
    concurrencyVersion: number;
    resolutionStatus: UncoveredClaimReviewResolution;
    notes: string;
  }) => Promise<void>;
}

const RESOLUTIONS: readonly UncoveredClaimReviewResolution[] = [
  'AcknowledgedExternal',
  'Waived',
  'Closed',
] as const;

/** SuperAdmin-only administrative resolution dialog for pending uncovered claims (zero ledger mutation). */
export function ResolveUncoveredReviewModal({
  activeCase,
  busy,
  serverError,
  onClose,
  onSubmit,
}: ResolveUncoveredReviewModalProps) {
  const { t, i18n } = useTranslation(['securityDeposits', 'common']);
  const [resolutionStatus, setResolutionStatus] =
    useState<UncoveredClaimReviewResolution>('AcknowledgedExternal');
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);

  const triggerShake = () => {
    setShake(false);
    queueMicrotask(() => setShake(true));
  };

  const handleConfirm = async () => {
    if (!activeCase) return;
    if (notes.trim().length < 5) {
      setValidationError(t('securityDeposits:review.notesMin5'));
      triggerShake();
      return;
    }
    setValidationError(null);
    await onSubmit({
      caseId: activeCase.caseId,
      concurrencyVersion: activeCase.concurrencyVersion,
      resolutionStatus,
      notes: notes.trim(),
    });
  };

  return (
    <CenteredModal
      open={Boolean(activeCase)}
      size="lg"
      title={
        activeCase
          ? t('securityDeposits:review.modalTitle', {
              ref: activeCase.caseReference,
            })
          : ''
      }
      subtitle={
        activeCase
          ? `${activeCase.violatorDisplayName} • ${fmtSecurityMoney(
              activeCase.shortfallAmount,
              activeCase.currencyCode,
            )}`
          : undefined
      }
      closeAriaLabel={t('common:actions.close')}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleConfirm()}
            className="btn-gold min-h-10 px-5 text-[13px]"
          >
            <AppIcon name="shieldCheck" size="xs" />
            <span>
              {busy
                ? t('securityDeposits:actions.saving')
                : t('securityDeposits:review.submitBtn')}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary min-h-10 px-4 text-[13px]"
          >
            {t('securityDeposits:actions.cancel')}
          </button>
        </div>
      }
    >
      {activeCase && (
        <div className="space-y-4">
          <div className="card-stripe-info flex items-start gap-2.5 rounded-[12px] border border-info-border bg-info-soft px-3.5 py-2.5 text-[12.5px] font-medium text-info-strong">
            <AppIcon name="info" size="xs" className="mt-0.5 shrink-0" />
            <p>{t('securityDeposits:review.nonFinancialNotice')}</p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-[12px] border border-success-border bg-success-soft p-3">
              <p className="text-[11.5px] font-semibold text-success-strong">
                {t('securityDeposits:review.paidCompensation')}
              </p>
              <p
                dir="ltr"
                className="mt-1 font-mono text-[14px] font-bold text-ink tabular-nums"
              >
                {fmtSecurityMoney(
                  activeCase.paidCompensationAmount ?? 0,
                  activeCase.currencyCode,
                )}
              </p>
            </div>
            <div className="rounded-[12px] border border-danger-border bg-danger-subtle p-3">
              <p className="text-[11.5px] font-semibold text-danger-strong">
                {t('securityDeposits:review.uncoveredCompensation')}
              </p>
              <p
                dir="ltr"
                className="mt-1 font-mono text-[14px] font-bold text-danger-strong tabular-nums"
              >
                {fmtSecurityMoney(
                  activeCase.uncoveredCompensationAmount ?? 0,
                  activeCase.currencyCode,
                )}
              </p>
            </div>
            <div className="rounded-[12px] border border-line-card bg-surface-subtle p-3">
              <p className="text-[11.5px] font-semibold text-ink-secondary">
                {t('securityDeposits:review.paidPenalty')}
              </p>
              <p
                dir="ltr"
                className="mt-1 font-mono text-[14px] font-bold text-ink tabular-nums"
              >
                {fmtSecurityMoney(
                  activeCase.paidPenaltyAmount ?? 0,
                  activeCase.currencyCode,
                )}
              </p>
            </div>
            <div className="rounded-[12px] border border-warning-border bg-warning-soft p-3">
              <p className="text-[11.5px] font-semibold text-warning-strong">
                {t('securityDeposits:review.uncoveredPenalty')}
              </p>
              <p
                dir="ltr"
                className="mt-1 font-mono text-[14px] font-bold text-warning-strong tabular-nums"
              >
                {fmtSecurityMoney(
                  activeCase.uncoveredPenaltyAmount ?? 0,
                  activeCase.currencyCode,
                )}
              </p>
            </div>
          </div>

          <p className="text-[12px] font-medium text-ink-muted">
            {t('securityDeposits:review.dueDateLabel', {
              date: fmtReviewDate(
                activeCase.uncoveredClaimReviewDueAtUtc,
                i18n.language,
              ),
            })}
          </p>

          {(serverError || validationError) && (
            <div
              role="alert"
              className={`rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12.5px] font-semibold text-danger-strong ${
                shake ? 'hamoola-shake' : ''
              }`}
            >
              {serverError ?? validationError}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label
                htmlFor="sd-review-resolution"
                className="mb-1 block text-[12px] font-bold text-ink"
              >
                {t('securityDeposits:review.resolutionLabel')}
              </label>
              <select
                id="sd-review-resolution"
                value={resolutionStatus}
                onChange={(e) =>
                  setResolutionStatus(
                    e.target.value as UncoveredClaimReviewResolution,
                  )
                }
                className="admin-input h-10 px-3 text-[12.5px]"
              >
                {RESOLUTIONS.map((r) => (
                  <option key={r} value={r}>
                    {t(`securityDeposits:review.statuses.${r}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sd-review-notes"
                className="mb-1 block text-[12px] font-bold text-ink"
              >
                {t('securityDeposits:review.notesLabel')}
              </label>
              <textarea
                id="sd-review-notes"
                rows={3}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder={t('securityDeposits:review.notesPlaceholder')}
                className={`admin-input resize-none px-3 py-2 text-[12.5px] ${
                  validationError ? 'admin-input--error' : ''
                }`}
              />
            </div>
          </div>
        </div>
      )}
    </CenteredModal>
  );
}
