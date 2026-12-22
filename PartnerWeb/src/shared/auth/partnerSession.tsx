import { type ReactNode, useState } from 'react';
import {
  PARTNER_ACCOUNT_KEY_STORAGE,
  PARTNER_CUSTOM_ACCOUNT_STORAGE,
  PartnerSessionContext,
  type PartnerDevAccountKey,
} from './partnerSessionContext.ts';

const DEV_PARTNER_PRESETS: Record<
  PartnerDevAccountKey,
  { actorUserId: string; accountId: string }
> = {
  partnerAlpha: {
    actorUserId: '31111111-1111-1111-1111-111111111111',
    accountId: '33333333-3333-3333-3333-333333333331',
  },
  partnerBeta: {
    actorUserId: '31111111-1111-1111-1111-111111111112',
    accountId: '33333333-3333-3333-3333-333333333332',
  },
};

function readInitialAccountKey(): PartnerDevAccountKey {
  try {
    const saved = window.localStorage.getItem(PARTNER_ACCOUNT_KEY_STORAGE);
    if (saved === 'partnerAlpha' || saved === 'partnerBeta') {
      return saved;
    }
  } catch {
    // Default safely to partnerAlpha when storage is unavailable.
  }
  return 'partnerAlpha';
}

function resolveAccountId(key: PartnerDevAccountKey): string {
  try {
    const custom = window.localStorage.getItem(PARTNER_CUSTOM_ACCOUNT_STORAGE);
    if (custom && /^[0-9a-f-]{36}$/i.test(custom)) {
      return custom;
    }
  } catch {
    // Fallback to deterministic dev partner account IDs.
  }
  return DEV_PARTNER_PRESETS[key].accountId;
}

export interface PartnerActorOverride {
  actorUserId: string;
  partnerAccountId: string;
}

/**
 * Partner Marketplace actor controller projecting the authenticated Identity user & portal account
 * when signed in, with deterministic test presets for isolated Vitest component runs.
 */
export function PartnerSessionProvider({
  authenticatedActor,
  children,
}: {
  authenticatedActor?: PartnerActorOverride | null;
  children: ReactNode;
}) {
  const [accountKey, setAccountKeyState] = useState<PartnerDevAccountKey>(
    readInitialAccountKey,
  );

  const setAccountKey = (next: PartnerDevAccountKey) => {
    setAccountKeyState(next);
    try {
      window.localStorage.setItem(PARTNER_ACCOUNT_KEY_STORAGE, next);
    } catch {
      // Ignore storage persistence errors.
    }
  };

  const preset = DEV_PARTNER_PRESETS[accountKey];

  return (
    <PartnerSessionContext.Provider
      value={{
        accountKey,
        actorUserId: authenticatedActor?.actorUserId ?? preset.actorUserId,
        partnerAccountId:
          authenticatedActor?.partnerAccountId ?? resolveAccountId(accountKey),
        accountType: 'TransportPartner',
        actorRole: 'PartnerDispatcher',
        setAccountKey,
      }}
    >
      {children}
    </PartnerSessionContext.Provider>
  );
}
