import { createContext, useContext } from 'react';
import type {
  AuthSessionPayload,
  ServerAuthenticatedPartnerDto,
} from '../api/identityAuthApi.ts';
import type { SecurityBlockReason } from './sessionManager.ts';

export interface PartnerSessionContextValue {
  user: ServerAuthenticatedPartnerDto | null;
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  reauthRequired: boolean;
  reauthRequiresDeviceOtp: boolean;
  pendingReloadNotice: boolean;
  securityBlockReason: SecurityBlockReason | null;
  applySession: (payload: AuthSessionPayload) => void;
  refreshSession: () => Promise<void>;
  signOut: () => void;
  dismissReauthModal: () => void;
  dismissReloadNotice: () => void;
  applyReloadNoticeRefresh: () => Promise<void>;
  clearSecurityBlock: () => void;
}

export const PartnerSessionContext = createContext<PartnerSessionContextValue | null>(null);

export function usePartnerSession(): PartnerSessionContextValue {
  const ctx = useContext(PartnerSessionContext);
  if (!ctx) {
    throw new Error('usePartnerSession must be used within PartnerSessionProvider');
  }
  return ctx;
}
