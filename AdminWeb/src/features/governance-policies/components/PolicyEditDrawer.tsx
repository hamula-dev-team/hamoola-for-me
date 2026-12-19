import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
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

function getPolicyDrawerKey(mode: PolicyDrawerMode | null): string {
  if (!mode) return 'closed';
  if (mode.kind === 'matrix') return `${mode.tab}-${mode.item.code}`;
  return `actor-${mode.item.actorRoleCode}`;
}

interface DrawerBodyProps {
  mode: PolicyDrawerMode;
  allMatrixRowsInTab: PublishingPolicyMatrixDto[];
  saving: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onSubmit: (payload: PolicyDrawerPayload) => void;
  onRequestClose: () => void;
}

function PolicyEditDrawerBody({
  mode,
  allMatrixRowsInTab,
  saving,
  serverError,
  onDirtyChange,
  onSubmit,
  onRequestClose,
}: DrawerBodyProps) {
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
        ownerCommissionPercent: String(
          Number((a.ownerCommissionRate * 100).toFixed(2)),
        ),
        providerCommissionPercent: String(
          Number((a.providerCommissionRate * 100).toFixed(2)),
        ),
        canCreateAndPublishLoads: a.canCreateAndPublishLoads,
        canUsePrivateNetwork: a.canUsePrivateNetwork,
        canPlaceBids: a.canPlaceBids,
        canInstantBook: a.canInstantBook,
        canRequestReversal: a.canRequestReversal,
        canTopupWallet: a.canTopupWallet,
        canWithdrawPayout: a.canWithdrawPayout,
        maxPublishedLoadsOverride:
          a.maxPublishedLoadsOverride !== null
            ? String(a.maxPublishedLoadsOverride)
            : '',
        maxPendingBidsOverride:
          a.maxPendingBidsOverride !== null
            ? String(a.maxPendingBidsOverride)
            : '',
        isActive: a.isActive,
        auditReason: '',
      };
    }
    return {
      nameAr: '',
      nameEn: '',
      ownerCommissionPercent: '0',
      providerCommissionPercent: '0',
      canCreateAndPublishLoads: false,
      canUsePrivateNetwork: false,
      canPlaceBids: false,
      canInstantBook: false,
      canRequestReversal: true,
      canTopupWallet: true,
      canWithdrawPayout: true,
      maxPublishedLoadsOverride: '',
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
      const err = validateMatrixPolicyForm(
        mode.item,
        matrixForm,
        allMatrixRowsInTab,
      );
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

  const title =
    mode.kind === 'matrix'
      ? t('policies:drawer.editPolicyTitle', {
          name: isArabic ? mode.item.nameAr : mode.item.nameEn,
        })
      : t('policies:drawer.editActorTitle', {
          name: isArabic ? mode.item.nameAr : mode.item.nameEn,
        });

  const matrixBlockingError =
    errFor('isActive') ??
    errFor('allowedForIndividualShipper') ??
    errFor('allowedForCommercialShipper') ??
    errFor('allowedForOutboundPartner');

  const renderMatrixActorSection = (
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
          isDefaultForIndividualShipper: next
            ? p.isDefaultForIndividualShipper
            : false,
        }));
      } else if (actor === 'commercial') {
        setMatrixForm((p) => ({
          ...p,
          allowedForCommercialShipper: next,
          isDefaultForCommercialShipper: next
            ? p.isDefaultForCommercialShipper
            : false,
        }));
      } else {
        setMatrixForm((p) => ({
          ...p,
          allowedForOutboundPartner: next,
          isDefaultForOutboundPartner: next
            ? p.isDefaultForOutboundPartner
            : false,
        }));
      }
    };

    const toggleDefault = (next: boolean) => {
      markDirty();
      if (actor === 'individual') {
        setMatrixForm((p) => ({
          ...p,
          isDefaultForIndividualShipper: next,
          allowedForIndividualShipper: next
            ? true
            : p.allowedForIndividualShipper,
        }));
      } else if (actor === 'commercial') {
        setMatrixForm((p) => ({
          ...p,
          isDefaultForCommercialShipper: next,
          allowedForCommercialShipper: next
            ? true
            : p.allowedForCommercialShipper,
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
          <span className="text-[13px] font-bold text-ink">
            {t(groupTitleKey)}
          </span>
          {locked && (
            <span className="inline-flex items-center gap-1 rounded-md bg-line-subtle px-2 py-0.5 text-[11px] font-bold text-ink-secondary">
              <AppIcon name="lock" size="xs" />
              <span>{t('policies:badges.systemLocked')}</span>
            </span>
          )}
        </div>

        {locked ? (
          <p className="text-[12px] font-medium text-ink-muted">
            {t('policies:drawer.systemLockedHint')}
          </p>
        ) : (
          <div className="space-y-2">
            <ToggleFieldRow
              id={`pol-${actor}-allowed`}
              label={t('policies:fields.allowedFor')}
              checked={allowedVal}
              onChange={toggleAllowed}
            />
            <ToggleFieldRow
              id={`pol-${actor}-default`}
              label={t('policies:fields.isDefaultFor')}
              hint={t('policies:drawer.defaultAutoAllowedHint')}
              checked={defaultVal}
              onChange={toggleDefault}
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <SlideOverDrawer
      open
      title={title}
      closeAriaLabel={t('policies:drawer.closeAria')}
      onClose={onRequestClose}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onRequestClose}
            className="h-10 rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink-secondary transition hover:bg-surface-subtle cursor-pointer"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="policy-edit-drawer-form"
            disabled={saving}
            className="admin-btn-press inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
          >
            <AppIcon name="check" size="xs" />
            <span>{t('common:actions.save')}</span>
          </button>
        </div>
      }
    >
      <form
        id="policy-edit-drawer-form"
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

        {/* Fixed Immutable Code Header */}
        <FormFieldShell
          id="pol-code"
          label={t('policies:fields.code')}
          hint={t('policies:drawer.immutablePolicyCodeNote')}
        >
          <input
            id="pol-code"
            name="policyCode"
            type="text"
            dir="ltr"
            disabled
            value={
              mode.kind === 'matrix'
                ? mode.item.code
                : mode.item.actorRoleCode
            }
            className="admin-input font-mono font-bold"
          />
        </FormFieldShell>

        {/* Arabic & English Display Names */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormFieldShell
            id="pol-name-ar"
            label={t('policies:fields.nameAr')}
            error={errFor('nameAr')}
          >
            <input
              id="pol-name-ar"
              name="nameAr"
              type="text"
              dir="rtl"
              value={
                mode.kind === 'matrix' ? matrixForm.nameAr : actorForm.nameAr
              }
              onChange={(e) => {
                const next = e.target.value;
                markDirty();
                if (mode.kind === 'matrix') {
                  setMatrixForm((p) => ({ ...p, nameAr: next }));
                } else {
                  setActorForm((p) => ({ ...p, nameAr: next }));
                }
              }}
              className={`admin-input ${errFor('nameAr') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <FormFieldShell
            id="pol-name-en"
            label={t('policies:fields.nameEn')}
            error={errFor('nameEn')}
          >
            <input
              id="pol-name-en"
              name="nameEn"
              type="text"
              dir="ltr"
              value={
                mode.kind === 'matrix' ? matrixForm.nameEn : actorForm.nameEn
              }
              onChange={(e) => {
                const next = e.target.value;
                markDirty();
                if (mode.kind === 'matrix') {
                  setMatrixForm((p) => ({ ...p, nameEn: next }));
                } else {
                  setActorForm((p) => ({ ...p, nameEn: next }));
                }
              }}
              className={`admin-input ${errFor('nameEn') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>
        </div>

        {/* MATRIX TABS FIELDS */}
        {mode.kind === 'matrix' && (
          <>
            <FormFieldShell
              id="pol-desc-ar"
              label={t('policies:fields.descriptionAr')}
            >
              <input
                id="pol-desc-ar"
                name="descriptionAr"
                type="text"
                dir="rtl"
                value={matrixForm.descriptionAr}
                onChange={(e) => {
                  markDirty();
                  setMatrixForm((p) => ({
                    ...p,
                    descriptionAr: e.target.value,
                  }));
                }}
                className="admin-input"
              />
            </FormFieldShell>

            <FormFieldShell
              id="pol-desc-en"
              label={t('policies:fields.descriptionEn')}
            >
              <input
                id="pol-desc-en"
                name="descriptionEn"
                type="text"
                dir="ltr"
                value={matrixForm.descriptionEn}
                onChange={(e) => {
                  markDirty();
                  setMatrixForm((p) => ({
                    ...p,
                    descriptionEn: e.target.value,
                  }));
                }}
                className="admin-input"
              />
            </FormFieldShell>

            <div className="space-y-3">
              {renderMatrixActorSection(mode.tab, mode.item.code, 'individual')}
              {renderMatrixActorSection(mode.tab, mode.item.code, 'commercial')}
              {renderMatrixActorSection(mode.tab, mode.item.code, 'outbound')}
            </div>

            <FormFieldShell
              id="pol-sort-order"
              label={t('policies:fields.sortOrder')}
              error={errFor('sortOrder')}
            >
              <input
                id="pol-sort-order"
                name="sortOrder"
                type="number"
                min="0"
                step="1"
                dir="ltr"
                value={matrixForm.sortOrder}
                onChange={(e) => {
                  markDirty();
                  setMatrixForm((p) => ({
                    ...p,
                    sortOrder: Number(e.target.value),
                  }));
                }}
                className={`admin-input font-mono ${errFor('sortOrder') ? 'admin-input--error' : ''}`}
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

            {matrixBlockingError && (
              <div
                role="alert"
                className="flex items-center gap-1.5 rounded-[10px] border border-danger-border bg-danger-soft px-3 py-2 text-[12.5px] font-semibold text-danger-strong"
              >
                <AppIcon name="alertTriangle" size="xs" />
                <span>{matrixBlockingError}</span>
              </div>
            )}
          </>
        )}

        {/* ACTOR POLICY TAB FIELDS */}
        {mode.kind === 'actor' && (
          <>
            <div className="space-y-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
              <div>
                <p className="text-[13px] font-bold text-ink">
                  {t('policies:drawer.commissionSectionTitle')}
                </p>
                <p className="mt-0.5 text-[11.5px] text-ink-muted">
                  {t('policies:drawer.commissionUnitHint')}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <FormFieldShell
                  id="act-owner-comm"
                  label={t('policies:fields.ownerCommissionPercent')}
                  error={errFor('ownerCommissionPercent')}
                >
                  <input
                    id="act-owner-comm"
                    name="ownerCommissionPercent"
                    type="number"
                    min="0"
                    max="100"
                    step="0.25"
                    dir="ltr"
                    value={actorForm.ownerCommissionPercent}
                    onChange={(e) => {
                      markDirty();
                      setActorForm((p) => ({
                        ...p,
                        ownerCommissionPercent: e.target.value,
                      }));
                    }}
                    className={`admin-input bg-surface font-mono font-bold ${errFor('ownerCommissionPercent') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>

                <FormFieldShell
                  id="act-prov-comm"
                  label={t('policies:fields.providerCommissionPercent')}
                  error={errFor('providerCommissionPercent')}
                >
                  <input
                    id="act-prov-comm"
                    name="providerCommissionPercent"
                    type="number"
                    min="0"
                    max="100"
                    step="0.25"
                    dir="ltr"
                    value={actorForm.providerCommissionPercent}
                    onChange={(e) => {
                      markDirty();
                      setActorForm((p) => ({
                        ...p,
                        providerCommissionPercent: e.target.value,
                      }));
                    }}
                    className={`admin-input bg-surface font-mono font-bold ${errFor('providerCommissionPercent') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[13px] font-bold text-ink">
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
                      hint={
                        locked
                          ? t('policies:drawer.systemLockedHint')
                          : undefined
                      }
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

            <div className="space-y-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
              <p className="text-[12.5px] font-bold text-ink">
                {t('policies:drawer.overridesSectionTitle')}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <FormFieldShell
                  id="act-loads-cap"
                  label={t('policies:fields.maxPublishedLoadsOverride')}
                  error={errFor('maxPublishedLoadsOverride')}
                >
                  <input
                    id="act-loads-cap"
                    name="maxPublishedLoadsOverride"
                    type="number"
                    min="1"
                    step="1"
                    dir="ltr"
                    value={actorForm.maxPublishedLoadsOverride}
                    onChange={(e) => {
                      markDirty();
                      setActorForm((p) => ({
                        ...p,
                        maxPublishedLoadsOverride: e.target.value,
                      }));
                    }}
                    className={`admin-input bg-surface font-mono ${errFor('maxPublishedLoadsOverride') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>

                <FormFieldShell
                  id="act-bids-cap"
                  label={t('policies:fields.maxPendingBidsOverride')}
                  error={errFor('maxPendingBidsOverride')}
                >
                  <input
                    id="act-bids-cap"
                    name="maxPendingBidsOverride"
                    type="number"
                    min="1"
                    step="1"
                    dir="ltr"
                    value={actorForm.maxPendingBidsOverride}
                    onChange={(e) => {
                      markDirty();
                      setActorForm((p) => ({
                        ...p,
                        maxPendingBidsOverride: e.target.value,
                      }));
                    }}
                    className={`admin-input bg-surface font-mono ${errFor('maxPendingBidsOverride') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>
              </div>
            </div>

            <ToggleFieldRow
              id="act-is-active"
              label={t('policies:fields.isActive')}
              checked={actorForm.isActive}
              onChange={(next) => {
                markDirty();
                setActorForm((p) => ({ ...p, isActive: next }));
              }}
            />
          </>
        )}

        {/* Conditional Governance Audit Reason Box */}
        {sensitiveChange && (
          <div className="space-y-2.5 rounded-[12px] border border-warning-border bg-notice-soft p-3.5">
            <div className="flex items-start gap-2 text-warning-strong">
              <AppIcon name="shieldWarning" size="sm" />
              <div>
                <p className="text-[13px] font-bold">
                  {t('policies:drawer.auditBoxTitle')}
                </p>
                <p className="mt-0.5 text-[12px]">
                  {t('policies:drawer.auditBoxSubtitle')}
                </p>
              </div>
            </div>

            <FormFieldShell
              id="pol-audit-reason"
              label={t('policies:fields.auditReason')}
              error={errFor('auditReason')}
            >
              <textarea
                id="pol-audit-reason"
                name="policyAuditReason"
                rows={2}
                value={
                  mode.kind === 'matrix'
                    ? matrixForm.auditReason
                    : actorForm.auditReason
                }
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
                className={`admin-input resize-none bg-surface ${errFor('auditReason') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>
          </div>
        )}
      </form>
    </SlideOverDrawer>
  );
}

/** Key-mounted Governance Policy & Actor Operations editor drawer. */
export function PolicyEditDrawer(props: PolicyEditDrawerProps) {
  if (!props.mode) {
    return null;
  }

  return (
    <PolicyEditDrawerBody
      key={getPolicyDrawerKey(props.mode)}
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
