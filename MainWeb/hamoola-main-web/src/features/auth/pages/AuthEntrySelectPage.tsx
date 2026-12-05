import React, { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Building2, PackageCheck, ShieldCheck, Smartphone, Truck, UserPlus } from 'lucide-react'
import { Card, HamoolaLogo } from '@hamoola/web-ui'
import { useMainAuth } from '../../../core/auth/MainAuthContext'

export const AuthEntrySelectPage: React.FC = () => {
  const { user, isAuthenticated, redirectToAuthoritativePortal } = useMainAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (isAuthenticated && user) {
      redirectToAuthoritativePortal(user, navigate)
    }
  }, [isAuthenticated, user, redirectToAuthoritativePortal, navigate])

  return (
    <div dir="rtl" className="min-h-dvh bg-[#F8FAFC] flex flex-col">
      <header className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" aria-label="العودة إلى الرئيسية">
            <HamoolaLogo variant="horizontal" tone="color" size="md" subtitle="بوابة الدخول الموحدة" />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/services"
              className="text-xs font-bold text-[#475569] hover:text-[#0B1120] transition-colors"
            >
              كيف تعمل المنصة؟
            </Link>
            <Link
              to="/auth/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1120] hover:bg-[#1E293B] text-white text-xs font-bold px-3.5 py-2 transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>حساب جديد</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col justify-center">
        <div className="text-center max-w-2xl mx-auto space-y-3 mb-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#D92D20] px-3 py-1 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>دخول موحد وآمن لمنصة حمولة</span>
          </span>
          <h1 className="text-3xl sm:text-4xl font-black text-[#0B1120]">اختر مسار دخولك للمتابعة</h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            ابدأ باختيار مسار دخولك على الويب. يوجّهك النظام تلقائياً إلى لوحة التحكم المعتمدة لحسابك بناءً على صلاحياتك الفعلية.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            to="/auth/login/shipper"
            className="group block focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] rounded-2xl"
          >
            <Card
              variant="elevated"
              className="h-full p-7 rounded-2xl border-2 border-[#E2E8F0] group-hover:border-[#1D4ED8] transition-all flex flex-col justify-between gap-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1D4ED8] flex items-center justify-center">
                    <PackageCheck className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-extrabold text-[#1D4ED8] bg-[#EFF6FF] px-3 py-1 rounded-full">
                    Shipper Portal
                  </span>
                </div>

                <div className="space-y-2">
                  <h2 className="text-xl font-black text-[#0B1120]">الشاحن (عادي أو تجاري)</h2>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    حساب واحد للشاحن يبدأ كحساب عادي مع إمكانية ترقيته بملف تجاري، لنشر الحمولات وإدارة المناقصات والحجز الفوري وتتبع الشحنات عبر الويب والموبايل.
                  </p>
                </div>

                <ul className="space-y-1.5 text-xs text-[#334155]">
                  <li>• إنشاء المسودات ونشر الحمولات الفورية والمزايدات</li>
                  <li>• مقارنة العروض واعتماد الضمان المالي الآمن</li>
                  <li>• ترقية اختيارية بالملف التجاري لتخصيص الجمهور المستهدف</li>
                </ul>
              </div>

              <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs font-extrabold text-[#1D4ED8]">
                <span>الدخول كشاحن</span>
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              </div>
            </Card>
          </Link>

          <Link
            to="/auth/login/partner"
            className="group block focus:outline-none focus:ring-2 focus:ring-[#047857] rounded-2xl"
          >
            <Card
              variant="elevated"
              className="h-full p-7 rounded-2xl border-2 border-[#E2E8F0] group-hover:border-[#047857] transition-all flex flex-col justify-between gap-6"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] flex items-center justify-center">
                    <Truck className="w-6 h-6" />
                  </div>
                  <span className="text-[11px] font-extrabold text-[#047857] bg-[#ECFDF5] px-3 py-1 rounded-full">
                    Transport Partner
                  </span>
                </div>

                <div className="space-y-2">
                  <h2 className="text-xl font-black text-[#0B1120]">شريك النقل</h2>
                  <p className="text-xs text-[#475569] leading-relaxed">
                    بوابة موحدة لشركات النقل ومكاتب النقل لإدارة المركبات وسائقي الأسطول وتنفيذ حمولات الشاحنين (`Inbound`) وإدارة حمولات الشريك المستقلة (`Outbound`).
                  </p>
                </div>

                <ul className="space-y-1.5 text-xs text-[#334155]">
                  <li className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#047857]" />
                    <span>يدعم شركات النقل (Company) ومكاتب النقل (Office)</span>
                  </li>
                  <li>• إدارة الأسطول وسائقي الأسطول وإسناد المهام</li>
                  <li>• استقبال العروض وطرح حمولات Outbound للسائقين المستقلين</li>
                </ul>
              </div>

              <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs font-extrabold text-[#047857]">
                <span>الدخول كشريك نقل</span>
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              </div>
            </Card>
          </Link>
        </div>

        <div className="mt-8 rounded-2xl bg-white border border-[#E2E8F0] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#475569]">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 text-[#D92D20] shrink-0" />
            <span>
              حسابات <strong className="text-[#0B1120]">السائق المستقل</strong> و<strong className="text-[#0B1120]">سائق الأسطول (OTP)</strong> مخصصة لتطبيق الهاتف، بينما يمكن للشاحن استخدام الويب أو التطبيق.
            </span>
          </div>
          <Link to="/auth/register" className="font-bold text-[#D92D20] hover:underline shrink-0">
            لا تملك حساباً؟ أنشئ حساباً الآن
          </Link>
        </div>
      </main>
    </div>
  )
}
