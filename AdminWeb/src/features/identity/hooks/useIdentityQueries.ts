import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { identityAdminApi } from '../api/identityAdminApi.ts';
import type {
  AdminDeletionRequestItem,
  AdminIdentityUserDetail,
  AdminIdentityUserListItem,
  AdminNationalityCatalogItem,
  AdminOtpLogItem,
  AdminPortalCatalogItem,
  AdminTermsVersionItem,
  AdminUserSessionItem,
  AdminUserTermsAcceptanceItem,
} from '../types/identityAdmin.types.ts';

export function useIdentityUsersDirectory(
  language: string,
  params: { search: string; role: string; globalStatus: string; page: number; pageSize: number },
) {
  const { t } = useTranslation(['identity', 'common']);
  const [items, setItems] = useState<AdminIdentityUserListItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqGen = useRef(0);

  const reload = useCallback(async () => {
    const currentGen = ++reqGen.current;
    setLoading(true);
    setError(null);
    const res = await identityAdminApi.listUsers(language, params);
    if (currentGen !== reqGen.current) return;
    if (res.ok && res.data) {
      setItems(res.data.items);
      setTotalCount(res.data.totalCount);
    } else {
      setError(resolveApiErrorMessage(res, t));
    }
    setLoading(false);
  }, [language, params.search, params.role, params.globalStatus, params.page, params.pageSize, t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { items, totalCount, loading, error, reload };
}

export function useIdentityUserDetail(language: string, userId: string | undefined) {
  const { t } = useTranslation(['identity', 'common']);
  const [detail, setDetail] = useState<AdminIdentityUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sessions, setSessions] = useState<AdminUserSessionItem[]>([]);
  const [sessionsTotal, setSessionsTotal] = useState(0);
  const [sessionsFilter, setSessionsFilter] = useState<'all' | 'active' | 'revoked'>('active');
  const [sessionsLoading, setSessionsLoading] = useState(false);

  const [otpLogs, setOtpLogs] = useState<AdminOtpLogItem[]>([]);
  const [otpLoading, setOtpLoading] = useState(false);

  const [termsAcceptances, setTermsAcceptances] = useState<AdminUserTermsAcceptanceItem[]>([]);
  const [termsLoading, setTermsLoading] = useState(false);

  const detailGen = useRef(0);

  const loadDetail = useCallback(async () => {
    if (!userId) return;
    const gen = ++detailGen.current;
    setLoading(true);
    setError(null);
    const res = await identityAdminApi.getUserDetail(language, userId);
    if (gen !== detailGen.current) return;
    if (res.ok && res.data) {
      setDetail(res.data);
    } else {
      setDetail(null);
      setError(resolveApiErrorMessage(res, t));
    }
    setLoading(false);
  }, [language, userId, t]);

  const loadSessions = useCallback(async () => {
    if (!userId) return;
    setSessionsLoading(true);
    const res = await identityAdminApi.listUserSessions(language, userId, {
      filter: sessionsFilter,
      page: 1,
      pageSize: 50,
    });
    if (res.ok && res.data) {
      setSessions(res.data.items);
      setSessionsTotal(res.data.totalCount);
    }
    setSessionsLoading(false);
  }, [language, userId, sessionsFilter]);

  const loadOtpLogs = useCallback(async () => {
    if (!userId) return;
    setOtpLoading(true);
    const res = await identityAdminApi.listOtpLogs(language, userId, { page: 1, pageSize: 30 });
    if (res.ok && res.data) {
      setOtpLogs(res.data.items);
    }
    setOtpLoading(false);
  }, [language, userId]);

  const loadTerms = useCallback(async () => {
    if (!userId) return;
    setTermsLoading(true);
    const res = await identityAdminApi.listTermsAcceptances(language, userId, { page: 1, pageSize: 30 });
    if (res.ok && res.data) {
      setTermsAcceptances(res.data.items);
    }
    setTermsLoading(false);
  }, [language, userId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    void loadOtpLogs();
  }, [loadOtpLogs]);

  useEffect(() => {
    void loadTerms();
  }, [loadTerms]);

  const reloadAll = useCallback(async () => {
    await Promise.all([loadDetail(), loadSessions(), loadOtpLogs(), loadTerms()]);
  }, [loadDetail, loadSessions, loadOtpLogs, loadTerms]);

  return {
    detail,
    loading,
    error,
    sessions,
    sessionsTotal,
    sessionsFilter,
    setSessionsFilter,
    sessionsLoading,
    otpLogs,
    otpLoading,
    termsAcceptances,
    termsLoading,
    reloadAll,
    loadSessions,
    loadOtpLogs,
  };
}

export function useDeletionRequests(language: string, status: string, page: number, pageSize = 20) {
  const { t } = useTranslation(['identity', 'common']);
  const [items, setItems] = useState<AdminDeletionRequestItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqGen = useRef(0);

  const reload = useCallback(async () => {
    const gen = ++reqGen.current;
    setLoading(true);
    setError(null);
    const res = await identityAdminApi.listDeletionRequests(language, { status, page, pageSize });
    if (gen !== reqGen.current) return;
    if (res.ok && res.data) {
      setItems(res.data.items);
      setTotalCount(res.data.totalCount);
    } else {
      setError(resolveApiErrorMessage(res, t));
    }
    setLoading(false);
  }, [language, status, page, pageSize, t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { items, totalCount, loading, error, reload };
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
