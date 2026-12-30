import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import {
  validateActorPolicyForm,
  validateMatrixPolicyForm,
} from '../schemas/policiesValidation.ts';
import {
  ACTOR_CAPABILITY_KEYS,
  getActorCapabilityLocks,
  isActorColumnSystemLocked,
  isSensitiveActorEdit,
  isSensitiveMatrixEdit,
  type ActorOperationPolicyDto,
  type ActorPolicyFormInput,
  type MatrixActorKey,
  type MatrixPolicyFormInput,
  type MaxPendingBidsMode,
  type PolicyDrawerMode,
  type PolicyFieldError,
  type PublishingPolicyMatrixDto,
} from '../types/policies.types.ts';

export type PolicyDrawerPayload =
  | {
      kind: 'matrix';
      tab: 'audience' | 'distribution' | 'pricing';
      code: string;
      input: MatrixPolicyFormInput;
      auditReason?: string;
      rowVersion?: string | null;
    }
  | {
      kind: 'actor';
      roleCode: ActorOperationPolicyDto['actorRoleCode'];
      input: ActorPolicyFormInput;
      auditReason?: string;
      rowVersion?: string | null;
    };

export interface PolicyEditDrawerProps {
  mode: PolicyDrawerMode | null;
  allMatrixRowsInTab: PublishingPolicyMatrixDto[];
  saving: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onSubmit: (payload: PolicyDrawerPayload) => void;
  onRequestClose: () => void;
}

function getPolicyModalKey(mode: PolicyDrawerMode | null): string {
  if (!mode) return 'closed';
  if (mode.kind === 'matrix') return `${mode.tab}-${mode.item.code}`;
  return `actor-${mode.item.actorRoleCode}`;
}

function PolicyEditModalBody({
  mode,
  allMatrixRowsInTab,
  saving,
  serverError,
  onDirtyChange,
  onSubmit,
  onRequestClose,
}: Omit<PolicyEditDrawerProps, 'mode'> & { mode: PolicyDrawerMode }) {
  const { t, i18n } = useTranslation(['policies', 'common']);
  const isArabic = i18n.language === 'ar';

  const [matrixForm, setMatrixForm] = useState<MatrixPolicyFormInput>(() => {
    if (mode.kind === 'matrix') {
      const m = mode.item;
      return {
        nameAr: m.nameAr,
        nameEn: m.nameEn,
        descriptionAr: m.descriptionAr ?? '',
        descriptionEn: m.descriptionEn ?? '',
        allowedForIndividualShipper: m.allowedForIndividualShipper,
        isDefaultForIndividualShipper: m.isDefaultForIndividualShipper,
        allowedForCommercialShipper: m.allowedForCommercialShipper,
        isDefaultForCommercialShipper: m.isDefaultForCommercialShipper,
        allowedForOutboundPartner: m.allowedForOutboundPartner,
        isDefaultForOutboundPartner: m.isDefaultForOutboundPartner,
        sortOrder: m.sortOrder,
        isActive: m.isActive,
        auditReason: '',
      };
    }
    return {
      nameAr: '',
      nameEn: '',
      descriptionAr: '',
      descriptionEn: '',
      allowedForIndividualShipper: false,
      isDefaultForIndividualShipper: false,
      allowedForCommercialShipper: false,
      isDefaultForCommercialShipper: false,
      allowedForOutboundPartner: false,
      isDefaultForOutboundPartner: false,
      sortOrder: 0,
      isActive: true,
      auditReason: '',
    };
  });

  const [actorForm, setActorForm] = useState<ActorPolicyFormInput>(() => {
    if (mode.kind === 'actor') {
      const a = mode.item;
      return {
        nameAr: a.nameAr,
        nameEn: a.nameEn,
        canCreateAndPublishLoads: a.canCreateAndPublishLoads,
        canUsePrivateNetwork: a.canUsePrivateNetwork,
        canPlaceBids: a.canPlaceBids,
        canInstantBook: a.canInstantBook,
        canRequestReversal: a.canRequestReversal,
        maxPublishedLoadsOverride:
          a.maxPublishedLoadsOverride !== null ? String(a.maxPublishedLoadsOverride) : '',
        maxPendingBidsMode:
          a.maxPendingBidsMode ??
          (a.maxPendingBidsOverride !== null ? 'CustomLimit' : 'InheritDefault'),
        maxPendingBidsOverride:
          a.maxPendingBidsOverride !== null ? String(a.maxPendingBidsOverride) : '',
        isActive: a.isActive,
        auditReason: '',
      };
    }
    return {
      nameAr: '',
      nameEn: '',
      canCreateAndPublishLoads: false,
      canUsePrivateNetwork: false,
      canPlaceBids: false,
      canInstantBook: false,
      canRequestReversal: true,
      maxPublishedLoadsOverride: '',
      maxPendingBidsMode: 'InheritDefault',
      maxPendingBidsOverride: '',
      isActive: true,
      auditReason: '',
    };
  });

  const [fieldError, setFieldError] = useState<PolicyFieldError | null>(null);

  const errFor = (field: string): string | null =>
    fieldError && fieldError.field === field
      ? t(`policies:${fieldError.messageKey}`)
      : null;

  const markDirty = () => {
    setFieldError(null);
    onDirtyChange(true);
  };

  const sensitiveChange =
    mode.kind === 'matrix'
      ? isSensitiveMatrixEdit(mode.item, matrixForm)
      : isSensitiveActorEdit(mode.item, actorForm);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (mode.kind === 'matrix') {
      const err = validateMatrixPolicyForm(mode.item, matrixForm, allMatrixRowsInTab);
      if (err) {
        setFieldError(err);
        return;
      }
      onSubmit({
        kind: 'matrix',
        tab: mode.tab,
        code: mode.item.code,
        input: matrixForm,
        auditReason: sensitiveChange ? matrixForm.auditReason.trim() : undefined,
        rowVersion: mode.item.rowVersion ?? null,
      });
      return;
    }

    const err = validateActorPolicyForm(mode.item, actorForm);
    if (err) {
      setFieldError(err);
      return;
    }
    onSubmit({
      kind: 'actor',
      roleCode: mode.item.actorRoleCode,
      input: actorForm,
      auditReason: sensitiveChange ? actorForm.auditReason.trim() : undefined,
      rowVersion: mode.item.rowVersion ?? null,
    });
  };

  const titleName = isArabic ? mode.item.nameAr : mode.item.nameEn;
  const title =
    mode.kind === 'matrix'
      ? t('policies:drawer.editPolicyTitle', { name: titleName })
      : t('policies:drawer.editActorTitle', { name: titleName });

  const matrixBlockingError =
    errFor('isActive') ??
    errFor('allowedForIndividualShipper') ??
    errFor('allowedForCommercialShipper') ??
    errFor('allowedForOutboundPartner');

  const renderMatrixActorCard = (
    tab: 'audience' | 'distribution' | 'pricing',
    code: string,
    actor: MatrixActorKey,
  ) => {
    const locked = isActorColumnSystemLocked(tab, code, actor);
    const groupTitleKey =
      actor === 'individual'
        ? 'policies:fields.individualGroup'
        : actor === 'commercial'
          ? 'policies:fields.commercialGroup'
          : 'policies:fields.outboundGroup';

    const allowedVal =
      actor === 'individual'
        ? matrixForm.allowedForIndividualShipper
        : actor === 'commercial'
          ? matrixForm.allowedForCommercialShipper
          : matrixForm.allowedForOutboundPartner;

    const defaultVal =
      actor === 'individual'
        ? matrixForm.isDefaultForIndividualShipper
        : actor === 'commercial'
          ? matrixForm.isDefaultForCommercialShipper
          : matrixForm.isDefaultForOutboundPartner;

    const toggleAllowed = (next: boolean) => {
      markDirty();
      if (actor === 'individual') {
        setMatrixForm((p) => ({
          ...p,
          allowedForIndividualShipper: next,
          isDefaultForIndividualShipper: next ? p.isDefaultForIndividualShipper : false,
        }));
      } else if (actor === 'commercial') {
        setMatrixForm((p) => ({
          ...p,
          allowedForCommercialShipper: next,
          isDefaultForCommercialShipper: next ? p.isDefaultForCommercialShipper : false,
        }));
      } else {
        setMatrixForm((p) => ({
          ...p,
          allowedForOutboundPartner: next,
          isDefaultForOutboundPartner: next ? p.isDefaultForOutboundPartner : false,
        }));
      }
    };

    const toggleDefault = (next: boolean) => {
      markDirty();
      if (actor === 'individual') {
        setMatrixForm((p) => ({
          ...p,
          isDefaultForIndividualShipper: next,
          allowedForIndividualShipper: next ? true : p.allowedForIndividualShipper,
        }));
      } else if (actor === 'commercial') {
        setMatrixForm((p) => ({
          ...p,
          isDefaultForCommercialShipper: next,
          allowedForCommercialShipper: next ? true : p.allowedForCommercialShipper,
        }));
      } else {
        setMatrixForm((p) => ({
          ...p,
          isDefaultForOutboundPartner: next,
          allowedForOutboundPartner: next ? true : p.allowedForOutboundPartner,
        }));
      }
    };

    return (
      <div
        key={actor}
        className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12.5px] font-bold text-ink">{t(groupTitleKey)}</span>
          {locked && (
            <span className="inline-flex items-center gap-1 rounded-md bg-line-subtle px-2 py-0.5 text-[10.5px] font-bold text-ink-secondary">
              <AppIcon name="lock" size="xs" />
              <span>{t('policies:badges.systemLocked')}</span>
            </span>
          )}
        </div>
        {!locked && (
          <div className="grid grid-cols-2 gap-2">
            <ToggleFieldRow
              id={`pol-${actor}-allowed`}
              label={t('policies:fields.allowedFor')}
              checked={allowedVal}
              onChange={toggleAllowed}
            />
            <ToggleFieldRow
              id={`pol-${actor}-default`}
              label={t('policies:fields.isDefaultFor')}
              checked={defaultVal}
              onChange={toggleDefault}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <CenteredModal
      open
      size={mode.kind === 'matrix' ? 'xl' : 'lg'}
      title={title}
      closeAriaLabel={t('policies:drawer.closeAria')}
      onClose={onRequestClose}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={onRequestClose}
            className="h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary transition hover:bg-surface-subtle"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="policy-edit-modal-form"
            disabled={saving}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
          >
            <AppIcon name="check" size="xs" />
            <span>{t('common:actions.save')}</span>
          </button>
        </div>
      }
    >
      <form
        id="policy-edit-modal-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
          >
            <AppIcon name="alertTriangle" size="sm" />
            <span>{serverError}</span>
          </div>
        )}

        {mode.kind === 'matrix' ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Column 1: Names, descriptions, order & status */}
            <div className="space-y-3 lg:col-span-5">
              <FormFieldShell id="pol-name-ar" label={t('policies:fields.nameAr')} error={errFor('nameAr')}>
                <input
                  id="pol-name-ar"
                  type="text"
                  dir="rtl"
                  value={matrixForm.nameAr}
                  onChange={(e) => {
                    markDirty();
                    setMatrixForm((p) => ({ ...p, nameAr: e.target.value }));
                  }}
                  className={`admin-input ${errFor('nameAr') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell id="pol-name-en" label={t('policies:fields.nameEn')} error={errFor('nameEn')}>
                <input
                  id="pol-name-en"
                  type="text"
                  dir="ltr"
                  value={matrixForm.nameEn}
                  onChange={(e) => {
                    markDirty();
                    setMatrixForm((p) => ({ ...p, nameEn: e.target.value }));
                  }}
                  className={`admin-input ${errFor('nameEn') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell id="pol-desc-ar" label={t('policies:fields.descriptionAr')}>
                <input
                  id="pol-desc-ar"
                  type="text"
                  dir="rtl"
                  value={matrixForm.descriptionAr}
                  onChange={(e) => {
                    markDirty();
                    setMatrixForm((p) => ({ ...p, descriptionAr: e.target.value }));
                  }}
                  className="admin-input"
                />
              </FormFieldShell>

              <div className="grid grid-cols-2 items-end gap-3">
                <FormFieldShell id="pol-sort-order" label={t('policies:fields.sortOrder')} error={errFor('sortOrder')}>
                  <input
                    id="pol-sort-order"
                    type="number"
                    min="0"
                    step="1"
                    dir="ltr"
                    value={matrixForm.sortOrder}
                    onChange={(e) => {
                      markDirty();
                      setMatrixForm((p) => ({ ...p, sortOrder: Number(e.target.value) }));
                    }}
                    className="admin-input font-mono"
                  />
                </FormFieldShell>
                <ToggleFieldRow
                  id="pol-matrix-active"
                  label={t('policies:fields.isActive')}
                  checked={matrixForm.isActive}
                  onChange={(next) => {
                    markDirty();
                    setMatrixForm((p) => ({ ...p, isActive: next }));
                  }}
                />
              </div>
            </div>

            {/* Column 2: Per-actor visibility & default matrix */}
            <div className="space-y-2.5 lg:col-span-7">
              {renderMatrixActorCard(mode.tab, mode.item.code, 'individual')}
              {renderMatrixActorCard(mode.tab, mode.item.code, 'commercial')}
              {renderMatrixActorCard(mode.tab, mode.item.code, 'outbound')}
              {matrixBlockingError && (
                <div
                  role="alert"
                  className="flex items-center gap-1.5 rounded-[10px] border border-danger-border bg-danger-soft px-3 py-2 text-[12.5px] font-semibold text-danger-strong"
                >
                  <AppIcon name="alertTriangle" size="xs" />
                  <span>{matrixBlockingError}</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Column 1: Operational capabilities ONLY (zero commissions / wallet toggles) */}
            <div className="space-y-2 lg:col-span-7">
              <p className="text-[12.5px] font-bold text-ink">
                {t('policies:drawer.capabilitiesSectionTitle')}
              </p>
              {(() => {
                const locks = getActorCapabilityLocks(mode.item.actorRoleCode);
                return ACTOR_CAPABILITY_KEYS.map((capKey) => {
                  const locked = locks[capKey];
                  return (
                    <ToggleFieldRow
                      key={capKey}
                      id={`act-cap-${capKey}`}
                      label={t(`policies:capabilities.${capKey}`)}
                      checked={locked ? false : actorForm[capKey]}
                      disabled={locked}
                      onChange={(next) => {
                        if (locked) return;
                        markDirty();
                        setActorForm((p) => ({ ...p, [capKey]: next }));
                      }}
                    />
                  );
                });
              })()}
            </div>

            {/* Column 2: Display names, quota overrides & active flag */}
            <div className="space-y-3 lg:col-span-5">
              <FormFieldShell id="act-name-ar" label={t('policies:fields.nameAr')} error={errFor('nameAr')}>
                <input
                  id="act-name-ar"
                  type="text"
                  dir="rtl"
                  value={actorForm.nameAr}
                  onChange={(e) => {
                    markDirty();
                    setActorForm((p) => ({ ...p, nameAr: e.target.value }));
                  }}
                  className="admin-input"
                />
              </FormFieldShell>

              <FormFieldShell id="act-name-en" label={t('policies:fields.nameEn')} error={errFor('nameEn')}>
                <input
                  id="act-name-en"
                  type="text"
                  dir="ltr"
                  value={actorForm.nameEn}
                  onChange={(e) => {
                    markDirty();
                    setActorForm((p) => ({ ...p, nameEn: e.target.value }));
                  }}
                  className="admin-input"
                />
              </FormFieldShell>

              <FormFieldShell
                id="act-loads-cap"
                label={t('policies:fields.maxPublishedLoadsOverride')}
                error={errFor('maxPublishedLoadsOverride')}
              >
                <input
                  id="act-loads-cap"
                  type="number"
                  min="1"
                  step="1"
                  dir="ltr"
                  value={actorForm.maxPublishedLoadsOverride}
                  onChange={(e) => {
                    markDirty();
                    setActorForm((p) => ({ ...p, maxPublishedLoadsOverride: e.target.value }));
                  }}
                  className="admin-input font-mono"
                />
              </FormFieldShell>

              <FormFieldShell
                id="act-bids-mode"
                label={t('policies:fields.maxPendingBidsMode')}
                error={errFor('maxPendingBidsOverride')}
              >
                <div className="space-y-2">
                  <div
                    role="radiogroup"
                    aria-label={t('policies:fields.maxPendingBidsMode')}
                    className="grid grid-cols-3 gap-1.5"
                  >
                    {(['InheritDefault', 'CustomLimit', 'Unlimited'] as const).map((m: MaxPendingBidsMode) => {
                      const active = actorForm.maxPendingBidsMode === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            markDirty();
                            setActorForm((p) => ({
                              ...p,
                              maxPendingBidsMode: m,
                              maxPendingBidsOverride:
                                m === 'CustomLimit'
                                  ? p.maxPendingBidsOverride || '50'
                                  : '',
                            }));
                          }}
                          className={`min-h-[38px] cursor-pointer rounded-[10px] border px-2 py-1.5 text-[11.5px] font-bold transition ${
                            active
                              ? 'border-primary bg-primary-soft text-primary-text'
                              : 'border-line-subtle bg-surface-subtle text-ink-muted hover:border-line hover:text-ink'
                          }`}
                        >
                          {t(`policies:modes.${m}`)}
                        </button>
                      );
                    })}
                  </div>

                  {actorForm.maxPendingBidsMode === 'CustomLimit' && (
                    <input
                      id="act-bids-cap"
                      type="number"
                      min="1"
                      step="1"
                      dir="ltr"
                      value={actorForm.maxPendingBidsOverride}
                      placeholder={t('policies:fields.maxPendingBidsOverride')}
                      onChange={(e) => {
                        markDirty();
                        setActorForm((p) => ({ ...p, maxPendingBidsOverride: e.target.value }));
                      }}
                      className={`admin-input font-mono ${errFor('maxPendingBidsOverride') ? 'admin-input--error' : ''}`}
                    />
                  )}
                </div>
              </FormFieldShell>

              <ToggleFieldRow
                id="act-is-active"
                label={t('policies:fields.isActive')}
                checked={actorForm.isActive}
                onChange={(next) => {
                  markDirty();
                  setActorForm((p) => ({ ...p, isActive: next }));
                }}
              />
            </div>
          </div>
        )}

        {sensitiveChange && (
          <div className="rounded-[12px] border border-warning-border bg-notice-soft p-3">
            <FormFieldShell
              id="pol-audit-reason"
              label={t('policies:fields.auditReason')}
              error={errFor('auditReason')}
            >
              <input
                id="pol-audit-reason"
                type="text"
                value={mode.kind === 'matrix' ? matrixForm.auditReason : actorForm.auditReason}
                placeholder={t('policies:fields.auditReasonPlaceholder')}
                onChange={(e) => {
                  const next = e.target.value;
                  markDirty();
                  if (mode.kind === 'matrix') {
                    setMatrixForm((p) => ({ ...p, auditReason: next }));
                  } else {
                    setActorForm((p) => ({ ...p, auditReason: next }));
                  }
                }}
                className="admin-input bg-surface"
              />
            </FormFieldShell>
          </div>
        )}
      </form>
    </CenteredModal>
  );
}

/** Zero-scroll CenteredModal editor for marketplace publishing rules and operational actor permissions. */
export function PolicyEditDrawer(props: PolicyEditDrawerProps) {
  if (!props.mode) return null;
  return (
    <PolicyEditModalBody
      key={getPolicyModalKey(props.mode)}
      mode={props.mode}
      allMatrixRowsInTab={props.allMatrixRowsInTab}
      saving={props.saving}
      serverError={props.serverError}
      onDirtyChange={props.onDirtyChange}
      onSubmit={props.onSubmit}
      onRequestClose={props.onRequestClose}
    />
  );
}
