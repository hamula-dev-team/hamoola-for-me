export const PARTNER_PORTAL_CODE = 'PARTNER_WEB' as const;
export const PARTNER_ACCOUNT_TYPE = 'TRANSPORT_PARTNER' as const;
export const PARTNER_ACTOR_ROLE = 'PartnerDispatcher' as const;

export function getApiBaseUrl(): string {
  const configured = import.meta.env?.VITE_API_BASE_URL as string | undefined;
  return configured?.trim().replace(/\/+$/, '').replace(/\/api$/i, '') ?? '';
}
