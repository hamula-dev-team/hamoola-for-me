import React from 'react'
import { cn } from '../utils/cn'

export interface AuthSplitShellTheme {
  primaryColor: string
  accentColor: string
  softSurfaceColor: string
}

export interface AuthSplitShellProps {
  portalLabel: string
  portalSubtitle?: string
  theme: AuthSplitShellTheme
  headerTrailing?: React.ReactNode
  children: React.ReactNode
  className?: string
}

/**
 * Shared responsive split-screen shell for ShipperWeb & PartnerWeb auth flows.
 * In RTL: form sits on the right column, reserved brand slot sits on the left.
 * Collapses to a single column on narrow viewports.
 */
export const AuthSplitShell: React.FC<AuthSplitShellProps> = ({
  portalLabel,
  portalSubtitle,
  theme,
  headerTrailing,
  children,
  className,
}) => {
  return (
    <div
      className={cn(
        'min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white text-[#0F172A]',
        className
      )}
    >
      {/* Form column (Right in RTL) */}
      <div className="flex flex-col justify-between px-4 py-6 sm:px-8 lg:px-12 bg-white">
        <header className="flex items-center justify-between gap-3">
          <span
            className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold border"
            style={{
              backgroundColor: theme.softSurfaceColor,
              color: theme.primaryColor,
              borderColor: `${theme.primaryColor}33`,
            }}
          >
            {portalLabel}
          </span>
          {headerTrailing}
        </header>

        <main className="my-auto py-8 flex justify-center">
          <div className="w-full max-w-md">{children}</div>
        </main>

        <footer className="text-center text-xs text-[#64748B]" />
      </div>

      {/* Reserved brand/identity column (Left in RTL, hidden on narrow screens) */}
      <aside
        aria-label={portalLabel}
        className="hidden lg:flex flex-col justify-between p-12 border-s border-[#E2E8F0]"
        style={{ backgroundColor: theme.softSurfaceColor }}
      >
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="h-11 w-11 rounded-xl flex items-center justify-center text-white font-black text-lg shadow-xs"
            style={{ backgroundColor: theme.primaryColor }}
          >
            ح
          </div>
          <div>
            <div className="text-base font-extrabold text-[#0F172A]">
              {portalLabel}
            </div>
            {portalSubtitle && (
              <div className="text-xs text-[#475569]">{portalSubtitle}</div>
            )}
          </div>
        </div>

        <div className="my-auto space-y-4">
          <div
            className="inline-block h-1.5 w-14 rounded-full"
            style={{ backgroundColor: theme.accentColor }}
          />
          <h2 className="text-2xl font-extrabold text-[#0F172A] leading-snug">
            {portalLabel}
          </h2>
          {portalSubtitle && (
            <p className="text-sm text-[#334155] leading-relaxed max-w-sm">
              {portalSubtitle}
            </p>
          )}
        </div>

        <div className="text-xs text-[#64748B]">HAMOOLA</div>
      </aside>
    </div>
  )
}
