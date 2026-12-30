import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShellLayout } from '../components/ShipperShellLayout.tsx';
import {
  type ShipperNotificationViewItem,
  useShipperNotifications,
} from '../hooks/useShipperNotifications.ts';

function toneIcon(tone: ShipperNotificationViewItem['tone']) {
  switch (tone) {
    case 'danger':
      return {
        icon: 'shieldAlert' as const,
        wrap: 'border-danger-border bg-danger-soft text-danger-strong',
      };
    case 'warning':
      return {
        icon: 'clock' as const,
        wrap: 'border-warning-border bg-warning-soft text-warning-strong',
      };
    case 'success':
      return {
        icon: 'shieldCheck' as const,
        wrap: 'border-success-border bg-success-soft text-success-strong',
      };
    default:
      return {
        icon: 'bell' as const,
        wrap: 'border-primary-border bg-primary-soft text-primary-text',
      };
  }
}

export function NotificationsPage() {
  const { t } = useTranslation('common');
  const { items, loading, markAsRead } = useShipperNotifications();

  return (
    <ShipperShellLayout hideStatusBanner>
      <div className="mx-auto w-full max-w-[900px] space-y-6 text-start">
        <header className="space-y-1">
          <h1 className="text-[24px] font-bold text-ink">
            {t('notifications.title')}
          </h1>
          <p className="text-[14px] text-ink-secondary">
            {t('notifications.subtitle')}
          </p>
        </header>

        {loading && items.length === 0 ? (
          <div className="flex items-center justify-center rounded-2xl border border-line-subtle bg-surface p-10">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-line-subtle bg-surface p-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line-subtle bg-canvas text-ink-muted">
              <AppIcon name="bell" size="lg" />
            </div>
            <h2 className="text-[16px] font-bold text-ink">
              {t('notifications.emptyTitle')}
            </h2>
            <p className="text-[13.5px] text-ink-secondary">
              {t('notifications.emptySubtitle')}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const style = toneIcon(item.tone);
              return (
                <article
                  key={item.id}
                  className={[
                    'flex flex-col justify-between gap-4 rounded-2xl border bg-surface p-4 transition-colors sm:flex-row sm:items-start',
                    item.isRead
                      ? 'border-line-subtle'
                      : 'border-primary-border bg-primary-soft/20',
                  ].join(' ')}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${style.wrap}`}
                    >
                      <AppIcon name={style.icon} size="md" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[15px] font-bold text-ink">
                          {item.title}
                        </h2>
                        {!item.isRead && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-on-accent">
                            {t('notifications.unreadBadge')}
                          </span>
                        )}
                      </div>
                      <p className="text-[13.5px] leading-relaxed text-ink-secondary">
                        {item.body}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 self-end sm:self-center">
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => void markAsRead(item)}
                        className="cursor-pointer rounded-xl border border-line-subtle bg-canvas px-3 py-1.5 text-[12px] font-bold text-ink-secondary transition-colors hover:border-primary-border hover:text-primary-text"
                      >
                        {t('notifications.markRead')}
                      </button>
                    )}
                    {item.actionRoute && (
                      <Link
                        to={item.actionRoute}
                        onClick={() => void markAsRead(item)}
                        className="rounded-xl bg-primary px-3.5 py-1.5 text-[12.5px] font-bold text-on-accent transition-colors hover:bg-primary-hover"
                      >
                        {t('notifications.openTarget')}
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </ShipperShellLayout>
  );
}
