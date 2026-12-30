import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type { OperationalStatus } from '../../../shared/admin/types.ts';
import {
  type AdminProfilesPaginationDto,
  type AdminUnifiedProfileItemDto,
  fetchAdminProfilesDirectoryPagedApi,
} from '../../../shared/api/profilesAdminApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  ExpiryRadarBar,
  OperationalStatusBadge,
  ProfilesPaginationBar,
} from '../components/ProfileComplianceWidgets.tsx';
import {
  type ExpiryFilter,
  type ExpiryHealth,
  formatProfileValue,
  worstExpiryHealth,
} from '../domain/complianceExpiry.ts';
import { useAdminProfilesSummary } from '../hooks/useAdminProfilesSummary.ts';

type UserCategoryFilter = 'ALL' | 'SHIPPERS' | 'DRIVERS' | 'PARTNERS';
type UserSubTypeFilter =
  | 'ALL'
  | 'INDIVIDUAL'
  | 'BUSINESS'
  | 'INDEPENDENT'
  | 'FLEET';
type OperationalStatusFilter = 'ALL' | OperationalStatus;

interface UnifiedUserRow {
  rowKey: string;
  category: Exclude<UserCategoryFilter, 'ALL'>;
  subType: string;
  badgeTone: string;
  displayName: string;
  customerCode: string | null;
  countryCode: string | null;
  phone: string;
  health: ExpiryHealth;
  operationalStatus: OperationalStatus;
  detailPath: string;
}

function parseCategoryParam(raw: string | null): UserCategoryFilter {
  const normalized = (raw ?? '').trim().toUpperCase();
  if (
    normalized === 'SHIPPERS' ||
    normalized === 'DRIVERS' ||
    normalized === 'PARTNERS'
  ) {
    return normalized;
  }
  return 'ALL';
}

function parseStatusParam(raw: string | null): OperationalStatusFilter {
  const normalized = (raw ?? '').trim().toUpperCase();
  if (
    normalized === 'ACTIVE' ||
    normalized === 'SUSPENDED' ||
    normalized === 'REVOKED'
  ) {
    return normalized;
  }
  return 'ALL';
}

function resolveUnifiedDetailPath(item: AdminUnifiedProfileItemDto): string {
  if (item.category === 'SHIPPER') return `/shippers/${item.profileId}`;
  if (item.category === 'DRIVER') return `/drivers/${item.profileId}`;
  return `/partners/${item.profileId}`;
}

function resolveBadgeTone(category: string, subType: string): string {
  if (
    category === 'PARTNER' ||
    category === 'PARTNERS' ||
    subType === 'COMPANY' ||
    subType === 'TRANSPORT_PARTNER'
  ) {
    return 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300';
  }
  if (subType === 'INDEPENDENT') {
    return 'bg-[#FFF7ED] text-[#C2410C] dark:bg-amber-500/15 dark:text-amber-300';
  }
  return 'bg-[#EEF2FF] text-[#4338CA] dark:bg-indigo-500/15 dark:text-indigo-300';
}

function formatPhoneDisplay(
  countryCode: string | null | undefined,
  phone: string | null | undefined,
): string {
  const cleanPhone = (phone ?? '').trim();
  const cleanCode = (countryCode ?? '').trim();
  if (!cleanPhone) return '—';
  if (cleanCode && !cleanPhone.startsWith(cleanCode)) {
    return `${cleanCode} ${cleanPhone}`;
  }
  return cleanPhone;
}

/**
 * Approved Profiles Directory merging Shippers, Drivers, and Transport Partners
 * with server-side category, operational status, document expiry, and debounced search filters.
 */
export function UsersDirectoryPage() {
  const { t, i18n } = useTranslation('admin');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    accessToken,
    shippers,
    drivers,
    partners,
    identities,
    companies,
    verificationRevision,
    refreshVerificationData,
  } = useAdminStore();

  const isAr = !i18n.language.startsWith('en');
  const usersPageSize = 18;

  useEffect(() => {
    void refreshVerificationData();
  }, [refreshVerificationData]);

  const categoryFilter = parseCategoryParam(searchParams.get('type'));
  const statusFilter = parseStatusParam(searchParams.get('status'));

  const [subTypeFilter, setSubTypeFilter] = useState<UserSubTypeFilter>('ALL');
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const summary = useAdminProfilesSummary({
    accessToken,
    language: i18n.language,
    revision: verificationRevision + refreshNonce,
  });

  const [serverDirectory, setServerDirectory] = useState<{
    items: AdminUnifiedProfileItemDto[];
    pagination: AdminProfilesPaginationDto;
  }>({
    items: [],
    pagination: { page: 1, pageSize: usersPageSize, totalCount: 0, hasNextPage: false },
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setIsLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    void fetchAdminProfilesDirectoryPagedApi(
      accessToken,
      i18n.language,
      {
        page,
        pageSize: usersPageSize,
        search: debouncedSearch,
        category: categoryFilter,
        status: statusFilter,
        expiryStatus: expiryFilter,
      },
      controller.signal,
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        if (res.ok && res.data) {
          setServerDirectory({
            items: res.data.items,
            pagination: res.data.pagination,
          });
        } else {
          setError(t('profiles.usersDirectory.loadError'));
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError(t('profiles.usersDirectory.loadError'));
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [
    accessToken,
    categoryFilter,
    debouncedSearch,
    expiryFilter,
    i18n.language,
    page,
    refreshNonce,
    statusFilter,
    t,
    verificationRevision,
  ]);

  const updateCategoryFilter = (nextCategory: UserCategoryFilter) => {
    setSubTypeFilter('ALL');
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (nextCategory === 'ALL') {
      nextParams.delete('type');
    } else {
      nextParams.set('type', nextCategory);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const updateStatusFilter = (nextStatus: OperationalStatusFilter) => {
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (nextStatus === 'ALL') {
      nextParams.delete('status');
    } else {
      nextParams.set('status', nextStatus);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleRefresh = () => {
    void refreshVerificationData();
    setRefreshNonce((prev) => prev + 1);
  };

  const allRows = useMemo<UnifiedUserRow[]>(() => {
    const rows: UnifiedUserRow[] = [];

    for (const s of shippers) {
      const identity = identities.find((i) => i.id === s.identityId);
      const company = s.companyId
        ? companies.find((c) => c.id === s.companyId)
        : undefined;
      const health =
        s.expiryStatus ??
        worstExpiryHealth([identity?.idExpiryDate, company?.crExpiryDate]);
      const displayName =
        s.shipperType === 'BUSINESS' && company
          ? company.enterpriseName
          : identity?.fullNameAr ?? s.userId;

      rows.push({
        rowKey: `shipper:${s.id}`,
        category: 'SHIPPERS',
        subType: s.shipperType,
        badgeTone: resolveBadgeTone('SHIPPERS', s.shipperType),
        displayName,
        customerCode: s.customerCode ?? null,
        countryCode: null,
        phone: identity?.phone ?? '',
        health,
        operationalStatus: s.operationalStatus,
        detailPath: `/shippers/${s.id}`,
      });
    }

    for (const d of drivers) {
      const identity = identities.find((i) => i.id === d.identityId);
      const health =
        d.expiryStatus ??
        worstExpiryHealth([identity?.idExpiryDate, d.licenseExpiryDate]);

      rows.push({
        rowKey: `driver:${d.id}`,
        category: 'DRIVERS',
        subType: d.driverType,
        badgeTone: resolveBadgeTone('DRIVERS', d.driverType),
        displayName: identity?.fullNameAr ?? d.userId,
        customerCode: d.customerCode ?? null,
        countryCode: null,
        phone: identity?.phone ?? '',
        health,
        operationalStatus: d.operationalStatus,
        detailPath: `/drivers/${d.id}`,
      });
    }

    for (const p of partners) {
      const company = companies.find((c) => c.id === p.companyId);
      const repIdentity = company
        ? identities.find((i) => i.id === company.personalIdentityId)
        : undefined;
      const health =
        p.expiryStatus ??
        worstExpiryHealth([
          company?.crExpiryDate,
          p.transportLicenseExpiryDate,
          repIdentity?.idExpiryDate,
        ]);

      rows.push({
        rowKey: `partner:${p.id}`,
        category: 'PARTNERS',
        subType: 'TRANSPORT_PARTNER',
        badgeTone: resolveBadgeTone('PARTNERS', 'TRANSPORT_PARTNER'),
        displayName: company?.enterpriseName ?? p.id,
        customerCode: p.customerCode ?? null,
        countryCode: null,
        phone: repIdentity?.phone ?? '',
        health,
        operationalStatus: p.operationalStatus,
        detailPath: `/partners/${p.id}`,
      });
    }

    return rows;
  }, [companies, drivers, identities, partners, shippers]);

  const categoryCounts = useMemo(
    () =>
      accessToken
        ? {
            ALL: summary?.allProfilesCount ?? serverDirectory.pagination.totalCount,
            SHIPPERS: summary?.shippersCount ?? 0,
            DRIVERS: summary?.driversCount ?? 0,
            PARTNERS: summary?.partnersCount ?? 0,
          }
        : {
            ALL: allRows.length,
            SHIPPERS: shippers.length,
            DRIVERS: drivers.length,
            PARTNERS: partners.length,
          },
    [
      accessToken,
      allRows.length,
      drivers.length,
      partners.length,
      serverDirectory.pagination.totalCount,
      shippers.length,
      summary,
    ],
  );

  const categoryScopedRows = useMemo(() => {
    return allRows.filter((row) => {
      if (categoryFilter !== 'ALL' && row.category !== categoryFilter) {
        return false;
      }
      if (
        categoryFilter === 'SHIPPERS' &&
        (subTypeFilter === 'INDIVIDUAL' || subTypeFilter === 'BUSINESS') &&
        row.subType !== subTypeFilter
      ) {
        return false;
      }
      if (
        categoryFilter === 'DRIVERS' &&
        (subTypeFilter === 'INDEPENDENT' || subTypeFilter === 'FLEET') &&
        row.subType !== subTypeFilter
      ) {
        return false;
      }
      if (statusFilter !== 'ALL' && row.operationalStatus !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [allRows, categoryFilter, statusFilter, subTypeFilter]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categoryScopedRows.filter((row) => {
      if (expiryFilter !== 'ALL' && row.health !== expiryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        row.displayName.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q) ||
        (row.customerCode ?? '').toLowerCase().includes(q)
      );
    });
  }, [categoryScopedRows, expiryFilter, searchQuery]);

  const serverRows = useMemo<UnifiedUserRow[]>(
    () =>
      serverDirectory.items.map((item) => {
        const hasCompany = Boolean(item.companyName?.trim());
        const displayName = hasCompany ? item.companyName! : item.fullName;
        const subType = item.subType || 'INDIVIDUAL';

        return {
          rowKey: `${item.category.toLowerCase()}:${item.profileId}`,
          category:
            item.category === 'SHIPPER'
              ? 'SHIPPERS'
              : item.category === 'DRIVER'
                ? 'DRIVERS'
                : 'PARTNERS',
          subType,
          badgeTone: resolveBadgeTone(item.category, subType),
          displayName,
          customerCode: item.customerCode ?? null,
          countryCode: item.countryCode ?? null,
          phone: item.phone ?? '',
          health: item.expiryStatus,
          operationalStatus: item.operationalStatus,
          detailPath: resolveUnifiedDetailPath(item),
        };
      }),
    [serverDirectory.items],
  );

  const activeTotalCount = accessToken
    ? serverDirectory.pagination.totalCount
    : filteredRows.length;
  const activePageSize = accessToken
    ? serverDirectory.pagination.pageSize || usersPageSize
    : usersPageSize;
  const totalPages = Math.max(1, Math.ceil(activeTotalCount / activePageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    if (!isLoading && totalPages > 0 && page > totalPages) {
      setPage(totalPages);
    }
  }, [isLoading, page, totalPages]);

  const pagedRows = useMemo(
    () =>
      accessToken
        ? serverRows
        : filteredRows.slice(
            (safePage - 1) * usersPageSize,
            safePage * usersPageSize,
          ),
    [accessToken, filteredRows, safePage, serverRows, usersPageSize],
  );

  const activeSummaryBucket = useMemo(() => {
    if (!summary) return null;
    if (categoryFilter === 'SHIPPERS') return summary.expiryCounts.shippers;
    if (categoryFilter === 'DRIVERS') return summary.expiryCounts.drivers;
    if (categoryFilter === 'PARTNERS') return summary.expiryCounts.partners;
    return summary.expiryCounts.all;
  }, [categoryFilter, summary]);

  const subTypeOptions: UserSubTypeFilter[] =
    accessToken
      ? []
      : categoryFilter === 'SHIPPERS'
        ? ['ALL', 'INDIVIDUAL', 'BUSINESS']
        : categoryFilter === 'DRIVERS'
          ? ['ALL', 'INDEPENDENT', 'FLEET']
          : [];

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="text-[20px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
            {t('profiles.usersDirectory.title')}
          </h1>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="inline-flex h-[34px] cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#334155] transition-colors hover:bg-[#F6F8FB] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#E2E8F0] dark:hover:bg-[#334155]"
          >
            <AppIcon
              name="refreshCw"
              size="xs"
              className={isLoading ? 'animate-spin' : undefined}
            />
            <span>{t('profiles.usersDirectory.refresh')}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            ['ALL', 'SHIPPERS', 'DRIVERS', 'PARTNERS'] as UserCategoryFilter[]
          ).map((key) => {
            const active = categoryFilter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => updateCategoryFilter(key)}
                className={`inline-flex h-[36px] cursor-pointer items-center gap-2 rounded-[6px] border px-3 text-[13px] font-semibold transition-colors ${
                  active
                    ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]'
                }`}
              >
                <span>{t(`profiles.usersDirectory.categories.${key}`)}</span>
                <span
                  dir="ltr"
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    active
                      ? 'bg-[#0054A6] text-[#FFFFFF]'
                      : 'bg-[#EAEEF4] text-[#334155] dark:bg-[#334155] dark:text-[#E2E8F0]'
                  }`}
                >
                  {categoryCounts[key]}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <ExpiryRadarBar
        itemsHealth={categoryScopedRows.map((row) => row.health)}
        summaryCounts={accessToken ? activeSummaryBucket : null}
        activeFilter={expiryFilter}
        onChangeFilter={(next) => {
          setExpiryFilter(next);
          setPage(1);
        }}
        isAr={isAr}
      />

      <section className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-3 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-[420px]">
            <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]">
              <AppIcon name="search" size="sm" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={t('profiles.usersDirectory.searchPlaceholder')}
              className="h-[38px] w-full rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] pe-3 ps-9 text-[13px] text-[#14213D] outline-none focus:border-[#0054A6] focus:bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#80ACE0] dark:focus:bg-[#0F172A]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {subTypeOptions.length > 0 && (
              <label className="inline-flex items-center gap-2 text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
                <span>{t('profiles.usersDirectory.subTypeLabel')}</span>
                <select
                  value={subTypeFilter}
                  onChange={(e) => {
                    setSubTypeFilter(e.target.value as UserSubTypeFilter);
                    setPage(1);
                  }}
                  className="h-[38px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] outline-none focus:border-[#0054A6] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#80ACE0]"
                >
                  {subTypeOptions.map((subKey) => (
                    <option key={subKey} value={subKey}>
                      {subKey === 'ALL'
                        ? t('profiles.usersDirectory.allSubTypes')
                        : formatProfileValue(subKey, isAr)}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="inline-flex items-center gap-2 text-[12.5px] font-bold text-[#475569] dark:text-[#CBD5E1]">
              <span>{t('profiles.usersDirectory.statusLabel')}</span>
              <select
                value={statusFilter}
                onChange={(e) =>
                  updateStatusFilter(e.target.value as OperationalStatusFilter)
                }
                className="h-[38px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] outline-none focus:border-[#0054A6] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#80ACE0]"
              >
                {(
                  ['ALL', 'ACTIVE', 'SUSPENDED', 'REVOKED'] as OperationalStatusFilter[]
                ).map((stKey) => (
                  <option key={stKey} value={stKey}>
                    {t(`profiles.usersDirectory.statuses.${stKey}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-semibold text-[#991B1B] dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AppIcon name="shieldWarning" size="sm" className="shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="cursor-pointer rounded-[6px] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#991B1B] ring-1 ring-[#FECACA] hover:bg-[#FEE2E2] dark:bg-[#0F172A] dark:text-rose-200 dark:ring-rose-500/40 dark:hover:bg-rose-500/20"
          >
            {t('profiles.usersDirectory.retry')}
          </button>
        </div>
      )}

      {isLoading && pagedRows.length === 0 ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-10 text-center text-[13px] font-medium text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
          {t('profiles.usersDirectory.loading')}
        </div>
      ) : pagedRows.length === 0 ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-10 text-center text-[13px] font-medium text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
          {t('profiles.common.emptyList')}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-start">
                <thead>
                  <tr className="divide-x divide-[#E2E8F0] border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold text-[#475569] dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('profiles.usersDirectory.columns.customerCode')}
                    </th>
                    <th className="px-4 py-3 text-start">
                      {t('profiles.usersDirectory.columns.nameEntity')}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('profiles.usersDirectory.columns.profileType')}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('profiles.usersDirectory.columns.phone')}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('profiles.usersDirectory.columns.status')}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('profiles.usersDirectory.columns.action')}
                    </th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y divide-[#E2E8F0] dark:divide-[#334155] ${
                    isLoading ? 'opacity-60 transition-opacity' : ''
                  }`}
                >
                  {pagedRows.map((row) => (
                    <tr
                      key={row.rowKey}
                      className="divide-x divide-[#E2E8F0] transition-colors hover:bg-[#F8FAFC] dark:divide-[#334155] dark:hover:bg-[#0F172A]/60"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                        <span
                          dir="ltr"
                          className="inline-block font-mono text-[12.5px] font-semibold text-[#475569] tabular-nums dark:text-[#CBD5E1]"
                        >
                          {row.customerCode ?? '—'}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-middle">
                        <div className="font-bold text-[13.5px] text-[#14213D] dark:text-[#F1F5F9]">
                          {row.displayName}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                        <span
                          className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${row.badgeTone}`}
                        >
                          {formatProfileValue(row.subType, isAr)}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                        <span
                          dir="ltr"
                          className="inline-block text-[13px] font-medium text-[#334155] tabular-nums dark:text-[#CBD5E1]"
                        >
                          {formatPhoneDisplay(row.countryCode, row.phone)}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                        <OperationalStatusBadge
                          status={row.operationalStatus}
                          isAr={isAr}
                        />
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                        <button
                          type="button"
                          onClick={() => navigate(row.detailPath)}
                          className="inline-flex h-[32px] cursor-pointer items-center justify-center rounded-[6px] bg-[#14B8A6] px-3.5 text-[12px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
                        >
                          {t('profiles.common.openProfileBtn')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <ProfilesPaginationBar
            page={accessToken ? safePage : safePage}
            pageSize={activePageSize}
            totalCount={activeTotalCount}
            hasNextPage={
              accessToken
                ? serverDirectory.pagination.hasNextPage
                : safePage < totalPages
            }
            onPageChange={setPage}
            isAr={isAr}
          />
        </div>
      )}
    </div>
  );
}
