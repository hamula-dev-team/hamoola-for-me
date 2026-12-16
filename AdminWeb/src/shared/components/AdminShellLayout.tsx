import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAdminStore } from '../admin/adminStore.ts';
import type { PermissionCode } from '../admin/types.ts';
import { AppIcon } from './icons/AppIcon.tsx';
import type { AppIconName } from './icons/iconNames.ts';
import { LanguageSwitcherPill } from './LanguageSwitcherPill.tsx';
import { ThemeToggleIconButton } from './ThemeToggleIconButton.tsx';

interface NavItemConfig {
  to: string;
  labelKey: string;
  icon: AppIconName;
  anyPermission?: PermissionCode[];
}

export function AdminShellLayout({ children }: { children: React.ReactNode }) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const navigate = useNavigate();
  const {
    currentStaff,
    departments,
    roles,
    effectivePermissions,
    hasPermission,
    signOut,
  } = useAdminStore();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const isAr = !i18n.language.startsWith('en');

  const currentDept = departments.find(
    (d) => d.code === currentStaff.departmentCode,
  );
  const roleLabels = currentStaff.roles.map((code) => {
    const matched = roles.find((r) => r.code === code);
    return matched ? (isAr ? matched.nameAr : matched.nameEn) : code;
  });

  const navItems: NavItemConfig[] = [
    {
      to: '/dashboard',
      labelKey: 'admin:nav.dashboard',
      icon: 'dashboard',
    },
    {
      to: '/verification-queue',
      labelKey: 'admin:nav.verificationQueue',
      icon: 'clipboardCheck',
      anyPermission: ['verification.requests.view'],
    },
    {
      to: '/shippers',
      labelKey: 'admin:nav.shippers',
      icon: 'package',
      anyPermission: [
        'verification.entities.status_manage',
        'verification.requests.view',
      ],
    },
    {
      to: '/drivers',
      labelKey: 'admin:nav.drivers',
      icon: 'userCheck',
      anyPermission: [
        'verification.entities.status_manage',
        'verification.requests.view',
        'fleet.affiliations.view',
        'fleet.assignments.view',
      ],
    },
    {
      to: '/partners',
      labelKey: 'admin:nav.partners',
      icon: 'building',
      anyPermission: [
        'verification.entities.status_manage',
        'verification.requests.view',
        'fleet.affiliations.view',
      ],
    },
    {
      to: '/vehicles',
      labelKey: 'admin:nav.vehicles',
      icon: 'car',
      anyPermission: [
        'verification.entities.status_manage',
        'verification.requests.view',
        'fleet.assignments.view',
      ],
    },
    {
      to: '/fleet',
      labelKey: 'admin:nav.fleet',
      icon: 'truck',
      anyPermission: [
        'fleet.affiliations.view',
        'fleet.assignments.view',
        'fleet.compatibilities.manage',
      ],
    },
    {
      to: '/staff',
      labelKey: 'admin:nav.staff',
      icon: 'users',
      anyPermission: ['administration.staff.view'],
    },
    {
      to: '/roles',
      labelKey: 'admin:nav.roles',
      icon: 'key',
      anyPermission: ['administration.roles.manage'],
    },
    {
      to: '/audit-logs',
      labelKey: 'admin:nav.auditLogs',
      icon: 'fileSearch',
      anyPermission: ['administration.audit_logs.view'],
    },
    {
      to: '/system-settings',
      labelKey: 'admin:nav.systemSettings',
      icon: 'settings',
      anyPermission: ['administration.settings.view'],
    },
  ];

  const visibleNavItems = navItems.filter(
    (item) =>
      !item.anyPermission || item.anyPermission.some((p) => hasPermission(p)),
  );

  const sidebarContent = (
    <div className="flex h-full flex-col p-4">
      <div className="shrink-0 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <AppIcon name="hamoulaLogo" size="lg" />
            <div className="min-w-0">
              <div className="truncate text-[16px] font-bold leading-tight text-[#0F172A]">
                {t('common:brand.name')}
              </div>
              <div className="truncate text-[12px] font-medium text-[#64748B]">
                {t('common:brand.subtitle')}
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label={t('admin:nav.closeMenu')}
            onClick={() => setMobileNavOpen(false)}
            className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] lg:hidden"
          >
            <AppIcon name="x" size="md" />
          </button>
        </div>

        {/* Active Staff Summary Card */}
        <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="truncate text-[13px] font-bold text-[#0F172A]">
            {isAr ? currentStaff.fullNameAr : currentStaff.fullNameEn}
          </div>
          <div className="mt-0.5 truncate text-[12px] font-medium text-[#64748B]">
            {isAr ? currentDept?.nameAr : currentDept?.nameEn}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4338CA]">
              {roleLabels.join(' · ')}
            </span>
            <span className="text-[11.5px] font-semibold text-[#64748B]">
              {t('admin:nav.effectivePermsCount', {
                count: effectivePermissions.length,
              })}
            </span>
          </div>
        </div>
      </div>

      <nav
        aria-label={t('common:brand.subtitle')}
        className="mt-4 min-h-0 flex-1 space-y-1 overflow-y-auto pe-1"
      >
        {visibleNavItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setMobileNavOpen(false)}
            className={({ isActive }) =>
              [
                'flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-[12px] px-3 py-2 text-[13.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]',
                isActive
                  ? 'bg-[#4338CA] text-[#FFFFFF]'
                  : 'text-[#0F172A] hover:bg-[#F1F5F9]',
              ].join(' ')
            }
          >
            <AppIcon name={item.icon} size="sm" />
            <span className="truncate">{t(item.labelKey)}</span>
          </NavLink>
        ))}
      </nav>

      <div className="mt-3 shrink-0 border-t border-[#E2E8F0] pt-3">
        <button
          type="button"
          onClick={() => {
            signOut();
            navigate('/login', { replace: true });
          }}
          className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[13.5px] font-bold text-[#DC2626] transition-colors hover:bg-[#FEE2E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626]"
        >
          <AppIcon name="logOut" size="sm" />
          <span>{t('admin:nav.signOut')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#0F172A]">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        {/* Desktop Sidebar (viewport-sticky so primary nav never scrolls away) */}
        <aside className="hidden w-72 shrink-0 border-e border-[#E2E8F0] bg-[#FFFFFF] lg:sticky lg:top-0 lg:block lg:h-screen">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-10 h-full w-72 bg-[#FFFFFF] shadow-xl">
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label={t('admin:nav.openMenu')}
                onClick={() => setMobileNavOpen(true)}
                className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] text-[#0F172A] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] lg:hidden"
              >
                <AppIcon name="menu" size="md" />
              </button>
              <span
                dir="ltr"
                className="font-mono text-[12.5px] font-bold tabular-nums text-[#64748B]"
              >
                {currentStaff.employeeCode}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="hidden rounded-full bg-[#EEF2FF] px-3 py-1 text-[12px] font-bold text-[#4338CA] sm:inline-block">
                {roleLabels.join(' · ')}
              </span>
              <ThemeToggleIconButton />
              <LanguageSwitcherPill />
            </div>
          </header>

          <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
