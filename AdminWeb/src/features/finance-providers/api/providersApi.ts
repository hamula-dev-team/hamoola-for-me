import { createApiClient } from '../../../shared/api/httpClient.ts';
import type {
  FinancialProviderConfigDto,
  FinancialProviderDto,
  PlatformAccountFormInput,
  PlatformFinancialAccountDto,
  ProviderConfigFormInput,
  ProviderFormInput,
  ProviderVersionsPayload,
} from '../types/providers.types.ts';

const requestFinanceJson = createApiClient('/api/v1/admin/finance');

export const providersApi = {
  getVersion(signal?: AbortSignal): Promise<ProviderVersionsPayload> {
    return requestFinanceJson<ProviderVersionsPayload>('/providers/version', { signal });
  },

  listProviders(signal?: AbortSignal): Promise<FinancialProviderDto[]> {
    return requestFinanceJson<FinancialProviderDto[]>('/providers', { signal });
  },

  createProvider(input: ProviderFormInput): Promise<FinancialProviderDto> {
    return requestFinanceJson<FinancialProviderDto>('/providers', {
      method: 'POST',
      body: JSON.stringify({
        providerCode: input.providerCode.trim().toUpperCase(),
        providerCategory: input.providerCategory,
        countryIso2: input.countryIso2.trim().toUpperCase(),
        nameAr: input.nameAr.trim(),
        nameEn: input.nameEn.trim(),
        logoUrl: input.logoUrl.trim() || null,
        supportedCurrencies: input.supportedCurrencies,
        supportsManualReceiptTopup: input.supportsManualReceiptTopup,
        supportsApiTopup: input.supportsApiTopup,
        supportsManualPayout: input.supportsManualPayout,
        supportsApiPayout: input.supportsApiPayout,
        isApiEnabled: input.isApiEnabled,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
      }),
    });
  },

  updateProvider(
    providerId: string,
    input: ProviderFormInput,
  ): Promise<FinancialProviderDto> {
    return requestFinanceJson<FinancialProviderDto>(
      `/providers/${encodeURIComponent(providerId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          providerCategory: input.providerCategory,
          countryIso2: input.countryIso2.trim().toUpperCase(),
          nameAr: input.nameAr.trim(),
          nameEn: input.nameEn.trim(),
          logoUrl: input.logoUrl.trim() || null,
          supportedCurrencies: input.supportedCurrencies,
          supportsManualReceiptTopup: input.supportsManualReceiptTopup,
          supportsApiTopup: input.supportsApiTopup,
          supportsManualPayout: input.supportsManualPayout,
          supportsApiPayout: input.supportsApiPayout,
          isApiEnabled: input.isApiEnabled,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
        }),
      },
    );
  },

  toggleProviderActive(
    providerId: string,
    auditReason?: string,
  ): Promise<unknown> {
    return requestFinanceJson(
      `/providers/${encodeURIComponent(providerId)}/toggle-active`,
      {
        method: 'PATCH',
        body: JSON.stringify({ auditReason: auditReason?.trim() || null }),
      },
    );
  },

  reorderProviders(orderedIds: string[]): Promise<unknown> {
    return requestFinanceJson('/providers/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ orderedIds }),
    });
  },

  listConfigs(): Promise<FinancialProviderConfigDto[]> {
    return requestFinanceJson<FinancialProviderConfigDto[]>(
      '/provider-configurations',
    );
  },

  publishConfigVersion(
    input: ProviderConfigFormInput,
  ): Promise<FinancialProviderConfigDto> {
    const isManual = input.integrationMode === 'ManualReceiptOnly';
    return requestFinanceJson<FinancialProviderConfigDto>(
      `/providers/${encodeURIComponent(input.financialProviderId)}/configurations`,
      {
        method: 'POST',
        body: JSON.stringify({
          currencyCode: input.currencyCode.trim() || null,
          integrationMode: input.integrationMode,
          feeType: input.feeType,
          feeValue: input.feeType === 'None' ? 0 : Number(input.feeValue),
          minOperationAmount:
            input.minOperationAmount.trim() === ''
              ? null
              : Number(input.minOperationAmount),
          maxOperationAmount:
            input.maxOperationAmount.trim() === ''
              ? null
              : Number(input.maxOperationAmount),
          vaultSecretRef: isManual ? null : input.vaultSecretRef.trim(),
          webhookEnabled: isManual ? false : input.webhookEnabled,
          isActive: input.isActive,
          auditReason: input.auditReason.trim() || null,
        }),
      },
    );
  },

  listPlatformAccounts(): Promise<PlatformFinancialAccountDto[]> {
    return requestFinanceJson<PlatformFinancialAccountDto[]>(
      '/platform-accounts',
    );
  },

  createPlatformAccount(
    input: PlatformAccountFormInput,
  ): Promise<PlatformFinancialAccountDto> {
    return requestFinanceJson<PlatformFinancialAccountDto>(
      '/platform-accounts',
      {
        method: 'POST',
        body: JSON.stringify({
          financialProviderId: input.financialProviderId,
          currencyCode: input.currencyCode.trim().toUpperCase(),
          identifierType: input.identifierType,
          accountDisplayNameAr: input.accountDisplayNameAr.trim(),
          accountDisplayNameEn: input.accountDisplayNameEn.trim(),
          accountHolderName: input.accountHolderName.trim(),
          accountNumberOrIdentifier: input.accountNumberOrIdentifier.trim(),
          branchOrRoutingNotes: input.branchOrRoutingNotes.trim() || null,
          dailyCollectionLimit:
            input.dailyCollectionLimit.trim() === ''
              ? null
              : Number(input.dailyCollectionLimit),
          isAllowedForTopup: input.isAllowedForTopup,
          isAllowedForPayoutSource: input.isAllowedForPayoutSource,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
        }),
      },
    );
  },

  updatePlatformAccount(
    platformAccountId: string,
    input: PlatformAccountFormInput,
    auditReason?: string,
  ): Promise<PlatformFinancialAccountDto> {
    return requestFinanceJson<PlatformFinancialAccountDto>(
      `/platform-accounts/${encodeURIComponent(platformAccountId)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          identifierType: input.identifierType,
          accountDisplayNameAr: input.accountDisplayNameAr.trim(),
          accountDisplayNameEn: input.accountDisplayNameEn.trim(),
          accountHolderName: input.accountHolderName.trim(),
          accountNumberOrIdentifier: input.accountNumberOrIdentifier.trim(),
          branchOrRoutingNotes: input.branchOrRoutingNotes.trim() || null,
          dailyCollectionLimit:
            input.dailyCollectionLimit.trim() === ''
              ? null
              : Number(input.dailyCollectionLimit),
          isAllowedForTopup: input.isAllowedForTopup,
          isAllowedForPayoutSource: input.isAllowedForPayoutSource,
          auditReason: auditReason?.trim() || null,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
        }),
      },
    );
  },

  toggleAccountActive(
    platformAccountId: string,
    auditReason?: string,
  ): Promise<unknown> {
    return requestFinanceJson(
      `/platform-accounts/${encodeURIComponent(platformAccountId)}/toggle-active`,
      {
        method: 'PATCH',
        body: JSON.stringify({ auditReason: auditReason?.trim() || null }),
      },
    );
  },

  reorderAccounts(orderedIds: string[]): Promise<unknown> {
    return requestFinanceJson('/platform-accounts/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ orderedIds }),
    });
  },
};
