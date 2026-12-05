import React, { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronLeft, ChevronRight, LogOut, Menu, X } from 'lucide-react'
import { cn } from '../utils/cn'

export interface PortalNavItem {
  key: string
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: number
}

export interface PortalNavGroup {
  key: string
  label: string
  items: PortalNavItem[]
}

export interface PortalLayoutShellProps {
  portalTitle: string
  entityName: string
  entityBadgeLabel: string
  entityBadgeClass?: string
  accentHex?: string
  userDisplayName?: string | null
  userSubtitle?: string
  navGroups: PortalNavGroup[]
  brandLogo?: React.ReactNode
  avatar?: React.ReactNode
  headerExtra?: React.ReactNode
  homeHref?: string
  homeLabel?: string
  onLogout?: () => void
  logoutLabel?: string
  children: React.ReactNode
}

export const PortalLayoutShell: React.FC<PortalLayoutShellProps> = ({
  portalTitle,
  entityName,
  entityBadgeLabel,
  entityBadgeClass = 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
  accentHex = '#047857',
  userDisplayName,
  userSubtitle,
  navGroups,
  brandLogo,
  avatar,
  headerExtra,
  homeHref,
  homeLabel = 'بوابة حمولة الرئيسية',
  onLogout,
  logoutLabel = 'تسجيل الخروج',
  children,
}) => {
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const renderNavContent = (isCompact: boolean) => (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {brandLogo ?? (
            <div
              className="w-9 h-9 rounded-xl text-white font-black text-sm flex items-center justify-center shrink-0"
              style={{ backgroundColor: accentHex }}
            >
              ح
            </div>
          )}
          {!isCompact && (
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#0B1120] truncate">{portalTitle}</div>
              <div className="text-[11px] text-[#64748B] truncate">{entityName}</div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label="طي القائمة"
          className="hidden lg:inline-flex p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
        >
          {collapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.key} className="space-y-1">
            {!isCompact && (
              <div className="px-3 text-[11px] font-bold text-[#64748B] uppercase tracking-wide">
                {group.label}
              </div>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon
                const active =
                  item.href === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(item.href)
                return (
                  <Link
                    key={item.key}
                    to={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors',
                      active
                        ? 'bg-[#0B1120] text-white shadow-xs'
                        : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0B1120]'
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCompact && typeof item.badge === 'number' && item.badge > 0 && (
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums',
                          active ? 'bg-white/20 text-white' : 'bg-[#F1F5F9] text-[#0B1120]'
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {(homeHref || onLogout) && (
        <div className="p-3 border-t border-[#E2E8F0] space-y-1.5">
          {homeHref && (
            <a
              href={homeHref}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0B1120] transition-colors"
            >
              <ChevronRight className="w-4 h-4 shrink-0" />
              {!isCompact && <span>{homeLabel}</span>}
            </a>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold text-[#EF4444] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!isCompact && <span>{logoutLabel}</span>}
            </button>
          )}
        </div>
      )}
    </div>
  )

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] text-[#0B1120] flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block bg-white border-l border-[#E2E8F0] shrink-0 transition-all duration-200 sticky top-0 h-screen',
          collapsed ? 'w-[76px]' : 'w-[260px]'
        )}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[270px] bg-white h-full border-l border-[#E2E8F0] shadow-2xl">
            <button
              type="button"
              aria-label="إغلاق القائمة"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3.5 left-3 p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9]"
            >
              <X className="w-4 h-4" />
            </button>
            {renderNavContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#E2E8F0] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="فتح القائمة"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-[#E2E8F0] text-[#0B1120] hover:bg-[#F8FAFC]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span
              className={cn(
                'inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold',
                entityBadgeClass
              )}
            >
              {entityBadgeLabel}
            </span>
            <span className="text-xs sm:text-sm font-extrabold text-[#0B1120] truncate">
              {entityName}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {headerExtra}
            {(avatar || userDisplayName || userSubtitle) && (
              <div className="flex items-center gap-2 bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1 rounded-xl">
                {avatar}
                <div className="hidden sm:flex flex-col text-right leading-tight">
                  {userDisplayName && (
                    <span className="text-[11px] font-bold text-[#0B1120] max-w-[140px] truncate">
                      {userDisplayName}
                    </span>
                  )}
                  {userSubtitle && (
                    <span dir="ltr" className="text-[10px] font-mono text-[#64748B]">
                      {userSubtitle}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    </div>
  )
}
