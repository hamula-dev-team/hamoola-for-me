import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  type AuthSessionPayload,
  fetchCurrentPartnerApi,
  logoutPartnerApi,
  refreshPartnerTokenApi,
  type ServerAuthenticatedPartnerDto,
} from '../api/identityAuthApi.ts';
import { clearAllPendingAttempts } from '../../features/wallet/utils/securityDepositMath.ts';
import { clearAllBidDrafts } from '../../features/marketplace/utils/bidDraftStorage.ts';
import { PartnerSessionContext } from './partnerSession.ts';
import {
  broadcastPartnerSignedOut,
  bumpPartnerSessionGeneration,
  PARTNER_EXPIRED_NOTICE_KEY,
  PARTNER_RETURN_TO_STORAGE_KEY,
  registerPartnerSessionHandlers,
  setActivePartnerToken,
} from './sessionManager.ts';

export function PartnerSessionProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const [user, setUser] = useState<ServerAuthenticatedPartnerDto | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [reauthRequired, setReauthRequired] = useState(false);
  const mountedRef = useRef(true);

  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const applySession = useCallback((payload: AuthSessionPayload) => {
    bumpPartnerSessionGeneration();
    setActivePartnerToken(payload.accessToken, payload.expiresAt);
    setUser(payload.user);
    setReauthRequired(false);
    try {
      window.sessionStorage.removeItem(PARTNER_EXPIRED_NOTICE_KEY);
      window.sessionStorage.removeItem(PARTNER_RETURN_TO_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const res = await fetchCurrentPartnerApi(locale);
    if (!mountedRef.current) return;
    if (res.ok && res.data) {
      setUser(res.data);
    }
  }, [locale]);

  const signOut = useCallback(() => {
    clearAllPendingAttempts();
    clearAllBidDrafts();
    bumpPartnerSessionGeneration();
    setActivePartnerToken(null);
    setUser(null);
    setReauthRequired(false);
    broadcastPartnerSignedOut();
    // Non-blocking background logout (Rule 13)
    void logoutPartnerApi(locale);
  }, [locale]);

  const dismissReauthModal = useCallback(() => {
    setReauthRequired(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    registerPartnerSessionHandlers({
      onSessionSynced: (payload) => {
        if (!mountedRef.current) return;
        setUser(payload.user);
        setReauthRequired(false);
      },
      onRemoteSignOut: () => {
        if (!mountedRef.current) return;
        clearAllPendingAttempts();
        clearAllBidDrafts();
        setUser(null);
        setReauthRequired(false);
      },
      onRequireReauthModal: () => {
        if (!mountedRef.current) return;
        setReauthRequired(true);
      },
      onRedirectToLogin: () => {
        if (!mountedRef.current) return;
        clearAllPendingAttempts();
        clearAllBidDrafts();
        setUser(null);
        setReauthRequired(false);
      },
    });

    let active = true;
    void refreshPartnerTokenApi(locale).then((res) => {
      if (!active || !mountedRef.current) return;
      if (res.ok && res.data?.accessToken) {
        setActivePartnerToken(res.data.accessToken, res.data.expiresAt);
        setUser(res.data.user);
      } else {
        setActivePartnerToken(null);
        setUser(null);
      }
      setIsBootstrapping(false);
    });

    return () => {
      active = false;
      mountedRef.current = false;
    };
  }, [locale]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isBootstrapping,
      reauthRequired,
      applySession,
      refreshSession,
      signOut,
      dismissReauthModal,
    }),
    [
      user,
      isBootstrapping,
      reauthRequired,
      applySession,
      refreshSession,
      signOut,
      dismissReauthModal,
    ],
  );

  return (
    <PartnerSessionContext.Provider value={value}>
      {children}
    </PartnerSessionContext.Provider>
  );
}
