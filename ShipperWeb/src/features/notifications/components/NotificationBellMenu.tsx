import { useCallback, useEffect, useRef, useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppIcon, type AppIconName } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import {
  listNotifications,
  markAllNotificationsRead,
  setNotificationReadState,
} from '../api/notificationsApi.ts';
import {
  broadcastShipperNotificationsChanged,
  useShipperNotificationSummary,
} from '../hooks/useShipperNotifications.ts';
import type {
  InAppNotificationDto,
  NotificationCategory,
  NotificationSeverity,
  NotificationTab,
} from '../types/notifications.types.ts';

function getCategoryIcon(category: NotificationCategory): AppIconName {
  switch (category) {
    case 'Marketplace':
      return 'packageBox';
    case 'Execution':
      return 'truck';
    case 'Finance':
      return 'wallet';
    case 'Disputes':
      return 'shieldWarning';
    default:
      return 'info';
  }
}

function getSeverityStripe(severity: NotificationSeverity): string {
  switch (severity) {
    case 'Critical':
      return 'border-s-4 border-s-danger';
    case 'Warning':
      return 'border-s-4 border-s-warning';
    case 'Success':
      return 'border-s-4 border-s-success';
    default:
      return 'border-s-4 border-s-primary';
  }
}

function getSeverityChipClass(severity: NotificationSeverity): string {
  switch (severity) {
    case 'Critical':
      return 'bg-danger-soft text-danger-strong border-danger-border';
    case 'Warning':
      return 'bg-warning-soft text-warning-strong border-warning-border';
    case 'Success':
      return 'bg-success-soft text-success-strong border-success-border';
    default:
      return 'bg-primary-soft text-primary-text border-primary-border';
  }
}

function formatRelativeTime(iso: string, t: TFunction<'notifications'>): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (diffMin < 1) return t('time.justNow');
  if (diffMin < 60) return t('time.minutesAgo', { count: diffMin });
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return t('time.hoursAgo', { count: diffHours });
  return t('time.daysAgo', { count: Math.floor(diffHours / 24) });
}

export function NotificationBellMenu() {
  const { t, i18n } = useTranslation('notifications');
  const isAr = !i18n.language.startsWith('en');
  const navigate = useNavigate();
  const { summary, isOffline, refreshSummary, actor } = useShipperNotificationSummary();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<NotificationTab>('all');
  const [items, setItems] = useState<InAppNotificationDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const fetchAbortRef = useRef<AbortController | null>(null);

  useEscapeLayer({
    active: open,
    onDismiss: () => {
      setOpen(false);
      triggerRef.current?.focus();
    },
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const loadFeed = useCallback(async () => {
    fetchAbortRef.current?.abort();
    const ctrl = new AbortController();
    fetchAbortRef.current = ctrl;
    setLoading(true);
    setError(false);
    try {
      const res = await listNotifications({ tab, page: 1, pageSize: 10 }, actor, ctrl.signal);
      if (!ctrl.signal.aborted) {
        setItems(res.items);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError' && !ctrl.signal.aborted) {
        setError(true);
      }
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  }, [tab, actor]);

  useEffect(() => {
    if (open) {
      void loadFeed();
    }
    return () => fetchAbortRef.current?.abort();
  }, [open, loadFeed]);

  const handleRowClick = async (item: InAppNotificationDto) => {
    setOpen(false);
    if (!item.isRead) {
      setItems((prev) => prev.map((x) => (x.notificationId === item.notificationId ? { ...x, isRead: true } : x)));
      try {
        await setNotificationReadState(item.notificationId, true, actor);
        broadcastShipperNotificationsChanged();
      } catch {
        void refreshSummary();
      }
    }
    if (item.actionRoute) {
      navigate(item.actionRoute);
    } else {
      navigate('/notifications');
    }
  };

  const handleToggleRead = async (ev: React.MouseEvent, item: InAppNotificationDto) => {
    ev.stopPropagation();
    const nextRead = !item.isRead;
    setItems((prev) =>
      prev.map((x) => (x.notificationId === item.notificationId ? { ...x, isRead: nextRead } : x)),
    );
    try {
      await setNotificationReadState(item.notificationId, nextRead, actor);
      broadcastShipperNotificationsChanged();
    } catch {
      void loadFeed();
    }
  };

  const handleMarkAllRead = async () => {
    if (summary.totalUnread === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead(null, actor);
      setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
      broadcastShipperNotificationsChanged();
    } finally {
      setMarkingAll(false);
    }
  };

  const badgeText = summary.totalUnread > 99 ? '99+' : String(summary.totalUnread);
  const hasCritical = summary.criticalUnread > 0;
  const ariaLabel = hasCritical
    ? t('bellAriaUrgent', { unread: summary.totalUnread, urgent: summary.criticalUnread })
    : t('bellAria', { unread: summary.totalUnread });

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        data-testid="notification-bell-trigger"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className="relative inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-full border border-line-subtle bg-surface text-ink transition-colors hover:border-primary/60 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <AppIcon name="bell" size="sm" />
        {summary.totalUnread > 0 && (
          <span
            aria-live="polite"
            data-testid="notification-unread-badge"
            className={`absolute -top-1 -end-1 inline-flex h-[19px] min-w-[19px] items-center justify-center rounded-full px-1 text-[10.5px] font-extrabold tabular-nums text-on-accent shadow-xs ${
              hasCritical ? 'bg-danger ring-2 ring-danger/30' : 'bg-primary'
            }`}
          >
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t('title')}
          data-testid="notification-popover"
          className="absolute end-0 top-[calc(100%+8px)] z-50 flex max-h-[540px] w-[380px] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-2xl border border-line-card bg-surface shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line-subtle px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-[14.5px] font-bold text-ink">{t('title')}</span>
              {summary.totalUnread > 0 && (
                <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold tabular-nums text-primary-text">
                  {badgeText}
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={summary.totalUnread === 0 || markingAll}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-primary-text transition-colors hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-45"
            >
              <AppIcon name="checkDouble" size="xs" />
              <span>{t('actions.markAllRead')}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 border-b border-line-subtle bg-surface-subtle/60 px-3 py-2">
            {(['all', 'unread', 'urgent'] as const).map((key) => {
              const active = tab === key;
              const chipCount =
                key === 'unread' ? summary.totalUnread : key === 'urgent' ? summary.criticalUnread : 0;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-bold transition-colors ${
                    active
                      ? 'bg-primary text-on-accent shadow-2xs'
                      : 'text-ink-secondary hover:bg-surface hover:text-ink'
                  }`}
                >
                  <span>{t(`tabs.${key}`)}</span>
                  {chipCount > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10.5px] tabular-nums ${
                        active ? 'bg-on-accent/20 text-on-accent' : 'bg-canvas text-ink-muted'
                      }`}
                    >
                      {chipCount > 99 ? '99+' : chipCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {isOffline && (
            <div className="border-b border-warning-border bg-warning-soft px-3.5 py-2 text-[12px] font-semibold text-warning-strong">
              {t('offlineBanner')}
            </div>
          )}

          <div className="flex-1 overflow-y-auto divide-y divide-line-subtle">
            {loading ? (
              <div className="space-y-3 p-4">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} className="animate-pulse space-y-2 rounded-xl border border-line-subtle p-3">
                    <div className="h-3.5 w-3/4 rounded bg-canvas" />
                    <div className="h-3 w-full rounded bg-canvas" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="p-6 text-center">
                <p className="text-[13px] font-semibold text-danger-strong">{t('loadError')}</p>
                <button
                  type="button"
                  onClick={() => void loadFeed()}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line-subtle bg-surface px-3.5 py-1.5 text-[12.5px] font-bold text-ink hover:bg-surface-subtle"
                >
                  <AppIcon name="refresh" size="xs" />
                  <span>{t('actions.retry')}</span>
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                <span className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-surface-subtle text-ink-muted">
                  <AppIcon name="bell" size="md" />
                </span>
                <p className="text-[13.5px] font-bold text-ink">{t('empty.caughtUpTitle')}</p>
                <p className="mt-1 text-[12px] text-ink-muted">{t('empty.caughtUpDesc')}</p>
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.notificationId}
                  role="button"
                  tabIndex={0}
                  onClick={() => void handleRowClick(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      void handleRowClick(item);
                    }
                  }}
                  className={`group flex cursor-pointer items-start gap-3 px-3.5 py-3 text-start transition-colors hover:bg-surface-subtle ${getSeverityStripe(
                    item.severity,
                  )} ${item.isRead ? 'bg-surface opacity-85' : 'bg-primary-soft/20'}`}
                >
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${getSeverityChipClass(
                      item.severity,
                    )}`}
                  >
                    <AppIcon name={getCategoryIcon(item.category)} size="sm" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`line-clamp-1 text-[13px] ${item.isRead ? 'font-semibold text-ink-secondary' : 'font-bold text-ink'}`}>
                        {isAr ? item.titleAr : item.titleEn}
                      </p>
                      <span dir="ltr" className="shrink-0 text-[11px] font-medium tabular-nums text-ink-muted">
                        {formatRelativeTime(item.createdAtUtc, t)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-ink-secondary">
                      {isAr ? item.bodyAr : item.bodyEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    title={item.isRead ? t('actions.markUnread') : t('actions.markRead')}
                    aria-label={item.isRead ? t('actions.markUnread') : t('actions.markRead')}
                    onClick={(ev) => void handleToggleRead(ev, item)}
                    className="mt-1 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-canvas"
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full transition-colors ${
                        item.isRead
                          ? 'border border-line-strong bg-transparent group-hover:border-primary'
                          : 'bg-primary'
                      }`}
                    />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-line-subtle bg-surface-subtle/60 px-4 py-2.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/notifications');
              }}
              className="cursor-pointer text-[12.5px] font-bold text-primary-text hover:underline"
            >
              {t('actions.viewAll')}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/notifications?view=preferences');
              }}
              className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-semibold text-ink-muted hover:text-ink"
            >
              <AppIcon name="sliders" size="xs" />
              <span>{t('actions.preferences')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
