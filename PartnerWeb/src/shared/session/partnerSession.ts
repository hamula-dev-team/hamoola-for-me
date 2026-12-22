import { createContext, useContext } from 'react';
import type {
  AuthSessionPayload,
  ServerAuthenticatedPartnerDto,
} from '../api/identityAuthApi.ts';

export interface PartnerSessionContextValue {
  user: ServerAuthenticatedPartnerDto | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  reauthRequired: boolean;
  applySession: (payload: AuthSessionPayload) => void;
  refreshSession: () => Promise<void>;
  signOut: () => void;
  dismissReauthModal: () => void;
}

export const PartnerSessionContext = createContext<PartnerSessionContextValue | null>(null);

export function usePartnerSession(): PartnerSessionContextValue {
  const ctx = useContext(PartnerSessionContext);
  if (!ctx) {
    throw new Error('usePartnerSession must be used within PartnerSessionProvider');
  }
  return ctx;
}
