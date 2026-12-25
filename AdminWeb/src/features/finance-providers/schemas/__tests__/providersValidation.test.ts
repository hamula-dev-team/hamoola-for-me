import { describe, expect, it } from 'vitest';
import { validateProviderConfigForm } from '../providersValidation.ts';
import type { ProviderConfigFormInput } from '../../types/providers.types.ts';

const baseInput: ProviderConfigFormInput = {
  financialProviderId: '80000000-0000-0000-0000-000000000001',
  currencyCode: '',
  integrationMode: 'ManualReceiptOnly',
  feeType: 'Fixed',
  feeValue: '500',
  minOperationAmount: '5000',
  maxOperationAmount: '1000000',
  vaultSecretRef: '',
  webhookEnabled: false,
  isActive: true,
  auditReason: 'تعديل رسوم السحب حسب تعرفة البنك',
};

describe('validateProviderConfigForm', () => {
  it('accepts a valid manual fee config with clear reason', () => {
    expect(validateProviderConfigForm(baseInput, true)).toBeNull();
  });

  it('requires auditReason with at least 5 characters', () => {
    expect(validateProviderConfigForm({ ...baseInput, auditReason: '' }, true)).toEqual({
      field: 'auditReason',
      messageKey: 'validation.auditReasonRequired',
    });
    expect(validateProviderConfigForm({ ...baseInput, auditReason: 'abc' }, true)).toEqual({
      field: 'auditReason',
      messageKey: 'validation.auditReasonMinLength',
    });
  });

  it('rejects percentage fee above 100%', () => {
    expect(
      validateProviderConfigForm(
        { ...baseInput, feeType: 'Percentage', feeValue: '101' },
        true,
      ),
    ).toEqual({
      field: 'feeValue',
      messageKey: 'validation.percentageMax100',
    });
  });

  it('rejects max amount lower than min amount', () => {
    expect(
      validateProviderConfigForm(
        { ...baseInput, minOperationAmount: '10000', maxOperationAmount: '5000' },
        true,
      ),
    ).toEqual({
      field: 'maxOperationAmount',
      messageKey: 'validation.maxOperationRange',
    });
  });
});
