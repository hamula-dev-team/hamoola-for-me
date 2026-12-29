import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { mapServerPartners } from '../../../shared/admin/adminMappers.ts';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import {
  fetchAdminPartnerDetailApi,
  fetchAdminPartnersPagedApi,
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

type PartnerDetailTab = 'COMPANY' | 'DRIVERS' | 'DOCUMENTS';

export function PartnersDirectoryPage() {
  const { t, i18n } = useTranslation('admin');
  const { partnerId } = useParams<{ partnerId?: string }>();
  const navigate = useNavigate();
  const {
    accessToken,
    partners,
    companies,
    identities,
    drivers,
    affiliations,
    verificationRevision,
    refreshVerificationData,
  } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  useEffect(() => {
    void refreshVerificationData();
  }, [refreshVerificationData]);

  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState<PartnerDetailTab>('COMPANY');

  const summary = useAdminProfilesSummary({
    accessToken,
    language: i18n.language,
    revision: verificationRevision,
  });

  const serverPaged = useServerPagedProfiles({
    enabled: Boolean(accessToken) && !partnerId,
    depsKey: `${accessToken ?? ''}|${i18n.language}|${page}|${searchQuery}|${expiryFilter}|${verificationRevision}`,
    fetcher: () =>
      fetchAdminPartnersPagedApi(accessToken!, i18n.language, {
        page,
        pageSize: 20,
        search: searchQuery,
        expiryStatus: expiryFilter,
      }),
  });

  const serverDetail = useServerProfileDetail({
    enabled: Boolean(accessToken && partnerId),
    depsKey: `${accessToken ?? ''}|${i18n.language}|${partnerId ?? ''}|${verificationRevision}`,
    fetcher: (signal) =>
      fetchAdminPartnerDetailApi(partnerId!, accessToken!, i18n.language, signal),
  });

  const mappedDetail = useMemo(
    () => (serverDetail.data ? mapServerPartners([serverDetail.data]) : null),
    [serverDetail.data],
  );

  const mappedServerPage = useMemo(
    () => (accessToken && serverPaged.items.length > 0 ? mapServerPartners(serverPaged.items) : null),
    [accessToken, serverPaged.items],
  );

  if (partnerId) {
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

    const partner = accessToken
      ? mappedDetail?.partners[0]
      : partners.find((p) => p.id === partnerId);
    const company = accessToken
      ? mappedDetail?.companies[0]
      : partner
        ? companies.find((c) => c.id === partner.companyId)
        : undefined;
    const repIdentity = accessToken
      ? mappedDetail?.identities[0]
      : company
        ? identities.find((i) => i.id === company.personalIdentityId)
        : undefined;

    if (!partner || !company) {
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

    const partnerAffiliations = affiliations.filter(
      (a) => a.partnerId === partner.id,
    );

    const allVerifiedDocs = [
      ...company.documents,
      ...partner.transportDocuments,
      ...(repIdentity ? repIdentity.documents : []),
    ];

    const detailTabs: Array<[PartnerDetailTab, string]> = [
      ['COMPANY', t('profiles.partners.tabs.companyAndRep')],
      ...(partnerAffiliations.length > 0
        ? [
            [
              'DRIVERS',
              `${t('profiles.partners.tabs.affiliatedDrivers')} (${partnerAffiliations.length})`,
            ] as [PartnerDetailTab, string],
          ]
        : []),
      ['DOCUMENTS', t('profiles.partners.tabs.documents')],
    ];

    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4">
        <OpenUpdateRequestBanner
          userId={partner.userId}
          openUpdateRequestId={partner.openUpdateRequestId}
          isAr={isAr}
        />

        <ProfileHeaderShell
          kind="PARTNER"
          profileId={partner.id}
          rowVersion={partner.rowVersion}
          backTo="/users"
          backLabel={t('profiles.common.backToUsersList')}
          title={company.enterpriseName}
          roleBadge={formatProfileValue('TRANSPORT_PARTNER', isAr)}
          operationalStatus={partner.operationalStatus}
          statusReason={partner.statusReason}
          approvedAt={partner.approvedAt}
          approvedByStaffCode={partner.approvedByStaffCode}
        />

        <div className="flex flex-wrap gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-2 dark:border-[#334155] dark:bg-[#1E293B]">
          {detailTabs.map(([tabKey, tabLabel]) => (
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

        {activeTab === 'COMPANY' && (
          <div className="space-y-4">
            <section className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="mb-4 flex items-center gap-2 border-b border-[#F1F5F9] pb-3 dark:border-[#334155]">
                <AppIcon name="building" size="sm" className="text-[#4338CA] dark:text-[#818CF8]" />
                <h2 className="text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {t('profiles.partners.companySpecsTitle')}
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <InfoField
                  label={t('profiles.fields.enterpriseName')}
                  value={company.enterpriseName}
                />
                <InfoField
                  label={t('profiles.fields.companyCode')}
                  value={partner.companyCode}
                  ltr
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
                <InfoField
                  label={t('profiles.fields.transportLicenseNumber')}
                  value={partner.transportLicenseNumber}
                  ltr
                />
                <InfoField
                  label={t('profiles.fields.transportLicenseExpiry')}
                  value={
                    <ExpiryDateCell
                      date={partner.transportLicenseExpiryDate}
                      isAr={isAr}
                    />
                  }
                />
              </div>
            </section>

            {repIdentity && (
              <section className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
                <div className="mb-4 flex items-center gap-2 border-b border-[#F1F5F9] pb-3 dark:border-[#334155]">
                  <AppIcon name="user" size="sm" className="text-[#4338CA] dark:text-[#818CF8]" />
                  <h2 className="text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                    {t('profiles.shippers.repIdentityTitle')}
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <InfoField
                    label={t('profiles.fields.fullName')}
                    value={repIdentity.fullNameAr}
                  />
                  <InfoField
                    label={t('profiles.fields.phone')}
                    value={repIdentity.phone}
                    ltr
                  />
                  <InfoField
                    label={t('profiles.fields.nationality')}
                    value={formatProfileValue(repIdentity.nationalityCode, isAr)}
                  />
                  <InfoField
                    label={t('profiles.fields.idNumber')}
                    value={repIdentity.idNumber}
                    ltr
                  />
                  <InfoField
                    label={t('profiles.fields.issuingAuthority')}
                    value={repIdentity.idIssuingAuthority}
                  />
                  <InfoField
                    label={t('profiles.fields.idIssueDate')}
                    value={repIdentity.idIssueDate}
                    ltr
                  />
                  <InfoField
                    label={t('profiles.fields.idExpiryDate')}
                    value={
                      <ExpiryDateCell
                        date={repIdentity.idExpiryDate}
                        isAr={isAr}
                      />
                    }
                  />
                  <InfoField
                    label={t('profiles.fields.birthInfo')}
                    value={`${repIdentity.placeOfBirth} • ${repIdentity.dateOfBirth}`}
                  />
                </div>
              </section>
            )}
          </div>
        )}

        {activeTab === 'DRIVERS' && partnerAffiliations.length > 0 && (
          <section className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AppIcon name="users" size="sm" className="text-[#4338CA] dark:text-[#818CF8]" />
                <h2 className="text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {t('profiles.partners.tabs.affiliatedDrivers')}
                </h2>
              </div>
              <span className="text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                {t('profiles.partners.driversOversightNote')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-start text-[13px]">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B] dark:border-[#334155] dark:text-[#94A3B8]">
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.drivers.colDriver')}
                    </th>
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.partners.colAffiliationStatus')}
                    </th>
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.drivers.colLicense')}
                    </th>
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.common.expiryCol')}
                    </th>
                    <th className="py-3 text-end font-bold">
                      {t('queue.actionCol')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#334155]">
                  {partnerAffiliations.map((aff) => {
                    const drv = drivers.find((d) => d.id === aff.driverId);
                    const drvIdentity = drv
                      ? identities.find((i) => i.id === drv.identityId)
                      : undefined;
                    const affBadge =
                      aff.status === 'ACTIVE'
                        ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300'
                        : aff.status === 'PENDING'
                          ? 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300'
                          : 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-rose-500/15 dark:text-rose-300';

                    return (
                      <tr key={aff.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#334155]/40">
                        <td className="py-3.5 pe-4 text-start">
                          <div className="font-bold text-[#14213D] dark:text-[#F1F5F9]">
                            {drvIdentity?.fullNameAr ?? aff.driverName}
                          </div>
                          {drvIdentity?.phone && (
                            <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                              <span dir="ltr" className="inline-block tabular-nums">
                                {drvIdentity.phone}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 pe-4 text-start">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${affBadge}`}
                          >
                            {formatProfileValue(aff.status, isAr)}
                          </span>
                        </td>
                        <td className="py-3.5 pe-4 text-start">
                          <div className="font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                            <span dir="ltr" className="inline-block tabular-nums">
                              {drv?.licenseNumber ?? '—'}
                            </span>
                          </div>
                          <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                            {drv
                              ? formatProfileValue(drv.licenseCategory, isAr)
                              : '—'}
                          </div>
                        </td>
                        <td className="py-3.5 pe-4 text-start">
                          <ExpiryDateCell
                            date={drv?.licenseExpiryDate}
                            isAr={isAr}
                          />
                        </td>
                        <td className="py-3.5 text-end">
                          <Link
                            to={`/drivers/${aff.driverId}`}
                            className="inline-block rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#818CF8] dark:hover:bg-[#334155]"
                          >
                            {t('profiles.partners.viewDriverProfileBtn')}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'DOCUMENTS' && (
          <section className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
            <h2 className="mb-4 text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
              {t('profiles.common.verifiedDocumentsTitle')}
            </h2>
            <ApprovedDocumentsGrid
              documents={allVerifiedDocs}
              approvedAt={partner.approvedAt}
              approvedByStaffCode={partner.approvedByStaffCode}
              isAr={isAr}
            />
          </section>
        )}
      </div>
    );
  }

  // Directory List View (/partners)
  const activePartners = accessToken
    ? (mappedServerPage?.partners ?? [])
    : partners;
  const activeCompanies = accessToken
    ? (mappedServerPage?.companies ?? [])
    : companies;
  const activeIdentities = accessToken
    ? (mappedServerPage?.identities ?? [])
    : identities;

  const enriched = activePartners.map((p) => {
    const company = activeCompanies.find((c) => c.id === p.companyId);
    const repIdentity = company
      ? activeIdentities.find((i) => i.id === company.personalIdentityId)
      : undefined;
    const health =
      p.expiryStatus ??
      worstExpiryHealth([
        company?.crExpiryDate,
        p.transportLicenseExpiryDate,
        repIdentity?.idExpiryDate,
      ]);
    const drvCount = affiliations.filter((a) => a.partnerId === p.id).length;

    return {
      partner: p,
      company,
      repIdentity,
      health,
      drvCount,
    };
  });

  const filtered = accessToken
    ? enriched
    : enriched.filter((row) => {
        if (expiryFilter !== 'ALL' && row.health !== expiryFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
          (row.company?.enterpriseName ?? '').toLowerCase().includes(q) ||
          row.partner.companyCode.toLowerCase().includes(q) ||
          (row.company?.commercialRegistrationNumber ?? '')
            .toLowerCase()
            .includes(q) ||
          row.partner.transportLicenseNumber.toLowerCase().includes(q)
        );
      });

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      <header>
        <h1 className="text-[22px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
          {t('profiles.partners.title')}
        </h1>
        <p className="mt-0.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
          {t('profiles.partners.subtitle')}
        </p>
      </header>

      <ExpiryRadarBar
        itemsHealth={enriched.map((e) => e.health)}
        summaryCounts={accessToken ? summary?.expiryCounts.partners : null}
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
            placeholder={t('profiles.partners.searchPlaceholder')}
            className="w-full rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] py-2 pe-3 ps-9 text-[13px] text-[#14213D] outline-none focus:border-[#0054A6] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder-[#64748B] dark:focus:border-[#818CF8]"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse text-start text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B] dark:border-[#334155] dark:text-[#94A3B8]">
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.partners.colPartner')}
                </th>
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.fields.companyCode')}
                </th>
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.fields.crNumber')}
                </th>
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.partners.colFleetSize')}
                </th>
                <th className="py-3 pe-4 text-start font-bold">
                  {t('profiles.fields.transportLicenseExpiry')}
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
                  key={row.partner.id}
                  onClick={() => navigate(`/partners/${row.partner.id}`)}
                  className="cursor-pointer transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#334155]/40"
                >
                  <td className="py-3.5 pe-4 text-start">
                    <div className="font-bold text-[#14213D] dark:text-[#F1F5F9]">
                      {row.company?.enterpriseName ?? row.partner.id}
                    </div>
                    {(row.repIdentity?.fullNameAr || row.repIdentity?.phone) && (
                      <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                        {row.repIdentity?.fullNameAr ?? ''}
                        {row.repIdentity?.fullNameAr && row.repIdentity?.phone
                          ? ' • '
                          : ''}
                        {row.repIdentity?.phone && (
                          <span dir="ltr" className="inline-block tabular-nums">
                            {row.repIdentity.phone}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 pe-4 text-start font-bold text-[#4338CA] dark:text-[#818CF8]">
                    <span
                      dir="ltr"
                      className="inline-block whitespace-nowrap tabular-nums"
                    >
                      {row.partner.companyCode}
                    </span>
                  </td>
                  <td className="py-3.5 pe-4 text-start">
                    <div className="font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                      <span dir="ltr" className="inline-block tabular-nums">
                        {row.company?.commercialRegistrationNumber ?? '—'}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                      <span
                        dir="ltr"
                        className="inline-block whitespace-nowrap tabular-nums"
                      >
                        {`TL: ${row.partner.transportLicenseNumber}`}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 pe-4 text-start text-[12.5px] font-semibold text-[#14213D] tabular-nums dark:text-[#F1F5F9]">
                    <div>
                      {t('profiles.partners.driversCount', {
                        count: row.drvCount,
                      })}
                    </div>
                  </td>
                  <td className="py-3.5 pe-4 text-start">
                    <ExpiryDateCell
                      date={row.partner.nextDocumentExpiry ?? row.partner.transportLicenseExpiryDate}
                      isAr={isAr}
                    />
                  </td>
                  <td className="py-3.5 pe-4 text-start">
                    <OperationalStatusBadge
                      status={row.partner.operationalStatus}
                      isAr={isAr}
                    />
                  </td>
                  <td className="py-3.5 text-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/partners/${row.partner.id}`);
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
                    colSpan={7}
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
