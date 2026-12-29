import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { identityAdminApi } from '../api/identityAdminApi.ts';
import type {
  AdminDeletionRequestItem,
  AdminIdentitySegmentCounts,
  AdminIdentityUserDetail,
  AdminIdentityUserListItem,
  AdminNationalityCatalogItem,
  AdminOtpLogItem,
  AdminPortalCatalogItem,
  AdminTermsVersionItem,
  AdminUserSessionItem,
  AdminUserTermsAcceptanceItem,
} from '../types/identityAdmin.types.ts';

const EMPTY_SEGMENT_COUNTS: AdminIdentitySegmentCounts = {
  new: 0,
  verified: 0,
  pendingDeletion: 0,
  lockedBanned: 0,
  archived: 0,
};

export function useIdentityUsersDirectory(
  language: string,
  params: {
    search: string;
    role: string;
    globalStatus: string;
    verificationStatus?: string;
    segment?: string;
    page: number;
    pageSize: number;
  },
) {
  const { t } = useTranslation(['identity', 'common']);
  const [items, setItems] = useState<AdminIdentityUserListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [segmentCounts, setSegmentCounts] = useState<AdminIdentitySegmentCounts>(EMPTY_SEGMENT_COUNTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqGen = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const { search, role, globalStatus, verificationStatus, segment, page, pageSize } = params;

  const reload = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const currentGen = ++reqGen.current;
    setLoading(true);
    setError(null);
    const res = await identityAdminApi.listUsers(
      language,
      {
        search,
        role,
        globalStatus,
        verificationStatus,
        segment,
        page,
        pageSize,
      },
      controller.signal,
    );
    if (controller.signal.aborted || currentGen !== reqGen.current) return;
    if (res.ok && res.data) {
      setItems(res.data.items);
      setTotalCount(res.data.totalCount);
      if (res.data.segmentCounts) {
        setSegmentCounts(res.data.segmentCounts);
      }
    } else {
      setError(resolveApiErrorMessage(res, t));
    }
    setLoading(false);
  }, [language, search, role, globalStatus, verificationStatus, segment, page, pageSize, t]);

  useEffect(() => {
    void reload();
    return () => {
      abortRef.current?.abort();
    };
  }, [reload]);

  return { items, totalCount, segmentCounts, loading, error, reload };
}

const DETAIL_SESSIONS_PAGE_SIZE = 20;
const DETAIL_OTP_PAGE_SIZE = 20;
const DETAIL_TERMS_PAGE_SIZE = 20;

export function useIdentityUserDetail(
  language: string,
  userId: string | undefined,
  activeTab: 'overview' | 'sessions' | 'terms',
  permissions?: { canSessions?: boolean; canOtp?: boolean },
) {
  const canSessions = permissions?.canSessions ?? true;
  const canOtp = permissions?.canOtp ?? true;
  const { t } = useTranslation(['identity', 'common']);
  const [detail, setDetail] = useState<AdminIdentityUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sessions, setSessions] = useState<AdminUserSessionItem[]>([]);
  const [sessionsTotal, setSessionsTotal] = useState(0);
  const [sessionsFilter, setSessionsFilterState] = useState<'all' | 'active' | 'revoked'>('active');
  const [sessionsPage, setSessionsPage] = useState(1);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState<string | null>(null);

  const [otpLogs, setOtpLogs] = useState<AdminOtpLogItem[]>([]);
  const [otpTotal, setOtpTotal] = useState(0);
  const [otpPurpose, setOtpPurposeState] = useState<string>('ALL');
  const [otpPage, setOtpPage] = useState(1);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);

  const [termsAcceptances, setTermsAcceptances] = useState<AdminUserTermsAcceptanceItem[]>([]);
  const [termsTotal, setTermsTotal] = useState(0);
  const [termsPage, setTermsPage] = useState(1);
  const [termsLoading, setTermsLoading] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);

  const detailGen = useRef(0);
  const detailAbortRef = useRef<AbortController | null>(null);

  const sessionsGen = useRef(0);
  const sessionsAbortRef = useRef<AbortController | null>(null);

  const otpGen = useRef(0);
  const otpAbortRef = useRef<AbortController | null>(null);

  const termsGen = useRef(0);
  const termsAbortRef = useRef<AbortController | null>(null);

  const setSessionsFilter = useCallback((next: 'all' | 'active' | 'revoked') => {
    setSessionsFilterState(next);
    setSessionsPage(1);
  }, []);

  const setOtpPurpose = useCallback((next: string) => {
    setOtpPurposeState(next);
    setOtpPage(1);
  }, []);

  const loadDetail = useCallback(async () => {
    if (!userId) return;
    detailAbortRef.current?.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;
    const gen = ++detailGen.current;
    setLoading(true);
    setError(null);
    const res = await identityAdminApi.getUserDetail(language, userId, controller.signal);
    if (controller.signal.aborted || gen !== detailGen.current) return;
    if (res.ok && res.data) {
      setDetail(res.data);
    } else {
      setDetail(null);
      setError(resolveApiErrorMessage(res, t));
    }
    setLoading(false);
  }, [language, userId, t]);

  const loadSessions = useCallback(async () => {
    if (!userId || !canSessions) return;
    sessionsAbortRef.current?.abort();
    const controller = new AbortController();
    sessionsAbortRef.current = controller;
    const gen = ++sessionsGen.current;
    setSessionsLoading(true);
    setSessionsError(null);
    const res = await identityAdminApi.listUserSessions(
      language,
      userId,
      {
        filter: sessionsFilter,
        page: sessionsPage,
        pageSize: DETAIL_SESSIONS_PAGE_SIZE,
      },
      controller.signal,
    );
    if (controller.signal.aborted || gen !== sessionsGen.current) return;
    if (res.ok && res.data) {
      setSessions(res.data.items);
      setSessionsTotal(res.data.totalCount);
    } else {
      setSessions([]);
      setSessionsTotal(0);
      setSessionsError(resolveApiErrorMessage(res, t));
    }
    setSessionsLoading(false);
  }, [language, userId, canSessions, sessionsFilter, sessionsPage, t]);

  const loadOtpLogs = useCallback(async () => {
    if (!userId || !canOtp) return;
    otpAbortRef.current?.abort();
    const controller = new AbortController();
    otpAbortRef.current = controller;
    const gen = ++otpGen.current;
    setOtpLoading(true);
    setOtpError(null);
    const res = await identityAdminApi.listOtpLogs(
      language,
      userId,
      {
        purpose: otpPurpose === 'ALL' ? undefined : otpPurpose,
        page: otpPage,
        pageSize: DETAIL_OTP_PAGE_SIZE,
      },
      controller.signal,
    );
    if (controller.signal.aborted || gen !== otpGen.current) return;
    if (res.ok && res.data) {
      setOtpLogs(res.data.items);
      setOtpTotal(res.data.totalCount);
    } else {
      setOtpLogs([]);
      setOtpTotal(0);
      setOtpError(resolveApiErrorMessage(res, t));
    }
    setOtpLoading(false);
  }, [language, userId, canOtp, otpPurpose, otpPage, t]);

  const loadTerms = useCallback(async () => {
    if (!userId) return;
    termsAbortRef.current?.abort();
    const controller = new AbortController();
    termsAbortRef.current = controller;
    const gen = ++termsGen.current;
    setTermsLoading(true);
    setTermsError(null);
    const res = await identityAdminApi.listTermsAcceptances(
      language,
      userId,
      { page: termsPage, pageSize: DETAIL_TERMS_PAGE_SIZE },
      controller.signal,
    );
    if (controller.signal.aborted || gen !== termsGen.current) return;
    if (res.ok && res.data) {
      setTermsAcceptances(res.data.items);
      setTermsTotal(res.data.totalCount);
    } else {
      setTermsAcceptances([]);
      setTermsTotal(0);
      setTermsError(resolveApiErrorMessage(res, t));
    }
    setTermsLoading(false);
  }, [language, userId, termsPage, t]);

  useEffect(() => {
    void loadDetail();
    return () => {
      detailAbortRef.current?.abort();
    };
  }, [loadDetail]);

  useEffect(() => {
    if (activeTab !== 'sessions' || !canSessions) return;
    void loadSessions();
    return () => {
      sessionsAbortRef.current?.abort();
    };
  }, [activeTab, canSessions, loadSessions]);

  useEffect(() => {
    if (activeTab !== 'sessions' || !canOtp) return;
    void loadOtpLogs();
    return () => {
      otpAbortRef.current?.abort();
    };
  }, [activeTab, canOtp, loadOtpLogs]);

  useEffect(() => {
    if (activeTab !== 'terms') return;
    void loadTerms();
    return () => {
      termsAbortRef.current?.abort();
    };
  }, [activeTab, loadTerms]);

  const reloadAll = useCallback(async () => {
    const tasks: Promise<void>[] = [loadDetail()];
    if (activeTab === 'sessions') {
      if (canSessions) tasks.push(loadSessions());
      if (canOtp) tasks.push(loadOtpLogs());
    } else if (activeTab === 'terms') {
      tasks.push(loadTerms());
    }
    await Promise.all(tasks);
  }, [activeTab, canSessions, canOtp, loadDetail, loadSessions, loadOtpLogs, loadTerms]);

  return {
    detail,
    loading,
    error,
    sessions,
    sessionsTotal,
    sessionsPage,
    setSessionsPage,
    sessionsPageSize: DETAIL_SESSIONS_PAGE_SIZE,
    sessionsFilter,
    setSessionsFilter,
    sessionsLoading,
    sessionsError,
    otpLogs,
    otpTotal,
    otpPurpose,
    setOtpPurpose,
    otpPage,
    setOtpPage,
    otpPageSize: DETAIL_OTP_PAGE_SIZE,
    otpLoading,
    otpError,
    termsAcceptances,
    termsTotal,
    termsPage,
    setTermsPage,
    termsPageSize: DETAIL_TERMS_PAGE_SIZE,
    termsLoading,
    termsError,
    reloadAll,
    loadSessions,
    loadOtpLogs,
  };
}

export function useDeletionRequests(
  language: string,
  status: string,
  page: number,
  pageSize = 20,
  search?: string,
) {
  const { t } = useTranslation(['identity', 'common']);
  const [items, setItems] = useState<AdminDeletionRequestItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [historyCount, setHistoryCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqGen = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const reload = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const gen = ++reqGen.current;
    setLoading(true);
    setError(null);
    const res = await identityAdminApi.listDeletionRequests(
      language,
      { status, search, page, pageSize },
      controller.signal,
    );
    if (controller.signal.aborted || gen !== reqGen.current) return;
    if (res.ok && res.data) {
      setItems(res.data.items);
      setTotalCount(res.data.totalCount);
      setPendingCount(res.data.pendingCount ?? 0);
      setHistoryCount(res.data.historyCount ?? 0);
    } else {
      setError(resolveApiErrorMessage(res, t));
    }
    setLoading(false);
  }, [language, status, search, page, pageSize, t]);

  useEffect(() => {
    void reload();
    return () => {
      abortRef.current?.abort();
    };
  }, [reload]);

  return { items, totalCount, pendingCount, historyCount, loading, error, reload };
}

export function useIdentityCatalogs(language: string, termsRoleFilter: string) {
  const [portals, setPortals] = useState<AdminPortalCatalogItem[]>([]);
  const [portalsLoading, setPortalsLoading] = useState(true);

  const [nationalities, setNationalities] = useState<AdminNationalityCatalogItem[]>([]);
  const [nationalitiesLoading, setNationalitiesLoading] = useState(true);

  const [terms, setTerms] = useState<AdminTermsVersionItem[]>([]);
  const [termsLoading, setTermsLoading] = useState(true);

  const loadPortals = useCallback(async () => {
    setPortalsLoading(true);
    const res = await identityAdminApi.listPortals(language);
    if (res.ok && res.data) setPortals(res.data);
    setPortalsLoading(false);
  }, [language]);

  const loadNationalities = useCallback(async () => {
    setNationalitiesLoading(true);
    const res = await identityAdminApi.listNationalities(language, { page: 1, pageSize: 100 });
    if (res.ok && res.data) setNationalities(res.data.items);
    setNationalitiesLoading(false);
  }, [language]);

  const loadTerms = useCallback(async () => {
    setTermsLoading(true);
    const res = await identityAdminApi.listTerms(language, {
      targetRole: termsRoleFilter || undefined,
      page: 1,
      pageSize: 50,
    });
    if (res.ok && res.data) setTerms(res.data.items);
    setTermsLoading(false);
  }, [language, termsRoleFilter]);

  useEffect(() => {
    void loadPortals();
  }, [loadPortals]);

  useEffect(() => {
    void loadNationalities();
  }, [loadNationalities]);

  useEffect(() => {
    void loadTerms();
  }, [loadTerms]);

  return {
    portals,
    portalsLoading,
    loadPortals,
    nationalities,
    nationalitiesLoading,
    loadNationalities,
    terms,
    termsLoading,
    loadTerms,
  };
}
