import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { AppIconName } from '../../../shared/components/icons/iconNames.ts';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { adminNotificationsApi } from '../api/adminNotificationsApi.ts';
import {
  broadcastAdminNotificationsChanged,
  useAdminNotificationSummary,
} from '../hooks/useAdminNotifications.ts';
import type {
  InAppNotificationDto,
  NotificationCategory,
  NotificationPreferenceItemDto,
  NotificationSeverity,
  NotificationTab,
} from '../types/notifications.types.ts';

const CATEGORIES: readonly (NotificationCategory | 'All')[] = [
  'All',
  'Marketplace',
  'Execution',
  'Finance',
  'Disputes',
  'System',
];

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

function getSeverityTone(severity: NotificationSeverity): 'danger' | 'warning' | 'success' | 'info' {
  switch (severity) {
    case 'Critical':
      return 'danger';
    case 'Warning':
      return 'warning';
    case 'Success':
      return 'success';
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

export function NotificationsInboxPage() {
  const { t, i18n } = useTranslation(['notifications', 'common']);
  const isAr = !i18n.language.startsWith('en');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } = useToastNotifications();
  const { summary, isOffline } = useAdminNotificationSummary();

  const isPrefsView = searchParams.get('view') === 'preferences';
  const [tab, setTab] = useState<NotificationTab>('all');
  const [category, setCategory] = useState<NotificationCategory | 'All'>('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<InAppNotificationDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const [prefs, setPrefs] = useState<NotificationPreferenceItemDto[]>([]);
  const [prefsLoading, setPrefsLoading] = useState(false);
  const [savingCat, setSavingCat] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const loadInbox = useCallback(async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(false);
    try {
      const res = await adminNotificationsApi.list(
        { tab, category, search, page, pageSize: 20 },
        ctrl.signal,
      );
      if (!ctrl.signal.aborted) {
        setItems(res.items);
        setTotalCount(res.totalCount);
        setHasNextPage(res.hasNextPage);
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError' && !ctrl.signal.aborted) {
        setError(true);
      }
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  }, [tab, category, search, page]);

  const loadPreferences = useCallback(async () => {
    setPrefsLoading(true);
    try {
      const list = await adminNotificationsApi.listPreferences();
      setPrefs(list);
    } catch {
      pushToast('error', t('notifications:preferences.saveError'));
    } finally {
      setPrefsLoading(false);
    }
  }, [pushToast, t]);

  useEffect(() => {
    if (isPrefsView) {
      void loadPreferences();
    } else {
      void loadInbox();
    }
    return () => abortRef.current?.abort();
  }, [isPrefsView, loadInbox, loadPreferences]);

  const handleOpenItem = async (item: InAppNotificationDto) => {
    if (!item.isRead) {
      setItems((prev) => prev.map((x) => (x.notificationId === item.notificationId ? { ...x, isRead: true } : x)));
      try {
        await adminNotificationsApi.setReadState(item.notificationId, true);
        broadcastAdminNotificationsChanged();
      } catch {
        // Non-blocking
      }
    }
    if (item.actionRoute) {
      navigate(item.actionRoute);
    }
  };

  const handleToggleRead = async (ev: React.MouseEvent, item: InAppNotificationDto) => {
    ev.stopPropagation();
    const nextRead = !item.isRead;
    setItems((prev) => prev.map((x) => (x.notificationId === item.notificationId ? { ...x, isRead: nextRead } : x)));
    try {
      await adminNotificationsApi.setReadState(item.notificationId, nextRead);
      broadcastAdminNotificationsChanged();
    } catch {
      pushToast('error', t('notifications:toasts.actionFailed'));
      void loadInbox();
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      const res = await adminNotificationsApi.markAllRead(category === 'All' ? null : category);
      setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
      broadcastAdminNotificationsChanged();
      pushToast('success', t('notifications:toasts.markedAll', { count: res.markedCount }));
    } catch {
      pushToast('error', t('notifications:toasts.actionFailed'));
    } finally {
      setMarkingAll(false);
    }
  };

  const handleTogglePref = async (pref: NotificationPreferenceItemDto) => {
    if (pref.isMandatoryLocked || savingCat === pref.category) return;
    setSavingCat(pref.category);
    try {
      const updated = await adminNotificationsApi.updatePreference(pref.category, !pref.inAppEnabled);
      setPrefs((prev) => prev.map((p) => (p.category === updated.category ? updated : p)));
      pushToast('success', t('notifications:preferences.saved'));
    } catch {
      pushToast('error', t('notifications:preferences.saveError'));
    } finally {
      setSavingCat(null);
    }
  };

  const setViewMode = (prefsMode: boolean) => {
    const next = new URLSearchParams(searchParams);
    if (prefsMode) next.set('view', 'preferences');
    else next.delete('view');
    setSearchParams(next, { replace: true });
  };

  const hasFilters = tab !== 'all' || category !== 'All' || search.trim().length > 0;

  return (
    <AdminShell
      breadcrumb={[t('notifications:title')]}
      allowedRoles={['SuperAdmin', 'Admin', 'FinanceAdmin']}
    >
      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close', { defaultValue: 'Close' })}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />

      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-line-card bg-surface p-5 shadow-2xs">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary-border bg-primary-soft text-primary-text">
              <AppIcon name="bell" size="md" />
            </span>
            <div>
              <h1 className="text-[20px] font-extrabold text-ink">{t('notifications:title')}</h1>
              <p className="mt-0.5 text-[13.5px] text-ink-secondary">{t('notifications:subtitle')}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isPrefsView && (
              <button
                type="button"
                disabled={summary.totalUnread === 0 || markingAll}
                onClick={() => void handleMarkAllRead()}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-line-subtle bg-surface px-3.5 py-2 text-[13px] font-bold text-ink transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-45"
              >
                <AppIcon name="checkDouble" size="sm" />
                <span>{t('notifications:actions.markAllRead')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setViewMode(!isPrefsView)}
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-[13px] font-bold transition-colors ${
                isPrefsView
                  ? 'border-primary bg-primary text-on-accent'
                  : 'border-line-subtle bg-surface text-ink hover:bg-surface-subtle'
              }`}
            >
              <AppIcon name="sliders" size="sm" />
              <span>{t('notifications:tabs.preferences')}</span>
            </button>
          </div>
        </div>

        {isOffline && (
          <div className="rounded-xl border border-warning-border bg-warning-soft px-4 py-3 text-[13px] font-semibold text-warning-strong">
            {t('notifications:offlineBanner')}
          </div>
        )}

        {isPrefsView ? (
          <div className="rounded-2xl border border-line-card bg-surface p-5 shadow-2xs">
            <h2 className="text-[16px] font-bold text-ink">{t('notifications:preferences.title')}</h2>
            <p className="mt-1 text-[13px] text-ink-secondary">{t('notifications:preferences.description')}</p>

            <div className="mt-4 divide-y divide-line-subtle rounded-xl border border-line-subtle">
              {prefsLoading ? (
                <div className="p-6 text-center text-[13px] text-ink-muted">...</div>
              ) : (
                prefs.map((pref) => (
                  <div
                    key={pref.category}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line-subtle bg-surface-subtle text-ink">
                        <AppIcon name={getCategoryIcon(pref.category)} size="sm" />
                      </span>
                      <div>
                        <p className="text-[14px] font-bold text-ink">
                          {t(`notifications:categories.${pref.category}`)}
                        </p>
                        {pref.isMandatoryLocked && (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-warning-strong">
                            <AppIcon name="lock" size="xs" />
                            <span>{t('notifications:preferences.mandatoryBadge')}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={pref.inAppEnabled}
                      disabled={pref.isMandatoryLocked || savingCat === pref.category}
                      onClick={() => void handleTogglePref(pref)}
                      className={`inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1 text-[12.5px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-65 ${
                        pref.inAppEnabled
                          ? 'border-success-border bg-success-soft text-success-strong'
                          : 'border-line-subtle bg-canvas text-ink-muted'
                      }`}
                    >
                      <span>
                        {pref.inAppEnabled
                          ? t('notifications:preferences.enabled')
                          : t('notifications:preferences.muted')}
                      </span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-3 rounded-2xl border border-line-card bg-surface p-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'unread', 'urgent'] as const).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setTab(key);
                        setPage(1);
                      }}
                      className={`cursor-pointer rounded-xl px-3.5 py-2 text-[13px] font-bold transition-colors ${
                        tab === key
                          ? 'bg-primary text-on-accent'
                          : 'bg-surface-subtle text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {t(`notifications:tabs.${key}`)}
                    </button>
                  ))}
                </div>

                <div className="relative min-w-[240px] flex-1 sm:max-w-[320px]">
                  <AppIcon
                    name="search"
                    size="sm"
                    className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder={t('notifications:searchPlaceholder')}
                    className="h-[40px] w-full rounded-xl border border-line-subtle bg-canvas ps-9 pe-3 text-[13px] text-ink placeholder:text-ink-muted focus:border-primary focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setCategory(cat);
                      setPage(1);
                    }}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors ${
                      category === cat
                        ? 'border-primary bg-primary-soft text-primary-text'
                        : 'border-line-subtle bg-canvas text-ink-secondary hover:border-line-strong'
                    }`}
                  >
                    {cat === 'All'
                      ? t('notifications:categories.all')
                      : t(`notifications:categories.${cat}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-line-card bg-surface shadow-2xs">
              {loading ? (
                <div className="space-y-3 p-5">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-16 animate-pulse rounded-xl bg-canvas" />
                  ))}
                </div>
              ) : error ? (
                <div className="p-10 text-center">
                  <p className="text-[14px] font-bold text-danger-strong">{t('notifications:loadError')}</p>
                  <button
                    type="button"
                    onClick={() => void loadInbox()}
                    className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line-subtle px-4 py-2 text-[13px] font-bold text-ink hover:bg-surface-subtle"
                  >
                    <AppIcon name="refresh" size="sm" />
                    <span>{t('notifications:actions.retry')}</span>
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-surface-subtle text-ink-muted">
                    <AppIcon name="bell" size="lg" />
                  </span>
                  <h3 className="text-[15px] font-bold text-ink">
                    {hasFilters ? t('notifications:empty.filteredTitle') : t('notifications:empty.caughtUpTitle')}
                  </h3>
                  <p className="mt-1 text-[13px] text-ink-muted">
                    {hasFilters ? t('notifications:empty.filteredDesc') : t('notifications:empty.caughtUpDesc')}
                  </p>
                  {hasFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setTab('all');
                        setCategory('All');
                        setSearch('');
                        setPage(1);
                      }}
                      className="mt-4 cursor-pointer rounded-xl border border-line-subtle px-4 py-2 text-[13px] font-bold text-ink hover:bg-surface-subtle"
                    >
                      {t('notifications:actions.resetFilters')}
                    </button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-line-subtle">
                  {items.map((item) => (
                    <div
                      key={item.notificationId}
                      role="button"
                      tabIndex={0}
                      onClick={() => void handleOpenItem(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          void handleOpenItem(item);
                        }
                      }}
                      className={`flex cursor-pointer flex-wrap items-start justify-between gap-3 px-5 py-4 transition-colors hover:bg-surface-subtle ${getSeverityStripe(
                        item.severity,
                      )} ${item.isRead ? 'bg-surface' : 'bg-primary-soft/15'}`}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line-subtle bg-surface-subtle text-ink">
                          <AppIcon name={getCategoryIcon(item.category)} size="sm" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className={`text-[14px] ${item.isRead ? 'font-semibold text-ink-secondary' : 'font-bold text-ink'}`}>
                              {isAr ? item.titleAr : item.titleEn}
                            </p>
                            <StatusBadge
                              label={t(`notifications:categories.${item.category}`)}
                              tone={getSeverityTone(item.severity)}
                            />
                          </div>
                          <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">
                            {isAr ? item.bodyAr : item.bodyEn}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span dir="ltr" className="text-[12px] font-medium tabular-nums text-ink-muted">
                          {new Date(item.createdAtUtc).toLocaleString(isAr ? 'ar-YE' : 'en-GB', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={(ev) => void handleToggleRead(ev, item)}
                          className="cursor-pointer rounded-lg border border-line-subtle px-2.5 py-1 text-[12px] font-semibold text-ink-secondary hover:bg-canvas"
                        >
                          {item.isRead
                            ? t('notifications:actions.markUnread')
                            : t('notifications:actions.markRead')}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(page > 1 || hasNextPage) && (
                <div className="flex items-center justify-between border-t border-line-subtle px-5 py-3">
                  <span dir="ltr" className="text-[12.5px] font-semibold tabular-nums text-ink-muted">
                    {totalCount}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="cursor-pointer rounded-xl border border-line-subtle px-3.5 py-1.5 text-[12.5px] font-bold text-ink disabled:opacity-45"
                    >
                      {t('notifications:actions.prev')}
                    </button>
                    <button
                      type="button"
                      disabled={!hasNextPage}
                      onClick={() => setPage((p) => p + 1)}
                      className="cursor-pointer rounded-xl border border-line-subtle px-3.5 py-1.5 text-[12.5px] font-bold text-ink disabled:opacity-45"
                    >
                      {t('notifications:actions.next')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
