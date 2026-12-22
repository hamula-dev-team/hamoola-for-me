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
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold text-[#0F172A]">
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
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors ${
                  active
                    ? 'bg-[#4338CA] text-[#FFFFFF]'
                    : 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC]'
                }`}
              >
                <span>{t(`profiles.usersDirectory.categories.${key}`)}</span>
                <span
                  dir="ltr"
                  className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${
                    active
                      ? 'bg-white/20 text-[#FFFFFF]'
                      : 'bg-[#F1F5F9] text-[#475569]'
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

      <section className="space-y-4 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-[420px]">
            <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#64748B]">
              <AppIcon name="search" size="sm" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('profiles.usersDirectory.searchPlaceholder')}
              className="w-full rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] py-2 pe-3 ps-9 text-[13px] text-[#0F172A] outline-none focus:border-[#4338CA]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {subTypeOptions.length > 0 && (
              <label className="inline-flex items-center gap-2 text-[12.5px] font-bold text-[#475569]">
                <span>{t('profiles.usersDirectory.subTypeLabel')}</span>
                <select
                  value={subTypeFilter}
                  onChange={(e) =>
                    setSubTypeFilter(e.target.value as UserSubTypeFilter)
                  }
                  className="cursor-pointer rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-semibold text-[#0F172A] outline-none focus:border-[#4338CA]"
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

            <label className="inline-flex items-center gap-2 text-[12.5px] font-bold text-[#475569]">
              <span>{t('profiles.usersDirectory.statusLabel')}</span>
              <select
                value={statusFilter}
                onChange={(e) =>
                  updateStatusFilter(e.target.value as OperationalStatusFilter)
                }
                className="cursor-pointer rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-semibold text-[#0F172A] outline-none focus:border-[#4338CA]"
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

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-start text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B]">
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.usersDirectory.colAccount')}
                </th>
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.usersDirectory.colCustomerCode')}
                </th>
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.usersDirectory.colCategory')}
                </th>
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.usersDirectory.colIdentifier')}
                </th>
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.common.expiryCol')}
                </th>
                <th className="py-3 pe-4 text-start font-bold">
                  {t('queue.statusCol')}
                </th>
                <th className="py-3 text-end font-bold">
                  {t('queue.actionCol')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filteredRows.map((row) => (
                <tr
                  key={row.rowKey}
                  onClick={() => navigate(row.detailPath)}
                  className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                >
                  <td className="py-3.5 pe-4 text-start">
                    <div className="font-bold text-[#0F172A]">
                      {row.displayName}
                    </div>
                    {(row.secondaryLine || row.phone) && (
                      <div className="text-[12px] text-[#64748B]">
                        {row.secondaryLine}
                        {row.secondaryLine && row.phone ? ' • ' : ''}
                        {row.phone && (
                          <span dir="ltr" className="inline-block tabular-nums">
                            {row.phone}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 pe-4 text-start">
                    {row.customerCode ? (
                      <span
                        dir="ltr"
                        className="inline-block rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4338CA] tabular-nums"
                      >
                        {row.customerCode}
                      </span>
                    ) : (
                      <span className="text-[12px] text-[#94A3B8]">—</span>
                    )}
                  </td>
                  <td className="py-3.5 pe-4 text-start">
                    <span
                      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${row.badgeTone}`}
                    >
                      {formatProfileValue(row.subType, isAr)}
                    </span>
                  </td>
                  <td className="py-3.5 pe-4 text-start">
                    <div className="font-semibold text-[#0F172A]">
                      <span dir="ltr" className="inline-block tabular-nums">
                        {row.identifier}
                      </span>
                    </div>
                    {row.secondaryIdentifier && (
                      <div className="text-[11.5px] text-[#64748B]">
                        <span dir="ltr" className="inline-block tabular-nums">
                          {row.secondaryIdentifier}
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 pe-4 text-start">
                    <ExpiryDateCell date={row.primaryExpiry} isAr={isAr} />
                  </td>
                  <td className="py-3.5 pe-4 text-start">
                    <OperationalStatusBadge
                      status={row.operationalStatus}
                      isAr={isAr}
                    />
                  </td>
                  <td className="py-3.5 text-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(row.detailPath);
                      }}
                      className="cursor-pointer rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF]"
                    >
                      {t('profiles.common.openProfileBtn')}
                    </button>
                  </td>
                </tr>
              ))}
              {filteredRows.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-[13px] font-medium text-[#94A3B8]"
                  >
                    {t('profiles.common.emptyList')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
