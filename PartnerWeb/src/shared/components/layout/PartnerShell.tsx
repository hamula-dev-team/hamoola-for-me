import { type ReactNode, useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { usePartnerSession as usePartnerDevSession } from '../../auth/partnerSessionContext.ts';
import { PARTNER_NAVIGATION_GROUPS } from '../../config/navigationMap.ts';
import { ConnectivityBanner } from '../../connectivity/ConnectivityBanner.tsx';
import { useEscapeLayer } from '../../keyboard/useEscapeLayer.ts';
import { usePortalShortcuts } from '../../keyboard/usePortalShortcuts.ts';
import { useOptionalPartnerNotifications } from '../../notifications/notificationsContext.ts';
import { PartnerSessionContext } from '../../session/partnerSession.ts';
import { AppIcon } from '../icons/AppIcon.tsx';
import { LanguageSwitcherPill } from '../LanguageSwitcherPill.tsx';
import { ThemeSwitcherPill } from '../ThemeSwitcherPill.tsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal.tsx';
import {
  PartnerSidebar,
  type PartnerSidebarUserCard,
} from './PartnerSidebar.tsx';
import { QuickJumpModal } from './QuickJumpModal.tsx';

export interface PartnerShellProps {
  breadcrumb: string[];
  statusBadge?: string;
  children: ReactNode;
}

const PIN_STORAGE_KEY = 'hamoola.partnerweb.sidebarPinned';

function readInitialPinned(): boolean {
  try {
    return window.localStorage.getItem(PIN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function PartnerShell({
  breadcrumb,
  statusBadge,
  children,
}: PartnerShellProps) {
  const { t } = useTranslation('common');
  const { accountKey, setAccountKey } = usePartnerDevSession();
  const authSession = useContext(PartnerSessionContext);
  const notificationsCtx = useOptionalPartnerNotifications();
  const unreadCount = notificationsCtx?.unreadCount ?? 0;
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [isPinned, setIsPinned] = useState<boolean>(readInitialPinned);
  const [isHovered, setIsHovered] = useState(false);

  const authUser = authSession?.user ?? null;

  const authenticatedUserCard = useMemo<PartnerSidebarUserCard | null>(() => {
    if (!authUser) return null;
    return {
      firstName: authUser.firstName?.trim() || t('brand.portalName'),
      accountLabel: t('accounts.roleBadge'),
    };
  }, [authUser, t]);

  const handleSignOut = authSession
    ? () => setSignOutConfirmOpen(true)
    : undefined;

  const confirmSignOut = () => {
    if (!authSession) return;
    setSignOutConfirmOpen(false);
    authSession.signOut();
    navigate('/login', { replace: true });
  };

  const cancelSignOut = () => setSignOutConfirmOpen(false);

  const isExpanded = isPinned || isHovered;

  const allNavItems = useMemo(
    () => PARTNER_NAVIGATION_GROUPS.flatMap((group) => group.items),
    [],
  );

  const filteredQuickItems = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return allNavItems;
    return allNavItems.filter((item) =>
      t(item.labelKey).toLowerCase().includes(q),
    );
  }, [allNavItems, quickQuery, t]);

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

  const openQuickJump = () => {
    setQuickQuery('');
    setQuickJumpOpen(true);
  };

  const handleTogglePin = () => {
    setIsPinned((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(PIN_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors cleanly.
      }
      if (next) setIsHovered(false);
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <ConnectivityBanner />

      <aside
        data-testid="desktop-sidebar"
        data-pinned={isPinned}
        data-expanded={isExpanded}
        onMouseEnter={() => {
          if (!isPinned) setIsHovered(true);
        }}
        onMouseLeave={() => {
          if (!isPinned) setIsHovered(false);
        }}
        style={{ width: isExpanded ? '260px' : '72px' }}
        className={`fixed inset-y-0 start-0 hidden shrink-0 border-e border-line-subtle bg-surface transition-[width,box-shadow] duration-250 ease-in-out lg:flex lg:flex-col ${
          !isPinned && isHovered ? 'z-40 shadow-2xl' : 'z-20'
        }`}
      >
        <PartnerSidebar
          visibleGroups={PARTNER_NAVIGATION_GROUPS}
          accountKey={accountKey}
          authenticatedUser={authenticatedUserCard}
          isExpanded={isExpanded}
          isPinned={isPinned}
          onTogglePin={handleTogglePin}
          onOpenQuickJump={openQuickJump}
          onChangeAccount={setAccountKey}
          onSignOut={handleSignOut}
        />
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="partner-backdrop-in fixed inset-0 bg-scrim"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={t('nav.mobileMenuAria', { defaultValue: 'القائمة الجانبية' })}
            className="relative z-10 flex w-[264px] max-w-[85vw] flex-col border-e border-line-subtle bg-surface shadow-2xl"
          >
            <PartnerSidebar
              visibleGroups={PARTNER_NAVIGATION_GROUPS}
              accountKey={accountKey}
              authenticatedUser={authenticatedUserCard}
              isExpanded
              isPinned
              onTogglePin={() => {}}
              onOpenQuickJump={() => {
                setMobileMenuOpen(false);
                openQuickJump();
              }}
              onChangeAccount={setAccountKey}
              onSignOut={handleSignOut}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />
          </aside>
        </div>
      )}

      <div
        data-testid="partner-main-workspace"
        className={`flex min-w-0 flex-1 flex-col lg:[transition:padding-inline-start_0.25s_cubic-bezier(0.4,0,0.2,1)] ${
          isPinned ? 'lg:ps-[260px]' : 'lg:ps-[72px]'
        }`}
      >
        <header className="sticky top-0 z-20 flex min-h-[64px] flex-wrap items-center justify-between gap-3 border-b border-line-subtle bg-surface/95 px-4 py-2.5 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('shell.openMenu')}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle bg-surface text-ink lg:hidden"
            >
              <AppIcon name="menu" size="sm" />
            </button>

            <nav aria-label={t('shell.breadcrumbAriaLabel')}>
              <ol className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-semibold">
                {breadcrumb.map((part, idx) => (
                  <li key={`${part}-${idx}`} className="flex items-center gap-1.5">
                    {idx > 0 && (
                      <AppIcon
                        name="chevronRight"
                        size="xs"
                        flipInRtl
                        className="text-ink-faint"
                      />
                    )}
                    <span
                      className={
                        idx === breadcrumb.length - 1
                          ? 'font-bold text-ink'
                          : 'text-ink-muted'
                      }
                    >
                      {part}
                    </span>
                  </li>
                ))}
              </ol>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {statusBadge && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-border bg-primary-soft px-3 py-1 text-[12px] font-bold text-primary-text">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-copper-accent" />
                <span>{statusBadge}</span>
              </span>
            )}
            <span className="hidden rounded-full border border-line-subtle bg-canvas px-3 py-1 text-[12px] font-semibold text-ink-secondary sm:inline-flex">
              {authenticatedUserCard
                ? `${authenticatedUserCard.firstName} • ${authenticatedUserCard.accountLabel}`
                : `${t('accounts.roleBadge')} • ${t(`accounts.${accountKey}`)}`}
            </span>
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-label={t('nav.items.notifications')}
              className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-line-subtle bg-surface text-ink hover:bg-surface-hover"
            >
              <AppIcon name="bell" size="sm" />
              {unreadCount > 0 && (
                <span className="absolute -end-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 text-[10px] font-extrabold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <ThemeSwitcherPill />
            <LanguageSwitcherPill />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1920px] flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          {children}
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
        onCancel={cancelSignOut}
      />
    </div>
  );
}
