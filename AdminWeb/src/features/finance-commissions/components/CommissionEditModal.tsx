import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import type { ActorOperationPolicyDto } from '../../governance-policies/types/policies.types.ts';
import type { UpdateActorFinanceInput } from '../api/commissionsApi.ts';

export interface CommissionEditModalProps {
  policy: ActorOperationPolicyDto | null;
  saving: boolean;
  serverError: string | null;
  onSubmit: (roleCode: string, input: UpdateActorFinanceInput) => void;
  onClose: () => void;
}

const EXAMPLE_AMOUNT = 100_000;

function formatNum(value: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);
}

function CommissionEditModalBody({
  policy,
  saving,
  serverError,
  onSubmit,
  onClose,
}: Omit<CommissionEditModalProps, 'policy'> & { policy: ActorOperationPolicyDto }) {
  const { t, i18n } = useTranslation(['policies', 'common']);
  const isArabic = i18n.language === 'ar';

  const isShipper =
    policy.actorRoleCode === 'IndividualShipper' ||
    policy.actorRoleCode === 'CommercialShipper';
  const isDriver = policy.actorRoleCode === 'IndependentDriver';
  const showOwnerField = !isDriver;
  const showProviderField = !isShipper;

  const initialOwnerPct = String(Number((policy.ownerCommissionRate * 100).toFixed(2)));
  const initialProvPct = String(Number((policy.providerCommissionRate * 100).toFixed(2)));

  const [ownerPct, setOwnerPct] = useState(initialOwnerPct);
  const [provPct, setProvPct] = useState(initialProvPct);
  const [canTopup, setCanTopup] = useState(policy.canTopupWallet);
  const [canWithdraw, setCanWithdraw] = useState(policy.canWithdrawPayout);
  const [auditReason, setAuditReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const parsedOwner = showOwnerField ? Number(ownerPct) : 0;
  const parsedProv = showProviderField ? Number(provPct) : 0;
  const ownerValid = !showOwnerField || (ownerPct.trim() !== '' && Number.isFinite(parsedOwner) && parsedOwner >= 0 && parsedOwner <= 100);
  const provValid = !showProviderField || (provPct.trim() !== '' && Number.isFinite(parsedProv) && parsedProv >= 0 && parsedProv <= 100);

  const changed =
    (showOwnerField && parsedOwner !== Number(initialOwnerPct)) ||
    (showProviderField && parsedProv !== Number(initialProvPct)) ||
    canTopup !== policy.canTopupWallet ||
    canWithdraw !== policy.canWithdrawPayout;

  const ownerExampleFee = ownerValid ? Math.round((EXAMPLE_AMOUNT * parsedOwner) / 100) : 0;
  const provExampleFee = provValid ? Math.round((EXAMPLE_AMOUNT * parsedProv) / 100) : 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!ownerValid || !provValid) {
      setLocalError(t('policies:validation.commissionRange'));
      return;
    }
    if (changed && auditReason.trim().length < 5) {
      setLocalError(t('policies:validation.auditReasonMinLength'));
      return;
    }
    onSubmit(policy.actorRoleCode, {
      ownerCommissionRate: showOwnerField ? Number((parsedOwner / 100).toFixed(4)) : 0,
      providerCommissionRate: showProviderField ? Number((parsedProv / 100).toFixed(4)) : 0,
      canTopupWallet: canTopup,
      canWithdrawPayout: canWithdraw,
      auditReason: changed ? auditReason.trim() : undefined,
      rowVersion: policy.rowVersion ?? null,
    });
  };

  const titleName = isArabic ? policy.nameAr : policy.nameEn;

  return (
    <CenteredModal
      open
      size="md"
      title={t('policies:commissionsPage.editModalTitle', { name: titleName })}
      closeAriaLabel={t('common:actions.close')}
      onClose={() => !saving && onClose()}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary transition hover:bg-surface-subtle"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="commission-edit-modal-form"
            disabled={saving || !changed}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <AppIcon name="check" size="xs" />
            <span>{t('common:actions.save')}</span>
          </button>
        </div>
      }
    >
      <form
        id="commission-edit-modal-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        {(serverError || localError) && (
          <div
            role="alert"
            className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2 text-[12.5px] font-semibold text-danger-strong"
          >
            {serverError || localError}
          </div>
        )}

        <div className={`grid grid-cols-1 gap-3 ${showOwnerField && showProviderField ? 'sm:grid-cols-2' : ''}`}>
          {showOwnerField && (
            <div className="space-y-1.5">
              <FormFieldShell
                id="comm-owner-pct"
                label={
                  isShipper
                    ? t('policies:commissionsPage.shipmentCommissionPercent')
                    : t('policies:fields.ownerCommissionPercent')
                }
              >
                <div dir="ltr" className="relative">
                  <input
                    id="comm-owner-pct"
                    type="number"
                    min="0"
                    max="100"
                    step="0.25"
                    value={ownerPct}
                    onChange={(e) => {
                      setLocalError(null);
                      setOwnerPct(e.target.value);
                    }}
                    className="admin-input pe-10 font-mono text-[15px] font-bold tabular-nums"
                  />
                  <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-[13px] font-bold text-ink-muted">
                    %
                  </span>
                </div>
              </FormFieldShell>
              <p className="text-[11.5px] text-ink-muted tabular-nums">
                {t('policies:commissionsPage.ownerExampleLine', {
                  amount: formatNum(EXAMPLE_AMOUNT),
                  fee: formatNum(ownerExampleFee),
                  total: formatNum(EXAMPLE_AMOUNT + ownerExampleFee),
                })}
              </p>
            </div>
          )}

          {showProviderField && (
            <div className="space-y-1.5">
              <FormFieldShell
                id="comm-prov-pct"
                label={t('policies:fields.providerCommissionPercent')}
              >
                <div dir="ltr" className="relative">
                  <input
                    id="comm-prov-pct"
                    type="number"
                    min="0"
                    max="100"
                    step="0.25"
                    value={provPct}
                    onChange={(e) => {
                      setLocalError(null);
                      setProvPct(e.target.value);
                    }}
                    className="admin-input pe-10 font-mono text-[15px] font-bold tabular-nums"
                  />
                  <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-[13px] font-bold text-ink-muted">
                    %
                  </span>
                </div>
              </FormFieldShell>
              <p className="text-[11.5px] text-ink-muted tabular-nums">
                {t('policies:commissionsPage.carrierExampleLine', {
                  amount: formatNum(EXAMPLE_AMOUNT),
                  fee: formatNum(provExampleFee),
                  net: formatNum(Math.max(0, EXAMPLE_AMOUNT - provExampleFee)),
                })}
              </p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ToggleFieldRow
            id="comm-topup"
            label={t('policies:capabilities.canTopupWallet')}
            checked={canTopup}
            onChange={(next) => {
              setLocalError(null);
              setCanTopup(next);
            }}
          />
          <ToggleFieldRow
            id="comm-withdraw"
            label={t('policies:capabilities.canWithdrawPayout')}
            checked={canWithdraw}
            onChange={(next) => {
              setLocalError(null);
              setCanWithdraw(next);
            }}
          />
        </div>

        {changed && (
          <FormFieldShell
            id="comm-audit-reason"
            label={t('policies:fields.auditReason')}
          >
            <input
              id="comm-audit-reason"
              type="text"
              value={auditReason}
              placeholder={t('policies:commissionsPage.auditReasonPlaceholder')}
              onChange={(e) => {
                setLocalError(null);
                setAuditReason(e.target.value);
              }}
              className="admin-input"
            />
          </FormFieldShell>
        )}
      </form>
    </CenteredModal>
  );
}

/** Compact zero-scroll CenteredModal for editing role commission rates and wallet permissions. */
export function CommissionEditModal(props: CommissionEditModalProps) {
  if (!props.policy) return null;
  return (
    <CommissionEditModalBody
      key={`${props.policy.actorRoleCode}-${props.policy.rowVersion ?? ''}`}
      policy={props.policy}
      saving={props.saving}
      serverError={props.serverError}
      onSubmit={props.onSubmit}
      onClose={props.onClose}
    />
  );
}
