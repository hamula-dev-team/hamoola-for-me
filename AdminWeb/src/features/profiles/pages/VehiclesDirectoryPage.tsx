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
  getExpiryMeta,
} from '../domain/complianceExpiry.ts';

type OwnerKindFilter = 'ALL' | 'PARTNER' | 'DRIVER_INDEPENDENT';
type VehicleDetailTab = 'SPECS' | 'ASSIGNMENTS' | 'DOCUMENTS';

export function VehiclesDirectoryPage() {
  const { t, i18n } = useTranslation('admin');
  const { vehicleId } = useParams<{ vehicleId?: string }>();
  const navigate = useNavigate();
  const {
    vehicles,
    partners,
    companies,
    drivers,
    identities,
    assignments,
    compatibilities,
  } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  const [ownerFilter, setOwnerFilter] = useState<OwnerKindFilter>('ALL');
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<VehicleDetailTab>('SPECS');

  const resolveOwner = (
    ownerKind: 'PARTNER' | 'DRIVER_INDEPENDENT',
    ownerId: string,
  ): { name: string; subLabel: string; link: string } => {
    if (ownerKind === 'PARTNER') {
      const prt = partners.find((p) => p.id === ownerId);
      const cmp = prt ? companies.find((c) => c.id === prt.companyId) : undefined;
      return {
        name: cmp?.enterpriseName ?? ownerId,
        subLabel: prt?.companyCode ?? '',
        link: `/partners/${ownerId}`,
      };
    }
    const drv = drivers.find((d) => d.id === ownerId);
    const idn = drv ? identities.find((i) => i.id === drv.identityId) : undefined;
    return {
      name: idn?.fullNameAr ?? ownerId,
      subLabel: formatProfileValue('INDEPENDENT', isAr),
      link: `/drivers/${ownerId}`,
    };
  };

  if (vehicleId) {
    const vehicle = vehicles.find((v) => v.id === vehicleId);

    if (!vehicle) {
      return (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center"
        >
          <p className="text-[14px] font-bold text-[#64748B]">
            {t('profiles.common.notFound')}
          </p>
          <Link
            to="/vehicles"
            className="mt-4 inline-block rounded-[10px] bg-[#4338CA] px-4 py-2 text-[13px] font-bold text-[#FFFFFF]"
          >
            {t('profiles.vehicles.backToList')}
          </Link>
        </div>
      );
    }

    const owner = resolveOwner(vehicle.ownerKind, vehicle.ownerId);
    const vehAssignments = assignments.filter((a) => a.vehicleId === vehicle.id);
    const activeAssignment = vehAssignments.find((a) => a.status === 'ACTIVE');
    const compatibleLicenses = compatibilities.filter(
      (c) => c.transportUnitType === vehicle.transportUnitType && c.isActive,
    );

    const detailTabs: Array<[VehicleDetailTab, string]> = [
      ['SPECS', t('profiles.vehicles.tabs.specsAndCustody')],
      [
        'ASSIGNMENTS',
        `${t('profiles.vehicles.tabs.assignmentHistory')} (${vehAssignments.length})`,
      ],
      ['DOCUMENTS', t('profiles.vehicles.tabs.documents')],
    ];

    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4">
        <OpenUpdateRequestBanner userId={vehicle.ownerUserId} isAr={isAr} />

        <ProfileHeaderShell
          kind="VEHICLE"
          profileId={vehicle.id}
          backTo="/vehicles"
          backLabel={t('profiles.vehicles.backToList')}
          title={vehicle.plateNumber}
          subtitle={`${formatProfileValue(vehicle.transportUnitType, isAr)} • ${formatProfileValue(vehicle.bodyType, isAr)} • ${vehicle.maxLoadTons} T`}
          roleBadge={
            vehicle.ownerKind === 'PARTNER'
              ? t('profiles.vehicles.partnerFleetBadge')
              : t('profiles.vehicles.independentOwnerBadge')
          }
          operationalStatus={vehicle.operationalStatus}
          statusReason={vehicle.statusReason}
          approvedAt={vehicle.approvedAt}
          approvedByStaffCode={vehicle.approvedByStaffCode}
        />

        {/* Owner & Active Driver Custody Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#EEF2FF] text-[#4338CA]">
                {vehicle.ownerKind === 'PARTNER' ? (
                  <Building2 className="h-5 w-5" />
                ) : (
                  <User className="h-5 w-5" />
                )}
              </span>
              <div>
                <div className="text-[11.5px] font-semibold text-[#64748B]">
                  {t('profiles.vehicles.ownerCardTitle')}
                </div>
                <div className="text-[14px] font-bold text-[#0F172A]">
                  {owner.name}
                </div>
                <div className="text-[12px] text-[#64748B]">{owner.subLabel}</div>
              </div>
            </div>
            <Link
              to={owner.link}
              className="inline-flex items-center gap-1 rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF]"
            >
              <span>{t('profiles.vehicles.openOwnerBtn')}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#DCFCE7] text-[#15803D]">
                <Truck className="h-5 w-5" />
              </span>
              <div>
                <div className="text-[11.5px] font-semibold text-[#64748B]">
                  {t('profiles.vehicles.activeCustodyTitle')}
                </div>
                {activeAssignment ? (
                  <>
                    <div className="text-[14px] font-bold text-[#0F172A]">
                      {activeAssignment.driverName}
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      {formatAssignmentType(activeAssignment.assignmentType, isAr)}{' '}
                      •{' '}
                      <span dir="ltr" className="tabular-nums">
                        {activeAssignment.assignedAt}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="text-[13px] font-bold text-[#64748B]">
                    {t('profiles.vehicles.unassigned')}
                  </div>
                )}
              </div>
            </div>
            {activeAssignment && (
              <Link
                to={`/drivers/${activeAssignment.driverId}`}
                className="inline-flex items-center gap-1 rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF]"
              >
                <span>{t('profiles.partners.viewDriverProfileBtn')}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>

        {/* Tabs */}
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

        {activeTab === 'SPECS' && (
          <div className="space-y-4">
            <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
              <div className="mb-4 flex items-center gap-2 border-b border-[#F1F5F9] pb-3">
                <Truck className="h-4.5 w-4.5 text-[#4338CA]" />
                <h2 className="text-[15px] font-bold text-[#0F172A]">
                  {t('profiles.vehicles.specsCardTitle')}
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <InfoField
                  label={t('profiles.vehicles.colPlate')}
                  value={vehicle.plateNumber}
                  ltr
                />
                <InfoField
                  label={t('profiles.fields.transportUnitType')}
                  value={formatProfileValue(vehicle.transportUnitType, isAr)}
                />
                <InfoField
                  label={t('profiles.fields.bodyType')}
                  value={formatProfileValue(vehicle.bodyType, isAr)}
                />
                <InfoField
                  label={t('profiles.fields.maxLoadTons')}
                  value={`${vehicle.maxLoadTons} T`}
                  ltr
                />
                <InfoField
                  label={t('profiles.fields.registrationExpiry')}
                  value={
                    <ExpiryDateCell
                      date={vehicle.registrationExpiryDate}
                      isAr={isAr}
                    />
                  }
                />
                <InfoField
                  label={t('profiles.fields.sourceRequestId')}
                  value={vehicle.sourceRequestId}
                  ltr
                />
              </div>
            </section>

            <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-[#4338CA]" />
                <h2 className="text-[15px] font-bold text-[#0F172A]">
                  {t('profiles.vehicles.compatibleLicensesTitle')}
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {compatibleLicenses.map((comp) => (
                  <span
                    key={`${comp.licenseCategory}-${comp.transportUnitType}`}
                    className="rounded-full border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-1 text-[12px] font-bold text-[#4338CA]"
                  >
                    {formatProfileValue(comp.licenseCategory, isAr)}
                  </span>
                ))}
                {compatibleLicenses.length === 0 && (
                  <span className="text-[13px] text-[#94A3B8]">
                    {t('profiles.common.none')}
                  </span>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'ASSIGNMENTS' && (
          <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <h2 className="mb-3 text-[15px] font-bold text-[#0F172A]">
              {t('profiles.vehicles.tabs.assignmentHistory')}
            </h2>
            <div className="space-y-2">
              {vehAssignments.map((asg) => (
                <div
                  key={asg.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#F1F5F9] bg-[#F8FAFC] p-3"
                >
                  <div>
                    <Link
                      to={`/drivers/${asg.driverId}`}
                      className="text-[13.5px] font-bold text-[#4338CA] hover:underline"
                    >
                      {asg.driverName}
                    </Link>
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
              {vehAssignments.length === 0 && (
                <p className="text-[13px] text-[#94A3B8]">
                  {t('profiles.vehicles.unassigned')}
                </p>
              )}
            </div>
          </section>
        )}

        {activeTab === 'DOCUMENTS' && (
          <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <h2 className="mb-4 text-[15px] font-bold text-[#0F172A]">
              {t('profiles.common.verifiedDocumentsTitle')}
            </h2>
            <ApprovedDocumentsGrid
              documents={vehicle.documents}
              approvedAt={vehicle.approvedAt}
              approvedByStaffCode={vehicle.approvedByStaffCode}
              isAr={isAr}
            />
          </section>
        )}
      </div>
    );
  }

  // Directory List View (/vehicles)
  const enriched = vehicles
    .map((v) => {
      const owner = resolveOwner(v.ownerKind, v.ownerId);
      const activeAsg = assignments.find(
        (a) => a.vehicleId === v.id && a.status === 'ACTIVE',
      );
      const { health } = getExpiryMeta(v.registrationExpiryDate, isAr);
      return {
        vehicle: v,
        owner,
        activeAsg,
        health,
      };
    })
    .filter((row) => ownerFilter === 'ALL' || row.vehicle.ownerKind === ownerFilter);

  const filtered = enriched.filter((row) => {
    if (expiryFilter !== 'ALL' && row.health !== expiryFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      row.vehicle.plateNumber.toLowerCase().includes(q) ||
      row.owner.name.toLowerCase().includes(q) ||
      (row.activeAsg?.driverName ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#0F172A]">
            {t('profiles.vehicles.title')}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#64748B]">
            {t('profiles.vehicles.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['ALL', t('queue.tabs.ALL')],
              ['PARTNER', t('profiles.vehicles.partnerFleetBadge')],
              ['DRIVER_INDEPENDENT', t('profiles.vehicles.independentOwnerBadge')],
            ] as Array<[OwnerKindFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setOwnerFilter(key)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors ${
                ownerFilter === key
                  ? 'bg-[#4338CA] text-[#FFFFFF]'
                  : 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              {label}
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
            placeholder={t('profiles.vehicles.searchPlaceholder')}
            className="w-full rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] py-2 pe-3 ps-9 text-[13px] text-[#0F172A] outline-none focus:border-[#4338CA]"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse text-start text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B]">
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.vehicles.colPlate')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.vehicles.colUnitBody')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.vehicles.ownerCardTitle')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.vehicles.colAssignedDriver')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.fields.registrationExpiry')}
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
                  key={row.vehicle.id}
                  onClick={() => navigate(`/vehicles/${row.vehicle.id}`)}
                  className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                >
                  <td
                    dir="ltr"
                    className={`py-3.5 pe-3 font-bold text-[#0F172A] tabular-nums ${
                      isAr ? 'text-right' : 'text-left'
                    }`}
                  >
                    {row.vehicle.plateNumber}
                  </td>
                  <td className="py-3.5 pe-3">
                    <div className="font-semibold text-[#0F172A]">
                      {formatProfileValue(row.vehicle.transportUnitType, isAr)}
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      {formatProfileValue(row.vehicle.bodyType, isAr)} •{' '}
                      <span dir="ltr" className="tabular-nums">
                        {row.vehicle.maxLoadTons} T
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 pe-3">
                    <Link
                      to={row.owner.link}
                      onClick={(e) => e.stopPropagation()}
                      className="font-bold text-[#4338CA] hover:underline"
                    >
                      {row.owner.name}
                    </Link>
                    <div className="text-[11.5px] text-[#64748B]">
                      {row.owner.subLabel}
                    </div>
                  </td>
                  <td className="py-3.5 pe-3">
                    {row.activeAsg ? (
                      <Link
                        to={`/drivers/${row.activeAsg.driverId}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-bold text-[#0F172A] hover:text-[#4338CA] hover:underline"
                      >
                        {row.activeAsg.driverName}
                      </Link>
                    ) : (
                      <span className="text-[12px] text-[#94A3B8]">
                        {t('profiles.vehicles.unassigned')}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 pe-3">
                    <ExpiryDateCell
                      date={row.vehicle.registrationExpiryDate}
                      isAr={isAr}
                    />
                  </td>
                  <td className="py-3.5 pe-3">
                    <OperationalStatusBadge
                      status={row.vehicle.operationalStatus}
                      isAr={isAr}
                    />
                  </td>
                  <td className="py-3.5 text-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/vehicles/${row.vehicle.id}`);
                      }}
                      className="cursor-pointer rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF]"
                    >
                      {t('profiles.common.openVehicleBtn')}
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
