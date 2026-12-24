import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import type { AdminNavGroup } from '../../config/navigationMap.ts';
import { AppIcon } from '../icons/AppIcon.tsx';

export interface AdminSidebarNavProps {
  visibleGroups: AdminNavGroup[];
  isExpanded: boolean;
  currentPathname: string;
  onItemSelect: () => void;
}

/**
 * Role-scoped sidebar navigation list adapting between labelled groups with nested submenus
 * when expanded and centered icon-only links with horizontal dividers in mini mode.
 */
export function AdminSidebarNav({
  visibleGroups,
  isExpanded,
  currentPathname,
  onItemSelect,
}: AdminSidebarNavProps) {
  const { t } = useTranslation('common');

  return (
    <nav
      aria-label={t('shell.navAriaLabel')}
      className="sidebar-scroll flex-1 space-y-4 overflow-x-hidden overflow-y-auto px-2.5 py-3.5"
    >
      {visibleGroups.map((group, groupIndex) => (
        <div key={group.id}>
          {isExpanded ? (
            <p className="truncate px-2.5 text-[11px] font-bold tracking-wide text-ink-muted whitespace-nowrap transition-opacity duration-200">
              {t(group.labelKey)}
            </p>
          ) : (
            groupIndex > 0 && (
              <div
                aria-hidden="true"
                className="mx-auto my-2 h-px w-8 bg-line-subtle"
              />
            )
          )}

          <ul className={isExpanded ? 'mt-1.5 space-y-1' : 'space-y-1.5'}>
            {group.items.map((item) => {
              const hasSubItems = Boolean(item.children && item.children.length > 0);
              const sectionActive = hasSubItems && currentPathname.startsWith(item.path);
              const itemLabel = t(item.labelKey);

              return (
                <li key={item.id}>
                  <NavLink
                    to={item.path}
                    end={hasSubItems}
                    onClick={onItemSelect}
                    title={isExpanded ? undefined : itemLabel}
                    aria-label={itemLabel}
                    className={({ isActive }) => {
                      const activeHighlight =
                        isActive && !hasSubItems
                          ? 'bg-primary text-on-accent shadow-xs'
                          : sectionActive
                            ? !isExpanded
                              ? 'bg-primary text-on-accent shadow-xs'
                              : 'bg-primary-soft text-primary-text'
                            : 'text-ink-body hover:bg-surface-subtle hover:text-ink';

                      return isExpanded
                        ? `admin-btn-press group flex min-h-[42px] items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-[13.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${activeHighlight}`
                        : `admin-btn-press group mx-auto flex h-[42px] w-[42px] items-center justify-center rounded-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${activeHighlight}`;
                    }}
                  >
                    {({ isActive }) =>
                      isExpanded ? (
                        <>
                          <span className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
                            <AppIcon name={item.icon} size="sm" />
                            <span className="truncate leading-snug">{itemLabel}</span>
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
                            {item.badge === 'advanced' && (
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                                  isActive
                                    ? 'bg-on-accent/15 text-on-accent'
                                    : 'bg-primary-soft text-primary-text'
                                }`}
                              >
                                {t('shell.advancedBadge')}
                              </span>
                            )}
                            {hasSubItems && (
                              <AppIcon
                                name="chevronDown"
                                size="xs"
                                className={`transition-transform ${sectionActive ? 'rotate-180' : ''}`}
                              />
                            )}
                            {isActive && !hasSubItems && (
                              <span
                                aria-hidden="true"
                                className="inline-block h-1.5 w-1.5 rounded-full bg-copper-accent"
                              />
                            )}
                          </span>
                        </>
                      ) : (
                        <AppIcon name={item.icon} size="sm" />
                      )
                    }
                  </NavLink>

                  {isExpanded && hasSubItems && item.children && (
                    <ul className="mt-1 space-y-0.5 border-s border-line-subtle ms-5 ps-2.5">
                      {item.children.map((sub) => (
                        <li key={sub.id}>
                          <NavLink
                            to={sub.path}
                            end={sub.end}
                            onClick={onItemSelect}
                            className={({ isActive }) =>
                              `flex min-h-[36px] items-center justify-between rounded-[10px] px-2.5 py-1.5 text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
                                isActive
                                  ? 'bg-primary text-on-accent shadow-xs'
                                  : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                              }`
                            }
                          >
                            {({ isActive }) => (
                              <>
                                <span className="truncate">{t(sub.labelKey)}</span>
                                {isActive && (
                                  <span
                                    aria-hidden="true"
                                    className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-copper-accent"
                                  />
                                )}
                              </>
                            )}
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
