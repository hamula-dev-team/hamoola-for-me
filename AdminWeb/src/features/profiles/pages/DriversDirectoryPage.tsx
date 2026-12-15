import {
  Building2,
  ExternalLink,
  Search,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';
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
  formatAssignmentType,
  formatProfileValue,
  worstExpiryHealth,
} from '../domain/complianceExpiry.ts';

type DriverTypeFilter = 'ALL' | 'INDEPENDENT' | 'FLEET';
type DriverDetailTab = 'PROFILE' | 'VEHICLES' | 'DOCUMENTS' | 'HISTORY';

export function DriversDirectoryPage() {
  const { t, i18n } = useTranslation('admin');
  const { driverId } = useParams<{ driverId?: string }>();
  const navigate = useNavigate();
  const {
    drivers,
    identities,
    partners,
    companies,
    vehicles,
    affiliations,
    assignments,
  } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  const [typeFilter, setTypeFilter] = useState<DriverTypeFilter>('ALL');
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<DriverDetailTab>('PROFILE');

  if (driverId) {
    const driver = drivers.find((d) => d.id === driverId);
    const identity = driver
      ? identities.find((i) => i.id === driver.identityId)
      : undefined;

    if (!driver || !identity) {
      return (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center"
        >
          <p className="text-[14px] font-bold text-[#64748B]">
            {t('profiles.common.notFound')}
          </p>
          <Link
            to="/drivers"
            className="mt-4 inline-block rounded-[10px] bg-[#4338CA] px-4 py-2 text-[13px] font-bold text-[#FFFFFF]"
          >
            {t('profiles.drivers.backToList')}
          </Link>
        </div>
      );
    }

    const isIndependent = driver.driverType === 'INDEPENDENT';
    const ownedVehicles = isIndependent
      ? vehicles.filter(
          (v) => v.ownerKind === 'DRIVER_INDEPENDENT' && v.ownerId === driver.id,
        )
      : [];

    const driverAssignments = assignments.filter((a) => a.driverId === driver.id);
    const activeAssignment = driverAssignments.find((a) => a.status === 'ACTIVE');
    const activeVehicle = activeAssignment
      ? vehicles.find((v) => v.id === activeAssignment.vehicleId)
      : undefined;

    const driverAffiliations = !isIndependent
      ? affiliations.filter((a) => a.driverId === driver.id)
      : [];
    const currentAffiliation =
      driverAffiliations.find((a) => a.status === 'ACTIVE') ??
      driverAffiliations.find((a) => a.status === 'PENDING') ??
      driverAffiliations[0];
    const parentPartner = currentAffiliation
      ? partners.find((p) => p.id === currentAffiliation.partnerId)
      : undefined;
    const parentCompany = parentPartner
      ? companies.find((c) => c.id === parentPartner.companyId)
      : undefined;

    const allDocs = [...driver.licenseDocuments, ...identity.documents];

    const availableTabs: Array<[DriverDetailTab, string]> = isIndependent
      ? [
          ['PROFILE', t('profiles.drivers.tabs.independentProfile')],
          ['VEHICLES', t('profiles.drivers.tabs.ownedVehicles')],
          ['DOCUMENTS', t('profiles.drivers.tabs.documents')],
          ['HISTORY', t('profiles.drivers.tabs.assignmentsHistory')],
        ]
      : [
          ['PROFILE', t('profiles.drivers.tabs.fleetProfile')],
          ['DOCUMENTS', t('profiles.drivers.tabs.documents')],
          ['HISTORY', t('profiles.drivers.tabs.affiliationsAndAssignments')],
        ];

    const safeTab = availableTabs.some(([k]) => k === activeTab)
      ? activeTab
      : 'PROFILE';

    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4">
        <OpenUpdateRequestBanner userId={driver.userId} isAr={isAr} />

        <ProfileHeaderShell
          kind="DRIVER"
          profileId={driver.id}
          backTo="/drivers"
          backLabel={t('profiles.drivers.backToList')}
          title={identity.fullNameAr}
          subtitle={`${identity.phone} • ${driver.licenseNumber}`}
          roleBadge={formatProfileValue(driver.driverType, isAr)}
          operationalStatus={driver.operationalStatus}
          statusReason={driver.statusReason}
          approvedAt={driver.approvedAt}
          approvedByStaffCode={driver.approvedByStaffCode}
          extraBadges={
            activeVehicle ? (
              <Link
                to={`/vehicles/${activeVehicle.id}`}
                className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11.5px] font-bold text-[#15803D] hover:bg-[#BBF7D0]"
              >
                <Truck className="h-3.5 w-3.5" />
                <span>
                  {t('profiles.drivers.drivingNowBadge')}:{' '}
                  {activeVehicle.plateNumber}
                </span>
              </Link>
            ) : undefined
          }
        />

        {/* Fleet Driver Top Relationship Links (Parent Partner + Assigned Vehicle — Read-Only Oversight) */}
        {!isIndependent && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#EEF2FF] text-[#4338CA]">
                  <Building2 className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-[11.5px] font-semibold text-[#64748B]">
                    {t('profiles.drivers.affiliatedPartnerLabel')}
                  </div>
                  {parentPartner && parentCompany ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-bold text-[#0F172A]">
                        {parentCompany.enterpriseName}
                      </span>
                      <span
                        dir="ltr"
                        className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-bold text-[#475569] tabular-nums"
                      >
                        {parentPartner.companyCode}
                      </span>
                      {currentAffiliation && (
                        <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#B45309]">
                          {formatProfileValue(currentAffiliation.status, isAr)}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="text-[13px] font-bold text-[#64748B]">
                      {t('profiles.drivers.noPartnerAffiliated')}
                    </div>
                  )}
                </div>
              </div>
              {parentPartner && (
                <Link
                  to={`/partners/${parentPartner.id}`}
                  className="inline-flex items-center gap-1 rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF]"
                >
                  <span>{t('profiles.drivers.openPartnerBtn')}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#DCFCE7] text-[#15803D]">
                  <Truck className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-[11.5px] font-semibold text-[#64748B]">
                    {t('profiles.drivers.assignedVehicleLabel')}
                  </div>
                  {activeVehicle ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        dir="ltr"
                        className="text-[14px] font-bold text-[#0F172A] tabular-nums"
                      >
                        {activeVehicle.plateNumber}
                      </span>
                      <span className="text-[12px] font-semibold text-[#64748B]">
                        • {formatProfileValue(activeVehicle.transportUnitType, isAr)}
                      </span>
                    </div>
                  ) : (
                    <div className="text-[13px] font-bold text-[#64748B]">
                      {t('profiles.drivers.noVehicleAssigned')}
                    </div>
                  )}
                </div>
              </div>
              {activeVehicle && (
                <Link
                  to={`/vehicles/${activeVehicle.id}`}
                  className="inline-flex items-center gap-1 rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF]"
                >
                  <span>{t('profiles.common.openVehicleBtn')}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-2 shadow-xs">
          {availableTabs.map(([tabKey, tabLabel]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`cursor-pointer rounded-[10px] px-4 py-2 text-[13px] font-bold transition-colors ${
                safeTab === tabKey
                  ? 'bg-[#4338CA] text-[#FFFFFF]'
                  : 'text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              {tabLabel}
            </button>
          ))}
        </div>

        {safeTab === 'PROFILE' && (
          <div className="space-y-4">
            <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
              <div className="mb-4 flex items-center gap-2 border-b border-[#F1F5F9] pb-3">
                <User className="h-4.5 w-4.5 text-[#4338CA]" />
                <h2 className="text-[15px] font-bold text-[#0F172A]">
                  {t('profiles.shippers.personalIdentityTitle')}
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

            <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
              <div className="mb-4 flex items-center gap-2 border-b border-[#F1F5F9] pb-3">
                <ShieldCheck className="h-4.5 w-4.5 text-[#4338CA]" />
                <h2 className="text-[15px] font-bold text-[#0F172A]">
                  {t('profiles.drivers.licenseSectionTitle')}
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <InfoField
                  label={t('profiles.fields.licenseNumber')}
                  value={driver.licenseNumber}
                  ltr
                />
                <InfoField
                  label={t('profiles.fields.licenseCategory')}
                  value={formatProfileValue(driver.licenseCategory, isAr)}
                />
                <InfoField
                  label={t('profiles.fields.licenseExpiryDate')}
                  value={
                    <ExpiryDateCell
                      date={driver.licenseExpiryDate}
                      isAr={isAr}
                    />
                  }
                />
                {isIndependent && (
                  <InfoField
                    label={t('profiles.fields.commercialGuarantee')}
                    value={
                      driver.licenseDocuments.some(
                        (d) => d.documentType === 'COMMERCIAL_GUARANTEE',
                      )
                        ? t('profiles.drivers.guaranteeAttached')
                        : t('profiles.common.none')
                    }
                  />
                )}
              </div>
            </section>
          </div>
        )}

        {safeTab === 'VEHICLES' && isIndependent && (
          <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[15px] font-bold text-[#0F172A]">
                {t('profiles.drivers.tabs.ownedVehicles')} ({ownedVehicles.length})
              </h2>
              <span className="text-[12px] font-medium text-[#64748B]">
                {t('profiles.drivers.multiVehicleRuleNote')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-start text-[13px]">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B]">
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.vehicles.colPlate')}
                    </th>
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.vehicles.colUnitBody')}
                    </th>
                    <th className="py-3 pe-3 text-start font-bold">
                      {t('profiles.vehicles.colDrivingState')}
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
                  {ownedVehicles.map((veh) => {
                    const isDrivingNow = activeVehicle?.id === veh.id;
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
                          {isDrivingNow ? (
                            <span className="inline-block rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11.5px] font-bold text-[#15803D]">
                              {t('profiles.drivers.drivingNowBadge')}
                            </span>
                          ) : (
                            <span className="inline-block rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#475569]">
                              {t('profiles.drivers.standbyVehicleBadge')}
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
                  {ownedVehicles.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-6 text-center text-[13px] text-[#94A3B8]"
                      >
                        {t('profiles.drivers.noOwnedVehicles')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {safeTab === 'DOCUMENTS' && (
          <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <h2 className="mb-4 text-[15px] font-bold text-[#0F172A]">
              {t('profiles.common.verifiedDocumentsTitle')}
            </h2>
            <ApprovedDocumentsGrid
              documents={allDocs}
              approvedAt={driver.approvedAt}
              approvedByStaffCode={driver.approvedByStaffCode}
              isAr={isAr}
            />
          </section>
        )}

        {safeTab === 'HISTORY' && (
          <div className="space-y-4">
            {!isIndependent && (
              <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
                <h2 className="mb-3 text-[15px] font-bold text-[#0F172A]">
                  {t('fleet.affiliationsTitle')}
                </h2>
                <div className="space-y-2">
                  {driverAffiliations.map((aff) => (
                    <div
                      key={aff.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#F1F5F9] bg-[#F8FAFC] p-3"
                    >
                      <div>
                        <Link
                          to={`/partners/${aff.partnerId}`}
                          className="text-[13.5px] font-bold text-[#4338CA] hover:underline"
                        >
                          {aff.partnerName}
                        </Link>
                        <div className="text-[12px] text-[#64748B]">
                          {formatProfileValue(`${aff.initiatedBy}_INITIATED`, isAr)} •{' '}
                          <span dir="ltr" className="tabular-nums">
                            {aff.updatedAt}
                          </span>
                        </div>
                      </div>
                      <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4338CA]">
                        {formatProfileValue(aff.status, isAr)}
                      </span>
                    </div>
                  ))}
                  {driverAffiliations.length === 0 && (
                    <p className="text-[13px] text-[#94A3B8]">
                      {t('profiles.drivers.noPartnerAffiliated')}
                    </p>
                  )}
                </div>
              </section>
            )}

            <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
              <h2 className="mb-3 text-[15px] font-bold text-[#0F172A]">
                {t('fleet.assignmentsTitle')}
              </h2>
              <div className="space-y-2">
                {driverAssignments.map((asg) => (
                  <div
                    key={asg.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#F1F5F9] bg-[#F8FAFC] p-3"
                  >
                    <div>
                      <Link
                        to={`/vehicles/${asg.vehicleId}`}
                        dir="ltr"
                        className="text-[13.5px] font-bold text-[#4338CA] hover:underline tabular-nums"
                      >
                        {asg.vehiclePlate}
                      </Link>
                      <span className="mx-2 text-[12px] text-[#64748B]">
                        ({formatProfileValue(asg.unitType, isAr)})
                      </span>
                      <div className="text-[12px] text-[#64748B]">
                        {formatAssignmentType(asg.assignmentType, isAr)} •{' '}
                        <span dir="ltr" className="tabular-nums">
                          {asg.assignedAt}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                        asg.status === 'ACTIVE'
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#F1F5F9] text-[#475569]'
                      }`}
                    >
                      {formatProfileValue(asg.status, isAr)}
                    </span>
                  </div>
                ))}
                {driverAssignments.length === 0 && (
                  <p className="text-[13px] text-[#94A3B8]">
                    {t('profiles.drivers.noVehicleAssigned')}
                  </p>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    );
  }

  // Directory List View (/drivers)
  const enriched = drivers
    .map((d) => {
      const identity = identities.find((i) => i.id === d.identityId);
      const health = worstExpiryHealth([
        identity?.idExpiryDate,
        d.licenseExpiryDate,
      ]);
      const ownedCount =
        d.driverType === 'INDEPENDENT'
          ? vehicles.filter(
              (v) => v.ownerKind === 'DRIVER_INDEPENDENT' && v.ownerId === d.id,
            ).length
          : 0;
      const activeAff =
        d.driverType === 'FLEET'
          ? affiliations.find(
              (a) =>
                a.driverId === d.id &&
                (a.status === 'ACTIVE' || a.status === 'PENDING'),
            )
          : undefined;
      const activeAsg = assignments.find(
        (a) => a.driverId === d.id && a.status === 'ACTIVE',
      );
      return {
        driver: d,
        identity,
        health,
        ownedCount,
        activeAff,
        activeAsg,
      };
    })
    .filter((row) => typeFilter === 'ALL' || row.driver.driverType === typeFilter);

  const filtered = enriched.filter((row) => {
    if (expiryFilter !== 'ALL' && row.health !== expiryFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (row.identity?.fullNameAr ?? '').toLowerCase().includes(q) ||
      (row.identity?.phone ?? '').toLowerCase().includes(q) ||
      row.driver.licenseNumber.toLowerCase().includes(q)
    );
  });

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#0F172A]">
            {t('profiles.drivers.title')}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#64748B]">
            {t('profiles.drivers.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'INDEPENDENT', 'FLEET'] as DriverTypeFilter[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTypeFilter(key)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors ${
                typeFilter === key
                  ? 'bg-[#4338CA] text-[#FFFFFF]'
                  : 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              {key === 'ALL' ? t('queue.tabs.ALL') : formatProfileValue(key, isAr)}
            </button>
          ))}
        </div>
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
            placeholder={t('profiles.drivers.searchPlaceholder')}
            className="w-full rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] py-2 pe-3 ps-9 text-[13px] text-[#0F172A] outline-none focus:border-[#4338CA]"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-start text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B]">
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.drivers.colDriver')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.drivers.colCategory')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.drivers.colLicense')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.drivers.colFleetScope')}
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
              {filtered.map((row) => (
                <tr
                  key={row.driver.id}
                  onClick={() => navigate(`/drivers/${row.driver.id}`)}
                  className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                >
                  <td className="py-3.5 pe-3">
                    <div className="font-bold text-[#0F172A]">
                      {row.identity?.fullNameAr ?? row.driver.userId}
                    </div>
                    <div
                      dir="ltr"
                      className={`text-[12px] text-[#64748B] tabular-nums ${
                        isAr ? 'text-right' : 'text-left'
                      }`}
                    >
                      {row.identity?.phone ?? ''}
                    </div>
                  </td>
                  <td className="py-3.5 pe-3">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                        row.driver.driverType === 'INDEPENDENT'
                          ? 'bg-[#FFF7ED] text-[#C2410C]'
                          : 'bg-[#EEF2FF] text-[#4338CA]'
                      }`}
                    >
                      {formatProfileValue(row.driver.driverType, isAr)}
                    </span>
                  </td>
                  <td className="py-3.5 pe-3">
                    <div
                      dir="ltr"
                      className="font-semibold text-[#0F172A] tabular-nums"
                    >
                      {row.driver.licenseNumber}
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      {formatProfileValue(row.driver.licenseCategory, isAr)}
                    </div>
                  </td>
                  <td className="py-3.5 pe-3 text-[12.5px]">
                    {row.driver.driverType === 'INDEPENDENT' ? (
                      <div className="space-y-0.5">
                        <div className="font-semibold text-[#0F172A] tabular-nums">
                          {t('profiles.drivers.ownedVehiclesCount', {
                            count: row.ownedCount,
                          })}
                        </div>
                        {row.activeAsg && (
                          <div className="text-[11.5px] font-bold text-[#15803D]">
                            {t('profiles.drivers.drivingNowBadge')}:{' '}
                            <span dir="ltr">{row.activeAsg.vehiclePlate}</span>
                          </div>
                        )}
                      </div>
                    ) : row.activeAff ? (
                      <div className="space-y-0.5">
                        <Link
                          to={`/partners/${row.activeAff.partnerId}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-bold text-[#4338CA] hover:underline"
                        >
                          {row.activeAff.partnerName}
                        </Link>
                        {row.activeAsg && (
                          <div
                            dir="ltr"
                            className="text-[11.5px] font-semibold text-[#64748B] tabular-nums"
                          >
                            {row.activeAsg.vehiclePlate}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-[#94A3B8]">
                        {t('profiles.drivers.noPartnerAffiliated')}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 pe-3">
                    <ExpiryDateCell
                      date={row.driver.licenseExpiryDate}
                      isAr={isAr}
                    />
                  </td>
                  <td className="py-3.5 pe-3">
                    <OperationalStatusBadge
                      status={row.driver.operationalStatus}
                      isAr={isAr}
                    />
                  </td>
                  <td className="py-3.5 text-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/drivers/${row.driver.id}`);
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
