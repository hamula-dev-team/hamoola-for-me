import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { validateCurrencyForm } from '../schemas/currenciesValidation.ts';
import {
  formatCurrencyValue,
  isFinancialSensitiveChange,
  type CurrencyDto,
  type CurrencyFieldError,
  type CurrencyFormInput,
} from '../types/currencies.types.ts';

export interface CurrencyFormModalProps {
  open: boolean;
  editingCurrency: CurrencyDto | null;
  nextSortOrder: number;
  activeFreightCount: number;
  saving: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onSubmit: (
    input: CurrencyFormInput,
    isCreate: boolean,
    auditReason?: string,
  ) => void;
  onRequestClose: () => void;
}

function CurrencyFormModalBody({
  editingCurrency,
  nextSortOrder,
  activeFreightCount,
  saving,
  serverError,
  onDirtyChange,
  onSubmit,
  onRequestClose,
}: Omit<CurrencyFormModalProps, 'open'>) {
  const { t, i18n } = useTranslation(['currencies', 'common']);
  const isArabic = i18n.language === 'ar';
  const isCreate = !editingCurrency;

  const [form, setForm] = useState<CurrencyFormInput>(() => {
    if (editingCurrency) {
      return {
        currencyCode: editingCurrency.currencyCode,
        nameAr: editingCurrency.nameAr,
        nameEn: editingCurrency.nameEn,
        symbolAr: editingCurrency.symbolAr,
        symbolEn: editingCurrency.symbolEn,
        decimalPlaces: String(editingCurrency.decimalPlaces),
        minFreightAmount: String(editingCurrency.minFreightAmount),
        minTopupAmount: String(editingCurrency.minTopupAmount),
        isAllowedForFreight: editingCurrency.isAllowedForFreight,
        isAllowedForCargoValue: editingCurrency.isAllowedForCargoValue,
        auditReason: '',
        sortOrder: editingCurrency.sortOrder,
        isActive: editingCurrency.isActive,
        rowVersion: editingCurrency.rowVersion ?? '',
      };
    }
    return {
      currencyCode: '',
      nameAr: '',
      nameEn: '',
      symbolAr: '',
      symbolEn: '',
      decimalPlaces: '2',
      minFreightAmount: '1',
      minTopupAmount: '1',
      isAllowedForFreight: true,
      isAllowedForCargoValue: true,
      auditReason: '',
      sortOrder: nextSortOrder,
      isActive: true,
    };
  });
  const [fieldError, setFieldError] = useState<CurrencyFieldError | null>(null);

  const errFor = (field: string): string | null =>
    fieldError && fieldError.field === field
      ? t(`currencies:${fieldError.messageKey}`)
      : null;

  const patch = (next: Partial<CurrencyFormInput>) => {
    setFieldError(null);
    onDirtyChange(true);
    setForm((prev) => ({ ...prev, ...next }));
  };

  const sensitiveChanged = editingCurrency
    ? isFinancialSensitiveChange(editingCurrency, form)
    : false;
  const isLastFreightProtected = Boolean(
    editingCurrency &&
      editingCurrency.isActive &&
      editingCurrency.isAllowedForFreight &&
      activeFreightCount <= 1,
  );

  const previewAmount = formatCurrencyValue(
    Number(form.minFreightAmount) || 0,
    Number(form.decimalPlaces) || 0,
    (isArabic ? form.symbolAr : form.symbolEn) || form.currencyCode || '—',
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = validateCurrencyForm(form, editingCurrency ?? undefined, activeFreightCount);
    if (err) {
      setFieldError(err);
      return;
    }
    onSubmit(
      form,
      isCreate,
      sensitiveChanged ? form.auditReason.trim() : undefined,
    );
  };

  const title = isCreate
    ? t('currencies:drawer.createTitle')
    : `${t('currencies:drawer.editTitle', { code: editingCurrency.currencyCode })}`;

  return (
    <CenteredModal
      open
      size="lg"
      title={title}
      subtitle={editingCurrency ? (isArabic ? editingCurrency.nameAr : editingCurrency.nameEn) : undefined}
      closeAriaLabel={t('currencies:drawer.closeAria')}
      onClose={onRequestClose}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={onRequestClose}
            className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-5 text-[13px] font-semibold text-ink-body transition hover:bg-surface-subtle disabled:opacity-60"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="currency-modal-form"
            disabled={saving}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-6 text-[13px] font-bold text-on-accent shadow-xs hover:bg-primary-hover disabled:opacity-60"
          >
            <AppIcon name="save" size="xs" />
            <span>{saving ? t('currencies:actions.saving') : t('common:actions.save')}</span>
          </button>
        </div>
      }
    >
      <form
        id="currency-modal-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-3.5"
      >
        {serverError && (
          <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-subtle px-3.5 py-2 text-[12.5px] font-semibold text-danger-strong">
            {serverError}
          </div>
        )}

        {/* Balanced 3-Column Rectangular Grid — Zero Scroll on Desktop */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FormFieldShell id="cur-code" label={t('currencies:fields.currencyCode')} error={errFor('currencyCode')}>
            <input
              id="cur-code"
              type="text"
              dir="ltr"
              maxLength={3}
              disabled={!isCreate}
              placeholder="SAR"
              value={form.currencyCode}
              onChange={(e) => patch({ currencyCode: e.target.value.toUpperCase() })}
              className={`admin-input min-h-[42px] font-mono ${errFor('currencyCode') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <FormFieldShell id="cur-name-ar" label={t('currencies:fields.nameAr')} error={errFor('nameAr')}>
            <input
              id="cur-name-ar"
              type="text"
              dir="rtl"
              value={form.nameAr}
              onChange={(e) => patch({ nameAr: e.target.value })}
              className={`admin-input min-h-[42px] ${errFor('nameAr') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <FormFieldShell id="cur-name-en" label={t('currencies:fields.nameEn')} error={errFor('nameEn')}>
            <input
              id="cur-name-en"
              type="text"
              dir="ltr"
              value={form.nameEn}
              onChange={(e) => patch({ nameEn: e.target.value })}
              className={`admin-input min-h-[42px] ${errFor('nameEn') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <FormFieldShell id="cur-sym-ar" label={t('currencies:fields.symbolAr')} error={errFor('symbolAr')}>
            <input
              id="cur-sym-ar"
              type="text"
              dir="rtl"
              placeholder={t('currencies:fields.symbolArPlaceholder')}
              value={form.symbolAr}
              onChange={(e) => patch({ symbolAr: e.target.value })}
              className={`admin-input min-h-[42px] ${errFor('symbolAr') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <FormFieldShell id="cur-sym-en" label={t('currencies:fields.symbolEn')} error={errFor('symbolEn')}>
            <input
              id="cur-sym-en"
              type="text"
              dir="ltr"
              value={form.symbolEn}
              onChange={(e) => patch({ symbolEn: e.target.value })}
              className={`admin-input min-h-[42px] ${errFor('symbolEn') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <FormFieldShell id="cur-decimals" label={t('currencies:fields.decimalPlaces')} error={errFor('decimalPlaces')}>
            <SearchableSelect
              id="cur-decimals"
              disabled={!isCreate}
              value={form.decimalPlaces}
              onValueChange={(v) => patch({ decimalPlaces: v })}
              className={`admin-input min-h-[42px] ${errFor('decimalPlaces') ? 'admin-input--error' : ''}`}
            >
              {[0, 1, 2, 3, 4].map((d) => (
                <option key={d} value={String(d)}>
                  {t(`currencies:fields.decimalOption${d}`)}
                </option>
              ))}
            </SearchableSelect>
          </FormFieldShell>

          <FormFieldShell id="cur-min-freight" label={t('currencies:fields.minFreightAmount')} error={errFor('minFreightAmount')}>
            <input
              id="cur-min-freight"
              type="number"
              min="0.01"
              step="any"
              dir="ltr"
              value={form.minFreightAmount}
              onChange={(e) => patch({ minFreightAmount: e.target.value })}
              className={`admin-input min-h-[42px] font-mono ${errFor('minFreightAmount') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <FormFieldShell id="cur-min-topup" label={t('currencies:fields.minTopupAmount')} error={errFor('minTopupAmount')}>
            <input
              id="cur-min-topup"
              type="number"
              min="0.01"
              step="any"
              dir="ltr"
              value={form.minTopupAmount}
              onChange={(e) => patch({ minTopupAmount: e.target.value })}
              className={`admin-input min-h-[42px] font-mono ${errFor('minTopupAmount') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <FormFieldShell id="cur-sort" label={t('currencies:fields.sortOrder')} error={errFor('sortOrder')}>
            <input
              id="cur-sort"
              type="number"
              min="0"
              step="1"
              dir="ltr"
              value={form.sortOrder}
              onChange={(e) => patch({ sortOrder: Number(e.target.value) })}
              className={`admin-input min-h-[42px] font-mono ${errFor('sortOrder') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>
        </div>

        {/* Scope Toggles + Compact Live Formatting Preview */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <ToggleFieldRow
            id="cur-freight"
            label={t('currencies:fields.isAllowedForFreight')}
            checked={form.isAllowedForFreight}
            disabled={isLastFreightProtected}
            onChange={(next) => patch({ isAllowedForFreight: next })}
          />
          <ToggleFieldRow
            id="cur-cargo"
            label={t('currencies:fields.isAllowedForCargoValue')}
            checked={form.isAllowedForCargoValue}
            onChange={(next) => patch({ isAllowedForCargoValue: next })}
          />
          <ToggleFieldRow
            id="cur-active"
            label={t('currencies:fields.isActive')}
            checked={form.isActive}
            disabled={isLastFreightProtected}
            onChange={(next) => patch({ isActive: next })}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-primary-border bg-primary-soft px-4 py-2.5 text-[12.5px]">
          <span className="font-bold text-primary-text">
            {t('currencies:drawer.previewTitle')}
          </span>
          <span dir="ltr" className="font-mono text-[14.5px] font-extrabold text-ink tabular-nums">
            {previewAmount}
          </span>
        </div>

        {sensitiveChanged && (
          <div className="rounded-[12px] border border-warning-border bg-notice-soft p-3">
            <FormFieldShell id="cur-audit" label={t('currencies:fields.auditReason')} error={errFor('auditReason')}>
              <input
                id="cur-audit"
                type="text"
                placeholder={t('currencies:fields.auditReasonPlaceholder')}
                value={form.auditReason}
                onChange={(e) => patch({ auditReason: e.target.value })}
                className={`admin-input min-h-[40px] bg-surface ${errFor('auditReason') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>
          </div>
        )}
      </form>
    </CenteredModal>
  );
}

/** Centered wide modal dialog (Rule 11 compliant, zero scroll on desktop) replacing CurrencyDrawer. */
export function CurrencyFormModal(props: CurrencyFormModalProps) {
  if (!props.open) return null;
  const key = props.editingCurrency ? `cur-${props.editingCurrency.currencyCode}` : 'cur-new';
  return <CurrencyFormModalBody key={key} {...props} />;
}
