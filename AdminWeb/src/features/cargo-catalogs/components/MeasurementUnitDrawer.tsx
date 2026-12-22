import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import {
  type CatalogFormField,
  type SequentialValidationError,
  validateMeasurementUnitSequential,
} from '../schemas/cargoCatalogValidation.ts';
import type {
  MeasurementUnitCategory,
  MeasurementUnitDto,
  MeasurementUnitFormInput,
} from '../types/cargoCatalogs.types.ts';
import { FormFieldShell, ToggleFieldRow } from '../../../shared/components/form/FormFieldShell.tsx';

export interface MeasurementUnitDrawerProps {
  open: boolean;
  editingItem: MeasurementUnitDto | null;
  nextSortOrder: number;
  submitting: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onSubmit: (payload: MeasurementUnitFormInput) => Promise<void>;
}

function toInitialForm(
  item: MeasurementUnitDto | null,
  nextSortOrder: number,
): MeasurementUnitFormInput {
  if (!item) {
    return {
      code: '',
      nameAr: '',
      nameEn: '',
      symbolAr: '',
      symbolEn: '',
      unitCategory: 'Weight',
      conversionFactorToBase: '1',
      visibleToIndividualShipper: true,
      sortOrder: nextSortOrder,
    };
  }
  return {
    code: item.code,
    nameAr: item.nameAr,
    nameEn: item.nameEn,
    symbolAr: item.symbolAr,
    symbolEn: item.symbolEn,
    unitCategory: item.unitCategory,
    conversionFactorToBase: String(item.conversionFactorToBase),
    visibleToIndividualShipper: item.visibleToIndividualShipper,
    sortOrder: item.sortOrder,
  };
}

export function MeasurementUnitDrawer({
  open,
  editingItem,
  nextSortOrder,
  submitting,
  serverError,
  onDirtyChange,
  onClose,
  onSubmit,
}: MeasurementUnitDrawerProps) {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const isCreate = editingItem === null;
  const isEn = i18n.language.startsWith('en');
  const displayName = editingItem
    ? isEn
      ? editingItem.nameEn
      : editingItem.nameAr
    : '';

  return (
    <CenteredModal
      open={open}
      size="lg"
      title={
        isCreate
          ? t('catalogs:drawer.createUnitTitle')
          : t('catalogs:drawer.editUnitTitle', { name: displayName })
      }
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
            form="measurement-unit-form"
            disabled={submitting}
            className="admin-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] bg-primary px-5 text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCreate ? t('common:actions.create') : t('common:actions.save')}
          </button>
        </div>
      }
    >
      {open && (
        <MeasurementUnitFormBody
          key={editingItem?.unitId ?? `create-${nextSortOrder}`}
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

function MeasurementUnitFormBody({
  editingItem,
  nextSortOrder,
  serverError,
  onDirtyChange,
  onSubmit,
}: Pick<
  MeasurementUnitDrawerProps,
  'editingItem' | 'nextSortOrder' | 'serverError' | 'onDirtyChange' | 'onSubmit'
>) {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const isCreate = editingItem === null;
  const isProtectedBaseUnit =
    editingItem?.code === 'KG' || editingItem?.code === 'CBM';

  const [form, setForm] = useState<MeasurementUnitFormInput>(() =>
    toInitialForm(editingItem, nextSortOrder),
  );
  const [validationError, setValidationError] =
    useState<SequentialValidationError | null>(null);

  const updateForm = <K extends keyof MeasurementUnitFormInput>(
    key: K,
    value: MeasurementUnitFormInput[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    onDirtyChange(true);
  };

  const clearErrorFor = (field: CatalogFormField) => {
    setValidationError((prev) => (prev?.field === field ? null : prev));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateMeasurementUnitSequential(form, isCreate);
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
      symbolAr: form.symbolAr.trim(),
      symbolEn: form.symbolEn.trim(),
    });
  };

  const isEn = i18n.language.startsWith('en');
  const equationUnitLabel =
    (isEn ? form.nameEn.trim() : form.nameAr.trim()) ||
    t('catalogs:fields.unitNamePlaceholder');

  const errorFor = (field: CatalogFormField) =>
    validationError?.field === field
      ? t(`catalogs:${validationError.messageKey}`)
      : null;

  return (
    <form
      id="measurement-unit-form"
      noValidate
      onSubmit={(e) => void handleSubmit(e)}
      className="grid grid-cols-1 gap-4 md:grid-cols-2"
    >
      {isProtectedBaseUnit && (
        <div className="flex items-start gap-2.5 rounded-[12px] border border-warning-border bg-notice-soft p-3 text-[12.5px] font-semibold text-notice-strong md:col-span-2">
          <AppIcon name="lock" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('catalogs:drawer.protectedBaseUnitNote')}</span>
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
        id="unit-code"
        label={t('catalogs:fields.code')}
        hint={
          isCreate
            ? t('catalogs:fields.codeHint')
            : t('catalogs:drawer.immutableNote')
        }
        error={errorFor('code')}
      >
        <input
          id="unit-code"
          type="text"
          dir="ltr"
          disabled={!isCreate}
          value={form.code}
          onFocus={() => clearErrorFor('code')}
          onChange={(e) => updateForm('code', e.target.value.toUpperCase())}
          placeholder="TON"
          className={`admin-input px-3.5 font-mono text-[14px] ${
            !isCreate ? 'cursor-not-allowed bg-surface-subtle text-ink-muted' : ''
          } ${errorFor('code') ? 'admin-input--error' : ''}`}
        />
      </FormFieldShell>

      <FormFieldShell id="unit-category" label={t('catalogs:fields.unitCategory')}>
        <SearchableSelect
          id="unit-category"
          disabled={!isCreate}
          value={form.unitCategory}
          onValueChange={(value) =>
            updateForm('unitCategory', value as MeasurementUnitCategory)
          }
          className={`admin-input px-3.5 text-[14px] font-semibold ${
            !isCreate ? 'cursor-not-allowed bg-surface-subtle text-ink-muted' : ''
          }`}
        >
          <option value="Weight">{t('catalogs:fields.weightOption')}</option>
          <option value="Volume">{t('catalogs:fields.volumeOption')}</option>
        </SearchableSelect>
      </FormFieldShell>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:col-span-2">
        <FormFieldShell
          id="unit-name-ar"
          label={t('catalogs:fields.nameAr')}
          error={errorFor('nameAr')}
        >
          <input
            id="unit-name-ar"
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
          id="unit-name-en"
          label={t('catalogs:fields.nameEn')}
          error={errorFor('nameEn')}
        >
          <input
            id="unit-name-en"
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

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:col-span-2">
        <FormFieldShell
          id="unit-symbol-ar"
          label={t('catalogs:fields.symbolAr')}
          error={errorFor('symbolAr')}
        >
          <input
            id="unit-symbol-ar"
            type="text"
            dir="rtl"
            value={form.symbolAr}
            onFocus={() => clearErrorFor('symbolAr')}
            onChange={(e) => updateForm('symbolAr', e.target.value)}
            className={`admin-input px-3.5 text-[14.5px] ${
              errorFor('symbolAr') ? 'admin-input--error' : ''
            }`}
          />
        </FormFieldShell>

        <FormFieldShell
          id="unit-symbol-en"
          label={t('catalogs:fields.symbolEn')}
          error={errorFor('symbolEn')}
        >
          <input
            id="unit-symbol-en"
            type="text"
            dir="ltr"
            value={form.symbolEn}
            onFocus={() => clearErrorFor('symbolEn')}
            onChange={(e) => updateForm('symbolEn', e.target.value)}
            className={`admin-input px-3.5 text-[14.5px] ${
              errorFor('symbolEn') ? 'admin-input--error' : ''
            }`}
          />
        </FormFieldShell>
      </div>

      <div className="rounded-[14px] border border-primary-border bg-primary-soft/60 p-3.5 md:col-span-2">
        <FormFieldShell
          id="unit-conversion-factor"
          label={t('catalogs:fields.conversionEquationLabel')}
          error={errorFor('conversionFactorToBase')}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13.5px] font-bold text-ink">
              1 {equationUnitLabel} =
            </span>
            <div className="relative min-w-[140px] flex-1">
              <input
                id="unit-conversion-factor"
                type="number"
                step="0.000001"
                min="0.000001"
                dir="ltr"
                disabled={isProtectedBaseUnit}
                value={form.conversionFactorToBase}
                onFocus={() => clearErrorFor('conversionFactorToBase')}
                onChange={(e) =>
                  updateForm('conversionFactorToBase', e.target.value)
                }
                className={`admin-input px-3 pe-16 tabular-nums text-[14.5px] font-bold ${
                  isProtectedBaseUnit
                    ? 'cursor-not-allowed bg-surface-subtle text-ink-muted'
                    : ''
                } ${
                  errorFor('conversionFactorToBase')
                    ? 'admin-input--error'
                    : ''
                }`}
              />
              <span
                dir="ltr"
                className="pointer-events-none absolute inset-y-0 end-2.5 flex items-center text-[12px] font-bold text-primary-text"
              >
                {t(form.unitCategory === 'Weight' ? 'catalogs:fields.baseWeightUnit' : 'catalogs:fields.baseVolumeUnit')}
              </span>
            </div>
          </div>
          <p className="mt-1.5 text-[12px] font-medium text-ink-secondary">
            {form.unitCategory === 'Weight'
              ? t('catalogs:fields.conversionEquationWeight', {
                  unit: equationUnitLabel,
                  input: form.conversionFactorToBase || '?',
                })
              : t('catalogs:fields.conversionEquationVolume', {
                  unit: equationUnitLabel,
                  input: form.conversionFactorToBase || '?',
                })}
          </p>
        </FormFieldShell>
      </div>

      <div className="md:col-span-2">
        <ToggleFieldRow
          id="unit-visible-individual"
          label={t('catalogs:fields.visibleToIndividual')}
          hint={t('catalogs:fields.visibleToIndividualHint')}
          checked={form.visibleToIndividualShipper}
          onChange={(val) => updateForm('visibleToIndividualShipper', val)}
        />
      </div>

      <FormFieldShell
        id="unit-sort-order"
        label={t('catalogs:fields.sortOrder')}
        error={errorFor('sortOrder')}
      >
        <input
          id="unit-sort-order"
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
