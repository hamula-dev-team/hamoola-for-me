import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { currenciesApi } from '../../currencies-pricing/index.ts';
import { providersApi } from '../api/providersApi.ts';
import { PlatformAccountPreviewCard } from '../components/PlatformAccountPreviewCard.tsx';
import { buildProviderSelectItems } from '../components/providerSelectItems.tsx';
import { validatePlatformAccountForm } from '../schemas/providersValidation.ts';
import {
  FALLBACK_CURRENCY_OPTIONS,
  isSensitiveAccountEdit,
  type CurrencyOption,
  type FinancialProviderDto,
  type PlatformAccountFormInput,
  type PlatformFinancialAccountDto,
  type PlatformIdentifierType,
  type ProvidersFieldError,
} from '../types/providers.types.ts';

const IDENTIFIER_TYPES: readonly PlatformIdentifierType[] = [
  'BankAccountNumber',
  'WalletMobileNumber',
  'AlternativeAlias',
  'MerchantPosCode',
  'RemittanceRecipient',
  'IBAN',
] as const;

/** Standalone page (Rule 11 compliant) for creating or editing a Hamoula treasury account. */
export function PlatformAccountFormPage() {
  const { platformAccountId } = useParams<{ platformAccountId: string }>();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(platformAccountId);
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['providers', 'common']);
  const isArabic = i18n.language === 'ar';

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [providers, setProviders] = useState<FinancialProviderDto[]>([]);
  const [allAccounts, setAllAccounts] = useState<PlatformFinancialAccountDto[]>([]);
  const [existing, setExisting] = useState<PlatformFinancialAccountDto | undefined>(undefined);
  const [currencyOptions, setCurrencyOptions] =
    useState<readonly CurrencyOption[]>(FALLBACK_CURRENCY_OPTIONS);

  const [form, setForm] = useState<PlatformAccountFormInput>({
    financialProviderId: searchParams.get('providerId') ?? '',
    currencyCode: (searchParams.get('currency') ?? 'YER').toUpperCase(),
    identifierType: 'BankAccountNumber',
    accountDisplayNameAr: '',
    accountDisplayNameEn: '',
    accountHolderName: '',
    accountNumberOrIdentifier: '',
    branchOrRoutingNotes: '',
    dailyCollectionLimit: '',
    isAllowedForTopup: true,
    isAllowedForPayoutSource: true,
    sortOrder: 1,
    isActive: true,
    auditReason: '',
  });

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
      const [pRes, aRes, curRes] = await Promise.allSettled([
        providersApi.listProviders(),
        providersApi.listPlatformAccounts(),
        currenciesApi.listCurrencies(),
      ]);
      if (cancelled) return;

      const provList = pRes.status === 'fulfilled' ? pRes.value : [];
      const accList = aRes.status === 'fulfilled' ? aRes.value : [];
      setProviders(provList);
      setAllAccounts(accList);

      if (curRes.status === 'fulfilled' && curRes.value.length > 0) {
        setCurrencyOptions(
          curRes.value
            .filter((c) => c.isActive)
            .map((c) => ({ code: c.currencyCode, labelAr: c.nameAr, labelEn: c.nameEn })),
        );
      }

      if (platformAccountId) {
        const match = accList.find((a) => a.platformAccountId === platformAccountId);
        if (!match) {
          setNotFound(true);
        } else {
          setExisting(match);
          setForm({
            financialProviderId: match.financialProviderId,
            currencyCode: match.currencyCode,
            identifierType: match.identifierType ?? 'BankAccountNumber',
            accountDisplayNameAr: match.accountDisplayNameAr,
            accountDisplayNameEn: match.accountDisplayNameEn,
            accountHolderName: match.accountHolderName,
            accountNumberOrIdentifier: match.accountNumberOrIdentifier,
            branchOrRoutingNotes: match.branchOrRoutingNotes ?? '',
            dailyCollectionLimit:
              match.dailyCollectionLimit !== null ? String(match.dailyCollectionLimit) : '',
            isAllowedForTopup: match.isAllowedForTopup,
            isAllowedForPayoutSource: match.isAllowedForPayoutSource,
            sortOrder: match.sortOrder,
            isActive: match.isActive,
            auditReason: '',
          });
        }
      } else {
        const preProv = provList.find((p) => p.providerId === searchParams.get('providerId'));
        const nextOrder = accList.reduce((max, a) => Math.max(max, a.sortOrder), 0) + 1;
        const defaultIdType: PlatformIdentifierType =
          preProv?.providerCategory === 'MobileEWallet'
            ? 'WalletMobileNumber'
            : preProv?.providerCategory === 'RemittanceNetwork'
              ? 'RemittanceRecipient'
              : 'BankAccountNumber';
        setForm((prev) => ({
          ...prev,
          identifierType: preProv ? defaultIdType : prev.identifierType,
          sortOrder: nextOrder,
        }));
      }
      setLoading(false);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [platformAccountId, searchParams]);

  const providerItems = useMemo(
    () => buildProviderSelectItems(providers, isArabic, t('providers:fields.selectPlaceholder')),
    [providers, isArabic, t],
  );
  const selectedProvider = providers.find((p) => p.providerId === form.financialProviderId);
  const availableCurrencies = selectedProvider
    ? currencyOptions.filter(
        (c) => selectedProvider.supportedCurrencies.includes(c.code) || c.code === form.currencyCode,
      )
    : currencyOptions;

  const activeTopupCount = allAccounts.filter((a) => a.isActive && a.isAllowedForTopup).length;
  const isLastTopupLocked = Boolean(
    existing && existing.isActive && existing.isAllowedForTopup && activeTopupCount <= 1,
  );
  const sensitiveChanged = existing ? isSensitiveAccountEdit(existing, form) : false;
  const duplicateCurrencyExists =
    !isEdit &&
    Boolean(form.financialProviderId) &&
    allAccounts.some(
      (a) =>
        a.financialProviderId === form.financialProviderId &&
        a.currencyCode === form.currencyCode,
    );
  const isNumericShortId =
    form.identifierType === 'WalletMobileNumber' ||
    form.identifierType === 'AlternativeAlias' ||
    form.identifierType === 'RemittanceRecipient';

  const errFor = (field: string): string | null =>
    fieldError && fieldError.field === field ? t(`providers:${fieldError.messageKey}`) : null;

  const patchForm = (patch: Partial<PlatformAccountFormInput>) => {
    setDirty(true);
    setFieldError(null);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const handleBack = () => {
    if (dirty) {
      setUnsavedOpen(true);
      return;
    }
    navigate('/finance/providers?tab=accounts');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validatePlatformAccountForm(form, existing, activeTopupCount);
    if (err) {
      setFieldError(err);
      return;
    }
    setSaving(true);
    setServerError(null);
    try {
      const saved = existing
        ? await providersApi.updatePlatformAccount(
            existing.platformAccountId,
            form,
            sensitiveChanged ? form.auditReason.trim() : undefined,
          )
        : await providersApi.createPlatformAccount(form);
      pushToast(
        'success',
        t(existing ? 'providers:toasts.accountUpdated' : 'providers:toasts.accountCreated', {
          name: isArabic ? saved.accountDisplayNameAr : saved.accountDisplayNameEn,
        }),
      );
      setDirty(false);
      navigate('/finance/providers?tab=accounts');
    } catch (ex) {
      setServerError(
        ex instanceof CatalogApiError
          ? ex.kind === 'apiUnavailable'
            ? t('common:errors.network.apiUnavailable')
            : ex.message || t('common:errors.unknown')
          : t('common:errors.unknown'),
      );
    } finally {
      setSaving(false);
    }
  };

  const pageTitle = existing
    ? `${t('providers:pages.editAccountTitle')}: ${isArabic ? existing.accountDisplayNameAr : existing.accountDisplayNameEn}`
    : t('providers:pages.createAccountTitle');

  return (
    <AdminShell
      breadcrumb={[t('common:nav.groups.finance'), t('providers:tabs.accounts'), pageTitle]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
    >
      <div className="mx-auto max-w-5xl space-y-6 pb-8">
        <header className="space-y-1">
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
            <p className="text-[13.5px] text-ink-muted">{t('providers:pages.createAccountSub')}</p>
          )}
        </header>

        {loading ? (
          <div className="admin-surface-card h-72 animate-pulse p-6" />
        ) : notFound ? (
          <div className="admin-surface-card p-8 text-center">
            <p className="text-[15px] font-bold text-ink">{t('providers:pages.notFound')}</p>
            <button
              type="button"
              onClick={() => navigate('/finance/providers?tab=accounts')}
              className="mt-4 inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent"
            >
              {t('providers:pages.backToCatalog')}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              {serverError && (
                <div role="alert" className="rounded-[12px] border border-danger-border bg-danger-subtle px-4 py-3 text-[13px] font-semibold text-danger-strong">
                  {serverError}
                </div>
              )}

              <div className="flex items-start gap-2.5 rounded-[14px] border border-info-border bg-info-soft px-4 py-3 text-[12.5px] font-semibold text-info-strong">
                <AppIcon name="lock" size="sm" />
                <div>
                  {existing ? (
                    <p>
                      {t('providers:drawer.linkedLedgerReadonly')}:{' '}
                      <span dir="ltr" className="font-mono text-ink">
                        {existing.linkedLedgerAccountCode || existing.linkedLedgerAccountId}
                      </span>
                    </p>
                  ) : (
                    <p>{t('providers:drawer.autoLedgerNotice')}</p>
                  )}
                </div>
              </div>

              <section className="admin-surface-card space-y-4 p-6">
                <h2 className="text-[16px] font-bold text-ink">
                  {t('providers:pages.sections.providerCurrency')}
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormFieldShell
                    id="acc-provider"
                    label={t('providers:fields.selectProvider')}
                    hint={isEdit ? t('providers:drawer.immutableAccountKeysNote') : undefined}
                    error={errFor('financialProviderId')}
                  >
                    <SearchableSelect
                      id="acc-provider"
                      disabled={isEdit}
                      value={form.financialProviderId}
                      items={providerItems}
                      onValueChange={(value) => {
                        const prov = providers.find((p) => p.providerId === value);
                        const idType: PlatformIdentifierType =
                          prov?.providerCategory === 'MobileEWallet'
                            ? 'WalletMobileNumber'
                            : prov?.providerCategory === 'RemittanceNetwork'
                              ? 'RemittanceRecipient'
                              : 'BankAccountNumber';
                        patchForm({
                          financialProviderId: value,
                          identifierType: isEdit ? form.identifierType : idType,
                          currencyCode:
                            prov && !prov.supportedCurrencies.includes(form.currencyCode)
                              ? (prov.supportedCurrencies[0] ?? form.currencyCode)
                              : form.currencyCode,
                        });
                      }}
                      className={`admin-input ${errFor('financialProviderId') ? 'admin-input--error' : ''}`}
                    />
                  </FormFieldShell>

                  <FormFieldShell id="acc-currency" label={t('providers:fields.currencyCode')} error={errFor('currencyCode')}>
                    <SearchableSelect
                      id="acc-currency"
                      disabled={isEdit}
                      value={form.currencyCode}
                      onValueChange={(v) => patchForm({ currencyCode: v })}
                      className={`admin-input font-mono ${errFor('currencyCode') ? 'admin-input--error' : ''}`}
                    >
                      {availableCurrencies.map((c) => (
                        <option key={c.code} value={c.code}>
                          {isArabic ? `${c.labelAr} (${c.code})` : `${c.code} — ${c.labelEn}`}
                        </option>
                      ))}
                    </SearchableSelect>
                  </FormFieldShell>
                </div>

                {duplicateCurrencyExists && (
                  <p className="rounded-[10px] border border-warning-border bg-notice-soft px-3.5 py-2 text-[12px] font-semibold text-warning-strong">
                    {t('providers:pages.duplicateCurrencyWarning', { currency: form.currencyCode })}
                  </p>
                )}
              </section>

              <section className="admin-surface-card space-y-4 p-6">
                <h2 className="text-[16px] font-bold text-ink">
                  {t('providers:pages.sections.accountDetails')}
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormFieldShell id="acc-identifier-type" label={t('providers:fields.identifierType')}>
                    <SearchableSelect
                      id="acc-identifier-type"
                      value={form.identifierType}
                      onValueChange={(v) => patchForm({ identifierType: v as PlatformIdentifierType })}
                      className="admin-input"
                    >
                      {IDENTIFIER_TYPES.map((idType) => (
                        <option key={idType} value={idType}>
                          {t(`providers:identifierTypes.${idType}`)}
                        </option>
                      ))}
                    </SearchableSelect>
                  </FormFieldShell>

                  <FormFieldShell
                    id="acc-number"
                    label={t('providers:fields.accountNumberOrIdentifier')}
                    hint={isNumericShortId ? t('providers:fields.max9DigitsHint') : undefined}
                    error={errFor('accountNumberOrIdentifier')}
                  >
                    <input
                      id="acc-number"
                      type="text"
                      dir="ltr"
                      inputMode={isNumericShortId ? 'numeric' : 'text'}
                      maxLength={isNumericShortId ? 9 : undefined}
                      value={form.accountNumberOrIdentifier}
                      onChange={(e) => patchForm({ accountNumberOrIdentifier: e.target.value })}
                      className={`admin-input font-mono ${errFor('accountNumberOrIdentifier') ? 'admin-input--error' : ''}`}
                    />
                  </FormFieldShell>

                  <FormFieldShell id="acc-display-ar" label={t('providers:fields.accountDisplayNameAr')} error={errFor('accountDisplayNameAr')}>
                    <input
                      id="acc-display-ar"
                      type="text"
                      dir="rtl"
                      placeholder={t('providers:fields.accountDisplayNameArPlaceholder')}
                      value={form.accountDisplayNameAr}
                      onChange={(e) => patchForm({ accountDisplayNameAr: e.target.value })}
                      className={`admin-input ${errFor('accountDisplayNameAr') ? 'admin-input--error' : ''}`}
                    />
                  </FormFieldShell>

                  <FormFieldShell id="acc-display-en" label={t('providers:fields.accountDisplayNameEn')} error={errFor('accountDisplayNameEn')}>
                    <input
                      id="acc-display-en"
                      type="text"
                      dir="ltr"
                      placeholder="Hamoula Treasury — Kuraimi (SAR)"
                      value={form.accountDisplayNameEn}
                      onChange={(e) => patchForm({ accountDisplayNameEn: e.target.value })}
                      className={`admin-input ${errFor('accountDisplayNameEn') ? 'admin-input--error' : ''}`}
                    />
                  </FormFieldShell>

                  <div className="md:col-span-2">
                    <FormFieldShell id="acc-holder" label={t('providers:fields.accountHolderName')} error={errFor('accountHolderName')}>
                      <input
                        id="acc-holder"
                        type="text"
                        placeholder={t('providers:fields.accountHolderPlaceholder')}
                        value={form.accountHolderName}
                        onChange={(e) => patchForm({ accountHolderName: e.target.value })}
                        className={`admin-input ${errFor('accountHolderName') ? 'admin-input--error' : ''}`}
                      />
                    </FormFieldShell>
                  </div>

                  <div className="md:col-span-2">
                    <FormFieldShell id="acc-notes" label={t('providers:fields.branchOrRoutingNotes')}>
                      <input
                        id="acc-notes"
                        type="text"
                        value={form.branchOrRoutingNotes}
                        onChange={(e) => patchForm({ branchOrRoutingNotes: e.target.value })}
                        className="admin-input"
                      />
                    </FormFieldShell>
                  </div>
                </div>
              </section>

              <section className="admin-surface-card space-y-4 p-6">
                <h2 className="text-[16px] font-bold text-ink">
                  {t('providers:pages.sections.limitsPermissions')}
                </h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormFieldShell id="acc-daily-limit" label={t('providers:fields.dailyCollectionLimit')} error={errFor('dailyCollectionLimit')}>
                    <input
                      id="acc-daily-limit"
                      type="number"
                      min="1"
                      step="1"
                      dir="ltr"
                      value={form.dailyCollectionLimit}
                      onChange={(e) => patchForm({ dailyCollectionLimit: e.target.value })}
                      className={`admin-input font-mono ${errFor('dailyCollectionLimit') ? 'admin-input--error' : ''}`}
                    />
                  </FormFieldShell>

                  <FormFieldShell id="acc-sort-order" label={t('providers:fields.sortOrder')} error={errFor('sortOrder')}>
                    <input
                      id="acc-sort-order"
                      type="number"
                      min="0"
                      step="1"
                      dir="ltr"
                      value={form.sortOrder}
                      onChange={(e) => patchForm({ sortOrder: Number(e.target.value) })}
                      className={`admin-input font-mono ${errFor('sortOrder') ? 'admin-input--error' : ''}`}
                    />
                  </FormFieldShell>
                </div>

                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                  <ToggleFieldRow id="acc-allow-topup" label={t('providers:fields.isAllowedForTopup')} checked={form.isAllowedForTopup} disabled={isLastTopupLocked} onChange={(next) => patchForm({ isAllowedForTopup: next })} />
                  <ToggleFieldRow id="acc-allow-payout" label={t('providers:fields.isAllowedForPayoutSource')} checked={form.isAllowedForPayoutSource} onChange={(next) => patchForm({ isAllowedForPayoutSource: next })} />
                  <ToggleFieldRow id="acc-is-active" label={t('providers:fields.isActive')} checked={form.isActive} disabled={isLastTopupLocked} onChange={(next) => patchForm({ isActive: next })} />
                </div>
              </section>

              {sensitiveChanged && (
                <section className="rounded-[16px] border border-warning-border bg-notice-soft p-5">
                  <FormFieldShell id="acc-audit-reason" label={t('providers:fields.auditReason')} error={errFor('auditReason')}>
                    <textarea
                      id="acc-audit-reason"
                      rows={2}
                      value={form.auditReason}
                      placeholder={t('providers:fields.auditReasonPlaceholder')}
                      onChange={(e) => patchForm({ auditReason: e.target.value })}
                      className={`admin-input resize-none bg-surface py-2.5 ${errFor('auditReason') ? 'admin-input--error' : ''}`}
                    />
                  </FormFieldShell>
                </section>
              )}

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
                  <span>{t('providers:pages.saveAccount')}</span>
                </button>
              </footer>
            </div>

            <div className="lg:sticky lg:top-6 lg:self-start">
              <PlatformAccountPreviewCard provider={selectedProvider} form={form} isArabic={isArabic} />
            </div>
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
          navigate('/finance/providers?tab=accounts');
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
