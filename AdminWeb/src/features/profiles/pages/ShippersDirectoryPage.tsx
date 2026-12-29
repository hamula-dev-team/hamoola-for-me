import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { mapServerShippers } from '../../../shared/admin/adminMappers.ts';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import {
  fetchAdminShipperDetailApi,
  fetchAdminShippersPagedApi,
} from '../../../shared/api/profilesAdminApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  ApprovedDocumentsGrid,
  ExpiryDateCell,
  ExpiryRadarBar,
  InfoField,
  OpenUpdateRequestBanner,
  OperationalStatusBadge,
  ProfileHeaderShell,
  ProfilesPaginationBar,
} from '../components/ProfileComplianceWidgets.tsx';
import {
  type ExpiryFilter,
  formatProfileValue,
  worstExpiryHealth,
} from '../domain/complianceExpiry.ts';
import { useAdminProfilesSummary } from '../hooks/useAdminProfilesSummary.ts';
import { useServerPagedProfiles } from '../hooks/useServerPagedProfiles.ts';
import { useServerProfileDetail } from '../hooks/useServerProfileDetail.ts';

type ShipperTypeFilter = 'ALL' | 'INDIVIDUAL' | 'BUSINESS';
type DetailTab = 'DETAILS' | 'DOCUMENTS' | 'HISTORY';

export function ShippersDirectoryPage() {
  const { t, i18n } = useTranslation('admin');
  const { shipperId } = useParams<{ shipperId?: string }>();
  const navigate = useNavigate();
  const {
    accessToken,
    shippers,
    identities,
    companies,
    requests,
    verificationRevision,
    refreshVerificationData,
  } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  useEffect(() => {
    void refreshVerificationData();
  }, [refreshVerificationData]);

  const [typeFilter, setTypeFilter] = useState<ShipperTypeFilter>('ALL');
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState<DetailTab>('DETAILS');

  const summary = useAdminProfilesSummary({
    accessToken,
    language: i18n.language,
    revision: verificationRevision,
  });

  const serverPaged = useServerPagedProfiles({
    enabled: Boolean(accessToken) && !shipperId,
    depsKey: `${accessToken ?? ''}|${i18n.language}|${page}|${searchQuery}|${expiryFilter}|${typeFilter}|${verificationRevision}`,
    fetcher: () =>
      fetchAdminShippersPagedApi(accessToken!, i18n.language, {
        page,
        pageSize: 20,
        search: searchQuery,
        expiryStatus: expiryFilter,
        shipperType: typeFilter,
      }),
  });

  const serverDetail = useServerProfileDetail({
    enabled: Boolean(accessToken && shipperId),
    depsKey: `${accessToken ?? ''}|${i18n.language}|${shipperId ?? ''}|${verificationRevision}`,
    fetcher: (signal) =>
      fetchAdminShipperDetailApi(shipperId!, accessToken!, i18n.language, signal),
  });

  const mappedDetail = useMemo(
    () => (serverDetail.data ? mapServerShippers([serverDetail.data]) : null),
    [serverDetail.data],
  );

  const mappedServerPage = useMemo(
    () => (accessToken && serverPaged.items.length > 0 ? mapServerShippers(serverPaged.items) : null),
    [accessToken, serverPaged.items],
  );

  if (shipperId) {
    if (accessToken && serverDetail.isLoading) {
      return (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center dark:border-[#334155] dark:bg-[#1E293B]"
        >
          <p className="text-[14px] font-bold text-[#64748B] dark:text-[#94A3B8]">
            {t('profiles.common.loading', { defaultValue: '...' })}
          </p>
        </div>
      );
    }

    const shipper = accessToken
      ? mappedDetail?.shippers[0]
      : shippers.find((s) => s.id === shipperId);
    const identity = accessToken
      ? mappedDetail?.identities[0]
      : shipper
        ? identities.find((i) => i.id === shipper.identityId)
        : undefined;
    const company = accessToken
      ? mappedDetail?.companies[0]
      : shipper && shipper.companyId
        ? companies.find((c) => c.id === shipper.companyId)
        : undefined;

    if (!shipper || !identity) {
      return (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center dark:border-[#334155] dark:bg-[#1E293B]"
        >
          <p className="text-[14px] font-bold text-[#64748B] dark:text-[#94A3B8]">
            {t('profiles.common.notFound')}
          </p>
          <Link
            to="/users"
            className="mt-4 inline-block rounded-[6px] bg-[#0054A6] px-4 py-2 text-[13px] font-bold text-[#FFFFFF] dark:bg-[#4F46E5]"
          >
            {t('profiles.common.backToUsersList')}
          </Link>
        </div>
      );
    }

    const displayTitle =
      shipper.shipperType === 'BUSINESS' && company
        ? company.enterpriseName
        : identity.fullNameAr;

    const allVerifiedDocs = [
      ...(company ? company.documents : []),
      ...identity.documents,
    ];

    const upgradeReq = requests.find(
      (r) =>
        r.userId === shipper.userId &&
        r.requestType === 'COMPANY' &&
        r.subRoleLabel === 'BUSINESS_SHIPPER',
    );

    const upgradeTargetId = shipper.openUpgradeRequestId ?? upgradeReq?.id ?? null;

    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4">
        <OpenUpdateRequestBanner
          userId={shipper.userId}
          openUpdateRequestId={shipper.openUpdateRequestId}
          isAr={isAr}
        />

        <ProfileHeaderShell
          kind="SHIPPER"
          profileId={shipper.id}
          rowVersion={shipper.rowVersion}
          backTo="/users"
          backLabel={t('profiles.common.backToUsersList')}
          title={displayTitle}
          roleBadge={formatProfileValue(shipper.shipperType, isAr)}
          operationalStatus={shipper.operationalStatus}
          statusReason={shipper.statusReason}
          approvedAt={shipper.approvedAt}
          approvedByStaffCode={shipper.approvedByStaffCode}
        />

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-2 dark:border-[#334155] dark:bg-[#1E293B]">
          {(
            [
              ['DETAILS', t('profiles.shippers.tabs.details')],
              ['DOCUMENTS', t('profiles.shippers.tabs.documents')],
              ['HISTORY', t('profiles.shippers.tabs.history')],
            ] as Array<[DetailTab, string]>
          ).map(([tabKey, tabLabel]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`cursor-pointer rounded-[6px] px-4 py-2 text-[13px] font-bold transition-colors ${
                activeTab === tabKey
                  ? 'bg-[#0054A6] text-[#FFFFFF] dark:bg-[#4F46E5]'
                  : 'text-[#475569] hover:bg-[#F8FAFC] dark:text-[#CBD5E1] dark:hover:bg-[#334155]'
              }`}
            >
              {tabLabel}
            </button>
          ))}
        </div>

        {activeTab === 'DETAILS' && (
          <div className="space-y-4">
            {shipper.shipperType === 'BUSINESS' && company && (
              <section className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
                <div className="mb-4 flex items-center gap-2 border-b border-[#F1F5F9] pb-3 dark:border-[#334155]">
                  <AppIcon name="building" size="sm" className="text-[#4338CA] dark:text-[#818CF8]" />
                  <h2 className="text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                    {t('profiles.shippers.companyCardTitle')}
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <InfoField
                    label={t('profiles.fields.enterpriseName')}
                    value={company.enterpriseName}
                  />
                  <InfoField
                    label={t('profiles.fields.crNumber')}
                    value={company.commercialRegistrationNumber}
                    ltr
                  />
                  <InfoField
                    label={t('profiles.fields.crExpiry')}
                    value={
                      <ExpiryDateCell date={company.crExpiryDate} isAr={isAr} />
                    }
                  />
                </div>
              </section>
            )}

            <section className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="mb-4 flex items-center gap-2 border-b border-[#F1F5F9] pb-3 dark:border-[#334155]">
                <AppIcon name="user" size="sm" className="text-[#4338CA] dark:text-[#818CF8]" />
                <h2 className="text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {shipper.shipperType === 'BUSINESS'
                    ? t('profiles.shippers.repIdentityTitle')
                    : t('profiles.shippers.personalIdentityTitle')}
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <InfoField
                  label={t('profiles.fields.fullName')}
                  value={identity.fullNameAr}
                />
                <InfoField
                  label={t('profiles.fields.phone')}
                  value={identity.phone}
                  ltr
                />
                <InfoField
                  label={t('profiles.fields.nationality')}
                  value={formatProfileValue(identity.nationalityCode, isAr)}
                />
                <InfoField
                  label={t('profiles.fields.idNumber')}
                  value={identity.idNumber}
                  ltr
                />
                <InfoField
                  label={t('profiles.fields.issuingAuthority')}
                  value={identity.idIssuingAuthority}
                />
                <InfoField
                  label={t('profiles.fields.idIssueDate')}
                  value={identity.idIssueDate}
                  ltr
                />
                <InfoField
                  label={t('profiles.fields.idExpiryDate')}
                  value={
                    <ExpiryDateCell date={identity.idExpiryDate} isAr={isAr} />
                  }
                />
                <InfoField
                  label={t('profiles.fields.birthInfo')}
                  value={`${identity.placeOfBirth} • ${identity.dateOfBirth}`}
                />
              </div>
            </section>
          </div>
        )}

        {activeTab === 'DOCUMENTS' && (
          <section className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
            <h2 className="mb-4 text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
              {t('profiles.common.verifiedDocumentsTitle')}
            </h2>
            <ApprovedDocumentsGrid
              documents={allVerifiedDocs}
              approvedAt={shipper.approvedAt}
              approvedByStaffCode={shipper.approvedByStaffCode}
              isAr={isAr}
            />
          </section>
        )}

        {activeTab === 'HISTORY' && (
          <section className="space-y-3 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
            <h2 className="text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
              {t('profiles.shippers.tabs.history')}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <InfoField
                label={t('profiles.fields.shipperAccountKind')}
                value={formatProfileValue(shipper.shipperType, isAr)}
              />
              <InfoField
                label={t('profiles.fields.sourceRequestId')}
                value={identity.sourceRequestId}
                ltr
              />
              <InfoField
                label={t('profiles.fields.upgradeRecord')}
                value={
                  shipper.shipperType === 'BUSINESS' && company ? (
                    <span dir="ltr">{company.sourceRequestId}</span>
                  ) : upgradeTargetId ? (
                    <Link
                      to={`/verification-queue/${upgradeTargetId}`}
                      className="inline-flex items-center gap-1 text-[#4338CA] hover:underline dark:text-[#818CF8]"
                    >
                      <span>{t('profiles.shippers.pendingUpgradeLink')}</span>
                      <AppIcon name="externalLink" size="xs" />
                    </Link>
                  ) : (
                    t('profiles.common.none')
                  )
                }
              />
            </div>
          </section>
        )}
      </div>
    );
  }

  // Directory List View (/shippers)
  const activeShippers = accessToken
    ? (mappedServerPage?.shippers ?? [])
    : shippers;
  const activeIdentities = accessToken
    ? (mappedServerPage?.identities ?? [])
    : identities;
  const activeCompanies = accessToken
    ? (mappedServerPage?.companies ?? [])
    : companies;

  const enriched = activeShippers
    .map((s) => {
      const identity = activeIdentities.find((i) => i.id === s.identityId);
      const company = s.companyId
        ? activeCompanies.find((c) => c.id === s.companyId)
        : undefined;
      const health =
        s.expiryStatus ??
        worstExpiryHealth([identity?.idExpiryDate, company?.crExpiryDate]);
      const displayTitle =
        s.shipperType === 'BUSINESS' && company
          ? company.enterpriseName
          : identity?.fullNameAr ?? s.userId;
      const docCode =
        s.shipperType === 'BUSINESS' && company
          ? company.commercialRegistrationNumber
          : identity?.idNumber ?? '—';
      const primaryExpiry =
        s.nextDocumentExpiry ??
        (s.shipperType === 'BUSINESS' && company
          ? company.crExpiryDate
          : identity?.idExpiryDate);

      return {
        shipper: s,
        identity,
        company,
        health,
        displayTitle,
        docCode,
        primaryExpiry,
      };
    })
    .filter((row) => Boolean(accessToken) || typeFilter === 'ALL' || row.shipper.shipperType === typeFilter);

  const filtered = accessToken
    ? enriched
    : enriched.filter((row) => {
        if (expiryFilter !== 'ALL' && row.health !== expiryFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          row.displayTitle.toLowerCase().includes(q) ||
          (row.identity?.fullNameAr ?? '').toLowerCase().includes(q) ||
          (row.identity?.phone ?? '').toLowerCase().includes(q) ||
          row.docCode.toLowerCase().includes(q)
        );
      });

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
            {t('profiles.shippers.title')}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            {t('profiles.shippers.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'INDIVIDUAL', 'BUSINESS'] as ShipperTypeFilter[]).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTypeFilter(key);
                  setPage(1);
                }}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors ${
                  typeFilter === key
                    ? 'bg-[#0054A6] text-[#FFFFFF] dark:bg-[#4F46E5]'
                    : 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1] dark:hover:bg-[#334155]'
                }`}
              >
                {key === 'ALL'
                  ? t('queue.tabs.ALL')
                  : formatProfileValue(key, isAr)}
              </button>
            ),
          )}
        </div>
      </header>

      <ExpiryRadarBar
        itemsHealth={enriched.map((e) => e.health)}
        summaryCounts={accessToken ? summary?.expiryCounts.shippers : null}
        activeFilter={expiryFilter}
        onChangeFilter={(next) => {
          setExpiryFilter(next);
          setPage(1);
        }}
        isAr={isAr}
      />

      <section className="space-y-4 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="relative max-w-[380px]">
          <AppIcon name="search" size="sm" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder={t('profiles.shippers.searchPlaceholder')}
            className="w-full rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] py-2 pe-3 ps-9 text-[13px] text-[#14213D] outline-none focus:border-[#0054A6] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder-[#64748B] dark:focus:border-[#818CF8]"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-start text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B] dark:border-[#334155] dark:text-[#94A3B8]">
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.shippers.colName')}
                </th>
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.shippers.colType')}
                </th>
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.shippers.colIdentifier')}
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
            <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#334155]">
              {filtered.map((row) => (
                <tr
                  key={row.shipper.id}
                  onClick={() => navigate(`/shippers/${row.shipper.id}`)}
                  className="cursor-pointer transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#334155]/40"
                >
                  <td className="py-3.5 pe-4 text-start">
                    <div className="font-bold text-[#14213D] dark:text-[#F1F5F9]">
                      {row.displayTitle}
                    </div>
                    {(row.shipper.shipperType === 'BUSINESS' &&
                      row.identity?.fullNameAr) ||
                    row.identity?.phone ? (
                      <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                        {row.shipper.shipperType === 'BUSINESS'
                          ? row.identity?.fullNameAr ?? ''
                          : ''}
                        {row.shipper.shipperType === 'BUSINESS' &&
                        row.identity?.fullNameAr &&
                        row.identity?.phone
                          ? ' • '
                          : ''}
                        {row.identity?.phone && (
                          <span dir="ltr" className="inline-block tabular-nums">
                            {row.identity.phone}
                          </span>
                        )}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-3.5 pe-4 text-start">
                    <span className="inline-block whitespace-nowrap rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4338CA] dark:bg-indigo-500/20 dark:text-indigo-300">
                      {formatProfileValue(row.shipper.shipperType, isAr)}
                    </span>
                  </td>
                  <td className="py-3.5 pe-4 text-start font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                    <span dir="ltr" className="inline-block tabular-nums">
                      {row.docCode}
                    </span>
                  </td>
                  <td className="py-3.5 pe-4 text-start">
                    <ExpiryDateCell date={row.primaryExpiry} isAr={isAr} />
                  </td>
                  <td className="py-3.5 pe-4 text-start">
                    <OperationalStatusBadge
                      status={row.shipper.operationalStatus}
                      isAr={isAr}
                    />
                  </td>
                  <td className="py-3.5 text-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/shippers/${row.shipper.id}`);
                      }}
                      className="cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#818CF8] dark:hover:bg-[#334155]"
                    >
                      {t('profiles.common.openProfileBtn')}
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-[13px] font-medium text-[#94A3B8] dark:text-[#64748B]"
                  >
                    {t('profiles.common.emptyList')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {accessToken && (
          <ProfilesPaginationBar
            page={serverPaged.pagination.page}
            pageSize={serverPaged.pagination.pageSize}
            totalCount={serverPaged.pagination.totalCount}
            hasNextPage={serverPaged.pagination.hasNextPage}
            onPageChange={setPage}
            isAr={isAr}
          />
        )}
      </section>
    </div>
  );
}
