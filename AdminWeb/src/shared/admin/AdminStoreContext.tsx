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
  type ServerAdminStaffProfile,
  fetchCurrentAdminStaffApi,
  loginAdminStaffApi,
  logoutAdminStaffApi,
} from '../api/adminAuthApi.ts';
import {
  AdminSseUnauthorizedError,
  type AdminApiResult,
  consumeAdminSseStream,
} from '../api/httpClient.ts';
import {
  acknowledgeAdminQueueNoticeApi,
  approveAdminVerificationRequestApi,
  closeAdminVerificationRequestApi,
  fetchAdminAuditLogsApi,
  fetchAdminShippersApi,
  fetchAdminVerificationQueueSummaryApi,
  fetchAdminVerificationRequestsApi,
  pickAdminVerificationRequestApi,
  rejectAdminVerificationRequestApi,
  returnAdminVerificationRequestApi,
  returnAdminVerificationRequestKeepaliveApi,
  saveAdminVerificationDraftApi,
  takeoverAdminVerificationRequestApi,
} from '../api/verificationAdminApi.ts';
import {
  ADMIN_TOKEN_STORAGE_KEY,
  broadcastAdminSessionRefreshed,
  broadcastAdminSignedOut,
  configureAdminSessionHandlers,
  setActiveAdminToken,
} from '../auth/sessionManager.ts';
import {
  getConnectivityOnline,
  subscribeConnectivity,
} from '../connectivity/connectivityState.ts';
import {
  UNAUTHENTICATED_STAFF,
  mapServerAuditLogs,
  mapServerProfileToStaff,
  mapServerRequestToItem,
  mapServerShippers,
} from './adminMappers.ts';
import {
  type AdminActionResult,
  type AdminItemActionResult,
  AdminStoreContext,
  type AdminStoreValue,
} from './adminStore.ts';
import type {
  AdminAuditLogItem,
  AdminQueueNotice,
  AdminStaffMember,
  AdminVerificationQueueSummary,
  EffectivePermissionEntry,
  FleetAffiliationItem,
  OperationalStatus,
  PermissionCode,
  ProfileEntityKind,
  StatusCascadePreview,
  VerificationRequestItem,
  VerifiedCompanyRecord,
  VerifiedDriverProfile,
  VerifiedEntityItem,
  VerifiedIdentityRecord,
  VerifiedPartnerProfile,
  VerifiedShipperProfile,
} from './types.ts';

function toActionFailure<T>(res: AdminApiResult<T>): AdminActionResult {
  return {
    ok: false,
    code: res.code,
    message: res.message,
    fallbackKey: res.fallbackKey ?? 'common:errors.unknown',
  };
}

function unauthenticatedResult(): AdminActionResult {
  return { ok: false, fallbackKey: 'common:errors.http.unauthorized' };
}

export function AdminStoreProvider({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const [accessToken, setAccessToken] = useState<string | null>(() => {
    try {
      const stored = localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
      if (stored) {
        setActiveAdminToken(stored);
      }
      return stored;
    } catch {
      return null;
    }
  });
  const [authProfile, setAuthProfile] = useState<ServerAdminStaffProfile | null>(null);
  const [reauthRequired, setReauthRequired] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() => getConnectivityOnline());
  const wasOnlineRef = useRef<boolean>(isOnline);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY));
    } catch {
      return false;
    }
  });

  const [requests, setRequests] = useState<VerificationRequestItem[]>([]);
  const [queueSummary, setQueueSummary] =
    useState<AdminVerificationQueueSummary | null>(null);
  const [entities, setEntities] = useState<VerifiedEntityItem[]>([]);
  const [identities, setIdentities] = useState<VerifiedIdentityRecord[]>([]);
  const [companies, setCompanies] = useState<VerifiedCompanyRecord[]>([]);
  const [shippers, setShippers] = useState<VerifiedShipperProfile[]>([]);
  const [drivers] = useState<VerifiedDriverProfile[]>([]);
  const [partners] = useState<VerifiedPartnerProfile[]>([]);
  const [affiliations] = useState<FleetAffiliationItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItem[]>([]);

  const isAuthenticated = Boolean(accessToken && authProfile);

  const currentStaff = useMemo(
    () => (authProfile ? mapServerProfileToStaff(authProfile) : UNAUTHENTICATED_STAFF),
    [authProfile],
  );

  const staffList = useMemo<AdminStaffMember[]>(
    () => (authProfile ? [currentStaff] : []),
    [authProfile, currentStaff],
  );

  const effectivePermissions = useMemo<EffectivePermissionEntry[]>(
    () =>
      authProfile
        ? authProfile.permissions.map((code) => ({
            code,
            source: 'ROLE' as const,
          }))
        : [],
    [authProfile],
  );

  const permissionSet = useMemo(
    () => new Set(effectivePermissions.map((e) => e.code)),
    [effectivePermissions],
  );

  const hasPermission = useCallback(
    (code: PermissionCode) => permissionSet.has(code),
    [permissionSet],
  );

  const resetLocalSessionState = useCallback(() => {
    setActiveAdminToken(null);
    setAccessToken(null);
    setAuthProfile(null);
    setReauthRequired(false);
    setRequests([]);
    setQueueSummary(null);
    setEntities([]);
    setShippers([]);
    setIdentities([]);
    setCompanies([]);
    setAuditLogs([]);
    setIsAuthChecking(false);
  }, []);

  useEffect(() => {
    return subscribeConnectivity(setIsOnline);
  }, []);

  useEffect(() => {
    configureAdminSessionHandlers({
      onSessionSynced: (payload) => {
        setActiveAdminToken(payload.accessToken, payload.expiresAt);
        setAccessToken(payload.accessToken);
        setAuthProfile(payload.staff);
        setReauthRequired(false);
        setIsAuthChecking(false);
      },
      onRemoteSignOut: () => {
        resetLocalSessionState();
      },
      onRequireReauthModal: () => {
        setReauthRequired(true);
      },
      onRedirectToLogin: () => {
        resetLocalSessionState();
      },
    });
    return () => configureAdminSessionHandlers(null);
  }, [resetLocalSessionState]);

  useEffect(() => {
    if (!accessToken || authProfile) {
      return;
    }

    let cancelled = false;
    void fetchCurrentAdminStaffApi(accessToken, i18n.language).then((res) => {
      if (cancelled) return;
      if (res.ok && res.data) {
        setAuthProfile(res.data);
      } else if (res.status === 401 || res.status === 403) {
        resetLocalSessionState();
      }
      setIsAuthChecking(false);
    });

    return () => {
      cancelled = true;
    };
  }, [accessToken, authProfile, i18n.language, resetLocalSessionState]);

  const applyVerificationSnapshot = useCallback(
    async (isCancelled?: () => boolean) => {
      if (!accessToken || !getConnectivityOnline()) {
        return;
      }

      const canViewRequests = hasPermission('verification.view');
      const canViewProfiles =
        hasPermission('profiles.view') || hasPermission('profiles.manage');

      if (!canViewRequests && !canViewProfiles) {
        return;
      }

      const [sumRes, reqRes, shpRes] = await Promise.all([
        canViewRequests
          ? fetchAdminVerificationQueueSummaryApi(accessToken, i18n.language)
          : Promise.resolve({ ok: false, data: null }),
        canViewRequests
          ? fetchAdminVerificationRequestsApi(accessToken, i18n.language)
          : Promise.resolve({ ok: false, data: null }),
        canViewProfiles
          ? fetchAdminShippersApi(accessToken, i18n.language)
          : Promise.resolve({ ok: false, data: null }),
      ]);

      if (isCancelled?.()) return;

      if (sumRes.ok && sumRes.data) {
        setQueueSummary(sumRes.data);
      }
      if (reqRes.ok && reqRes.data) {
        setRequests(reqRes.data.map(mapServerRequestToItem));
      }
      if (shpRes.ok && shpRes.data) {
        const mapped = mapServerShippers(shpRes.data);
        setShippers(mapped.shippers);
        setIdentities(mapped.identities);
        setCompanies(mapped.companies);
        setEntities((prev) => [
          ...mapped.entities,
          ...prev.filter((e) => e.entityKind !== 'SHIPPER'),
        ]);
      }
    },
    [accessToken, hasPermission, i18n.language],
  );

  const applyAuditSnapshot = useCallback(
    async (isCancelled?: () => boolean) => {
      if (!accessToken || !hasPermission('audit.view') || !getConnectivityOnline()) {
        return;
      }

      const res = await fetchAdminAuditLogsApi(accessToken, i18n.language);
      if (isCancelled?.()) return;
      if (res.ok && res.data) {
        setAuditLogs(
          mapServerAuditLogs(res.data, i18n.language.toLowerCase().startsWith('en')),
        );
      }
    },
    [accessToken, hasPermission, i18n.language],
  );

  const refreshVerificationData = useCallback(async () => {
    await applyVerificationSnapshot();
  }, [applyVerificationSnapshot]);

  const refreshAuditLogs = useCallback(async () => {
    await applyAuditSnapshot();
  }, [applyAuditSnapshot]);

  useEffect(() => {
    if (!accessToken || !authProfile) {
      return;
    }

    let cancelled = false;
    const isCancelled = () => cancelled;

    const runInitialSync = async () => {
      await Promise.all([
        applyVerificationSnapshot(isCancelled),
        applyAuditSnapshot(isCancelled),
      ]);
    };

    void runInitialSync();

    return () => {
      cancelled = true;
    };
  }, [accessToken, applyAuditSnapshot, applyVerificationSnapshot, authProfile]);

  useEffect(() => {
    const previouslyOnline = wasOnlineRef.current;
    wasOnlineRef.current = isOnline;
    if (!previouslyOnline && isOnline && accessToken && authProfile && !reauthRequired) {
      void Promise.all([refreshVerificationData(), refreshAuditLogs()]);
    }
  }, [accessToken, authProfile, isOnline, reauthRequired, refreshAuditLogs, refreshVerificationData]);

  useEffect(() => {
    let lastSync = Date.now();
    const onFocusOrShow = () => {
      if (document.visibilityState === 'hidden') return;
      if (!getConnectivityOnline() || reauthRequired) return;
      const now = Date.now();
      if (now - lastSync < 2500) return;
      lastSync = now;
      void Promise.all([refreshVerificationData(), refreshAuditLogs()]);
    };
    window.addEventListener('focus', onFocusOrShow);
    document.addEventListener('visibilitychange', onFocusOrShow);
    return () => {
      window.removeEventListener('focus', onFocusOrShow);
      document.removeEventListener('visibilitychange', onFocusOrShow);
    };
  }, [reauthRequired, refreshAuditLogs, refreshVerificationData]);

  useEffect(() => {
    if (!accessToken || !authProfile || !hasPermission('verification.view') || !isOnline || reauthRequired) {
      return;
    }

    const isVerificationRoute = () =>
      typeof window !== 'undefined' &&
      window.location.pathname.startsWith('/verification-queue');
    const isTabVisible = () => document.visibilityState !== 'hidden';

    let disposed = false;
    let activeController: AbortController | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;
    let streamRunning = false;

    const stopStream = () => {
      activeController?.abort();
      activeController = null;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      streamRunning = false;
    };

    const startStreamIfEligible = () => {
      if (disposed || streamRunning) return;
      if (!isVerificationRoute() || !isTabVisible()) return;
      streamRunning = true;

      const connectSse = async () => {
        while (!disposed && isVerificationRoute() && isTabVisible()) {
          activeController = new AbortController();
          try {
            await consumeAdminSseStream('/api/v1/verification/admin/requests/stream', {
              token: accessToken,
              language: i18n.language,
              signal: activeController.signal,
              onConnected: () => {
                attempt = 0;
              },
              onEvent: (msg) => {
                if (msg.event === 'queue_changed') {
                  void refreshVerificationData();
                }
              },
            });
          } catch (err) {
            if (err instanceof AdminSseUnauthorizedError) {
              disposed = true;
              break;
            }
          }

          if (disposed || !isVerificationRoute() || !isTabVisible()) {
            break;
          }

          const delayMs = Math.min(1000 * Math.pow(2, attempt), 10000);
          attempt += 1;
          await new Promise<void>((resolve) => {
            reconnectTimer = window.setTimeout(() => {
              reconnectTimer = null;
              resolve();
            }, delayMs);
          });
        }
        streamRunning = false;
      };

      void connectSse();
    };

    const syncStreamState = () => {
      if (isVerificationRoute() && document.visibilityState !== 'hidden') {
        startStreamIfEligible();
      } else {
        stopStream();
      }
    };

    syncStreamState();
    const routeCheckTimer = window.setInterval(syncStreamState, 1000);
    window.addEventListener('popstate', syncStreamState);
    document.addEventListener('visibilitychange', syncStreamState);

    const fallbackTimer = window.setInterval(() => {
      if (
        isVerificationRoute() &&
        document.visibilityState === 'visible' &&
        getConnectivityOnline()
      ) {
        void refreshVerificationData();
      }
    }, 30000);

    return () => {
      disposed = true;
      stopStream();
      window.clearInterval(routeCheckTimer);
      window.clearInterval(fallbackTimer);
      window.removeEventListener('popstate', syncStreamState);
      document.removeEventListener('visibilitychange', syncStreamState);
    };
  }, [accessToken, authProfile, hasPermission, i18n.language, isOnline, reauthRequired, refreshVerificationData]);

  const loginWithCredentials = useCallback(
    async (
      email: string,
      password: string,
      language: string,
    ): Promise<AdminActionResult> => {
      const res = await loginAdminStaffApi(email, password, language);
      if (res.ok && res.data) {
        broadcastAdminSessionRefreshed(res.data);
        setAccessToken(res.data.accessToken);
        setAuthProfile(res.data.staff);
        setReauthRequired(false);
        setIsAuthChecking(false);
        return { ok: true };
      }
      return toActionFailure(res);
    },
    [],
  );

  const reauthenticateSession = useCallback(
    async (password: string, language: string): Promise<AdminActionResult> => {
      if (!authProfile?.email) {
        return unauthenticatedResult();
      }
      return loginWithCredentials(authProfile.email, password, language);
    },
    [authProfile, loginWithCredentials],
  );

  const signOut = useCallback(() => {
    void logoutAdminStaffApi(i18n.language, accessToken);
    broadcastAdminSignedOut();
    resetLocalSessionState();
  }, [accessToken, i18n.language, resetLocalSessionState]);

  const approveRequestBatch = useCallback(
    async (
      entries: Array<{
        requestId: string;
        verifiedData: Record<string, string>;
        assignmentVersion?: number | null;
      }>,
    ): Promise<AdminActionResult> => {
      if (entries.length === 0) return { ok: true };
      if (!accessToken) return unauthenticatedResult();

      for (const entry of entries) {
        const currentVer =
          entry.assignmentVersion ??
          requests.find((r) => r.id === entry.requestId)?.assignmentVersion ??
          null;
        const res = await approveAdminVerificationRequestApi(
          accessToken,
          entry.requestId,
          entry.verifiedData,
          i18n.language,
          currentVer,
        );
        if (!res.ok) {
          return toActionFailure(res);
        }
      }

      await Promise.all([refreshVerificationData(), refreshAuditLogs()]);
      return { ok: true };
    },
    [accessToken, i18n.language, refreshAuditLogs, refreshVerificationData, requests],
  );

  const approveRequest = useCallback(
    async (
      requestId: string,
      verifiedData: Record<string, string>,
      assignmentVersion?: number | null,
    ): Promise<AdminActionResult> =>
      approveRequestBatch([{ requestId, verifiedData, assignmentVersion }]),
    [approveRequestBatch],
  );

  const rejectRequest = useCallback(
    async (
      requestId: string,
      reason: string,
      assignmentVersion?: number | null,
    ): Promise<AdminActionResult> => {
      const clean = reason.trim();
      if (!clean) {
        return { ok: false, fallbackKey: 'admin:queue.rejectPlaceholder' };
      }
      if (!accessToken) return unauthenticatedResult();

      const currentVer =
        assignmentVersion ??
        requests.find((r) => r.id === requestId)?.assignmentVersion ??
        null;
      const res = await rejectAdminVerificationRequestApi(
        accessToken,
        requestId,
        clean,
        i18n.language,
        currentVer,
      );
      if (!res.ok) {
        return toActionFailure(res);
      }

      await Promise.all([refreshVerificationData(), refreshAuditLogs()]);
      return { ok: true };
    },
    [accessToken, i18n.language, refreshAuditLogs, refreshVerificationData, requests],
  );

  const pickRequest = useCallback(
    async (requestId: string): Promise<AdminItemActionResult> => {
      if (!accessToken) return unauthenticatedResult();
      const res = await pickAdminVerificationRequestApi(
        accessToken,
        requestId,
        i18n.language,
      );
      if (!res.ok || !res.data) {
        await refreshVerificationData();
        return toActionFailure(res);
      }
      const mapped = mapServerRequestToItem(res.data);
      await refreshVerificationData();
      return { ok: true, item: mapped };
    },
    [accessToken, i18n.language, refreshVerificationData],
  );

  const saveReviewDraft = useCallback(
    async (
      requestId: string,
      assignmentVersion: number,
      draftData: Record<string, string> | null,
      notes: string | null,
    ): Promise<AdminItemActionResult> => {
      if (!accessToken) return unauthenticatedResult();
      const res = await saveAdminVerificationDraftApi(
        accessToken,
        requestId,
        assignmentVersion,
        draftData,
        notes,
        i18n.language,
      );
      if (!res.ok || !res.data) {
        return toActionFailure(res);
      }
      const mapped = mapServerRequestToItem(res.data);
      setRequests((prev) => prev.map((r) => (r.id === mapped.id ? mapped : r)));
      return { ok: true, item: mapped };
    },
    [accessToken, i18n.language],
  );

  const returnRequestToQueue = useCallback(
    async (
      requestId: string,
      payload: {
        assignmentVersion?: number | null;
        draftData?: Record<string, string> | null;
        notes?: string | null;
        voluntaryClose?: boolean;
      },
    ): Promise<AdminActionResult> => {
      if (!accessToken) return unauthenticatedResult();
      const res = await returnAdminVerificationRequestApi(
        accessToken,
        requestId,
        payload,
        i18n.language,
      );
      await refreshVerificationData();
      return res.ok ? { ok: true } : toActionFailure(res);
    },
    [accessToken, i18n.language, refreshVerificationData],
  );

  const releaseVerificationRequestInBackground = useCallback(
    (
      requestId: string,
      options?: {
        assignmentVersion?: number | null;
        voluntaryClose?: boolean;
      },
    ) => {
      void returnAdminVerificationRequestKeepaliveApi(
        accessToken,
        requestId,
        {
          assignmentVersion: options?.assignmentVersion ?? null,
          voluntaryClose: options?.voluntaryClose,
        },
        i18n.language,
      ).then((released) => {
        if (released) {
          void refreshVerificationData();
        }
      });
    },
    [accessToken, i18n.language, refreshVerificationData],
  );

  const acknowledgeQueueNotice = useCallback(
    async (requestId: string): Promise<AdminActionResult> => {
      if (!accessToken) return unauthenticatedResult();
      const res = await acknowledgeAdminQueueNoticeApi(
        accessToken,
        requestId,
        i18n.language,
      );
      if (!res.ok) {
        return toActionFailure(res);
      }
      setQueueSummary((prev) =>
        prev
          ? {
              ...prev,
              pendingNotices: (prev.pendingNotices ?? []).filter(
                (n) => n.requestId !== requestId,
              ),
            }
          : prev,
      );
      await refreshVerificationData();
      return { ok: true };
    },
    [accessToken, i18n.language, refreshVerificationData],
  );

  const takeoverRequest = useCallback(
    async (requestId: string): Promise<AdminItemActionResult> => {
      if (!accessToken) return unauthenticatedResult();
      const res = await takeoverAdminVerificationRequestApi(
        accessToken,
        requestId,
        i18n.language,
      );
      if (!res.ok || !res.data) {
        await refreshVerificationData();
        return toActionFailure(res);
      }
      const mapped = mapServerRequestToItem(res.data);
      await refreshVerificationData();
      return { ok: true, item: mapped };
    },
    [accessToken, i18n.language, refreshVerificationData],
  );

  const closeRequest = useCallback(
    async (
      requestId: string,
      reason: string | null,
      assignmentVersion?: number | null,
    ): Promise<AdminActionResult> => {
      if (!accessToken) return unauthenticatedResult();
      const res = await closeAdminVerificationRequestApi(
        accessToken,
        requestId,
        reason,
        assignmentVersion ?? null,
        i18n.language,
      );
      if (!res.ok) {
        await refreshVerificationData();
        return toActionFailure(res);
      }
      await Promise.all([refreshVerificationData(), refreshAuditLogs()]);
      return { ok: true };
    },
    [accessToken, i18n.language, refreshAuditLogs, refreshVerificationData],
  );

  const previewStatusCascade = useCallback(
    (
      kind: ProfileEntityKind,
      profileId: string,
      nextStatus: OperationalStatus,
    ): StatusCascadePreview => {
      if (nextStatus === 'ACTIVE') {
        return {
          affectedAffiliationsCount: 0,
          summaryAr: t('admin:profiles.statusModal.cascadeActivateSummary', { lng: 'ar' }),
          summaryEn: t('admin:profiles.statusModal.cascadeActivateSummary', { lng: 'en' }),
        };
      }

      if (kind === 'PARTNER' || kind === 'DRIVER') {
        const affCount = affiliations.filter(
          (a) =>
            (kind === 'PARTNER' ? a.partnerId === profileId : a.driverId === profileId) &&
            (a.status === 'ACTIVE' ||
              a.status === 'PENDING' ||
              (nextStatus === 'REVOKED' && a.status === 'SUSPENDED')),
        ).length;
        const key =
          kind === 'PARTNER'
            ? 'admin:profiles.statusModal.cascadePartnerSummary'
            : 'admin:profiles.statusModal.cascadeDriverSummary';

        return {
          affectedAffiliationsCount: affCount,
          summaryAr: t(key, { count: affCount, lng: 'ar' }),
          summaryEn: t(key, { count: affCount, lng: 'en' }),
        };
      }

      const key =
        nextStatus === 'REVOKED'
          ? 'admin:profiles.statusModal.cascadeShipperRevokeSummary'
          : 'admin:profiles.statusModal.cascadeShipperSuspendSummary';

      return {
        affectedAffiliationsCount: 0,
        summaryAr: t(key, { lng: 'ar' }),
        summaryEn: t(key, { lng: 'en' }),
      };
    },
    [affiliations, t],
  );

  const updateProfileStatus = useCallback(
    async (): Promise<AdminActionResult> => ({
      ok: false,
      fallbackKey: 'admin:profiles.statusModal.backendUnavailable',
    }),
    [],
  );

  const pendingNotices: AdminQueueNotice[] =
    queueSummary?.pendingNotices ?? [];

  const value: AdminStoreValue = {
    staffList,
    currentStaff,
    isAuthenticated,
    isAuthChecking,
    reauthRequired,
    accessToken,
    effectivePermissions,
    hasPermission,
    requests,
    queueSummary,
    pendingNotices,
    entities,
    identities,
    companies,
    shippers,
    drivers,
    partners,
    affiliations,
    auditLogs,
    loginWithCredentials,
    reauthenticateSession,
    signOut,
    releaseVerificationRequestInBackground,
    approveRequest,
    approveRequestBatch,
    rejectRequest,
    pickRequest,
    saveReviewDraft,
    returnRequestToQueue,
    acknowledgeQueueNotice,
    takeoverRequest,
    closeRequest,
    refreshVerificationData,
    refreshAuditLogs,
    previewStatusCascade,
    updateProfileStatus,
  };

  return (
    <AdminStoreContext.Provider value={value}>
      {children}
    </AdminStoreContext.Provider>
  );
}
