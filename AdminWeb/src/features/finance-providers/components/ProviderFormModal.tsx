import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { validateProviderForm } from '../schemas/providersValidation.ts';
import type {
  CountryOption,
  CurrencyOption,
  FinancialProviderDto,
  ProviderCategory,
  ProviderFormInput,
  ProvidersFieldError,
} from '../types/providers.types.ts';
import { PaymentIconPicker } from './PaymentIconPicker.tsx';
import { ProviderBrandBadge } from './ProviderBrandBadge.tsx';

export interface ProviderFormModalProps {
  open: boolean;
  editingProvider?: FinancialProviderDto;
  currencyOptions: readonly CurrencyOption[];
  countryOptions: readonly CountryOption[];
  nextSortOrder: number;
  saving: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onSubmit: (id: string | undefined, input: ProviderFormInput) => void;
  onClose: () => void;
}

const PROVIDER_CATEGORIES: readonly ProviderCategory[] = [
  'Bank',
  'MobileEWallet',
  'PaymentGateway',
  'RemittanceNetwork',
] as const;

function ProviderFormModalBody({
  editingProvider,
  currencyOptions,
  countryOptions,
  nextSortOrder,
  saving,
  serverError,
  onDirtyChange,
  onSubmit,
  onClose,
}: Omit<ProviderFormModalProps, 'open'>) {
  const { t, i18n } = useTranslation(['providers', 'common']);
  const isArabic = i18n.language === 'ar';
  const isEdit = Boolean(editingProvider);

  const [form, setForm] = useState<ProviderFormInput>(() =>
    editingProvider
      ? {
          providerCode: editingProvider.providerCode,
          providerCategory: editingProvider.providerCategory,
          countryIso2: editingProvider.countryIso2,
          nameAr: editingProvider.nameAr,
          nameEn: editingProvider.nameEn,
          logoUrl: editingProvider.logoUrl ?? '',
          supportedCurrencies: [...editingProvider.supportedCurrencies],
          supportsManualReceiptTopup: editingProvider.supportsManualReceiptTopup,
          supportsApiTopup: editingProvider.supportsApiTopup,
          supportsManualPayout: editingProvider.supportsManualPayout,
          supportsApiPayout: editingProvider.supportsApiPayout,
          isApiEnabled: editingProvider.isApiEnabled,
          sortOrder: editingProvider.sortOrder,
          isActive: editingProvider.isActive,
        }
      : {
          providerCode: '',
          providerCategory: 'Bank',
          countryIso2: countryOptions[0]?.iso2 ?? 'YE',
          nameAr: '',
          nameEn: '',
          logoUrl: '',
          supportedCurrencies: ['YER'],
          supportsManualReceiptTopup: true,
          supportsApiTopup: false,
          supportsManualPayout: true,
          supportsApiPayout: false,
          isApiEnabled: false,
          sortOrder: nextSortOrder,
          isActive: true,
        },
  );
  const [fieldError, setFieldError] = useState<ProvidersFieldError | null>(null);

  const errFor = (field: string): string | null =>
    fieldError && fieldError.field === field ? t(`providers:${fieldError.messageKey}`) : null;

  const patch = (next: Partial<ProviderFormInput>) => {
    setFieldError(null);
    onDirtyChange(true);
    setForm((prev) => ({ ...prev, ...next }));
  };

  const toggleCurrency = (code: string) => {
    const exists = form.supportedCurrencies.includes(code);
    patch({
      supportedCurrencies: exists
        ? form.supportedCurrencies.filter((c) => c !== code)
        : [...form.supportedCurrencies, code],
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = validateProviderForm(form, editingProvider);
    if (err) {
      setFieldError(err);
      return;
    }
    onSubmit(editingProvider?.providerId, form);
  };

  const title = editingProvider
    ? `${t('providers:pages.editProviderTitle')}: ${isArabic ? editingProvider.nameAr : editingProvider.nameEn}`
    : t('providers:pages.createProviderTitle');

  return (
    <CenteredModal
      open
      size="2xl"
      title={title}
      closeAriaLabel={t('providers:drawer.closeAria')}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-5 text-[13px] font-semibold text-ink-body transition hover:bg-surface-subtle disabled:opacity-60"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="provider-modal-form"
            disabled={saving}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-6 text-[13px] font-bold text-on-accent shadow-xs hover:bg-primary-hover disabled:opacity-60"
          >
            <AppIcon name="save" size="xs" />
            <span>{t('providers:pages.saveProvider')}</span>
          </button>
        </div>
      }
    >
      <form
        id="provider-modal-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-3"
      >
        {serverError && (
          <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-subtle px-3.5 py-2 text-[12.5px] font-semibold text-danger-strong">
            {serverError}
          </div>
        )}

        {/* Balanced 2-Column Rectangular Grid (7 / 5) — Fits Without Scroll on Desktop */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Right/Main Column: Identity, Currencies & Channels */}
          <div className="space-y-3 lg:col-span-7">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <FormFieldShell id="prv-code" label={t('providers:fields.providerCode')} error={errFor('providerCode')}>
                <input
                  id="prv-code"
                  type="text"
                  dir="ltr"
                  disabled={isEdit}
                  placeholder="AL_KURAIMI_BANK"
                  value={form.providerCode}
                  onChange={(e) => patch({ providerCode: e.target.value.toUpperCase() })}
                  className={`admin-input min-h-[40px] font-mono text-[13px] ${errFor('providerCode') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell id="prv-sort-order" label={t('providers:fields.sortOrder')} error={errFor('sortOrder')}>
                <input
                  id="prv-sort-order"
                  type="number"
                  min="0"
                  step="1"
                  dir="ltr"
                  value={form.sortOrder}
                  onChange={(e) => patch({ sortOrder: Number(e.target.value) })}
                  className={`admin-input min-h-[40px] font-mono text-[13px] ${errFor('sortOrder') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell id="prv-category" label={t('providers:fields.providerCategory')}>
                <SearchableSelect
                  id="prv-category"
                  value={form.providerCategory}
                  onValueChange={(v) => patch({ providerCategory: v as ProviderCategory })}
                  className="admin-input min-h-[40px] text-[13px]"
                >
                  {PROVIDER_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t(`providers:categories.${cat}`)}
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>

              <FormFieldShell id="prv-country" label={t('providers:fields.countryIso2')} error={errFor('countryIso2')}>
                <SearchableSelect
                  id="prv-country"
                  value={form.countryIso2}
                  onValueChange={(v) => patch({ countryIso2: v })}
                  className={`admin-input min-h-[40px] text-[13px] ${errFor('countryIso2') ? 'admin-input--error' : ''}`}
                >
                  {countryOptions.map((c) => (
                    <option key={c.iso2} value={c.iso2}>
                      {isArabic ? c.labelAr : c.labelEn}
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>

              <FormFieldShell id="prv-name-ar" label={t('providers:fields.nameAr')} error={errFor('nameAr')}>
                <input
                  id="prv-name-ar"
                  type="text"
                  dir="rtl"
                  placeholder={t('providers:fields.nameArPlaceholder')}
                  value={form.nameAr}
                  onChange={(e) => patch({ nameAr: e.target.value })}
                  className={`admin-input min-h-[40px] text-[13px] ${errFor('nameAr') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell id="prv-name-en" label={t('providers:fields.nameEn')} error={errFor('nameEn')}>
                <input
                  id="prv-name-en"
                  type="text"
                  dir="ltr"
                  placeholder="Kuraimi Islamic Bank"
                  value={form.nameEn}
                  onChange={(e) => patch({ nameEn: e.target.value })}
                  className={`admin-input min-h-[40px] text-[13px] ${errFor('nameEn') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>
            </div>

            <FormFieldShell id="prv-currencies" label={t('providers:fields.supportedCurrencies')} error={errFor('supportedCurrencies')} isGroup>
              <div
                id="prv-currencies"
                className={`grid grid-cols-3 gap-2 rounded-[12px] border p-2 ${
                  errFor('supportedCurrencies') ? 'border-danger bg-danger-subtle' : 'border-line-subtle bg-surface-subtle'
                }`}
              >
                {currencyOptions.map((cur) => {
                  const checked = form.supportedCurrencies.includes(cur.code);
                  return (
                    <label
                      key={cur.code}
                      className={`flex cursor-pointer items-center justify-between gap-1.5 rounded-[9px] border px-2.5 py-1.5 text-[12px] font-bold transition ${
                        checked
                          ? 'border-primary bg-primary-soft text-primary-text'
                          : 'border-line-subtle bg-surface text-ink-body hover:border-primary/40'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCurrency(cur.code)}
                          className="h-3.5 w-3.5 rounded border-line text-primary-text"
                        />
                        <span className="truncate">{isArabic ? cur.labelAr : cur.labelEn}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px]">{cur.code}</span>
                    </label>
                  );
                })}
              </div>
            </FormFieldShell>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <ToggleFieldRow id="prv-m-topup" label={t('providers:badges.manualTopup')} checked={form.supportsManualReceiptTopup} onChange={(next) => patch({ supportsManualReceiptTopup: next })} />
              <ToggleFieldRow id="prv-m-pay" label={t('providers:badges.manualPayout')} checked={form.supportsManualPayout} onChange={(next) => patch({ supportsManualPayout: next })} />
              <ToggleFieldRow id="prv-active" label={t('providers:badges.active')} checked={form.isActive} onChange={(next) => patch({ isActive: next })} />
              <ToggleFieldRow id="prv-a-topup" label={t('providers:badges.apiTopup')} hint={t('providers:modeBadges.comingSoon')} checked={false} disabled onChange={() => undefined} />
              <ToggleFieldRow id="prv-a-pay" label={t('providers:badges.apiPayout')} hint={t('providers:modeBadges.comingSoon')} checked={false} disabled onChange={() => undefined} />
              <ToggleFieldRow id="prv-api-on" label={t('providers:fields.isApiEnabled')} hint={t('providers:modeBadges.comingSoon')} checked={false} disabled onChange={() => undefined} />
            </div>
          </div>

          {/* Left/Side Column: Live Logo Preview + Searchable Codava Picker */}
          <div className="flex flex-col gap-2.5 lg:col-span-5">
            <div className="flex items-center gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-2.5">
              {form.providerCode.trim() || form.logoUrl.trim() ? (
                <ProviderBrandBadge
                  providerCode={form.providerCode || 'BK'}
                  category={form.providerCategory}
                  logoUrl={form.logoUrl}
                  alt={form.nameAr || 'Provider'}
                  size="lg"
                />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-primary-border bg-primary-soft text-primary-text">
                  <AppIcon name="wallet" size="md" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <FormFieldShell id="prv-logo-url" label={t('providers:fields.logoUrl')} error={errFor('logoUrl')}>
                  <input
                    id="prv-logo-url"
                    type="text"
                    dir="ltr"
                    placeholder="codava:jaib"
                    value={form.logoUrl}
                    onChange={(e) => patch({ logoUrl: e.target.value })}
                    className={`admin-input min-h-[38px] font-mono text-[12px] ${errFor('logoUrl') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>
              </div>
            </div>

            <PaymentIconPicker
              value={form.logoUrl}
              onChange={(nextLogoUrl) => patch({ logoUrl: nextLogoUrl })}
            />
          </div>
        </div>
      </form>
    </CenteredModal>
  );
}

/** Rectangular centered modal (zero scroll on desktop) for creating or editing a bank/wallet/network. */
export function ProviderFormModal(props: ProviderFormModalProps) {
  if (!props.open) return null;
  const key = props.editingProvider ? `prv-${props.editingProvider.providerId}` : 'prv-new';
  return <ProviderFormModalBody key={key} {...props} />;
}
