import { Building2, Search, ShieldCheck, Truck, User, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import {
  ApprovedDocumentsGrid,
  ExpiryDateCell,
  ExpiryRadarBar,
  InfoField,
  OpenUpdateRequestBanner,
  OperationalStatusBadge,
  ProfileHeaderShell,
} from '../components/ProfileComplianceWidgets.tsx';
import {
  type ExpiryFilter,
  formatProfileValue,
  worstExpiryHealth,
} from '../domain/complianceExpiry.ts';

type PartnerDetailTab = 'COMPANY' | 'DRIVERS' | 'VEHICLES' | 'DOCUMENTS';

export function PartnersDirectoryPage() {
  const { t, i18n } = useTranslation('admin');
  const { partnerId } = useParams<{ partnerId?: string }>();
  const navigate = useNavigate();
  const {
    partners,
    companies,
    identities,
    drivers,
    vehicles,
    affiliations,
    assignments,
  } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<PartnerDetailTab>('COMPANY');

  if (partnerId) {
    const partner = partners.find((p) => p.id === partnerId);
    const company = partner
      ? companies.find((c) => c.id === partner.companyId)
      : undefined;
    const repIdentity = company
      ? identities.find((i) => i.id === company.personalIdentityId)
      : undefined;

    if (!partner || !company) {
      return (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center"
        >
          <p className="text-[14px] font-bold text-[#64748B]">
            {t('profiles.common.notFound')}
          </p>
          <Link
            to="/partners"
            className="mt-4 inline-block rounded-[10px] bg-[#4338CA] px-4 py-2 text-[13px] font-bold text-[#FFFFFF]"
          >
            {t('profiles.partners.backToList')}
          </Link>
        </div>
      );
    }

    const partnerAffiliations = affiliations.filter(
      (a) => a.partnerId === partner.id,
    );
    const partnerVehicles = vehicles.filter(
      (v) => v.ownerKind === 'PARTNER' && v.ownerId === partner.id,
    );

    const allVerifiedDocs = [
      ...company.documents,
      ...partner.transportDocuments,
      ...(repIdentity ? repIdentity.documents : []),
    ];

    const detailTabs: Array<[PartnerDetailTab, string]> = [
      ['COMPANY', t('profiles.partners.tabs.companyAndRep')],
      [
        'DRIVERS',
        `${t('profiles.partners.tabs.affiliatedDrivers')} (${partnerAffiliations.length})`,
      ],
      [
        'VEHICLES',
        `${t('profiles.partners.tabs.companyVehicles')} (${partnerVehicles.length})`,
      ],
      ['DOCUMENTS', t('profiles.partners.tabs.documents')],
    ];

    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4">
        <OpenUpdateRequestBanner userId={partner.userId} isAr={isAr} />

        <ProfileHeaderShell
          kind="PARTNER"
          profileId={partner.id}
          backTo="/partners"
          backLabel={t('profiles.partners.backToList')}
          title={company.enterpriseName}
          subtitle={`${repIdentity?.fullNameAr ?? ''} • ${repIdentity?.phone ?? ''}`}
          roleBadge={formatProfileValue('TRANSPORT_PARTNER', isAr)}
          operationalStatus={partner.operationalStatus}
          statusReason={partner.statusReason}
          approvedAt={partner.approvedAt}
          approvedByStaffCode={partner.approvedByStaffCode}
          extraBadges={
            <span
              dir="ltr"
              className="rounded-full bg-[#F1F5F9] px-3 py-0.5 text-[12px] font-bold text-[#0F172A] tabular-nums"
            >
              {partner.companyCode}
            </span>
          }
        />

        {/* Read-Only Governance Boundary Notice */}
        <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-[#E0E7FF] bg-[#EEF2FF]/60 px-4 py-2.5 text-[12.5px] font-semibold text-[#3730A3]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#4338CA]" />
          <span>{t('profiles.partners.readOnlyOversightHint')}</span>
        </div>

        {/* 4 Clean Tabs */}
        <div className="flex flex-wrap gap-2 rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-2 shadow-xs">
          {detailTabs.map(([tabKey, tabLabel]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`cursor-pointer rounded-[10px] px-4 py-2 text-[13px] font-bold transition-colors ${
                activeTab === tabKey
                  ? 'bg-[#4338CA] text-[#FFFFFF]'
                  : 'text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              {tabLabel}
            </button>
          ))}
        </div>

        {activeTab === 'COMPANY' && (
          <div className="space-y-4">
            <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
              <div className="mb-4 flex items-center gap-2 border-b border-[#F1F5F9] pb-3">
                <Building2 className="h-4.5 w-4.5 text-[#4338CA]" />
                <h2 className="text-[15px] font-bold text-[#0F172A]">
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
              <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
                <div className="mb-4 flex items-center gap-2 border-b border-[#F1F5F9] pb-3">
                  <User className="h-4.5 w-4.5 text-[#4338CA]" />
                  <h2 className="text-[15px] font-bold text-[#0F172A]">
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

        {activeTab === 'DRIVERS' && (
          <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4.5 w-4.5 text-[#4338CA]" />
                <h2 className="text-[15px] font-bold text-[#0F172A]">
                  {t('profiles.partners.tabs.affiliatedDrivers')}
                </h2>
              </div>
              <span className="text-[12px] font-medium text-[#64748B]">
                {t('profiles.partners.driversOversightNote')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-start text-[13px]">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B]">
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
                      {t('profiles.drivers.assignedVehicleLabel')}
                    </th>
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.common.expiryCol')}
                    </th>
                    <th className="py-3 text-end font-bold">
                      {t('queue.actionCol')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {partnerAffiliations.map((aff) => {
                    const drv = drivers.find((d) => d.id === aff.driverId);
                    const drvIdentity = drv
                      ? identities.find((i) => i.id === drv.identityId)
                      : undefined;
                    const activeAsg = assignments.find(
                      (asg) =>
                        asg.driverId === aff.driverId &&
                        asg.status === 'ACTIVE',
                    );
                    const affBadge =
                      aff.status === 'ACTIVE'
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : aff.status === 'PENDING'
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : 'bg-[#FEE2E2] text-[#B91C1C]';

                    return (
                      <tr key={aff.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3.5 pe-3">
                          <div className="font-bold text-[#0F172A]">
                            {drvIdentity?.fullNameAr ?? aff.driverName}
                          </div>
                          <div
                            dir="ltr"
                            className={`text-[12px] text-[#64748B] tabular-nums ${
                              isAr ? 'text-right' : 'text-left'
                            }`}
                          >
                            {drvIdentity?.phone ?? ''}
                          </div>
                        </td>
                        <td className="py-3.5 pe-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${affBadge}`}
                          >
                            {formatProfileValue(aff.status, isAr)}
                          </span>
                        </td>
                        <td className="py-3.5 pe-3">
                          <div
                            dir="ltr"
                            className="font-semibold text-[#0F172A] tabular-nums"
                          >
                            {drv?.licenseNumber ?? '—'}
                          </div>
                          <div className="text-[12px] text-[#64748B]">
                            {drv
                              ? formatProfileValue(drv.licenseCategory, isAr)
                              : '—'}
                          </div>
                        </td>
                        <td className="py-3.5 pe-3">
                          {activeAsg ? (
                            <Link
                              to={`/vehicles/${activeAsg.vehicleId}`}
                              dir="ltr"
                              className="font-bold text-[#4338CA] hover:underline tabular-nums"
                            >
                              {activeAsg.vehiclePlate}
                            </Link>
                          ) : (
                            <span className="text-[12px] text-[#94A3B8]">
                              {t('profiles.drivers.noVehicleAssigned')}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pe-3">
                          <ExpiryDateCell
                            date={drv?.licenseExpiryDate}
                            isAr={isAr}
                          />
                        </td>
                        <td className="py-3.5 text-end">
                          <Link
                            to={`/drivers/${aff.driverId}`}
                            className="inline-block rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF]"
                          >
                            {t('profiles.partners.viewDriverProfileBtn')}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                  {partnerAffiliations.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-6 text-center text-[13px] text-[#94A3B8]"
                      >
                        {t('profiles.partners.noAffiliatedDrivers')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'VEHICLES' && (
          <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Truck className="h-4.5 w-4.5 text-[#4338CA]" />
                <h2 className="text-[15px] font-bold text-[#0F172A]">
                  {t('profiles.partners.tabs.companyVehicles')}
                </h2>
              </div>
              <span className="text-[12px] font-medium text-[#64748B]">
                {t('profiles.partners.vehiclesOversightNote')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-start text-[13px]">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B]">
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.vehicles.colPlate')}
                    </th>
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.vehicles.colUnitBody')}
                    </th>
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.vehicles.colAssignedDriver')}
                    </th>
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.common.expiryCol')}
                    </th>
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('queue.statusCol')}
                    </th>
                    <th className="py-3 text-end font-bold">
                      {t('queue.actionCol')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {partnerVehicles.map((veh) => {
                    const activeAsg = assignments.find(
                      (a) => a.vehicleId === veh.id && a.status === 'ACTIVE',
                    );
                    return (
                      <tr key={veh.id} className="hover:bg-[#F8FAFC]">
                        <td
                          dir="ltr"
                          className="py-3.5 pe-3 font-bold text-[#0F172A] tabular-nums"
                        >
                          {veh.plateNumber}
                        </td>
                        <td className="py-3.5 pe-3 text-[#475569]">
                          {formatProfileValue(veh.transportUnitType, isAr)} •{' '}
                          {formatProfileValue(veh.bodyType, isAr)} (
                          {veh.maxLoadTons} T)
                        </td>
                        <td className="py-3.5 pe-3">
                          {activeAsg ? (
                            <Link
                              to={`/drivers/${activeAsg.driverId}`}
                              className="font-bold text-[#4338CA] hover:underline"
                            >
                              {activeAsg.driverName}
                            </Link>
                          ) : (
                            <span className="text-[12px] text-[#94A3B8]">
                              {t('profiles.vehicles.unassigned')}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pe-3">
                          <ExpiryDateCell
                            date={veh.registrationExpiryDate}
                            isAr={isAr}
                          />
                        </td>
                        <td className="py-3.5 pe-3">
                          <OperationalStatusBadge
                            status={veh.operationalStatus}
                            isAr={isAr}
                          />
                        </td>
                        <td className="py-3.5 text-end">
                          <Link
                            to={`/vehicles/${veh.id}`}
                            className="inline-block rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF]"
                          >
                            {t('profiles.common.openVehicleBtn')}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                  {partnerVehicles.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-6 text-center text-[13px] text-[#94A3B8]"
                      >
                        {t('profiles.partners.noVehicles')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'DOCUMENTS' && (
          <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <h2 className="mb-4 text-[15px] font-bold text-[#0F172A]">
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
  const enriched = partners.map((p) => {
    const company = companies.find((c) => c.id === p.companyId);
    const repIdentity = company
      ? identities.find((i) => i.id === company.personalIdentityId)
      : undefined;
    const health = worstExpiryHealth([
      company?.crExpiryDate,
      p.transportLicenseExpiryDate,
      repIdentity?.idExpiryDate,
    ]);
    const drvCount = affiliations.filter((a) => a.partnerId === p.id).length;
    const vehCount = vehicles.filter(
      (v) => v.ownerKind === 'PARTNER' && v.ownerId === p.id,
    ).length;

    return {
      partner: p,
      company,
      repIdentity,
      health,
      drvCount,
      vehCount,
    };
  });

  const filtered = enriched.filter((row) => {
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
        <h1 className="text-[22px] font-bold text-[#0F172A]">
          {t('profiles.partners.title')}
        </h1>
        <p className="mt-0.5 text-[13px] text-[#64748B]">
          {t('profiles.partners.subtitle')}
        </p>
      </header>

      <ExpiryRadarBar
        itemsHealth={enriched.map((e) => e.health)}
        activeFilter={expiryFilter}
        onChangeFilter={setExpiryFilter}
        isAr={isAr}
      />

      <section className="space-y-4 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <div className="relative max-w-[380px]">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('profiles.partners.searchPlaceholder')}
            className="w-full rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] py-2 pe-3 ps-9 text-[13px] text-[#0F172A] outline-none focus:border-[#4338CA]"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse text-start text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B]">
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.partners.colPartner')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.fields.companyCode')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.fields.crNumber')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.partners.colFleetSize')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.fields.transportLicenseExpiry')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('queue.statusCol')}
                </th>
                <th className="py-3 text-end font-bold">
                  {t('queue.actionCol')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.map((row) => (
                <tr
                  key={row.partner.id}
                  onClick={() => navigate(`/partners/${row.partner.id}`)}
                  className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                >
                  <td className="py-3.5 pe-3">
                    <div className="font-bold text-[#0F172A]">
                      {row.company?.enterpriseName ?? row.partner.id}
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      {row.repIdentity?.fullNameAr ?? ''} •{' '}
                      <span dir="ltr" className="tabular-nums">
                        {row.repIdentity?.phone ?? ''}
                      </span>
                    </div>
                  </td>
                  <td
                    dir="ltr"
                    className="py-3.5 pe-3 font-bold text-[#4338CA] tabular-nums"
                  >
                    {row.partner.companyCode}
                  </td>
                  <td className="py-3.5 pe-3">
                    <div
                      dir="ltr"
                      className="font-semibold text-[#0F172A] tabular-nums"
                    >
                      {row.company?.commercialRegistrationNumber ?? '—'}
                    </div>
                    <div className="text-[11.5px] text-[#64748B]">
                      TL:{' '}
                      <span dir="ltr" className="tabular-nums">
                        {row.partner.transportLicenseNumber}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 pe-3 text-[12.5px] font-semibold text-[#0F172A] tabular-nums">
                    <div>
                      {t('profiles.partners.driversCount', {
                        count: row.drvCount,
                      })}
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      {t('profiles.partners.vehiclesCount', {
                        count: row.vehCount,
                      })}
                    </div>
                  </td>
                  <td className="py-3.5 pe-3">
                    <ExpiryDateCell
                      date={row.partner.transportLicenseExpiryDate}
                      isAr={isAr}
                    />
                  </td>
                  <td className="py-3.5 pe-3">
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
                      className="cursor-pointer rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF]"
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
