import { useTranslation } from 'react-i18next';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { CustodyAssignmentCard } from '../components/CustodyAssignmentCard.tsx';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

export function AssignmentsPage() {
  const { t } = useTranslation('portal');
  const { user } = usePartnerSession();

  const vehicles = user?.vehicles ?? [];
  const drivers = user?.drivers ?? [];

  return (
    <PartnerShellLayout>
      <div className="space-y-6 text-start">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <CustodyAssignmentCard />

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs dark:border-[#293548] dark:bg-[#131C31]">
            <h2 className="mb-4 text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('screens.VehiclesScreen.custodyCard.activeListTitle')}
            </h2>
            <div className="space-y-2.5">
              {(user?.assignments ?? []).length === 0 ? (
                <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('screens.VehiclesScreen.custodyCard.noVehiclesOption')}
                </p>
              ) : (
                (user?.assignments ?? []).map((a) => {
                  const veh = vehicles.find((v) => v.id === a.vehicleId);
                  const drv = drivers.find((d) => d.id === a.driverId);
                  return (
                    <div
                      key={a.id}
                      className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-[13.5px] dark:border-[#293548] dark:bg-[#1E293B]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                          {veh?.plateNumber ?? a.vehicleId} ←{' '}
                          {drv?.fullName ?? a.driverId}
                        </span>
                        <span className="text-[12px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                          {a.assignedAt}
                        </span>
                      </div>
                      {a.notes && (
                        <p className="mt-1 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                          {a.notes}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>
    </PartnerShellLayout>
  );
}
