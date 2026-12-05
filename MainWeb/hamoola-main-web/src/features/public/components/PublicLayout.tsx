import React from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { ArrowLeft, LogIn, UserPlus } from 'lucide-react'
import { Button, HamoolaLogo } from '@hamoola/web-ui'
import { useMainAuth } from '../../../core/auth/MainAuthContext'

export const PublicLayout: React.FC = () => {
  const { isAuthenticated, user, resolveDestination } = useMainAuth()

  const activeDestination = user ? resolveDestination(user) : null

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0B1120]">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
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
            {isAuthenticated && activeDestination && (activeDestination.kind === 'partner' || activeDestination.kind === 'shipper') ? (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<ArrowLeft className="w-4 h-4" />}
                onClick={() => window.location.assign(activeDestination.targetPath)}
              >
                الذهاب إلى لوحتي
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
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-[#0B1120] text-white border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          <div className="space-y-3">
            <HamoolaLogo variant="horizontal" onDarkSurface size="md" subtitle="منصة حمولة اللوجستية" />
            <p className="text-xs text-slate-300 leading-relaxed max-w-sm">
              منصة موحدة تربط الشاحنين بشركات ومكاتب النقل والسائقين المستقلين بإجراءات موثقة وتتبع فوري.
            </p>
          </div>
          <div className="space-y-2 text-xs">
            <h3 className="font-bold text-white mb-3">بوابات الأعمال</h3>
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
                الخدمات وآلية العمل
              </Link>
            </div>
          </div>
          <div className="space-y-2 text-xs">
            <h3 className="font-bold text-white mb-3">تطبيق الجوال</h3>
            <p className="text-slate-300 leading-relaxed">
              للشاحنين، السائقين المستقلين، وسائقي الأسطول عبر تطبيق حمولة الموحد على iOS وAndroid.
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
