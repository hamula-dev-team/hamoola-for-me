import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useI18n } from '../../../core/i18n'
import {
  useOfficePreviewState,
  officePreviewStore,
  type NotificationType,
  type OfficeNotification,
} from '../../../shared/data/officeMockStore'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { LiveServiceUnavailableWrapper } from '../../../shared/components/LiveServiceUnavailableWrapper'
import {
  Bell,
  Inbox,
  Wallet,
  Truck,
  FileText,
  Users,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
} from 'lucide-react'

type NotificationsFilter = 'all' | 'unread'

export interface NotificationsPageProps {
  previewMode?: boolean
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({ previewMode = false }) => {
  const isFrontendMock = import.meta.env.VITE_API_MODE !== 'live'
  if (!previewMode && !isFrontendMock) {
    return (
      <LiveServiceUnavailableWrapper
        title="مركز الإشعارات"
        description="لا يوجد مصدر بيانات تشغيلي موصول بالإشعارات الحية حتى الآن."
      />
    )
  }
  return <NotificationsPagePreview />
}

const NotificationsPagePreview: React.FC = () => {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { notifications } = useOfficePreviewState()

  const [filter, setFilter] = useState<NotificationsFilter>('all')
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => setToastMessage(null), 4000)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  const unreadCount = notifications.filter((n) => n.unread).length
  const filteredNotifications =
    filter === 'unread' ? notifications.filter((n) => n.unread) : notifications

  const handleMarkAllRead = useCallback(() => {
    officePreviewStore.markAllNotificationsRead()
    setToastMessage(t('notifications.markAllReadToast'))
  }, [t])

  const handleNotificationClick = (item: OfficeNotification) => {
    if (item.unread) {
      officePreviewStore.markNotificationRead(item.id)
    }
    if (item.targetPath) {
      navigate(item.targetPath)
    }
  }

  const typeLabels: Record<NotificationType, string> = {
    offer: t('notifications.types.offer'),
    wallet: t('notifications.types.wallet'),
    trip: t('notifications.types.trip'),
    order: t('notifications.types.order'),
    network: t('notifications.types.network'),
  }

  const getTypeVisuals = (type: NotificationType) => {
    switch (type) {
      case 'offer':
        return {
          icon: <Inbox className="w-5 h-5" />,
          wrapper: 'bg-[#FFF0E6] text-[#FF6B00] border-[#FDBA74]',
        }
      case 'wallet':
        return {
          icon: <Wallet className="w-5 h-5" />,
          wrapper: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
        }
      case 'trip':
        return {
          icon: <Truck className="w-5 h-5" />,
          wrapper: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]',
        }
      case 'order':
        return {
          icon: <FileText className="w-5 h-5" />,
          wrapper: 'bg-[#F1F5F9] text-[#0F172A] border-[#CBD5E1]',
        }
      case 'network':
        return {
          icon: <Users className="w-5 h-5" />,
          wrapper: 'bg-[#F5F3FF] text-[#7C3AED] border-[#DDD6FE]',
        }
    }
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-6 z-50 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-lg border border-[#334155] flex items-center gap-2.5 text-xs font-semibold"
        >
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Filter Tabs & Controls */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 border-b border-[#E2E8F0]">
          <div role="tablist" className="flex items-center gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              onClick={() => setFilter('all')}
              className={`min-h-[48px] px-3 py-3 text-xs sm:text-sm font-bold border-b-2 transition-colors tabular-nums cursor-pointer ${
                filter === 'all'
                  ? 'border-[#FF6B00] text-[#FF6B00]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t('notifications.tabs.all', { count: notifications.length })}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={filter === 'unread'}
              onClick={() => setFilter('unread')}
              className={`min-h-[48px] px-3 py-3 text-xs sm:text-sm font-bold border-b-2 transition-colors tabular-nums cursor-pointer ${
                filter === 'unread'
                  ? 'border-[#FF6B00] text-[#FF6B00]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t('notifications.tabs.unread', { count: unreadCount })}
            </button>
          </div>

          <div className="flex items-center gap-2.5 py-2">
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums border ${
                unreadCount > 0
                  ? 'bg-[#FFF0E6] text-[#C2410C] border-[#FDBA74]'
                  : 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
              }`}
            >
              {unreadCount > 0
                ? t('notifications.unreadCountBadge', { count: unreadCount })
                : t('notifications.allReadBadge')}
            </span>

            <HamoolaButton
              type="button"
              variant="outline"
              size="sm"
              disabled={unreadCount === 0}
              onClick={handleMarkAllRead}
              leftIcon={<CheckCheck className="w-4 h-4" />}
            >
              {t('notifications.markAllRead')}
            </HamoolaButton>
          </div>
        </div>

        {/* Notifications List or Empty State */}
        {filteredNotifications.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#F8FAFC] text-[#94A3B8] flex items-center justify-center mx-auto mb-3">
              <Bell className="w-7 h-7" />
            </div>
            <h2 className="text-base font-bold text-[#0F172A]">
              {filter === 'unread'
                ? t('notifications.emptyUnreadTitle')
                : t('notifications.emptyAllTitle')}
            </h2>
            <p className="text-xs text-[#64748B] max-w-md mx-auto mt-1 mb-5">
              {filter === 'unread'
                ? t('notifications.emptyUnreadDesc')
                : t('notifications.emptyAllDesc')}
            </p>
            {filter === 'unread' && notifications.length > 0 && (
              <HamoolaButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFilter('all')}
              >
                {t('notifications.showAllAction')}
              </HamoolaButton>
            )}
          </div>
        ) : (
          <div className="p-4 sm:p-6 space-y-3">
            {filteredNotifications.map((item) => {
              const visuals = getTypeVisuals(item.type)
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNotificationClick(item)}
                  className={`w-full text-right rounded-xl border p-4 flex items-start justify-between gap-4 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] ${
                    item.unread
                      ? 'bg-[#FFFBF7] border-[#FDBA74] hover:border-[#FF6B00]'
                      : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC] hover:border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${visuals.wrapper}`}
                    >
                      {visuals.icon}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.unread && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#FF6B00] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
                          {item.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F1F5F9] text-[#475569]">
                          {typeLabels[item.type]}
                        </span>
                        {item.unread && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF0E6] text-[#C2410C]">
                            {t('notifications.unreadLabel')}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-[#475569] leading-relaxed">
                        {item.message}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end justify-between gap-2 shrink-0">
                    <span className="text-[11px] text-[#64748B] whitespace-nowrap">
                      {item.time}
                    </span>
                    {item.targetPath && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#FF6B00]">
                        <span>{t('notifications.openTargetLabel')}</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
