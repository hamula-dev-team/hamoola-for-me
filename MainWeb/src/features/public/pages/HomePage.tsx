import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Truck,
} from 'lucide-react'
import { formatYerCurrency, type MockDemoPersonaKey } from '@hamoola/web-core'
import { Button, Card } from '@hamoola/web-ui'
import { useMainAuth } from '../../../core/auth/MainAuthContext'

const LIFECYCLE_STEPS = [
  {
    number: '01',
    title: 'أنشئ شحنتك',
    summary: 'حدد البضاعة والوزن ومسار التحميل والتسليم واختر الحجز الفوري أو استقبال العروض.',
  },
  {
    number: '02',
    title: 'استقبل عروض النقل',
    summary: 'تتنافس شركات ومكاتب النقل الموثقة على تقديم أفضل سعر ومركبة مناسبة.',
  },
  {
    number: '03',
    title: 'ثبّت الترسية والضمان',
    summary: 'اعتمد العرض الأنسب واحجز قيمة الرحلة بأمان في محفظة الضمان.',
  },
  {
    number: '04',
    title: 'نفّذ وتابع حتى التسليم',
    summary: 'إسناد فوري للسائق والمركبة مع تتبع المراحل حتى إثبات التسليم.',
  },
]

const YEMEN_CORRIDORS = [
  { route: 'الحديدة ⇄ صنعاء', distance: '226 كم', duration: '4.5 ساعات', sampleRate: 1980000 },
  { route: 'صنعاء ⇄ عدن', distance: '365 كم', duration: '6.7 ساعات', sampleRate: 1950000 },
  { route: 'عدن ⇄ تعز', distance: '185 كم', duration: '3.5 ساعات', sampleRate: 1450000 },
  { route: 'المكلا ⇄ سيئون', distance: '320 كم', duration: '5.2 ساعات', sampleRate: 1850000 },
]

export const HomePage: React.FC = () => {
  const { apiMode, loginDemoPersona, redirectToAuthoritativePortal } = useMainAuth()
  const navigate = useNavigate()
  const [demoLoading, setDemoLoading] = useState<MockDemoPersonaKey | null>(null)

  const handleQuickDemo = async (persona: MockDemoPersonaKey) => {
    setDemoLoading(persona)
    try {
      const user = await loginDemoPersona(persona)
      redirectToAuthoritativePortal(user, navigate)
    } finally {
      setDemoLoading(null)
    }
  }

  return (
    <div className="space-y-16 pb-20">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#1E293B] text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#F59E0B]">
              <ShieldCheck className="w-4 h-4" />
              صنعاء • عدن • الحديدة • تعز • المكلا • مأرب
            </span>

            <h1 className="text-3xl sm:text-5xl font-black leading-tight tracking-tight">
              منصة <span className="text-[#EF4444]">حمولة</span> الذكية للشحن والنقل التجاري
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              منصة موحدة تربط الشاحنين بشركات ومكاتب النقل الموثقة مع إدارة الأساطيل، الضمان المالي، وتتبع الرحلات في كل المحافظات.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/auth/login">
                <Button variant="primary" size="lg" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                  تسجيل الدخول
                </Button>
              </Link>
              <Link to="/auth/register">
                <Button
                  variant="secondary"
                  size="lg"
                  className="bg-white/10 text-white border-white/20 hover:bg-white/15"
                >
                  إنشاء حساب جديد
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            {apiMode === 'mock' ? (
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-5 space-y-4 shadow-xl">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-[#FCD34D]">
                    <Sparkles className="w-4 h-4" />
                    <span>دخول سريع للمعاينة</span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-300">حسابات تجريبية جاهزة</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => void handleQuickDemo('partner_company')}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/10 hover:bg-[#047857] border border-white/15 px-3.5 py-2.5 text-right transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">شريك نقل (شركة)</div>
                      <div dir="ltr" className="text-[10px] font-mono text-slate-300">+967773334455</div>
                    </div>
                    <Truck className="w-4 h-4 text-[#34D399] shrink-0" />
                  </button>

                  <button
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => void handleQuickDemo('partner_office')}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/10 hover:bg-[#047857] border border-white/15 px-3.5 py-2.5 text-right transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">شريك نقل (مكتب)</div>
                      <div dir="ltr" className="text-[10px] font-mono text-slate-300">+967774445566</div>
                    </div>
                    <Building2 className="w-4 h-4 text-[#34D399] shrink-0" />
                  </button>

                  <button
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => void handleQuickDemo('shipper_commercial')}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/10 hover:bg-[#1D4ED8] border border-white/15 px-3.5 py-2.5 text-right transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">شاحن تجاري</div>
                      <div dir="ltr" className="text-[10px] font-mono text-slate-300">+967772223344</div>
                    </div>
                    <Building2 className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  </button>

                  <button
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => void handleQuickDemo('shipper_regular')}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/10 hover:bg-[#1D4ED8] border border-white/15 px-3.5 py-2.5 text-right transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">شاحن عادي</div>
                      <div dir="ltr" className="text-[10px] font-mono text-slate-300">+967771112233</div>
                    </div>
                    <PackageCheck className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#10B981] text-sm font-extrabold">
                    <PackageCheck className="w-4 h-4" />
                    بوابة الشاحن الموحدة
                  </div>
                  <p className="text-xs text-slate-300">نشر الشحنات، مقارنة العروض، ومتابعة الرحلات لحظياً.</p>
                </div>
                <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#60A5FA] text-sm font-extrabold">
                    <Truck className="w-4 h-4" />
                    بوابة شريك النقل الموحدة
                  </div>
                  <p className="text-xs text-slate-300">منظومة واحدة لشركات ومكاتب النقل لإدارة السوق والأساطيل.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Clean 4-Step Flow */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-black text-[#0B1120]">كيف تعمل منصة حمولة</h2>
            <p className="text-xs text-[#64748B] mt-1">أربع خطوات واضحة من نشر الشحنة حتى تأكيد التسليم.</p>
          </div>
          <Link to="/services" className="text-xs font-bold text-[#D92D20] hover:underline">
            استعراض جميع الخدمات ←
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {LIFECYCLE_STEPS.map((step) => (
            <Card key={step.number} className="p-5 bg-white space-y-2.5 border border-[#E2E8F0]">
              <span className="inline-block font-mono text-xs font-black text-[#D92D20] bg-[#FEF2F2] px-2.5 py-0.5 rounded-full">
                {step.number}
              </span>
              <h3 className="text-sm font-black text-[#0B1120]">{step.title}</h3>
              <p className="text-xs text-[#475569] leading-relaxed">{step.summary}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Dual Entry Gateways */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card id="shippers" className="p-7 space-y-5 border-2 border-[#BFDBFE] bg-white">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
              <PackageCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-[#0B1120]">بوابة الشاحن</h3>
              <p className="text-xs text-[#64748B]">للشاحن الفردي والمنشآت التجارية</p>
            </div>
          </div>
          <ul className="space-y-2 text-xs text-[#334155]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              إنشاء ونشر الشحنات بالسعر الفوري أو استقبال عروض الأسعار.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              مقارنة العروض وحجز الضمان المالي الآمن قبل بدء الرحلة.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              متابعة الشحنة لحظياً حتى التسليم وتأكيد الاستلام.
            </li>
          </ul>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link to="/auth/login/shipper">
              <Button variant="primary" className="bg-[#1D4ED8] hover:bg-[#1E40AF]" size="md">
                دخول الشاحن
              </Button>
            </Link>
            <Link to="/auth/register/shipper">
              <Button variant="outline" size="md">
                حساب شاحن جديد
              </Button>
            </Link>
          </div>
        </Card>

        <Card id="partners" className="p-7 space-y-5 border-2 border-[#A7F3D0] bg-white">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#047857] text-white flex items-center justify-center shrink-0">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-[#0B1120]">بوابة شريك النقل</h3>
              <p className="text-xs text-[#64748B]">لشركات النقل ومكاتب النقل في نظام واحد موحد</p>
            </div>
          </div>
          <ul className="space-y-2 text-xs text-[#334155]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              استعراض سوق الحمولات وتقديم العروض أو الحجز الفوري.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              إدارة المركبات وسائقي الأسطول وإسناد الرحلات من لوحة واحدة.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              متابعة المحفظة، الحوالات، وخريطة العمليات النشطة.
            </li>
          </ul>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link to="/auth/login/partner">
              <Button variant="emerald" size="md">
                دخول شريك النقل
              </Button>
            </Link>
            <Link to="/auth/register/partner">
              <Button variant="outline" size="md">
                تسجيل شريك نقل
              </Button>
            </Link>
          </div>
        </Card>
      </section>

      {/* Active Corridors Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black text-[#0B1120] flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#D92D20]" />
            أبرز خطوط النقل النشطة
          </h3>
          <span className="text-xs text-[#64748B]">متوسط التسعير الاسترشادي</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {YEMEN_CORRIDORS.map((c) => (
            <Card key={c.route} className="p-4 bg-white space-y-2">
              <div className="text-sm font-black text-[#0B1120]">{c.route}</div>
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span>{c.distance}</span>
                <span>{c.duration}</span>
              </div>
              <div className="pt-2 border-t border-[#F1F5F9] text-xs font-extrabold text-[#047857]">
                {formatYerCurrency(c.sampleRate)}
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Mobile Apps Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#0F172A] text-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center shrink-0 text-[#F59E0B]">
              <Smartphone className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold">تطبيق حمولة للسائقين والشاحنين</h3>
              <p className="text-xs text-slate-300 leading-relaxed max-w-xl">
                يمكن للسائقين المستقلين وسائقي الأساطيل والشاحنين إدارة رحلاتهم بسهولة عبر تطبيق الجوال الموحد.
              </p>
            </div>
          </div>
          <Link to="/services" className="shrink-0">
            <Button variant="outline" className="border-white/25 text-white hover:bg-white/10">
              تفاصيل الخدمات
            </Button>
          </Link>
        </div>
      </section>
    </div>
  )
}
