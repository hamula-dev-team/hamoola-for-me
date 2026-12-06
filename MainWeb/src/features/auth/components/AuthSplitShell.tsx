import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Building2, PackageCheck, ShieldCheck, Truck } from 'lucide-react'
import { HamoolaLogo, cn } from '@hamoola/web-ui'

export type AuthPortalMode = 'shipper' | 'partner'

interface AuthSplitShellProps {
  mode: AuthPortalMode
  children: React.ReactNode
}

const MODE_CONFIG: Record<
  AuthPortalMode,
  {
    badgeLabel: string
    portalTitle: string
    headline: string
    description: string
    highlights: string[]
    gradientClass: string
    badgeClass: string
    Icon: typeof PackageCheck
  }
> = {
  shipper: {
    badgeLabel: 'بوابة الشاحن',
    portalTitle: 'بوابة الشاحن — حمولة',
    headline: 'أدر شحناتك واستقبل العروض من لوحة واحدة.',
    description:
      'انشر حمولاتك بالسعر الفوري أو نظام العروض، قارن أسعار النقل، وتابع شحنتك حتى التسليم.',
    highlights: [
      'حساب موحد للشاحن الفردي والمنشآت التجارية',
      'حجز فوري بسعر ثابت أو استقبال عروض الأسعار',
      'متابعة الشحنات والفواتير والضمان المالي في مكان واحد',
    ],
    gradientClass: 'from-[#0B1120] via-[#172554] to-[#1D4ED8]',
    badgeClass: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]',
    Icon: PackageCheck,
  },
  partner: {
    badgeLabel: 'بوابة شريك النقل',
    portalTitle: 'بوابة شريك النقل — حمولة',
    headline: 'لوحة تشغيل موحدة لشركات ومكاتب النقل.',
    description:
      'تصفح الحمولات المتاحة، قدّم عروضك، وأدر أسطولك وسائقيك وحساباتك المالية من نظام واحد.',
    highlights: [
      'نظام موحد يجمع شركات ومكاتب النقل',
      'إدارة المركبات والسائقين والرحلات والعروض',
      'متابعة المحفظة والتحصيل وحالة التوثيق بسهولة',
    ],
    gradientClass: 'from-[#0B1120] via-[#1E293B] to-[#064E3B]',
    badgeClass: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]',
    Icon: Truck,
  },
}

export const AuthSplitShell: React.FC<AuthSplitShellProps> = ({ mode, children }) => {
  const cfg = MODE_CONFIG[mode]
  const ModeIcon = cfg.Icon

  return (
    <div dir="rtl" className="min-h-dvh grid grid-cols-1 lg:grid-cols-12 bg-white text-[#0B1120]">
      <main className="lg:col-span-7 flex flex-col justify-start pt-6 pb-12 lg:justify-center lg:py-12 px-6 sm:px-12">
        <div className="w-full max-w-[460px] mx-auto">
          <div className="flex items-center justify-between gap-3 mb-6">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#475569] hover:text-[#0B1120] transition-colors"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>العودة للرئيسية</span>
            </Link>

            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold',
                cfg.badgeClass
              )}
            >
              <ModeIcon className="w-3.5 h-3.5" />
              <span>{cfg.badgeLabel}</span>
            </span>
          </div>

          <div className="mb-7 lg:hidden">
            <HamoolaLogo variant="horizontal" tone="color" size="md" subtitle={cfg.portalTitle} />
          </div>

          {children}
        </div>
      </main>

      <aside
        aria-label={cfg.portalTitle}
        className={cn(
          'hidden lg:flex lg:col-span-5 relative overflow-hidden bg-gradient-to-br text-white p-12 flex-col justify-between',
          cfg.gradientClass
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

        <div className="relative z-10 space-y-8">
          <div className="flex items-center justify-between gap-3">
            <HamoolaLogo variant="horizontal" tone="mono-light" size="md" subtitle={cfg.portalTitle} />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-semibold">
              {mode === 'partner' ? <Building2 className="w-3.5 h-3.5" /> : <PackageCheck className="w-3.5 h-3.5" />}
              <span>{cfg.badgeLabel}</span>
            </span>
          </div>

          <div className="space-y-4 pt-6">
            <h2 className="text-2xl font-black leading-snug">{cfg.headline}</h2>
            <p className="text-sm text-white/80 leading-relaxed">{cfg.description}</p>
          </div>

          <ul className="space-y-3 pt-2">
            {cfg.highlights.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-xs text-white/90 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 rounded-2xl bg-white/10 border border-white/15 p-4 text-xs text-white/85 leading-relaxed">
          <strong className="block font-bold text-white mb-1">تحقق صلاحيات مرجعي من الخادم</strong>
          اختيار مسار الدخول يخصص واجهة الإدخال فقط، بينما يحدد الخادم البوابة المعتمدة وصلاحيات حسابك تلقائياً بعد المصادقة.
        </div>
      </aside>
    </div>
  )
}
