import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  X,
  Plus,
  Minus,
  RotateCcw,
  Truck,
  ShieldCheck,
  MapPin,
  Send,
  Copy,
  CheckCircle2,
  ListFilter,
} from 'lucide-react'
import { useI18n } from '../../../core/i18n'
import {
  useOfficePreviewState,
  type OfficeDriver,
  type DriverStatus,
} from '../../../shared/data/officeMockStore'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { LiveServiceUnavailableWrapper } from '../../../shared/components/LiveServiceUnavailableWrapper'
import { cn } from '../../../shared/utils/cn'

type RegionFilter = 'all' | 'صنعاء' | 'عدن' | 'تعز' | 'الحديدة' | 'مأرب' | 'حضرموت' | 'إب'
type FleetTab = 'all' | 'available' | 'on_trip' | 'network'

const STATUS_STYLE: Record<DriverStatus, { color: string; badge: string; dot: string }> = {
  available: {
    color: '#10B981',
    badge: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    dot: 'bg-[#10B981]',
  },
  on_trip: {
    color: '#0284C7',
    badge: 'bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]',
    dot: 'bg-[#0284C7]',
  },
  offline: {
    color: '#64748B',
    badge: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
    dot: 'bg-[#64748B]',
  },
}

const REGION_CENTERS: Record<Exclude<RegionFilter, 'all'>, { x: number; y: number; scale: number }> = {
  صنعاء: { x: 42, y: 38, scale: 1.75 },
  عدن: { x: 48, y: 81, scale: 1.85 },
  تعز: { x: 38, y: 71, scale: 1.8 },
  الحديدة: { x: 22, y: 45, scale: 1.75 },
  مأرب: { x: 59, y: 39, scale: 1.75 },
  حضرموت: { x: 76, y: 55, scale: 1.65 },
  إب: { x: 42, y: 58, scale: 1.8 },
}

const CORRIDOR_NODES = [
  { key: 'hodeidah', x: 22, y: 45, regionKey: 'hodeidah' as const },
  { key: 'sanaa', x: 42, y: 38, regionKey: 'sanaa' as const },
  { key: 'dhamar', x: 43, y: 51, regionKey: 'dhamar' as const },
  { key: 'ibb', x: 42, y: 58, regionKey: 'ibb' as const },
  { key: 'taiz', x: 38, y: 71, regionKey: 'taiz' as const },
  { key: 'aden', x: 48, y: 82, regionKey: 'aden' as const },
  { key: 'marib', x: 59, y: 39, regionKey: 'marib' as const },
  { key: 'hadramout', x: 76, y: 55, regionKey: 'hadramout' as const },
]

export interface MapPageProps {
  previewMode?: boolean
}

export const MapPage: React.FC<MapPageProps> = ({ previewMode = false }) => {
  const isFrontendMock = import.meta.env.VITE_API_MODE !== 'live'
  if (!previewMode && !isFrontendMock) {
    return (
      <LiveServiceUnavailableWrapper
        title="خريطة العمليات والانتشار"
        description="لا يوجد مصدر بيانات تتبع حي موصول بالخريطة حتى الآن."
      />
    )
  }
  return <MapPagePreview />
}

const MapPagePreview: React.FC = () => {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { drivers } = useOfficePreviewState()

  const [selectedRegion, setSelectedRegion] = useState<RegionFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false)
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [fleetTab, setFleetTab] = useState<FleetTab>('all')
  const [scale, setScale] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const canvasRef = useRef<HTMLDivElement | null>(null)
  const dragStateRef = useRef<{
    active: boolean
    moved: boolean
    startX: number
    startY: number
    originX: number
    originY: number
  }>({ active: false, moved: false, startX: 0, startY: 0, originX: 0, originY: 0 })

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
      if (event.key !== 'Escape') return
      if (isSearchDropdownOpen) {
        setIsSearchDropdownOpen(false)
      } else if (selectedDriverId) {
        setSelectedDriverId(null)
      } else if (isDrawerOpen) {
        setIsDrawerOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSearchDropdownOpen, selectedDriverId, isDrawerOpen])

  const filteredDrivers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return drivers.filter((driver) => {
      if (selectedRegion !== 'all') {
        const matchesRegion =
          driver.governorate.includes(selectedRegion) ||
          driver.location.includes(selectedRegion) ||
          driver.city.includes(selectedRegion)
        if (!matchesRegion) return false
      }
      if (!q) return true
      return (
        driver.name.toLowerCase().includes(q) ||
        driver.city.toLowerCase().includes(q) ||
        driver.governorate.toLowerCase().includes(q) ||
        driver.vehicleType.toLowerCase().includes(q) ||
        driver.location.toLowerCase().includes(q) ||
        driver.plateNumber.toLowerCase().includes(q)
      )
    })
  }, [drivers, selectedRegion, searchQuery])

  const drawerDrivers = useMemo(() => {
    return filteredDrivers.filter((driver) => {
      if (fleetTab === 'available') return driver.status === 'available'
      if (fleetTab === 'on_trip') return driver.status === 'on_trip'
      if (fleetTab === 'network') return driver.inMyNetwork
      return true
    })
  }, [filteredDrivers, fleetTab])

  const selectedDriver: OfficeDriver | null = useMemo(
    () => (selectedDriverId ? drivers.find((d) => d.id === selectedDriverId) ?? null : null),
    [drivers, selectedDriverId]
  )

  const availableCount = useMemo(
    () => filteredDrivers.filter((d) => d.status === 'available').length,
    [filteredDrivers]
  )

  const showClusters = scale === 1 && selectedRegion === 'all' && searchQuery.trim() === ''

  const cityClusters = useMemo(() => {
    const groups = new Map<
      string,
      { governorate: string; drivers: OfficeDriver[]; hasAvailable: boolean; x: number; y: number }
    >()
    filteredDrivers.forEach((driver) => {
      const gov = driver.governorate
      const existing = groups.get(gov)
      if (!existing) {
        groups.set(gov, {
          governorate: gov,
          drivers: [driver],
          hasAvailable: driver.status === 'available',
          x: driver.mapX,
          y: driver.mapY,
        })
      } else {
        existing.drivers.push(driver)
        if (driver.status === 'available') existing.hasAvailable = true
        const len = existing.drivers.length
        existing.x = existing.drivers.reduce((acc, item) => acc + item.mapX, 0) / len
        existing.y = existing.drivers.reduce((acc, item) => acc + item.mapY, 0) / len
      }
    })
    return Array.from(groups.values())
  }, [filteredDrivers])

  const focusCoordinates = useCallback((mapX: number, mapY: number, targetScale: number) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    setScale(targetScale)
    if (!rect) {
      setPan({ x: 0, y: 0 })
      return
    }
    const offsetX = ((50 - mapX) / 100) * rect.width * targetScale
    const offsetY = ((50 - mapY) / 100) * rect.height * targetScale
    const maxPanX = (rect.width * (targetScale - 1)) / 2 + 120
    const maxPanY = (rect.height * (targetScale - 1)) / 2 + 120
    setPan({
      x: Math.max(-maxPanX, Math.min(maxPanX, offsetX)),
      y: Math.max(-maxPanY, Math.min(maxPanY, offsetY)),
    })
  }, [])

  const handleSelectRegion = (region: RegionFilter) => {
    setSelectedRegion(region)
    setSelectedDriverId(null)
    if (region === 'all') {
      setScale(1)
      setPan({ x: 0, y: 0 })
      return
    }
    const target = REGION_CENTERS[region]
    focusCoordinates(target.x, target.y, target.scale)
  }

  const handleResetView = () => {
    setSelectedRegion('all')
    setSelectedDriverId(null)
    setScale(1)
    setPan({ x: 0, y: 0 })
  }

  const handleZoomIn = () => {
    setScale((prev) => Math.min(2.2, Number((prev + 0.3).toFixed(2))))
  }

  const handleZoomOut = () => {
    setScale((prev) => {
      const next = Math.max(1, Number((prev - 0.3).toFixed(2)))
      if (next === 1) {
        setPan({ x: 0, y: 0 })
      }
      return next
    })
  }

  const handleFocusDriver = (driver: OfficeDriver) => {
    setIsSearchDropdownOpen(false)
    setSelectedDriverId(driver.id)
    focusCoordinates(driver.mapX, driver.mapY, Math.max(scale, 1.75))
  }

  const handleClusterClick = (governorate: string, x: number, y: number) => {
    const matchedRegion = (Object.keys(REGION_CENTERS) as Exclude<RegionFilter, 'all'>[]).find(
      (key) => key === governorate
    )
    if (matchedRegion) {
      handleSelectRegion(matchedRegion)
    } else {
      focusCoordinates(x, y, 1.7)
    }
  }

  const handleCopyPhone = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone)
      showToast(t('map.toasts.phoneCopied', { phone }))
    } catch {
      showToast(t('map.toasts.copyFailed'))
    }
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: event.clientX,
      startY: event.clientY,
      originX: pan.x,
      originY: pan.y,
    }
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.active) return
    const dx = event.clientX - dragStateRef.current.startX
    const dy = event.clientY - dragStateRef.current.startY
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragStateRef.current.moved = true
      setIsDragging(true)
      setPan({
        x: dragStateRef.current.originX + dx,
        y: dragStateRef.current.originY + dy,
      })
    }
  }

  const handlePointerUp = () => {
    const wasMoved = dragStateRef.current.moved
    dragStateRef.current.active = false
    dragStateRef.current.moved = false
    setIsDragging(false)
    if (!wasMoved) {
      setIsSearchDropdownOpen(false)
    }
  }

  const regionChips: { key: RegionFilter; label: string }[] = [
    { key: 'all', label: t('map.regions.all') },
    { key: 'صنعاء', label: t('map.regions.sanaa') },
    { key: 'عدن', label: t('map.regions.aden') },
    { key: 'تعز', label: t('map.regions.taiz') },
    { key: 'الحديدة', label: t('map.regions.hodeidah') },
    { key: 'مأرب', label: t('map.regions.marib') },
    { key: 'حضرموت', label: t('map.regions.hadramout') },
    { key: 'إب', label: t('map.regions.ibb') },
  ]

  const fleetTabs: { key: FleetTab; label: string }[] = [
    { key: 'all', label: t('map.drawer.tabs.all') },
    { key: 'available', label: t('map.drawer.tabs.available') },
    { key: 'on_trip', label: t('map.drawer.tabs.onTrip') },
    { key: 'network', label: t('map.drawer.tabs.network') },
  ]

  return (
    <div
      dir="rtl"
      className="h-[calc(100vh-4rem)] min-h-[560px] relative overflow-hidden bg-[#EBF2F7] select-none"
    >
      {/* Interactive Vector Map Canvas (LTR coordinate frame matching mapX/mapY percentages) */}
      <div
        ref={canvasRef}
        dir="ltr"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={cn(
          'absolute inset-0 overflow-hidden',
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        )}
      >
        <div
          className={cn(
            'relative w-full h-full origin-center',
            !isDragging && 'transition-transform duration-300 ease-out'
          )}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          }}
        >
          {/* Stylized Yemen SVG Geography & Logistics Corridors */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-label={t('map.controls.corridorsTitle')}
          >
            <defs>
              <linearGradient id="seaTint" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#DCEAF5" />
                <stop offset="100%" stopColor="#CFE2F1" />
              </linearGradient>
              <linearGradient id="landTint" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="100%" stopColor="#F1F5F9" />
              </linearGradient>
            </defs>

            {/* Water Background */}
            <rect x="0" y="0" width="100" height="100" fill="url(#seaTint)" />

            {/* Subtle Coordinate Grid */}
            {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((pos) => (
              <g key={pos}>
                <line
                  x1={pos}
                  y1={0}
                  x2={pos}
                  y2={100}
                  stroke="#94A3B8"
                  strokeOpacity={0.18}
                  strokeWidth={0.16}
                />
                <line
                  x1={0}
                  y1={pos}
                  x2={100}
                  y2={pos}
                  stroke="#94A3B8"
                  strokeOpacity={0.18}
                  strokeWidth={0.16}
                />
              </g>
            ))}

            {/* Stylized Yemen Landmass Silhouette */}
            <path
              d="M 18 22 L 38 14 L 58 12 L 82 14 L 94 26 L 92 48 L 83 58 L 74 63 L 62 72 L 50 85 L 39 87 L 31 82 L 24 68 L 19 52 L 16 36 Z"
              fill="url(#landTint)"
              stroke="#CBD5E1"
              strokeWidth={0.45}
            />

            {/* Subtle Highland Relief Contour */}
            <path
              d="M 28 28 Q 42 26 48 38 T 46 66 Q 36 74 30 60 T 28 28 Z"
              fill="#E2E8F0"
              fillOpacity={0.35}
            />

            {/* Major Logistics Corridors */}
            <g stroke="#0F172A" strokeOpacity={0.22} strokeWidth={0.45} fill="none">
              <line x1="22" y1="45" x2="42" y2="38" />
              <line x1="42" y1="38" x2="43" y2="51" />
              <line x1="43" y1="51" x2="42" y2="58" />
              <line x1="42" y1="58" x2="38" y2="71" />
              <line x1="38" y1="71" x2="48" y2="82" />
              <line x1="22" y1="45" x2="38" y2="71" strokeDasharray="1.2 0.8" />
              <line x1="42" y1="38" x2="59" y2="39" />
              <line x1="59" y1="39" x2="76" y2="55" />
              <line x1="48" y1="82" x2="76" y2="55" strokeDasharray="1.2 0.8" />
            </g>

            {/* Corridor Highlight Flow Lines */}
            <g stroke="#FF6B00" strokeOpacity={0.45} strokeWidth={0.28} strokeDasharray="1.5 1.2" fill="none">
              <line x1="22" y1="45" x2="42" y2="38" />
              <line x1="42" y1="38" x2="48" y2="82" />
              <line x1="42" y1="38" x2="76" y2="55" />
            </g>

            {/* City Hub Markers */}
            {CORRIDOR_NODES.map((node) => (
              <g key={node.key}>
                <circle cx={node.x} cy={node.y} r={0.9} fill="#FFFFFF" stroke="#0F172A" strokeWidth={0.35} />
                <text
                  x={node.x}
                  y={node.y - 1.8}
                  textAnchor="middle"
                  fill="#475569"
                  fontSize="2.1"
                  fontWeight="700"
                >
                  {t(`map.regions.${node.regionKey}`)}
                </text>
              </g>
            ))}
          </svg>

          {/* Map Pins / City Clusters */}
          {showClusters
            ? cityClusters.map((cluster) => (
                <button
                  key={cluster.governorate}
                  type="button"
                  onClick={() => handleClusterClick(cluster.governorate, cluster.x, cluster.y)}
                  aria-label={t('map.controls.clusterLabel', {
                    city: cluster.governorate,
                    count: cluster.drivers.length,
                  })}
                  style={{
                    left: `${cluster.x}%`,
                    top: `${cluster.y}%`,
                    transform: `translate(-50%, -50%) scale(${1 / scale})`,
                  }}
                  className="absolute z-10 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0F172A] text-white border-2 border-white shadow-lg hover:bg-[#1E3A5F] hover:scale-105 transition-all cursor-pointer"
                >
                  <span
                    className={cn(
                      'w-2.5 h-2.5 rounded-full shrink-0',
                      cluster.hasAvailable ? 'bg-[#10B981]' : 'bg-[#94A3B8]'
                    )}
                  />
                  <Truck className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" />
                  <span className="text-xs font-bold whitespace-nowrap">{cluster.governorate}</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-white/15 text-[11px] font-mono tabular-nums font-bold">
                    {cluster.drivers.length}
                  </span>
                </button>
              ))
            : filteredDrivers.map((driver, index) => {
                const isSelected = selectedDriverId === driver.id
                const style = STATUS_STYLE[driver.status]
                // Slight deterministic spiral jitter for overlapping coordinates when zoomed in
                const sameSpotIndex = filteredDrivers
                  .slice(0, index)
                  .filter(
                    (other) =>
                      Math.abs(other.mapX - driver.mapX) < 2.2 &&
                      Math.abs(other.mapY - driver.mapY) < 2.2
                  ).length
                const angle = sameSpotIndex * 1.4
                const jitterX = sameSpotIndex > 0 ? Math.cos(angle) * 1.6 : 0
                const jitterY = sameSpotIndex > 0 ? Math.sin(angle) * 1.6 : 0

                return (
                  <button
                    key={driver.id}
                    type="button"
                    onClick={() => handleFocusDriver(driver)}
                    aria-label={t('map.controls.driverPinLabel', {
                      name: driver.name,
                      location: driver.location,
                    })}
                    style={{
                      left: `${driver.mapX + jitterX}%`,
                      top: `${driver.mapY + jitterY}%`,
                      transform: `translate(-50%, -100%) scale(${1 / scale})`,
                    }}
                    className={cn(
                      'absolute z-10 group flex flex-col items-center cursor-pointer transition-transform',
                      isSelected && 'z-20 scale-110'
                    )}
                  >
                    <div
                      className={cn(
                        'w-10 h-10 rounded-full bg-white border-2 shadow-lg flex items-center justify-center transition-all group-hover:scale-110',
                        isSelected ? 'ring-4 ring-[#FF6B00]/30 border-[#FF6B00]' : ''
                      )}
                      style={{
                        borderColor: isSelected ? '#FF6B00' : style.color,
                        color: style.color,
                      }}
                    >
                      <Truck className="w-5 h-5" />
                    </div>
                    <span
                      className="w-2.5 h-2.5 rounded-full border-2 border-white -mt-1.5 shadow-sm"
                      style={{ backgroundColor: style.color }}
                    />
                  </button>
                )
              })}
        </div>
      </div>

      {/* Floating Top Search & Governorate Chips */}
      <div className="absolute top-4 right-4 left-4 z-20 flex flex-col gap-2.5 pointer-events-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Search Container */}
          <div className="relative w-full sm:w-80 pointer-events-auto">
            <div className="relative flex items-center bg-white rounded-2xl shadow-lg border border-[#E2E8F0]">
              <Search className="w-4 h-4 text-[#94A3B8] absolute right-3.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setIsSearchDropdownOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setIsSearchDropdownOpen(true)
                }}
                placeholder={t('map.search.placeholder')}
                aria-label={t('map.search.placeholder')}
                className="w-full min-h-[44px] bg-transparent pr-10 pl-9 py-2 text-sm text-[#0F172A] placeholder-[#94A3B8] focus:outline-none rounded-2xl"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('')
                    setIsSearchDropdownOpen(false)
                  }}
                  aria-label={t('map.search.clearLabel')}
                  className="absolute left-2.5 p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Live Search Dropdown */}
            {isSearchDropdownOpen && searchQuery.trim() !== '' && (
              <div className="absolute top-full mt-1.5 inset-x-0 bg-white rounded-2xl shadow-xl border border-[#E2E8F0] overflow-hidden max-h-72 overflow-y-auto">
                {filteredDrivers.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#64748B]">
                    {t('map.search.noResults', { query: searchQuery.trim() })}
                  </div>
                ) : (
                  <div className="divide-y divide-[#F1F5F9]">
                    {filteredDrivers.slice(0, 6).map((driver) => {
                      const style = STATUS_STYLE[driver.status]
                      return (
                        <button
                          key={driver.id}
                          type="button"
                          onClick={() => handleFocusDriver(driver)}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-8 h-8 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shrink-0"
                              style={{ color: style.color }}
                            >
                              <Truck className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#0F172A] truncate">
                                {driver.name}
                              </div>
                              <div className="text-[11px] text-[#64748B] truncate">
                                {driver.vehicleType} • {driver.location}
                              </div>
                            </div>
                          </div>
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0',
                              style.badge
                            )}
                          >
                            {t(`map.status.${driver.status}`)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Floating Stats Pill & Fleet Drawer Button */}
          <div className="flex items-center gap-2 pointer-events-auto self-start lg:self-auto">
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/95 backdrop-blur-xs shadow-lg border border-[#E2E8F0] text-xs font-bold text-[#0F172A] min-h-[44px]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] animate-pulse shrink-0" />
              <span>{t('map.stats.availableDrivers', { count: availableCount })}</span>
            </div>

            <button
              type="button"
              onClick={() => setIsDrawerOpen((prev) => !prev)}
              aria-label={
                isDrawerOpen ? t('map.drawer.closeLabel') : t('map.drawer.openLabel')
              }
              className={cn(
                'inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl shadow-lg border text-xs font-bold transition-all cursor-pointer min-h-[44px]',
                isDrawerOpen
                  ? 'bg-[#FF6B00] text-white border-[#FF6B00]'
                  : 'bg-[#0F172A] text-white border-[#0F172A] hover:bg-[#1E293B]'
              )}
            >
              <ListFilter className="w-4 h-4" />
              <span>{t('map.stats.fleetButton')}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[11px] font-mono tabular-nums">
                {t('map.stats.totalBadge', { count: filteredDrivers.length })}
              </span>
            </button>
          </div>
        </div>

        {/* Governorate Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pointer-events-auto">
          {regionChips.map((chip) => {
            const active = selectedRegion === chip.key
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => handleSelectRegion(chip.key)}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-xs font-bold border shadow-xs whitespace-nowrap transition-all cursor-pointer min-h-[36px]',
                  active
                    ? 'bg-[#FF6B00] text-white border-[#FF6B00]'
                    : 'bg-white/95 text-[#334155] border-[#E2E8F0] hover:bg-white hover:border-[#CBD5E1]'
                )}
              >
                {chip.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Zoom & Reset Floating Toolbar */}
      <div className="absolute bottom-5 left-4 z-20 flex flex-col bg-white rounded-2xl shadow-lg border border-[#E2E8F0] overflow-hidden">
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label={t('map.controls.zoomIn')}
          title={t('map.controls.zoomIn')}
          className="w-11 h-11 flex items-center justify-center text-[#0F172A] hover:bg-[#F8FAFC] border-b border-[#E2E8F0] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label={t('map.controls.zoomOut')}
          title={t('map.controls.zoomOut')}
          className="w-11 h-11 flex items-center justify-center text-[#0F172A] hover:bg-[#F8FAFC] border-b border-[#E2E8F0] cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          aria-label={t('map.controls.resetView')}
          title={t('map.controls.resetView')}
          className="w-11 h-11 flex items-center justify-center text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* Interactive Vehicle Popup Card */}
      {selectedDriver && (
        <div
          role="dialog"
          aria-label={selectedDriver.name}
          className="absolute bottom-4 right-4 left-18 sm:left-auto sm:w-96 z-30 bg-white rounded-2xl shadow-2xl border border-[#E2E8F0] p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-11 h-11 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shrink-0"
                style={{ color: STATUS_STYLE[selectedDriver.status].color }}
              >
                <Truck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-bold text-[#0F172A] truncate">
                    {selectedDriver.name}
                  </h3>
                  {(selectedDriver.vouchedByOffice || selectedDriver.inMyNetwork) && (
                    <ShieldCheck
                      className="w-4 h-4 text-[#F59E0B] shrink-0"
                      aria-label={t('map.popup.verifiedBadge')}
                    />
                  )}
                </div>
                <p className="text-xs text-[#64748B] truncate">
                  {selectedDriver.vehicleType} — {selectedDriver.vehicleModel}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDriverId(null)}
              aria-label={t('map.popup.closeLabel')}
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold',
                STATUS_STYLE[selectedDriver.status].badge
              )}
            >
              <span
                className={cn('w-1.5 h-1.5 rounded-full', STATUS_STYLE[selectedDriver.status].dot)}
              />
              <span>{t(`map.status.${selectedDriver.status}`)}</span>
            </span>
            <span
              dir="ltr"
              className="px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-mono tabular-nums font-bold text-[#0F172A]"
            >
              {selectedDriver.plateNumber}
            </span>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B]">{t('map.popup.locationLabel')}</span>
              <span className="font-bold text-[#0F172A] inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#FF6B00]" />
                <span>{selectedDriver.location}</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B]">{t('map.popup.lastUpdateLabel')}</span>
              <span className="text-[#475569]">{selectedDriver.lastLocationUpdate}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#64748B]">{t('map.popup.capacityLabel')}</span>
              <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
                {selectedDriver.capacity} • {selectedDriver.bodyType}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <HamoolaButton
              variant="primary"
              size="md"
              className="flex-1"
              leftIcon={<Send className="w-4 h-4" />}
              onClick={() => navigate('/orders/outgoing?create=1')}
            >
              {t('map.popup.directOrder')}
            </HamoolaButton>
            <HamoolaButton
              variant="outline"
              size="md"
              leftIcon={<Copy className="w-4 h-4" />}
              onClick={() => handleCopyPhone(selectedDriver.phone)}
            >
              {t('map.popup.copyPhone')}
            </HamoolaButton>
          </div>
        </div>
      )}

      {/* Collapsible Fleet Drawer */}
      {isDrawerOpen && (
        <aside
          aria-label={t('map.drawer.title')}
          className="absolute top-32 lg:top-28 bottom-4 right-4 w-80 max-w-[calc(100vw-2rem)] z-30 bg-white rounded-2xl shadow-2xl border border-[#E2E8F0] flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#FF6B00]" />
              <h2 className="text-sm font-bold text-[#0F172A]">{t('map.drawer.title')}</h2>
              <span className="px-2 py-0.5 rounded-full bg-[#FFF0E6] text-[#FF6B00] text-xs font-mono tabular-nums font-bold">
                {drawerDrivers.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              aria-label={t('map.drawer.closeLabel')}
              className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-4 border-b border-[#E2E8F0] bg-white px-2 pt-2 gap-1">
            {fleetTabs.map((tab) => {
              const active = fleetTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFleetTab(tab.key)}
                  className={cn(
                    'py-2 text-xs font-bold rounded-t-lg border-b-2 transition-colors cursor-pointer',
                    active
                      ? 'border-[#FF6B00] text-[#FF6B00]'
                      : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
                  )}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {drawerDrivers.length === 0 ? (
              <div className="py-12 px-4 text-center text-xs text-[#64748B]">
                {t('map.drawer.empty')}
              </div>
            ) : (
              drawerDrivers.map((driver) => {
                const style = STATUS_STYLE[driver.status]
                const isSelected = selectedDriverId === driver.id
                return (
                  <button
                    key={driver.id}
                    type="button"
                    onClick={() => handleFocusDriver(driver)}
                    className={cn(
                      'w-full text-right p-3 rounded-xl border transition-all flex items-start gap-3 cursor-pointer',
                      isSelected
                        ? 'bg-[#FFF0E6]/70 border-[#FF6B00]'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-white hover:border-[#CBD5E1]'
                    )}
                  >
                    <div
                      className="w-9 h-9 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0 mt-0.5"
                      style={{ color: style.color }}
                    >
                      <Truck className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F172A] truncate">
                          {driver.name}
                        </span>
                        <span
                          className="text-[11px] font-semibold shrink-0"
                          style={{ color: style.color }}
                        >
                          {t(`map.status.${driver.status}`)}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                        {driver.vehicleType} • {driver.location}
                      </div>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </aside>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-20 z-50 flex items-center gap-2.5 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-xl border border-white/10 text-sm font-medium max-w-md"
        >
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  )
}
