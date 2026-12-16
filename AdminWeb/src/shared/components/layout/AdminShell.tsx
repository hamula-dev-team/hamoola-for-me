import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  type AdminPortalRole,
  useAdminSession,
} from '../../auth/adminSessionContext.ts';
import { filterNavGroupsForRole } from '../../config/navigationMap.ts';
import { LanguageSwitcherPill } from '../LanguageSwitcherPill.tsx';
import { ThemeSwitcherPill } from '../ThemeSwitcherPill.tsx';
import { AppIcon } from '../icons/AppIcon.tsx';
import { EmptyState } from '../ui/EmptyState.tsx';
import { StatusBadge } from '../ui/StatusBadge.tsx';

export interface AdminShellProps {
  breadcrumb: string[];
  allowedRoles: AdminPortalRole[];
  syncVersionLabel?: string;
  children: ReactNode;
}

const ALL_ROLES: AdminPortalRole[] = ['Admin', 'FinanceAdmin', 'SuperAdmin'];

/**
 * Sovereign-grade AdminWeb layout shell with RTL/LTR logical start rail,
 * strict per-role menu isolation, Ctrl+K quick jump, and responsive drawer.
 */
export function AdminShell({
  breadcrumb,
  allowedRoles,
  syncVersionLabel,
  children,
}: AdminShellProps) {
  const { t } = useTranslation('common');
  const { role, setRole } = useAdminSession();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');

  const visibleGroups = useMemo(() => filterNavGroupsForRole(role), [role]);
  const allAccessibleItems = useMemo(
    () => visibleGroups.flatMap((group) => group.items),
    [visibleGroups],
  );

  const filteredQuickItems = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return allAccessibleItems;
    return allAccessibleItems.filter((item) =>
      t(item.labelKey).toLowerCase().includes(q),
    );
  }, [allAccessibleItems, quickQuery, t]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setQuickJumpOpen((prev) => !prev);
      } else if (event.key === 'Escape') {
        setQuickJumpOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const hasAccess = allowedRoles.includes(role);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-surface">
      {/* Brand header */}
      <div className="flex items-center justify-between gap-3 border-b border-line-subtle px-4 py-4">
        <div className="flex items-center gap-2.5">
          <AppIcon name="hamoulaLogo" size="lg" />
          <div className="min-w-0">
            <p className="truncate text-[16px] font-bold text-ink">
              {t('brand.name')}
            </p>
            <p className="truncate text-[11.5px] font-semibold text-ink-muted">
              {t('brand.subtitle')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label={t('shell.closeMenu')}
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle text-ink-secondary lg:hidden"
        >
          <AppIcon name="close" size="sm" />
        </button>
      </div>

      {/* Quick search Ctrl+K trigger */}
      <div className="px-3.5 pt-3.5">
        <button
          type="button"
          onClick={() => {
            setQuickQuery('');
            setQuickJumpOpen(true);
          }}
          className="admin-btn-press flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] border border-line-subtle bg-surface-subtle px-3 text-[13px] text-ink-muted transition-colors hover:border-primary/50 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="flex items-center gap-2">
            <AppIcon name="search" size="sm" />
            <span>{t('shell.quickSearchPlaceholder')}</span>
          </span>
          <kbd
            dir="ltr"
            className="rounded-[6px] border border-line bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-ink-secondary"
          >
            {t('shell.shortcutHint')}
          </kbd>
        </button>
      </div>

      {/* Role-scoped navigation groups */}
      <nav
        aria-label={t('shell.navAriaLabel')}
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {visibleGroups.map((group) => (
          <div key={group.id}>
            <p className="px-2.5 text-[11px] font-bold tracking-wide text-ink-muted">
              {t(group.labelKey)}
            </p>
            <ul className="mt-1.5 space-y-1">
              {group.items.map((item) => (
                <li key={item.id}>
                  <NavLink
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `admin-btn-press group flex min-h-[42px] items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-[13.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                        isActive
                          ? 'bg-primary text-on-accent shadow-xs'
                          : 'text-ink-body hover:bg-surface-subtle hover:text-ink'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex min-w-0 items-center gap-2.5">
                          <AppIcon name={item.icon} size="sm" />
                          <span className="leading-snug">
                            {t(item.labelKey)}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          {item.badge === 'planned' && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                                isActive
                                  ? 'bg-on-accent/15 text-on-accent'
                                  : 'bg-canvas text-ink-muted'
                              }`}
                            >
                              {t('shell.plannedBadge')}
                            </span>
                          )}
                          {item.badge === 'teammate' && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                                isActive
                                  ? 'bg-on-accent/15 text-on-accent'
                                  : 'bg-warning-soft text-warning-strong'
                              }`}
                            >
                              {t('shell.teammateScopeBadge')}
                            </span>
                          )}
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="inline-block h-1.5 w-1.5 rounded-full bg-copper-accent"
                            />
                          )}
                        </span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Active role footer + Sign Out */}
      <div className="border-t border-line-subtle p-3.5">
        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
          <p className="text-[11px] font-semibold text-ink-muted">
            {t('roles.switchRoleLabel')}
          </p>
          <select
            id="admin-role-preview"
            name="activeRole"
            aria-label={t('roles.switchRoleLabel')}
            value={role}
            onChange={(e) => setRole(e.target.value as AdminPortalRole)}
            className="mt-1.5 min-h-[38px] w-full cursor-pointer rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] font-bold text-ink focus-visible:outline-2 focus-visible:outline-primary"
          >
            {ALL_ROLES.map((itemRole) => (
              <option key={itemRole} value={itemRole}>
                {t(`roles.${itemRole}`)}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => navigate('/login', { replace: true })}
          className="admin-btn-press mt-2.5 flex min-h-[42px] w-full cursor-pointer items-center justify-center rounded-[12px] border border-line-subtle bg-surface px-3 text-[13px] font-semibold text-ink-secondary transition-colors hover:border-line hover:text-ink"
        >
          {t('shell.signOut')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-canvas text-ink">
      {/* Desktop persistent start-side sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[280px] border-e border-line-subtle lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over navigation drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-scrim backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="h-full w-[280px] max-w-[85vw] border-e border-line-subtle"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main workspace offset by start sidebar on desktop */}
      <div className="flex min-h-screen flex-col lg:ps-[280px]">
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
                    <span key={`${segment}-${index}`} className="flex items-center gap-1.5">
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
                <StatusBadge
                  label={syncVersionLabel}
                  tone="info"
                  showDot
                />
              )}
              <StatusBadge label={t(`roles.${role}`)} tone="neutral" />
              <ThemeSwitcherPill />
              <LanguageSwitcherPill />
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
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

      {/* Ctrl+K Quick Jump Modal */}
      {quickJumpOpen && (
        <div
          className="admin-backdrop-in fixed inset-0 z-50 flex items-start justify-center bg-scrim p-4 pt-20 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={t('shell.quickSearchTitle')}
          onClick={() => setQuickJumpOpen(false)}
        >
          <div
            className="admin-modal-panel w-full max-w-lg overflow-hidden rounded-[16px] border border-line-subtle bg-surface shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-line-subtle px-4 py-3">
              <AppIcon name="search" size="sm" className="text-ink-muted" />
              <input
                id="admin-quick-jump-search"
                name="quickJumpQuery"
                type="text"
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={t('shell.quickSearchInputPlaceholder')}
                className="w-full bg-transparent text-[14.5px] font-medium text-ink outline-none placeholder:text-ink-faint"
              />
              <button
                type="button"
                onClick={() => setQuickJumpOpen(false)}
                aria-label={t('actions.close')}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-ink-muted hover:bg-canvas"
              >
                <AppIcon name="close" size="xs" />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto p-2">
              {filteredQuickItems.length === 0 ? (
                <p className="px-3 py-6 text-center text-[13.5px] text-ink-muted">
                  {t('shell.quickSearchEmpty')}
                </p>
              ) : (
                <ul className="space-y-1">
                  {filteredQuickItems.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setQuickJumpOpen(false);
                          navigate(item.path);
                        }}
                        className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-[12px] px-3 py-2 text-start text-[14px] font-semibold text-ink transition-colors hover:bg-primary-soft hover:text-primary-text"
                      >
                        <span className="flex items-center gap-2.5">
                          <AppIcon name={item.icon} size="sm" />
                          <span>{t(item.labelKey)}</span>
                        </span>
                        {item.badge === 'planned' && (
                          <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                            {t('shell.plannedBadge')}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
