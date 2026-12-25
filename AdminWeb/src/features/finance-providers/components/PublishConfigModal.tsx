import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FormFieldShell } from '../../../shared/components/form/FormFieldShell.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { validateProviderConfigForm } from '../schemas/providersValidation.ts';
import type {
  FeeType,
  FinancialProviderConfigDto,
  FinancialProviderDto,
  IntegrationMode,
  ProviderConfigFormInput,
  ProvidersFieldError,
} from '../types/providers.types.ts';
import { buildProviderSelectItems } from './providerSelectItems.tsx';

export interface PublishConfigModalProps {
  open: boolean;
  baseConfig?: FinancialProviderConfigDto;
  providers: FinancialProviderDto[];
  configs: FinancialProviderConfigDto[];
  saving: boolean;
  serverError: string | null;
  onSubmit: (input: ProviderConfigFormInput) => void;
  onClose: () => void;
}

const INTEGRATION_MODES: readonly IntegrationMode[] = [
  'ManualReceiptOnly',
  'ApiGateway',
  'Hybrid',
] as const;

const FEE_TYPES: readonly FeeType[] = ['None', 'Fixed', 'Percentage'] as const;

function PublishConfigModalBody({
  baseConfig,
  providers,
  configs,
  saving,
  serverError,
  onSubmit,
  onClose,
}: Omit<PublishConfigModalProps, 'open'>) {
  const { t, i18n } = useTranslation(['providers', 'common']);
  const isArabic = i18n.language === 'ar';

  const [form, setForm] = useState<ProviderConfigFormInput>(() => ({
    financialProviderId: baseConfig?.financialProviderId ?? '',
    currencyCode: baseConfig?.currencyCode ?? '',
    integrationMode: baseConfig?.integrationMode ?? 'ManualReceiptOnly',
    feeType: baseConfig?.feeType ?? 'None',
    feeValue: baseConfig ? String(baseConfig.feeValue) : '0',
    minOperationAmount:
      baseConfig?.minOperationAmount !== null &&
      baseConfig?.minOperationAmount !== undefined
        ? String(baseConfig.minOperationAmount)
        : '',
    maxOperationAmount:
      baseConfig?.maxOperationAmount !== null &&
      baseConfig?.maxOperationAmount !== undefined
        ? String(baseConfig.maxOperationAmount)
        : '',
    vaultSecretRef: baseConfig?.vaultSecretRef ?? '',
    webhookEnabled: baseConfig?.webhookEnabled ?? false,
    isActive: baseConfig?.isActive ?? true,
    auditReason: '',
  }));
  const [fieldError, setFieldError] = useState<ProvidersFieldError | null>(null);

  const providerItems = useMemo(
    () =>
      buildProviderSelectItems(
        providers,
        isArabic,
        t('providers:fields.selectPlaceholder'),
      ),
    [providers, isArabic, t],
  );

  const errFor = (field: string): string | null =>
    fieldError && fieldError.field === field
      ? t(`providers:${fieldError.messageKey}`)
      : null;

  const latestVersion = configs
    .filter((c) => c.financialProviderId === form.financialProviderId)
    .reduce((max, c) => Math.max(max, c.configVersion), 0);
  const targetProvider = providers.find(
    (p) => p.providerId === form.financialProviderId,
  );
  const subtitle = targetProvider
    ? `${isArabic ? targetProvider.nameAr : targetProvider.nameEn} • v${latestVersion + 1}`
    : undefined;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = validateProviderConfigForm(form, true);
    if (err) {
      setFieldError(err);
      return;
    }
    onSubmit(form);
  };

  return (
    <CenteredModal
      open
      size="md"
      title={t('providers:drawer.createConfig')}
      subtitle={subtitle}
      closeAriaLabel={t('providers:drawer.closeAria')}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-semibold text-ink-body transition hover:bg-surface-subtle disabled:opacity-60"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="publish-config-form"
            disabled={saving}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-5 text-[13.5px] font-bold text-on-accent shadow-xs hover:bg-primary-hover disabled:opacity-60"
          >
            <AppIcon name="check" size="xs" />
            <span>{t('providers:drawer.publishConfigButton')}</span>
          </button>
        </div>
      }
    >
      <form
        id="publish-config-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        {serverError && (
          <div
            role="alert"
            className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
          >
            {serverError}
          </div>
        )}

        {!baseConfig && (
          <FormFieldShell
            id="cfg-provider"
            label={t('providers:fields.selectProvider')}
            error={errFor('financialProviderId')}
          >
            <SearchableSelect
              id="cfg-provider"
              name="financialProviderId"
              value={form.financialProviderId}
              items={providerItems}
              onValueChange={(value) => {
                setFieldError(null);
                setForm((p) => ({ ...p, financialProviderId: value }));
              }}
              className={`admin-input ${errFor('financialProviderId') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>
        )}

        <FormFieldShell
          id="cfg-currency"
          label={t('providers:fields.configCurrencyScope')}
          isGroup
        >
          <div id="cfg-currency" className="flex flex-wrap gap-1.5">
            {['', ...(targetProvider?.supportedCurrencies ?? ['YER', 'SAR', 'USD'])].map((cur) => {
              const active = form.currencyCode === cur;
              return (
                <button
                  key={cur || 'ALL'}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, currencyCode: cur }))}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[12px] font-bold transition ${
                    active
                      ? 'bg-primary text-on-accent shadow-xs'
                      : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-line hover:text-ink'
                  }`}
                >
                  {cur || t('providers:fields.allCurrenciesScope')}
                </button>
              );
            })}
          </div>
        </FormFieldShell>

        <FormFieldShell
          id="cfg-mode"
          label={t('providers:fields.integrationMode')}
          isGroup
        >
          <div
            id="cfg-mode"
            role="radiogroup"
            className="grid grid-cols-1 gap-2 sm:grid-cols-3"
          >
            {INTEGRATION_MODES.map((m) => {
              const isAvailable = m === 'ManualReceiptOnly';
              const selected = form.integrationMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={!isAvailable}
                  onClick={() => {
                    if (!isAvailable) return;
                    setFieldError(null);
                    setForm((p) => ({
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
                  <span className="text-[12.5px] font-bold text-ink">
                    {t(`providers:modes.${m}`)}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                      isAvailable
                        ? 'border border-primary-border bg-surface text-primary-text'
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
            {FEE_TYPES.map((ft) => (
              <button
                key={ft}
                type="button"
                role="radio"
                aria-checked={form.feeType === ft}
                onClick={() => {
                  setFieldError(null);
                  setForm((p) => ({
                    ...p,
                    feeType: ft,
                    feeValue: ft === 'None' ? '0' : p.feeValue,
                  }));
                }}
                className={`h-9 cursor-pointer rounded-[9px] text-[12.5px] font-bold transition ${
                  form.feeType === ft
                    ? 'bg-primary text-on-accent shadow-xs'
                    : 'text-ink-secondary hover:bg-surface hover:text-ink'
                }`}
              >
                {t(`providers:feeTypes.${ft}`)}
              </button>
            ))}
          </div>
        </FormFieldShell>

        {form.feeType !== 'None' && (
          <FormFieldShell
            id="cfg-fee-value"
            label={t('providers:fields.feeValue')}
            error={errFor('feeValue')}
          >
            <div className="relative">
              <input
                id="cfg-fee-value"
                type="number"
                min="0"
                step="0.01"
                dir="ltr"
                value={form.feeValue}
                onChange={(e) => {
                  setFieldError(null);
                  setForm((p) => ({ ...p, feeValue: e.target.value }));
                }}
                className={`admin-input pe-14 font-mono ${errFor('feeValue') ? 'admin-input--error' : ''}`}
              />
              <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-[11.5px] font-bold text-ink-muted">
                {form.feeType === 'Percentage' ? '%' : 'YER'}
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
              type="number"
              min="0.01"
              step="0.01"
              dir="ltr"
              value={form.minOperationAmount}
              onChange={(e) => {
                setFieldError(null);
                setForm((p) => ({ ...p, minOperationAmount: e.target.value }));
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
              type="number"
              min="0.01"
              step="0.01"
              dir="ltr"
              value={form.maxOperationAmount}
              onChange={(e) => {
                setFieldError(null);
                setForm((p) => ({ ...p, maxOperationAmount: e.target.value }));
              }}
              className={`admin-input font-mono ${errFor('maxOperationAmount') ? 'admin-input--error' : ''}`}
            />
          </FormFieldShell>
        </div>

        <FormFieldShell
          id="cfg-audit-reason"
          label={t('providers:fields.auditReason')}
          error={errFor('auditReason')}
        >
          <textarea
            id="cfg-audit-reason"
            rows={2}
            required
            value={form.auditReason}
            placeholder={t('providers:fields.auditReasonPlaceholder')}
            onChange={(e) => {
              setFieldError(null);
              setForm((p) => ({ ...p, auditReason: e.target.value }));
            }}
            className={`admin-input resize-none py-2.5 ${errFor('auditReason') ? 'admin-input--error' : ''}`}
          />
        </FormFieldShell>
      </form>
    </CenteredModal>
  );
}

/** Centered modal (Rule 11 compliant) for the short Publish Fee/Connection Version form. */
export function PublishConfigModal(props: PublishConfigModalProps) {
  if (!props.open) return null;
  const key = props.baseConfig
    ? `cfg-${props.baseConfig.financialProviderId}-v${props.baseConfig.configVersion}`
    : 'cfg-new';
  return <PublishConfigModalBody key={key} {...props} />;
}
