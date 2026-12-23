import {
  isSensitiveAccountEdit,
  type FinancialProviderDto,
  type PlatformAccountFormInput,
  type PlatformFinancialAccountDto,
  type ProviderConfigFormInput,
  type ProviderFormInput,
  type ProvidersFieldError,
} from '../types/providers.types.ts';

const CODE_REGEX = /^[A-Z0-9_]+$/;
const CURRENCY_REGEX = /^[A-Z]{3}$/;
const CODAVA_LOGO_REGEX = /^codava:[a-z0-9-]+$/;

function validateOptionalUrl(url: string): ProvidersFieldError | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.length > 512) {
    return { field: 'logoUrl', messageKey: 'validation.logoUrlInvalid' };
  }
  if (CODAVA_LOGO_REGEX.test(trimmed)) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { field: 'logoUrl', messageKey: 'validation.logoUrlInvalid' };
    }
  } catch {
    return { field: 'logoUrl', messageKey: 'validation.logoUrlInvalid' };
  }
  return null;
}

/** Rule 09 sequential single-error validator for Financial Provider form. */
export function validateProviderForm(
  input: ProviderFormInput,
  existing: FinancialProviderDto | undefined,
): ProvidersFieldError | null {
  if (!existing) {
    const code = input.providerCode.trim().toUpperCase();
    if (!code) {
      return { field: 'providerCode', messageKey: 'validation.codeRequired' };
    }
    if (!CODE_REGEX.test(code)) {
      return { field: 'providerCode', messageKey: 'validation.codeFormat' };
    }
  }
  if (!input.countryIso2.trim()) {
    return { field: 'countryIso2', messageKey: 'validation.countryRequired' };
  }
  if (!input.nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!input.nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }
  const urlErr = validateOptionalUrl(input.logoUrl);
  if (urlErr) return urlErr;

  if (input.supportedCurrencies.length === 0) {
    return {
      field: 'supportedCurrencies',
      messageKey: 'validation.currenciesRequired',
    };
  }
  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }
  return null;
}

/** Rule 09 sequential single-error validator for Versioned Provider Configuration form. */
export function validateProviderConfigForm(
  input: ProviderConfigFormInput,
  isNewVersionPublish: boolean,
): ProvidersFieldError | null {
  if (!input.financialProviderId.trim()) {
    return {
      field: 'financialProviderId',
      messageKey: 'validation.providerRequired',
    };
  }
  if (
    input.integrationMode !== 'ManualReceiptOnly' &&
    !input.vaultSecretRef.trim()
  ) {
    return {
      field: 'vaultSecretRef',
      messageKey: 'validation.vaultSecretRequired',
    };
  }
  if (input.feeType !== 'None') {
    const feeVal = Number(input.feeValue);
    if (!input.feeValue.trim() || !Number.isFinite(feeVal) || feeVal < 0) {
      return { field: 'feeValue', messageKey: 'validation.feeValueInvalid' };
    }
    if (input.feeType === 'Percentage' && feeVal > 100) {
      return { field: 'feeValue', messageKey: 'validation.percentageMax100' };
    }
  }
  const minStr = input.minOperationAmount.trim();
  const maxStr = input.maxOperationAmount.trim();
  const minVal = minStr === '' ? null : Number(minStr);
  const maxVal = maxStr === '' ? null : Number(maxStr);

  if (minVal !== null && (!Number.isFinite(minVal) || minVal <= 0)) {
    return {
      field: 'minOperationAmount',
      messageKey: 'validation.minOperationInvalid',
    };
  }
  if (
    maxVal !== null &&
    (!Number.isFinite(maxVal) || maxVal <= 0 || (minVal !== null && maxVal < minVal))
  ) {
    return {
      field: 'maxOperationAmount',
      messageKey: 'validation.maxOperationRange',
    };
  }
  if (isNewVersionPublish) {
    const reason = input.auditReason.trim();
    if (!reason) {
      return {
        field: 'auditReason',
        messageKey: 'validation.auditReasonRequired',
      };
    }
    if (reason.length < 5) {
      return {
        field: 'auditReason',
        messageKey: 'validation.auditReasonMinLength',
      };
    }
  }
  return null;
}

/** Rule 09 sequential single-error validator for Hamoula Platform Account form. */
export function validatePlatformAccountForm(
  input: PlatformAccountFormInput,
  existing: PlatformFinancialAccountDto | undefined,
  activePlatformTopupCount: number,
): ProvidersFieldError | null {
  if (!existing && !input.financialProviderId.trim()) {
    return {
      field: 'financialProviderId',
      messageKey: 'validation.providerRequired',
    };
  }
  if (!existing) {
    const curr = input.currencyCode.trim().toUpperCase();
    if (!curr || !CURRENCY_REGEX.test(curr)) {
      return {
        field: 'currencyCode',
        messageKey: 'validation.currencyRequired',
      };
    }
  }
  if (!input.accountDisplayNameAr.trim()) {
    return {
      field: 'accountDisplayNameAr',
      messageKey: 'validation.nameArRequired',
    };
  }
  if (!input.accountDisplayNameEn.trim()) {
    return {
      field: 'accountDisplayNameEn',
      messageKey: 'validation.nameEnRequired',
    };
  }
  if (!input.accountHolderName.trim()) {
    return {
      field: 'accountHolderName',
      messageKey: 'validation.holderNameRequired',
    };
  }
  const identifier = input.accountNumberOrIdentifier.trim();
  if (!identifier) {
    return {
      field: 'accountNumberOrIdentifier',
      messageKey: 'validation.accountNumberRequired',
    };
  }
  if (
    (input.identifierType === 'WalletMobileNumber' ||
      input.identifierType === 'AlternativeAlias' ||
      input.identifierType === 'RemittanceRecipient') &&
    !/^[0-9]{1,9}$/.test(identifier)
  ) {
    return {
      field: 'accountNumberOrIdentifier',
      messageKey: 'validation.phoneOrAliasMax9Digits',
    };
  }
  if (input.dailyCollectionLimit.trim() !== '') {
    const limit = Number(input.dailyCollectionLimit);
    if (!Number.isFinite(limit) || limit <= 0) {
      return {
        field: 'dailyCollectionLimit',
        messageKey: 'validation.dailyLimitInvalid',
      };
    }
  }

  if (existing) {
    const wasTopupActive = existing.isActive && existing.isAllowedForTopup;
    const willBeTopupActive = input.isActive && input.isAllowedForTopup;
    if (
      wasTopupActive &&
      !willBeTopupActive &&
      activePlatformTopupCount <= 1
    ) {
      return {
        field: !input.isActive ? 'isActive' : 'isAllowedForTopup',
        messageKey: 'validation.lastPlatformTopupLocked',
      };
    }
    if (isSensitiveAccountEdit(existing, input)) {
      const reason = input.auditReason.trim();
      if (!reason) {
        return {
          field: 'auditReason',
          messageKey: 'validation.auditReasonRequired',
        };
      }
      if (reason.length < 5) {
        return {
          field: 'auditReason',
          messageKey: 'validation.auditReasonMinLength',
        };
      }
    }
  }

  if (!Number.isInteger(input.sortOrder) || input.sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }

  return null;
}
