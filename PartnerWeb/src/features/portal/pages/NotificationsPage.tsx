import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerNotifications } from '../../../shared/notifications/notificationsContext.ts';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

function resolveNotificationTone(tone?: 'info' | 'success' | 'warning' | 'danger') {
  switch (tone) {
    case 'success':
      return 'border-success-border bg-success-soft text-success-strong';
    case 'warning':
      return 'border-warning-border bg-warning-soft text-warning-strong';
    case 'danger':
      return 'border-danger-border bg-danger-soft text-danger-strong';
    default:
      return 'border-info-border bg-info-soft text-info-strong';
  }
}

export function NotificationsPage() {
  const { t, i18n } = useTranslation(['portal', 'common']);
  const navigate = useNavigate();
  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en-GB' : 'ar-YE';
  const { notifications, unreadCount, isLoading, markAsRead, markAllAsRead } =
    usePartnerNotifications();

  return (
    <PartnerShellLayout>
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-4">
          <div>
            <h1 className="text-[22px] font-extrabold text-ink">
              {t('portal:screens.NotificationsScreen.title')}
            </h1>
            <p className="mt-1 text-[13.5px] text-ink-muted">
              {t('portal:screens.NotificationsScreen.subtitle')}
            </p>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllAsRead()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-primary-border bg-primary-soft px-3.5 text-[12.5px] font-bold text-primary-text hover:opacity-90"
            >
              <AppIcon name="check" size="xs" />
              <span>{t('portal:screens.NotificationsScreen.markAllReadBtn')}</span>
            </button>
          )}
        </header>

        {isLoading && notifications.length === 0 ? (
          <div className="flex h-32 items-center justify-center">
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="rounded-2xl border border-line-subtle bg-surface p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-ink-muted">
              <AppIcon name="bell" size="lg" />
            </div>
            <h2 className="mt-3 text-[16px] font-extrabold text-ink">
              {t('portal:screens.NotificationsScreen.emptyTitle')}
            </h2>
            <p className="mt-1 text-[13px] text-ink-muted">
              {t('portal:screens.NotificationsScreen.emptyBody')}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((item) => (
              <article
                key={item.id}
                className={`rounded-2xl border p-5 transition-colors ${
                  item.isRead
                    ? 'border-line-subtle bg-surface'
                    : 'border-primary-border bg-surface shadow-2xs'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${resolveNotificationTone(item.tone)}`}
                    >
                      <AppIcon name="bell" size="sm" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[15px] font-extrabold text-ink">
                          {item.title}
                        </h2>
                        {!item.isRead && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-[10.5px] font-bold text-on-accent">
                            {t('portal:screens.NotificationsScreen.unreadBadge')}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-ink-secondary">
                        {item.body}
                      </p>
                      <p className="mt-2 text-[11.5px] tabular-nums text-ink-faint">
                        {new Date(item.createdAt).toLocaleString(locale)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {item.actionPath && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!item.isRead) void markAsRead(item.id);
                          navigate(item.actionPath!);
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-3 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
                      >
                        <span>
                          {t('portal:screens.NotificationsScreen.openSectionBtn')}
                        </span>
                      </button>
                    )}
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={() => void markAsRead(item.id)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-line-subtle bg-surface-subtle px-3 text-[12px] font-bold text-ink-secondary hover:bg-surface-hover hover:text-ink"
                      >
                        <span>
                          {t('portal:screens.NotificationsScreen.markReadBtn')}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </PartnerShellLayout>
  );
}
