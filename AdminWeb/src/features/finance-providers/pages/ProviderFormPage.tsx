import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { FormFieldShell } from '../../../shared/components/form/FormFieldShell.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { currenciesApi } from '../../currencies-pricing/index.ts';
import { geographyApi } from '../../geography-catalog/index.ts';
import { providersApi } from '../api/providersApi.ts';
import { ProviderBrandBadge } from '../components/ProviderBrandBadge.tsx';
import { ProviderFormSections } from '../components/ProviderFormSections.tsx';
import { validateProviderForm } from '../schemas/providersValidation.ts';
import {
  FALLBACK_COUNTRY_OPTIONS,
  FALLBACK_CURRENCY_OPTIONS,
  type CountryOption,
  type CurrencyOption,
  type FinancialProviderDto,
  type ProviderCategory,
  type ProviderFormInput,
  type ProvidersFieldError,
} from '../types/providers.types.ts';

const PROVIDER_CATEGORIES: readonly ProviderCategory[] = [
  'Bank',
  'MobileEWallet',
  'PaymentGateway',
  'RemittanceNetwork',
] as const;

const DEFAULT_FORM: ProviderFormInput = {
  providerCode: '',
  providerCategory: 'Bank',
  countryIso2: 'YE',
  nameAr: '',
  nameEn: '',
  logoUrl: '',
  supportedCurrencies: ['YER'],
  supportsManualReceiptTopup: true,
  supportsApiTopup: false,
  supportsManualPayout: true,
  supportsApiPayout: false,
  isApiEnabled: false,
  sortOrder: 1,
  isActive: true,
};

/** Standalone page (Rule 11 compliant) for creating or editing a bank, e-wallet, or remittance network. */
export function ProviderFormPage() {
  const { providerId } = useParams<{ providerId: string }>();
  const isEdit = Boolean(providerId);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['providers', 'common']);
  const isArabic = i18n.language === 'ar';

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [existing, setExisting] = useState<FinancialProviderDto | undefined>(undefined);
  const [currencyOptions, setCurrencyOptions] =
    useState<readonly CurrencyOption[]>(FALLBACK_CURRENCY_OPTIONS);
  const [countryOptions, setCountryOptions] =
    useState<readonly CountryOption[]>(FALLBACK_COUNTRY_OPTIONS);

  const [form, setForm] = useState<ProviderFormInput>(DEFAULT_FORM);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<ProvidersFieldError | null>(null);
  const [unsavedOpen, setUnsavedOpen] = useState(false);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [pRes, curRes, cntRes] = await Promise.allSettled([
        providersApi.listProviders(),
        currenciesApi.listCurrencies(),
        geographyApi.listCountries(),
      ]);
      if (cancelled) return;

      if (curRes.status === 'fulfilled' && curRes.value.length > 0) {
        setCurrencyOptions(
          curRes.value
            .filter((c) => c.isActive)
            .map((c) => ({ code: c.currencyCode, labelAr: c.nameAr, labelEn: c.nameEn })),
        );
      }
      if (cntRes.status === 'fulfilled' && cntRes.value.length > 0) {
        setCountryOptions(
          cntRes.value
            .filter((c) => c.isActive)
            .map((c) => ({ iso2: c.isoAlpha2, labelAr: c.nameAr, labelEn: c.nameEn })),
        );
      }

      if (pRes.status === 'fulfilled') {
        const list = pRes.value;
        if (providerId) {
          const match = list.find((p) => p.providerId === providerId);
          if (!match) {
            setNotFound(true);
          } else {
            setExisting(match);
            setForm({
              providerCode: match.providerCode,
              providerCategory: match.providerCategory,
              countryIso2: match.countryIso2,
              nameAr: match.nameAr,
              nameEn: match.nameEn,
              logoUrl: match.logoUrl ?? '',
              supportedCurrencies: [...match.supportedCurrencies],
              supportsManualReceiptTopup: match.supportsManualReceiptTopup,
              supportsApiTopup: match.supportsApiTopup,
              supportsManualPayout: match.supportsManualPayout,
              supportsApiPayout: match.supportsApiPayout,
              isApiEnabled: match.isApiEnabled,
              sortOrder: match.sortOrder,
              isActive: match.isActive,
            });
          }
        } else {
          const nextOrder = list.reduce((max, p) => Math.max(max, p.sortOrder), 0) + 1;
          setForm((prev) => ({ ...prev, sortOrder: nextOrder }));
        }
      }
      setLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [providerId]);

  const errFor = (field: string): string | null =>
    fieldError && fieldError.field === field ? t(`providers:${fieldError.messageKey}`) : null;

  const patchForm = (patch: Partial<ProviderFormInput>) => {
    setDirty(true);
    setFieldError(null);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const handleBack = () => {
    if (dirty) {
      setUnsavedOpen(true);
      return;
    }
    navigate('/finance/providers?tab=providers');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateProviderForm(form, existing);
    if (err) {
      setFieldError(err);
      return;
    }
    setSaving(true);
    setServerError(null);
    try {
      const saved = existing
        ? await providersApi.updateProvider(existing.providerId, form)
        : await providersApi.createProvider(form);
      pushToast(
        'success',
        t(existing ? 'providers:toasts.providerUpdated' : 'providers:toasts.providerCreated', {
          name: isArabic ? saved.nameAr : saved.nameEn,
        }),
      );
      setDirty(false);
      navigate('/finance/providers?tab=providers');
    } catch (ex) {
      if (ex instanceof CatalogApiError) {
        setServerError(
          ex.kind === 'apiUnavailable'
            ? t('common:errors.network.apiUnavailable')
            : ex.message || t('common:errors.unknown'),
        );
      } else {
        setServerError(t('common:errors.unknown'));
      }
    } finally {
      setSaving(false);
    }
  };

  const pageTitle = existing
    ? `${t('providers:pages.editProviderTitle')}: ${isArabic ? existing.nameAr : existing.nameEn}`
    : t('providers:pages.createProviderTitle');

  return (
    <AdminShell
      breadcrumb={[t('common:nav.groups.finance'), t('providers:pageTitle'), pageTitle]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
    >
      <div className="mx-auto max-w-4xl space-y-6 pb-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-primary-text hover:underline"
            >
              <AppIcon name="chevronRight" size="xs" flipInRtl={false} className="ltr:rotate-180" />
              <span>{t('providers:pages.backToCatalog')}</span>
            </button>
            <h1 className="text-[22px] font-extrabold text-ink">{pageTitle}</h1>
            {!existing && (
              <p className="text-[13.5px] text-ink-muted">{t('providers:pages.createProviderSub')}</p>
            )}
          </div>
        </header>

        {loading ? (
          <div className="admin-surface-card h-72 animate-pulse p-6" />
        ) : notFound ? (
          <div className="admin-surface-card p-8 text-center">
            <p className="text-[15px] font-bold text-ink">{t('providers:pages.notFound')}</p>
            <button
              type="button"
              onClick={() => navigate('/finance/providers?tab=providers')}
              className="mt-4 inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent"
            >
              {t('providers:pages.backToCatalog')}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
            {serverError && (
              <div
                role="alert"
                className="rounded-[12px] border border-danger-border bg-danger-subtle px-4 py-3 text-[13px] font-semibold text-danger-strong"
              >
                {serverError}
              </div>
            )}

            {/* Section 1: Identity & Classification */}
            <section className="admin-surface-card space-y-5 p-6">
              <div className="flex items-center gap-3.5">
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
                <h2 className="text-[16px] font-bold text-ink">
                  {t('providers:pages.sections.identity')}
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormFieldShell
                  id="prv-code"
                  label={t('providers:fields.providerCode')}
                  hint={
                    isEdit
                      ? t('providers:drawer.immutableCodeNote')
                      : t('providers:fields.providerCodeHint')
                  }
                  error={errFor('providerCode')}
                >
                  <input
                    id="prv-code"
                    type="text"
                    dir="ltr"
                    disabled={isEdit}
                    placeholder="AL_KURAIMI_BANK"
                    value={form.providerCode}
                    onChange={(e) => patchForm({ providerCode: e.target.value.toUpperCase() })}
                    className={`admin-input font-mono ${errFor('providerCode') ? 'admin-input--error' : ''}`}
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
                    onChange={(e) => patchForm({ sortOrder: Number(e.target.value) })}
                    className={`admin-input font-mono ${errFor('sortOrder') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>

                <FormFieldShell id="prv-category" label={t('providers:fields.providerCategory')}>
                  <SearchableSelect
                    id="prv-category"
                    value={form.providerCategory}
                    onValueChange={(v) => patchForm({ providerCategory: v as ProviderCategory })}
                    className="admin-input"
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
                    onValueChange={(v) => patchForm({ countryIso2: v })}
                    className={`admin-input ${errFor('countryIso2') ? 'admin-input--error' : ''}`}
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
                    onChange={(e) => patchForm({ nameAr: e.target.value })}
                    className={`admin-input ${errFor('nameAr') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>

                <FormFieldShell id="prv-name-en" label={t('providers:fields.nameEn')} error={errFor('nameEn')}>
                  <input
                    id="prv-name-en"
                    type="text"
                    dir="ltr"
                    placeholder="Kuraimi Islamic Bank"
                    value={form.nameEn}
                    onChange={(e) => patchForm({ nameEn: e.target.value })}
                    className={`admin-input ${errFor('nameEn') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>
              </div>
            </section>

            <ProviderFormSections
              form={form}
              currencyOptions={currencyOptions}
              errFor={errFor}
              onPatch={patchForm}
            />

            {/* Clean In-Flow Centered Action Footer */}
            <footer className="admin-surface-card flex flex-wrap items-center justify-center gap-3 px-5 py-4">
              <button
                type="button"
                disabled={saving}
                onClick={handleBack}
                className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-5 text-[13.5px] font-semibold text-ink-body transition hover:bg-surface-subtle disabled:opacity-60"
              >
                {t('common:actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-6 text-[13.5px] font-bold text-on-accent shadow-xs hover:bg-primary-hover disabled:opacity-60"
              >
                <AppIcon name="save" size="xs" />
                <span>{t('providers:pages.saveProvider')}</span>
              </button>
            </footer>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={unsavedOpen}
        tone="warning"
        title={t('providers:confirm.unsavedTitle')}
        description={t('providers:confirm.unsavedDescription')}
        confirmLabel={t('common:actions.discard')}
        cancelLabel={t('common:actions.keepEditing')}
        onConfirm={() => {
          setUnsavedOpen(false);
          navigate('/finance/providers?tab=providers');
        }}
        onCancel={() => setUnsavedOpen(false)}
      />

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </AdminShell>
  );
}
