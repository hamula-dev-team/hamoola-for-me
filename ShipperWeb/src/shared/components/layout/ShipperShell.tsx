import { type ReactNode, useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useShipperSession as useShipperProfileSession } from '../../auth/shipperSessionContext.ts';
import { SHIPPER_NAVIGATION_GROUPS } from '../../config/navigationMap.ts';
import { useEscapeLayer } from '../../keyboard/useEscapeLayer.ts';
import { usePortalShortcuts } from '../../keyboard/usePortalShortcuts.ts';
import { ShipperSessionContext } from '../../session/shipperSession.ts';
import {
  buildVerificationEventKey,
  dismissSidebarPulse,
  isSidebarPulseDismissed,
} from '../../session/verificationPulseState.ts';
import { AppIcon } from '../icons/AppIcon.tsx';
import { LanguageSwitcherPill } from '../LanguageSwitcherPill.tsx';
import { ThemeSwitcherPill } from '../ThemeSwitcherPill.tsx';
import { ConfirmDialog } from '../ui/ConfirmDialog.tsx';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal.tsx';
import { QuickJumpModal } from './QuickJumpModal.tsx';
import {
  ShipperSidebar,
  type ShipperSidebarUserCard,
} from './ShipperSidebar.tsx';

export interface ShipperShellProps {
  breadcrumb: string[];
  statusBadge?: string;
  headerActions?: ReactNode;
  banner?: ReactNode;
  children: ReactNode;
}

const PIN_STORAGE_KEY = 'hamoola.shipperweb.sidebarPinned';

function readInitialPinned(): boolean {
  try {
    return window.localStorage.getItem(PIN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function ShipperShell({
  breadcrumb,
  statusBadge,
  headerActions,
  banner,
  children,
}: ShipperShellProps) {
  const { t } = useTranslation('common');
  const { profileType, setProfileType } = useShipperProfileSession();
  const authSession = useContext(ShipperSessionContext);
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [isPinned, setIsPinned] = useState<boolean>(readInitialPinned);
  const [isHovered, setIsHovered] = useState(false);

  const authUser = authSession?.user ?? null;
  const pulseEventKey = buildVerificationEventKey(authUser);
  const [dismissedKey, setDismissedKey] = useState<string | null>(() =>
    pulseEventKey && isSidebarPulseDismissed(pulseEventKey)
      ? pulseEventKey
      : null,
  );
  const activeSidebarPulseStatus: 'APPROVED' | 'REJECTED' | null =
    authUser &&
    pulseEventKey &&
    dismissedKey !== pulseEventKey &&
    !isSidebarPulseDismissed(pulseEventKey) &&
    (authUser.identity.status === 'REJECTED' ||
      authUser.identity.status === 'APPROVED')
      ? authUser.identity.status
      : null;

  const authenticatedUserCard = useMemo<ShipperSidebarUserCard | null>(() => {
    if (!authUser) return null;
    return {
      firstName: authUser.firstName.trim() || t('brand.portalTitle'),
      accountLabel: t(`profiles.${profileType}`),
    };
  }, [authUser, profileType, t]);

  const handleDismissDocumentsPulse = () => {
    if (pulseEventKey) {
      dismissSidebarPulse(pulseEventKey);
      setDismissedKey(pulseEventKey);
    }
  };

  const handleSignOut = authSession
    ? () => setSignOutConfirmOpen(true)
    : undefined;

  const confirmSignOut = () => {
    if (!authSession) return;
    setSignOutConfirmOpen(false);
    authSession.signOut();
    navigate('/login', { replace: true });
  };

  const cancelSignOut = () => {
    setSignOutConfirmOpen(false);
  };

  const isExpanded = isPinned || isHovered;

  const visibleGroups = useMemo(
    () =>
      SHIPPER_NAVIGATION_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) => item.profiles.includes(profileType)),
      })).filter((group) => group.items.length > 0),
    [profileType],
  );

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
        <ShipperSidebar
          visibleGroups={visibleGroups}
          profileType={profileType}
          authenticatedUser={authenticatedUserCard}
          documentsPulseStatus={activeSidebarPulseStatus}
          isExpanded={isExpanded}
          isPinned={isPinned}
          isOverlayHover={!isPinned && isHovered}
          onTogglePin={handleTogglePin}
          onOpenQuickJump={openQuickJump}
          onChangeProfile={setProfileType}
          onDismissDocumentsPulse={handleDismissDocumentsPulse}
          onSignOut={handleSignOut}
        />
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="shipper-backdrop-in fixed inset-0 bg-scrim"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-[264px] max-w-[85vw] flex-col border-e border-line-subtle bg-surface shadow-2xl">
            <ShipperSidebar
              visibleGroups={visibleGroups}
              profileType={profileType}
              authenticatedUser={authenticatedUserCard}
              documentsPulseStatus={activeSidebarPulseStatus}
              isExpanded
              isPinned
              isOverlayHover={false}
              onTogglePin={() => {}}
              onOpenQuickJump={() => {
                setMobileMenuOpen(false);
                openQuickJump();
              }}
              onChangeProfile={setProfileType}
              onDismissDocumentsPulse={handleDismissDocumentsPulse}
              onSignOut={handleSignOut}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />
          </aside>
        </div>
      )}

      <div
        data-testid="shipper-main-workspace"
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
              {t(`profiles.${profileType}`)}
            </span>
            {headerActions}
            <ThemeSwitcherPill />
            <LanguageSwitcherPill />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1920px] flex-1 space-y-6 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
          {banner}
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
