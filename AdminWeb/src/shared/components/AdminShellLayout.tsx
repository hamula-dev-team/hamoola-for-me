import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { formatShortPersonName } from '../utils/personName.ts';
import { useAdminStore } from '../admin/adminStore.ts';
import { resolveQueueVisualPolicy } from '../admin/queueVisualPolicy.ts';
import type { PermissionCode } from '../admin/types.ts';
import { filterNavGroupsForRole } from '../config/navigationMap.ts';
import { usePortalShortcuts } from '../keyboard/usePortalShortcuts.ts';
import { AppIcon } from './icons/AppIcon.tsx';
import type { AppIconName } from './icons/iconNames.ts';
import { LanguageSwitcherPill } from './LanguageSwitcherPill.tsx';
import { ThemeToggleIconButton } from './ThemeToggleIconButton.tsx';
import { KeyboardShortcutsModal } from './layout/KeyboardShortcutsModal.tsx';
import { QuickJumpModal } from './layout/QuickJumpModal.tsx';

interface NavItemConfig {
  to: string;
  labelKey: string;
  icon: AppIconName;
  anyPermission?: PermissionCode[];
  requireSuperAdmin?: boolean;
}

interface NavGroupConfig {
  id: string;
  titleKey?: string;
  items: NavItemConfig[];
}

export function AdminShellLayout({ children }: { children: React.ReactNode }) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const navigate = useNavigate();
  const location = useLocation();
  const {
    currentStaff,
    hasPermission,
    queueSummary,
    pendingNotices,
    acknowledgeQueueNotice,
    signOut,
  } = useAdminStore();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isAckingNotice, setIsAckingNotice] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const isAr = !i18n.language.startsWith('en');
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const isFinanceRole =
    isSuperAdmin ||
    currentStaff.roles.includes('FINANCE_AUDITOR') ||
    currentStaff.departmentCode === 'FINANCE';
  const portalRole = isSuperAdmin
    ? 'SuperAdmin'
    : isFinanceRole
      ? 'FinanceAdmin'
      : 'Admin';

  const quickItems = useMemo(() => {
    const groups = filterNavGroupsForRole(portalRole, {
      isSuperAdmin,
      hasPermission,
    });
    const all = groups.flatMap((g) => g.items);
    const q = quickQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter((item) =>
      t(`common:${item.labelKey}`).toLowerCase().includes(q),
    );
  }, [portalRole, isSuperAdmin, hasPermission, quickQuery, t]);

  usePortalShortcuts({
    onToggleQuickJump: () => {
      setShortcutsHelpOpen(false);
      setQuickQuery('');
      setQuickJumpOpen((prev) => !prev);
    },
    onOpenShortcutsHelp: () => {
      setQuickJumpOpen(false);
      setShortcutsHelpOpen(true);
    },
  });
  const canViewVerification = hasPermission('verification.view');
  const activeNotice = pendingNotices[0] ?? null;
  const visualPolicy = resolveQueueVisualPolicy(queueSummary?.visualPolicy);
  const availablePulseCount = queueSummary?.availableCount ?? 0;
  const myActivePulseCount = queueSummary?.myActiveCount ?? 0;
  const teamInReviewPulseCount = queueSummary?.teamActiveCount ?? 0;
  const displayShortName = formatShortPersonName(
    isAr ? currentStaff.fullNameAr : currentStaff.fullNameEn,
  );

  const navGroups: NavGroupConfig[] = [
    {
      id: 'overview',
      items: [
        {
          to: '/dashboard',
          labelKey: 'admin:nav.dashboard',
          icon: 'dashboard',
        },
      ],
    },
    {
      id: 'verificationCenter',
      titleKey: 'admin:nav.groups.verificationCenter',
      items: [
        {
          to: '/verification-queue',
          labelKey: 'admin:nav.verificationQueue',
          icon: 'clipboardCheck',
          anyPermission: ['verification.view'],
        },
      ],
    },
    {
      id: 'platformUsers',
      titleKey: 'admin:nav.groups.platformUsers',
      items: [
        {
          to: '/identity/users',
          labelKey: 'admin:nav.identityUsers',
          icon: 'userCheck',
          anyPermission: ['identity.users.view'],
        },
        {
          to: '/identity/deletion-requests',
          labelKey: 'admin:nav.deletionRequests',
          icon: 'shieldWarning',
          anyPermission: ['identity.deletion.manage'],
        },
        {
          to: '/users',
          labelKey: 'admin:nav.usersDirectory',
          icon: 'users',
          anyPermission: ['profiles.manage', 'profiles.view'],
        },
      ],
    },
    {
      id: 'internalTeam',
      titleKey: 'admin:nav.groups.internalTeam',
      items: [
        {
          to: '/staff',
          labelKey: 'admin:nav.staffOnly',
          icon: 'users',
          anyPermission: ['staff.view'],
        },
        {
          to: '/departments',
          labelKey: 'admin:nav.departments',
          icon: 'building',
          anyPermission: ['rbac.view', 'rbac.manage'],
          requireSuperAdmin: true,
        },
        {
          to: '/permissions',
          labelKey: 'admin:nav.permissions',
          icon: 'key',
          anyPermission: ['rbac.view', 'rbac.manage'],
          requireSuperAdmin: true,
        },
        {
          to: '/audit-logs',
          labelKey: 'admin:nav.auditLogs',
          icon: 'fileSearch',
          anyPermission: ['audit.view'],
        },
        {
          to: '/identity/catalogs',
          labelKey: 'admin:nav.identityCatalogs',
          icon: 'fileText',
          anyPermission: [
            'identity.portals.manage',
            'identity.catalogs.manage',
            'identity.terms.manage',
          ],
        },
        {
          to: '/system-settings',
          labelKey: 'admin:nav.systemSettings',
          icon: 'settings',
          anyPermission: ['settings.view'],
        },
        {
          to: '/governance/policies',
          labelKey: 'admin:nav.governancePolicies',
          icon: 'shieldCheck',
          requireSuperAdmin: true,
        },
        {
          to: '/governance/settings',
          labelKey: 'admin:nav.opsGovernanceSettings',
          icon: 'sliders',
          requireSuperAdmin: true,
        },
      ],
    },
    {
      id: 'catalogsAndOps',
      titleKey: 'admin:nav.groups.catalogsAndOps',
      items: [
        {
          to: '/catalogs/geography',
          labelKey: 'admin:nav.geography',
          icon: 'mapPin',
        },
        {
          to: '/catalogs/cargo-specs',
          labelKey: 'admin:nav.cargoSpecs',
          icon: 'packageBox',
        },
        {
          to: '/catalogs/vehicles-handling',
          labelKey: 'admin:nav.vehiclesHandling',
          icon: 'truck',
        },
        {
          to: '/operations/loads-marketplace',
          labelKey: 'admin:nav.loadsMarketplace',
          icon: 'layers',
        },
        {
          to: '/governance/geography-tools',
          labelKey: 'admin:nav.geographyTools',
          icon: 'globe',
          requireSuperAdmin: true,
        },
      ],
    },
    ...(isFinanceRole
      ? [
          {
            id: 'financeAndEscrow',
            titleKey: 'admin:nav.groups.financeAndEscrow',
            items: [
              {
                to: '/finance/currencies',
                labelKey: 'admin:nav.currencies',
                icon: 'coins' as AppIconName,
              },
              {
                to: '/finance/providers',
                labelKey: 'admin:nav.financeProviders',
                icon: 'wallet' as AppIconName,
              },
              {
                to: '/finance/topups-payouts',
                labelKey: 'admin:nav.topupsPayouts',
                icon: 'refresh' as AppIconName,
              },
              {
                to: '/finance/ledger-sagas',
                labelKey: 'admin:nav.ledgerSagas',
                icon: 'shieldCheck' as AppIconName,
              },
            ],
          },
        ]
      : []),
  ];

  const visibleNavGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          (!item.requireSuperAdmin || isSuperAdmin) &&
          (!item.anyPermission || isSuperAdmin || item.anyPermission.some((p) => hasPermission(p))),
      ),
    }))
    .filter((group) => group.items.length > 0);

  const sidebarContent = (
    <div className="flex h-full flex-col p-4">
      <div className="shrink-0 space-y-3">
        <div className="flex items-start justify-between gap-2 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EEF2FF] text-[#4338CA]">
                <AppIcon name="userCheck" size="md" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-[14px] font-bold leading-snug text-[#0F172A]">
                  {displayShortName}
                </div>
              </div>
            </div>

            <NavLink
              to="/profile"
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) =>
                [
                  'inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-[12.5px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]',
                  isActive
                    ? 'border-[#4338CA] bg-[#4338CA] text-[#FFFFFF]'
                    : 'border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] hover:border-[#4338CA] hover:text-[#4338CA]',
                ].join(' ')
              }
            >
              <span>{t('admin:nav.viewMyProfile')}</span>
            </NavLink>
          </div>

          <button
            type="button"
            aria-label={t('admin:nav.closeMenu')}
            onClick={() => setMobileNavOpen(false)}
            className="flex min-h-[40px] min-w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#E2E8F0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] lg:hidden"
          >
            <AppIcon name="x" size="md" />
          </button>
        </div>
      </div>

      <nav
        aria-label={t('common:brand.subtitle')}
        className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto pe-1"
      >
        {visibleNavGroups.map((group, idx) => (
          <div
            key={group.id}
            className={idx > 0 ? 'border-t border-[#E2E8F0] pt-3' : undefined}
          >
            {group.titleKey && (
              <div className="mb-1.5 px-3 text-[11px] font-bold tracking-wide text-[#64748B]">
                {t(group.titleKey)}
              </div>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const isVerificationNav =
                  item.to === '/verification-queue' && canViewVerification;
                const indicatorsOn = isVerificationNav && visualPolicy.indicatorsEnabled;
                const showAvailablePulse =
                  indicatorsOn && visualPolicy.availableEnabled && availablePulseCount > 0;
                const showMyActivePulse =
                  indicatorsOn &&
                  visualPolicy.inReviewEnabled &&
                  !isSuperAdmin &&
                  myActivePulseCount > 0;
                const showTeamInReviewPulse =
                  indicatorsOn &&
                  visualPolicy.inReviewEnabled &&
                  isSuperAdmin &&
                  teamInReviewPulseCount > 0;

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      [
                        'flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-[12px] px-3 py-2 text-[13.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA]',
                        isActive
                          ? 'bg-[#4338CA] text-[#FFFFFF]'
                          : 'text-[#0F172A] hover:bg-[#F1F5F9]',
                      ].join(' ')
                    }
                  >
                    <AppIcon name={item.icon} size="sm" />
                    <span className="min-w-0 flex-1 truncate">{t(item.labelKey)}</span>
                    {(showMyActivePulse ||
                      showTeamInReviewPulse ||
                      showAvailablePulse) && (
                      <span className="flex shrink-0 items-center gap-1.5">
                        {showMyActivePulse && (
                          <span
                            aria-label={t('admin:queue.pulse.myActiveReview', {
                              count: myActivePulseCount,
                            })}
                            title={t('admin:queue.pulse.myActiveReview', {
                              count: myActivePulseCount,
                            })}
                            className="relative flex h-2.5 w-2.5 items-center justify-center"
                          >
                            <span
                              className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                              style={{ backgroundColor: visualPolicy.inReviewColor }}
                            />
                            <span
                              className="relative inline-flex h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: visualPolicy.inReviewColor }}
                            />
                          </span>
                        )}
                        {showTeamInReviewPulse && (
                          <span
                            aria-label={t('admin:queue.pulse.inReviewRequests', {
                              count: teamInReviewPulseCount,
                            })}
                            title={t('admin:queue.pulse.inReviewRequests', {
                              count: teamInReviewPulseCount,
                            })}
                            className="relative flex h-2.5 w-2.5 items-center justify-center"
                          >
                            <span
                              className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                              style={{ backgroundColor: visualPolicy.inReviewColor }}
                            />
                            <span
                              className="relative inline-flex h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: visualPolicy.inReviewColor }}
                            />
                          </span>
                        )}
                        {showAvailablePulse && (
                          <span
                            aria-label={t('admin:queue.pulse.availableRequests', {
                              count: availablePulseCount,
                            })}
                            title={t('admin:queue.pulse.availableRequests', {
                              count: availablePulseCount,
                            })}
                            className="relative flex h-2.5 w-2.5 items-center justify-center"
                          >
                            <span
                              className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                              style={{ backgroundColor: visualPolicy.availableColor }}
                            />
                            <span
                              className="relative inline-flex h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: visualPolicy.availableColor }}
                            />
                          </span>
                        )}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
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
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <ThemeToggleIconButton />
              <LanguageSwitcherPill />
            </div>
          </header>

          <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">{children}</main>
        </div>
      </div>

      {activeNotice && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0F172A]/70 p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="queue-blocking-notice-title"
          aria-describedby="queue-blocking-notice-desc"
        >
          <div className="w-full max-w-md rounded-[18px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full border border-[#FDE68A] bg-[#FEF3C7] text-[#D97706]">
              <AppIcon name="clock" size="lg" />
            </div>
            <h2
              id="queue-blocking-notice-title"
              className="text-[18px] font-bold text-[#0F172A]"
            >
              {t('admin:queue.notices.title')}
            </h2>
            <p
              id="queue-blocking-notice-desc"
              className="mt-2.5 text-[14px] leading-relaxed font-medium text-[#334155]"
            >
              {activeNotice.reasonCode === 'TAKEN_OVER_BY_ADMIN'
                ? t('admin:queue.notices.takenOverByAdmin')
                : activeNotice.reasonCode === 'EXPIRED'
                  ? t('admin:queue.notices.expired')
                  : t('admin:queue.notices.unlockedByAdmin')}
            </p>
            {(queueSummary?.cooldownMinutes ?? 0) > 0 && (
              <p className="mt-2 text-[12.5px] font-semibold text-[#64748B]">
                {t('admin:queue.notices.cooldownHint', {
                  minutes: queueSummary?.cooldownMinutes ?? 5,
                })}
              </p>
            )}
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                disabled={isAckingNotice}
                onClick={async () => {
                  setIsAckingNotice(true);
                  await acknowledgeQueueNotice(activeNotice.requestId);
                  setIsAckingNotice(false);
                  if (location.pathname.startsWith('/verification-queue/')) {
                    navigate('/verification-queue', { replace: true });
                  }
                }}
                className="min-h-[44px] min-w-[140px] cursor-pointer rounded-[12px] bg-[#4338CA] px-6 py-2.5 text-[14px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#3730A3] disabled:opacity-50"
              >
                {t('admin:queue.notices.acknowledgeBtn')}
              </button>
            </div>
          </div>
        </div>
      )}

      <QuickJumpModal
        open={quickJumpOpen}
        query={quickQuery}
        items={quickItems}
        onChangeQuery={setQuickQuery}
        onSelectPath={(path) => {
          setQuickJumpOpen(false);
          navigate(path);
        }}
        onOpenShortcutsHelp={() => setShortcutsHelpOpen(true)}
        onClose={() => setQuickJumpOpen(false)}
      />

      <KeyboardShortcutsModal
        open={shortcutsHelpOpen}
        onClose={() => setShortcutsHelpOpen(false)}
      />
    </div>
  );
}
