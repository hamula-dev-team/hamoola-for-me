import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Package,
  Users2,
  UserCheck as InternalDriversIcon,
  Truck,
  MapPin,
  Wallet,
  ArrowLeftRight,
  BriefcaseBusiness,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogOut,
  Menu,
  X,
  Search,
  Bell,
  ShieldCheck,
  CheckCircle2,
  UserCheck,
  Store,
  Inbox,
  PackagePlus,
  Route,
  Building2,
} from 'lucide-react'
import { Avatar3D, usePersistedBusinessLogo } from '@hamoola/web-ui'
import { useI18n } from '../../core/i18n'
import { useAuth } from '../../core/auth/AuthContext'
import { resolveOfficeDisplayName } from '../utils/officeDisplay'
import {
  canUseEntityPreviewSwitcher,
  getEntityTheme,
  resolveEffectiveEntityKind,
} from '../utils/entityTheme'
import { resolveMainPortalPath } from '@hamoola/web-core'
import { resolveMainAuthEntryUrl } from '../utils/partnerNavigation'
import { EntityLogo } from '../components/EntityLogo'
import { HamoolaLogo } from '../components/HamoolaLogo'
import { StatusBadge } from '../components/StatusBadge'
import { MockDataBadge } from '../components/StateFeedback'
import { cn } from '../utils/cn'
import {
  DashboardShellProvider,
  useDashboardShell,
} from '../../features/dashboard/context/DashboardShellContext'
import { computeDashboardSnapshot } from '../../services/mock'
import { mapSnapshotToDashboardDataset } from '../../features/dashboard/services/dashboardSummaryMapper'
import type { EntityKind } from '../../features/dashboard/types/dashboard.types'
import { parseEntityKindParam } from '../../features/auth/utils/entitySelection'

export interface AppShellProps {
  children?: React.ReactNode
  pageTitle?: string
  previewMode?: boolean
}

interface NavChildItem {
  key: string
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: number
  isActive: (pathname: string) => boolean
}

interface NavItem {
  key: string
  label: string
  href?: string
  icon: React.ComponentType<{ className?: string }>
  badge?: number
  isStructuralOnly?: boolean
  isActive: (pathname: string) => boolean
  children?: NavChildItem[]
}

interface NavGroup {
  key: string
  label: string
  items: NavItem[]
}

const SIDEBAR_STORAGE_KEY = 'hamoola_sidebar_collapsed'

const AppShellInner: React.FC<AppShellProps> = ({
  children,
  pageTitle,
  previewMode = false,
}) => {
  const { t } = useI18n()
  const { user, partnerType, isAuthenticated, logout, fetchBusinessLogoBlob } = useAuth()
  const persistedLogoUrl = usePersistedBusinessLogo(
    previewMode ? null : user?.businessLogoDocumentId,
    fetchBusinessLogoBlob
  )
  const location = useLocation()
  const navigate = useNavigate()
  const shellCtx = useDashboardShell()
  const isDashboardScreen =
    location.pathname === '/' ||
    location.pathname === '/preview' ||
    location.pathname === '/preview/dashboard' ||
    location.pathname === '/dashboard-preview'

  const canSwitchPreviewEntity = canUseEntityPreviewSwitcher({
    previewMode,
    isAuthenticated,
    hasUserAccount: Boolean(user),
  })
  const showPreviewControls = canSwitchPreviewEntity && !isDashboardScreen

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
    } catch {
      return false
    }
  })

  const [mobileOpen, setMobileOpen] = useState<boolean>(false)
  const [loadsMenuOpen, setLoadsMenuOpen] = useState<boolean>(true)
  const [notifOpen, setNotifOpen] = useState<boolean>(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState<boolean>(false)
  const [readNotifIds, setReadNotifIds] = useState<Record<string, boolean>>({})

  const notifRef = useRef<HTMLDivElement | null>(null)
  const accountMenuRef = useRef<HTMLDivElement | null>(null)
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null)

  const entityKind: EntityKind = resolveEffectiveEntityKind({
    previewMode,
    isAuthenticated,
    userAccountType: user?.accountType,
    userPartnerType: partnerType,
    previewEntityKind: shellCtx?.previewEntityKind,
  })

  const snapshot = useMemo(() => computeDashboardSnapshot(entityKind), [entityKind])
  const dataset = useMemo(() => mapSnapshotToDashboardDataset(snapshot), [snapshot])
  const entityTheme = useMemo(() => getEntityTheme(entityKind), [entityKind])

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next))
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }, [])

  useEffect(() => {
    setMobileOpen(false)
    setNotifOpen(false)
    setAccountMenuOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false)
        setNotifOpen(false)
        setAccountMenuOpen(false)
      }
    }
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (notifOpen && notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false)
      }
      if (accountMenuOpen && accountMenuRef.current && !accountMenuRef.current.contains(target)) {
        setAccountMenuOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('mousedown', handlePointerDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('mousedown', handlePointerDown)
    }
  }, [notifOpen, accountMenuOpen])

  const entityName = previewMode
    ? isDashboardScreen
      ? entityTheme.label
      : dataset.defaultEntityName
    : resolveOfficeDisplayName({
        userFullName: user?.fullName,
        fallback: dataset.defaultEntityName,
      })

  const entityLogoUrl = previewMode ? undefined : persistedLogoUrl
  const isVerified = !isDashboardScreen && (previewMode ? true : user?.verification?.status === 'Approved')
  const effectiveVerificationStatus = previewMode ? 'Approved' : user?.verification?.status

  const showMockSidebarBadges = previewMode && !isDashboardScreen
  const notifications = showMockSidebarBadges ? dataset.notifications : []
  const unreadCount = notifications.filter((n) => n.unread && !readNotifIds[n.id]).length

  const toRoute = useCallback(
    (path: string) => (previewMode ? `/preview${path}` : path),
    [previewMode]
  )

  const navGroups: NavGroup[] = [
    {
      key: 'operations',
      label: t('shell.nav.mainGroup'),
      items: [
        {
          key: 'dashboard',
          label: t('shell.nav.dashboard'),
          href: previewMode ? `/dashboard-preview?type=${entityKind}` : '/',
          icon: LayoutDashboard,
          isActive: (pathname) =>
            pathname === '/' ||
            pathname === '/dashboard-preview' ||
            pathname === '/preview' ||
            pathname === '/preview/dashboard',
        },
        {
          key: 'loads-group',
          label: t('shell.nav.loads'),
          href: toRoute('/loads/market'),
          icon: Package,
          badge: !showMockSidebarBadges ? undefined :
            snapshot.counts.marketOpenCount +
            snapshot.counts.privatePendingCount +
            snapshot.counts.awaitingAssignmentCount,
          isActive: (pathname) =>
            pathname.startsWith('/loads') ||
            pathname.startsWith('/preview/loads') ||
            pathname.startsWith('/orders') ||
            pathname === '/loads-preview' ||
            pathname === '/orders-preview',
          children: [
            {
              key: 'loads-market',
              label: t('shell.nav.loadsMarket'),
              href: toRoute('/loads/market'),
              icon: Store,
              badge: !showMockSidebarBadges ? undefined : snapshot.counts.marketOpenCount,
              isActive: (pathname) =>
                pathname === '/loads/market' ||
                pathname === '/preview/loads/market' ||
                pathname === '/loads-preview',
            },
            {
              key: 'loads-private',
              label: t('shell.nav.loadsPrivate'),
              href: toRoute('/loads/private'),
              icon: Inbox,
              badge: !showMockSidebarBadges ? undefined : snapshot.counts.privatePendingCount,
              isActive: (pathname) =>
                pathname === '/loads/private' ||
                pathname === '/preview/loads/private' ||
                pathname === '/orders-preview',
            },
            {
              key: 'loads-mine',
              label: t('shell.nav.loadsMine'),
              href: toRoute('/loads/mine'),
              icon: PackagePlus,
              badge: !showMockSidebarBadges ? undefined : snapshot.counts.awaitingAssignmentCount,
              isActive: (pathname) =>
                pathname === '/loads/mine' || pathname === '/preview/loads/mine',
            },
            {
              key: 'loads-trips',
              label: t('shell.nav.loadsTrips'),
              href: toRoute('/loads/trips'),
              icon: Route,
              badge: !showMockSidebarBadges ? undefined :
                snapshot.counts.inProgressTripsCount + snapshot.counts.readyTripsCount,
              isActive: (pathname) =>
                pathname === '/loads/trips' || pathname === '/preview/loads/trips',
            },
          ],
        },
        {
          key: 'drivers-network',
          label: t('shell.nav.driversNetwork'),
          href: toRoute('/drivers/network'),
          icon: Users2,
          badge: !showMockSidebarBadges ? undefined : snapshot.counts.networkDriversCount,
          isActive: (pathname) =>
            pathname === '/drivers/network' || pathname === '/preview/drivers/network',
        },
        {
          key: 'drivers-internal',
          label: t('shell.nav.driversInternal'),
          href: toRoute('/drivers/internal'),
          icon: InternalDriversIcon,
          badge: !showMockSidebarBadges ? undefined : snapshot.counts.internalDriversAvailableCount,
          isActive: (pathname) =>
            pathname === '/drivers/internal' || pathname === '/preview/drivers/internal',
        },
        {
          key: 'vehicles',
          label: t('shell.nav.vehicles'),
          href: toRoute('/vehicles'),
          icon: Truck,
          badge: !showMockSidebarBadges ? undefined : snapshot.counts.ownedVehiclesAvailableCount,
          isActive: (pathname) =>
            pathname === '/vehicles' || pathname === '/preview/vehicles',
        },
        {
          key: 'tracking-map',
          label: t('shell.nav.trackingMap'),
          href: toRoute('/map'),
          icon: MapPin,
          isActive: (pathname) =>
            pathname.startsWith('/map') || pathname.startsWith('/preview/map'),
        },
      ],
    },
    {
      key: 'account',
      label: t('shell.nav.accountGroup'),
      items: [
        {
          key: 'wallet',
          label: t('shell.nav.wallet'),
          href: '/wallet',
          icon: Wallet,
          isStructuralOnly: previewMode,
          isActive: (pathname) => pathname.startsWith('/wallet'),
        },
        {
          key: 'transactions',
          label: t('shell.nav.transactions'),
          href: '/transactions',
          icon: ArrowLeftRight,
          isStructuralOnly: previewMode,
          isActive: (pathname) => pathname.startsWith('/transactions'),
        },
        {
          key: 'notifications',
          label: t('shell.nav.notifications'),
          href: '/notifications',
          icon: Bell,
          badge: isDashboardScreen ? undefined : unreadCount > 0 ? unreadCount : undefined,
          isStructuralOnly: previewMode,
          isActive: (pathname) => pathname.startsWith('/notifications'),
        },
        {
          key: 'settings',
          label: t('shell.nav.settings'),
          href: '/settings',
          icon: Settings,
          isStructuralOnly: previewMode,
          isActive: (pathname) => pathname.startsWith('/settings'),
        },
        ...(previewMode
          ? []
          : [
              entityKind === 'TransportCompany'
                ? {
                    key: 'company-licensing',
                    label: 'التراخيص والأسطول (شركة)',
                    href: '/company/licensing',
                    icon: Building2,
                    isActive: (pathname: string) => pathname.startsWith('/company'),
                  }
                : {
                    key: 'office-licensing',
                    label: 'التراخيص والوساطة (مكتب)',
                    href: '/office/licensing',
                    icon: Building2,
                    isActive: (pathname: string) => pathname.startsWith('/office'),
                  },
            ]),
      ],
    },
  ]

  const resolveDefaultPageTitle = (): string => {
    const { pathname } = location
    if (pathname.startsWith('/company')) return 'تجهيز وتراخيص شركة النقل'
    if (pathname.startsWith('/office')) return 'تجهيز وتراخيص مكتب النقل'
    if (
      pathname === '/' ||
      pathname === '/dashboard-preview' ||
      pathname === '/preview' ||
      pathname === '/preview/dashboard'
    ) {
      return t('shell.nav.dashboard')
    }
    if (
      pathname.endsWith('/loads/market') ||
      pathname === '/loads-preview'
    ) {
      return t('shell.nav.loadsMarket')
    }
    if (
      pathname.endsWith('/loads/private') ||
      pathname === '/orders-preview'
    ) {
      return t('shell.nav.loadsPrivate')
    }
    if (pathname.endsWith('/loads/mine')) return t('shell.nav.loadsMine')
    if (pathname.endsWith('/loads/trips')) return t('shell.nav.loadsTrips')
    if (pathname.startsWith('/loads') || pathname.startsWith('/orders')) {
      return t('shell.nav.loads')
    }
    if (pathname.endsWith('/drivers/internal')) return t('shell.nav.driversInternal')
    if (pathname.endsWith('/drivers/network') || pathname.startsWith('/drivers')) {
      return t('shell.nav.driversNetwork')
    }
    if (pathname.endsWith('/vehicles')) return t('shell.nav.vehicles')
    if (pathname.endsWith('/map')) return t('shell.nav.trackingMap')
    if (pathname.startsWith('/wallet')) return t('shell.nav.wallet')
    if (pathname.startsWith('/transactions')) return t('shell.nav.transactions')
    if (pathname.startsWith('/notifications')) return t('shell.nav.notifications')
    if (pathname.startsWith('/settings')) return t('shell.nav.settings')
    return t('shell.nav.dashboard')
  }

  const resolvedPageTitle = pageTitle || resolveDefaultPageTitle()

  const handleNavClickFeedback = (item: NavItem) => {
    setMobileOpen(false)
    shellCtx?.showShellToast(`القسم المحدد: ${item.label}`)
  }

  const handleFacilityCardClick = () => {
    setMobileOpen(false)
    if (previewMode) {
      shellCtx?.showShellToast(`ملف ${entityName}`)
    } else {
      navigate('/settings?tab=profile')
    }
  }

  const renderSidebarContent = (isCompact: boolean, isMobile = false) => (
    <>
      {/* Unified Official Hamoola Brand Header */}
      <div className="flex items-center justify-between gap-3 px-4 h-16 border-b border-white/10 shrink-0 overflow-hidden">
        <Link
          to={previewMode ? `/dashboard-preview?type=${entityKind}` : '/'}
          className="flex items-center min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20] rounded-lg"
        >
          {isCompact ? (
            <HamoolaLogo variant="mark" tone="color" size="md" />
          ) : (
            <HamoolaLogo
              variant="horizontal"
              tone="color"
              onDarkSurface
              size="md"
              subtitle={entityTheme.portalTitle}
            />
          )}
        </Link>

        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={t('shell.controls.closeMobileMenu')}
            className="min-w-[44px] min-h-[44px] -ml-2 inline-flex items-center justify-center rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav
        aria-label={t('shell.controls.mainNavAria')}
        className="flex-1 overflow-y-auto overflow-x-hidden py-3 space-y-3"
      >
        {navGroups.map((group, groupIndex) => (
          <div
            key={group.key}
            className={cn(groupIndex > 0 && 'pt-2.5 border-t border-white/10')}
          >
            {!isCompact && (
              <div className="px-4 pb-1.5 text-[11px] font-bold text-white/50 tracking-wide">
                {group.label}
              </div>
            )}

            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const active = item.isActive(location.pathname)
                const showBadge = typeof item.badge === 'number' && item.badge > 0
                const hasChildren = Boolean(item.children && item.children.length > 0)

                const itemClasses = cn(
                  'relative w-full min-h-[42px] flex items-center gap-3 py-2 text-sm border-r-[3px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D92D20]',
                  isCompact ? 'justify-center px-2' : 'px-4 text-right',
                  active
                    ? 'bg-[#1E293B] text-white border-[#D92D20] font-bold'
                    : 'text-white/80 border-transparent hover:bg-white/8 hover:text-white font-medium'
                )

                const content = (
                  <>
                    <Icon className={cn('w-[18px] h-[18px] shrink-0', active && 'text-[#EF4444]')} />
                    {!isCompact && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        {showBadge && (
                          <span
                            className={cn(
                              'inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-bold font-mono tabular-nums leading-none shrink-0',
                              active ? 'bg-[#D92D20] text-white' : 'bg-white/10 text-white/90'
                            )}
                          >
                            {item.badge}
                          </span>
                        )}
                        {hasChildren && (
                          <ChevronDown
                            className={cn(
                              'w-3.5 h-3.5 text-white/60 transition-transform duration-150 shrink-0',
                              loadsMenuOpen && 'rotate-180'
                            )}
                          />
                        )}
                      </>
                    )}
                  </>
                )

                if (hasChildren && item.children) {
                  if (isCompact && item.href) {
                    return (
                      <Link
                        key={item.key}
                        to={item.href}
                        title={item.label}
                        aria-label={item.label}
                        className={itemClasses}
                      >
                        {content}
                      </Link>
                    )
                  }

                  return (
                    <div key={item.key} className="space-y-0.5">
                      <button
                        type="button"
                        onClick={() => setLoadsMenuOpen((prev) => !prev)}
                        aria-expanded={loadsMenuOpen}
                        aria-label={t('shell.controls.toggleLoadsMenu')}
                        className={cn(itemClasses, 'cursor-pointer')}
                      >
                        {content}
                      </button>

                      {loadsMenuOpen && !isCompact && (
                        <div className="pr-5 pl-2 py-0.5 space-y-0.5 border-r border-white/10 mr-5">
                          {item.children.map((child) => {
                            const ChildIcon = child.icon
                            const childActive = child.isActive(location.pathname)
                            const showChildBadge =
                              typeof child.badge === 'number' && child.badge > 0
                            return (
                              <Link
                                key={child.key}
                                to={child.href}
                                className={cn(
                                  'w-full min-h-[36px] flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
                                  childActive
                                    ? 'bg-[#D92D20]/15 text-white font-bold border border-[#D92D20]/40'
                                    : 'text-white/75 hover:text-white hover:bg-white/8 font-medium'
                                )}
                              >
                                <ChildIcon
                                  className={cn(
                                    'w-3.5 h-3.5 shrink-0',
                                    childActive ? 'text-[#EF4444]' : 'text-white/60'
                                  )}
                                />
                                <span className="flex-1 truncate">{child.label}</span>
                                {showChildBadge && (
                                  <span
                                    className={cn(
                                      'inline-flex items-center justify-center min-w-[20px] h-4 px-1.5 rounded-full text-[10px] font-bold font-mono tabular-nums leading-none shrink-0',
                                      childActive
                                        ? 'bg-[#D92D20] text-white'
                                        : 'bg-white/10 text-white/90'
                                    )}
                                  >
                                    {child.badge}
                                  </span>
                                )}
                              </Link>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                }

                const useRealLink =
                  item.key === 'dashboard' || (!item.isStructuralOnly && Boolean(item.href))

                if (useRealLink && item.href) {
                  return (
                    <Link
                      key={item.key}
                      to={item.href}
                      title={isCompact ? item.label : undefined}
                      aria-label={isCompact ? item.label : undefined}
                      className={itemClasses}
                    >
                      {content}
                    </Link>
                  )
                }

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavClickFeedback(item)}
                    title={isCompact ? item.label : undefined}
                    aria-label={isCompact ? item.label : undefined}
                    className={cn(itemClasses, 'cursor-pointer active:scale-[0.99]')}
                  >
                    {content}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Facility Identity Card */}
      <div className="p-3 border-t border-white/10 shrink-0 overflow-hidden">
        <button
          type="button"
          onClick={handleFacilityCardClick}
          title={isCompact ? entityName : 'ملف المنشأة'}
          className={cn(
            'w-full text-right min-h-[44px] flex items-center gap-3 p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all duration-150 active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
            isCompact && 'justify-center p-1.5'
          )}
        >
          <EntityLogo
            entityKind={entityKind}
            name={entityName}
            logoUrl={entityLogoUrl}
            size="sm"
          />

          {!isCompact && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">{entityName}</div>
              <div className="flex items-center gap-1 mt-0.5 text-[11px] text-white/75 truncate">
                {isVerified && <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />}
                <span className="truncate">
                  {isVerified ? `${dataset.entityTypeLabel} معتمد` : dataset.entityTypeLabel}
                </span>
              </div>
            </div>
          )}
        </button>
      </div>
    </>
  )

  return (
    <div dir="rtl" className="flex h-screen overflow-hidden bg-[#F8FAFC] text-[#0B1120]">
      {/* Toast Feedback */}
      {shellCtx?.shellToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 max-w-sm bg-[#0B1120] text-white px-4 py-3 rounded-xl shadow-lg border border-[#334155] flex items-center gap-2.5 text-xs animate-hamoola-enter"
        >
          <CheckCircle2 className="w-4 h-4 text-[#F59E0B] shrink-0" />
          <span className="leading-relaxed">{shellCtx.shellToast}</span>
        </div>
      )}

      {/* Desktop Sidebar (Obsidian Black Anchor) */}
      <aside
        className={cn(
          'hidden lg:flex relative flex-col shrink-0 bg-[#0B1120] text-white border-l border-white/10 transition-[width] duration-200 select-none',
          collapsed ? 'w-[72px]' : 'w-[264px]'
        )}
      >
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={
            collapsed ? t('shell.controls.expandSidebar') : t('shell.controls.collapseSidebar')
          }
          title={
            collapsed ? t('shell.controls.expandSidebar') : t('shell.controls.collapseSidebar')
          }
          className="absolute top-[50px] -left-3.5 z-30 w-7 h-7 rounded-full bg-white text-[#334155] border border-[#CBD5E1] shadow-sm flex items-center justify-center hover:bg-[#F8FAFC] hover:text-[#0B1120] active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20] before:content-[''] before:absolute before:-inset-2"
        >
          {collapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>

        {renderSidebarContent(collapsed, false)}
      </aside>

      {/* Mobile / Tablet Drawer Overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#0B1120]/60 backdrop-blur-[1px] animate-hamoola-backdrop"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full bg-[#0B1120] text-white flex flex-col shadow-2xl animate-hamoola-drawer-start">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Entity-Specific Secondary Identity Accent Strip (Royal Blue vs Burnished Gold) */}
        <div
          className="h-[3px] w-full shrink-0 transition-colors duration-200"
          style={{ backgroundColor: entityTheme.secondaryHex }}
          aria-hidden="true"
        />

        {/* Topbar */}
        <header className="h-16 bg-white border-b border-[#E2E8F0] shrink-0 px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Right: Mobile menu + Page Title + Entity Type Badge */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t('shell.controls.openMobileMenu')}
              title={t('shell.controls.openMobileMenu')}
              className="lg:hidden min-w-[44px] min-h-[44px] -mr-2 inline-flex items-center justify-center rounded-xl text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0B1120] active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <h1 className="text-base sm:text-lg font-extrabold text-[#0B1120] truncate">
              {resolvedPageTitle}
            </h1>

            <span
              className={cn(
                showPreviewControls ? 'hidden xl:inline-flex' : 'hidden sm:inline-flex',
                'items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold shrink-0',
                entityTheme.badgeClass
              )}
            >
              {dataset.entityTypeLabel}
            </span>

            {showPreviewControls && (
              <>
                <div
                  role="group"
                  aria-label="محوّل معاينة نوع المنشأة أثناء التطوير فقط"
                  title="مخصص لمعاينة التصميم أثناء التطوير فقط — لا يغيّر نوع الحساب الفعلي"
                  className="hidden sm:inline-flex items-center gap-1 p-0.5 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0] shrink-0"
                >
                  <span className="hidden xl:inline px-1.5 text-[10px] font-bold text-[#64748B]">
                    معاينة تطويرية:
                  </span>
                  <button
                    type="button"
                    onClick={() => shellCtx?.setPreviewEntityKind('TransportOffice')}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer',
                      entityKind === 'TransportOffice'
                        ? 'bg-[#1D4ED8] text-white shadow-2xs'
                        : 'text-[#475569] hover:text-[#0B1120]'
                    )}
                  >
                    <Building2 className="w-3 h-3" />
                    <span>مكتب نقل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => shellCtx?.setPreviewEntityKind('TransportCompany')}
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer',
                      entityKind === 'TransportCompany'
                        ? 'bg-[#B45309] text-white shadow-2xs'
                        : 'text-[#475569] hover:text-[#0B1120]'
                    )}
                  >
                    <Truck className="w-3 h-3" />
                    <span>شركة نقل</span>
                  </button>
                </div>
                <MockDataBadge className="hidden xl:inline-flex" />
              </>
            )}
          </div>

          {/* Center: Topbar Search */}
          <div className="hidden xl:flex flex-1 max-w-md mx-2">
            <div className="relative w-full flex items-center">
              <Search className="w-4 h-4 text-[#64748B] absolute right-3 pointer-events-none" />
              <input
                ref={shellCtx?.searchInputRef}
                type="search"
                value={shellCtx?.searchQuery ?? ''}
                onChange={(e) => shellCtx?.setSearchQuery(e.target.value)}
                placeholder={t('shell.topBar.searchPlaceholder')}
                aria-label={t('shell.topBar.searchPlaceholder')}
                className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pr-9 pl-8 text-xs text-[#0B1120] placeholder-[#64748B] focus:outline-none focus:bg-white focus:border-[#D92D20] focus:ring-2 focus:ring-[#D92D20]/15 transition-all"
              />
              {shellCtx?.searchQuery && (
                <button
                  type="button"
                  onClick={() => shellCtx.setSearchQuery('')}
                  aria-label={t('shell.topBar.clearSearch')}
                  className="absolute left-2 p-1 rounded-md text-[#64748B] hover:text-[#0B1120] hover:bg-[#E2E8F0]/60 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Left: Verification Status, Notifications, Account Menu, Logout */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden lg:flex items-center">
              {!isDashboardScreen && <StatusBadge status={effectiveVerificationStatus} size="sm" />}
            </div>

            {/* Notifications Button + Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev)
                  setAccountMenuOpen(false)
                }}
                aria-expanded={notifOpen}
                aria-label={t('shell.controls.notificationsAria')}
                title={t('shell.controls.notificationsAria')}
                className="relative min-w-[42px] min-h-[42px] inline-flex items-center justify-center rounded-xl text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0B1120] active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
              >
                <Bell className="w-[18px] h-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 left-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#D92D20] text-white text-[10px] font-bold font-mono tabular-nums flex items-center justify-center leading-none border-2 border-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="dialog"
                  aria-label="الإشعارات"
                  className="absolute left-0 top-full mt-2 w-80 bg-white rounded-xl border border-[#E2E8F0] shadow-xl z-40 overflow-hidden animate-hamoola-pop"
                >
                  <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#0B1120]">الإشعارات</span>
                    {!isDashboardScreen && (
                      <span className="text-xs font-bold text-[#475569] tabular-nums">
                        {unreadCount} غير مقروءة
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-[#F1F5F9] max-h-72 overflow-y-auto">
                    {isDashboardScreen ? (
                      <p className="px-4 py-6 text-center text-xs font-semibold text-[#64748B]">
                        البيانات غير متاحة
                      </p>
                    ) : (
                    notifications.map((item) => {
                      const isUnread = item.unread && !readNotifIds[item.id]
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setReadNotifIds((prev) => ({ ...prev, [item.id]: true }))
                            setNotifOpen(false)
                            shellCtx?.showShellToast(item.title)
                          }}
                          className="w-full text-right px-4 py-3 hover:bg-[#F8FAFC] transition-colors flex items-start gap-2.5 cursor-pointer"
                        >
                          <span
                            className={cn(
                              'w-2 h-2 rounded-full mt-1.5 shrink-0',
                              isUnread ? 'bg-[#D92D20]' : 'bg-[#CBD5E1]'
                            )}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#0B1120] truncate">
                                {item.title}
                              </span>
                              <span className="text-[11px] text-[#64748B] shrink-0">
                                {item.time}
                              </span>
                            </div>
                            <p className="text-xs text-[#475569] mt-0.5 line-clamp-2">
                              {item.description}
                            </p>
                          </div>
                        </button>
                      )
                    })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Account Logo + Menu Dropdown */}
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen((prev) => !prev)
                  setNotifOpen(false)
                }}
                aria-expanded={accountMenuOpen}
                aria-label={t('shell.controls.profileAria')}
                className="min-h-[42px] inline-flex items-center gap-2 px-2 py-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#F1F5F9] active:scale-[0.985] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
              >
                <EntityLogo
                  entityKind={entityKind}
                  name={entityName}
                  logoUrl={entityLogoUrl}
                  size="sm"
                />
                {!previewMode && user && (
                  <Avatar3D variant={entityKind} name={user.fullName} size="xs" />
                )}
                <div className="hidden sm:block text-right leading-tight max-w-[140px]">
                  <div className="text-xs font-bold text-[#0B1120] truncate">{entityName}</div>
                  <div className="text-[11px] text-[#475569] truncate">
                    {dataset.entityTypeLabel}
                  </div>
                </div>
                <ChevronDown
                  className={cn(
                    'w-3.5 h-3.5 text-[#475569] shrink-0 transition-transform duration-150',
                    accountMenuOpen && 'rotate-180'
                  )}
                />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  aria-label="قائمة الحساب"
                  className="absolute left-0 top-full mt-2 w-60 bg-white rounded-xl border border-[#E2E8F0] shadow-xl z-40 overflow-hidden py-1 animate-hamoola-pop"
                >
                  <div className="px-4 py-2.5 border-b border-[#F1F5F9]">
                    <div className="text-xs font-extrabold text-[#0B1120] truncate">
                      {entityName}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 text-xs text-[#475569]">
                      <UserCheck className="w-3.5 h-3.5 text-[#10B981]" />
                      <span>{dataset.userRoleLabel}</span>
                    </div>
                  </div>

                  {!previewMode ? (
                    <Link
                      to="/settings"
                      role="menuitem"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0B1120]"
                    >
                      <BriefcaseBusiness className="w-4 h-4 text-[#64748B]" />
                      <span>ملف المنشأة والإعدادات</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false)
                        shellCtx?.showShellToast(`ملف ${entityName}`)
                      }}
                      className="w-full text-right flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0B1120] cursor-pointer"
                    >
                      <BriefcaseBusiness className="w-4 h-4 text-[#64748B]" />
                      <span>ملف المنشأة والإعدادات</span>
                    </button>
                  )}

                  <div className="border-t border-[#F1F5F9] mt-1 pt-1">
                    <a
                      href={resolveMainPortalPath('/', {
                        mainPortalEnvUrl: import.meta.env.VITE_MAIN_PORTAL_URL,
                      })}
                      role="menuitem"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0B1120]"
                    >
                      <Building2 className="w-4 h-4 text-[#64748B]" />
                      <span>منصة حمولة الرئيسية</span>
                    </a>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false)
                        if (previewMode) {
                          window.location.assign(
                            resolveMainAuthEntryUrl('/auth/login/partner', {
                              mainPortalEnvUrl: import.meta.env.VITE_MAIN_PORTAL_URL,
                            })
                          )
                        } else {
                          logout()
                        }
                      }}
                      className="w-full text-right flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#D92D20] hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t('shell.topBar.logout')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!previewMode && (
              <button
                type="button"
                onClick={() => logout()}
                aria-label={t('shell.topBar.logout')}
                title={t('shell.topBar.logout')}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-2.5 rounded-xl text-xs font-semibold text-[#475569] hover:text-[#D92D20] hover:bg-[#FEF2F2] active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden xl:inline">{t('shell.topBar.logout')}</span>
              </button>
            )}
          </div>
        </header>

        {/* Mobile / Tablet Search Strip */}
        <div className="xl:hidden bg-white border-b border-[#E2E8F0] px-4 py-2.5 shrink-0">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-[#64748B] absolute right-3 pointer-events-none" />
            <input
              ref={mobileSearchInputRef}
              type="search"
              value={shellCtx?.searchQuery ?? ''}
              onChange={(e) => shellCtx?.setSearchQuery(e.target.value)}
              placeholder={t('shell.topBar.searchPlaceholder')}
              aria-label={t('shell.topBar.searchPlaceholder')}
              className="w-full h-9 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg pr-9 pl-8 text-xs text-[#0B1120] placeholder-[#64748B] focus:outline-none focus:bg-white focus:border-[#D92D20]"
            />
            {shellCtx?.searchQuery && (
              <button
                type="button"
                onClick={() => shellCtx.setSearchQuery('')}
                aria-label={t('shell.topBar.clearSearch')}
                className="absolute left-2 p-1 rounded text-[#64748B]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 overflow-y-auto bg-[#F8FAFC]">{children ?? <Outlet />}</main>
      </div>
    </div>
  )
}

export function AppShell(props: AppShellProps) {
  const location = useLocation()
  const { isAuthenticated, user, partnerType } = useAuth()
  const allowPreviewEntitySwitch = canUseEntityPreviewSwitcher({
    previewMode: props.previewMode,
    isAuthenticated,
    hasUserAccount: Boolean(user),
  })

  const initialEntityKind: EntityKind = allowPreviewEntitySwitch
    ? parseEntityKindParam(new URLSearchParams(location.search).get('type')) ?? 'TransportCompany'
    : resolveEffectiveEntityKind({
        previewMode: false,
        isAuthenticated,
        userAccountType: user?.accountType,
        userPartnerType: partnerType,
      })

  return (
    <DashboardShellProvider
      initialEntityKind={initialEntityKind}
      allowPreviewEntitySwitch={allowPreviewEntitySwitch}
    >
      <AppShellInner {...props} />
    </DashboardShellProvider>
  )
}

export default AppShell
