import { createContext, useContext } from 'react';

export type ShipperProfileType = 'Individual' | 'Commercial';

export const SHIPPER_PROFILE_STORAGE_KEY = 'hamoola.shipperweb.profileType';
export const SHIPPER_ACCOUNT_STORAGE_KEY = 'hamoola.shipperweb.accountId';

export interface ShipperSessionContextValue {
  profileType: ShipperProfileType;
  isCommercial: boolean;
  actorUserId: string;
  ownerAccountId: string;
  setProfileType: (next: ShipperProfileType) => void;
}

export const ShipperSessionContext =
  createContext<ShipperSessionContextValue | null>(null);

export function useShipperSession(): ShipperSessionContextValue {
  const ctx = useContext(ShipperSessionContext);
  if (!ctx) {
    throw new Error('useShipperSession must be used within ShipperSessionProvider.');
  }
  return ctx;
}
