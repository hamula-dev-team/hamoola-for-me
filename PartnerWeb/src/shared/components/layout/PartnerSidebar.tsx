import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router-dom';
import type { PartnerDevAccountKey } from '../../auth/partnerSessionContext.ts';
import type { PartnerNavGroup } from '../../config/navigationMap.ts';
import { getModKeySymbol } from '../../keyboard/keyboardUtils.ts';
import { AppIcon } from '../icons/AppIcon.tsx';
import { SearchableSelect } from '../ui/SearchableSelect.tsx';

export interface PartnerSidebarUserCard {
  customerCode: string | null;
  fullName: string;
  phoneDisplay: string;
}

export interface PartnerSidebarProps {
  visibleGroups: PartnerNavGroup[];
  accountKey: PartnerDevAccountKey;
  authenticatedUser?: PartnerSidebarUserCard | null;
  isExpanded: boolean;
  isPinned: boolean;
  onTogglePin: () => void;
  onOpenQuickJump: () => void;
  onChangeAccount: (next: PartnerDevAccountKey) => void;
  onSignOut?: () => void;
  onCloseMobile?: () => void;
}

export function PartnerSidebar({
  visibleGroups,
  accountKey,
  authenticatedUser,
  isExpanded,
  isPinned,
  onTogglePin,
  onOpenQuickJump,
  onChangeAccount,
  onSignOut,
  onCloseMobile,
}: PartnerSidebarProps) {
  const { t } = useTranslation('common');
  const [navFilterQuery, setNavFilterQuery] = useState('');

  const filteredGroups = useMemo(() => {
    const q = navFilterQuery.trim().toLowerCase();
    if (!q || !isExpanded) return visibleGroups;

    return visibleGroups
      .map((group) => {
        const groupMatches = t(group.labelKey).toLowerCase().includes(q);
        if (groupMatches) return group;

        const matchingItems = group.items.filter(
          (item) =>
            t(item.labelKey).toLowerCase().includes(q) ||
            item.path.toLowerCase().includes(q),
        );
        if (matchingItems.length === 0) return null;
        return { ...group, items: matchingItems };
      })
      .filter((group): group is PartnerNavGroup => group !== null);
  }, [isExpanded, navFilterQuery, t, visibleGroups]);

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
              className={`partner-btn-press inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[9px] border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isPinned
                  ? 'border-primary-border bg-primary-soft text-primary-text hover:bg-primary/15'
                  : 'border-line-subtle bg-surface-subtle text-ink-muted hover:border-line hover:text-ink'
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

      {/* Live inline quick filter + Ctrl/Cmd+K QuickJump trigger */}
      <div className="px-2.5 pt-3">
        {isExpanded ? (
          <div className="flex min-h-[40px] w-full items-center gap-2 rounded-[12px] border border-line-subtle bg-surface-subtle px-3 transition-colors focus-within:border-primary focus-within:bg-surface">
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
            className="partner-btn-press mx-auto flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-[12px] border border-line-subtle bg-surface-subtle text-ink-muted hover:border-primary/50 hover:text-ink"
          >
            <AppIcon name="search" size="sm" />
          </button>
        )}
      </div>

      <nav
        aria-label={t('shell.navAriaLabel')}
        className="flex-1 space-y-4 overflow-x-hidden overflow-y-auto px-2.5 py-3.5"
      >
        {filteredGroups.map((group, idx) => (
          <div key={group.id}>
            {isExpanded ? (
              <p className="truncate px-2.5 text-[11px] font-bold tracking-wide whitespace-nowrap text-ink-muted">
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
                          ? `partner-btn-press flex min-h-[42px] items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-[13.5px] font-semibold ${tone}`
                          : `partner-btn-press mx-auto flex h-[42px] w-[42px] items-center justify-center rounded-[12px] ${tone}`;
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

      {/* Footer: Authenticated identity card + Sign Out (or dev account switcher fallback) */}
      <div
        className={`border-t border-line-subtle ${isExpanded ? 'space-y-2 p-3' : 'flex flex-col items-center gap-2 px-2 py-3'}`}
      >
        {authenticatedUser ? (
          isExpanded ? (
            <>
              <div className="flex items-center gap-2.5 rounded-[12px] border border-line-subtle bg-surface-subtle px-3 py-2.5">
                <AppIcon
                  name="user"
                  size="md"
                  className="shrink-0 text-primary-text"
                />
                <div className="min-w-0 flex-1 text-start">
                  {authenticatedUser.customerCode && (
                    <p
                      dir="ltr"
                      className="truncate text-start text-[11px] font-bold tracking-wide text-primary-text tabular-nums"
                    >
                      {authenticatedUser.customerCode}
                    </p>
                  )}
                  <p className="truncate text-[13px] font-bold text-ink">
                    {authenticatedUser.fullName}
                  </p>
                  {authenticatedUser.phoneDisplay && (
                    <p
                      dir="ltr"
                      className="truncate text-start text-[11px] font-semibold text-ink-muted tabular-nums"
                    >
                      {authenticatedUser.phoneDisplay}
                    </p>
                  )}
                </div>
              </div>

              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="partner-btn-press flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-line-subtle bg-surface px-3 text-[13px] font-semibold whitespace-nowrap text-ink-secondary transition-colors hover:border-danger-border hover:bg-danger-soft hover:text-danger-strong"
                >
                  <AppIcon name="log-out" size="sm" directional />
                  <span>{t('actions.logout')}</span>
                </button>
              )}
            </>
          ) : (
            <>
              <div
                title={`${authenticatedUser.fullName}${authenticatedUser.customerCode ? ` (${authenticatedUser.customerCode})` : ''}`}
                className="flex h-[38px] w-[38px] items-center justify-center rounded-[10px] border border-line-subtle bg-surface-subtle text-primary-text"
              >
                <AppIcon name="user" size="sm" />
              </div>
              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label={t('actions.logout')}
                  title={t('actions.logout')}
                  className="partner-btn-press flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle bg-surface text-ink-secondary transition-colors hover:border-danger-border hover:bg-danger-soft hover:text-danger-strong"
                >
                  <AppIcon name="log-out" size="sm" directional />
                </button>
              )}
            </>
          )
        ) : isExpanded ? (
          <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-2.5">
            <label
              htmlFor="partner-account-switcher"
              className="block text-[11px] font-bold text-ink-muted"
            >
              {t('accounts.switchLabel')}
            </label>
            <SearchableSelect
              id="partner-account-switcher"
              value={accountKey}
              onValueChange={(value) =>
                onChangeAccount(value as PartnerDevAccountKey)
              }
              className="mt-1.5 w-full cursor-pointer rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-[12.5px] font-semibold text-ink outline-none focus:border-primary"
            >
              <option value="partnerAlpha">{t('accounts.partnerAlpha')}</option>
              <option value="partnerBeta">{t('accounts.partnerBeta')}</option>
            </SearchableSelect>
          </div>
        ) : (
          <div
            title={t(`accounts.${accountKey}`)}
            className="mx-auto flex h-[38px] w-[38px] items-center justify-center rounded-[10px] border border-line-subtle bg-surface-subtle text-ink-secondary"
          >
            <AppIcon name="user" size="sm" />
          </div>
        )}
      </div>
    </div>
  );
}
