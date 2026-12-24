import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
import { validateCurrencyForm } from '../schemas/currenciesValidation.ts';
import {
  formatCurrencyValue,
  isFinancialSensitiveChange,
  type CurrencyDto,
  type CurrencyFieldError,
  type CurrencyFormInput,
} from '../types/currencies.types.ts';

export interface CurrencyDrawerProps {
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

interface CurrencyDrawerBodyProps {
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

function CurrencyDrawerBody({
  editingCurrency,
  nextSortOrder,
  activeFreightCount,
  saving,
  serverError,
  onDirtyChange,
  onSubmit,
  onRequestClose,
}: CurrencyDrawerBodyProps) {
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

  const markDirty = () => {
    setFieldError(null);
    onDirtyChange(true);
  };

  const sensitiveChangeDetected = editingCurrency
    ? isFinancialSensitiveChange(editingCurrency, form)
    : false;

  const isLastFreightProtected = Boolean(
    editingCurrency &&
      editingCurrency.isActive &&
      editingCurrency.isAllowedForFreight &&
      activeFreightCount <= 1,
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = validateCurrencyForm(
      form,
      editingCurrency ?? undefined,
      activeFreightCount,
    );
    if (err) {
      setFieldError(err);
      return;
    }
    onSubmit(
      form,
      isCreate,
      sensitiveChangeDetected ? form.auditReason.trim() : undefined,
    );
  };

  const previewDecimals = Number(form.decimalPlaces) || 0;
  const previewSymbol = isArabic
    ? form.symbolAr.trim() || form.currencyCode || '—'
    : form.symbolEn.trim() || form.currencyCode || '—';

  const switchBlockingError =
    errFor('isActive') ?? errFor('isAllowedForFreight');

  return (
    <SlideOverDrawer
      open
      title={
        isCreate
          ? t('currencies:drawer.createTitle')
          : `${t('currencies:drawer.editTitle')} (${editingCurrency.currencyCode})`
      }
      closeAriaLabel={t('currencies:drawer.closeAria')}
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
            form="currency-drawer-form"
            disabled={saving}
            className="admin-btn-press inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
          >
            <AppIcon name="check" size="xs" />
            <span>
              {saving
                ? t('currencies:actions.saving')
                : t('common:actions.save')}
            </span>
          </button>
        </div>
      }
    >
      <form
        id="currency-drawer-form"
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

        <FormFieldShell
          id="cur-code"
          label={t('currencies:fields.currencyCode')}
          hint={
            isCreate
              ? t('currencies:fields.currencyCodeHint')
              : t('currencies:drawer.immutableCodeNote')
          }
          error={errFor('currencyCode')}
        >
          <input
            id="cur-code"
            name="currencyCode"
            type="text"
            dir="ltr"
            maxLength={3}
            disabled={!isCreate}
            placeholder="SAR"
            value={form.currencyCode}
            onChange={(e) => {
              markDirty();
              setForm((p) => ({
                ...p,
                currencyCode: e.target.value.toUpperCase(),
              }));
            }}
            className={`admin-input font-mono font-bold uppercase ${errFor('currencyCode') ? 'admin-input--error' : ''}`}
          />
        </FormFieldShell>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormFieldShell
            id="cur-name-ar"
            label={t('currencies:fields.nameAr')}
            error={errFor('nameAr')}
          >
            <input
              id="cur-name-ar"
              name="nameAr"
              type="text"
              dir="rtl"
              value={form.nameAr}
              onChange={(e) => {
                markDirty();
                setForm((p) => ({ ...p, nameAr: e.target.value }));
              }}
              className={`admin-input ${errFor('nameAr') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <FormFieldShell
            id="cur-name-en"
            label={t('currencies:fields.nameEn')}
            error={errFor('nameEn')}
          >
            <input
              id="cur-name-en"
              name="nameEn"
              type="text"
              dir="ltr"
              value={form.nameEn}
              onChange={(e) => {
                markDirty();
                setForm((p) => ({ ...p, nameEn: e.target.value }));
              }}
              className={`admin-input ${errFor('nameEn') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormFieldShell
            id="cur-symbol-ar"
            label={t('currencies:fields.symbolAr')}
            error={errFor('symbolAr')}
          >
            <input
              id="cur-symbol-ar"
              name="symbolAr"
              type="text"
              dir="rtl"
              placeholder={t('currencies:form.symbolArPlaceholder')}
              value={form.symbolAr}
              onChange={(e) => {
                markDirty();
                setForm((p) => ({ ...p, symbolAr: e.target.value }));
              }}
              className={`admin-input ${errFor('symbolAr') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <FormFieldShell
            id="cur-symbol-en"
            label={t('currencies:fields.symbolEn')}
            error={errFor('symbolEn')}
          >
            <input
              id="cur-symbol-en"
              name="symbolEn"
              type="text"
              dir="ltr"
              placeholder="SAR"
              value={form.symbolEn}
              onChange={(e) => {
                markDirty();
                setForm((p) => ({ ...p, symbolEn: e.target.value }));
              }}
              className={`admin-input ${errFor('symbolEn') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>
        </div>

        {/* Immutable decimal places after creation */}
        <FormFieldShell
          id="cur-decimals"
          label={t('currencies:fields.decimalPlaces')}
          hint={
            isCreate
              ? t('currencies:fields.decimalPlacesHint')
              : t('currencies:drawer.immutableDecimalsNote')
          }
          error={errFor('decimalPlaces')}
        >
          <SearchableSelect
            id="cur-decimals"
            name="decimalPlaces"
            disabled={!isCreate}
            value={form.decimalPlaces}
            onValueChange={(value) => {
              markDirty();
              setForm((p) => ({ ...p, decimalPlaces: value }));
            }}
            className={`admin-input ${errFor('decimalPlaces') ? 'admin-input--error' : ''}`}
          >
            <option value="0">{t('currencies:fields.decimalOption0')}</option>
            <option value="1">{t('currencies:fields.decimalOption1')}</option>
            <option value="2">{t('currencies:fields.decimalOption2')}</option>
            <option value="3">{t('currencies:fields.decimalOption3')}</option>
            <option value="4">{t('currencies:fields.decimalOption4')}</option>
          </SearchableSelect>
        </FormFieldShell>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormFieldShell
            id="cur-min-freight"
            label={t('currencies:fields.minFreightAmount')}
            error={errFor('minFreightAmount')}
          >
            <input
              id="cur-min-freight"
              name="minFreightAmount"
              type="number"
              min="0.01"
              step={previewDecimals === 0 ? '1' : '0.01'}
              dir="ltr"
              value={form.minFreightAmount}
              onChange={(e) => {
                markDirty();
                setForm((p) => ({ ...p, minFreightAmount: e.target.value }));
              }}
              className={`admin-input font-mono font-bold ${errFor('minFreightAmount') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>

          <FormFieldShell
            id="cur-min-topup"
            label={t('currencies:fields.minTopupAmount')}
            error={errFor('minTopupAmount')}
          >
            <input
              id="cur-min-topup"
              name="minTopupAmount"
              type="number"
              min="0.01"
              step={previewDecimals === 0 ? '1' : '0.01'}
              dir="ltr"
              value={form.minTopupAmount}
              onChange={(e) => {
                markDirty();
                setForm((p) => ({ ...p, minTopupAmount: e.target.value }));
              }}
              className={`admin-input font-mono font-bold ${errFor('minTopupAmount') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>
        </div>

        {/* Live Formatting Preview Card */}
        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
          <p className="text-[12px] font-bold text-ink-secondary">
            {t('currencies:drawer.previewTitle')}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-3 text-[13px]">
            <div className="rounded-[10px] border border-line-subtle bg-surface px-3 py-2">
              <span className="block text-[11px] text-ink-muted">
                {t('currencies:columns.minFreight')}
              </span>
              <span className="mt-0.5 block font-mono font-bold text-ink tabular-nums">
                {formatCurrencyValue(
                  Number(form.minFreightAmount) || 0,
                  previewDecimals,
                  previewSymbol,
                )}
              </span>
            </div>
            <div className="rounded-[10px] border border-line-subtle bg-surface px-3 py-2">
              <span className="block text-[11px] text-ink-muted">
                {t('currencies:columns.minTopup')}
              </span>
              <span className="mt-0.5 block font-mono font-bold text-ink tabular-nums">
                {formatCurrencyValue(
                  Number(form.minTopupAmount) || 0,
                  previewDecimals,
                  previewSymbol,
                )}
              </span>
            </div>
          </div>
        </div>

        <ToggleFieldRow
          id="cur-allow-freight"
          label={t('currencies:fields.isAllowedForFreight')}
          hint={t('currencies:fields.isAllowedForFreightHint')}
          checked={form.isAllowedForFreight}
          disabled={isLastFreightProtected}
          onChange={(next) => {
            markDirty();
            setForm((p) => ({ ...p, isAllowedForFreight: next }));
          }}
        />

        <ToggleFieldRow
          id="cur-allow-cargo"
          label={t('currencies:fields.isAllowedForCargoValue')}
          hint={t('currencies:fields.isAllowedForCargoValueHint')}
          checked={form.isAllowedForCargoValue}
          onChange={(next) => {
            markDirty();
            setForm((p) => ({ ...p, isAllowedForCargoValue: next }));
          }}
        />

        <FormFieldShell
          id="cur-sort-order"
          label={t('currencies:fields.sortOrder')}
          error={errFor('sortOrder')}
        >
          <input
            id="cur-sort-order"
            name="sortOrder"
            type="number"
            min="0"
            step="1"
            dir="ltr"
            value={form.sortOrder}
            onChange={(e) => {
              markDirty();
              setForm((p) => ({ ...p, sortOrder: Number(e.target.value) }));
            }}
            className={`admin-input font-mono ${errFor('sortOrder') ? 'admin-input--error' : ''}`}
          />
        </FormFieldShell>

        <ToggleFieldRow
          id="cur-is-active"
          label={t('currencies:fields.isActive')}
          hint={t('currencies:fields.isActiveHint')}
          checked={form.isActive}
          disabled={isLastFreightProtected}
          onChange={(next) => {
            markDirty();
            setForm((p) => ({ ...p, isActive: next }));
          }}
        />

        {switchBlockingError && (
          <div
            role="alert"
            className="flex items-center gap-1.5 rounded-[10px] border border-danger-border bg-danger-soft px-3 py-2 text-[12.5px] font-semibold text-danger-strong"
          >
            <AppIcon name="alertTriangle" size="xs" />
            <span>{switchBlockingError}</span>
          </div>
        )}

        {/* Smart Financial Audit Box: shown ONLY on edit when financial limits/status changed */}
        {sensitiveChangeDetected && (
          <div className="space-y-2.5 rounded-[12px] border border-warning-border bg-notice-soft p-3.5">
            <div className="flex items-start gap-2 text-warning-strong">
              <AppIcon name="shieldWarning" size="sm" />
              <div>
                <p className="text-[13px] font-bold">
                  {t('currencies:drawer.auditBoxTitle')}
                </p>
                <p className="mt-0.5 text-[12px]">
                  {t('currencies:drawer.auditBoxSubtitle')}
                </p>
              </div>
            </div>

            <FormFieldShell
              id="cur-audit-reason"
              label={t('currencies:fields.auditReason')}
              error={errFor('auditReason')}
            >
              <textarea
                id="cur-audit-reason"
                name="auditReason"
                rows={2}
                value={form.auditReason}
                placeholder={t('currencies:fields.auditReasonPlaceholder')}
                onChange={(e) => {
                  markDirty();
                  setForm((p) => ({ ...p, auditReason: e.target.value }));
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

/** Key-mounted currency drawer enforcing immutable code & decimalPlaces + conditional audit reason. */
export function CurrencyDrawer(props: CurrencyDrawerProps) {
  if (!props.open) {
    return null;
  }

  return (
    <CurrencyDrawerBody
      key={
        props.editingCurrency
          ? props.editingCurrency.currencyCode
          : 'create-currency'
      }
      editingCurrency={props.editingCurrency}
      nextSortOrder={props.nextSortOrder}
      activeFreightCount={props.activeFreightCount}
      saving={props.saving}
      serverError={props.serverError}
      onDirtyChange={props.onDirtyChange}
      onSubmit={props.onSubmit}
      onRequestClose={props.onRequestClose}
    />
  );
}
