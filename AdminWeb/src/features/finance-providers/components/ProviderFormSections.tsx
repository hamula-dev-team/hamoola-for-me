import { useTranslation } from 'react-i18next';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
import type {
  CurrencyOption,
  ProviderFormInput,
} from '../types/providers.types.ts';
import { PaymentIconPicker } from './PaymentIconPicker.tsx';

export interface ProviderFormSectionsProps {
  form: ProviderFormInput;
  currencyOptions: readonly CurrencyOption[];
  errFor: (field: string) => string | null;
  onPatch: (patch: Partial<ProviderFormInput>) => void;
}

/** Logo picker, supported currencies, and channel capability sections for ProviderFormPage. */
export function ProviderFormSections({
  form,
  currencyOptions,
  errFor,
  onPatch,
}: ProviderFormSectionsProps) {
  const { t, i18n } = useTranslation(['providers']);
  const isArabic = i18n.language === 'ar';

  const toggleCurrency = (code: string) => {
    const exists = form.supportedCurrencies.includes(code);
    onPatch({
      supportedCurrencies: exists
        ? form.supportedCurrencies.filter((c) => c !== code)
        : [...form.supportedCurrencies, code],
    });
  };

  return (
    <>
      {/* Section 2: Logo & Supported Currencies */}
      <section className="admin-surface-card space-y-5 p-6">
        <h2 className="text-[16px] font-bold text-ink">
          {t('providers:pages.sections.logoAndCurrencies')}
        </h2>

        <FormFieldShell
          id="prv-logo-url"
          label={t('providers:fields.logoUrl')}
          hint={t('providers:fields.logoUrlHint')}
          error={errFor('logoUrl')}
        >
          <input
            id="prv-logo-url"
            name="logoUrl"
            type="text"
            dir="ltr"
            placeholder="codava:jaib"
            value={form.logoUrl}
            onChange={(e) => onPatch({ logoUrl: e.target.value })}
            className={`admin-input font-mono text-[12.5px] ${errFor('logoUrl') ? 'admin-input--error' : ''}`}
          />
        </FormFieldShell>

        <PaymentIconPicker
          value={form.logoUrl}
          onChange={(nextLogoUrl) => onPatch({ logoUrl: nextLogoUrl })}
        />

        <FormFieldShell
          id="prv-currencies"
          label={t('providers:fields.supportedCurrencies')}
          error={errFor('supportedCurrencies')}
          isGroup
        >
          <div
            id="prv-currencies"
            role="group"
            aria-labelledby="prv-currencies-label"
            className={`grid grid-cols-1 gap-2.5 rounded-[12px] border p-3.5 sm:grid-cols-3 ${
              errFor('supportedCurrencies')
                ? 'border-danger bg-danger-subtle'
                : 'border-line-subtle bg-surface-subtle'
            }`}
          >
            {currencyOptions.map((cur) => {
              const checked = form.supportedCurrencies.includes(cur.code);
              return (
                <label
                  key={cur.code}
                  htmlFor={`prv-cur-chk-${cur.code}`}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-[10px] border px-3 py-2.5 text-[13px] font-bold transition ${
                    checked
                      ? 'border-primary bg-primary-soft text-primary-text'
                      : 'border-line-subtle bg-surface text-ink-body hover:border-primary/40'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <input
                      id={`prv-cur-chk-${cur.code}`}
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCurrency(cur.code)}
                      className="h-4 w-4 rounded border-line text-primary-text focus:ring-primary"
                    />
                    <span>{isArabic ? cur.labelAr : cur.labelEn}</span>
                  </span>
                  <span className="font-mono text-[11.5px]">{cur.code}</span>
                </label>
              );
            })}
          </div>
        </FormFieldShell>
      </section>

      {/* Section 3: Channels & Operational Toggles */}
      <section className="admin-surface-card space-y-4 p-6">
        <h2 className="text-[16px] font-bold text-ink">
          {t('providers:pages.sections.channels')}
        </h2>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          <ToggleFieldRow
            id="prv-manual-topup"
            label={t('providers:fields.supportsManualTopup')}
            checked={form.supportsManualReceiptTopup}
            onChange={(next) => onPatch({ supportsManualReceiptTopup: next })}
          />
          <ToggleFieldRow
            id="prv-manual-payout"
            label={t('providers:fields.supportsManualPayout')}
            checked={form.supportsManualPayout}
            onChange={(next) => onPatch({ supportsManualPayout: next })}
          />
          <ToggleFieldRow
            id="prv-api-topup"
            label={t('providers:fields.supportsApiTopup')}
            checked={form.supportsApiTopup}
            onChange={(next) => onPatch({ supportsApiTopup: next })}
          />
          <ToggleFieldRow
            id="prv-api-payout"
            label={t('providers:fields.supportsApiPayout')}
            checked={form.supportsApiPayout}
            onChange={(next) => onPatch({ supportsApiPayout: next })}
          />
          <ToggleFieldRow
            id="prv-api-enabled"
            label={t('providers:fields.isApiEnabled')}
            checked={form.isApiEnabled}
            onChange={(next) => onPatch({ isApiEnabled: next })}
          />
          <ToggleFieldRow
            id="prv-is-active"
            label={t('providers:fields.isActive')}
            checked={form.isActive}
            onChange={(next) => onPatch({ isActive: next })}
          />
        </div>
      </section>
    </>
  );
}
