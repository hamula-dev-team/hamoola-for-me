import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
import {
  validatePlatformAccountForm,
  validateProviderConfigForm,
  validateProviderForm,
} from '../schemas/providersValidation.ts';
import {
  isSensitiveAccountEdit,
  type CountryOption,
  type CurrencyOption,
  type FeeType,
  type FinancialProviderConfigDto,
  type FinancialProviderDto,
  type IntegrationMode,
  type PlatformAccountFormInput,
  type PlatformFinancialAccountDto,
  type PlatformIdentifierType,
  type ProviderCategory,
  type ProviderConfigFormInput,
  type ProviderDrawerMode,
  type ProviderFormInput,
  type ProvidersFieldError,
} from '../types/providers.types.ts';
import { PaymentIconPicker } from './PaymentIconPicker.tsx';
import { ProviderBrandBadge } from './ProviderBrandBadge.tsx';

export type ProviderDrawerPayload =
  | { kind: 'provider'; id?: string; input: ProviderFormInput }
  | { kind: 'config'; input: ProviderConfigFormInput }
  | {
      kind: 'account';
      id?: string;
      input: PlatformAccountFormInput;
      auditReason?: string;
    };

export interface ProviderEntityDrawerProps {
  mode: ProviderDrawerMode | null;
  providers: FinancialProviderDto[];
  configs: FinancialProviderConfigDto[];
  currencyOptions: readonly CurrencyOption[];
  countryOptions: readonly CountryOption[];
  nextSortOrder: number;
  activePlatformTopupCount: number;
  saving: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onSubmit: (payload: ProviderDrawerPayload) => void;
  onRequestClose: () => void;
}

function getDrawerKey(mode: ProviderDrawerMode | null): string {
  if (!mode) return 'closed';
  if (mode.kind === 'provider') {
    return mode.item ? `prov-${mode.item.providerId}` : 'prov-create';
  }
  if (mode.kind === 'config') {
    return mode.baseConfig
      ? `cfg-${mode.baseConfig.financialProviderId}-v${mode.baseConfig.configVersion}`
      : 'cfg-create';
  }
  return mode.item ? `acc-${mode.item.platformAccountId}` : 'acc-create';
}

interface DrawerBodyProps {
  mode: ProviderDrawerMode;
  providers: FinancialProviderDto[];
  configs: FinancialProviderConfigDto[];
  currencyOptions: readonly CurrencyOption[];
  countryOptions: readonly CountryOption[];
  nextSortOrder: number;
  activePlatformTopupCount: number;
  saving: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onSubmit: (payload: ProviderDrawerPayload) => void;
  onRequestClose: () => void;
}

const PROVIDER_CATEGORIES: readonly ProviderCategory[] = [
  'Bank',
  'MobileEWallet',
  'PaymentGateway',
  'RemittanceNetwork',
] as const;

const INTEGRATION_MODES: readonly IntegrationMode[] = [
  'ManualReceiptOnly',
  'ApiGateway',
  'Hybrid',
] as const;

const FEE_TYPES: readonly FeeType[] = ['None', 'Fixed', 'Percentage'] as const;

const PLATFORM_IDENTIFIER_TYPES: readonly PlatformIdentifierType[] = [
  'BankAccountNumber',
  'WalletMobileNumber',
  'AlternativeAlias',
  'MerchantPosCode',
  'RemittanceRecipient',
  'IBAN',
] as const;

function ProviderEntityDrawerBody({
  mode,
  providers,
  configs,
  currencyOptions,
  countryOptions,
  nextSortOrder,
  activePlatformTopupCount,
  saving,
  serverError,
  onDirtyChange,
  onSubmit,
  onRequestClose,
}: DrawerBodyProps) {
  const { t, i18n } = useTranslation(['providers', 'common']);
  const isArabic = i18n.language === 'ar';

  const [providerForm, setProviderForm] = useState<ProviderFormInput>(() => {
    if (mode.kind === 'provider' && mode.item) {
      return {
        providerCode: mode.item.providerCode,
        providerCategory: mode.item.providerCategory,
        countryIso2: mode.item.countryIso2,
        nameAr: mode.item.nameAr,
        nameEn: mode.item.nameEn,
        logoUrl: mode.item.logoUrl ?? '',
        supportedCurrencies: [...mode.item.supportedCurrencies],
        supportsManualReceiptTopup: mode.item.supportsManualReceiptTopup,
        supportsApiTopup: mode.item.supportsApiTopup,
        supportsManualPayout: mode.item.supportsManualPayout,
        supportsApiPayout: mode.item.supportsApiPayout,
        isApiEnabled: mode.item.isApiEnabled,
        sortOrder: mode.item.sortOrder,
        isActive: mode.item.isActive,
      };
    }
    return {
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
    };
  });

  const [configForm, setConfigForm] = useState<ProviderConfigFormInput>(() => {
    if (mode.kind === 'config' && mode.baseConfig) {
      return {
        financialProviderId: mode.baseConfig.financialProviderId,
        integrationMode: mode.baseConfig.integrationMode,
        feeType: mode.baseConfig.feeType,
        feeValue: String(mode.baseConfig.feeValue),
        minOperationAmount:
          mode.baseConfig.minOperationAmount !== null
            ? String(mode.baseConfig.minOperationAmount)
            : '',
        maxOperationAmount:
          mode.baseConfig.maxOperationAmount !== null
            ? String(mode.baseConfig.maxOperationAmount)
            : '',
        vaultSecretRef: mode.baseConfig.vaultSecretRef ?? '',
        webhookEnabled: mode.baseConfig.webhookEnabled,
        isActive: mode.baseConfig.isActive,
        auditReason: '',
      };
    }
    return {
      financialProviderId:
        mode.kind === 'config' ? (mode.preselectedProviderId ?? '') : '',
      integrationMode: 'ManualReceiptOnly',
      feeType: 'None',
      feeValue: '0',
      minOperationAmount: '',
      maxOperationAmount: '',
      vaultSecretRef: '',
      webhookEnabled: false,
      isActive: true,
      auditReason: '',
    };
  });

  const [accountForm, setAccountForm] = useState<PlatformAccountFormInput>(
    () => {
      if (mode.kind === 'account' && mode.item) {
        return {
          financialProviderId: mode.item.financialProviderId,
          currencyCode: mode.item.currencyCode,
          identifierType: mode.item.identifierType ?? 'BankAccountNumber',
          accountDisplayNameAr: mode.item.accountDisplayNameAr,
          accountDisplayNameEn: mode.item.accountDisplayNameEn,
          accountHolderName: mode.item.accountHolderName,
          accountNumberOrIdentifier: mode.item.accountNumberOrIdentifier,
          branchOrRoutingNotes: mode.item.branchOrRoutingNotes ?? '',
          dailyCollectionLimit:
            mode.item.dailyCollectionLimit !== null
              ? String(mode.item.dailyCollectionLimit)
              : '',
          isAllowedForTopup: mode.item.isAllowedForTopup,
          isAllowedForPayoutSource: mode.item.isAllowedForPayoutSource,
          sortOrder: mode.item.sortOrder,
          isActive: mode.item.isActive,
          auditReason: '',
        };
      }
      return {
        financialProviderId: '',
        currencyCode: currencyOptions[0]?.code ?? 'YER',
        identifierType: 'BankAccountNumber',
        accountDisplayNameAr: '',
        accountDisplayNameEn: '',
        accountHolderName: '',
        accountNumberOrIdentifier: '',
        branchOrRoutingNotes: '',
        dailyCollectionLimit: '',
        isAllowedForTopup: true,
        isAllowedForPayoutSource: false,
        sortOrder: nextSortOrder,
        isActive: true,
        auditReason: '',
      };
    },
  );

  const [fieldError, setFieldError] = useState<ProvidersFieldError | null>(
    null,
  );

  const errFor = (field: string): string | null =>
    fieldError && fieldError.field === field
      ? t(`providers:${fieldError.messageKey}`)
      : null;

  const markDirty = () => {
    setFieldError(null);
    onDirtyChange(true);
  };

  const selectedConfigLatestVersion =
    mode.kind === 'config'
      ? configs
          .filter((c) => c.financialProviderId === configForm.financialProviderId)
          .reduce((max, c) => Math.max(max, c.configVersion), 0)
      : 0;
  const nextConfigVersion = selectedConfigLatestVersion + 1;
  const isPublishingOverExistingConfig = true;

  const accountItem: PlatformFinancialAccountDto | undefined =
    mode.kind === 'account' ? mode.item : undefined;
  const accountSensitiveChanged = accountItem
    ? isSensitiveAccountEdit(accountItem, accountForm)
    : false;
  const isLastPlatformAccountLocked = Boolean(
    accountItem &&
      accountItem.isActive &&
      accountItem.isAllowedForTopup &&
      activePlatformTopupCount <= 1,
  );

  const selectedAccountProvider = providers.find(
    (p) => p.providerId === accountForm.financialProviderId,
  );
  const availableCurrenciesForAccount = selectedAccountProvider
    ? currencyOptions.filter(
        (c) =>
          selectedAccountProvider.supportedCurrencies.includes(c.code) ||
          c.code === accountForm.currencyCode,
      )
    : currencyOptions;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (mode.kind === 'provider') {
      const err = validateProviderForm(providerForm, mode.item);
      if (err) {
        setFieldError(err);
        return;
      }
      onSubmit({
        kind: 'provider',
        id: mode.item?.providerId,
        input: providerForm,
      });
      return;
    }

    if (mode.kind === 'config') {
      const err = validateProviderConfigForm(
        configForm,
        isPublishingOverExistingConfig,
      );
      if (err) {
        setFieldError(err);
        return;
      }
      onSubmit({ kind: 'config', input: configForm });
      return;
    }

    const err = validatePlatformAccountForm(
      accountForm,
      accountItem,
      activePlatformTopupCount,
    );
    if (err) {
      setFieldError(err);
      return;
    }
    onSubmit({
      kind: 'account',
      id: accountItem?.platformAccountId,
      input: accountForm,
      auditReason: accountSensitiveChanged
        ? accountForm.auditReason.trim()
        : undefined,
    });
  };

  const getTitle = () => {
    if (mode.kind === 'provider') {
      return mode.item
        ? t('providers:drawer.editProvider', {
            name: isArabic ? mode.item.nameAr : mode.item.nameEn,
          })
        : t('providers:drawer.createProvider');
    }
    if (mode.kind === 'config') {
      const prov = providers.find(
        (p) => p.providerId === configForm.financialProviderId,
      );
      return prov
        ? t('providers:drawer.editConfig', {
            name: isArabic ? prov.nameAr : prov.nameEn,
          })
        : t('providers:drawer.createConfig');
    }
    return mode.item
      ? t('providers:drawer.editAccount', {
          name: isArabic
            ? mode.item.accountDisplayNameAr
            : mode.item.accountDisplayNameEn,
        })
      : t('providers:drawer.createAccount');
  };

  const footerContent = (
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
        form="provider-entity-drawer-form"
        disabled={saving}
        className="admin-btn-press inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
      >
        <AppIcon name="check" size="xs" />
        <span>
          {mode.kind === 'config'
            ? t('providers:drawer.publishConfigButton')
            : t('common:actions.save')}
        </span>
      </button>
    </div>
  );

  const selectedConfigProvider =
    mode.kind === 'config'
      ? providers.find((p) => p.providerId === configForm.financialProviderId)
      : undefined;
  const configSubtitle = selectedConfigProvider
    ? `${isArabic ? selectedConfigProvider.nameAr : selectedConfigProvider.nameEn} • v${nextConfigVersion}`
    : `v${nextConfigVersion}`;

  const formContent = (
      <form
        id="provider-entity-drawer-form"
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

        {/* TAB 1: FINANCIAL PROVIDER FORM */}
        {mode.kind === 'provider' && (
          <>
            <div className="flex items-center gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
              <ProviderBrandBadge
                providerCode={providerForm.providerCode || 'NEW'}
                category={providerForm.providerCategory}
                logoUrl={providerForm.logoUrl}
                alt={providerForm.nameAr || 'Provider'}
              />
              <div className="min-w-0 flex-1">
                <FormFieldShell
                  id="prv-code"
                  label={t('providers:fields.providerCode')}
                  hint={
                    mode.item
                      ? t('providers:drawer.immutableCodeNote')
                      : t('providers:fields.providerCodeHint')
                  }
                  error={errFor('providerCode')}
                >
                  <input
                    id="prv-code"
                    name="providerCode"
                    type="text"
                    dir="ltr"
                    disabled={Boolean(mode.item)}
                    placeholder="KURIMI"
                    value={providerForm.providerCode}
                    onChange={(e) => {
                      markDirty();
                      setProviderForm((p) => ({
                        ...p,
                        providerCode: e.target.value.toUpperCase(),
                      }));
                    }}
                    className={`admin-input font-mono ${errFor('providerCode') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormFieldShell
                id="prv-category"
                label={t('providers:fields.providerCategory')}
              >
                <SearchableSelect
                  id="prv-category"
                  name="providerCategory"
                  value={providerForm.providerCategory}
                  onValueChange={(value) => {
                    markDirty();
                    setProviderForm((p) => ({
                      ...p,
                      providerCategory: value as ProviderCategory,
                    }));
                  }}
                  className="admin-input"
                >
                  {PROVIDER_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t(`providers:categories.${cat}`)}
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>

              <FormFieldShell
                id="prv-country"
                label={t('providers:fields.countryIso2')}
                error={errFor('countryIso2')}
              >
                <SearchableSelect
                  id="prv-country"
                  name="countryIso2"
                  value={providerForm.countryIso2}
                  onValueChange={(value) => {
                    markDirty();
                    setProviderForm((p) => ({
                      ...p,
                      countryIso2: value,
                    }));
                  }}
                  className={`admin-input ${errFor('countryIso2') ? 'admin-input--error' : ''}`}
                >
                  {countryOptions.map((c) => (
                    <option key={c.iso2} value={c.iso2}>
                      {isArabic ? c.labelAr : c.labelEn} ({c.iso2})
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>
            </div>

            <FormFieldShell
              id="prv-name-ar"
              label={t('providers:fields.nameAr')}
              error={errFor('nameAr')}
            >
              <input
                id="prv-name-ar"
                name="nameAr"
                type="text"
                dir="rtl"
                placeholder={t('providers:form.nameArPlaceholder')}
                value={providerForm.nameAr}
                onChange={(e) => {
                  markDirty();
                  setProviderForm((p) => ({ ...p, nameAr: e.target.value }));
                }}
                className={`admin-input ${errFor('nameAr') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>

            <FormFieldShell
              id="prv-name-en"
              label={t('providers:fields.nameEn')}
              error={errFor('nameEn')}
            >
              <input
                id="prv-name-en"
                name="nameEn"
                type="text"
                dir="ltr"
                placeholder="Kuraimi Islamic Bank"
                value={providerForm.nameEn}
                onChange={(e) => {
                  markDirty();
                  setProviderForm((p) => ({ ...p, nameEn: e.target.value }));
                }}
                className={`admin-input ${errFor('nameEn') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>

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
                value={providerForm.logoUrl}
                onChange={(e) => {
                  markDirty();
                  setProviderForm((p) => ({ ...p, logoUrl: e.target.value }));
                }}
                className={`admin-input font-mono text-[12.5px] ${errFor('logoUrl') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>

            <PaymentIconPicker
              value={providerForm.logoUrl}
              onChange={(nextLogoUrl) => {
                markDirty();
                setProviderForm((p) => ({ ...p, logoUrl: nextLogoUrl }));
              }}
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
                className={`grid grid-cols-3 gap-2 rounded-[12px] border p-3 ${
                  errFor('supportedCurrencies')
                    ? 'border-danger bg-danger-subtle'
                    : 'border-line-subtle bg-surface-subtle'
                }`}
              >
                {currencyOptions.map((cur) => {
                  const checked = providerForm.supportedCurrencies.includes(
                    cur.code,
                  );
                  return (
                    <label
                      key={cur.code}
                      htmlFor={`prv-cur-chk-${cur.code}`}
                      className={`flex cursor-pointer items-center gap-2 rounded-[9px] border px-2.5 py-2 text-[12.5px] font-bold transition ${
                        checked
                          ? 'border-primary bg-primary-soft text-primary-text'
                          : 'border-line-subtle bg-surface text-ink-body'
                      }`}
                    >
                      <input
                        id={`prv-cur-chk-${cur.code}`}
                        name={`supportedCurrency_${cur.code}`}
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          markDirty();
                          setProviderForm((p) => ({
                            ...p,
                            supportedCurrencies: checked
                              ? p.supportedCurrencies.filter(
                                  (c) => c !== cur.code,
                                )
                              : [...p.supportedCurrencies, cur.code],
                          }));
                        }}
                        className="h-4 w-4 rounded border-line text-primary-text focus:ring-primary"
                      />
                      <span className="font-mono">{cur.code}</span>
                    </label>
                  );
                })}
              </div>
            </FormFieldShell>

            <div className="space-y-2">
              <ToggleFieldRow
                id="prv-manual-topup"
                label={t('providers:fields.supportsManualTopup')}
                checked={providerForm.supportsManualReceiptTopup}
                onChange={(next) => {
                  markDirty();
                  setProviderForm((p) => ({
                    ...p,
                    supportsManualReceiptTopup: next,
                  }));
                }}
              />
              <ToggleFieldRow
                id="prv-api-topup"
                label={t('providers:fields.supportsApiTopup')}
                checked={providerForm.supportsApiTopup}
                onChange={(next) => {
                  markDirty();
                  setProviderForm((p) => ({ ...p, supportsApiTopup: next }));
                }}
              />
              <ToggleFieldRow
                id="prv-manual-payout"
                label={t('providers:fields.supportsManualPayout')}
                checked={providerForm.supportsManualPayout}
                onChange={(next) => {
                  markDirty();
                  setProviderForm((p) => ({
                    ...p,
                    supportsManualPayout: next,
                  }));
                }}
              />
              <ToggleFieldRow
                id="prv-api-payout"
                label={t('providers:fields.supportsApiPayout')}
                checked={providerForm.supportsApiPayout}
                onChange={(next) => {
                  markDirty();
                  setProviderForm((p) => ({ ...p, supportsApiPayout: next }));
                }}
              />
              <ToggleFieldRow
                id="prv-api-enabled"
                label={t('providers:fields.isApiEnabled')}
                checked={providerForm.isApiEnabled}
                onChange={(next) => {
                  markDirty();
                  setProviderForm((p) => ({ ...p, isApiEnabled: next }));
                }}
              />
            </div>

            <FormFieldShell
              id="prv-sort-order"
              label={t('providers:fields.sortOrder')}
              error={errFor('sortOrder')}
            >
              <input
                id="prv-sort-order"
                name="sortOrder"
                type="number"
                min="0"
                step="1"
                dir="ltr"
                value={providerForm.sortOrder}
                onChange={(e) => {
                  markDirty();
                  setProviderForm((p) => ({
                    ...p,
                    sortOrder: Number(e.target.value),
                  }));
                }}
                className={`admin-input font-mono ${errFor('sortOrder') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>

            <ToggleFieldRow
              id="prv-is-active"
              label={t('providers:fields.isActive')}
              checked={providerForm.isActive}
              onChange={(next) => {
                markDirty();
                setProviderForm((p) => ({ ...p, isActive: next }));
              }}
            />
          </>
        )}

        {/* TAB 2: VERSIONED PROVIDER CONFIGURATION FORM */}
        {mode.kind === 'config' && (
          <>
            {!mode.baseConfig && (
              <FormFieldShell
                id="cfg-provider"
                label={t('providers:fields.selectProvider')}
                error={errFor('financialProviderId')}
              >
                <SearchableSelect
                  id="cfg-provider"
                  name="financialProviderId"
                  value={configForm.financialProviderId}
                  onValueChange={(value) => {
                    markDirty();
                    setConfigForm((p) => ({
                      ...p,
                      financialProviderId: value,
                    }));
                  }}
                  className={`admin-input ${errFor('financialProviderId') ? 'admin-input--error' : ''}`}
                >
                  <option value="">{t('providers:fields.selectPlaceholder')}</option>
                  {providers.map((p) => (
                    <option key={p.providerId} value={p.providerId}>
                      {isArabic ? p.nameAr : p.nameEn}
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>
            )}

            <FormFieldShell
              id="cfg-mode"
              label={t('providers:fields.integrationMode')}
              isGroup
            >
              <div
                id="cfg-mode"
                role="radiogroup"
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
              >
                {INTEGRATION_MODES.map((m) => {
                  const isAvailable = m === 'ManualReceiptOnly';
                  const selected = configForm.integrationMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!isAvailable}
                      onClick={() => {
                        if (!isAvailable) return;
                        markDirty();
                        setConfigForm((p) => ({
                          ...p,
                          integrationMode: m,
                          vaultSecretRef: '',
                          webhookEnabled: false,
                        }));
                      }}
                      className={`flex flex-col items-start justify-between gap-2 rounded-[12px] border p-3 text-start transition ${
                        !isAvailable
                          ? 'cursor-not-allowed border-dashed border-line bg-surface-subtle opacity-65'
                          : selected
                            ? 'cursor-pointer border-primary bg-primary-soft ring-1 ring-primary'
                            : 'cursor-pointer border-line bg-surface hover:border-primary/40'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-[12.5px] font-bold text-ink">
                          {t(`providers:modes.${m}`)}
                        </span>
                        {selected && isAvailable && (
                          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-on-accent">
                            <AppIcon name="check" size="xs" />
                          </span>
                        )}
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                          isAvailable
                            ? 'bg-surface text-primary-text border border-primary-border'
                            : 'bg-canvas text-ink-muted'
                        }`}
                      >
                        {isAvailable
                          ? t('providers:modeBadges.availableNow')
                          : t('providers:modeBadges.comingSoon')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </FormFieldShell>

            <FormFieldShell
              id="cfg-fee-type"
              label={t('providers:fields.feeType')}
              isGroup
            >
              <div
                id="cfg-fee-type"
                role="radiogroup"
                className="grid grid-cols-3 gap-1 rounded-[12px] border border-line bg-surface-subtle p-1"
              >
                {FEE_TYPES.map((ft) => {
                  const selected = configForm.feeType === ft;
                  return (
                    <button
                      key={ft}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        markDirty();
                        setConfigForm((p) => ({
                          ...p,
                          feeType: ft,
                          feeValue: ft === 'None' ? '0' : p.feeValue,
                        }));
                      }}
                      className={`h-9 cursor-pointer rounded-[9px] text-[12.5px] font-bold transition ${
                        selected
                          ? 'bg-primary text-on-accent shadow-xs'
                          : 'text-ink-secondary hover:bg-surface hover:text-ink'
                      }`}
                    >
                      {t(`providers:feeTypes.${ft}`)}
                    </button>
                  );
                })}
              </div>
            </FormFieldShell>

            {configForm.feeType !== 'None' && (
              <FormFieldShell
                id="cfg-fee-value"
                label={t('providers:fields.feeValue')}
                error={errFor('feeValue')}
              >
                <div className="relative">
                  <input
                    id="cfg-fee-value"
                    name="feeValue"
                    type="number"
                    min="0"
                    step="0.01"
                    dir="ltr"
                    value={configForm.feeValue}
                    onChange={(e) => {
                      markDirty();
                      setConfigForm((p) => ({
                        ...p,
                        feeValue: e.target.value,
                      }));
                    }}
                    className={`admin-input pe-14 font-mono ${errFor('feeValue') ? 'admin-input--error' : ''}`}
                  />
                  <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-[11.5px] font-bold text-ink-muted">
                    {configForm.feeType === 'Percentage' ? '%' : 'YER'}
                  </span>
                </div>
              </FormFieldShell>
            )}

            <div className="grid grid-cols-2 gap-3">
              <FormFieldShell
                id="cfg-min-op"
                label={t('providers:fields.minOperationAmount')}
                error={errFor('minOperationAmount')}
              >
                <input
                  id="cfg-min-op"
                  name="minOperationAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  dir="ltr"
                  value={configForm.minOperationAmount}
                  onChange={(e) => {
                    markDirty();
                    setConfigForm((p) => ({
                      ...p,
                      minOperationAmount: e.target.value,
                    }));
                  }}
                  className={`admin-input font-mono ${errFor('minOperationAmount') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell
                id="cfg-max-op"
                label={t('providers:fields.maxOperationAmount')}
                error={errFor('maxOperationAmount')}
              >
                <input
                  id="cfg-max-op"
                  name="maxOperationAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  dir="ltr"
                  value={configForm.maxOperationAmount}
                  onChange={(e) => {
                    markDirty();
                    setConfigForm((p) => ({
                      ...p,
                      maxOperationAmount: e.target.value,
                    }));
                  }}
                  className={`admin-input font-mono ${errFor('maxOperationAmount') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>
            </div>

            <div className="flex items-start gap-2 rounded-[12px] border border-primary-border bg-primary-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-primary-text">
              <AppIcon name="info" size="sm" />
              <span>{t('providers:drawer.configVersionHint')}</span>
            </div>

            <FormFieldShell
              id="cfg-audit-reason"
              label={t('providers:fields.auditReason')}
              error={errFor('auditReason')}
            >
              <textarea
                id="cfg-audit-reason"
                name="configAuditReason"
                rows={2}
                required
                value={configForm.auditReason}
                placeholder={t('providers:fields.auditReasonPlaceholder')}
                onChange={(e) => {
                  markDirty();
                  setConfigForm((p) => ({
                    ...p,
                    auditReason: e.target.value,
                  }));
                }}
                className={`admin-input resize-none ${errFor('auditReason') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>
          </>
        )}

        {/* TAB 3: HMAOULA PLATFORM ACCOUNT FORM */}
        {mode.kind === 'account' && (
          <>
            {/* Auto 1:1 Ledger Binding Notice or Read-Only Ledger Reference */}
            <div className="flex items-start gap-2 rounded-[12px] border border-info-border bg-info-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-info-strong">
              <AppIcon name="lock" size="sm" />
              <div className="min-w-0 flex-1">
                {accountItem ? (
                  <>
                    <p>{t('providers:drawer.linkedLedgerReadonly')}</p>
                    <p className="mt-1 font-mono text-[12px] text-ink">
                      {accountItem.linkedLedgerAccountCode ||
                        accountItem.linkedLedgerAccountId}
                    </p>
                  </>
                ) : (
                  <p>{t('providers:drawer.autoLedgerNotice')}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormFieldShell
                id="acc-provider"
                label={t('providers:fields.selectProvider')}
                hint={
                  accountItem
                    ? t('providers:drawer.immutableAccountKeysNote')
                    : undefined
                }
                error={errFor('financialProviderId')}
              >
                <SearchableSelect
                  id="acc-provider"
                  name="accountProviderId"
                  disabled={Boolean(accountItem)}
                  value={accountForm.financialProviderId}
                  onValueChange={(value) => {
                    const nextProvId = value;
                    const prov = providers.find(
                      (p) => p.providerId === nextProvId,
                    );
                    markDirty();
                    setAccountForm((p) => {
                      const nextIdentifierType: PlatformIdentifierType =
                        prov?.providerCategory === 'MobileEWallet'
                          ? 'WalletMobileNumber'
                          : prov?.providerCategory === 'RemittanceNetwork'
                            ? 'RemittanceRecipient'
                            : 'BankAccountNumber';
                      return {
                        ...p,
                        financialProviderId: nextProvId,
                        identifierType: accountItem
                          ? p.identifierType
                          : nextIdentifierType,
                        currencyCode:
                          prov &&
                          !prov.supportedCurrencies.includes(p.currencyCode)
                            ? (prov.supportedCurrencies[0] ?? p.currencyCode)
                            : p.currencyCode,
                      };
                    });
                  }}
                  className={`admin-input ${errFor('financialProviderId') ? 'admin-input--error' : ''}`}
                >
                  <option value="">
                    {t('providers:fields.selectPlaceholder')}
                  </option>
                  {providers.map((p) => (
                    <option key={p.providerId} value={p.providerId}>
                      {isArabic ? p.nameAr : p.nameEn}
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>

              <FormFieldShell
                id="acc-currency"
                label={t('providers:fields.currencyCode')}
                error={errFor('currencyCode')}
              >
                <SearchableSelect
                  id="acc-currency"
                  name="accountCurrencyCode"
                  disabled={Boolean(accountItem)}
                  value={accountForm.currencyCode}
                  onValueChange={(value) => {
                    markDirty();
                    setAccountForm((p) => ({
                      ...p,
                      currencyCode: value,
                    }));
                  }}
                  className={`admin-input font-mono ${errFor('currencyCode') ? 'admin-input--error' : ''}`}
                >
                  <option value="">
                    {t('providers:fields.selectPlaceholder')}
                  </option>
                  {availableCurrenciesForAccount.map((cur) => (
                    <option key={cur.code} value={cur.code}>
                      {cur.code} — {isArabic ? cur.labelAr : cur.labelEn}
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>
            </div>

            <FormFieldShell
              id="acc-identifier-type"
              label={t('providers:fields.identifierType')}
              error={errFor('identifierType')}
            >
              <SearchableSelect
                id="acc-identifier-type"
                name="accountIdentifierType"
                value={accountForm.identifierType}
                onValueChange={(value) => {
                  markDirty();
                  setAccountForm((p) => ({
                    ...p,
                    identifierType: value as PlatformIdentifierType,
                  }));
                }}
                className="admin-input"
              >
                {PLATFORM_IDENTIFIER_TYPES.map((idType) => (
                  <option key={idType} value={idType}>
                    {t(`providers:identifierTypes.${idType}`)}
                  </option>
                ))}
              </SearchableSelect>
            </FormFieldShell>

            <FormFieldShell
              id="acc-display-ar"
              label={t('providers:fields.accountDisplayNameAr')}
              error={errFor('accountDisplayNameAr')}
            >
              <input
                id="acc-display-ar"
                name="accountDisplayNameAr"
                type="text"
                dir="rtl"
                placeholder={t('providers:form.accountDisplayNameArPlaceholder')}
                value={accountForm.accountDisplayNameAr}
                onChange={(e) => {
                  markDirty();
                  setAccountForm((p) => ({
                    ...p,
                    accountDisplayNameAr: e.target.value,
                  }));
                }}
                className={`admin-input ${errFor('accountDisplayNameAr') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>

            <FormFieldShell
              id="acc-display-en"
              label={t('providers:fields.accountDisplayNameEn')}
              error={errFor('accountDisplayNameEn')}
            >
              <input
                id="acc-display-en"
                name="accountDisplayNameEn"
                type="text"
                dir="ltr"
                placeholder="Hamoula Main Account — Kuraimi (YER)"
                value={accountForm.accountDisplayNameEn}
                onChange={(e) => {
                  markDirty();
                  setAccountForm((p) => ({
                    ...p,
                    accountDisplayNameEn: e.target.value,
                  }));
                }}
                className={`admin-input ${errFor('accountDisplayNameEn') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>

            <FormFieldShell
              id="acc-holder"
              label={t('providers:fields.accountHolderName')}
              error={errFor('accountHolderName')}
            >
              <input
                id="acc-holder"
                name="accountHolderName"
                type="text"
                placeholder={t('providers:form.accountHolderPlaceholder')}
                value={accountForm.accountHolderName}
                onChange={(e) => {
                  markDirty();
                  setAccountForm((p) => ({
                    ...p,
                    accountHolderName: e.target.value,
                  }));
                }}
                className={`admin-input ${errFor('accountHolderName') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormFieldShell
                id="acc-number"
                label={t('providers:fields.accountNumberOrIdentifier')}
                hint={
                  accountForm.identifierType === 'WalletMobileNumber' ||
                  accountForm.identifierType === 'AlternativeAlias' ||
                  accountForm.identifierType === 'RemittanceRecipient'
                    ? t('providers:fields.max9DigitsHint')
                    : undefined
                }
                error={errFor('accountNumberOrIdentifier')}
              >
                <input
                  id="acc-number"
                  name="accountNumberOrIdentifier"
                  type="text"
                  inputMode={
                    accountForm.identifierType === 'WalletMobileNumber' ||
                    accountForm.identifierType === 'AlternativeAlias' ||
                    accountForm.identifierType === 'RemittanceRecipient'
                      ? 'numeric'
                      : 'text'
                  }
                  maxLength={
                    accountForm.identifierType === 'WalletMobileNumber' ||
                    accountForm.identifierType === 'AlternativeAlias' ||
                    accountForm.identifierType === 'RemittanceRecipient'
                      ? 9
                      : undefined
                  }
                  dir="ltr"
                  placeholder={
                    accountForm.identifierType === 'WalletMobileNumber' ||
                    accountForm.identifierType === 'RemittanceRecipient'
                      ? '770123456'
                      : accountForm.identifierType === 'AlternativeAlias'
                        ? '123456789'
                        : '3012345678'
                  }
                  value={accountForm.accountNumberOrIdentifier}
                  onChange={(e) => {
                    markDirty();
                    setAccountForm((p) => ({
                      ...p,
                      accountNumberOrIdentifier: e.target.value,
                    }));
                  }}
                  className={`admin-input font-mono ${errFor('accountNumberOrIdentifier') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell
                id="acc-daily-limit"
                label={t('providers:fields.dailyCollectionLimit')}
                error={errFor('dailyCollectionLimit')}
              >
                <input
                  id="acc-daily-limit"
                  name="dailyCollectionLimit"
                  type="number"
                  min="1"
                  step="1"
                  dir="ltr"
                  value={accountForm.dailyCollectionLimit}
                  onChange={(e) => {
                    markDirty();
                    setAccountForm((p) => ({
                      ...p,
                      dailyCollectionLimit: e.target.value,
                    }));
                  }}
                  className={`admin-input font-mono ${errFor('dailyCollectionLimit') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>
            </div>

            <FormFieldShell
              id="acc-notes"
              label={t('providers:fields.branchOrRoutingNotes')}
            >
              <input
                id="acc-notes"
                name="branchOrRoutingNotes"
                type="text"
                value={accountForm.branchOrRoutingNotes}
                onChange={(e) => {
                  markDirty();
                  setAccountForm((p) => ({
                    ...p,
                    branchOrRoutingNotes: e.target.value,
                  }));
                }}
                className="admin-input"
              />
            </FormFieldShell>

            <ToggleFieldRow
              id="acc-allow-topup"
              label={t('providers:fields.isAllowedForTopup')}
              checked={accountForm.isAllowedForTopup}
              disabled={isLastPlatformAccountLocked}
              onChange={(next) => {
                markDirty();
                setAccountForm((p) => ({ ...p, isAllowedForTopup: next }));
              }}
            />

            <ToggleFieldRow
              id="acc-allow-payout"
              label={t('providers:fields.isAllowedForPayoutSource')}
              checked={accountForm.isAllowedForPayoutSource}
              onChange={(next) => {
                markDirty();
                setAccountForm((p) => ({
                  ...p,
                  isAllowedForPayoutSource: next,
                }));
              }}
            />

            <FormFieldShell
              id="acc-sort-order"
              label={t('providers:fields.sortOrder')}
              error={errFor('sortOrder')}
            >
              <input
                id="acc-sort-order"
                name="accountSortOrder"
                type="number"
                min="0"
                step="1"
                dir="ltr"
                value={accountForm.sortOrder}
                onChange={(e) => {
                  markDirty();
                  setAccountForm((p) => ({
                    ...p,
                    sortOrder: Number(e.target.value),
                  }));
                }}
                className={`admin-input font-mono ${errFor('sortOrder') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>

            <ToggleFieldRow
              id="acc-is-active"
              label={t('providers:fields.isActive')}
              checked={accountForm.isActive}
              disabled={isLastPlatformAccountLocked}
              onChange={(next) => {
                markDirty();
                setAccountForm((p) => ({ ...p, isActive: next }));
              }}
            />

            {accountSensitiveChanged && (
              <div className="space-y-2 rounded-[12px] border border-warning-border bg-notice-soft p-3.5">
                <FormFieldShell
                  id="acc-audit-reason"
                  label={t('providers:fields.auditReason')}
                  error={errFor('auditReason')}
                >
                  <textarea
                    id="acc-audit-reason"
                    name="accountAuditReason"
                    rows={2}
                    value={accountForm.auditReason}
                    placeholder={t('providers:fields.auditReasonPlaceholder')}
                    onChange={(e) => {
                      markDirty();
                      setAccountForm((p) => ({
                        ...p,
                        auditReason: e.target.value,
                      }));
                    }}
                    className={`admin-input resize-none bg-surface ${errFor('auditReason') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>
              </div>
            )}
          </>
        )}
      </form>
  );

  if (mode.kind === 'config') {
    return (
      <CenteredModal
        open
        size="md"
        title={getTitle()}
        subtitle={configSubtitle}
        closeAriaLabel={t('providers:drawer.closeAria')}
        onClose={onRequestClose}
        footer={footerContent}
      >
        {formContent}
      </CenteredModal>
    );
  }

  return (
    <SlideOverDrawer
      open
      title={getTitle()}
      closeAriaLabel={t('providers:drawer.closeAria')}
      onClose={onRequestClose}
      footer={footerContent}
    >
      {formContent}
    </SlideOverDrawer>
  );
}

/** Key-mounted financial providers, versioned configs & platform accounts drawer. */
export function ProviderEntityDrawer(props: ProviderEntityDrawerProps) {
  if (!props.mode) {
    return null;
  }

  return (
    <ProviderEntityDrawerBody
      key={getDrawerKey(props.mode)}
      {...props}
      mode={props.mode}
    />
  );
}
