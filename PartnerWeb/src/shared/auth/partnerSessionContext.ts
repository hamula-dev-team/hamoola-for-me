import { createContext, useContext } from 'react';

export type PartnerDevAccountKey = 'partnerAlpha' | 'partnerBeta';

export const PARTNER_ACCOUNT_KEY_STORAGE = 'hamoola.partnerweb.devAccountKey';
export const PARTNER_CUSTOM_ACCOUNT_STORAGE = 'hamoola.partnerweb.accountId';

export interface PartnerSessionContextValue {
  accountKey: PartnerDevAccountKey;
  actorUserId: string;
  partnerAccountId: string;
  accountType: 'TransportPartner';
  actorRole: 'PartnerDispatcher';
  setAccountKey: (next: PartnerDevAccountKey) => void;
}

export const PartnerSessionContext =
  createContext<PartnerSessionContextValue | null>(null);

export function usePartnerSession(): PartnerSessionContextValue {
  const ctx = useContext(PartnerSessionContext);
  if (!ctx) {
    throw new Error(
      'usePartnerSession must be used within PartnerSessionProvider.',
    );
  }
  return ctx;
}
