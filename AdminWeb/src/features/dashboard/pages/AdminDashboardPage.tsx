import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { formatShortPersonName } from '../../../shared/utils/personName.ts';

export function AdminDashboardPage() {
  const { t, i18n } = useTranslation('admin');
  const {
    currentStaff,
    staffList,
    requests,
    entities,
    auditLogs,
    hasPermission,
  } = useAdminStore();

  const isAr = !i18n.language.startsWith('en');
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const shortName = formatShortPersonName(
    isAr ? currentStaff.fullNameAr : currentStaff.fullNameEn,
  );

  const pendingRequests = requests.filter((r) => r.status === 'SUBMITTED');
  const activeEntities = entities.filter((e) => e.operationalStatus === 'ACTIVE');
  const suspendedEntities = entities.filter(
    (e) => e.operationalStatus !== 'ACTIVE',
  );
  const activeStaff = staffList.filter((s) => s.employmentStatus === 'ACTIVE');

  const statCards = [
    hasPermission('verification.view') && {
      key: 'pending',
      label: t('dashboard.stats.pendingRequests'),
      value: pendingRequests.length,
      to: '/verification-queue',
      badgeBg: 'bg-[#FEF3C7] text-[#D97706]',
      icon: <AppIcon name="clipboardCheck" size="md" />,
    },
    (hasPermission('profiles.manage') ||
      hasPermission('profiles.view')) && {
      key: 'activeEntities',
      label: t('dashboard.stats.activeEntities'),
      value: activeEntities.length,
      to: '/users',
      badgeBg: 'bg-[#DCFCE7] text-[#16A34A]',
      icon: <AppIcon name="shield" size="md" />,
    },
    hasPermission('profiles.manage') && {
      key: 'suspendedEntities',
      label: t('dashboard.stats.suspendedEntities'),
      value: suspendedEntities.length,
      to: '/users?status=SUSPENDED',
      badgeBg: 'bg-[#FEE2E2] text-[#DC2626]',
      icon: <AppIcon name="shieldWarning" size="md" />,
    },
    hasPermission('staff.view') && {
      key: 'staff',
      label: t('dashboard.stats.activeStaff'),
      value: activeStaff.length,
      to: '/staff',
      badgeBg: 'bg-[#EEF2FF] text-[#4338CA]',
      icon: <AppIcon name="users" size="md" />,
    },
    hasPermission('audit.view') && {
      key: 'audit',
      label: t('dashboard.stats.auditCount'),
      value: auditLogs.length,
      to: '/audit-logs',
      badgeBg: 'bg-[#F1F5F9] text-[#0F172A]',
      icon: <AppIcon name="fileSearch" size="md" />,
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
    hasPermission('verification.view') && {
      to: '/verification-queue',
      title: t('nav.verificationQueue'),
      icon: <AppIcon name="clipboardCheck" size="sm" className="text-[#4338CA]" />,
    },
    (hasPermission('profiles.manage') || hasPermission('profiles.view')) && {
      to: '/users',
      title: t('nav.usersDirectory'),
      icon: <AppIcon name="users" size="sm" className="text-[#4338CA]" />,
    },
    hasPermission('staff.view') && {
      to: '/staff',
      title: t('nav.staff'),
      icon: <AppIcon name="users" size="sm" className="text-[#4338CA]" />,
    },
    isSuperAdmin &&
    (hasPermission('rbac.view') || hasPermission('rbac.manage')) && {
      to: '/departments',
      title: t('nav.departments'),
      icon: <AppIcon name="building" size="sm" className="text-[#4338CA]" />,
    },
    hasPermission('audit.view') && {
      to: '/audit-logs',
      title: t('nav.auditLogs'),
      icon: <AppIcon name="fileSearch" size="sm" className="text-[#4338CA]" />,
    },
  ].filter(Boolean) as Array<{
    to: string;
    title: string;
    icon: ReactNode;
  }>;

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      {/* Clean Greeting & Direct Access Strip */}
      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6">
        <h1 className="text-[22px] font-bold text-[#0F172A]">
          {t('dashboard.welcomeTitle', { name: shortName })}
        </h1>

        {quickActions.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2.5">
            {quickActions.map((act) => (
              <Link
                key={act.to}
                to={act.to}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 text-[13px] font-bold text-[#0F172A] transition-colors hover:border-[#4338CA] hover:bg-[#EEF2FF] hover:text-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
              >
                {act.icon}
                <span>{act.title}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Permission-Filtered KPI Strip */}
      {statCards.length > 0 && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {statCards.map((card) => (
            <Link
              key={card.key}
              to={card.to}
              className="flex items-center justify-between rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 transition-colors hover:border-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]"
            >
              <div>
                <div className="text-[13px] font-semibold text-[#64748B]">
                  {card.label}
                </div>
                <div
                  dir="ltr"
                  className="mt-1.5 text-start text-[28px] font-bold leading-none tabular-nums text-[#0F172A]"
                >
                  {card.value}
                </div>
              </div>
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] ${card.badgeBg}`}
              >
                {card.icon}
              </div>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
