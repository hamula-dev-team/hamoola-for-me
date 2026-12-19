import { type ReactNode, useState } from 'react';
import {
  SHIPPER_ACCOUNT_STORAGE_KEY,
  SHIPPER_PROFILE_STORAGE_KEY,
  ShipperSessionContext,
  type ShipperProfileType,
} from './shipperSessionContext.ts';

const INDIVIDUAL_DEV_ACCOUNT_ID = '22222222-2222-2222-2222-222222222221';
const COMMERCIAL_DEV_ACCOUNT_ID = '22222222-2222-2222-2222-222222222222';
const DEV_ACTOR_USER_ID = '11111111-1111-1111-1111-111111111111';

function readInitialProfile(): ShipperProfileType {
  try {
    const saved = window.localStorage.getItem(SHIPPER_PROFILE_STORAGE_KEY);
    if (saved === 'Commercial' || saved === 'Individual') {
      return saved;
    }
  } catch {
    // Default safely to Commercial preview if storage blocked.
  }
  return 'Commercial';
}

function accountIdForProfile(profile: ShipperProfileType): string {
  try {
    const custom = window.localStorage.getItem(SHIPPER_ACCOUNT_STORAGE_KEY);
    if (custom && /^[0-9a-f-]{36}$/i.test(custom)) {
      return custom;
    }
  } catch {
    // Fallback to deterministic dev profile account IDs.
  }
  return profile === 'Individual'
    ? INDIVIDUAL_DEV_ACCOUNT_ID
    : COMMERCIAL_DEV_ACCOUNT_ID;
}

/**
 * Shipper identity & account-type preview controller (Individual vs Commercial Shipper)
 * maintaining strict Owner-Only account scoping until central Identity login integration.
 */
export function ShipperSessionProvider({ children }: { children: ReactNode }) {
  const [profileType, setProfileState] = useState<ShipperProfileType>(
    readInitialProfile,
  );

  const setProfileType = (next: ShipperProfileType) => {
    setProfileState(next);
    try {
      window.localStorage.setItem(SHIPPER_PROFILE_STORAGE_KEY, next);
    } catch {
      // Ignore storage persistence errors.
    }
  };

  return (
    <ShipperSessionContext.Provider
      value={{
        profileType,
        isCommercial: profileType === 'Commercial',
        actorUserId: DEV_ACTOR_USER_ID,
        ownerAccountId: accountIdForProfile(profileType),
        setProfileType,
      }}
    >
      {children}
    </ShipperSessionContext.Provider>
  );
}
