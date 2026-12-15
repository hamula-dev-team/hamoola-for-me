import {
  Building2,
  CarFront,
  ClipboardCheck,
  FileSearch,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Truck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAdminStore } from '../admin/adminStore.ts';
import type { PermissionCode } from '../admin/types.ts';
import { AppIcon } from './icons/AppIcon.tsx';
import { LanguageSwitcherPill } from './LanguageSwitcherPill.tsx';
import { ThemeToggleIconButton } from './ThemeToggleIconButton.tsx';

interface NavItemConfig {
  to: string;
  labelKey: string;
  icon: ReactNode;
  anyPermission?: PermissionCode[];
}

export function AdminShellLayout({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const navigate = useNavigate();
  const {
    currentStaff,
    departments,
    staffList,
    effectivePermissions,
    hasPermission,
    switchPreviewStaff,
  } = useAdminStore();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const isAr = !i18n.language.startsWith('en');

  const currentDept = departments.find(
    (d) => d.code === currentStaff.departmentCode,
  );

  const navItems: NavItemConfig[] = [
    {
      to: '/dashboard',
      labelKey: 'admin:nav.dashboard',
      icon: <LayoutDashboard className="h-[18px] w-[18px]" />,
    },
    {
      to: '/verification-queue',
      labelKey: 'admin:nav.verificationQueue',
      icon: <ClipboardCheck className="h-[18px] w-[18px]" />,
      anyPermission: ['verification.requests.view'],
    },
    {
      to: '/shippers',
      labelKey: 'admin:nav.shippers',
      icon: <Package className="h-[18px] w-[18px]" />,
      anyPermission: [
        'verification.entities.status_manage',
        'verification.requests.view',
      ],
    },
    {
      to: '/drivers',
      labelKey: 'admin:nav.drivers',
      icon: <UserCheck className="h-[18px] w-[18px]" />,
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
      icon: <Building2 className="h-[18px] w-[18px]" />,
      anyPermission: [
        'verification.entities.status_manage',
        'verification.requests.view',
        'fleet.affiliations.view',
      ],
    },
    {
      to: '/vehicles',
      labelKey: 'admin:nav.vehicles',
      icon: <CarFront className="h-[18px] w-[18px]" />,
      anyPermission: [
        'verification.entities.status_manage',
        'verification.requests.view',
        'fleet.assignments.view',
      ],
    },
    {
      to: '/fleet',
      labelKey: 'admin:nav.fleet',
      icon: <Truck className="h-[18px] w-[18px]" />,
      anyPermission: [
        'fleet.affiliations.view',
        'fleet.assignments.view',
        'fleet.compatibilities.manage',
      ],
    },
    {
      to: '/staff',
      labelKey: 'admin:nav.staff',
      icon: <Users className="h-[18px] w-[18px]" />,
      anyPermission: ['administration.staff.view'],
    },
    {
      to: '/roles',
      labelKey: 'admin:nav.roles',
      icon: <KeyRound className="h-[18px] w-[18px]" />,
      anyPermission: ['administration.roles.manage'],
    },
    {
      to: '/audit-logs',
      labelKey: 'admin:nav.auditLogs',
      icon: <FileSearch className="h-[18px] w-[18px]" />,
      anyPermission: ['administration.audit_logs.view'],
    },
  ];

  const visibleNavItems = navItems.filter(
    (item) =>
      !item.anyPermission || item.anyPermission.some((p) => hasPermission(p)),
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
          <div className="flex items-center gap-2.5">
            <AppIcon name="hamoulaLogo" size="lg" />
            <div>
              <div className="text-[16px] font-bold leading-tight text-[#0F172A]">
                {t('common:brand.name')}
              </div>
              <div className="text-[12px] font-medium text-[#64748B]">
                {t('common:brand.subtitle')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Active Staff Summary Card */}
        <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="text-[13px] font-bold text-[#0F172A]">
            {isAr ? currentStaff.fullNameAr : currentStaff.fullNameEn}
          </div>
          <div className="mt-0.5 text-[12px] font-medium text-[#64748B]">
            {isAr ? currentDept?.nameAr : currentDept?.nameEn}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4338CA]">
              {currentStaff.roles.join(', ')}
            </span>
            <span className="text-[11.5px] font-semibold text-[#64748B]">
              {t('admin:nav.effectivePermsCount', {
                count: effectivePermissions.length,
              })}
            </span>
          </div>
        </div>

        <nav className="space-y-1">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) =>
                [
                  'flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-[13.5px] font-semibold transition-colors',
                  isActive
                    ? 'bg-[#4338CA] text-[#FFFFFF] shadow-sm'
                    : 'text-[#0F172A] hover:bg-[#F1F5F9]',
                ].join(' ')
              }
            >
              {item.icon}
              <span>{t(item.labelKey)}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <button
        type="button"
        onClick={() => navigate('/login', { replace: true })}
        className="mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[13.5px] font-bold text-[#DC2626] transition-colors hover:bg-[#FEE2E2]"
      >
        <LogOut className="h-4 w-4" />
        <span>{t('admin:nav.signOut')}</span>
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#0F172A]">
      <div className="mx-auto flex min-h-screen max-w-[1440px]">
        {/* Desktop Sidebar */}
        <aside className="hidden w-72 shrink-0 border-e border-[#E2E8F0] bg-[#FFFFFF] lg:block">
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
          <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="rounded-lg border border-[#E2E8F0] p-2 text-[#0F172A] hover:bg-[#F1F5F9] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="font-mono text-[12.5px] font-bold text-[#64748B]">
                {currentStaff.employeeCode}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Role Preview Switcher so user can test RBAC views live */}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="preview-staff-select"
                  className="hidden text-[12px] font-semibold text-[#64748B] sm:inline"
                >
                  {t('admin:nav.previewRole')}:
                </label>
                <select
                  id="preview-staff-select"
                  value={currentStaff.id}
                  onChange={(e) => {
                    switchPreviewStaff(e.target.value);
                    navigate('/dashboard');
                  }}
                  className="rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-1.5 text-[12.5px] font-semibold text-[#0F172A] outline-none focus:border-[#4338CA]"
                >
                  {staffList
                    .filter((s) => s.employmentStatus === 'ACTIVE')
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.employeeCode} — {isAr ? s.fullNameAr : s.fullNameEn}{' '}
                        ({s.roles.join('+')})
                      </option>
                    ))}
                </select>
              </div>
              <ThemeToggleIconButton />
              <LanguageSwitcherPill />
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
