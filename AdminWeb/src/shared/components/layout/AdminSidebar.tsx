import { useMemo, useState } from 'react';
import { SearchableSelect } from '../ui/SearchableSelect.tsx';
import { useTranslation } from 'react-i18next';
import type { AdminPortalRole } from '../../auth/adminSessionContext.ts';
import type { AdminNavGroup } from '../../config/navigationMap.ts';
import { getModKeySymbol } from '../../keyboard/keyboardUtils.ts';
import { AppIcon } from '../icons/AppIcon.tsx';
import { AdminSidebarNav } from './AdminSidebarNav.tsx';

export interface AdminSidebarProps {
  isExpanded: boolean;
  isPinned: boolean;
  showPinToggle: boolean;
  visibleGroups: AdminNavGroup[];
  role: AdminPortalRole;
  showRoleSwitcher?: boolean;
  currentPathname: string;
  onTogglePin?: () => void;
  onCloseMobile?: () => void;
  onOpenQuickJump: () => void;
  onChangeRole?: (role: AdminPortalRole) => void;
  onRequestExpandFooter?: () => void;
  onSignOut: () => void;
  onItemSelect: () => void;
}

const ALL_ROLES: AdminPortalRole[] = ['Admin', 'FinanceAdmin', 'SuperAdmin'];

/**
 * Full sidebar anatomy supporting Mini (72px centered icons), Hover-Overlay (260px),
 * and Pinned-Push (260px) states with smooth width/opacity transitions and header Pin toggle.
 */
export function AdminSidebar({
  isExpanded,
  isPinned,
  showPinToggle,
  visibleGroups,
  role,
  showRoleSwitcher = true,
  currentPathname,
  onTogglePin,
  onCloseMobile,
  onOpenQuickJump,
  onChangeRole,
  onRequestExpandFooter,
  onSignOut,
  onItemSelect,
}: AdminSidebarProps) {
  const { t } = useTranslation('common');
  const [navFilterQuery, setNavFilterQuery] = useState('');
  const pinLabel = isPinned ? t('shell.unpinSidebar') : t('shell.pinSidebar');

  const filteredGroups = useMemo(() => {
    const q = navFilterQuery.trim().toLowerCase();
    if (!q || !isExpanded) return visibleGroups;

    return visibleGroups
      .map((group) => {
        const groupTitleMatches = t(group.labelKey).toLowerCase().includes(q);
        if (groupTitleMatches) return group;

        const matchingItems = group.items
          .map((item) => {
            const labelMatches = t(item.labelKey).toLowerCase().includes(q);
            const pathMatches = item.path.toLowerCase().includes(q);
            if (labelMatches || pathMatches) return item;

            if (item.children && item.children.length > 0) {
              const matchingChildren = item.children.filter(
                (child) =>
                  t(child.labelKey).toLowerCase().includes(q) ||
                  child.path.toLowerCase().includes(q),
              );
              if (matchingChildren.length > 0) {
                return { ...item, children: matchingChildren };
              }
            }
            return null;
          })
          .filter((item): item is NonNullable<typeof item> => item !== null);

        if (matchingItems.length === 0) return null;
        return { ...group, items: matchingItems };
      })
      .filter((group): group is AdminNavGroup => group !== null);
  }, [isExpanded, navFilterQuery, t, visibleGroups]);

  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Header: Brand logo + titles + end-aligned Pin toggle (hidden in mini mode) */}
      <div
        className={`flex items-center border-b border-line-subtle px-3.5 py-4 ${
          isExpanded ? 'justify-between gap-2.5' : 'justify-center'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <AppIcon name="hamoulaLogo" size="lg" />
          {isExpanded && (
            <div className="min-w-0 whitespace-nowrap transition-opacity duration-200">
              <p className="truncate text-[16px] font-bold text-ink">
                {t('brand.name')}
              </p>
              <p className="truncate text-[11.5px] font-semibold text-ink-muted">
                {t('brand.subtitle')}
              </p>
            </div>
          )}
        </div>

        {isExpanded && showPinToggle && onTogglePin && (
          <button
            type="button"
            data-testid="sidebar-pin-toggle"
            onClick={onTogglePin}
            aria-label={pinLabel}
            aria-pressed={isPinned}
            title={pinLabel}
            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              isPinned
                ? 'border-primary-border bg-primary-soft text-primary-text'
                : 'border-line-subtle bg-surface-subtle text-ink-muted hover:border-line hover:text-ink'
            }`}
          >
            <AppIcon name={isPinned ? 'pinLocked' : 'pinUnlocked'} size="sm" />
          </button>
        )}

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={t('shell.closeMenu')}
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle text-ink-secondary lg:hidden"
          >
            <AppIcon name="close" size="sm" />
          </button>
        )}
      </div>

      {/* Quick search: live inline sidebar filter + Ctrl+K QuickJump trigger */}
      <div className="px-3 pt-3.5">
        {isExpanded ? (
          <div className="flex min-h-[42px] w-full items-center gap-2 rounded-[12px] border border-line-subtle bg-surface-subtle px-3 transition-colors focus-within:border-primary focus-within:bg-surface">
            <AppIcon name="search" size="sm" className="shrink-0 text-ink-muted" />
            <input
              type="search"
              data-testid="sidebar-filter-input"
              value={navFilterQuery}
              onChange={(e) => setNavFilterQuery(e.target.value)}
              placeholder={t('shell.quickSearchPlaceholder')}
              aria-label={t('shell.quickSearchPlaceholder')}
              className="min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none"
            />
            {navFilterQuery ? (
              <button
                type="button"
                onClick={() => setNavFilterQuery('')}
                aria-label={t('actions.clear', { defaultValue: 'مسح' })}
                className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink"
              >
                <AppIcon name="close" size="xs" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenQuickJump}
                title={t('shell.quickSearchTitle')}
                className="shrink-0 cursor-pointer"
              >
                <kbd
                  dir="ltr"
                  className="rounded-[6px] border border-line bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-ink-secondary hover:border-primary hover:text-primary-text"
                >
                  {`${getModKeySymbol()}+K`}
                </kbd>
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenQuickJump}
            aria-label={t('shell.quickSearchTitle')}
            title={`${t('shell.quickSearchTitle')} (${getModKeySymbol()}+K)`}
            className="admin-btn-press mx-auto flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-[12px] border border-line-subtle bg-surface-subtle text-ink-muted transition-colors hover:border-primary/50 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <AppIcon name="search" size="sm" />
          </button>
        )}
      </div>

      {/* Navigation groups & auto-collapsing submenus */}
      <AdminSidebarNav
        visibleGroups={filteredGroups}
        isExpanded={isExpanded}
        currentPathname={currentPathname}
        onItemSelect={onItemSelect}
      />

      {/* Footer: full Role card + Sign Out when expanded, centered icons when collapsed */}
      <div className="border-t border-line-subtle p-3">
        {isExpanded ? (
          <>
            {showRoleSwitcher && onChangeRole && (
              <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                <p className="truncate text-[11px] font-semibold text-ink-muted">
                  {t('roles.switchRoleLabel')}
                </p>
                <SearchableSelect
                  id="admin-role-preview"
                  name="activeRole"
                  aria-label={t('roles.switchRoleLabel')}
                  value={role}
                  onValueChange={(value) => onChangeRole(value as AdminPortalRole)}
                  className="mt-1.5 min-h-[38px] w-full cursor-pointer rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] font-bold text-ink focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {ALL_ROLES.map((itemRole) => (
                    <option key={itemRole} value={itemRole}>
                      {t(`roles.${itemRole}`)}
                    </option>
                  ))}
                </SearchableSelect>
              </div>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="admin-btn-press mt-2.5 flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-line-subtle bg-surface px-3 text-[13px] font-semibold whitespace-nowrap text-ink-secondary transition-colors hover:border-line hover:text-ink"
            >
              <AppIcon name="logOut" size="sm" />
              <span>{t('shell.signOut')}</span>
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2">
            {showRoleSwitcher && onRequestExpandFooter && (
              <button
                type="button"
                onClick={onRequestExpandFooter}
                aria-label={`${t('roles.switchRoleLabel')}: ${t(`roles.${role}`)}`}
                title={`${t('roles.switchRoleLabel')}: ${t(`roles.${role}`)}`}
                className="admin-btn-press flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-[12px] border border-line-subtle bg-surface-subtle text-ink-secondary transition-colors hover:border-primary/40 hover:text-ink"
              >
                <AppIcon name="user" size="sm" />
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              aria-label={t('shell.signOut')}
              title={t('shell.signOut')}
              className="admin-btn-press flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-[12px] border border-line-subtle bg-surface text-ink-secondary transition-colors hover:border-line hover:text-ink"
            >
              <AppIcon name="logOut" size="sm" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
