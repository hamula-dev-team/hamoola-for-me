import React from 'react'
import { Building2, Truck } from 'lucide-react'
import type { EntityKind } from '../../dashboard/types/dashboard.types'
import { getEntityTheme } from '../../../shared/utils/entityTheme'
import { HamoolaLogo } from '../../../shared/components/HamoolaLogo'
import { cn } from '../../../shared/utils/cn'

interface AuthSplitShellProps {
  children: React.ReactNode
  entityKind?: EntityKind
}

export const AuthSplitShell: React.FC<AuthSplitShellProps> = ({
  children,
  entityKind = 'TransportOffice',
}) => {
  const theme = getEntityTheme(entityKind)
  const EntityIcon = entityKind === 'TransportCompany' ? Truck : Building2

  return (
    <div dir="rtl" className="min-h-dvh grid grid-cols-1 lg:grid-cols-12 bg-white text-[#0B1120]">
      {/* Primary Form Workspace */}
      <main className="lg:col-span-7 flex flex-col justify-start pt-8 pb-10 lg:justify-center lg:py-12 px-6 sm:px-12 animate-hamoola-enter">
        <div className="w-full max-w-[420px] mx-auto">
          {/* Mobile Brand Lockup (Unified Hamoola Logo + Entity Pill) */}
          <div className="flex items-center justify-between gap-3 mb-7 lg:hidden">
            <HamoolaLogo variant="horizontal" tone="color" size="md" subtitle={theme.portalTitle} />

            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold transition-colors duration-200',
                theme.badgeClass
              )}
            >
              <EntityIcon className="w-3.5 h-3.5" />
              <span>{theme.label}</span>
            </span>
          </div>

          {children}
        </div>
      </main>

      {/* Architectural Logistics Brand Panel (Desktop) */}
      <aside
        aria-label={theme.portalTitle}
        className={cn(
          'hidden lg:flex lg:col-span-5 relative overflow-hidden bg-gradient-to-br text-white p-12 flex-col justify-between transition-colors duration-300',
          theme.panelGradientClass
        )}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#D92D20]/16 blur-3xl pointer-events-none"
        />

        {/* Unified Hamoola Official Logo + Entity Indicator */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <HamoolaLogo
            variant="horizontal"
            tone="color"
            onDarkSurface
            size="lg"
            subtitle="النقل والربط اللوجستي"
          />

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-white transition-all duration-200">
            <EntityIcon className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>{theme.label}</span>
          </span>
        </div>

        {/* Entity Focus Card + Hybrid Palette Route Motif */}
        <div className="relative z-10 my-auto py-8 space-y-6">
          <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-2">
            <div className="text-xs font-bold text-[#F59E0B]">{theme.portalTitle}</div>
            <p className="text-sm font-bold text-white leading-relaxed">
              {entityKind === 'TransportCompany'
                ? 'إدارة متكاملة لأسطول شركتك، الحمولات التعاقدية، ومتابعة الرحلات والسائقين عبر منصة حمولة.'
                : 'بوابة موحدة لإدارة حمولات مكتب النقل، استقبال عروض السائقين، ومتابعة التنفيذ خطوة بخطوة.'}
            </p>
          </div>

          <svg
            viewBox="0 0 360 130"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="w-full h-auto opacity-90"
          >
            <path
              d="M28 98 C 95 35, 165 112, 225 56 S 295 22, 332 42"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="2"
              strokeDasharray="5 5"
            />
            <path
              d="M28 98 L 130 68 L 225 56 L 332 42"
              stroke="#EF4444"
              strokeOpacity="0.65"
              strokeWidth="2"
            />
            <circle cx="28" cy="98" r="6" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="130" cy="68" r="5" fill="#FFFFFF" fillOpacity="0.9" />
            <circle cx="225" cy="56" r="8" fill="#0B1120" stroke="#EF4444" strokeWidth="2.5" />
            <circle cx="332" cy="42" r="6" fill="#F59E0B" />
          </svg>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs font-medium text-white/75 border-t border-white/10 pt-5">
          <span className="w-2 h-2 rounded-full bg-[#10B981]" aria-hidden="true" />
          <span>منظومة العمليات والتوثيق</span>
        </div>
      </aside>
    </div>
  )
}
