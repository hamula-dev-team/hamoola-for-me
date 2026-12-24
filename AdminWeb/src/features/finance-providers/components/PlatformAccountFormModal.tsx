import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FormFieldShell,
  ToggleFieldRow,
} from '../../../shared/components/form/FormFieldShell.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { validatePlatformAccountForm } from '../schemas/providersValidation.ts';
import {
  isSensitiveAccountEdit,
  type CurrencyOption,
  type FinancialProviderDto,
  type PlatformAccountFormInput,
  type PlatformFinancialAccountDto,
  type PlatformIdentifierType,
  type ProvidersFieldError,
} from '../types/providers.types.ts';
import { PlatformAccountPreviewCard } from './PlatformAccountPreviewCard.tsx';
import { buildProviderSelectItems } from './providerSelectItems.tsx';

export interface PlatformAccountFormModalProps {
  open: boolean;
  editingAccount?: PlatformFinancialAccountDto;
  preselectedProviderId?: string;
  preselectedCurrency?: string;
  providers: FinancialProviderDto[];
  allAccounts: PlatformFinancialAccountDto[];
  currencyOptions: readonly CurrencyOption[];
  nextSortOrder: number;
  saving: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onSubmit: (
    id: string | undefined,
    input: PlatformAccountFormInput,
    auditReason?: string,
  ) => void;
  onClose: () => void;
}

const IDENTIFIER_TYPES: readonly PlatformIdentifierType[] = [
  'BankAccountNumber',
  'WalletMobileNumber',
  'AlternativeAlias',
  'MerchantPosCode',
  'RemittanceRecipient',
  'IBAN',
] as const;

function PlatformAccountFormModalBody({
  editingAccount,
  preselectedProviderId,
  preselectedCurrency,
  providers,
  allAccounts,
  currencyOptions,
  nextSortOrder,
  saving,
  serverError,
  onDirtyChange,
  onSubmit,
  onClose,
}: Omit<PlatformAccountFormModalProps, 'open'>) {
  const { t, i18n } = useTranslation(['providers', 'common']);
  const isArabic = i18n.language === 'ar';
  const isEdit = Boolean(editingAccount);

  const [form, setForm] = useState<PlatformAccountFormInput>(() => {
    if (editingAccount) {
      return {
        financialProviderId: editingAccount.financialProviderId,
        currencyCode: editingAccount.currencyCode,
        identifierType: editingAccount.identifierType ?? 'BankAccountNumber',
        accountDisplayNameAr: editingAccount.accountDisplayNameAr,
        accountDisplayNameEn: editingAccount.accountDisplayNameEn,
        accountHolderName: editingAccount.accountHolderName,
        accountNumberOrIdentifier: editingAccount.accountNumberOrIdentifier,
        branchOrRoutingNotes: editingAccount.branchOrRoutingNotes ?? '',
        dailyCollectionLimit:
          editingAccount.dailyCollectionLimit !== null
            ? String(editingAccount.dailyCollectionLimit)
            : '',
        isAllowedForTopup: editingAccount.isAllowedForTopup,
        isAllowedForPayoutSource: editingAccount.isAllowedForPayoutSource,
        sortOrder: editingAccount.sortOrder,
        isActive: editingAccount.isActive,
        auditReason: '',
      };
    }
    const preProv = providers.find((p) => p.providerId === preselectedProviderId);
    const defaultIdType: PlatformIdentifierType =
      preProv?.providerCategory === 'MobileEWallet'
        ? 'WalletMobileNumber'
        : preProv?.providerCategory === 'RemittanceNetwork'
          ? 'RemittanceRecipient'
          : 'BankAccountNumber';
    return {
      financialProviderId: preselectedProviderId ?? '',
      currencyCode: (preselectedCurrency ?? currencyOptions[0]?.code ?? 'YER').toUpperCase(),
      identifierType: preProv ? defaultIdType : 'BankAccountNumber',
      accountDisplayNameAr: '',
      accountDisplayNameEn: '',
      accountHolderName: '',
      accountNumberOrIdentifier: '',
      branchOrRoutingNotes: '',
      dailyCollectionLimit: '',
      isAllowedForTopup: true,
      isAllowedForPayoutSource: true,
      sortOrder: nextSortOrder,
      isActive: true,
      auditReason: '',
    };
  });
  const [fieldError, setFieldError] = useState<ProvidersFieldError | null>(null);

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
    editingAccount &&
      editingAccount.isActive &&
      editingAccount.isAllowedForTopup &&
      activeTopupCount <= 1,
  );
  const sensitiveChanged = editingAccount ? isSensitiveAccountEdit(editingAccount, form) : false;
  const duplicateExists =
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

  const patch = (next: Partial<PlatformAccountFormInput>) => {
    setFieldError(null);
    onDirtyChange(true);
    setForm((prev) => ({ ...prev, ...next }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = validatePlatformAccountForm(form, editingAccount, activeTopupCount);
    if (err) {
      setFieldError(err);
      return;
    }
    onSubmit(
      editingAccount?.platformAccountId,
      form,
      sensitiveChanged ? form.auditReason.trim() : undefined,
    );
  };

  const title = editingAccount
    ? `${t('providers:pages.editAccountTitle')}: ${isArabic ? editingAccount.accountDisplayNameAr : editingAccount.accountDisplayNameEn}`
    : t('providers:pages.createAccountTitle');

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
            form="platform-account-modal-form"
            disabled={saving}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-primary px-6 text-[13px] font-bold text-on-accent shadow-xs hover:bg-primary-hover disabled:opacity-60"
          >
            <AppIcon name="save" size="xs" />
            <span>{t('providers:pages.saveAccount')}</span>
          </button>
        </div>
      }
    >
      <form
        id="platform-account-modal-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-3"
      >
        {serverError && (
          <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-subtle px-3.5 py-2 text-[12.5px] font-semibold text-danger-strong">
            {serverError}
          </div>
        )}

        {/* Balanced 2-Column Rectangular Grid (8 / 4) — Fits Without Scroll on Desktop */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <FormFieldShell id="acc-provider" label={t('providers:fields.selectProvider')} error={errFor('financialProviderId')}>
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
                    patch({
                      financialProviderId: value,
                      identifierType: isEdit ? form.identifierType : idType,
                      currencyCode:
                        prov && !prov.supportedCurrencies.includes(form.currencyCode)
                          ? (prov.supportedCurrencies[0] ?? form.currencyCode)
                          : form.currencyCode,
                    });
                  }}
                  className={`admin-input min-h-[40px] text-[13px] ${errFor('financialProviderId') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell id="acc-currency" label={t('providers:fields.currencyCode')} error={errFor('currencyCode')}>
                <SearchableSelect
                  id="acc-currency"
                  disabled={isEdit}
                  value={form.currencyCode}
                  onValueChange={(v) => patch({ currencyCode: v })}
                  className={`admin-input min-h-[40px] text-[13px] ${errFor('currencyCode') ? 'admin-input--error' : ''}`}
                >
                  {availableCurrencies.map((c) => (
                    <option key={c.code} value={c.code}>
                      {isArabic ? `${c.labelAr} (${c.code})` : `${c.code} — ${c.labelEn}`}
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>

              <FormFieldShell id="acc-id-type" label={t('providers:fields.identifierType')}>
                <SearchableSelect
                  id="acc-id-type"
                  value={form.identifierType}
                  onValueChange={(v) => patch({ identifierType: v as PlatformIdentifierType })}
                  className="admin-input min-h-[40px] text-[13px]"
                >
                  {IDENTIFIER_TYPES.map((idType) => (
                    <option key={idType} value={idType}>
                      {t(`providers:identifierTypes.${idType}`)}
                    </option>
                  ))}
                </SearchableSelect>
              </FormFieldShell>

              <FormFieldShell id="acc-number" label={t('providers:fields.accountNumberOrIdentifier')} error={errFor('accountNumberOrIdentifier')}>
                <input
                  id="acc-number"
                  type="text"
                  dir="ltr"
                  inputMode={isNumericShortId ? 'numeric' : 'text'}
                  maxLength={isNumericShortId ? 9 : undefined}
                  value={form.accountNumberOrIdentifier}
                  onChange={(e) => patch({ accountNumberOrIdentifier: e.target.value })}
                  className={`admin-input min-h-[40px] font-mono text-[13px] ${errFor('accountNumberOrIdentifier') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell id="acc-display-ar" label={t('providers:fields.accountDisplayNameAr')} error={errFor('accountDisplayNameAr')}>
                <input
                  id="acc-display-ar"
                  type="text"
                  dir="rtl"
                  placeholder={t('providers:fields.accountDisplayNameArPlaceholder')}
                  value={form.accountDisplayNameAr}
                  onChange={(e) => patch({ accountDisplayNameAr: e.target.value })}
                  className={`admin-input min-h-[40px] text-[13px] ${errFor('accountDisplayNameAr') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell id="acc-display-en" label={t('providers:fields.accountDisplayNameEn')} error={errFor('accountDisplayNameEn')}>
                <input
                  id="acc-display-en"
                  type="text"
                  dir="ltr"
                  placeholder="Hamoula Treasury — Kuraimi (SAR)"
                  value={form.accountDisplayNameEn}
                  onChange={(e) => patch({ accountDisplayNameEn: e.target.value })}
                  className={`admin-input min-h-[40px] text-[13px] ${errFor('accountDisplayNameEn') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <FormFieldShell id="acc-holder" label={t('providers:fields.accountHolderName')} error={errFor('accountHolderName')}>
                <input
                  id="acc-holder"
                  type="text"
                  placeholder={t('providers:fields.accountHolderPlaceholder')}
                  value={form.accountHolderName}
                  onChange={(e) => patch({ accountHolderName: e.target.value })}
                  className={`admin-input min-h-[40px] text-[13px] ${errFor('accountHolderName') ? 'admin-input--error' : ''}`}
                />
              </FormFieldShell>

              <div className="grid grid-cols-2 items-end gap-2.5">
                <FormFieldShell id="acc-limit" label={t('providers:fields.dailyCollectionLimit')} error={errFor('dailyCollectionLimit')}>
                  <input
                    id="acc-limit"
                    type="number"
                    min="1"
                    step="1"
                    dir="ltr"
                    value={form.dailyCollectionLimit}
                    onChange={(e) => patch({ dailyCollectionLimit: e.target.value })}
                    className={`admin-input min-h-[40px] font-mono text-[13px] ${errFor('dailyCollectionLimit') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>

                <FormFieldShell id="acc-sort" label={t('providers:fields.sortOrder')} error={errFor('sortOrder')}>
                  <input
                    id="acc-sort"
                    type="number"
                    min="0"
                    step="1"
                    dir="ltr"
                    value={form.sortOrder}
                    onChange={(e) => patch({ sortOrder: Number(e.target.value) })}
                    className={`admin-input min-h-[40px] font-mono text-[13px] ${errFor('sortOrder') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>
              </div>
            </div>

            <FormFieldShell id="acc-notes" label={t('providers:fields.branchOrRoutingNotes')}>
              <input
                id="acc-notes"
                type="text"
                value={form.branchOrRoutingNotes}
                onChange={(e) => patch({ branchOrRoutingNotes: e.target.value })}
                className="admin-input min-h-[40px] text-[13px]"
              />
            </FormFieldShell>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <ToggleFieldRow id="acc-topup" label={t('providers:badges.topupSource')} checked={form.isAllowedForTopup} disabled={isLastTopupLocked} onChange={(next) => patch({ isAllowedForTopup: next })} />
              <ToggleFieldRow id="acc-payout" label={t('providers:badges.payoutSource')} checked={form.isAllowedForPayoutSource} onChange={(next) => patch({ isAllowedForPayoutSource: next })} />
              <ToggleFieldRow id="acc-active" label={t('providers:badges.active')} checked={form.isActive} disabled={isLastTopupLocked} onChange={(next) => patch({ isActive: next })} />
            </div>
          </div>

          {/* Side Column: Live Preview + Compact Accounting Note + Audit */}
          <div className="space-y-3 lg:col-span-4">
            <PlatformAccountPreviewCard provider={selectedProvider} form={form} isArabic={isArabic} />

            <div className="flex items-start gap-2 rounded-[12px] border border-info-border bg-info-soft px-3.5 py-2.5 text-[12px] font-semibold text-info-strong">
              <AppIcon name="lock" size="xs" />
              <span className="min-w-0">
                {editingAccount
                  ? `${t('providers:drawer.linkedLedgerReadonly')}: `
                  : t('providers:treasury.autoLedgerShort')}
                {editingAccount && (
                  <span dir="ltr" className="block truncate font-mono text-[11px] text-ink">
                    {editingAccount.linkedLedgerAccountCode || editingAccount.linkedLedgerAccountId}
                  </span>
                )}
              </span>
            </div>

            {duplicateExists && (
              <p className="rounded-[10px] border border-warning-border bg-notice-soft px-3 py-2 text-[11.5px] font-semibold text-warning-strong">
                {t('providers:pages.duplicateCurrencyWarning', { currency: form.currencyCode })}
              </p>
            )}

            {sensitiveChanged && (
              <div className="rounded-[12px] border border-warning-border bg-notice-soft p-3">
                <FormFieldShell id="acc-audit" label={t('providers:fields.auditReason')} error={errFor('auditReason')}>
                  <input
                    id="acc-audit"
                    type="text"
                    placeholder={t('providers:fields.auditReasonPlaceholder')}
                    value={form.auditReason}
                    onChange={(e) => patch({ auditReason: e.target.value })}
                    className={`admin-input min-h-[38px] bg-surface text-[12.5px] ${errFor('auditReason') ? 'admin-input--error' : ''}`}
                  />
                </FormFieldShell>
              </div>
            )}
          </div>
        </div>
      </form>
    </CenteredModal>
  );
}

/** Rectangular centered modal (zero scroll on desktop) for creating or editing a Hamoula treasury account. */
export function PlatformAccountFormModal(props: PlatformAccountFormModalProps) {
  if (!props.open) return null;
  const key = props.editingAccount
    ? `acc-${props.editingAccount.platformAccountId}`
    : `acc-new-${props.preselectedProviderId ?? ''}-${props.preselectedCurrency ?? ''}`;
  return <PlatformAccountFormModalBody key={key} {...props} />;
}
