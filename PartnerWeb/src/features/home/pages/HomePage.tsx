import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  FileText,
  Inbox,
  Truck,
  Wallet,
  RefreshCw,
  PlusCircle,
  Lock,
  ArrowLeft,
  AlertCircle,
  Clock,
  CheckCircle2,
  Banknote,
  Route,
  Users2,
  MapPin,
} from 'lucide-react'
import { useAuth } from '../../../core/auth/AuthContext'
import { useI18n } from '../../../core/i18n'
import {
  officePreviewStore,
  useOfficePreviewState,
  type NotificationType,
  type TripStatus,
} from '../../../shared/data/officeMockStore'
import { resolveOfficeDisplayName } from '../../../shared/utils/officeDisplay'
import { OrderStatusBadge } from '../../orders/components/OrderStatusBadge'
import { VerificationNoticeBanner } from '../../orders/components/VerificationNoticeBanner'
import { RestrictedFeatureModal } from '../../orders/components/RestrictedFeatureModal'
import { cn } from '../../../shared/utils/cn'

interface ActionCenterItem {
  key: string
  title: string
  desc: string
  cta: string
  to: string
  icon: React.ComponentType<{ className?: string }>
  iconClass: string
  primaryCta: boolean
}

const ACTIVE_TRIP_STATUSES: TripStatus[] = [
  'waiting_loading',
  'loaded',
  'in_transit',
  'at_checkpoint',
  'at_destination',
]

function getTripStatusBadgeStyle(status: TripStatus): string {
  switch (status) {
    case 'in_transit':
    case 'loaded':
      return 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
    case 'waiting_loading':
    case 'at_checkpoint':
      return 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
    case 'at_destination':
    case 'delivered':
    case 'completed':
      return 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
    case 'cancelled':
      return 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
    default:
      return 'bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]'
  }
}

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case 'offer':
      return { Icon: Inbox, className: 'bg-[#FFF0E6] text-[#FF6B00] border-[#FED7AA]' }
    case 'wallet':
      return { Icon: Wallet, className: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]' }
    case 'trip':
      return { Icon: Route, className: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]' }
    case 'network':
      return { Icon: Users2, className: 'bg-[#F3E8FF] text-[#7C3AED] border-[#DDD6FE]' }
    case 'order':
    default:
      return { Icon: FileText, className: 'bg-[#F1F5F9] text-[#1E3A5F] border-[#CBD5E1]' }
  }
}

export const HomePage: React.FC = () => {
  const { user, refreshCurrentUser } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const {
    orders,
    trips,
    walletBalance,
    topupRequests,
    notifications,
    preferences,
    counts,
    refresh,
  } = useOfficePreviewState()

  const verification = user?.verification
  const isApproved = verification?.status === 'Approved'

  const [recentTab, setRecentTab] = useState<'outgoing' | 'incoming'>('outgoing')
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false)
  const [isRestrictedOpen, setIsRestrictedOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const showToast = useCallback((message: string) => {
    setToastMessage(message)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null)
    }, 3500)
  }, [])

  const handleRefreshBoard = () => {
    refresh()
    showToast(t('home.header.refreshedToast'))
  }

  const handleCreateOrderClick = () => {
    if (!isApproved) {
      setIsRestrictedOpen(true)
      return
    }
    navigate('/orders/outgoing?create=1')
  }

  const handleRefreshVerificationStatus = async (): Promise<boolean> => {
    setIsRefreshingStatus(true)
    try {
      const updatedUser = await refreshCurrentUser()
      const status = updatedUser?.verification?.status
      if (status === 'Approved') {
        showToast(t('home.toastApproved'))
        return true
      }

      const statusLabel =
        status === 'Submitted'
          ? t('common.verificationStatus.submitted')
          : status === 'ClarificationRequested'
          ? t('common.verificationStatus.clarificationRequested')
          : status === 'Rejected'
          ? t('common.verificationStatus.rejected')
          : status === 'Draft'
          ? t('common.verificationStatus.draft')
          : t('common.verificationStatus.incomplete')

      showToast(t('home.toastStatusCurrent', { status: statusLabel }))
      return false
    } catch {
      showToast(t('home.toastStatusError'))
      return false
    } finally {
      setIsRefreshingStatus(false)
    }
  }

  const officeName = resolveOfficeDisplayName({
    customName: preferences.officeName,
    userFullName: user?.fullName,
    fallback: t('home.header.defaultOfficeName'),
  })

  // Live KPI metrics
  const outgoingWithOffers = useMemo(
    () => orders.filter((o) => o.orderType === 'my_requests' && o.offersCount > 0).length,
    [orders]
  )

  // Live Action Center items
  const actionItems = useMemo<ActionCenterItem[]>(() => {
    const items: ActionCenterItem[] = []

    const offersCount = orders.filter(
      (o) => o.orderType === 'my_requests' && o.status === 'OFFERS_RECEIVED'
    ).length
    if (offersCount > 0) {
      items.push({
        key: 'offers',
        title: t('home.actionCenter.items.offersTitle'),
        desc: t('home.actionCenter.items.offersDesc', { count: offersCount }),
        cta: t('home.actionCenter.items.offersCta'),
        to: '/orders/outgoing',
        icon: Inbox,
        iconClass: 'bg-[#FFF0E6] text-[#FF6B00] border-[#FED7AA]',
        primaryCta: true,
      })
    }

    const pendingDriverCount = orders.filter(
      (o) => o.orderType === 'my_requests' && o.status === 'PENDING_DRIVER'
    ).length
    if (pendingDriverCount > 0) {
      items.push({
        key: 'pendingDriver',
        title: t('home.actionCenter.items.pendingDriverTitle'),
        desc: t('home.actionCenter.items.pendingDriverDesc', { count: pendingDriverCount }),
        cta: t('home.actionCenter.items.pendingDriverCta'),
        to: '/orders/outgoing',
        icon: Clock,
        iconClass: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
        primaryCta: false,
      })
    }

    const officeSelectedCount = orders.filter(
      (o) => o.orderType === 'available_requests' && o.status === 'OFFICE_SELECTED'
    ).length
    if (officeSelectedCount > 0) {
      items.push({
        key: 'officeSelected',
        title: t('home.actionCenter.items.officeSelectedTitle'),
        desc: t('home.actionCenter.items.officeSelectedDesc', { count: officeSelectedCount }),
        cta: t('home.actionCenter.items.officeSelectedCta'),
        to: '/orders/incoming',
        icon: CheckCircle2,
        iconClass: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
        primaryCta: true,
      })
    }

    const pendingTopupCount = topupRequests.filter((r) => r.status === 'pending_review').length
    if (pendingTopupCount > 0) {
      items.push({
        key: 'pendingTopup',
        title: t('home.actionCenter.items.pendingTopupTitle'),
        desc: t('home.actionCenter.items.pendingTopupDesc', { count: pendingTopupCount }),
        cta: t('home.actionCenter.items.pendingTopupCta'),
        to: '/wallet',
        icon: Banknote,
        iconClass: 'bg-[#F1F5F9] text-[#1E3A5F] border-[#CBD5E1]',
        primaryCta: false,
      })
    }

    return items
  }, [orders, topupRequests, t])

  // Outgoing request lifecycle counts
  const lifecycleStages = useMemo(() => {
    const draftCount = orders.filter(
      (o) => o.orderType === 'drafts' || o.status === 'DRAFT'
    ).length
    const publishedCount = orders.filter(
      (o) => o.orderType === 'my_requests' && o.status === 'PUBLISHED'
    ).length
    const offersCount = orders.filter(
      (o) => o.orderType === 'my_requests' && o.status === 'OFFERS_RECEIVED'
    ).length
    const assigningCount = orders.filter(
      (o) => o.orderType === 'my_requests' && o.status === 'PENDING_DRIVER'
    ).length
    const assignedCount = orders.filter(
      (o) =>
        o.orderType === 'my_requests' &&
        (o.status === 'DRIVER_ASSIGNED' || o.status === 'IN_PROGRESS' || o.status === 'COMPLETED')
    ).length

    const stages = [
      {
        key: 'draft',
        label: t('home.lifecycle.draft'),
        count: draftCount,
        dotClass: 'bg-[#94A3B8]',
        barClass: 'bg-[#94A3B8]',
        to: '/orders/outgoing?tab=drafts',
      },
      {
        key: 'published',
        label: t('home.lifecycle.published'),
        count: publishedCount,
        dotClass: 'bg-[#0284C7]',
        barClass: 'bg-[#0284C7]',
        to: '/orders/outgoing',
      },
      {
        key: 'offers',
        label: t('home.lifecycle.offers'),
        count: offersCount,
        dotClass: 'bg-[#FF6B00]',
        barClass: 'bg-[#FF6B00]',
        to: '/orders/outgoing',
      },
      {
        key: 'assigning',
        label: t('home.lifecycle.assigning'),
        count: assigningCount,
        dotClass: 'bg-[#F59E0B]',
        barClass: 'bg-[#F59E0B]',
        to: '/orders/outgoing',
      },
      {
        key: 'assigned',
        label: t('home.lifecycle.assigned'),
        count: assignedCount,
        dotClass: 'bg-[#10B981]',
        barClass: 'bg-[#10B981]',
        to: '/orders/outgoing',
      },
    ]

    const maxCount = Math.max(1, ...stages.map((s) => s.count))
    return stages.map((stage) => ({
      ...stage,
      widthPct: Math.round((stage.count / maxCount) * 100),
    }))
  }, [orders, t])

  // Recent Orders filtered by mini toggle (max 4)
  const recentOrders = useMemo(() => {
    const targetType = recentTab === 'outgoing' ? 'my_requests' : 'available_requests'
    return orders.filter((o) => o.orderType === targetType).slice(0, 4)
  }, [orders, recentTab])

  // Active Trips (max 3)
  const activeTrips = useMemo(() => {
    return trips.filter((tr) => ACTIVE_TRIP_STATUSES.includes(tr.status)).slice(0, 3)
  }, [trips])

  // Latest Activity from notifications (max 4)
  const latestNotifications = useMemo(() => {
    return notifications.slice(0, 4)
  }, [notifications])

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 left-6 z-50 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-lg border border-[#334155] flex items-center gap-2.5 text-xs">
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Level 1: Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {preferences.officeLogoUrl && (
            <img
              src={preferences.officeLogoUrl}
              alt={officeName}
              className="w-11 h-11 rounded-xl object-cover border border-[#E2E8F0] bg-white shadow-2xs shrink-0"
            />
          )}
          <h2 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight">
            {t('home.header.welcome', { name: officeName })}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleRefreshBoard}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#CBD5E1] text-xs font-bold text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
          >
            <RefreshCw className="w-4 h-4 text-[#64748B]" />
            <span>{t('home.header.refresh')}</span>
          </button>

          <button
            type="button"
            onClick={handleCreateOrderClick}
            className={cn(
              'min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]',
              isApproved
                ? 'bg-[#FF6B00] text-white hover:bg-[#E85D04] shadow-xs'
                : 'bg-[#FFF0E6] text-[#C2410C] border border-[#FDBA74] hover:bg-[#FFE4D6]'
            )}
          >
            {isApproved ? (
              <PlusCircle className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4 text-[#EA580C]" />
            )}
            <span>{t('home.header.createOrder')}</span>
          </button>
        </div>
      </div>

      {/* Verification Banner (shown only when status !== Approved) */}
      {verification?.status !== 'Approved' && (
        <VerificationNoticeBanner
          status={verification?.status}
          submissionNumber={verification?.submissionNumber}
          publicNotes={verification?.publicNotes}
          submittedAtUtc={verification?.submittedAtUtc}
          onRefreshStatus={handleRefreshVerificationStatus}
          isRefreshing={isRefreshingStatus}
        />
      )}

      {/* Level 2: 4-Card KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Outgoing Orders */}
        <Link
          to="/orders/outgoing"
          className="group bg-white rounded-xl border border-[#E2E8F0] p-5 flex flex-col justify-between gap-4 hover:border-[#CBD5E1] hover:shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-[#64748B] block">
                {t('home.kpis.outgoingTitle')}
              </span>
              <span className="text-2xl sm:text-3xl font-black text-[#0F172A] font-mono tabular-nums mt-1.5 block">
                {counts.outgoingCount}
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] text-[#1E3A5F] border border-[#DBEAFE] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
            <span className="text-[#64748B]">
              {t('home.kpis.outgoingMeta', { withOffers: outgoingWithOffers })}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-[#1E3A5F] group-hover:text-[#FF6B00] transition-colors">
              <span>{t('home.kpis.outgoingAction')}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>

        {/* Incoming Orders */}
        <Link
          to="/orders/incoming"
          className="group bg-white rounded-xl border border-[#E2E8F0] p-5 flex flex-col justify-between gap-4 hover:border-[#CBD5E1] hover:shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-[#64748B] block">
                {t('home.kpis.incomingTitle')}
              </span>
              <span className="text-2xl sm:text-3xl font-black text-[#0F172A] font-mono tabular-nums mt-1.5 block">
                {counts.incomingCount}
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FFF0E6] text-[#FF6B00] border border-[#FED7AA] flex items-center justify-center shrink-0">
              <Inbox className="w-5 h-5" />
            </div>
          </div>
          <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
            <span className="text-[#64748B]">{t('home.kpis.incomingMeta')}</span>
            <span className="inline-flex items-center gap-1 font-bold text-[#FF6B00]">
              <span>{t('home.kpis.incomingAction')}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>

        {/* Active Trips */}
        <Link
          to="/trips"
          className="group bg-white rounded-xl border border-[#E2E8F0] p-5 flex flex-col justify-between gap-4 hover:border-[#CBD5E1] hover:shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-[#64748B] block">
                {t('home.kpis.tripsTitle')}
              </span>
              <span className="text-2xl sm:text-3xl font-black text-[#0F172A] font-mono tabular-nums mt-1.5 block">
                {counts.activeTripsCount}
              </span>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5" />
            </div>
          </div>
          <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
            <span className="text-[#64748B]">{t('home.kpis.tripsMeta')}</span>
            <span className="inline-flex items-center gap-1 font-bold text-[#059669] group-hover:text-[#047857]">
              <span>{t('home.kpis.tripsAction')}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>

        {/* Wallet Balance */}
        <Link
          to="/wallet"
          className="group bg-white rounded-xl border border-[#E2E8F0] p-5 flex flex-col justify-between gap-4 hover:border-[#CBD5E1] hover:shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-[#64748B] block">
                {t('home.kpis.walletTitle')}
              </span>
              <div className="flex items-baseline gap-1.5 mt-1.5">
                <span className="text-2xl sm:text-3xl font-black text-[#0F172A] font-mono tabular-nums">
                  {walletBalance.toLocaleString('en-US')}
                </span>
                <span className="text-xs font-bold text-[#64748B]">
                  {t('home.kpis.currency')}
                </span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#F8FAFC] text-[#0F172A] border border-[#E2E8F0] flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs">
            <span className="text-[#64748B]">{t('home.kpis.walletMeta')}</span>
            <span className="inline-flex items-center gap-1 font-bold text-[#1E3A5F] group-hover:text-[#FF6B00] transition-colors">
              <span>{t('home.kpis.walletAction')}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>
      </div>

      {/* Level 3: 2-Column Mid-Row (Action Center + Outgoing Lifecycle) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Action Center */}
        <section className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8F0] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#FFFBEB]/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] text-[#D97706] border border-[#FDE68A] flex items-center justify-center shrink-0">
                <AlertCircle className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-extrabold text-[#0F172A]">
                {t('home.actionCenter.title')}
              </h3>
            </div>

            {actionItems.length > 0 && (
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FF6B00] text-white font-mono tabular-nums">
                {t('home.actionCenter.countBadge', { count: actionItems.length })}
              </span>
            )}
          </div>

          {actionItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#ECFDF5] text-[#10B981] flex items-center justify-center mb-3">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-[#0F172A]">
                {t('home.actionCenter.emptyTitle')}
              </p>
              <p className="text-xs text-[#64748B] mt-1">
                {t('home.actionCenter.emptyDesc')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {actionItems.map((item) => {
                const ItemIcon = item.icon
                return (
                  <div
                    key={item.key}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                  >
                    <div className="flex items-start sm:items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          'w-10 h-10 rounded-xl border flex items-center justify-center shrink-0',
                          item.iconClass
                        )}
                      >
                        <ItemIcon className="w-[18px] h-[18px]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                          {item.title}
                        </div>
                        <div className="text-xs text-[#64748B] mt-0.5">{item.desc}</div>
                      </div>
                    </div>

                    <Link
                      to={item.to}
                      className={cn(
                        'min-h-[40px] inline-flex items-center justify-center px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]',
                        item.primaryCta
                          ? 'bg-[#0F172A] text-white hover:bg-[#1E293B]'
                          : 'bg-white text-[#0F172A] border border-[#CBD5E1] hover:bg-[#F1F5F9]'
                      )}
                    >
                      {item.cta}
                    </Link>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Outgoing Request Lifecycle Track */}
        <section className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8F0] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#0F172A]">
              {t('home.lifecycle.title')}
            </h3>
            <Link
              to="/orders/outgoing"
              className="text-xs font-bold text-[#FF6B00] hover:text-[#E85D04] inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] rounded"
            >
              <span>{t('home.kpis.outgoingAction')}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-5 space-y-3 flex-1 flex flex-col justify-center">
            {lifecycleStages.map((stage) => (
              <Link
                key={stage.key}
                to={stage.to}
                className="group block rounded-lg p-2 -mx-2 hover:bg-[#F8FAFC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={cn('w-2.5 h-2.5 rounded-full shrink-0', stage.dotClass)} />
                    <span className="text-xs font-bold text-[#334155] group-hover:text-[#0F172A] truncate">
                      {stage.label}
                    </span>
                  </div>
                  <span className="text-xs font-black text-[#0F172A] font-mono tabular-nums px-2 py-0.5 rounded-md bg-[#F1F5F9]">
                    {stage.count}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                  <div
                    className={cn('h-full rounded-full transition-all duration-300', stage.barClass)}
                    style={{ width: `${stage.count > 0 ? Math.max(8, stage.widthPct) : 0}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Level 4: 2-Column Bottom Row (Recent Orders + Active Trips & Latest Activity) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Orders Card */}
        <section className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold text-[#0F172A]">
              {t('home.recentOrders.title')}
            </h3>

            <div className="flex items-center gap-3">
              <div className="inline-flex p-0.5 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setRecentTab('outgoing')}
                  className={cn(
                    'min-h-[34px] px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]',
                    recentTab === 'outgoing'
                      ? 'bg-white text-[#0F172A] shadow-2xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  )}
                >
                  {t('home.recentOrders.tabOutgoing')}
                </button>
                <button
                  type="button"
                  onClick={() => setRecentTab('incoming')}
                  className={cn(
                    'min-h-[34px] px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]',
                    recentTab === 'incoming'
                      ? 'bg-white text-[#0F172A] shadow-2xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  )}
                >
                  {t('home.recentOrders.tabIncoming')}
                </button>
              </div>

              <Link
                to={recentTab === 'outgoing' ? '/orders/outgoing' : '/orders/incoming'}
                className="text-xs font-bold text-[#FF6B00] hover:text-[#E85D04] inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] rounded"
              >
                <span>{t('home.recentOrders.viewAll')}</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {recentOrders.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <FileText className="w-8 h-8 text-[#CBD5E1] mb-2" />
              <p className="text-xs font-semibold text-[#64748B]">
                {t('home.recentOrders.empty')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-xs font-bold font-mono tabular-nums text-[#1E3A5F]"
                        dir="ltr"
                      >
                        {order.id}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                        {order.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-[#64748B] flex-wrap">
                      <span className="inline-flex items-center gap-1 font-medium text-[#334155]">
                        <span>{order.pickupCity}</span>
                        <ArrowLeft className="w-3 h-3 text-[#94A3B8]" />
                        <span>{order.destCity}</span>
                      </span>
                      <span className="text-[#CBD5E1]">•</span>
                      <span>{order.weight}</span>
                      {order.offersCount > 0 && (
                        <>
                          <span className="text-[#CBD5E1]">•</span>
                          <span className="font-bold text-[#FF6B00]">
                            {t('home.recentOrders.offersCount', { count: order.offersCount })}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    <OrderStatusBadge status={order.status} size="sm" />
                    <Link
                      to={recentTab === 'outgoing' ? '/orders/outgoing' : '/orders/incoming'}
                      className="min-h-[36px] inline-flex items-center px-3 py-1 rounded-lg border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F172A] hover:bg-[#F1F5F9] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                    >
                      {t('home.recentOrders.actionView')}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Active Trips & Latest Activity Card */}
        <section className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden flex flex-col divide-y divide-[#E2E8F0]">
          {/* Active Trips Block */}
          <div>
            <div className="px-5 py-4 border-b border-[#F1F5F9] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#059669]" />
                <h3 className="text-sm font-extrabold text-[#0F172A]">
                  {t('home.activeTrips.title')}
                </h3>
              </div>
              <Link
                to="/trips"
                className="text-xs font-bold text-[#FF6B00] hover:text-[#E85D04] inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] rounded"
              >
                <span>{t('home.activeTrips.viewAll')}</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Link>
            </div>

            {activeTrips.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B]">
                {t('home.activeTrips.empty')}
              </div>
            ) : (
              <div className="divide-y divide-[#F1F5F9]">
                {activeTrips.map((trip) => (
                  <Link
                    key={trip.id}
                    to="/trips"
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF6B00]"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="text-xs font-bold font-mono tabular-nums text-[#1E3A5F]"
                          dir="ltr"
                        >
                          {trip.id}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F172A]">
                          <span>{trip.origin}</span>
                          <ArrowLeft className="w-3 h-3 text-[#94A3B8]" />
                          <span>{trip.destination}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-[#64748B] truncate">
                        <span>
                          {t('home.activeTrips.driverLabel')} {trip.driverName}
                        </span>
                        <span className="text-[#CBD5E1]">•</span>
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-[#94A3B8] shrink-0" />
                          <span className="truncate">{trip.lastKnownLocation}</span>
                        </span>
                      </div>
                    </div>

                    <span
                      className={cn(
                        'text-[11px] font-bold px-2.5 py-1 rounded-full border shrink-0 whitespace-nowrap',
                        getTripStatusBadgeStyle(trip.status)
                      )}
                    >
                      {t(`home.activeTrips.statuses.${trip.status}`)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Latest Activity Block */}
          <div>
            <div className="px-5 py-3.5 border-b border-[#F1F5F9] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#1E3A5F]" />
                <h3 className="text-sm font-extrabold text-[#0F172A]">
                  {t('home.activityFeed.title')}
                </h3>
              </div>
              <Link
                to="/notifications"
                className="text-xs font-bold text-[#FF6B00] hover:text-[#E85D04] inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] rounded"
              >
                <span>{t('home.activityFeed.viewNotifications')}</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Link>
            </div>

            {latestNotifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B]">
                {t('home.activityFeed.empty')}
              </div>
            ) : (
              <div className="divide-y divide-[#F1F5F9]">
                {latestNotifications.map((notif) => {
                  const { Icon, className } = getNotificationIcon(notif.type)
                  return (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => {
                        if (notif.unread) {
                          officePreviewStore.markNotificationRead(notif.id)
                        }
                        if (notif.targetPath) {
                          navigate(notif.targetPath)
                        }
                      }}
                      className="w-full text-right px-5 py-3 flex items-start gap-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#FF6B00]"
                    >
                      <div
                        className={cn(
                          'w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5',
                          className
                        )}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F172A] truncate">
                            {notif.title}
                          </span>
                          <span className="text-[11px] text-[#94A3B8] shrink-0">
                            {notif.time}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] truncate mt-0.5">
                          {notif.message}
                        </p>
                      </div>
                      {notif.unread && (
                        <span className="w-2 h-2 rounded-full bg-[#FF6B00] shrink-0 mt-2" />
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Restricted Action Gate Modal */}
      <RestrictedFeatureModal
        isOpen={isRestrictedOpen}
        onClose={() => setIsRestrictedOpen(false)}
        actionTitle={t('home.restrictedCreateTitle')}
        verificationStatus={verification?.status}
        submissionNumber={verification?.submissionNumber}
        publicNotes={verification?.publicNotes}
        onRefreshStatus={handleRefreshVerificationStatus}
        isRefreshing={isRefreshingStatus}
        onSuccessApproved={() => {
          navigate('/orders/outgoing?create=1')
        }}
      />
    </div>
  )
}

export default HomePage
