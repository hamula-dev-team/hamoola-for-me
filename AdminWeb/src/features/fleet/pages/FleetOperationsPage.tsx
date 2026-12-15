import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import {
  formatAssignmentType,
  formatProfileValue,
} from '../../profiles/domain/complianceExpiry.ts';

export function FleetOperationsPage() {
  const { t, i18n } = useTranslation('admin');
  const isAr = !i18n.language.startsWith('en');
  const {
    affiliations,
    assignments,
    compatibilities,
    hasPermission,
    toggleCompatibility,
  } = useAdminStore();

  const canViewAffiliations = hasPermission('fleet.affiliations.view');
  const canViewAssignments = hasPermission('fleet.assignments.view');
  const canManageCompat = hasPermission('fleet.compatibilities.manage');

  return (
    <div className="space-y-5">
      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <h1 className="text-[20px] font-bold text-[#0F172A]">
          {t('fleet.title')}
        </h1>
        <p className="mt-1 text-[13.5px] text-[#64748B]">
          {t('fleet.subtitle')}
        </p>
      </section>

      {canViewAffiliations && (
        <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
          <h2 className="mb-3 text-[16px] font-bold text-[#0F172A]">
            {t('fleet.affiliationsTitle')}
          </h2>
          <div className="space-y-2">
            {affiliations.map((aff) => (
              <div
                key={aff.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[13px]"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#0F172A]">
                    <Link
                      to={`/drivers/${aff.driverId}`}
                      className="text-[#4338CA] hover:underline"
                    >
                      {aff.driverName}
                    </Link>
                    <span className="text-[#64748B]">←</span>
                    <Link
                      to={`/partners/${aff.partnerId}`}
                      className="text-[#0F172A] hover:text-[#4338CA] hover:underline"
                    >
                      {aff.partnerName}
                    </Link>
                  </div>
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
          </div>
        </section>
      )}

      {canViewAssignments && (
        <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
          <h2 className="mb-3 text-[16px] font-bold text-[#0F172A]">
            {t('fleet.assignmentsTitle')}
          </h2>
          <div className="space-y-2">
            {assignments.map((asg) => (
              <div
                key={asg.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[13px]"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 font-bold text-[#0F172A]">
                    <Link
                      to={`/vehicles/${asg.vehicleId}`}
                      dir="ltr"
                      className="text-[#4338CA] hover:underline tabular-nums"
                    >
                      {asg.vehiclePlate}
                    </Link>
                    <span className="text-[#64748B]">
                      ({formatProfileValue(asg.unitType, isAr)}) —
                    </span>
                    <Link
                      to={`/drivers/${asg.driverId}`}
                      className="text-[#0F172A] hover:text-[#4338CA] hover:underline"
                    >
                      {asg.driverName}
                    </Link>
                  </div>
                  <div className="text-[12px] text-[#64748B]">
                    {formatAssignmentType(asg.assignmentType, isAr)} •{' '}
                    <span dir="ltr" className="tabular-nums">
                      {asg.assignedAt}
                    </span>
                  </div>
                </div>
                <span
                  className={[
                    'rounded-full px-2.5 py-0.5 text-[11.5px] font-bold',
                    asg.status === 'ACTIVE'
                      ? 'bg-[#DCFCE7] text-[#16A34A]'
                      : 'bg-[#F1F5F9] text-[#64748B]',
                  ].join(' ')}
                >
                  {formatProfileValue(asg.status, isAr)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {canManageCompat && (
        <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
          <h2 className="mb-3 text-[16px] font-bold text-[#0F172A]">
            {t('fleet.compatTitle')}
          </h2>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {compatibilities.map((c) => (
              <div
                key={`${c.licenseCategory}-${c.transportUnitType}`}
                className="flex items-center justify-between gap-3 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3"
              >
                <div>
                  <div className="text-[13px] font-bold text-[#0F172A]">
                    {formatProfileValue(c.licenseCategory, isAr)} ←{' '}
                    {formatProfileValue(c.transportUnitType, isAr)}
                  </div>
                  <div className="text-[12px] text-[#64748B]">{c.notesAr}</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    toggleCompatibility(c.licenseCategory, c.transportUnitType)
                  }
                  className={[
                    'cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-bold',
                    c.isActive
                      ? 'bg-[#DCFCE7] text-[#16A34A]'
                      : 'bg-[#FEE2E2] text-[#DC2626]',
                  ].join(' ')}
                >
                  {c.isActive
                    ? isAr
                      ? 'مفعّل'
                      : 'Active'
                    : isAr
                      ? 'معطّل'
                      : 'Inactive'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
