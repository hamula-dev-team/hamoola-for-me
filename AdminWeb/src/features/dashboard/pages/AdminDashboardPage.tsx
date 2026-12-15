import {
  Building2,
  ClipboardCheck,
  FileSearch,
  KeyRound,
  ShieldAlert,
  Truck,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';

export function AdminDashboardPage() {
  const { t, i18n } = useTranslation('admin');
  const {
    currentStaff,
    departments,
    staffList,
    requests,
    entities,
    affiliations,
    auditLogs,
    hasPermission,
  } = useAdminStore();

  const isAr = !i18n.language.startsWith('en');
  const currentDept = departments.find(
    (d) => d.code === currentStaff.departmentCode,
  );

  const pendingRequests = requests.filter((r) => r.status === 'SUBMITTED');
  const activeEntities = entities.filter((e) => e.operationalStatus === 'ACTIVE');
  const suspendedEntities = entities.filter(
    (e) => e.operationalStatus !== 'ACTIVE',
  );
  const activeStaff = staffList.filter((s) => s.employmentStatus === 'ACTIVE');
  const activeAffiliations = affiliations.filter((a) => a.status === 'ACTIVE');

  const statCards = [
    hasPermission('verification.requests.view') && {
      key: 'pending',
      label: t('dashboard.stats.pendingRequests'),
      value: pendingRequests.length,
      to: '/verification-queue',
      badgeBg: 'bg-[#FEF3C7] text-[#D97706]',
      icon: <ClipboardCheck className="h-5 w-5 text-[#D97706]" />,
    },
    (hasPermission('verification.entities.status_manage') ||
      hasPermission('verification.requests.view')) && {
      key: 'activeEntities',
      label: t('dashboard.stats.activeEntities'),
      value: activeEntities.length,
      to: hasPermission('verification.entities.status_manage')
        ? '/partners'
        : '/verification-queue',
      badgeBg: 'bg-[#DCFCE7] text-[#16A34A]',
      icon: <ShieldAlert className="h-5 w-5 text-[#16A34A]" />,
    },
    hasPermission('verification.entities.status_manage') && {
      key: 'suspendedEntities',
      label: t('dashboard.stats.suspendedEntities'),
      value: suspendedEntities.length,
      to: '/vehicles',
      badgeBg: 'bg-[#FEE2E2] text-[#DC2626]',
      icon: <ShieldAlert className="h-5 w-5 text-[#DC2626]" />,
    },
    hasPermission('fleet.affiliations.view') && {
      key: 'affiliations',
      label: t('dashboard.stats.activeAffiliations'),
      value: activeAffiliations.length,
      to: '/fleet',
      badgeBg: 'bg-[#EEF2FF] text-[#4338CA]',
      icon: <Truck className="h-5 w-5 text-[#4338CA]" />,
    },
    hasPermission('administration.staff.view') && {
      key: 'staff',
      label: t('dashboard.stats.activeStaff'),
      value: activeStaff.length,
      to: '/staff',
      badgeBg: 'bg-[#EEF2FF] text-[#4338CA]',
      icon: <Users className="h-5 w-5 text-[#4338CA]" />,
    },
    hasPermission('administration.audit_logs.view') && {
      key: 'audit',
      label: t('dashboard.stats.auditCount'),
      value: auditLogs.length,
      to: '/audit-logs',
      badgeBg: 'bg-[#F1F5F9] text-[#0F172A]',
      icon: <FileSearch className="h-5 w-5 text-[#0F172A]" />,
    },
  ].filter(Boolean) as Array<{
    key: string;
    label: string;
    value: number;
    to: string;
    badgeBg: string;
    icon: ReactNode;
  }>;

  const quickActions = [
    hasPermission('verification.requests.view') && {
      to: '/verification-queue',
      title: t('nav.verificationQueue'),
      icon: <ClipboardCheck className="h-5 w-5 text-[#4338CA]" />,
    },
    hasPermission('verification.entities.status_manage') && {
      to: '/entities',
      title: t('nav.entities'),
      icon: <ShieldAlert className="h-5 w-5 text-[#4338CA]" />,
    },
    (hasPermission('fleet.affiliations.view') ||
      hasPermission('fleet.assignments.view') ||
      hasPermission('fleet.compatibilities.manage')) && {
      to: '/fleet',
      title: t('nav.fleet'),
      icon: <Truck className="h-5 w-5 text-[#4338CA]" />,
    },
    hasPermission('administration.staff.view') && {
      to: '/staff',
      title: t('nav.staff'),
      icon: <Users className="h-5 w-5 text-[#4338CA]" />,
    },
    hasPermission('administration.roles.manage') && {
      to: '/roles',
      title: t('nav.roles'),
      icon: <KeyRound className="h-5 w-5 text-[#4338CA]" />,
    },
    hasPermission('administration.audit_logs.view') && {
      to: '/audit-logs',
      title: t('nav.auditLogs'),
      icon: <FileSearch className="h-5 w-5 text-[#4338CA]" />,
    },
  ].filter(Boolean) as Array<{
    to: string;
    title: string;
    icon: ReactNode;
  }>;

  return (
    <div className="space-y-6">
      {/* Page Hero */}
      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs sm:p-6">
        <h1 className="text-[22px] font-bold text-[#0F172A]">
          {t('dashboard.title')}
        </h1>
        <p className="mt-1 text-[14px] text-[#64748B]">
          {t('dashboard.subtitle', {
            name: isAr ? currentStaff.fullNameAr : currentStaff.fullNameEn,
            dept: isAr ? currentDept?.nameAr : currentDept?.nameEn,
          })}
        </p>

        {/* Quick Action Pills */}
        <div className="mt-4">
          <div className="mb-2 text-[12.5px] font-bold text-[#64748B]">
            {t('dashboard.quickActions')}
          </div>
          <div className="flex flex-wrap gap-2.5">
            {quickActions.map((act) => (
              <Link
                key={act.to}
                to={act.to}
                className="inline-flex items-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-[13px] font-bold text-[#0F172A] transition-colors hover:border-[#4338CA] hover:bg-[#EEF2FF] hover:text-[#4338CA]"
              >
                {act.icon}
                <span>{act.title}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Permission-Filtered KPI Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map((card) => (
          <Link
            key={card.key}
            to={card.to}
            className="flex items-center justify-between rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs transition-colors hover:border-[#4338CA]"
          >
            <div>
              <div className="text-[13px] font-semibold text-[#64748B]">
                {card.label}
              </div>
              <div className="mt-1.5 text-[28px] font-bold leading-none text-[#0F172A]">
                {card.value}
              </div>
            </div>
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-[12px] ${card.badgeBg}`}
            >
              {card.icon}
            </div>
          </Link>
        ))}
      </section>

      {/* The 6 Approved Departments Section (Shown clearly for Executive / all staff overview) */}
      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
          <div>
            <h2 className="text-[17px] font-bold text-[#0F172A]">
              {t('dashboard.departmentsTitle')}
            </h2>
            <p className="text-[13px] text-[#64748B]">
              {t('dashboard.departmentsSubtitle')}
            </p>
          </div>
          {hasPermission('administration.staff.view') && (
            <Link
              to="/staff"
              className="rounded-[10px] bg-[#4338CA] px-3.5 py-2 text-[12.5px] font-bold text-[#FFFFFF] hover:opacity-95"
            >
              {t('nav.staff')}
            </Link>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {departments.map((dept) => {
            const count = staffList.filter(
              (s) =>
                s.departmentCode === dept.code && s.employmentStatus === 'ACTIVE',
            ).length;
            const isOwnDept = dept.code === currentStaff.departmentCode;
            return (
              <div
                key={dept.code}
                className={[
                  'rounded-[14px] border p-4',
                  isOwnDept
                    ? 'border-[#4338CA] bg-[#EEF2FF]/40'
                    : 'border-[#E2E8F0] bg-[#F8FAFC]',
                ].join(' ')}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[#4338CA]" />
                    <span className="text-[14.5px] font-bold text-[#0F172A]">
                      {isAr ? dept.nameAr : dept.nameEn}
                    </span>
                  </div>
                  <span className="rounded-full bg-[#FFFFFF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4338CA] border border-[#E2E8F0]">
                    {t('dashboard.staffInDept', { count })}
                  </span>
                </div>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[#64748B]">
                  {isAr ? dept.descriptionAr : dept.descriptionEn}
                </p>
                <div className="mt-2 font-mono text-[11.5px] font-semibold text-[#64748B]">
                  {dept.code}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Audit Events (if permitted) */}
      {hasPermission('administration.audit_logs.view') && (
        <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs sm:p-6">
          <h2 className="mb-3 text-[16px] font-bold text-[#0F172A]">
            {t('dashboard.recentAuditTitle')}
          </h2>
          <div className="space-y-2">
            {auditLogs.slice(0, 4).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[13px]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#EEF2FF] px-2 py-0.5 font-mono text-[11.5px] font-bold text-[#4338CA]">
                    {log.actionCode}
                  </span>
                  <span className="font-semibold text-[#0F172A]">
                    {log.actorNameAr} ({log.actorEmployeeCode})
                  </span>
                  {log.reason && (
                    <span className="text-[#64748B]">— {log.reason}</span>
                  )}
                </div>
                <span dir="ltr" className="font-mono text-[12px] text-[#64748B]">
                  {log.createdAt}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
