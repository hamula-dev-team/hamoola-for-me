import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import {
  type CatalogFormField,
  type SequentialValidationError,
  validatePackagingOrDocumentSequential,
} from '../schemas/cargoCatalogValidation.ts';
import {
  type DocumentTypeDto,
  PACKAGING_ICON_OPTIONS,
  type PackagingOrDocumentFormInput,
  type PackagingUnitDto,
} from '../types/cargoCatalogs.types.ts';
import { CatalogIconPicker } from './CatalogIconPicker.tsx';
import { FormFieldShell, ToggleFieldRow } from '../../../shared/components/form/FormFieldShell.tsx';

export interface PackagingDocumentDrawerProps {
  mode: 'packaging' | 'documents';
  open: boolean;
  editingItem: PackagingUnitDto | DocumentTypeDto | null;
  nextSortOrder: number;
  submitting: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onSubmit: (payload: PackagingOrDocumentFormInput) => Promise<void>;
}

function isPackagingItem(
  item: PackagingUnitDto | DocumentTypeDto,
): item is PackagingUnitDto {
  return 'packagingUnitId' in item;
}

function toInitialForm(
  item: PackagingUnitDto | DocumentTypeDto | null,
  nextSortOrder: number,
): PackagingOrDocumentFormInput {
  if (!item) {
    return {
      code: '',
      nameAr: '',
      nameEn: '',
      iconKey: 'pkg_carton',
      visibleToIndividualShipper: true,
      sortOrder: nextSortOrder,
    };
  }
  return {
    code: item.code,
    nameAr: item.nameAr,
    nameEn: item.nameEn,
    iconKey: isPackagingItem(item) ? item.iconKey : 'pkg_carton',
    visibleToIndividualShipper: item.visibleToIndividualShipper,
    sortOrder: item.sortOrder,
  };
}

/** Shared Create/Edit drawer handling both PackagingUnits and DocumentTypes uniformly. */
export function PackagingDocumentDrawer({
  mode,
  open,
  editingItem,
  nextSortOrder,
  submitting,
  serverError,
  onDirtyChange,
  onClose,
  onSubmit,
}: PackagingDocumentDrawerProps) {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const isCreate = editingItem === null;

  const displayName = editingItem
    ? i18n.language.startsWith('en')
      ? editingItem.nameEn
      : editingItem.nameAr
    : '';

  const title =
    mode === 'packaging'
      ? isCreate
        ? t('catalogs:drawer.createPackagingTitle')
        : t('catalogs:drawer.editPackagingTitle', { name: displayName })
      : isCreate
        ? t('catalogs:drawer.createDocumentTitle')
        : t('catalogs:drawer.editDocumentTitle', { name: displayName });

  const itemId = editingItem
    ? isPackagingItem(editingItem)
      ? editingItem.packagingUnitId
      : editingItem.documentTypeId
    : `create-${mode}-${nextSortOrder}`;

  return (
    <CenteredModal
      open={open}
      size="lg"
      title={title}
      closeAriaLabel={t('catalogs:drawer.closeAria')}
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
            form="packaging-document-form"
            disabled={submitting}
            className="admin-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] bg-primary px-5 text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCreate ? t('common:actions.create') : t('common:actions.save')}
          </button>
        </div>
      }
    >
      {open && (
        <PackagingDocumentFormBody
          key={itemId}
          mode={mode}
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

function PackagingDocumentFormBody({
  mode,
  editingItem,
  nextSortOrder,
  serverError,
  onDirtyChange,
  onSubmit,
}: Pick<
  PackagingDocumentDrawerProps,
  | 'mode'
  | 'editingItem'
  | 'nextSortOrder'
  | 'serverError'
  | 'onDirtyChange'
  | 'onSubmit'
>) {
  const { t } = useTranslation(['catalogs', 'common']);
  const isCreate = editingItem === null;
  const requireIcon = mode === 'packaging';
  const isProtectedOther = Boolean(editingItem?.requiresCustomDescription);

  const [form, setForm] = useState<PackagingOrDocumentFormInput>(() =>
    toInitialForm(editingItem, nextSortOrder),
  );
  const [validationError, setValidationError] =
    useState<SequentialValidationError | null>(null);

  const updateForm = <K extends keyof PackagingOrDocumentFormInput>(
    key: K,
    value: PackagingOrDocumentFormInput[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    onDirtyChange(true);
  };

  const clearErrorFor = (field: CatalogFormField) => {
    setValidationError((prev) => (prev?.field === field ? null : prev));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validatePackagingOrDocumentSequential(form, {
      isCreate,
      requireIcon,
    });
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
      id="packaging-document-form"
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
        id="pkgdoc-code"
        label={t('catalogs:fields.code')}
        hint={
          isCreate
            ? t('catalogs:fields.codeHint')
            : t('catalogs:drawer.immutableNote')
        }
        error={errorFor('code')}
      >
        <input
          id="pkgdoc-code"
          type="text"
          dir="ltr"
          disabled={!isCreate}
          value={form.code}
          onFocus={() => clearErrorFor('code')}
          onChange={(e) => updateForm('code', e.target.value.toUpperCase())}
          placeholder={mode === 'packaging' ? 'PALLET' : 'TRANSIT_PERMIT'}
          className={`admin-input px-3.5 font-mono text-[14px] ${
            !isCreate ? 'cursor-not-allowed bg-surface-subtle text-ink-muted' : ''
          } ${errorFor('code') ? 'admin-input--error' : ''}`}
        />
      </FormFieldShell>

      <div className="md:col-span-2 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <FormFieldShell
          id="pkgdoc-name-ar"
          label={t('catalogs:fields.nameAr')}
          error={errorFor('nameAr')}
        >
          <input
            id="pkgdoc-name-ar"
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
          id="pkgdoc-name-en"
          label={t('catalogs:fields.nameEn')}
          error={errorFor('nameEn')}
        >
          <input
            id="pkgdoc-name-en"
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
      </div>

      {requireIcon && (
        <div className="md:col-span-2">
          <CatalogIconPicker
            options={PACKAGING_ICON_OPTIONS}
            selectedKey={form.iconKey}
            iconError={errorFor('iconKey')}
            onFocusField={clearErrorFor}
            onSelectKey={(key) => updateForm('iconKey', key)}
          />
        </div>
      )}

      <div className="md:col-span-2">
        <ToggleFieldRow
          id="pkgdoc-visible-individual"
          label={t('catalogs:fields.visibleToIndividual')}
          hint={t('catalogs:fields.visibleToIndividualHint')}
          disabled={isProtectedOther}
          checked={form.visibleToIndividualShipper}
          onChange={(val) => updateForm('visibleToIndividualShipper', val)}
        />
      </div>

      <FormFieldShell
        id="pkgdoc-sort-order"
        label={t('catalogs:fields.sortOrder')}
        error={errorFor('sortOrder')}
      >
        <input
          id="pkgdoc-sort-order"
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
    </form>
  );
}
