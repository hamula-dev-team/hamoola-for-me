import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FormFieldShell } from '../../../shared/components/form/FormFieldShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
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

function DeactivateModalBody({
  target,
  busy,
  onConfirm,
  onCancel,
}: Omit<PolicyDeactivateModalProps, 'target'> & { target: PolicyDeactivateTarget }) {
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
    <CenteredModal
      open
      size="md"
      title={t('policies:confirm.deactivateTitle', { name: target.name })}
      subtitle={t('policies:confirm.deactivateDescription')}
      closeAriaLabel={t('common:actions.close')}
      onClose={() => !busy && onCancel()}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary transition hover:bg-surface-subtle"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="policy-deactivate-form"
            disabled={busy}
            className="h-10 cursor-pointer rounded-[10px] bg-danger px-4 text-[13px] font-bold text-on-accent transition hover:bg-danger-hover disabled:opacity-60"
          >
            {t('common:actions.confirm')}
          </button>
        </div>
      }
    >
      <form id="policy-deactivate-form" onSubmit={handleSubmit} noValidate>
        <FormFieldShell
          id="pol-deactivate-audit-reason"
          label={t('policies:confirm.auditLabel')}
          error={errorKey ? t(`policies:${errorKey}`) : null}
        >
          <input
            id="pol-deactivate-audit-reason"
            type="text"
            value={reason}
            placeholder={t('policies:confirm.auditPlaceholder')}
            onChange={(e) => {
              setErrorKey(null);
              setReason(e.target.value);
            }}
            className={`admin-input ${errorKey ? 'admin-input--error' : ''}`}
          />
        </FormFieldShell>
      </form>
    </CenteredModal>
  );
}

/** Unified CenteredModal confirmation for deactivating a marketplace rule or actor role. */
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
