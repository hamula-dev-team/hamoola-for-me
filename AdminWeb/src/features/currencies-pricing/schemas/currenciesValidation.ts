import {
  isFinancialSensitiveChange,
  type CurrencyDto,
  type CurrencyFieldError,
  type CurrencyFormInput,
} from '../types/currencies.types.ts';

const ISO_CURRENCY_REGEX = /^[A-Z]{3}$/;

/** Rule 09 sequential single-error validator for Currency & Pricing Limits form. */
export function validateCurrencyForm(
  input: CurrencyFormInput,
  original: CurrencyDto | undefined,
  activeFreightCount: number,
): CurrencyFieldError | null {
  const isCreate = !original;

  if (isCreate) {
    const code = input.currencyCode.trim().toUpperCase();
    if (!code) {
      return { field: 'currencyCode', messageKey: 'validation.codeRequired' };
    }
    if (!ISO_CURRENCY_REGEX.test(code)) {
      return { field: 'currencyCode', messageKey: 'validation.codeFormat' };
    }
  }

  if (!input.nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!input.nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }
  if (!input.symbolAr.trim()) {
    return { field: 'symbolAr', messageKey: 'validation.symbolArRequired' };
  }
  if (!input.symbolEn.trim()) {
    return { field: 'symbolEn', messageKey: 'validation.symbolEnRequired' };
  }

  if (isCreate) {
    const dec = Number(input.decimalPlaces);
    if (!Number.isInteger(dec) || dec < 0 || dec > 4) {
      return {
        field: 'decimalPlaces',
        messageKey: 'validation.decimalsRange',
      };
    }
  }

  const minFreight = Number(input.minFreightAmount);
  if (
    !input.minFreightAmount.trim() ||
    !Number.isFinite(minFreight) ||
    minFreight <= 0
  ) {
    return {
      field: 'minFreightAmount',
      messageKey: 'validation.minFreightPositive',
    };
  }

  const minTopup = Number(input.minTopupAmount);
  if (
    !input.minTopupAmount.trim() ||
    !Number.isFinite(minTopup) ||
    minTopup <= 0
  ) {
    return {
      field: 'minTopupAmount',
      messageKey: 'validation.minTopupPositive',
    };
  }

  if (original) {
    const wasActiveFreight =
      original.isActive && original.isAllowedForFreight;
    const willBeActiveFreight = input.isActive && input.isAllowedForFreight;

    if (wasActiveFreight && !willBeActiveFreight && activeFreightCount <= 1) {
      const blockingField = !input.isActive
        ? 'isActive'
        : 'isAllowedForFreight';
      return {
        field: blockingField,
        messageKey: 'validation.lastFreightProtected',
      };
    }

    if (isFinancialSensitiveChange(original, input)) {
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
