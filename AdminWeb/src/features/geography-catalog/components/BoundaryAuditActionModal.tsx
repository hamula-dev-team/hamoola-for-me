import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';

export interface BoundaryAuditActionModalProps {
  open: boolean;
  tone: 'primary' | 'danger' | 'warning';
  title: string;
  description: string;
  confirmLabel: string;
  requireLegalCheck?: boolean;
  busy: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onConfirm: (reason: string, confirmLegalException: boolean) => Promise<void>;
}

/**
 * Centered audit confirmation modal enforcing a mandatory >=5-char supervisor reason
 * and explicit legal-review acknowledgment before approving, rejecting, or restoring boundaries.
 */
export function BoundaryAuditActionModal({
  open,
  tone,
  title,
  description,
  confirmLabel,
  requireLegalCheck = false,
  busy,
  errorMessage,
  onClose,
  onConfirm,
}: BoundaryAuditActionModalProps) {
  const { t } = useTranslation(['geography', 'common']);
  const [reason, setReason] = useState('');
  const [legalConfirmed, setLegalConfirmed] = useState(false);

  const trimmed = reason.trim();
  const canSubmit = trimmed.length >= 5 && (!requireLegalCheck || legalConfirmed) && !busy;

  const confirmBtnCls =
    tone === 'danger'
      ? 'bg-danger hover:bg-danger-hover'
      : tone === 'warning'
        ? 'bg-warning hover:bg-warning-hover'
        : 'bg-primary hover:bg-primary-hover';

  return (
    <CenteredModal
      open={open}
      title={title}
      subtitle={description}
      closeAriaLabel={t('common:actions.close')}
      size="md"
      onClose={() => {
        if (!busy) {
          setReason('');
          setLegalConfirmed(false);
          onClose();
        }
      }}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setReason('');
              setLegalConfirmed(false);
              onClose();
            }}
            className="min-h-[42px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink hover:border-ink-faint disabled:opacity-60"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => void onConfirm(trimmed, legalConfirmed)}
            className={`admin-btn-press min-h-[42px] cursor-pointer rounded-[10px] px-4 text-[13.5px] font-bold text-on-accent disabled:cursor-not-allowed disabled:opacity-50 ${confirmBtnCls}`}
          >
            {busy ? t('common:actions.saving') : confirmLabel}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {errorMessage && (
          <div role="alert" className="rounded-[10px] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong">
            {errorMessage}
          </div>
        )}

        <div>
          <label htmlFor="boundary-audit-reason" className="mb-1.5 block text-[13px] font-bold text-ink">
            {t('geography:mapsCenter.reasonLabel')}
          </label>
          <textarea
            id="boundary-audit-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t('geography:mapsCenter.reasonPlaceholder')}
            className="w-full rounded-[10px] border border-line bg-surface p-3 text-[13.5px] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
        </div>

        {requireLegalCheck && (
          <label className="flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-warning/40 bg-warning-soft p-3 text-[13px] font-semibold text-warning-strong">
            <input
              type="checkbox"
              checked={legalConfirmed}
              onChange={(e) => setLegalConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-primary"
            />
            <span>{t('geography:mapsCenter.confirmLegalCheckbox')}</span>
          </label>
        )}
      </div>
    </CenteredModal>
  );
}
