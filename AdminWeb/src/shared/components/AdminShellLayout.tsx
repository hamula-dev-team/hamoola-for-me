import { useLayoutEffect, useMemo, useRef, useState } from 'react';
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

let savedSidebarScrollTop = 0;

export function AdminShellLayout({
  children,
  wideWorkspace = false,
}: {
  children: React.ReactNode;
  wideWorkspace?: boolean;
}) {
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
  const navRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el) return;
    el.scrollTop = savedSidebarScrollTop;
    const activeLink = el.querySelector<HTMLElement>('[aria-current="page"]');
    activeLink?.scrollIntoView({ block: 'nearest' });
  }, [location.pathname]);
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
    <div className="flex h-full flex-col px-3 py-3">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#CBD5E1]/70 pb-2.5 dark:border-[#334155]">
        <div className="flex min-w-0 items-center gap-2 px-1">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-[#0054A6] text-[#FFFFFF]">
            <AppIcon name="shield" size="sm" />
          </span>
          <span className="truncate text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
            {t('common:brand.name', { defaultValue: 'Hamoola' })}
          </span>
        </div>

        <button
          type="button"
          aria-label={t('admin:nav.closeMenu')}
          onClick={() => setMobileNavOpen(false)}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#64748B] transition-colors hover:bg-[#CBD5E1]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0054A6] dark:text-[#94A3B8] dark:hover:bg-[#334155] lg:hidden"
        >
          <AppIcon name="x" size="sm" />
        </button>
      </div>

      <nav
        ref={navRef}
        onScroll={(e) => {
          savedSidebarScrollTop = e.currentTarget.scrollTop;
        }}
        aria-label={t('common:brand.subtitle')}
        className="mt-2.5 min-h-0 flex-1 space-y-2.5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {visibleNavGroups.map((group, idx) => (
          <div
            key={group.id}
            className={idx > 0 ? 'border-t border-[#CBD5E1]/60 pt-2 dark:border-[#334155]' : undefined}
          >
            {group.titleKey && (
              <div className="mb-1 px-2.5 text-[10.5px] font-bold tracking-wide text-[#94A3B8] dark:text-[#64748B]">
                {t(group.titleKey)}
              </div>
            )}
            <div className="space-y-0.5">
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
                        'flex min-h-[34px] cursor-pointer items-center gap-2.5 rounded-[6px] px-2.5 py-1 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#004697]',
                        isActive
                          ? 'bg-[#CBD5E1]/90 font-semibold text-[#004697] dark:bg-[#475569] dark:text-[#B3CDEC]'
                          : 'font-medium text-[#14213D] hover:bg-[#CBD5E1]/40 dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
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

      <div className="mt-3 shrink-0 border-t border-[#CBD5E1]/70 pt-3 dark:border-[#334155]">
        <button
          type="button"
          onClick={() => {
            signOut();
            navigate('/login', { replace: true });
          }}
          className="flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] font-semibold text-[#DC2626] transition-colors hover:bg-[#FEE2E2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626] dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
        >
          <AppIcon name="logOut" size="sm" />
          <span>{t('admin:nav.signOut')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#14213D] dark:bg-[#0F172A] dark:text-[#F1F5F9] lg:h-screen lg:overflow-hidden">
      <div className="flex min-h-screen w-full lg:h-full">
        {/* Desktop Sidebar (#EAEEF4 light, #1E293B dark) - pinned to viewport edge */}
        <aside className="hidden w-[228px] shrink-0 border-e border-[#CBD5E1]/70 bg-[#EAEEF4] dark:border-[#334155] dark:bg-[#1E293B] lg:block lg:h-full">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileNavOpen(false)}
            />
            <aside className="relative z-10 h-full w-[240px] shrink-0 bg-[#EAEEF4] dark:bg-[#1E293B]">
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Main Content Area (independent vertical scroll so sidebar never shifts) */}
        <div className="flex min-w-0 flex-1 flex-col lg:h-full lg:overflow-hidden">
          <header className="sticky top-0 z-30 flex min-h-[56px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#D8E0EA] bg-[#FFFFFF] px-4 py-2 dark:border-[#334155] dark:bg-[#1E293B] sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label={t('admin:nav.openMenu')}
                onClick={() => setMobileNavOpen(true)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[6px] border border-[#E2E8F0] text-[#14213D] transition-colors hover:bg-[#F6F8FB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0054A6] dark:border-[#334155] dark:text-[#F1F5F9] dark:hover:bg-[#334155] lg:hidden"
              >
                <AppIcon name="menu" size="md" />
              </button>

              <NavLink
                to="/profile"
                className={({ isActive }) =>
                  [
                    'inline-flex h-[38px] items-center gap-2.5 rounded-[6px] border px-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0054A6]',
                    isActive
                      ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                      : 'border-[#E2E8F0] bg-[#F6F8FB] text-[#14213D] hover:border-[#93C5FD] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:border-[#80ACE0]',
                  ].join(' ')
                }
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0054A6] text-[11px] font-bold text-[#FFFFFF]">
                  {displayShortName.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[180px] truncate text-[13px] font-semibold">
                  {displayShortName}
                </span>
              </NavLink>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <ThemeToggleIconButton />
              <LanguageSwitcherPill />
            </div>
          </header>

          <main className="min-w-0 flex-1 overflow-y-auto [scrollbar-gutter:stable] px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
            <div className={`mx-auto w-full ${wideWorkspace ? 'max-w-[1800px]' : 'max-w-[1180px]'}`}>
              {children}
            </div>
          </main>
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
