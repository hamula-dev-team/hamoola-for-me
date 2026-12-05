import React, { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { ArrowLeft, LogIn, Menu, ShieldCheck, UserPlus, X } from 'lucide-react'
import { Button, HamoolaLogo } from '@hamoola/web-ui'
import { useMainAuth } from '../../../core/auth/MainAuthContext'

export const PublicLayout: React.FC = () => {
  const { apiMode, isAuthenticated, user, resolveDestination } = useMainAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const activeDestination = user ? resolveDestination(user) : null

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0B1120]">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 lg:gap-8">
            <Link to="/" className="shrink-0">
              <HamoolaLogo variant="horizontal" tone="color" size="md" subtitle="النقل والربط اللوجستي" />
            </Link>
            <nav className="hidden md:flex items-center gap-6 text-sm font-bold text-[#334155]">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  isActive ? 'text-[#D92D20]' : 'hover:text-[#0B1120] transition-colors'
                }
              >
                الرئيسية
              </NavLink>
              <NavLink
                to="/services"
                className={({ isActive }) =>
                  isActive ? 'text-[#D92D20]' : 'hover:text-[#0B1120] transition-colors'
                }
              >
                الخدمات والمنظومة
              </NavLink>
              <a href="/#shippers" className="hover:text-[#047857] transition-colors">
                بوابة الشاحن
              </a>
              <a href="/#partners" className="hover:text-[#1D4ED8] transition-colors">
                شركاء النقل
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {apiMode === 'mock' && (
              <span className="hidden xl:inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] border border-[#FDE68A] px-2.5 py-1 text-[11px] font-bold text-[#92400E]">
                <ShieldCheck className="w-3.5 h-3.5" />
                بيئة معاينة تفاعلية (Mock)
              </span>
            )}

            <div className="hidden sm:flex items-center gap-2">
              {isAuthenticated && activeDestination && (activeDestination.kind === 'partner' || activeDestination.kind === 'shipper') ? (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<ArrowLeft className="w-4 h-4" />}
                  onClick={() => window.location.assign(activeDestination.targetPath)}
                >
                  الانتقال إلى لوحتي
                </Button>
              ) : (
                <>
                  <Link to="/auth/login">
                    <Button variant="outline" size="sm" leftIcon={<LogIn className="w-4 h-4" />}>
                      تسجيل الدخول
                    </Button>
                  </Link>
                  <Link to="/auth/register">
                    <Button variant="primary" size="sm" leftIcon={<UserPlus className="w-4 h-4" />}>
                      إنشاء حساب
                    </Button>
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="قائمة التنقل"
              className="md:hidden p-2 rounded-xl border border-[#E2E8F0] text-[#0B1120] hover:bg-[#F8FAFC]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E2E8F0] bg-white px-4 py-4 space-y-3">
            <nav className="flex flex-col gap-2 text-sm font-bold text-[#334155]">
              <NavLink to="/" end onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                الرئيسية
              </NavLink>
              <NavLink to="/services" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                الخدمات والمنظومة
              </NavLink>
              <Link to="/auth/login/shipper" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[#047857]">
                دخول بوابة الشاحن
              </Link>
              <Link to="/auth/login/partner" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[#1D4ED8]">
                دخول بوابة شريك النقل
              </Link>
            </nav>
            <div className="pt-2 border-t border-[#E2E8F0] flex gap-2">
              <Link to="/auth/login" onClick={() => setMobileMenuOpen(false)} className="flex-1">
                <Button variant="outline" size="sm" className="w-full">تسجيل الدخول</Button>
              </Link>
              <Link to="/auth/register" onClick={() => setMobileMenuOpen(false)} className="flex-1">
                <Button variant="primary" size="sm" className="w-full">إنشاء حساب</Button>
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-[#0B1120] text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          <div className="space-y-3">
            <HamoolaLogo variant="horizontal" onDarkSurface size="md" subtitle="منصة حمولة اللوجستية" />
            <p className="text-xs text-slate-300 leading-relaxed max-w-sm">
              منصة موحدة تربط الشاحنين بشركات ومكاتب النقل والسائقين المستقلين عبر محافظات الجمهورية (صنعاء، عدن، الحديدة، تعز، حضرموت ومأرب) بإجراءات موثقة وتتبع فوري.
            </p>
          </div>
          <div className="space-y-2 text-xs">
            <h3 className="font-bold text-white mb-3">بوابات الأعمال الموحدة</h3>
            <div>
              <Link to="/auth/login/shipper" className="text-slate-300 hover:text-white">
                بوابة الشاحن الموحدة (Shipper Portal)
              </Link>
            </div>
            <div>
              <Link to="/auth/login/partner" className="text-slate-300 hover:text-white">
                بوابة شريك النقل (Transport Partner)
              </Link>
            </div>
            <div>
              <Link to="/services" className="text-slate-300 hover:text-white">
                الخدمات ودورة حياة الحمولة
              </Link>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            <h3 className="font-bold text-white mb-3">تطبيق الجوال والسائقون</h3>
            <p className="text-slate-300 leading-relaxed">
              للشاحنين، السائقين المستقلين، وسائقي الأسطول (`OTP`) عبر تطبيق حمولة الموحد على iOS وAndroid.
            </p>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-[11px] text-slate-400">
          © {new Date().getFullYear()} منصة حمولة — جميع الحقوق محفوظة.
        </div>
      </footer>
    </div>
  )
}
