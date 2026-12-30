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
import {
  startPartnerRealtimeBus,
  stopPartnerRealtimeBus,
  subscribePartnerSystemEvents,
} from '../realtime/realtimeBus.ts';
import { PartnerSessionContext } from './partnerSession.ts';
import {
  broadcastPartnerSignedOut,
  bumpPartnerSessionGeneration,
  handleTerminalPartnerUnauthorized,
  hasActivePartnerWorkScope,
  PARTNER_EXPIRED_NOTICE_KEY,
  PARTNER_RETURN_TO_STORAGE_KEY,
  registerPartnerSessionHandlers,
  type SecurityBlockReason,
  setActivePartnerToken,
  setReauthSuppressed,
} from './sessionManager.ts';

const ME_SYNC_THROTTLE_MS = 4_000;

export function PartnerSessionProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const [user, setUser] = useState<ServerAuthenticatedPartnerDto | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [reauthRequired, setReauthRequired] = useState(false);
  const [reauthRequiresDeviceOtp, setReauthRequiresDeviceOtp] = useState(false);
  const [pendingReloadNotice, setPendingReloadNotice] = useState(false);
  const [securityBlockReason, setSecurityBlockReason] =
    useState<SecurityBlockReason | null>(null);

  const mountedRef = useRef(true);
  const meSyncInFlightRef = useRef<Promise<void> | null>(null);
  const lastMeSyncAtRef = useRef(0);

  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  useEffect(() => {
    setReauthSuppressed(reauthRequired);
    return () => {
      if (reauthRequired) {
        setReauthSuppressed(false);
      }
    };
  }, [reauthRequired]);

  const applySession = useCallback((payload: AuthSessionPayload) => {
    bumpPartnerSessionGeneration();
    setActivePartnerToken(payload.accessToken, payload.expiresAt);
    setUser(payload.user);
    setReauthRequired(false);
    setReauthRequiresDeviceOtp(false);
    setReauthSuppressed(false);
    setPendingReloadNotice(false);
    setSecurityBlockReason(null);
    try {
      window.sessionStorage.removeItem(PARTNER_EXPIRED_NOTICE_KEY);
      window.sessionStorage.removeItem(PARTNER_RETURN_TO_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshSession = useCallback(async () => {
    if (meSyncInFlightRef.current) {
      return meSyncInFlightRef.current;
    }

    const syncTask = (async () => {
      lastMeSyncAtRef.current = Date.now();
      const res = await fetchCurrentPartnerApi(locale);
      if (!mountedRef.current) return;
      if (res.ok && res.data) {
        setUser(res.data);
      }
    })().finally(() => {
      if (meSyncInFlightRef.current === syncTask) {
        meSyncInFlightRef.current = null;
      }
    });

    meSyncInFlightRef.current = syncTask;
    return syncTask;
  }, [locale]);

  const throttledSyncMe = useCallback(() => {
    if (!user || reauthRequired) return;
    if (Date.now() - lastMeSyncAtRef.current < ME_SYNC_THROTTLE_MS) {
      return;
    }
    void refreshSession();
  }, [user, reauthRequired, refreshSession]);

  const signOut = useCallback(() => {
    bumpPartnerSessionGeneration();
    stopPartnerRealtimeBus();
    setActivePartnerToken(null);
    setUser(null);
    setReauthRequired(false);
    setReauthRequiresDeviceOtp(false);
    setReauthSuppressed(false);
    setPendingReloadNotice(false);
    broadcastPartnerSignedOut();
    // Non-blocking background logout with keepalive (Rule 13 + Rule 19)
    void logoutPartnerApi(locale);
  }, [locale]);

  const dismissReauthModal = useCallback(() => {
    setReauthRequired(false);
    setReauthRequiresDeviceOtp(false);
    setReauthSuppressed(false);
  }, []);

  const dismissReloadNotice = useCallback(() => {
    setPendingReloadNotice(false);
  }, []);

  const applyReloadNoticeRefresh = useCallback(async () => {
    setPendingReloadNotice(false);
    await refreshSession();
  }, [refreshSession]);

  const clearSecurityBlock = useCallback(() => {
    setSecurityBlockReason(null);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    registerPartnerSessionHandlers({
      onSessionSynced: (payload) => {
        if (!mountedRef.current) return;
        setUser(payload.user);
        setReauthRequired(false);
        setReauthRequiresDeviceOtp(false);
        setReauthSuppressed(false);
        setSecurityBlockReason(null);
      },
      onRemoteSignOut: () => {
        if (!mountedRef.current) return;
        stopPartnerRealtimeBus();
        setUser(null);
        setReauthRequired(false);
        setReauthRequiresDeviceOtp(false);
        setReauthSuppressed(false);
        setPendingReloadNotice(false);
      },
      onRequireReauthModal: (options) => {
        if (!mountedRef.current) return;
        setReauthSuppressed(true);
        setReauthRequiresDeviceOtp((prev) =>
          Boolean(options?.requiresDeviceOtp) || prev,
        );
        setReauthRequired(true);
      },
      onRedirectToLogin: () => {
        if (!mountedRef.current) return;
        stopPartnerRealtimeBus();
        setUser(null);
        setReauthRequired(false);
        setReauthRequiresDeviceOtp(false);
        setReauthSuppressed(false);
      },
      onSecurityBlock: (reason) => {
        if (!mountedRef.current) return;
        stopPartnerRealtimeBus();
        setUser(null);
        setReauthRequired(false);
        setReauthRequiresDeviceOtp(false);
        setReauthSuppressed(false);
        setPendingReloadNotice(false);
        setSecurityBlockReason(reason);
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

  const isAuthenticated = Boolean(user);

  // Start/stop SignalR RealtimeBus + subscribe to Rule 19 security & account events
  useEffect(() => {
    if (isBootstrapping || !isAuthenticated) {
      stopPartnerRealtimeBus();
      return;
    }

    startPartnerRealtimeBus(locale);

    const unsubscribe = subscribePartnerSystemEvents((envelope) => {
      switch (envelope.eventType) {
        case 'SessionRevoked':
          handleTerminalPartnerUnauthorized('SESSION_REVOKED');
          break;
        case 'DeviceUntrusted':
          handleTerminalPartnerUnauthorized('DEVICE_UNTRUSTED');
          break;
        case 'AccountStateChanged':
          void refreshSession();
          break;
        case 'VerificationStatusChanged':
          if (hasActivePartnerWorkScope()) {
            setPendingReloadNotice(true);
          } else {
            void refreshSession();
          }
          break;
        default:
          break;
      }
    });

    return () => {
      unsubscribe();
      stopPartnerRealtimeBus();
    };
  }, [isBootstrapping, isAuthenticated, locale, refreshSession]);

  // Sync /api/v1/identity/auth/me on focus / visibilitychange / online
  useEffect(() => {
    if (!isAuthenticated) return;

    const onFocus = () => throttledSyncMe();
    const onOnline = () => throttledSyncMe();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        throttledSyncMe();
      }
    };

    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isAuthenticated, throttledSyncMe]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated,
      isBootstrapping,
      reauthRequired,
      reauthRequiresDeviceOtp,
      pendingReloadNotice,
      securityBlockReason,
      applySession,
      refreshSession,
      signOut,
      dismissReauthModal,
      dismissReloadNotice,
      applyReloadNoticeRefresh,
      clearSecurityBlock,
    }),
    [
      user,
      isAuthenticated,
      isBootstrapping,
      reauthRequired,
      reauthRequiresDeviceOtp,
      pendingReloadNotice,
      securityBlockReason,
      applySession,
      refreshSession,
      signOut,
      dismissReauthModal,
      dismissReloadNotice,
      applyReloadNoticeRefresh,
      clearSecurityBlock,
    ],
  );

  return (
    <PartnerSessionContext.Provider value={value}>
      {children}
    </PartnerSessionContext.Provider>
  );
}
