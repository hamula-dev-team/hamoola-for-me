import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { FormFieldShell } from '../../cargo-catalogs/components/FormFieldShell.tsx';
import type { PoliciesTabKey } from '../types/policies.types.ts';

export interface PolicyDeactivateTarget {
  tab: PoliciesTabKey;
  code: string;
  name: string;
}

export interface PolicyDeactivateModalProps {
  target: PolicyDeactivateTarget | null;
  busy: boolean;
  onConfirm: (auditReason: string) => void;
  onCancel: () => void;
}

interface ModalBodyProps {
  target: PolicyDeactivateTarget;
  busy: boolean;
  onConfirm: (auditReason: string) => void;
  onCancel: () => void;
}

function DeactivateModalBody({
  target,
  busy,
  onConfirm,
  onCancel,
}: ModalBodyProps) {
  const { t } = useTranslation(['policies', 'common']);
  const [reason, setReason] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      setErrorKey('validation.auditReasonRequired');
      return;
    }
    if (trimmed.length < 5) {
      setErrorKey('validation.auditReasonMinLength');
      return;
    }
    onConfirm(trimmed);
  };

  return (
    <div
      className="admin-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-[1px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="pol-deactivate-title"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="admin-modal-panel w-full max-w-md rounded-[18px] border border-line-subtle bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-danger-soft text-danger">
            <AppIcon name="shieldWarning" size="md" />
          </div>
          <div>
            <h2
              id="pol-deactivate-title"
              className="text-[16px] font-bold text-ink"
            >
              {t('policies:confirm.deactivateTitle', { name: target.name })}
            </h2>
            <p className="mt-1 text-[13.5px] leading-relaxed text-ink-secondary">
              {t('policies:confirm.deactivateDescription')}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <FormFieldShell
            id="pol-deactivate-audit-reason"
            label={t('policies:confirm.auditLabel')}
            error={errorKey ? t(`policies:${errorKey}`) : null}
          >
            <textarea
              id="pol-deactivate-audit-reason"
              name="policyDeactivateAuditReason"
              rows={2}
              value={reason}
              placeholder={t('policies:confirm.auditPlaceholder')}
              onChange={(e) => {
                setErrorKey(null);
                setReason(e.target.value);
              }}
              className={`admin-input resize-none ${errorKey ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="h-10 rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink-secondary transition hover:bg-surface-subtle cursor-pointer"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-10 rounded-[10px] bg-danger px-4 text-[13.5px] font-bold text-on-accent transition hover:bg-danger-hover disabled:opacity-60 cursor-pointer"
            >
              {t('common:actions.confirm')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/** Audited deactivation confirmation modal for Governance Policies. */
export function PolicyDeactivateModal(props: PolicyDeactivateModalProps) {
  if (!props.target) return null;

  return (
    <DeactivateModalBody
      key={`${props.target.tab}-${props.target.code}`}
      target={props.target}
      busy={props.busy}
      onConfirm={props.onConfirm}
      onCancel={props.onCancel}
    />
  );
}
