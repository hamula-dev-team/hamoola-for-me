import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import type { ShipperProfileType } from '../../auth/shipperSessionContext.ts';
import type { ShipperNavGroup } from '../../config/navigationMap.ts';
import { getModKeySymbol } from '../../keyboard/keyboardUtils.ts';
import { AppIcon } from '../icons/AppIcon.tsx';

export interface ShipperSidebarProps {
  visibleGroups: ShipperNavGroup[];
  profileType: ShipperProfileType;
  isExpanded: boolean;
  isPinned: boolean;
  isOverlayHover: boolean;
  onTogglePin: () => void;
  onOpenQuickJump: () => void;
  onChangeProfile: (next: ShipperProfileType) => void;
  onCloseMobile?: () => void;
}

export function ShipperSidebar({
  visibleGroups,
  profileType,
  isExpanded,
  isPinned,
  isOverlayHover,
  onTogglePin,
  onOpenQuickJump,
  onChangeProfile,
  onCloseMobile,
}: ShipperSidebarProps) {
  const { t } = useTranslation('common');

  return (
    <div className="flex h-full flex-col overflow-hidden bg-surface">
      <div
        className={`flex items-center border-b border-line-subtle py-4 ${
          isExpanded ? 'justify-between gap-2.5 px-4' : 'justify-center px-2'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            title={t('brand.name')}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-primary-border bg-primary-soft"
          >
            <AppIcon name="hamoulaLogo" size="md" />
          </span>

          {isExpanded && (
            <div className="min-w-0 whitespace-nowrap">
              <p className="truncate text-[14.5px] font-bold leading-tight text-ink">
                {t('brand.name')}
              </p>
              <p className="truncate text-[11.5px] font-semibold text-ink-muted">
                {t('brand.subtitle')}
              </p>
            </div>
          )}
        </div>

        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label={t('shell.closeMenu')}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-ink-muted hover:bg-canvas hover:text-ink"
          >
            <AppIcon name="close" size="sm" />
          </button>
        ) : (
          isExpanded && (
            <button
              type="button"
              data-testid="sidebar-pin-toggle"
              onClick={onTogglePin}
              aria-pressed={isPinned}
              aria-label={
                isPinned ? t('shell.unpinSidebar') : t('shell.pinSidebar')
              }
              title={
                isPinned ? t('shell.unpinSidebar') : t('shell.pinSidebar')
              }
              className={`shipper-btn-press inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isPinned
                  ? 'bg-primary-soft text-primary-text hover:bg-primary/15'
                  : 'text-ink-muted hover:bg-canvas hover:text-ink'
              }`}
            >
              <AppIcon
                name={isPinned ? 'pinLocked' : 'pinUnlocked'}
                size="sm"
              />
            </button>
          )
        )}
      </div>

      {/* Quick Jump Ctrl/Cmd+K trigger */}
      <div className="px-2.5 pt-3">
        {isExpanded ? (
          <button
            type="button"
            onClick={onOpenQuickJump}
            className="shipper-btn-press flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] border border-line-subtle bg-surface-subtle px-3 text-[13px] whitespace-nowrap text-ink-muted hover:border-primary/50 hover:text-ink"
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
            onClick={onOpenQuickJump}
            aria-label={t('shell.quickSearchTitle')}
            title={`${t('shell.quickSearchTitle')} (${getModKeySymbol()}+K)`}
            className="shipper-btn-press mx-auto flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-[12px] border border-line-subtle bg-surface-subtle text-ink-muted hover:border-primary/50 hover:text-ink"
          >
            <AppIcon name="search" size="sm" />
          </button>
        )}
      </div>

      <nav
        aria-label={t('shell.navAriaLabel')}
        className="flex-1 space-y-4 overflow-x-hidden overflow-y-auto px-2.5 py-3.5"
      >
        {visibleGroups.map((group, idx) => (
          <div key={group.id}>
            {isExpanded ? (
              <p className="truncate px-2.5 text-[11px] font-bold tracking-wide text-ink-muted whitespace-nowrap">
                {t(group.labelKey)}
              </p>
            ) : (
              idx > 0 && (
                <div
                  aria-hidden="true"
                  className="mx-auto my-2 h-px w-8 bg-line-subtle"
                />
              )
            )}

            <ul className={isExpanded ? 'mt-1.5 space-y-1' : 'space-y-1.5'}>
              {group.items.map((item) => {
                const label = t(item.labelKey);
                return (
                  <li key={item.id}>
                    <NavLink
                      to={item.path}
                      onClick={() => onCloseMobile?.()}
                      title={isExpanded ? undefined : label}
                      aria-label={label}
                      className={({ isActive }) => {
                        const tone = isActive
                          ? 'bg-primary text-on-accent shadow-xs'
                          : 'text-ink-body hover:bg-surface-subtle hover:text-ink';
                        return isExpanded
                          ? `shipper-btn-press flex min-h-[42px] items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-[13.5px] font-semibold ${tone}`
                          : `shipper-btn-press mx-auto flex h-[42px] w-[42px] items-center justify-center rounded-[12px] ${tone}`;
                      }}
                    >
                      {({ isActive }) =>
                        isExpanded ? (
                          <>
                            <span className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
                              <AppIcon name={item.icon} size="sm" />
                              <span className="truncate">{label}</span>
                            </span>
                            {item.badge === 'planned' ? (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                                  isActive
                                    ? 'bg-on-accent/15 text-on-accent'
                                    : 'bg-canvas text-ink-muted'
                                }`}
                              >
                                {t('shell.plannedBadge')}
                              </span>
                            ) : (
                              isActive && (
                                <span
                                  aria-hidden="true"
                                  className="inline-block h-1.5 w-1.5 rounded-full bg-copper-accent"
                                />
                              )
                            )}
                          </>
                        ) : (
                          <AppIcon name={item.icon} size="sm" />
                        )
                      }
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div
        className={`border-t border-line-subtle ${isExpanded ? 'p-3' : 'px-2 py-3'}`}
      >
        {isExpanded ? (
          <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-2.5">
            <label
              htmlFor="shipper-profile-switcher"
              className="block text-[11px] font-bold text-ink-muted"
            >
              {t('profiles.switchLabel')}
            </label>
            <select
              id="shipper-profile-switcher"
              value={profileType}
              onChange={(e) =>
                onChangeProfile(e.target.value as ShipperProfileType)
              }
              className="mt-1.5 w-full cursor-pointer rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-[12.5px] font-semibold text-ink outline-none focus:border-primary"
            >
              <option value="Commercial">{t('profiles.Commercial')}</option>
              <option value="Individual">{t('profiles.Individual')}</option>
            </select>
          </div>
        ) : (
          <div
            title={t(`profiles.${profileType}`)}
            className="mx-auto flex h-[38px] w-[38px] items-center justify-center rounded-[10px] border border-line-subtle bg-surface-subtle text-ink-secondary"
          >
            <AppIcon name="user" size="sm" />
          </div>
        )}
      </div>

      {isOverlayHover && (
        <span aria-hidden="true" className="sr-only">
          overlay
        </span>
      )}
    </div>
  );
}
