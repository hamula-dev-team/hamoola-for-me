import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type { OperationalStatus } from '../../../shared/admin/types.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  ExpiryDateCell,
  ExpiryRadarBar,
  OperationalStatusBadge,
} from '../components/ProfileComplianceWidgets.tsx';
import {
  type ExpiryFilter,
  type ExpiryHealth,
  formatProfileValue,
  worstExpiryHealth,
} from '../domain/complianceExpiry.ts';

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
  subType: 'INDIVIDUAL' | 'BUSINESS' | 'INDEPENDENT' | 'FLEET' | 'TRANSPORT_PARTNER';
  badgeTone: string;
  displayName: string;
  secondaryLine: string;
  phone: string;
  customerCode: string | null;
  identifier: string;
  secondaryIdentifier: string;
  primaryExpiry: string | null | undefined;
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

/**
 * Unified Users Directory merging Shippers, Drivers, and Transport Partners
 * with in-page category, sub-type, operational status, document expiry, and search filters.
 */
export function UsersDirectoryPage() {
  const { t, i18n } = useTranslation('admin');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    shippers,
    drivers,
    partners,
    identities,
    companies,
    refreshVerificationData,
  } = useAdminStore();

  const isAr = !i18n.language.startsWith('en');

  useEffect(() => {
    void refreshVerificationData();
  }, [refreshVerificationData]);

  const categoryFilter = parseCategoryParam(searchParams.get('type'));
  const statusFilter = parseStatusParam(searchParams.get('status'));

  const [subTypeFilter, setSubTypeFilter] = useState<UserSubTypeFilter>('ALL');
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const updateCategoryFilter = (nextCategory: UserCategoryFilter) => {
    setSubTypeFilter('ALL');
    const nextParams = new URLSearchParams(searchParams);
    if (nextCategory === 'ALL') {
      nextParams.delete('type');
    } else {
      nextParams.set('type', nextCategory);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const updateStatusFilter = (nextStatus: OperationalStatusFilter) => {
    const nextParams = new URLSearchParams(searchParams);
    if (nextStatus === 'ALL') {
      nextParams.delete('status');
    } else {
      nextParams.set('status', nextStatus);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const allRows = useMemo<UnifiedUserRow[]>(() => {
    const rows: UnifiedUserRow[] = [];

    for (const s of shippers) {
      const identity = identities.find((i) => i.id === s.identityId);
      const company = s.companyId
        ? companies.find((c) => c.id === s.companyId)
        : undefined;
      const health = worstExpiryHealth([
        identity?.idExpiryDate,
        company?.crExpiryDate,
      ]);
      const displayName =
        s.shipperType === 'BUSINESS' && company
          ? company.enterpriseName
          : identity?.fullNameAr ?? s.userId;
      const identifier =
        s.shipperType === 'BUSINESS' && company
          ? company.commercialRegistrationNumber
          : identity?.idNumber ?? '—';

      rows.push({
        rowKey: `shipper:${s.id}`,
        category: 'SHIPPERS',
        subType: s.shipperType,
        badgeTone: 'bg-[#EEF2FF] text-[#4338CA]',
        displayName,
        secondaryLine:
          s.shipperType === 'BUSINESS' ? (identity?.fullNameAr ?? '') : '',
        phone: identity?.phone ?? '',
        customerCode: s.customerCode ?? null,
        identifier,
        secondaryIdentifier: '',
        primaryExpiry:
          s.shipperType === 'BUSINESS' && company
            ? company.crExpiryDate
            : identity?.idExpiryDate,
        health,
        operationalStatus: s.operationalStatus,
        detailPath: `/shippers/${s.id}`,
      });
    }

    for (const d of drivers) {
      const identity = identities.find((i) => i.id === d.identityId);
      const health = worstExpiryHealth([
        identity?.idExpiryDate,
        d.licenseExpiryDate,
      ]);

      rows.push({
        rowKey: `driver:${d.id}`,
        category: 'DRIVERS',
        subType: d.driverType,
        badgeTone:
          d.driverType === 'INDEPENDENT'
            ? 'bg-[#FFF7ED] text-[#C2410C]'
            : 'bg-[#EEF2FF] text-[#4338CA]',
        displayName: identity?.fullNameAr ?? d.userId,
        secondaryLine: '',
        phone: identity?.phone ?? '',
        customerCode: null,
        identifier: d.licenseNumber,
        secondaryIdentifier: formatProfileValue(d.licenseCategory, isAr),
        primaryExpiry: d.licenseExpiryDate,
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
      const health = worstExpiryHealth([
        company?.crExpiryDate,
        p.transportLicenseExpiryDate,
        repIdentity?.idExpiryDate,
      ]);

      rows.push({
        rowKey: `partner:${p.id}`,
        category: 'PARTNERS',
        subType: 'TRANSPORT_PARTNER',
        badgeTone: 'bg-[#F0FDF4] text-[#15803D]',
        displayName: company?.enterpriseName ?? p.id,
        secondaryLine: repIdentity?.fullNameAr ?? '',
        phone: repIdentity?.phone ?? '',
        customerCode: null,
        identifier: p.companyCode,
        secondaryIdentifier: company?.commercialRegistrationNumber ?? '',
        primaryExpiry: p.transportLicenseExpiryDate,
        health,
        operationalStatus: p.operationalStatus,
        detailPath: `/partners/${p.id}`,
      });
    }

    return rows;
  }, [companies, drivers, identities, isAr, partners, shippers]);

  const categoryCounts = useMemo(
    () => ({
      ALL: allRows.length,
      SHIPPERS: shippers.length,
      DRIVERS: drivers.length,
      PARTNERS: partners.length,
    }),
    [allRows.length, drivers.length, partners.length, shippers.length],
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
        row.secondaryLine.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q) ||
        (row.customerCode ?? '').toLowerCase().includes(q) ||
        row.identifier.toLowerCase().includes(q) ||
        row.secondaryIdentifier.toLowerCase().includes(q)
      );
    });
  }, [categoryScopedRows, expiryFilter, searchQuery]);

  const subTypeOptions: UserSubTypeFilter[] =
    categoryFilter === 'SHIPPERS'
      ? ['ALL', 'INDIVIDUAL', 'BUSINESS']
      : categoryFilter === 'DRIVERS'
        ? ['ALL', 'INDEPENDENT', 'FLEET']
        : [];

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[20px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
            {t('profiles.usersDirectory.title')}
          </h1>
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
        activeFilter={expiryFilter}
        onChangeFilter={setExpiryFilter}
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
              onChange={(e) => setSearchQuery(e.target.value)}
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
                  onChange={(e) =>
                    setSubTypeFilter(e.target.value as UserSubTypeFilter)
                  }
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

      {filteredRows.length === 0 ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-10 text-center text-[13px] font-medium text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
          {t('profiles.common.emptyList')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredRows.map((row) => {
            const accentBarClass =
              row.operationalStatus === 'REVOKED' || row.health === 'EXPIRED'
                ? 'bg-[#EF4444]'
                : row.operationalStatus === 'SUSPENDED' || row.health === 'EXPIRING_SOON'
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#10B981]';
            const initial = row.displayName.trim().slice(0, 1).toUpperCase() || '?';

            return (
              <article
                key={row.rowKey}
                className="flex flex-col overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] transition-colors hover:border-[#93C5FD] dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#80ACE0]"
              >
                <div className={`h-[3px] w-full ${accentBarClass}`} />

                <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0054A6] text-[15px] font-bold text-[#FFFFFF]">
                        {initial}
                      </div>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <OperationalStatusBadge
                          status={row.operationalStatus}
                          isAr={isAr}
                        />
                        <span
                          className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${row.badgeTone}`}
                        >
                          {formatProfileValue(row.subType, isAr)}
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0">
                      <h2 className="truncate text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                        {row.displayName}
                      </h2>
                      {(row.secondaryLine || row.phone) && (
                        <p className="mt-0.5 truncate text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                          {row.secondaryLine}
                          {row.secondaryLine && row.phone ? ' · ' : ''}
                          {row.phone && (
                            <span dir="ltr" className="inline-block tabular-nums">
                              {row.phone}
                            </span>
                          )}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3 py-2 dark:border-[#334155] dark:bg-[#0F172A]">
                      <div className="min-w-0">
                        <div dir="ltr" className="truncate font-mono text-[12px] font-bold tabular-nums text-[#0054A6] dark:text-[#80ACE0]">
                          {row.customerCode ?? row.identifier}
                        </div>
                        {row.customerCode && row.identifier && (
                          <div dir="ltr" className="truncate font-mono text-[11px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                            {row.identifier}
                          </div>
                        )}
                      </div>
                      <ExpiryDateCell date={row.primaryExpiry} isAr={isAr} />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(row.detailPath)}
                    className="inline-flex h-[36px] w-full cursor-pointer items-center justify-center rounded-[6px] bg-[#14B8A6] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
                  >
                    {t('profiles.common.openProfileBtn')}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
