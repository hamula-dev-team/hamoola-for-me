import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import {
  type CatalogFormField,
  type SequentialValidationError,
  validateCargoCategorySequential,
} from '../schemas/cargoCatalogValidation.ts';
import {
  CARGO_ICON_OPTIONS,
  type CargoCategoryDto,
  type CargoCategoryFormInput,
} from '../types/cargoCatalogs.types.ts';
import { CatalogIconPicker } from './CatalogIconPicker.tsx';
import { FormFieldShell, ToggleFieldRow } from '../../../shared/components/form/FormFieldShell.tsx';

export interface CargoCategoryDrawerProps {
  open: boolean;
  editingItem: CargoCategoryDto | null;
  nextSortOrder: number;
  submitting: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onSubmit: (payload: CargoCategoryFormInput) => Promise<void>;
}

function toInitialForm(
  item: CargoCategoryDto | null,
  nextSortOrder: number,
): CargoCategoryFormInput {
  if (!item) {
    return {
      code: '',
      nameAr: '',
      nameEn: '',
      iconKey: 'cargo_general',
      visibleToIndividualShipper: true,
      visibleToCommercialShipper: true,
      visibleToTransportPartner: true,
      isPhotoRequired: false,
      isRestrictedOrHazardous: false,
      sortOrder: nextSortOrder,
    };
  }
  return {
    code: item.code,
    nameAr: item.nameAr,
    nameEn: item.nameEn,
    iconKey: item.iconKey,
    visibleToIndividualShipper: item.visibleToIndividualShipper,
    visibleToCommercialShipper: item.visibleToCommercialShipper ?? true,
    visibleToTransportPartner: item.visibleToTransportPartner ?? true,
    isPhotoRequired: item.isPhotoRequired,
    isRestrictedOrHazardous: item.isRestrictedOrHazardous,
    sortOrder: item.sortOrder,
  };
}

export function CargoCategoryDrawer({
  open,
  editingItem,
  nextSortOrder,
  submitting,
  serverError,
  onDirtyChange,
  onClose,
  onSubmit,
}: CargoCategoryDrawerProps) {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const isCreate = editingItem === null;

  const displayName = editingItem
    ? i18n.language.startsWith('en')
      ? editingItem.nameEn
      : editingItem.nameAr
    : '';

  return (
    <CenteredModal
      open={open}
      title={
        isCreate
          ? t('catalogs:drawer.createCargoTitle')
          : t('catalogs:drawer.editCargoTitle', { name: displayName })
      }
      closeAriaLabel={t('catalogs:drawer.closeAria')}
      size="lg"
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface px-4 text-[14px] font-semibold text-ink hover:border-ink-faint disabled:opacity-60"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="cargo-category-form"
            disabled={submitting}
            className="admin-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] bg-primary px-5 text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCreate ? t('common:actions.create') : t('common:actions.save')}
          </button>
        </div>
      }
    >
      {open && (
        <CargoCategoryFormBody
          key={editingItem?.cargoCategoryId ?? `create-${nextSortOrder}`}
          editingItem={editingItem}
          nextSortOrder={nextSortOrder}
          serverError={serverError}
          onDirtyChange={onDirtyChange}
          onSubmit={onSubmit}
        />
      )}
    </CenteredModal>
  );
}

function CargoCategoryFormBody({
  editingItem,
  nextSortOrder,
  serverError,
  onDirtyChange,
  onSubmit,
}: Pick<
  CargoCategoryDrawerProps,
  'editingItem' | 'nextSortOrder' | 'serverError' | 'onDirtyChange' | 'onSubmit'
>) {
  const { t } = useTranslation(['catalogs', 'common']);
  const isCreate = editingItem === null;
  const isProtectedOther = Boolean(editingItem?.requiresCustomDescription);

  const [form, setForm] = useState<CargoCategoryFormInput>(() =>
    toInitialForm(editingItem, nextSortOrder),
  );
  const [validationError, setValidationError] =
    useState<SequentialValidationError | null>(null);

  const updateForm = <K extends keyof CargoCategoryFormInput>(
    key: K,
    value: CargoCategoryFormInput[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    onDirtyChange(true);
  };

  const clearErrorFor = (field: CatalogFormField) => {
    setValidationError((prev) => (prev?.field === field ? null : prev));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateCargoCategorySequential(form, isCreate);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    await onSubmit({
      ...form,
      code: form.code.trim().toUpperCase(),
      nameAr: form.nameAr.trim(),
      nameEn: form.nameEn.trim(),
    });
  };

  const errorFor = (field: CatalogFormField) =>
    validationError?.field === field
      ? t(`catalogs:${validationError.messageKey}`)
      : null;

  return (
    <form
      id="cargo-category-form"
      noValidate
      onSubmit={(e) => void handleSubmit(e)}
      className="grid grid-cols-1 gap-4 md:grid-cols-2"
    >
      {isProtectedOther && (
        <div className="flex items-start gap-2.5 rounded-[12px] border border-warning-border bg-notice-soft p-3 text-[12.5px] font-semibold text-notice-strong md:col-span-2">
          <AppIcon name="lock" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('catalogs:drawer.protectedOtherNote')}</span>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="rounded-[12px] border border-danger-border bg-danger-soft p-3 text-[13px] font-semibold text-danger-strong md:col-span-2"
        >
          {serverError}
        </div>
      )}

      <FormFieldShell
        id="cargo-code"
        label={t('catalogs:fields.code')}
        hint={
          isCreate
            ? t('catalogs:fields.codeHint')
            : t('catalogs:drawer.immutableNote')
        }
        error={errorFor('code')}
      >
        <input
          id="cargo-code"
          type="text"
          dir="ltr"
          disabled={!isCreate}
          value={form.code}
          onFocus={() => clearErrorFor('code')}
          onChange={(e) => updateForm('code', e.target.value.toUpperCase())}
          placeholder="CHEMICALS"
          className={`admin-input px-3.5 font-mono text-[14px] ${
            !isCreate ? 'cursor-not-allowed bg-surface-subtle text-ink-muted' : ''
          } ${errorFor('code') ? 'admin-input--error' : ''}`}
        />
      </FormFieldShell>

      <FormFieldShell
        id="cargo-sort-order"
        label={t('catalogs:fields.sortOrder')}
        error={errorFor('sortOrder')}
      >
        <input
          id="cargo-sort-order"
          type="number"
          min={0}
          dir="ltr"
          value={form.sortOrder}
          onFocus={() => clearErrorFor('sortOrder')}
          onChange={(e) => updateForm('sortOrder', Number(e.target.value || 0))}
          className={`admin-input px-3.5 tabular-nums text-[14.5px] ${
            errorFor('sortOrder') ? 'admin-input--error' : ''
          }`}
        />
      </FormFieldShell>

      <FormFieldShell
        id="cargo-name-ar"
        label={t('catalogs:fields.nameAr')}
        error={errorFor('nameAr')}
      >
        <input
          id="cargo-name-ar"
          type="text"
          dir="rtl"
          value={form.nameAr}
          onFocus={() => clearErrorFor('nameAr')}
          onChange={(e) => updateForm('nameAr', e.target.value)}
          className={`admin-input px-3.5 text-[14.5px] ${
            errorFor('nameAr') ? 'admin-input--error' : ''
          }`}
        />
      </FormFieldShell>

      <FormFieldShell
        id="cargo-name-en"
        label={t('catalogs:fields.nameEn')}
        error={errorFor('nameEn')}
      >
        <input
          id="cargo-name-en"
          type="text"
          dir="ltr"
          value={form.nameEn}
          onFocus={() => clearErrorFor('nameEn')}
          onChange={(e) => updateForm('nameEn', e.target.value)}
          className={`admin-input px-3.5 text-[14.5px] ${
            errorFor('nameEn') ? 'admin-input--error' : ''
          }`}
        />
      </FormFieldShell>

      <div className="md:col-span-2">
        <CatalogIconPicker
          options={CARGO_ICON_OPTIONS}
          selectedKey={form.iconKey}
          iconError={errorFor('iconKey')}
          onFocusField={clearErrorFor}
          onSelectKey={(key) => updateForm('iconKey', key)}
        />
      </div>

      <div className="space-y-2.5 pt-1 md:col-span-2">
        <ToggleFieldRow
          id="cargo-visible-individual"
          label={t('catalogs:fields.visibleToIndividual')}
          hint={t('catalogs:fields.visibleToIndividualHint')}
          disabled={isProtectedOther}
          checked={form.visibleToIndividualShipper}
          onChange={(val) => updateForm('visibleToIndividualShipper', val)}
        />
        <ToggleFieldRow
          id="cargo-visible-commercial"
          label={t('catalogs:fields.visibleToCommercial')}
          hint={t('catalogs:fields.visibleToCommercialHint')}
          disabled={isProtectedOther}
          checked={form.visibleToCommercialShipper}
          onChange={(val) => updateForm('visibleToCommercialShipper', val)}
        />
        <ToggleFieldRow
          id="cargo-visible-partner"
          label={t('catalogs:fields.visibleToPartner')}
          hint={t('catalogs:fields.visibleToPartnerHint')}
          disabled={isProtectedOther}
          checked={form.visibleToTransportPartner}
          onChange={(val) => updateForm('visibleToTransportPartner', val)}
        />
        <ToggleFieldRow
          id="cargo-photo-required"
          label={t('catalogs:fields.isPhotoRequired')}
          checked={form.isPhotoRequired}
          onChange={(val) => updateForm('isPhotoRequired', val)}
        />
        <ToggleFieldRow
          id="cargo-hazardous"
          label={t('catalogs:fields.isRestrictedOrHazardous')}
          checked={form.isRestrictedOrHazardous}
          onChange={(val) => updateForm('isRestrictedOrHazardous', val)}
        />
      </div>

    </form>
  );
}
