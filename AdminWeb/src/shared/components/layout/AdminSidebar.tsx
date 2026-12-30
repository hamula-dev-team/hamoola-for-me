import { useTranslation } from 'react-i18next';
import type { AdminPortalRole } from '../../admin/types.ts';
import type { AdminNavGroup } from '../../config/navigationMap.ts';
import { getModKeySymbol } from '../../keyboard/keyboardUtils.ts';
import { AppIcon } from '../icons/AppIcon.tsx';
import { SearchableSelect } from '../ui/SearchableSelect.tsx';
import { AdminSidebarNav } from './AdminSidebarNav.tsx';

const ALL_ROLES: AdminPortalRole[] = ['Admin', 'FinanceAdmin', 'SuperAdmin'];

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
  const pinLabel = isPinned ? t('shell.unpinSidebar') : t('shell.pinSidebar');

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

      {/* Quick search Ctrl+K trigger: compact icon button in mini mode, full modal trigger when expanded */}
      <div className="px-3 pt-3.5">
        {isExpanded ? (
          <button
            type="button"
            data-testid="sidebar-quick-jump-trigger"
            onClick={onOpenQuickJump}
            className="admin-btn-press flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] border border-line-subtle bg-surface-subtle px-3 text-[13px] whitespace-nowrap text-ink-muted transition-colors hover:border-primary/50 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="flex items-center gap-2">
              <AppIcon name="search" size="sm" />
              <span>{t('shell.quickSearchPlaceholder')}</span>
            </span>
            <kbd
              dir="ltr"
              className="rounded-[6px] border border-line bg-surface px-1.5 py-0.5 text-[11px] font-semibold text-ink-secondary"
            >
              {`${getModKeySymbol()}+K`}
            </kbd>
          </button>
        ) : (
          <button
            type="button"
            data-testid="sidebar-quick-jump-trigger"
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
        visibleGroups={visibleGroups}
        isExpanded={isExpanded}
        currentPathname={currentPathname}
        onItemSelect={onItemSelect}
      />

      {/* Footer: full Role card + Sign Out when expanded, centered icons when collapsed */}
      <div className="border-t border-line-subtle p-3">
        {isExpanded ? (
          <>
            {showRoleSwitcher && onChangeRole ? (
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
            ) : (
              showRoleSwitcher && (
                <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
                  <p className="truncate text-[11px] font-semibold text-ink-muted">
                    {t('roles.switchRoleLabel')}
                  </p>
                  <p className="mt-1 truncate text-[12.5px] font-bold text-ink">
                    {t(`roles.${role}`)}
                  </p>
                </div>
              )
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
