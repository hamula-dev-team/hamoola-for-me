import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { useShipperSession } from '../../../shared/session/shipperSession.ts';
import { useShipperNotifications } from '../hooks/useShipperNotifications.ts';

interface ShipperShellLayoutProps {
  children: ReactNode;
  hideStatusBanner?: boolean;
}

export function ShipperShellLayout({
  children,
  hideStatusBanner = false,
}: ShipperShellLayoutProps) {
  const { t } = useTranslation(['verification', 'common']);
  const location = useLocation();
  const {
    user,
    hasPendingRealtimeUpdate,
    dismissRealtimeUpdateBanner,
    applyRealtimeUpdateNow,
  } = useShipperSession();
  const { unreadCount } = useShipperNotifications();

  const breadcrumbLabel = (() => {
    if (location.pathname.startsWith('/notifications')) {
      return t('nav.items.notifications', { ns: 'common' });
    }
    if (location.pathname.startsWith('/profile/documents')) {
      return t('nav.items.profileDocuments', { ns: 'common' });
    }
    if (location.pathname.startsWith('/profile/security')) {
      return t('nav.items.accountSecurity', { ns: 'common' });
    }
    if (location.pathname.startsWith('/verify-identity')) {
      return t('nav.items.verifyIdentity', { ns: 'common' });
    }
    return t('nav.items.dashboard', { ns: 'common' });
  })();

  const renderStatusBanner = () => {
    if (!user) return null;

    if (user.verificationStatus === 'UNVERIFIED') {
      return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-border bg-warning-soft px-4 py-3 text-warning-strong">
          <div className="flex items-center gap-2.5 text-[13px] font-bold">
            <AppIcon name="shieldAlert" size="md" className="shrink-0" />
            <span>
              {t('screens.ShipperShell.statusBanners.unverifiedText')}
            </span>
          </div>
          <Link
            to="/verify-identity"
            className="rounded-xl border border-warning-border bg-surface px-4 py-2 text-[13px] font-bold text-warning-strong shadow-2xs transition-colors hover:bg-surface-subtle"
          >
            {t('screens.ShipperShell.statusBanners.unverifiedAction')}
          </Link>
        </div>
      );
    }

    if (user.verificationStatus === 'UNDER_REVIEW') {
      return (
        <div className="hamoola-fade-in flex flex-wrap items-center gap-2.5 rounded-2xl border border-primary-border bg-primary-soft px-4 py-3 text-[13px] font-bold text-primary-text">
          <span className="hamoola-pulse-dot h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
          <AppIcon name="clock" size="md" className="shrink-0" />
          <span>{t('screens.ShipperShell.statusBanners.pendingText')}</span>
        </div>
      );
    }

    if (user.verificationStatus === 'REJECTED') {
      return (
        <div className="hamoola-fade-in flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger-border bg-danger-soft px-4 py-3 text-danger-strong">
          <div className="flex items-center gap-2.5 text-[13px] font-bold">
            <AppIcon name="shieldAlert" size="md" className="shrink-0" />
            <span>{t('screens.ShipperShell.statusBanners.rejectedText')}</span>
          </div>
          <Link
            to="/notifications"
            className="rounded-xl border border-danger-border bg-surface px-4 py-2 text-[13px] font-bold text-danger-strong transition-colors hover:bg-surface-subtle"
          >
            {t('screens.ShipperShell.statusBanners.rejectedAction')}
          </Link>
        </div>
      );
    }

    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-subtle bg-surface px-4 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          {user.company.status === 'APPROVED' ? (
            <span className="inline-flex items-center gap-2 rounded-xl border border-success-border bg-success-soft px-3 py-1.5 text-[13px] font-bold text-success-strong">
              <AppIcon name="shieldCheck" size="sm" />
              <span>
                {t('screens.ShipperShell.statusBanners.businessVerifiedBadge')}
              </span>
            </span>
          ) : user.company.status === 'UNDER_REVIEW' ? (
            <span className="inline-flex items-center gap-2 rounded-xl border border-primary-border bg-primary-soft px-3 py-1.5 text-[13px] font-bold text-primary-text">
              <AppIcon name="clock" size="sm" />
              <span>
                {t('screens.ShipperShell.statusBanners.businessPendingBadge')}
              </span>
            </span>
          ) : (
            <Link
              to="/upgrade-business"
              className="inline-flex items-center gap-2.5 rounded-xl border border-primary-border bg-primary-soft px-3.5 py-2 text-[13px] transition-colors hover:bg-primary/15"
            >
              <AppIcon
                name="sparkleUpgrade"
                size="md"
                className="text-primary-text"
              />
              <span className="text-start">
                <span className="block font-bold text-primary-text">
                  {t('screens.ShipperShell.statusBanners.upgradePromptTitle')}
                </span>
                <span className="block text-[11px] font-semibold text-ink-secondary">
                  {t(
                    'screens.ShipperShell.statusBanners.upgradePromptSubtitle',
                  )}
                </span>
              </span>
            </Link>
          )}
        </div>

        <Link
          to="/loads/new"
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[13px] font-bold text-on-accent shadow-2xs transition-colors hover:bg-primary-hover"
        >
          <AppIcon name="plusCircle" size="sm" />
          <span>
            {t('screens.ShipperShell.statusBanners.createShipmentButton')}
          </span>
        </Link>
      </div>
    );
  };

  const realtimeUpdateBanner = hasPendingRealtimeUpdate ? (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary-border bg-primary-soft px-4 py-3 text-[13px] font-bold text-primary-text"
    >
      <div className="flex items-center gap-2.5">
        <AppIcon name="info" size="md" className="shrink-0" />
        <span>{t('session.realtimeUpdateBanner', { ns: 'common' })}</span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void applyRealtimeUpdateNow()}
          className="cursor-pointer rounded-xl bg-primary px-3.5 py-1.5 text-[12.5px] font-bold text-on-accent transition-colors hover:bg-primary-hover"
        >
          {t('session.realtimeUpdateAction', { ns: 'common' })}
        </button>
        <button
          type="button"
          onClick={dismissRealtimeUpdateBanner}
          aria-label={t('actions.close', { ns: 'common' })}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-primary-text hover:bg-primary/15"
        >
          <AppIcon name="close" size="xs" />
        </button>
      </div>
    </div>
  ) : null;

  const statusBanner = !hideStatusBanner ? renderStatusBanner() : null;
  const combinedBanner =
    realtimeUpdateBanner || statusBanner ? (
      <div className="space-y-3">
        {realtimeUpdateBanner}
        {statusBanner}
      </div>
    ) : undefined;

  const headerActions = (
    <Link
      to="/notifications"
      aria-label={t('notifications.bellAria', { ns: 'common' })}
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-line-subtle bg-surface text-ink transition-colors hover:border-primary-border hover:text-primary-text"
    >
      <AppIcon name="bell" size="sm" />
      {unreadCount > 0 && (
        <span className="absolute -end-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white tabular-nums">
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      )}
    </Link>
  );

  return (
    <ShipperShell
      breadcrumb={[breadcrumbLabel]}
      headerActions={headerActions}
      banner={combinedBanner}
    >
      {children}
    </ShipperShell>
  );
}
