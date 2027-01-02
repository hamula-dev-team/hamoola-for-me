import { type ReactNode, useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type NavigateOptions, type To, useLocation, useNavigate } from 'react-router-dom';
import {
  AdminStoreContext,
  deriveAdminPortalRole,
} from '../../admin/adminStore.ts';
import type { AdminPortalRole } from '../../admin/types.ts';
import { filterNavGroupsForRole } from '../../config/navigationMap.ts';
import { useEscapeLayer } from '../../keyboard/useEscapeLayer.ts';
import { usePortalShortcuts } from '../../keyboard/usePortalShortcuts.ts';
import { LanguageSwitcherPill } from '../LanguageSwitcherPill.tsx';
import { ThemeSwitcherPill } from '../ThemeSwitcherPill.tsx';
import { NotificationBellMenu } from '../../../features/notifications/index.ts';
import { AppIcon } from '../icons/AppIcon.tsx';
import { AdminShellLayout } from '../AdminShellLayout.tsx';
import { EmptyState } from '../ui/EmptyState.tsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';
import { StatusBadge } from '../ui/StatusBadge.tsx';
import { AdminSidebar } from './AdminSidebar.tsx';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal.tsx';
import { QuickJumpModal } from './QuickJumpModal.tsx';

export interface AdminShellProps {
  breadcrumb: string[];
  allowedRoles: AdminPortalRole[];
  syncVersionLabel?: string;
  onBeforeNavigate?: () => boolean;
  wideWorkspace?: boolean;
  children: ReactNode;
}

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
 * Sovereign-grade AdminWeb layout shell supporting Collapsible Mini-Sidebar on Hover
 * (72px rail -> 260px overlay without layout shift) plus persistent Pin/Lock push mode.
 */
export function AdminShell({
  breadcrumb,
  allowedRoles,
  syncVersionLabel,
  onBeforeNavigate,
  wideWorkspace = false,
  children,
}: AdminShellProps) {
  const { t } = useTranslation('common');
  const adminStore = useContext(AdminStoreContext);
  const role: AdminPortalRole = adminStore?.isAuthenticated
    ? deriveAdminPortalRole(
        adminStore.currentStaff.roles,
        adminStore.currentStaff.departmentCode,
      )
    : 'Admin';
  const routerNavigate = useNavigate();
  const navigate = (to: To, options?: NavigateOptions) => {
    if (!onBeforeNavigate || onBeforeNavigate()) routerNavigate(to, options);
  };
  const location = useLocation();

  const [isPinned, setIsPinned] = useState<boolean>(readInitialPinned);
  const [isHovered, setIsHovered] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const requestSignOut = () => {
    if (adminStore?.isAuthenticated) setSignOutConfirmOpen(true);
  };

  const confirmSignOut = () => {
    setSignOutConfirmOpen(false);
    if (adminStore?.isAuthenticated) void adminStore.signOut();
    routerNavigate('/login', { replace: true });
  };

  const isExpanded = isPinned || isHovered;

  const permissionFilter = useMemo(() => {
    if (!adminStore?.isAuthenticated) return undefined;
    return {
      isSuperAdmin: adminStore.currentStaff.roles.includes('SUPER_ADMIN'),
      hasPermission: adminStore.hasPermission,
    };
  }, [adminStore]);

  const visibleGroups = useMemo(
    () => filterNavGroupsForRole(role, permissionFilter),
    [role, permissionFilter],
  );
  const allAccessibleItems = useMemo(
    () =>
      visibleGroups.flatMap((group) =>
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
      ),
    [visibleGroups],
  );

  const filteredQuickItems = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return allAccessibleItems;
    return allAccessibleItems.filter((item) =>
      t(item.labelKey).toLowerCase().includes(q),
    );
  }, [allAccessibleItems, quickQuery, t]);

  useEscapeLayer({
    active: mobileMenuOpen,
    onDismiss: () => setMobileMenuOpen(false),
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
        // Ignore storage access errors in restricted contexts.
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

  const hasAccess = allowedRoles.includes(role);

  if (adminStore?.isAuthenticated) {
    return (
      <AdminShellLayout wideWorkspace={wideWorkspace}>
        <div className="space-y-4">
          {(breadcrumb.length > 0 || syncVersionLabel) && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]">
              <nav
                aria-label={t('shell.breadcrumbAriaLabel')}
                className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]"
              >
                {breadcrumb.map((segment, index) => {
                  const isLast = index === breadcrumb.length - 1;
                  return (
                    <span
                      key={`${segment}-${index}`}
                      className="flex items-center gap-1.5"
                    >
                      {index > 0 && (
                        <AppIcon
                          name="chevronRight"
                          size="xs"
                          flipInRtl
                          className="text-[#94A3B8] dark:text-[#64748B]"
                        />
                      )}
                      <span
                        className={
                          isLast
                            ? 'font-bold text-[#14213D] dark:text-[#F1F5F9]'
                            : 'font-medium text-[#64748B] dark:text-[#94A3B8]'
                        }
                      >
                        {segment}
                      </span>
                    </span>
                  );
                })}
              </nav>
              {syncVersionLabel && (
                <StatusBadge label={syncVersionLabel} tone="info" showDot />
              )}
            </div>
          )}

          {hasAccess ? (
            children
          ) : (
            <EmptyState
              icon="lock"
              title={t('shell.noAccessTitle')}
              description={t('shell.noAccessDescription')}
              actionLabel={
                role === 'FinanceAdmin' ? undefined : t('shell.backToCatalogs')
              }
              onAction={
                role === 'FinanceAdmin'
                  ? undefined
                  : () => navigate('/catalogs/cargo-specs')
              }
            />
          )}
        </div>
      </AdminShellLayout>
    );
  }

  return (
    <div className="min-h-screen w-full bg-canvas text-ink">
      {/* Desktop Collapsible Mini-Sidebar / Hover-Overlay / Pinned-Push rail */}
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
          onSignOut={requestSignOut}
          onItemSelect={() => setMobileMenuOpen(false)}
        />
      </aside>

      {/* Mobile slide-over navigation drawer (always expanded inside drawer) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-scrim backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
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
              onCloseMobile={() => setMobileMenuOpen(false)}
              onOpenQuickJump={openQuickJump}
              onSignOut={requestSignOut}
              onItemSelect={() => setMobileMenuOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main workspace offset strictly by Pinned vs Mini rail (zero layout shift on hover) */}
      <div
        data-testid="admin-main-workspace"
        className={`flex min-h-screen min-w-0 flex-col lg:[transition:padding-inline-start_0.25s_cubic-bezier(0.4,0,0.2,1)] ${
          isPinned ? 'lg:ps-[260px]' : 'lg:ps-[72px]'
        }`}
      >
        {/* Top utility bar */}
        <header className="sticky top-0 z-20 border-b border-line-subtle bg-surface/95 px-4 py-3 backdrop-blur-xs sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label={t('shell.openMenu')}
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-line-subtle bg-surface text-ink lg:hidden"
              >
                <AppIcon name="menu" size="md" />
              </button>

              <nav
                aria-label={t('shell.breadcrumbAriaLabel')}
                className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13px] text-ink-muted"
              >
                {breadcrumb.map((segment, index) => {
                  const isLast = index === breadcrumb.length - 1;
                  return (
                    <span
                      key={`${segment}-${index}`}
                      className="flex items-center gap-1.5"
                    >
                      {index > 0 && (
                        <AppIcon
                          name="chevronRight"
                          size="xs"
                          flipInRtl
                          className="text-ink-faint"
                        />
                      )}
                      <span
                        className={
                          isLast
                            ? 'font-bold text-ink'
                            : 'font-medium text-ink-muted'
                        }
                      >
                        {segment}
                      </span>
                    </span>
                  );
                })}
              </nav>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {syncVersionLabel && (
                <StatusBadge label={syncVersionLabel} tone="info" showDot />
              )}
              <StatusBadge label={t(`roles.${role}`)} tone="neutral" />
              <NotificationBellMenu />
              <ThemeSwitcherPill />
              <LanguageSwitcherPill />
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className={`mx-auto w-full flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 ${wideWorkspace ? 'max-w-[1920px]' : 'max-w-[1920px]'}`}>
          {hasAccess ? (
            children
          ) : (
            <EmptyState
              icon="lock"
              title={t('shell.noAccessTitle')}
              description={t('shell.noAccessDescription')}
              actionLabel={
                role === 'FinanceAdmin' ? undefined : t('shell.backToCatalogs')
              }
              onAction={
                role === 'FinanceAdmin'
                  ? undefined
                  : () => navigate('/catalogs/cargo-specs')
              }
            />
          )}
        </main>
      </div>

      <QuickJumpModal
        open={quickJumpOpen}
        query={quickQuery}
        items={filteredQuickItems}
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

      <ConfirmDialog
        open={signOutConfirmOpen}
        tone="neutral"
        title={t('session.signOutConfirm.title')}
        description={t('session.signOutConfirm.description')}
        confirmLabel={t('session.signOutConfirm.confirm')}
        cancelLabel={t('session.signOutConfirm.cancel')}
        onConfirm={confirmSignOut}
        onCancel={() => setSignOutConfirmOpen(false)}
      />
    </div>
  );
}
