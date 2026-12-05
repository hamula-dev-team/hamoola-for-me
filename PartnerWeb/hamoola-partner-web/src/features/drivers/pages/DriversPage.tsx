import React, { useState, useMemo, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  UserPlus,
  Search,
  X,
  LayoutList,
  LayoutGrid,
  ShieldCheck,
  MapPin,
  Truck,
  Star,
  Eye,
  Send,
  Copy,
  CheckCircle2,
  Users2,
  RotateCcw,
} from 'lucide-react'
import { useI18n } from '../../../core/i18n'
import {
  useOfficePreviewState,
  officePreviewStore,
  type OfficeDriver,
  type DriverStatus,
} from '../../../shared/data/officeMockStore'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { HamoolaInput } from '../../../shared/components/HamoolaInput'
import { useAuth } from '../../../core/auth/AuthContext'
import { LiveServiceUnavailableWrapper } from '../../../shared/components/LiveServiceUnavailableWrapper'
import { FleetDriversLiveView } from '../components/FleetDriversLiveView'
import { cn } from '../../../shared/utils/cn'

type DriverFilterType = 'all' | 'vouched' | 'available' | 'on_trip'
type ViewMode = 'table' | 'grid'

interface InviteFormState {
  name: string
  phone: string
  vehicleType: string
  plateNumber: string
  vouch: boolean
}

const STATUS_BADGE_STYLES: Record<DriverStatus, { badge: string; dot: string }> = {
  available: {
    badge: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    dot: 'bg-[#10B981]',
  },
  on_trip: {
    badge: 'bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]',
    dot: 'bg-[#0284C7]',
  },
  offline: {
    badge: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
    dot: 'bg-[#64748B]',
  },
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[1].charAt(0)}`
  }
  return parts[0]?.slice(0, 2) || '—'
}

export interface DriversPageProps {
  previewMode?: boolean
}

export const DriversPage: React.FC<DriversPageProps> = ({ previewMode = false }) => {
  const { user } = useAuth()
  const isFrontendMock = import.meta.env.VITE_API_MODE !== 'live'
  if (!previewMode && !isFrontendMock) {
    if (user?.accountType === 'TransportPartner') {
      return <FleetDriversLiveView />
    }
    return (
      <LiveServiceUnavailableWrapper
        title="إدارة السائقين والشبكة"
        description="إدارة سائقي الأسطول المباشرة متاحة لحسابات TransportPartner الموحدة."
      />
    )
  }
  return <DriversPagePreview />
}

const DriversPagePreview: React.FC = () => {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { drivers } = useOfficePreviewState()

  const [filterType, setFilterType] = useState<DriverFilterType>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('table')
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null)
  const [isInviteOpen, setIsInviteOpen] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const defaultVehicleType = t('drivers.inviteModal.vehicleOptions.largeTractor')
  const [inviteForm, setInviteForm] = useState<InviteFormState>({
    name: '',
    phone: '',
    vehicleType: defaultVehicleType,
    plateNumber: '',
    vouch: true,
  })
  const [inviteErrors, setInviteErrors] = useState<Partial<Record<keyof InviteFormState, string>>>({})

  const showToast = useCallback((message: string) => {
    setToastMessage(message)
  }, [])

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => setToastMessage(null), 3500)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (isInviteOpen) {
        setIsInviteOpen(false)
      } else if (selectedDriverId) {
        setSelectedDriverId(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isInviteOpen, selectedDriverId])

  const selectedDriver: OfficeDriver | null = useMemo(
    () => (selectedDriverId ? drivers.find((d) => d.id === selectedDriverId) ?? null : null),
    [drivers, selectedDriverId]
  )

  const counts = useMemo(
    () => ({
      all: drivers.length,
      vouched: drivers.filter((d) => d.vouchedByOffice).length,
      available: drivers.filter((d) => d.status === 'available').length,
      on_trip: drivers.filter((d) => d.status === 'on_trip').length,
    }),
    [drivers]
  )

  const filteredDrivers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return drivers.filter((driver) => {
      if (filterType === 'vouched' && !driver.vouchedByOffice) return false
      if (filterType === 'available' && driver.status !== 'available') return false
      if (filterType === 'on_trip' && driver.status !== 'on_trip') return false

      if (!q) return true
      return (
        driver.name.toLowerCase().includes(q) ||
        driver.phone.toLowerCase().includes(q) ||
        driver.plateNumber.toLowerCase().includes(q) ||
        driver.location.toLowerCase().includes(q) ||
        driver.vehicleType.toLowerCase().includes(q)
      )
    })
  }, [drivers, filterType, searchQuery])

  const handleCopyPhone = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone)
      showToast(t('drivers.toasts.phoneCopied', { phone }))
    } catch {
      showToast(t('drivers.toasts.copyFailed'))
    }
  }

  const handleToggleVouch = (driver: OfficeDriver) => {
    const wasVouched = driver.vouchedByOffice
    officePreviewStore.toggleDriverVouch(driver.id)
    showToast(
      wasVouched
        ? t('drivers.toasts.vouchRemoved', { name: driver.name })
        : t('drivers.toasts.vouchAdded', { name: driver.name })
    )
  }

  const handleOpenInvite = () => {
    setInviteForm({
      name: '',
      phone: '',
      vehicleType: defaultVehicleType,
      plateNumber: '',
      vouch: true,
    })
    setInviteErrors({})
    setIsInviteOpen(true)
  }

  const handleSubmitInvite = (event: React.FormEvent) => {
    event.preventDefault()
    const nextErrors: Partial<Record<keyof InviteFormState, string>> = {}
    if (!inviteForm.name.trim()) {
      nextErrors.name = t('drivers.inviteModal.errors.nameRequired')
    }
    if (!inviteForm.phone.trim()) {
      nextErrors.phone = t('drivers.inviteModal.errors.phoneRequired')
    }
    if (!inviteForm.plateNumber.trim()) {
      nextErrors.plateNumber = t('drivers.inviteModal.errors.plateRequired')
    }

    if (Object.keys(nextErrors).length > 0) {
      setInviteErrors(nextErrors)
      return
    }

    const trimmedName = inviteForm.name.trim()
    officePreviewStore.inviteDriver({
      name: trimmedName,
      phone: inviteForm.phone.trim(),
      vehicleType: inviteForm.vehicleType,
      plateNumber: inviteForm.plateNumber.trim(),
      vouch: inviteForm.vouch,
    })
    setIsInviteOpen(false)
    showToast(t('drivers.toasts.driverInvited', { name: trimmedName }))
  }

  const resetFilters = () => {
    setFilterType('all')
    setSearchQuery('')
  }

  const statusLabel = (status: DriverStatus) => t(`drivers.status.${status}`)

  const filterPills: { key: DriverFilterType; label: string; count: number; icon?: React.ReactNode }[] = [
    { key: 'all', label: t('drivers.filters.all'), count: counts.all },
    {
      key: 'vouched',
      label: t('drivers.filters.vouched'),
      count: counts.vouched,
      icon: <ShieldCheck className="w-3.5 h-3.5" />,
    },
    { key: 'available', label: t('drivers.filters.available'), count: counts.available },
    { key: 'on_trip', label: t('drivers.filters.onTrip'), count: counts.on_trip },
  ]

  const renderDriverCard = (driver: OfficeDriver) => {
    const statusStyle = STATUS_BADGE_STYLES[driver.status]
    return (
      <div
        key={driver.id}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs hover:shadow-md hover:border-[#CBD5E1] transition-all flex flex-col justify-between gap-4"
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-[#FFF0E6] text-[#FF6B00] font-bold text-sm flex items-center justify-center shrink-0">
                {getInitials(driver.name)}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#0F172A] truncate">{driver.name}</h3>
                <p
                  dir="ltr"
                  className="text-xs text-[#64748B] font-mono tabular-nums text-right mt-0.5 truncate"
                >
                  {driver.phone}
                </p>
              </div>
            </div>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold shrink-0',
                statusStyle.badge
              )}
            >
              <span className={cn('w-1.5 h-1.5 rounded-full', statusStyle.dot)} />
              <span>{statusLabel(driver.status)}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-3">
            {driver.vouchedByOffice && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>{t('drivers.table.vouchedBadge')}</span>
              </span>
            )}
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F1F5F9] text-[#334155] border border-[#E2E8F0]">
              {t('drivers.table.vouchesCount', { count: driver.vouchCount })}
            </span>
          </div>

          <div className="mt-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[#0F172A] font-semibold truncate">
                <Truck className="w-4 h-4 text-[#64748B] shrink-0" />
                <span className="truncate">{driver.vehicleType}</span>
              </span>
              <span
                dir="ltr"
                className="font-mono tabular-nums text-[#334155] bg-white px-2 py-0.5 rounded-md border border-[#E2E8F0] shrink-0"
              >
                {driver.plateNumber}
              </span>
            </div>
            <div className="text-xs text-[#64748B] flex items-center justify-between gap-2">
              <span>
                {t('drivers.card.capacityLabel')}{' '}
                <strong className="text-[#0F172A] font-mono tabular-nums">{driver.capacity}</strong>
              </span>
              <span className="truncate">{driver.bodyType}</span>
            </div>
          </div>

          <div className="mt-3 flex items-start gap-2 text-xs text-[#475569]">
            <MapPin className="w-4 h-4 text-[#FF6B00] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-[#64748B]">{t('drivers.card.lastLocationLabel')} </span>
              <strong className="text-[#0F172A]">{driver.location}</strong>
              <span className="text-[#94A3B8] mr-1">({driver.lastLocationUpdate})</span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-[#E2E8F0] text-center">
            <div>
              <div className="inline-flex items-center justify-center gap-1 text-sm font-bold text-[#D97706] font-mono tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                <span>{driver.rating}</span>
              </div>
              <div className="text-[11px] text-[#64748B]">{t('drivers.card.ratingLabel')}</div>
            </div>
            <div>
              <div className="text-sm font-bold text-[#0F172A] font-mono tabular-nums">
                {driver.completedTrips}
              </div>
              <div className="text-[11px] text-[#64748B]">{t('drivers.card.tripsLabel')}</div>
            </div>
            <div>
              <div className="text-sm font-bold text-[#0F172A] font-mono tabular-nums">
                {driver.capacity}
              </div>
              <div className="text-[11px] text-[#64748B]">{t('drivers.card.maxLoadLabel')}</div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <HamoolaButton
            variant="outline"
            size="sm"
            className="flex-1 min-h-[44px]"
            leftIcon={<Eye className="w-4 h-4" />}
            onClick={() => setSelectedDriverId(driver.id)}
          >
            {t('drivers.table.viewProfile')}
          </HamoolaButton>
          <HamoolaButton
            variant="primary"
            size="sm"
            className="flex-1 min-h-[44px]"
            leftIcon={<Send className="w-4 h-4" />}
            onClick={() => navigate('/orders/outgoing?create=1')}
          >
            {t('drivers.table.directOrder')}
          </HamoolaButton>
        </div>
      </div>
    )
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E2E8F0] text-xs font-bold text-[#475569] tabular-nums">
          {t('drivers.page.resultsCount', { count: filteredDrivers.length })}
        </span>
        <HamoolaButton
          variant="primary"
          size="md"
          leftIcon={<UserPlus className="w-4 h-4" />}
          onClick={handleOpenInvite}
          className="shrink-0"
        >
          {t('drivers.page.inviteButton')}
        </HamoolaButton>
      </div>

      {/* Filters, Search & View Toggle */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {filterPills.map((pill) => {
              const active = filterType === pill.key
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setFilterType(pill.key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer min-h-[40px]',
                    active
                      ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-xs'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-[#F1F5F9]'
                  )}
                >
                  {pill.icon}
                  <span>{pill.label}</span>
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums',
                      active ? 'bg-white/20 text-white' : 'bg-white text-[#64748B] border border-[#E2E8F0]'
                    )}
                  >
                    {pill.count}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 text-[#94A3B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('drivers.filters.searchPlaceholder')}
                aria-label={t('drivers.filters.searchPlaceholder')}
                className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white pr-10 pl-9 py-2 text-sm text-[#0F172A] placeholder-[#94A3B8] focus:border-[#FF6B00] focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t('drivers.filters.clearSearch')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="hidden md:inline-flex items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label={t('drivers.filters.tableView')}
                title={t('drivers.filters.tableView')}
                className={cn(
                  'p-2 rounded-lg transition-colors cursor-pointer',
                  viewMode === 'table' ? 'bg-white text-[#FF6B00] shadow-2xs' : 'text-[#64748B] hover:text-[#0F172A]'
                )}
              >
                <LayoutList className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label={t('drivers.filters.gridView')}
                title={t('drivers.filters.gridView')}
                className={cn(
                  'p-2 rounded-lg transition-colors cursor-pointer',
                  viewMode === 'grid' ? 'bg-white text-[#FF6B00] shadow-2xs' : 'text-[#64748B] hover:text-[#0F172A]'
                )}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#64748B] pt-1 border-t border-[#F1F5F9]">
          <span>{t('drivers.page.resultsCount', { count: filteredDrivers.length })}</span>
          {(filterType !== 'all' || searchQuery.trim() !== '') && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-[#FF6B00] font-semibold hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('drivers.empty.reset')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      {filteredDrivers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-[#F1F5F9] text-[#94A3B8] flex items-center justify-center mx-auto mb-4">
            <Users2 className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-[#0F172A]">{t('drivers.empty.title')}</h3>
          <p className="text-sm text-[#64748B] mt-1 mb-5">{t('drivers.empty.desc')}</p>
          <HamoolaButton variant="outline" size="md" onClick={resetFilters}>
            {t('drivers.empty.reset')}
          </HamoolaButton>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          {viewMode === 'table' && (
            <div className="hidden md:block bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-bold text-[#475569]">
                      <th className="py-3.5 px-4">{t('drivers.table.driver')}</th>
                      <th className="py-3.5 px-4">{t('drivers.table.vehiclePlate')}</th>
                      <th className="py-3.5 px-4">{t('drivers.table.capacityBody')}</th>
                      <th className="py-3.5 px-4">{t('drivers.table.vouch')}</th>
                      <th className="py-3.5 px-4">{t('drivers.table.lastLocation')}</th>
                      <th className="py-3.5 px-4">{t('drivers.table.status')}</th>
                      <th className="py-3.5 px-4 text-center">{t('drivers.table.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-sm">
                    {filteredDrivers.map((driver) => {
                      const statusStyle = STATUS_BADGE_STYLES[driver.status]
                      return (
                        <tr
                          key={driver.id}
                          className="hover:bg-[#F8FAFC]/80 transition-colors"
                        >
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-[#FFF0E6] text-[#FF6B00] font-bold text-xs flex items-center justify-center shrink-0">
                                {getInitials(driver.name)}
                              </div>
                              <div>
                                <div className="font-bold text-[#0F172A]">{driver.name}</div>
                                <div
                                  dir="ltr"
                                  className="text-xs text-[#64748B] font-mono tabular-nums text-right"
                                >
                                  {driver.phone}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#0F172A]">{driver.vehicleType}</div>
                            <div
                              dir="ltr"
                              className="text-xs text-[#64748B] font-mono tabular-nums text-right mt-0.5"
                            >
                              {driver.plateNumber}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-[#0F172A] font-mono tabular-nums">
                              {driver.capacity}
                            </div>
                            <div className="text-xs text-[#64748B]">{driver.bodyType}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            {driver.vouchedByOffice ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                                <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B]" />
                                <span>{t('drivers.table.vouchedBadge')}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
                                {t('drivers.table.vouchesCount', { count: driver.vouchCount })}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-[#0F172A] font-medium">{driver.location}</div>
                            <div className="text-xs text-[#64748B]">{driver.lastLocationUpdate}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold',
                                statusStyle.badge
                              )}
                            >
                              <span className={cn('w-1.5 h-1.5 rounded-full', statusStyle.dot)} />
                              <span>{statusLabel(driver.status)}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedDriverId(driver.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E2E8F0] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer min-h-[36px]"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#64748B]" />
                                <span>{t('drivers.table.viewProfile')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => navigate('/orders/outgoing?create=1')}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FF6B00] hover:bg-[#E85D04] text-xs font-semibold text-white cursor-pointer min-h-[36px]"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>{t('drivers.table.directOrder')}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Card Grid View (always visible on < md, or on all viewports when grid mode selected) */}
          <div
            className={cn(
              'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4',
              viewMode === 'table' ? 'md:hidden' : ''
            )}
          >
            {filteredDrivers.map(renderDriverCard)}
          </div>
        </>
      )}

      {/* Driver Profile Side Drawer */}
      {selectedDriver && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40 backdrop-blur-[1px]"
          onClick={() => setSelectedDriverId(null)}
          role="dialog"
          aria-modal="true"
          aria-label={t('drivers.drawer.title')}
        >
          <div
            className="w-full max-w-lg bg-white h-full shadow-2xl border-r border-[#E2E8F0] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
              <h2 className="text-base font-bold text-[#0F172A]">{t('drivers.drawer.title')}</h2>
              <button
                type="button"
                onClick={() => setSelectedDriverId(null)}
                aria-label={t('drivers.drawer.closeLabel')}
                className="p-2 rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Identity Hero */}
              <div className="rounded-2xl bg-[#0F172A] text-white p-5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-14 h-14 rounded-2xl bg-[#FF6B00] text-white font-black text-lg flex items-center justify-center shrink-0">
                    {getInitials(selectedDriver.name)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold truncate">{selectedDriver.name}</h3>
                    <p
                      dir="ltr"
                      className="text-xs text-[#CBD5E1] font-mono tabular-nums text-right mt-1"
                    >
                      {selectedDriver.phone}
                    </p>
                  </div>
                </div>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold shrink-0',
                    STATUS_BADGE_STYLES[selectedDriver.status].badge
                  )}
                >
                  <span
                    className={cn(
                      'w-1.5 h-1.5 rounded-full',
                      STATUS_BADGE_STYLES[selectedDriver.status].dot
                    )}
                  />
                  <span>{statusLabel(selectedDriver.status)}</span>
                </span>
              </div>

              {/* 4 Quick Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center">
                  <div className="inline-flex items-center justify-center gap-1 text-base font-black text-[#D97706] font-mono tabular-nums">
                    <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
                    <span>{selectedDriver.rating}</span>
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-0.5">
                    {t('drivers.drawer.metrics.rating')}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center">
                  <div className="text-base font-black text-[#0284C7] font-mono tabular-nums">
                    {selectedDriver.completedTrips}
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-0.5">
                    {t('drivers.drawer.metrics.completedTrips')}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center">
                  <div className="text-base font-black text-[#10B981] font-mono tabular-nums">
                    {selectedDriver.vouchCount}
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-0.5">
                    {t('drivers.drawer.metrics.vouches')}
                  </div>
                </div>
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center">
                  <div className="text-base font-black text-[#0F172A] font-mono tabular-nums">
                    {t('drivers.drawer.onTimeRateValue')}
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-0.5">
                    {t('drivers.drawer.metrics.onTimeRate')}
                  </div>
                </div>
              </div>

              {/* Vehicle Specs */}
              <div className="rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <Truck className="w-4 h-4 text-[#FF6B00]" />
                  <span>{t('drivers.drawer.sections.vehicleSpecs')}</span>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-3">
                  <div className="text-sm font-bold text-[#0F172A]">{selectedDriver.vehicleType}</div>
                  <div className="text-xs text-[#64748B] mt-0.5">{selectedDriver.vehicleModel}</div>
                </div>
                <div className="divide-y divide-[#F1F5F9] text-xs">
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#64748B]">{t('drivers.drawer.fields.plateNumber')}</span>
                    <span dir="ltr" className="font-mono tabular-nums font-bold text-[#0F172A]">
                      {selectedDriver.plateNumber}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#64748B]">{t('drivers.drawer.fields.capacity')}</span>
                    <span className="font-mono tabular-nums font-bold text-[#0F172A]">
                      {selectedDriver.capacity}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#64748B]">{t('drivers.drawer.fields.bodyType')}</span>
                    <span className="font-semibold text-[#0F172A]">{selectedDriver.bodyType}</span>
                  </div>
                </div>
              </div>

              {/* Last Known Location */}
              <div className="rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <MapPin className="w-4 h-4 text-[#FF6B00]" />
                  <span>{t('drivers.drawer.sections.locationStatus')}</span>
                </div>
                <div className="divide-y divide-[#F1F5F9] text-xs">
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#64748B]">{t('drivers.drawer.fields.recordedLocation')}</span>
                    <span className="font-bold text-[#0F172A]">{selectedDriver.location}</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#64748B]">{t('drivers.drawer.fields.lastUpdate')}</span>
                    <span className="text-[#475569]">{selectedDriver.lastLocationUpdate}</span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#64748B]">{t('drivers.drawer.fields.readiness')}</span>
                    <span
                      className={cn(
                        'font-semibold',
                        selectedDriver.status === 'available'
                          ? 'text-[#065F46]'
                          : selectedDriver.status === 'on_trip'
                          ? 'text-[#075985]'
                          : 'text-[#64748B]'
                      )}
                    >
                      {selectedDriver.status === 'available'
                        ? t('drivers.drawer.fields.readyToLoad')
                        : selectedDriver.status === 'on_trip'
                        ? t('drivers.drawer.fields.currentlyOnTrip')
                        : t('drivers.drawer.fields.offlineStatus')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Vouch Status */}
              <div className="rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <ShieldCheck className="w-4 h-4 text-[#FF6B00]" />
                  <span>{t('drivers.drawer.sections.vouchStatus')}</span>
                </div>
                <div className="divide-y divide-[#F1F5F9] text-xs">
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#64748B]">{t('drivers.drawer.fields.networkRelation')}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#0F172A] font-semibold">
                      {selectedDriver.inMyNetwork
                        ? t('drivers.drawer.fields.inPreferredNetwork')
                        : t('drivers.drawer.fields.platformDriver')}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#64748B]">{t('drivers.drawer.fields.officeVouch')}</span>
                    {selectedDriver.vouchedByOffice ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A] font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B]" />
                        <span>{t('drivers.drawer.fields.vouchedOfficial')}</span>
                      </span>
                    ) : (
                      <span className="text-[#64748B] font-medium">
                        {t('drivers.drawer.fields.notVouchedYet')}
                      </span>
                    )}
                  </div>
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-[#64748B]">{t('drivers.drawer.fields.joinedDate')}</span>
                    <span dir="ltr" className="font-mono tabular-nums text-[#0F172A]">
                      {selectedDriver.joinedNetwork || t('common.dash')}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="px-6 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center gap-2">
              <HamoolaButton
                variant="primary"
                size="md"
                className="flex-1 min-w-[140px]"
                leftIcon={<Send className="w-4 h-4" />}
                onClick={() => navigate('/orders/outgoing?create=1')}
              >
                {t('drivers.drawer.actions.directOrder')}
              </HamoolaButton>
              <HamoolaButton
                variant="outline"
                size="md"
                leftIcon={<Copy className="w-4 h-4" />}
                onClick={() => handleCopyPhone(selectedDriver.phone)}
              >
                {t('drivers.drawer.actions.copyPhone')}
              </HamoolaButton>
              <HamoolaButton
                variant={selectedDriver.vouchedByOffice ? 'outline' : 'secondary'}
                size="md"
                leftIcon={<ShieldCheck className="w-4 h-4" />}
                onClick={() => handleToggleVouch(selectedDriver)}
              >
                {selectedDriver.vouchedByOffice
                  ? t('drivers.drawer.actions.unvouch')
                  : t('drivers.drawer.actions.vouch')}
              </HamoolaButton>
            </div>
          </div>
        </div>
      )}

      {/* Invite Driver Modal */}
      {isInviteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/45 backdrop-blur-[1px]"
          onClick={() => setIsInviteOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t('drivers.inviteModal.title')}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E2E8F0] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#FF6B00]" />
                <h2 className="text-base font-bold text-[#0F172A]">{t('drivers.inviteModal.title')}</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsInviteOpen(false)}
                aria-label={t('drivers.inviteModal.closeLabel')}
                className="p-2 rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitInvite} className="p-6 space-y-4">
              <p className="text-xs text-[#64748B] leading-relaxed">{t('drivers.inviteModal.subtitle')}</p>

              <HamoolaInput
                id="invite-driver-name"
                label={t('drivers.inviteModal.nameLabel')}
                placeholder={t('drivers.inviteModal.namePlaceholder')}
                value={inviteForm.name}
                onChange={(e) => {
                  setInviteForm((prev) => ({ ...prev, name: e.target.value }))
                  setInviteErrors((prev) => ({ ...prev, name: undefined }))
                }}
                error={inviteErrors.name}
                required
              />

              <HamoolaInput
                id="invite-driver-phone"
                dir="ltr"
                className="font-mono tabular-nums text-right"
                label={t('drivers.inviteModal.phoneLabel')}
                placeholder={t('drivers.inviteModal.phonePlaceholder')}
                value={inviteForm.phone}
                onChange={(e) => {
                  setInviteForm((prev) => ({ ...prev, phone: e.target.value }))
                  setInviteErrors((prev) => ({ ...prev, phone: undefined }))
                }}
                error={inviteErrors.phone}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="invite-vehicle-type"
                    className="block text-xs font-semibold text-[#334155] mb-1.5"
                  >
                    {t('drivers.inviteModal.vehicleTypeLabel')}
                  </label>
                  <select
                    id="invite-vehicle-type"
                    value={inviteForm.vehicleType}
                    onChange={(e) => setInviteForm((prev) => ({ ...prev, vehicleType: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#FF6B00] focus:outline-none focus:ring-2 focus:ring-[#FF6B00]/20"
                  >
                    <option value={t('drivers.inviteModal.vehicleOptions.largeTractor')}>
                      {t('drivers.inviteModal.vehicleOptions.largeTractor')}
                    </option>
                    <option value={t('drivers.inviteModal.vehicleOptions.smallTruck')}>
                      {t('drivers.inviteModal.vehicleOptions.smallTruck')}
                    </option>
                    <option value={t('drivers.inviteModal.vehicleOptions.reefer')}>
                      {t('drivers.inviteModal.vehicleOptions.reefer')}
                    </option>
                    <option value={t('drivers.inviteModal.vehicleOptions.tanker')}>
                      {t('drivers.inviteModal.vehicleOptions.tanker')}
                    </option>
                    <option value={t('drivers.inviteModal.vehicleOptions.mediumTruck')}>
                      {t('drivers.inviteModal.vehicleOptions.mediumTruck')}
                    </option>
                  </select>
                </div>

                <HamoolaInput
                  id="invite-plate-number"
                  dir="ltr"
                  className="font-mono tabular-nums text-right"
                  label={t('drivers.inviteModal.plateNumberLabel')}
                  placeholder={t('drivers.inviteModal.platePlaceholder')}
                  value={inviteForm.plateNumber}
                  onChange={(e) => {
                    setInviteForm((prev) => ({ ...prev, plateNumber: e.target.value }))
                    setInviteErrors((prev) => ({ ...prev, plateNumber: undefined }))
                  }}
                  error={inviteErrors.plateNumber}
                  required
                />
              </div>

              <label
                htmlFor="invite-vouch-checkbox"
                className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] cursor-pointer"
              >
                <input
                  id="invite-vouch-checkbox"
                  type="checkbox"
                  checked={inviteForm.vouch}
                  onChange={(e) => setInviteForm((prev) => ({ ...prev, vouch: e.target.checked }))}
                  className="mt-1 h-4 w-4 rounded border-[#CBD5E1] accent-[#FF6B00]"
                />
                <div>
                  <div className="text-xs font-bold text-[#92400E]">{t('drivers.inviteModal.vouchLabel')}</div>
                  <div className="text-[11px] text-[#B45309] mt-0.5">{t('drivers.inviteModal.vouchHint')}</div>
                </div>
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <HamoolaButton
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setIsInviteOpen(false)}
                >
                  {t('drivers.inviteModal.cancel')}
                </HamoolaButton>
                <HamoolaButton type="submit" variant="primary" size="md">
                  {t('drivers.inviteModal.submit')}
                </HamoolaButton>
              </div>
            </form>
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
