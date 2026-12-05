import React, { useState, useMemo, useEffect, useCallback } from 'react'
import {
  Route,
  Truck,
  Clock,
  CheckCircle2,
  Search,
  X,
  RotateCcw,
  Eye,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Package,
  Copy,
  Check,
  ArrowUpRight,
} from 'lucide-react'
import { useI18n } from '../../../core/i18n'
import {
  useOfficePreviewState,
  officePreviewStore,
  type OfficeTrip,
  type TripStatus,
} from '../../../shared/data/officeMockStore'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { LiveServiceUnavailableWrapper } from '../../../shared/components/LiveServiceUnavailableWrapper'
import { cn } from '../../../shared/utils/cn'

type QuickKpiFilter = 'all' | 'in_transit_group' | 'waiting_loading' | 'completed_group'

const PAGE_SIZE = 6

const ALL_STATUSES: TripStatus[] = [
  'waiting_loading',
  'loaded',
  'in_transit',
  'at_checkpoint',
  'at_destination',
  'delivered',
  'completed',
  'cancelled',
]

const NEXT_STAGE_MAP: Partial<Record<TripStatus, TripStatus>> = {
  waiting_loading: 'loaded',
  loaded: 'in_transit',
  in_transit: 'at_checkpoint',
  at_checkpoint: 'at_destination',
  at_destination: 'delivered',
  delivered: 'completed',
}

const STATUS_BADGE_STYLES: Record<TripStatus, { badge: string; dot: string }> = {
  waiting_loading: {
    badge: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    dot: 'bg-[#F59E0B]',
  },
  loaded: {
    badge: 'bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]',
    dot: 'bg-[#0284C7]',
  },
  in_transit: {
    badge: 'bg-[#FFF0E6] text-[#C2410C] border-[#FDBA74]',
    dot: 'bg-[#FF6B00]',
  },
  at_checkpoint: {
    badge: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
    dot: 'bg-[#D97706]',
  },
  at_destination: {
    badge: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    dot: 'bg-[#10B981]',
  },
  delivered: {
    badge: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    dot: 'bg-[#10B981]',
  },
  completed: {
    badge: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    dot: 'bg-[#059669]',
  },
  cancelled: {
    badge: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
    dot: 'bg-[#EF4444]',
  },
}

export interface TripsPageProps {
  previewMode?: boolean
}

export const TripsPage: React.FC<TripsPageProps> = ({ previewMode = false }) => {
  const isFrontendMock = import.meta.env.VITE_API_MODE !== 'live'
  if (!previewMode && !isFrontendMock) {
    return (
      <LiveServiceUnavailableWrapper
        title="الرحلات النشطة والتتبع"
        description="لا يوجد مصدر بيانات تشغيلي موصول بسجل الرحلات حتى الآن."
      />
    )
  }
  return <TripsPagePreview />
}

const TripsPagePreview: React.FC = () => {
  const { t } = useI18n()
  const { trips } = useOfficePreviewState()

  const [kpiFilter, setKpiFilter] = useState<QuickKpiFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<TripStatus | 'all'>('all')
  const [originFilter, setOriginFilter] = useState('all')
  const [destinationFilter, setDestinationFilter] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
  }, [])

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => setToastMessage(null), 3500)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && selectedTripId) {
        setSelectedTripId(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedTripId])

  const selectedTrip: OfficeTrip | null = useMemo(
    () => (selectedTripId ? trips.find((tr) => tr.id === selectedTripId) ?? null : null),
    [trips, selectedTripId]
  )

  const kpiCounts = useMemo(
    () => ({
      total: trips.length,
      inTransitGroup: trips.filter(
        (tr) => tr.status === 'in_transit' || tr.status === 'at_checkpoint'
      ).length,
      waitingLoading: trips.filter((tr) => tr.status === 'waiting_loading').length,
      completedGroup: trips.filter(
        (tr) => tr.status === 'completed' || tr.status === 'delivered'
      ).length,
    }),
    [trips]
  )

  const uniqueOrigins = useMemo(
    () => Array.from(new Set(trips.map((tr) => tr.origin).filter(Boolean))),
    [trips]
  )

  const uniqueDestinations = useMemo(
    () => Array.from(new Set(trips.map((tr) => tr.destination).filter(Boolean))),
    [trips]
  )

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return trips.filter((trip) => {
      if (kpiFilter === 'in_transit_group') {
        if (trip.status !== 'in_transit' && trip.status !== 'at_checkpoint') return false
      } else if (kpiFilter === 'waiting_loading') {
        if (trip.status !== 'waiting_loading') return false
      } else if (kpiFilter === 'completed_group') {
        if (trip.status !== 'completed' && trip.status !== 'delivered') return false
      }

      if (statusFilter !== 'all' && trip.status !== statusFilter) return false
      if (originFilter !== 'all' && trip.origin !== originFilter) return false
      if (destinationFilter !== 'all' && trip.destination !== destinationFilter) return false

      if (!q) return true
      return (
        trip.id.toLowerCase().includes(q) ||
        trip.requestId.toLowerCase().includes(q) ||
        trip.cargo.toLowerCase().includes(q) ||
        trip.cargoType.toLowerCase().includes(q) ||
        trip.driverName.toLowerCase().includes(q) ||
        trip.origin.toLowerCase().includes(q) ||
        trip.destination.toLowerCase().includes(q) ||
        trip.lastKnownLocation.toLowerCase().includes(q)
      )
    })
  }, [trips, kpiFilter, statusFilter, originFilter, destinationFilter, searchQuery])

  const totalPages = Math.max(1, Math.ceil(filteredTrips.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedTrips = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredTrips.slice(start, start + PAGE_SIZE)
  }, [filteredTrips, safePage])

  const hasActiveFilters =
    kpiFilter !== 'all' ||
    statusFilter !== 'all' ||
    originFilter !== 'all' ||
    destinationFilter !== 'all' ||
    searchQuery.trim() !== ''

  const handleResetFilters = () => {
    setKpiFilter('all')
    setSearchQuery('')
    setStatusFilter('all')
    setOriginFilter('all')
    setDestinationFilter('all')
    setCurrentPage(1)
  }

  const handleKpiClick = (nextKpi: QuickKpiFilter) => {
    setStatusFilter('all')
    setKpiFilter((prev) => (prev === nextKpi && nextKpi !== 'all' ? 'all' : nextKpi))
    setCurrentPage(1)
  }

  const handleCopyPhone = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone)
      showToast(t('trips.toasts.phoneCopied', { phone }))
    } catch {
      showToast(t('trips.toasts.copyFailed'))
    }
  }

  const handleAdvanceStage = (trip: OfficeTrip) => {
    const nextStatus = NEXT_STAGE_MAP[trip.status]
    if (!nextStatus) return
    officePreviewStore.advanceTripStage(trip.id, nextStatus)
    showToast(
      t('trips.toasts.stageAdvanced', {
        tripId: trip.id,
        status: t(`trips.status.${nextStatus}`),
      })
    )
  }

  const statusLabel = (status: TripStatus) => t(`trips.status.${status}`)

  const kpiCards: {
    key: QuickKpiFilter
    label: string
    value: number
    icon: React.ReactNode
    iconBox: string
  }[] = [
    {
      key: 'all',
      label: t('trips.kpi.total'),
      value: kpiCounts.total,
      icon: <Route className="w-5 h-5 text-[#0F172A]" />,
      iconBox: 'bg-[#F1F5F9]',
    },
    {
      key: 'in_transit_group',
      label: t('trips.kpi.inTransitGroup'),
      value: kpiCounts.inTransitGroup,
      icon: <Truck className="w-5 h-5 text-[#FF6B00]" />,
      iconBox: 'bg-[#FFF0E6]',
    },
    {
      key: 'waiting_loading',
      label: t('trips.kpi.waitingLoading'),
      value: kpiCounts.waitingLoading,
      icon: <Clock className="w-5 h-5 text-[#D97706]" />,
      iconBox: 'bg-[#FFFBEB]',
    },
    {
      key: 'completed_group',
      label: t('trips.kpi.completedGroup'),
      value: kpiCounts.completedGroup,
      icon: <CheckCircle2 className="w-5 h-5 text-[#10B981]" />,
      iconBox: 'bg-[#ECFDF5]',
    },
  ]

  const renderTripMobileCard = (trip: OfficeTrip) => {
    const style = STATUS_BADGE_STYLES[trip.status]
    return (
      <div
        key={trip.id}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div dir="ltr" className="font-mono tabular-nums font-bold text-sm text-[#0F172A] text-right">
              {trip.id}
            </div>
            <div className="text-xs text-[#64748B] mt-0.5">
              {trip.date} •{' '}
              <span dir="ltr" className="font-mono tabular-nums">
                {trip.requestId}
              </span>
            </div>
          </div>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold shrink-0',
              style.badge
            )}
          >
            <span className={cn('w-1.5 h-1.5 rounded-full', style.dot)} />
            <span>{statusLabel(trip.status)}</span>
          </span>
        </div>

        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
            <span>{trip.origin}</span>
            <ArrowLeft className="w-3.5 h-3.5 text-[#FF6B00]" />
            <span>{trip.destination}</span>
          </div>
          <div className="text-[#475569] flex items-center justify-between gap-2">
            <span className="truncate">{trip.cargoType}</span>
            <span className="font-mono tabular-nums font-semibold text-[#0F172A] shrink-0">
              {trip.weight}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 text-xs">
          <div>
            <div className="font-semibold text-[#0F172A]">{trip.driverName}</div>
            <div dir="ltr" className="font-mono tabular-nums text-[#64748B] text-right">
              {trip.plateNumber}
            </div>
          </div>
          <HamoolaButton
            variant="primary"
            size="sm"
            className="min-h-[40px]"
            leftIcon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => setSelectedTripId(trip.id)}
          >
            {t('trips.table.viewDetails')}
          </HamoolaButton>
        </div>
      </div>
    )
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* 4 Clickable KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const isActive = kpiFilter === card.key
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleKpiClick(card.key)}
              className={cn(
                'text-right bg-white rounded-2xl border p-5 transition-all cursor-pointer flex items-center justify-between gap-3 shadow-xs hover:shadow-md',
                isActive
                  ? 'border-[#FF6B00] ring-2 ring-[#FF6B00]/20'
                  : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
              )}
            >
              <div>
                <div className="text-xs font-semibold text-[#64748B]">{card.label}</div>
                <div className="text-2xl font-black text-[#0F172A] font-mono tabular-nums mt-1">
                  {card.value}
                </div>
              </div>
              <div
                className={cn(
                  'w-11 h-11 rounded-xl flex items-center justify-center shrink-0',
                  card.iconBox
                )}
              >
                {card.icon}
              </div>
            </button>
          )
        })}
      </div>

      {/* Search & Filters Toolbar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="relative lg:col-span-5">
            <Search className="w-4 h-4 text-[#94A3B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setCurrentPage(1)
              }}
              placeholder={t('trips.filters.searchPlaceholder')}
              aria-label={t('trips.filters.searchPlaceholder')}
              className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white pr-10 pl-9 py-2 text-sm text-[#0F172A] placeholder-[#94A3B8] focus:border-[#FF6B00] focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setCurrentPage(1)
                }}
                aria-label={t('trips.filters.clearSearch')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="lg:col-span-3">
            <select
              aria-label={t('trips.filters.statusAll')}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as TripStatus | 'all')
                setKpiFilter('all')
                setCurrentPage(1)
              }}
              className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/20"
            >
              <option value="all">{t('trips.filters.statusAll')}</option>
              {ALL_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label={t('trips.filters.originAll')}
              value={originFilter}
              onChange={(e) => {
                setOriginFilter(e.target.value)
                setCurrentPage(1)
              }}
              className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/20"
            >
              <option value="all">{t('trips.filters.originAll')}</option>
              {uniqueOrigins.map((origin) => (
                <option key={origin} value={origin}>
                  {origin}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 flex items-center gap-2">
            <select
              aria-label={t('trips.filters.destinationAll')}
              value={destinationFilter}
              onChange={(e) => {
                setDestinationFilter(e.target.value)
                setCurrentPage(1)
              }}
              className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/20"
            >
              <option value="all">{t('trips.filters.destinationAll')}</option>
              {uniqueDestinations.map((dest) => (
                <option key={dest} value={dest}>
                  {dest}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#64748B] pt-2 border-t border-[#F1F5F9]">
          <span>{t('trips.page.resultsCount', { count: filteredTrips.length })}</span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-[#FF6B00] font-semibold hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('trips.filters.reset')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Trips Content */}
      {filteredTrips.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-[#F1F5F9] text-[#94A3B8] flex items-center justify-center mx-auto mb-4">
            <Route className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-[#0F172A]">{t('trips.empty.title')}</h3>
          <p className="text-sm text-[#64748B] mt-1 mb-5">{t('trips.empty.desc')}</p>
          <HamoolaButton variant="outline" size="md" onClick={handleResetFilters}>
            {t('trips.empty.reset')}
          </HamoolaButton>
        </div>
      ) : (
        <>
          {/* Desktop 6-Column Table */}
          <div className="hidden md:block bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-bold text-[#475569]">
                    <th className="py-3.5 px-4">{t('trips.table.tripId')}</th>
                    <th className="py-3.5 px-4">{t('trips.table.cargo')}</th>
                    <th className="py-3.5 px-4">{t('trips.table.route')}</th>
                    <th className="py-3.5 px-4">{t('trips.table.driver')}</th>
                    <th className="py-3.5 px-4">{t('trips.table.status')}</th>
                    <th className="py-3.5 px-4 text-center">{t('trips.table.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {paginatedTrips.map((trip) => {
                    const style = STATUS_BADGE_STYLES[trip.status]
                    return (
                      <tr key={trip.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            onClick={() => setSelectedTripId(trip.id)}
                            dir="ltr"
                            className="font-mono tabular-nums font-bold text-[#FF6B00] hover:underline cursor-pointer block"
                          >
                            {trip.id}
                          </button>
                          <div className="text-xs text-[#64748B] mt-0.5">
                            {trip.date} •{' '}
                            <span dir="ltr" className="font-mono tabular-nums">
                              {trip.requestId}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#0F172A]">{trip.cargoType}</div>
                          <div className="text-xs text-[#64748B] font-mono tabular-nums mt-0.5">
                            {trip.weight}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="inline-flex items-center gap-1.5 font-bold text-[#0F172A]">
                            <span>{trip.origin}</span>
                            <ArrowLeft className="w-3.5 h-3.5 text-[#FF6B00]" />
                            <span>{trip.destination}</span>
                          </div>
                          <div className="text-xs text-[#64748B] truncate max-w-[200px] mt-0.5">
                            {trip.pickup}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#0F172A]">{trip.driverName}</div>
                          <div
                            dir="ltr"
                            className="text-xs text-[#64748B] font-mono tabular-nums text-right mt-0.5"
                          >
                            {trip.plateNumber}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold',
                              style.badge
                            )}
                          >
                            <span className={cn('w-1.5 h-1.5 rounded-full', style.dot)} />
                            <span>{statusLabel(trip.status)}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <HamoolaButton
                            variant="primary"
                            size="sm"
                            leftIcon={<Eye className="w-3.5 h-3.5" />}
                            onClick={() => setSelectedTripId(trip.id)}
                          >
                            {t('trips.table.viewDetails')}
                          </HamoolaButton>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card View */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {paginatedTrips.map(renderTripMobileCard)}
          </div>

          {/* Pagination Bar */}
          {totalPages > 1 && (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-[#64748B]">
                {t('trips.pagination.summary', {
                  current: safePage,
                  total: totalPages,
                  count: filteredTrips.length,
                })}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer min-h-[36px]"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>{t('trips.pagination.previous')}</span>
                </button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    aria-label={t('trips.pagination.pageAria', { page: pageNum })}
                    onClick={() => setCurrentPage(pageNum)}
                    className={cn(
                      'w-9 h-9 rounded-xl text-xs font-mono tabular-nums font-bold border transition-colors cursor-pointer',
                      pageNum === safePage
                        ? 'bg-[#FF6B00] text-white border-[#FF6B00]'
                        : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    )}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer min-h-[36px]"
                >
                  <span>{t('trips.pagination.next')}</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Trip Details Side Drawer */}
      {selectedTrip && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40 backdrop-blur-[1px]"
          onClick={() => setSelectedTripId(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selectedTrip.id}
        >
          <div
            className="w-full max-w-xl bg-white h-full shadow-2xl border-r border-[#E2E8F0] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
              <div>
                <div className="text-xs text-[#64748B]">{t('trips.drawer.pretitle')}</div>
                <div className="flex items-center gap-2.5 mt-0.5">
                  <h2 dir="ltr" className="text-lg font-black font-mono tabular-nums text-[#0F172A]">
                    {selectedTrip.id}
                  </h2>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold',
                      STATUS_BADGE_STYLES[selectedTrip.status].badge
                    )}
                  >
                    <span
                      className={cn(
                        'w-1.5 h-1.5 rounded-full',
                        STATUS_BADGE_STYLES[selectedTrip.status].dot
                      )}
                    />
                    <span>{statusLabel(selectedTrip.status)}</span>
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTripId(null)}
                aria-label={t('trips.drawer.closeLabel')}
                className="p-2 rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Route & Cargo Summary */}
              <div className="rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <Package className="w-4 h-4 text-[#FF6B00]" />
                  <span>{t('trips.drawer.routeSection')}</span>
                </div>

                <div className="rounded-xl bg-[#0F172A] text-white p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <span>{selectedTrip.origin}</span>
                    <ArrowLeft className="w-4 h-4 text-[#FF6B00]" />
                    <span>{selectedTrip.destination}</span>
                  </div>
                  <div dir="ltr" className="text-xs font-mono tabular-nums text-[#FDBA74] font-bold">
                    {selectedTrip.agreedPrice.toLocaleString('en-US')} {selectedTrip.currency}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.requestId')}</div>
                    <div dir="ltr" className="font-mono tabular-nums font-bold text-[#0F172A] text-right mt-0.5">
                      {selectedTrip.requestId}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.merchant')}</div>
                    <div className="font-semibold text-[#0F172A] mt-0.5">{selectedTrip.merchantName}</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.cargo')}</div>
                    <div className="font-semibold text-[#0F172A] mt-0.5">{selectedTrip.cargo}</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.weight')}</div>
                    <div className="font-mono tabular-nums font-bold text-[#0F172A] mt-0.5">
                      {selectedTrip.weight}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.pickup')}</div>
                    <div className="font-medium text-[#0F172A] mt-0.5">{selectedTrip.pickup}</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.dropoff')}</div>
                    <div className="font-medium text-[#0F172A] mt-0.5">{selectedTrip.dropoff}</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.startedAt')}</div>
                    <div className="text-[#0F172A] mt-0.5">{selectedTrip.startedAt}</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.estimatedArrival')}</div>
                    <div className="text-[#0F172A] mt-0.5">{selectedTrip.estimatedArrival}</div>
                  </div>
                </div>
              </div>

              {/* Driver & Vehicle Card */}
              <div className="rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                    <Truck className="w-4 h-4 text-[#FF6B00]" />
                    <span>{t('trips.drawer.driverSection')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyPhone(selectedTrip.driverPhone)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                    <span>{t('trips.drawer.actions.copyPhone')}</span>
                  </button>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[#0F172A]">{selectedTrip.driverName}</div>
                    <div dir="ltr" className="text-xs text-[#64748B] font-mono tabular-nums text-right mt-0.5">
                      {selectedTrip.driverPhone}
                    </div>
                  </div>
                  <div className="text-xs font-bold text-[#D97706] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-1 rounded-full font-mono tabular-nums">
                    {t('trips.drawer.fields.rating')}: {selectedTrip.driverRating}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.vehicle')}</div>
                    <div className="font-semibold text-[#0F172A] mt-0.5">
                      {selectedTrip.vehicleType} — {selectedTrip.vehicleModel}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.plateNumber')}</div>
                    <div dir="ltr" className="font-mono tabular-nums font-bold text-[#0F172A] text-right mt-0.5">
                      {selectedTrip.plateNumber}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.lastLocation')}</div>
                    <div className="font-semibold text-[#0F172A] mt-0.5 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#FF6B00]" />
                      <span>{selectedTrip.lastKnownLocation}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">{t('trips.drawer.fields.lastUpdate')}</div>
                    <div className="text-[#475569] mt-0.5">{selectedTrip.lastLocationUpdate}</div>
                  </div>
                </div>
              </div>

              {/* Interactive Checkpoints Timeline */}
              <div className="rounded-2xl border border-[#E2E8F0] p-4 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <MapPin className="w-4 h-4 text-[#FF6B00]" />
                  <span>{t('trips.drawer.timelineSection')}</span>
                </div>

                <div className="relative pr-4 space-y-4">
                  <div className="absolute right-[23px] top-2 bottom-2 w-0.5 bg-[#E2E8F0]" />
                  {selectedTrip.checkpoints.map((cp, index) => {
                    const isCompleted = cp.status === 'completed'
                    const isCurrent = cp.status === 'current'
                    return (
                      <div key={`${cp.name}-${index}`} className="relative flex items-start gap-3 pr-5">
                        <div
                          className={cn(
                            'absolute right-0 top-1 w-4 h-4 rounded-full border-2 flex items-center justify-center bg-white',
                            isCompleted
                              ? 'bg-[#10B981] border-[#10B981] text-white'
                              : isCurrent
                              ? 'border-[#FF6B00] ring-4 ring-[#FF6B00]/20'
                              : 'border-[#CBD5E1]'
                          )}
                        >
                          {isCompleted && <Check className="w-2.5 h-2.5" />}
                          {isCurrent && <span className="w-2 h-2 rounded-full bg-[#FF6B00]" />}
                        </div>

                        <div
                          className={cn(
                            'flex-1 rounded-xl border p-3 text-xs',
                            isCurrent
                              ? 'bg-[#FFF0E6]/50 border-[#FDBA74]'
                              : isCompleted
                              ? 'bg-[#F8FAFC] border-[#E2E8F0]'
                              : 'bg-white border-[#E2E8F0] opacity-75'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[#0F172A]">
                              {cp.name} — {cp.role}
                            </span>
                            <span className="text-[11px] text-[#64748B] font-mono tabular-nums shrink-0">
                              {cp.time}
                            </span>
                          </div>
                          <div className="text-[#475569] mt-0.5">{cp.location}</div>
                          {cp.note && <div className="text-[#64748B] mt-1">{cp.note}</div>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3">
              {NEXT_STAGE_MAP[selectedTrip.status] ? (
                <HamoolaButton
                  variant="primary"
                  size="md"
                  className="flex-1"
                  leftIcon={<ArrowUpRight className="w-4 h-4" />}
                  onClick={() => handleAdvanceStage(selectedTrip)}
                >
                  {t('trips.drawer.actions.advanceStage', {
                    nextStatus: statusLabel(NEXT_STAGE_MAP[selectedTrip.status]!),
                  })}
                </HamoolaButton>
              ) : (
                <div className="flex-1" />
              )}
              <HamoolaButton
                variant="outline"
                size="md"
                onClick={() => setSelectedTripId(null)}
              >
                {t('trips.drawer.actions.close')}
              </HamoolaButton>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 flex items-center gap-2.5 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-xl border border-white/10 text-sm font-medium max-w-md"
        >
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  )
}
