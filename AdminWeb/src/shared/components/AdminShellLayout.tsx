import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  deriveAdminPortalRole,
  useAdminStore,
} from '../admin/adminStore.ts';
import { filterNavGroupsForRole } from '../config/navigationMap.ts';
import { useEscapeLayer } from '../keyboard/useEscapeLayer.ts';
import { usePortalShortcuts } from '../keyboard/usePortalShortcuts.ts';
import { formatShortPersonName } from '../utils/personName.ts';
import { LanguageSwitcherPill } from './LanguageSwitcherPill.tsx';
import { ThemeSwitcherPill } from './ThemeSwitcherPill.tsx';
import { NotificationBellMenu } from '../../features/notifications/index.ts';
import { AppIcon } from './icons/AppIcon.tsx';
import { AdminSidebar } from './layout/AdminSidebar.tsx';
import { KeyboardShortcutsModal } from './layout/KeyboardShortcutsModal.tsx';
import { QuickJumpModal } from './layout/QuickJumpModal.tsx';

const PIN_STORAGE_KEY = 'hamoola.adminweb.sidebarPinned';
const SIDEBAR_WIDTH_EXPANDED = 260;
const SIDEBAR_WIDTH_MINI = 72;
const SIDEBAR_TRANSITION = 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1)';

function readInitialPinned(): boolean {
  try {
    return window.localStorage.getItem(PIN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Unified AdminShellLayout delegating navigation to the shared collapsible/pinnable AdminSidebar
 * with live inline filtering, mouseenter/mouseleave auto-expand, Ctrl+K quick jump, and queue notices.
 */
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
  const role = deriveAdminPortalRole(
    currentStaff.roles,
    currentStaff.departmentCode,
  );

  const [isPinned, setIsPinned] = useState<boolean>(readInitialPinned);
  const [isHovered, setIsHovered] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isAckingNotice, setIsAckingNotice] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const isAr = !i18n.language.startsWith('en');
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const isExpanded = isPinned || isHovered;

  const visibleGroups = useMemo(
    () =>
      filterNavGroupsForRole(role, {
        isSuperAdmin,
        hasPermission,
      }),
    [role, isSuperAdmin, hasPermission],
  );

  const quickItems = useMemo(() => {
    const all = visibleGroups.flatMap((group) =>
      group.items.flatMap((item) =>
        item.children && item.children.length > 0
          ? item.children.map((sub) => ({
              ...item,
              id: sub.id,
              path: sub.path,
              labelKey: sub.labelKey,
            }))
          : [item],
      ),
    );
    const q = quickQuery.trim().toLowerCase();
    if (!q) return all;
    return all.filter((item) =>
      t(`common:${item.labelKey}`).toLowerCase().includes(q),
    );
  }, [visibleGroups, quickQuery, t]);

  useEscapeLayer({
    active: mobileNavOpen,
    onDismiss: () => setMobileNavOpen(false),
  });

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

  const handleTogglePin = () => {
    setIsPinned((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(PIN_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors in restricted contexts.
      }
      if (next) {
        setIsHovered(false);
      }
      return next;
    });
  };

  const openQuickJump = () => {
    setQuickQuery('');
    setQuickJumpOpen(true);
  };

  const handleSignOut = () => {
    void signOut();
    navigate('/login', { replace: true });
  };

  const activeNotice = pendingNotices[0] ?? null;
  const displayShortName = formatShortPersonName(
    isAr ? currentStaff.fullNameAr : currentStaff.fullNameEn,
  );

  return (
    <div className="min-h-screen w-full bg-canvas text-ink">
      {/* Unified Desktop Collapsible Mini-Sidebar / Hover-Overlay / Pinned-Push rail */}
      <aside
        data-testid="desktop-sidebar"
        data-expanded={isExpanded ? 'true' : 'false'}
        data-pinned={isPinned ? 'true' : 'false'}
        onMouseEnter={!isPinned ? () => setIsHovered(true) : undefined}
        onMouseLeave={!isPinned ? () => setIsHovered(false) : undefined}
        style={{
          width: isExpanded ? SIDEBAR_WIDTH_EXPANDED : SIDEBAR_WIDTH_MINI,
          transition: SIDEBAR_TRANSITION,
        }}
        className={`fixed inset-y-0 start-0 hidden overflow-hidden border-e border-line-subtle bg-surface lg:block ${
          !isPinned && isHovered
            ? 'z-50 shadow-[0_12px_36px_-8px_rgba(15,23,42,0.28)]'
            : 'z-30'
        }`}
      >
        <AdminSidebar
          isExpanded={isExpanded}
          isPinned={isPinned}
          showPinToggle
          visibleGroups={visibleGroups}
          role={role}
          currentPathname={location.pathname}
          onTogglePin={handleTogglePin}
          onOpenQuickJump={openQuickJump}
          onRequestExpandFooter={() => setIsHovered(true)}
          onSignOut={handleSignOut}
          onItemSelect={() => setMobileNavOpen(false)}
        />
      </aside>

      {/* Mobile slide-over navigation drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-scrim backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="h-full w-[260px] max-w-[85vw] border-e border-line-subtle"
            onClick={(e) => e.stopPropagation()}
          >
            <AdminSidebar
              isExpanded
              isPinned={false}
              showPinToggle={false}
              visibleGroups={visibleGroups}
              role={role}
              currentPathname={location.pathname}
              onCloseMobile={() => setMobileNavOpen(false)}
              onOpenQuickJump={openQuickJump}
              onSignOut={handleSignOut}
              onItemSelect={() => setMobileNavOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main Content Area offset strictly by Pinned vs Mini rail (zero layout shift on hover) */}
      <div
        data-testid="admin-main-workspace"
        className={`flex min-h-screen min-w-0 flex-col lg:[transition:padding-inline-start_0.25s_cubic-bezier(0.4,0,0.2,1)] ${
          isPinned ? 'lg:ps-[260px]' : 'lg:ps-[72px]'
        }`}
      >
        <header className="sticky top-0 z-20 border-b border-line-subtle bg-surface/95 px-4 py-3 backdrop-blur-xs sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                aria-label={t('admin:nav.openMenu')}
                onClick={() => setMobileNavOpen(true)}
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-line-subtle bg-surface text-ink lg:hidden"
              >
                <AppIcon name="menu" size="md" />
              </button>

              <NavLink
                to="/profile"
                className={({ isActive }) =>
                  [
                    'inline-flex h-[38px] items-center gap-2.5 rounded-[10px] border px-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                    isActive
                      ? 'border-primary bg-primary-soft text-primary-text'
                      : 'border-line-subtle bg-surface-subtle text-ink hover:border-primary/50',
                  ].join(' ')
                }
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-on-accent">
                  {displayShortName.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[180px] truncate text-[13px] font-semibold">
                  {displayShortName}
                </span>
              </NavLink>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <NotificationBellMenu />
              <ThemeSwitcherPill />
              <LanguageSwitcherPill />
            </div>
          </div>
        </header>

        <main
          className={`mx-auto w-full flex-1 px-4 py-5 sm:px-6 sm:py-6 ${
            wideWorkspace ? 'max-w-[1800px]' : 'max-w-7xl'
          }`}
        >
          {children}
        </main>
      </div>

      {activeNotice && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-scrim p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="queue-blocking-notice-title"
          aria-describedby="queue-blocking-notice-desc"
        >
          <div className="w-full max-w-md rounded-[18px] border border-line bg-surface p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full border border-warning-border bg-warning-soft text-warning-strong">
              <AppIcon name="clock" size="lg" />
            </div>
            <h2
              id="queue-blocking-notice-title"
              className="text-[18px] font-bold text-ink"
            >
              {t('admin:queue.notices.title')}
            </h2>
            <p
              id="queue-blocking-notice-desc"
              className="mt-2.5 text-[14px] leading-relaxed font-medium text-ink-secondary"
            >
              {activeNotice.reasonCode === 'TAKEN_OVER_BY_ADMIN'
                ? t('admin:queue.notices.takenOverByAdmin')
                : activeNotice.reasonCode === 'EXPIRED'
                  ? t('admin:queue.notices.expired')
                  : t('admin:queue.notices.unlockedByAdmin')}
            </p>
            {(queueSummary?.cooldownMinutes ?? 0) > 0 && (
              <p className="mt-2 text-[12.5px] font-semibold text-ink-muted">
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
                className="min-h-[44px] min-w-[140px] cursor-pointer rounded-[12px] bg-primary px-6 py-2.5 text-[14px] font-bold text-on-accent transition-colors hover:bg-primary-hover disabled:opacity-50"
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
