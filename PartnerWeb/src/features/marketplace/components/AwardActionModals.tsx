import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import {
  useEscapeLayer,
  useFocusRestore,
} from '../../../shared/keyboard/useEscapeLayer.ts';

const REVERSAL_REASONS = [
  'CargoNotReady',
  'ScheduleConflict',
  'CarrierNoShow',
  'MutualAgreement',
  'Other',
] as const;

const DISPUTE_CATEGORIES = [
  'AwardValidity',
  'ExecutionException',
  'DeliveryProof',
  'FinancialClaim',
] as const;

interface ReversalModalProps {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onSubmit: (reasonCode: string, reasonDetails: string) => void;
}

export function ReversalRequestModal({
  open,
  busy,
  onClose,
  onSubmit,
}: ReversalModalProps) {
  const { t } = useTranslation(['marketplace', 'common']);
  const [reasonCode, setReasonCode] = useState<string>('ScheduleConflict');
  const [reasonDetails, setReasonDetails] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useFocusRestore(open);
  useEscapeLayer({
    active: open,
    canDismiss: !busy,
    onDismiss: onClose,
  });

  if (!open) return null;

  return (
    <div
      className="partner-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-reversal-modal-title"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="partner-modal-panel max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-[20px] border border-line bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-3">
          <h3
            id="partner-reversal-modal-title"
            className="text-[17px] font-bold text-ink"
          >
            {t('marketplace:awards.reversalModalTitle')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-surface-subtle hover:text-ink disabled:opacity-50"
            aria-label={t('common:actions.close')}
          >
            <AppIcon name="close" size="sm" />
          </button>
        </div>

        <form
          className="mt-4 space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) return;
            const trimmed = reasonDetails.trim();
            if (trimmed.length < 5) {
              setValidationError(t('marketplace:awards.minDetailsError'));
              return;
            }
            setValidationError(null);
            onSubmit(reasonCode, trimmed);
          }}
        >
          {validationError && (
            <div
              role="alert"
              className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
            >
              {validationError}
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-[13px] font-bold text-ink">
              {t('marketplace:awards.reversalReasonCode')}
            </span>
            <SearchableSelect
              value={reasonCode}
              onValueChange={(value) => {
                setReasonCode(value);
                setValidationError(null);
              }}
              disabled={busy}
              className="w-full rounded-[12px] border border-line bg-surface-subtle px-3.5 py-2.5 text-[14px] text-ink focus:border-primary focus:outline-none"
            >
              {REVERSAL_REASONS.map((code) => (
                <option key={code} value={code}>
                  {t(`marketplace:awards.reversalReasons.${code}`)}
                </option>
              ))}
            </SearchableSelect>
          </label>

          <label className="block space-y-1.5">
            <span className="text-[13px] font-bold text-ink">
              {t('marketplace:awards.reversalDetails')}
            </span>
            <textarea
              rows={4}
              value={reasonDetails}
              onFocus={() => setValidationError(null)}
              onChange={(e) => setReasonDetails(e.target.value)}
              disabled={busy}
              placeholder={t('marketplace:awards.reversalDetailsPlaceholder')}
              className="w-full rounded-[12px] border border-line bg-surface-subtle px-3.5 py-2.5 text-[14px] text-ink focus:border-primary focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="partner-btn-press min-h-[42px] cursor-pointer rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink hover:border-primary disabled:opacity-50"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="partner-btn-press min-h-[42px] cursor-pointer rounded-[12px] bg-warning px-4 text-[13.5px] font-bold text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('marketplace:awards.submitReversalAction')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DisputeModalProps {
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onSubmit: (disputeCategory: string, claimSummary: string) => void;
}

export function OpenDisputeModal({
  open,
  busy,
  onClose,
  onSubmit,
}: DisputeModalProps) {
  const { t } = useTranslation(['marketplace', 'common']);
  const [category, setCategory] = useState<string>('FinancialClaim');
  const [summary, setSummary] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useFocusRestore(open);
  useEscapeLayer({
    active: open,
    canDismiss: !busy,
    onDismiss: onClose,
  });

  if (!open) return null;

  return (
    <div
      className="partner-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-dispute-modal-title"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="partner-modal-panel max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-[20px] border border-line bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-3">
          <h3
            id="partner-dispute-modal-title"
            className="text-[17px] font-bold text-ink"
          >
            {t('marketplace:awards.disputeModalTitle')}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-surface-subtle hover:text-ink disabled:opacity-50"
            aria-label={t('common:actions.close')}
          >
            <AppIcon name="close" size="sm" />
          </button>
        </div>

        <form
          className="mt-4 space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) return;
            const trimmed = summary.trim();
            if (trimmed.length < 5) {
              setValidationError(t('marketplace:awards.minDetailsError'));
              return;
            }
            setValidationError(null);
            onSubmit(category, trimmed);
          }}
        >
          {validationError && (
            <div
              role="alert"
              className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
            >
              {validationError}
            </div>
          )}

          <label className="block space-y-1.5">
            <span className="text-[13px] font-bold text-ink">
              {t('marketplace:awards.disputeCategory')}
            </span>
            <SearchableSelect
              value={category}
              onValueChange={(value) => {
                setCategory(value);
                setValidationError(null);
              }}
              disabled={busy}
              className="w-full rounded-[12px] border border-line bg-surface-subtle px-3.5 py-2.5 text-[14px] text-ink focus:border-primary focus:outline-none"
            >
              {DISPUTE_CATEGORIES.map((code) => (
                <option key={code} value={code}>
                  {t(`marketplace:awards.disputeCategories.${code}`)}
                </option>
              ))}
            </SearchableSelect>
          </label>

          <label className="block space-y-1.5">
            <span className="text-[13px] font-bold text-ink">
              {t('marketplace:awards.disputeSummary')}
            </span>
            <textarea
              rows={4}
              value={summary}
              onFocus={() => setValidationError(null)}
              onChange={(e) => setSummary(e.target.value)}
              disabled={busy}
              placeholder={t('marketplace:awards.disputeSummaryPlaceholder')}
              className="w-full rounded-[12px] border border-line bg-surface-subtle px-3.5 py-2.5 text-[14px] text-ink focus:border-primary focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="partner-btn-press min-h-[42px] cursor-pointer rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink hover:border-primary disabled:opacity-50"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="partner-btn-press min-h-[42px] cursor-pointer rounded-[12px] bg-danger px-4 text-[13.5px] font-bold text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('marketplace:awards.submitDisputeAction')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
