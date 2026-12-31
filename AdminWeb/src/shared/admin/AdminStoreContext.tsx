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
  fetchAdminDriversPagedApi,
  fetchAdminPartnersPagedApi,
  fetchAdminShippersPagedApi,
  updateAdminProfileOperationalStatusApi,
} from '../api/profilesAdminApi.ts';
import {
  type AdminAuditLogsQueryParams,
  acknowledgeAdminQueueNoticeApi,
  closeAdminVerificationRequestApi,
  decideAdminVerificationDossierApi,
  fetchAdminAuditLogsApi,
  fetchAdminVerificationQueueSummaryApi,
  fetchAdminVerificationRequestsApi,
  pickAdminVerificationRequestApi,
  returnAdminVerificationRequestApi,
  returnAdminVerificationRequestKeepaliveApi,
  takeoverAdminVerificationRequestApi,
} from '../api/verificationAdminApi.ts';
import {
  ADMIN_TOKEN_STORAGE_KEY,
  type RefreshAttemptResult,
  broadcastAdminSessionRefreshed,
  broadcastAdminSignedOut,
  configureAdminSessionHandlers,
  getActiveAdminToken,
  setActiveAdminToken,
  tryRefreshAdminSession,
} from '../auth/sessionManager.ts';
import {
  getConnectivityOnline,
  subscribeConnectivity,
} from '../connectivity/connectivityState.ts';
import {
  UNAUTHENTICATED_STAFF,
  mapServerAuditLogs,
  mapServerDrivers,
  mapServerPartners,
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
  AdminAuditLogActionOption,
  AdminAuditLogItem,
  AdminAuditLogKpis,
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
  const [accessToken, setAccessToken] = useState<string | null>(() => getActiveAdminToken());
  const [authProfile, setAuthProfile] = useState<ServerAdminStaffProfile | null>(null);
  const [reauthRequired, setReauthRequired] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() => getConnectivityOnline());
  const wasOnlineRef = useRef<boolean>(isOnline);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => !getActiveAdminToken());
  const bootstrapPromiseRef = useRef<Promise<RefreshAttemptResult> | null>(null);

  const [requests, setRequests] = useState<VerificationRequestItem[]>([]);
  const [verificationRevision, setVerificationRevision] = useState(0);
  const [queueSummary, setQueueSummary] =
    useState<AdminVerificationQueueSummary | null>(null);
  const [entities, setEntities] = useState<VerifiedEntityItem[]>([]);
  const [identities, setIdentities] = useState<VerifiedIdentityRecord[]>([]);
  const [companies, setCompanies] = useState<VerifiedCompanyRecord[]>([]);
  const [shippers, setShippers] = useState<VerifiedShipperProfile[]>([]);
  const [drivers, setDrivers] = useState<VerifiedDriverProfile[]>([]);
  const [partners, setPartners] = useState<VerifiedPartnerProfile[]>([]);
  const [affiliations] = useState<FleetAffiliationItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItem[]>([]);
  const [auditLogsAvailableActionCodes, setAuditLogsAvailableActionCodes] = useState<string[]>([]);
  const [auditLogsAvailableActions, setAuditLogsAvailableActions] = useState<
    AdminAuditLogActionOption[]
  >([]);
  const [auditLogsKpis, setAuditLogsKpis] = useState<AdminAuditLogKpis | null>(null);
  const [auditLogsPagination, setAuditLogsPagination] = useState<{
    page: number;
    pageSize: number;
    totalCount: number;
    hasNextPage: boolean;
  }>({
    page: 1,
    pageSize: 20,
    totalCount: 0,
    hasNextPage: false,
  });
  const auditQueryRef = useRef<AdminAuditLogsQueryParams>({ page: 1, pageSize: 20 });
  const inFlightVerificationRef = useRef<Promise<void> | null>(null);
  const inFlightAuditRef = useRef<Promise<void> | null>(null);
  const lastVerificationSyncRef = useRef<number>(0);
  const lastAuditSyncRef = useRef<number>(0);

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
    setDrivers([]);
    setPartners([]);
    setIdentities([]);
    setCompanies([]);
    setAuditLogs([]);
    setAuditLogsAvailableActionCodes([]);
    setAuditLogsAvailableActions([]);
    setAuditLogsKpis(null);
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
    try {
      window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }

    if (getActiveAdminToken()) {
      setIsAuthChecking(false);
      return;
    }

    if (!bootstrapPromiseRef.current) {
      bootstrapPromiseRef.current = tryRefreshAdminSession(i18n.language, null, {
        silentOnUnauthorized: true,
      });
    }

    let cancelled = false;
    void bootstrapPromiseRef.current.then((result) => {
      if (cancelled) return;
      if (result.outcome !== 'refreshed') {
        setIsAuthChecking(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [i18n.language]);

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

      if (inFlightVerificationRef.current) {
        await inFlightVerificationRef.current;
        return;
      }

      const task = (async () => {
        const [sumRes, reqRes, shpRes, drvRes, prtRes] = await Promise.all([
          canViewRequests
            ? fetchAdminVerificationQueueSummaryApi(accessToken, i18n.language)
            : Promise.resolve({ ok: false, data: null }),
          canViewRequests
            ? fetchAdminVerificationRequestsApi(accessToken, i18n.language)
            : Promise.resolve({ ok: false, data: null }),
          canViewProfiles
            ? fetchAdminShippersPagedApi(accessToken, i18n.language, { page: 1, pageSize: 100 })
            : Promise.resolve({ ok: false, data: null }),
          canViewProfiles
            ? fetchAdminDriversPagedApi(accessToken, i18n.language, { page: 1, pageSize: 100 })
            : Promise.resolve({ ok: false, data: null }),
          canViewProfiles
            ? fetchAdminPartnersPagedApi(accessToken, i18n.language, { page: 1, pageSize: 100 })
            : Promise.resolve({ ok: false, data: null }),
        ]);

        if (isCancelled?.()) return;

        lastVerificationSyncRef.current = Date.now();
        if (sumRes.ok && sumRes.data) {
          setQueueSummary(sumRes.data);
        }
        if (reqRes.ok && reqRes.data) {
          setRequests(reqRes.data.items.map(mapServerRequestToItem));
        }
        setVerificationRevision((prev) => prev + 1);

        if (canViewProfiles) {
          const mappedShippers =
            shpRes.ok && shpRes.data ? mapServerShippers(shpRes.data.items) : null;
          const mappedDrivers =
            drvRes.ok && drvRes.data ? mapServerDrivers(drvRes.data.items) : null;
          const mappedPartners =
            prtRes.ok && prtRes.data ? mapServerPartners(prtRes.data.items) : null;

          if (mappedShippers) setShippers(mappedShippers.shippers);
          if (mappedDrivers) setDrivers(mappedDrivers.drivers);
          if (mappedPartners) setPartners(mappedPartners.partners);

          if (mappedShippers || mappedDrivers || mappedPartners) {
            setIdentities([
              ...(mappedShippers?.identities ?? []),
              ...(mappedDrivers?.identities ?? []),
              ...(mappedPartners?.identities ?? []),
            ]);
            setCompanies([
              ...(mappedShippers?.companies ?? []),
              ...(mappedPartners?.companies ?? []),
            ]);
            setEntities([
              ...(mappedShippers?.entities ?? []),
              ...(mappedDrivers?.entities ?? []),
              ...(mappedPartners?.entities ?? []),
            ]);
          }
        }
      })();

      inFlightVerificationRef.current = task;
      try {
        await task;
      } finally {
        if (inFlightVerificationRef.current === task) {
          inFlightVerificationRef.current = null;
        }
      }
    },
    [accessToken, hasPermission, i18n.language],
  );

  const applyAuditSnapshot = useCallback(
    async (
      isCancelled?: () => boolean,
      query?: AdminAuditLogsQueryParams,
      signal?: AbortSignal,
    ) => {
      if (!accessToken || !hasPermission('audit.view') || !getConnectivityOnline()) {
        return;
      }

      const isImplicitBackground = !query && !signal;
      if (isImplicitBackground && inFlightAuditRef.current) {
        await inFlightAuditRef.current;
        return;
      }

      const effectiveQuery = query ?? auditQueryRef.current;
      const task = (async () => {
        const res = await fetchAdminAuditLogsApi(
          accessToken,
          i18n.language,
          effectiveQuery,
          signal,
        );
        if (isCancelled?.() || signal?.aborted) return;
        lastAuditSyncRef.current = Date.now();
        if (res.ok && res.data) {
          setAuditLogs(
            mapServerAuditLogs(res.data.items, i18n.language.toLowerCase().startsWith('en')),
          );
          setAuditLogsPagination(res.data.pagination);
          setAuditLogsAvailableActionCodes(res.data.availableActionCodes ?? []);
          setAuditLogsAvailableActions(res.data.availableActions ?? []);
          setAuditLogsKpis(res.data.kpis ?? null);
        }
      })();

      if (isImplicitBackground) {
        inFlightAuditRef.current = task;
      }
      try {
        await task;
      } finally {
        if (isImplicitBackground && inFlightAuditRef.current === task) {
          inFlightAuditRef.current = null;
        }
      }
    },
    [accessToken, hasPermission, i18n.language],
  );

  const refreshVerificationData = useCallback(async () => {
    await applyVerificationSnapshot();
  }, [applyVerificationSnapshot]);

  const refreshAuditLogs = useCallback(
    async (query?: AdminAuditLogsQueryParams, signal?: AbortSignal) => {
      if (query) {
        auditQueryRef.current = query;
      }
      await applyAuditSnapshot(undefined, query, signal);
    },
    [applyAuditSnapshot],
  );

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
    const FOCUS_COOLDOWN_MS = 30_000;
    const STALE_BACKGROUND_MS = 60_000;
    let debounceTimer: number | null = null;

    const runFocusSync = () => {
      if (document.visibilityState === 'hidden') return;
      if (!getConnectivityOnline() || reauthRequired || !accessToken || !authProfile) return;

      const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
      const onVerificationArea =
        pathname.startsWith('/verification-queue') ||
        pathname.startsWith('/users') ||
        pathname === '/' ||
        pathname.startsWith('/dashboard');
      const onAuditArea = pathname.startsWith('/audit-logs');
      const now = Date.now();

      const tasks: Promise<void>[] = [];
      const verificationElapsed = now - lastVerificationSyncRef.current;
      if (
        (onVerificationArea && verificationElapsed >= FOCUS_COOLDOWN_MS) ||
        verificationElapsed >= STALE_BACKGROUND_MS
      ) {
        tasks.push(refreshVerificationData());
      }

      const auditElapsed = now - lastAuditSyncRef.current;
      if (
        (onAuditArea && auditElapsed >= FOCUS_COOLDOWN_MS) ||
        auditElapsed >= STALE_BACKGROUND_MS
      ) {
        tasks.push(refreshAuditLogs());
      }

      if (tasks.length > 0) {
        void Promise.all(tasks);
      }
    };

    const onFocusOrShow = () => {
      if (document.visibilityState === 'hidden') return;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        runFocusSync();
      }, 250);
    };

    window.addEventListener('focus', onFocusOrShow);
    document.addEventListener('visibilitychange', onFocusOrShow);
    return () => {
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      window.removeEventListener('focus', onFocusOrShow);
      document.removeEventListener('visibilitychange', onFocusOrShow);
    };
  }, [accessToken, authProfile, reauthRequired, refreshAuditLogs, refreshVerificationData]);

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

  const decideDossier = useCallback(
    async (
      requestId: string,
      sectionDecisions: import('./types.ts').AdminSectionDecisionInput[],
      assignmentVersion?: number | null,
    ): Promise<AdminActionResult> => {
      if (!accessToken) return unauthenticatedResult();
      const currentVer =
        assignmentVersion ??
        requests.find((r) => r.id === requestId)?.assignmentVersion ??
        null;
      const res = await decideAdminVerificationDossierApi(
        accessToken,
        requestId,
        sectionDecisions,
        currentVer,
        i18n.language,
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

  const returnRequestToQueue = useCallback(
    async (
      requestId: string,
      payload: {
        assignmentVersion?: number | null;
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
    async (
      kind: ProfileEntityKind,
      profileId: string,
      nextStatus: OperationalStatus,
      reason?: string,
      rowVersion?: string,
    ): Promise<AdminActionResult> => {
      if (!accessToken) {
        return { ok: false, fallbackKey: 'common:errors.auth.unauthorized' };
      }

      const entityType =
        kind === 'SHIPPER'
          ? 'shippers'
          : kind === 'DRIVER'
            ? 'drivers'
            : 'partners';

      const currentRowVersion =
        rowVersion ??
        (kind === 'SHIPPER'
          ? shippers.find((s) => s.id === profileId)?.rowVersion
          : kind === 'DRIVER'
            ? drivers.find((d) => d.id === profileId)?.rowVersion
            : partners.find((p) => p.id === profileId)?.rowVersion);

      if (!currentRowVersion) {
        return {
          ok: false,
          fallbackKey: 'admin:profiles.statusModal.missingRowVersion',
        };
      }

      const res = await updateAdminProfileOperationalStatusApi(
        entityType,
        profileId,
        {
          operationalStatus: nextStatus,
          reason: reason?.trim() ? reason.trim() : null,
          rowVersion: currentRowVersion,
        },
        accessToken,
        i18n.language,
      );

      if (!res.ok) {
        return {
          ok: false,
          code: res.code,
          message: res.message,
          fallbackKey: res.fallbackKey ?? 'common:errors.network.serverError',
        };
      }

      await Promise.all([refreshVerificationData(), refreshAuditLogs()]);
      return { ok: true };
    },
    [
      accessToken,
      drivers,
      i18n.language,
      partners,
      refreshAuditLogs,
      refreshVerificationData,
      shippers,
    ],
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
    verificationRevision,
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
    auditLogsPagination,
    auditLogsAvailableActionCodes,
    auditLogsAvailableActions,
    auditLogsKpis,
    loginWithCredentials,
    reauthenticateSession,
    signOut,
    releaseVerificationRequestInBackground,
    decideDossier,
    pickRequest,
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
