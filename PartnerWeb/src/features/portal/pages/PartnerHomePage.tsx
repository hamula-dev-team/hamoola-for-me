import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

export function PartnerHomePage() {
  const { t } = useTranslation(['portal', 'common']);
  const { user } = usePartnerSession();
  const [copiedToast, setCopiedToast] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'IN_TRIP' | 'READY'>(
    'ALL',
  );

  const companyDisplayName =
    user?.company.enterpriseName ||
    t('screens.HomeScreen.defaultCompanyFallback');

  const companyCodeDisplay = user?.companyCode;

  const handleCopyCode = async () => {
    if (!companyCodeDisplay) return;
    try {
      await navigator.clipboard.writeText(companyCodeDisplay);
      setCopiedToast(true);
      window.setTimeout(() => setCopiedToast(false), 2600);
    } catch {
      // Ignore clipboard write errors.
    }
  };

  const vehicles = user?.vehicles ?? [];
  const drivers = user?.drivers ?? [];
  const assignments = user?.assignments ?? [];

  const filteredVehicles =
    statusFilter === 'ALL'
      ? vehicles
      : vehicles.filter((v) => v.operationalState === statusFilter);

  const cycleFilter = () => {
    setStatusFilter((prev) =>
      prev === 'ALL' ? 'IN_TRIP' : prev === 'IN_TRIP' ? 'READY' : 'ALL',
    );
  };

  const kpis = [
    {
      label: t('screens.HomeScreen.kpis.vehicles'),
      value: vehicles.length,
      sub: t('screens.HomeScreen.kpis.vehiclesSub'),
      icon: 'truck' as const,
    },
    {
      label: t('screens.HomeScreen.kpis.drivers'),
      value: drivers.length,
      sub: t('screens.HomeScreen.kpis.driversSub'),
      icon: 'users' as const,
    },
    {
      label: t('screens.HomeScreen.kpis.assignments'),
      value: assignments.length,
      sub: t('screens.HomeScreen.kpis.assignmentsSub'),
      icon: 'clipboardCheck' as const,
    },
    {
      label: t('screens.HomeScreen.kpis.shipments'),
      value: 0,
      sub: t('screens.HomeScreen.kpis.shipmentsSub'),
      icon: 'packageBox' as const,
    },
  ];

  return (
    <PartnerShellLayout>
      <div className="space-y-6 text-start">
        {/* Welcome Gradient Banner + Unique Company Code Pill */}
        <section className="relative flex flex-col items-start justify-between gap-4 overflow-hidden rounded-2xl bg-gradient-to-l from-[#0F766E] to-[#115E59] p-6 text-white shadow-md md:flex-row md:items-center lg:p-8">
          <svg
            aria-hidden="true"
            viewBox="0 0 320 180"
            fill="none"
            className="pointer-events-none absolute -bottom-4 end-2 h-44 w-72 opacity-[0.14]"
          >
            <g stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="5 5">
              <path d="M10 150 C90 95, 190 130, 300 45" />
              <circle cx="85" cy="115" r="5" />
              <circle cx="215" cy="95" r="5" />
            </g>
          </svg>

          <div className="relative z-10 space-y-1.5">
            <h1 className="text-[24px] font-bold leading-snug text-white sm:text-[28px]">
              {t('screens.HomeScreen.welcomeHeading', {
                name: companyDisplayName,
              })}
            </h1>
            <p className="text-[14px] text-[#E2E8F0]">
              {t('screens.HomeScreen.subtitle')}
            </p>
          </div>

          <div className="relative z-10 flex flex-col items-end gap-2">
            {companyCodeDisplay ? (
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl bg-[#EA580C] px-4 py-2.5 text-[13.5px] font-bold text-white shadow-md transition-colors hover:bg-[#D94E07]"
              >
                <span>{t('screens.HomeScreen.companyCodeLabel')}</span>
                <span dir="ltr" className="tracking-wider tabular-nums">
                  {companyCodeDisplay}
                </span>
                <AppIcon name="copy" size="sm" />
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-[13px] font-semibold text-white">
                <span>{t('screens.HomeScreen.companyCodeLabel')}</span>
                <span>{t('screens.HomeScreen.companyCodePending')}</span>
              </div>
            )}

            {copiedToast && (
              <span
                role="status"
                className="rounded-lg bg-[#0B1120]/80 px-3 py-1 text-[12px] font-semibold text-[#86EFAC]"
              >
                {t('screens.HomeScreen.copySuccessToast')}
              </span>
            )}
          </div>
        </section>

        {/* 4 KPI Stat Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((item) => (
            <div
              key={item.label}
              className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#293548] dark:bg-[#131C31]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                  {item.label}
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F766E]/10 text-[#0F766E] dark:bg-[#0F766E]/20 dark:text-[#2DD4BF]">
                  <AppIcon name={item.icon} size="sm" />
                </span>
              </div>
              <p className="mt-3 text-[28px] font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                {item.value}
              </p>
              <p className="mt-1 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                {item.sub}
              </p>
            </div>
          ))}
        </div>

        {/* Active Fleet Status Table */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('screens.HomeScreen.fleetTable.title')}
            </h2>
            <button
              type="button"
              onClick={cycleFilter}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-[12.5px] font-semibold text-[#0F172A] hover:border-[#0F766E] dark:border-[#293548] dark:text-[#CBD5E1]"
            >
              <AppIcon name="filter" size="xs" />
              <span>
                {statusFilter === 'ALL'
                  ? t('screens.HomeScreen.fleetTable.filterButton')
                  : t(`screens.HomeScreen.fleetTable.states.${statusFilter}`)}
              </span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-[13.5px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[12px] font-bold text-[#64748B] dark:border-[#293548] dark:text-[#94A3B8]">
                  <th className="py-3 pe-3">
                    {t('screens.HomeScreen.fleetTable.colVehiclePlate')}
                  </th>
                  <th className="px-3 py-3">
                    {t('screens.HomeScreen.fleetTable.colUnitBody')}
                  </th>
                  <th className="px-3 py-3">
                    {t('screens.HomeScreen.fleetTable.colAssignedDriver')}
                  </th>
                  <th className="py-3 ps-3 text-end">
                    {t('screens.HomeScreen.fleetTable.colStatus')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]/70 dark:divide-[#293548]">
                {filteredVehicles.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-8 text-center text-[13.5px] text-[#64748B] dark:text-[#94A3B8]"
                    >
                      {t('screens.HomeScreen.fleetTable.emptyRow')}
                    </td>
                  </tr>
                ) : (
                  filteredVehicles.map((v) => {
                    const assignment = assignments.find(
                      (a) => a.vehicleId === v.id,
                    );
                    const assignedDriver = assignment
                      ? drivers.find((d) => d.id === assignment.driverId)
                      : null;

                    return (
                      <tr key={v.id}>
                        <td className="py-3.5 pe-3 font-bold text-[#0F172A] tabular-nums dark:text-[#F1F5F9]">
                          {v.plateNumber}
                        </td>
                        <td className="px-3 py-3.5 text-[#475569] dark:text-[#CBD5E1]">
                          {t(`unitTypes.${v.unitType}`, { ns: 'common' })} •{' '}
                          {t(`bodyTypes.${v.bodyType}`, { ns: 'common' })}
                        </td>
                        <td className="px-3 py-3.5 text-[#0F172A] dark:text-[#F1F5F9]">
                          {assignedDriver?.fullName ??
                            t('screens.HomeScreen.fleetTable.unassigned')}
                        </td>
                        <td className="py-3.5 ps-3 text-end">
                          <span className="inline-block rounded-full bg-[#16A34A]/15 px-3 py-1 text-[12px] font-bold text-[#15803D] dark:text-[#4ADE80]">
                            {t(
                              `screens.HomeScreen.fleetTable.states.${v.operationalState}`,
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </PartnerShellLayout>
  );
}
