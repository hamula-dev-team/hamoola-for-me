import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  FileCheck2,
  Gavel,
  Layers,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Truck,
  Wallet,
  Zap,
} from 'lucide-react'
import { formatYerCurrency, type MockDemoPersonaKey } from '@hamoola/web-core'
import { Button, Card, cn } from '@hamoola/web-ui'
import { useMainAuth } from '../../../core/auth/MainAuthContext'

interface LifecycleStage {
  key: string
  stepNumber: string
  title: string
  portal: string
  accent: string
  summary: string
  bullets: string[]
}

const LIFECYCLE_STAGES: LifecycleStage[] = [
  {
    key: 'create',
    stepNumber: '01',
    title: 'إنشاء الحمولة وتصنيفها',
    portal: 'بوابة الشاحن (ShipperWeb)',
    accent: 'text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]',
    summary:
      'يُنشئ الشاحن مسودة أو حمولة فورية عبر 8 أصناف قياسية وسياسة الوزن الإلزامي أو التقديري واختيار الجمهور المستهدف.',
    bullets: [
      'دعم الحفظ كمسودة والتعديل قبل النشر',
      'احتساب تلقائي للوزن الكلي بالكيلو والطن',
      'اختيار الجمهور (الكل / شركاء النقل فقط / السائقون المستقلون)',
    ],
  },
  {
    key: 'market',
    stepNumber: '02',
    title: 'الحجز الفوري والمزايدة',
    portal: 'بوابة شريك النقل (PartnerWeb)',
    accent: 'text-[#1D4ED8] bg-[#EFF6FF] border-[#BFDBFE]',
    summary:
      'تستعرض شركات ومكاتب النقل الحمولات المتاحة وتقدّم عروض أسعار أو قبول حجز فوري مع إظهار تفاصيل الشحنة وحجب بيانات الاتصال قبل الترسية.',
    bullets: [
      'خصوصية كاملة قبل الترسية (حجب الجوال والإحداثيات)',
      'تعديل العرض أثناء السريان مع شارة «مُعدّل»',
      'فصل تام بين حمولات السوق (Inbound) و(Outbound)',
    ],
  },
  {
    key: 'escrow',
    stepNumber: '03',
    title: 'الترسية والضمان المالي المسبق',
    portal: 'الشاحن ← المحفظة الموثقة',
    accent: 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]',
    summary:
      'عند اعتماد العرض، ينشأ الضمان المالي الكامل المسبق (Full Prepaid Escrow) بموافقة صريحة ومؤقت زمني دون سحب صامت.',
    bullets: [
      'حجز 100% من قيمة العرض في حساب الضمان',
      'احتساب عمولة المنصة بشفافية قبل الدفع',
      'حالة PaymentExpired واضحة عند انتهاء المهلة',
    ],
  },
  {
    key: 'dispatch',
    stepNumber: '04',
    title: 'إسناد الأسطول وتأكيد الاستلام',
    portal: 'PartnerWeb ⇄ تطبيق الموبايل',
    accent: 'text-[#0F172A] bg-[#F1F5F9] border-[#CBD5E1]',
    summary:
      'يسند شريك النقل المهمة لأحد سائقي أسطوله ومركبته، وتُكشف بيانات الاتصال الستة للسائق فور ضغطه «تأكيد استلام المهمة».',
    bullets: [
      'منع إعادة نشر أي حمولة Inbound للسائقين المستقلين (CONF-02)',
      'عزل البنود المالية تماماً عن سائق الأسطول',
      'تتبع مراحل الرحلة: متجه للتحميل ⟵ في الطريق ⟵ تسليم',
    ],
  },
  {
    key: 'pod',
    stepNumber: '05',
    title: 'إثبات التسليم وإغلاق الرحلة',
    portal: 'التسليم الموثق + الإدارة',
    accent: 'text-[#D92D20] bg-[#FEF2F2] border-[#FECACA]',
    summary:
      'رفع مستندات التسليم (POD) وتأكيد الاستلام برمز التحقق (OTP) أو مراجعة الإدارة المعزولة قبل تحرير الضمان وإغلاق الدورة.',
    bullets: [
      'تسليم موثق بـ OTP + صور وفواتير POD',
      'حوكمة ومراجعة النزاعات في AdminWeb المعزولة',
      'تقييم متبادل وأرشفة كاملة لسجل الرحلة',
    ],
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
  const [activeStageKey, setActiveStageKey] = useState<string>('create')
  const [demoLoading, setDemoLoading] = useState<MockDemoPersonaKey | null>(null)

  const activeStage =
    LIFECYCLE_STAGES.find((stage) => stage.key === activeStageKey) ?? LIFECYCLE_STAGES[0]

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
          className="absolute inset-0 opacity-[0.07] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
            backgroundSize: '26px 26px',
          }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#F59E0B]">
              <ShieldCheck className="w-4 h-4" />
              تغطية لوجستية شاملة: صنعاء • عدن • الحديدة • تعز • المكلا • مأرب
            </span>

            <h1 className="text-3xl sm:text-5xl font-black leading-tight tracking-tight">
              منصة <span className="text-[#EF4444]">حمولة</span> الموحدة لإدارة الشحنات والأساطيل
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              منظومة رقمية موحدة تربط الشاحنين العاديين والتجاريين بشركات ومكاتب النقل والسائقين الموثقين — عبر بوابة دخول واحدة، ضمان مالي مسبق، وعقود متكاملة بين الويب والموبايل.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/auth/login">
                <Button variant="primary" size="lg" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                  تسجيل الدخول الموحد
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
              <Link to="/services" className="text-xs font-bold text-slate-300 hover:text-white px-3 py-2">
                استكشاف الخدمات ودورة الحمولة ←
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            {apiMode === 'mock' ? (
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-5 space-y-4 shadow-xl">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-[#FCD34D]">
                    <Sparkles className="w-4 h-4" />
                    <span>دخول مباشر للمعاينة التفاعلية (Mock Bus)</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15 text-white">
                    مربوط حياً
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  انشر حمولة من بوابة الشاحن وشاهد ظهورها الفوري في سوق شريك النقل وقدّم عرضاً واعتمد الضمان المالي عبر نفس المتصفح:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => void handleQuickDemo('shipper_regular')}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/10 hover:bg-[#047857] border border-white/15 px-3.5 py-2.5 text-right transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">شاحن عادي</div>
                      <div className="text-[10px] text-slate-300">بوابة الشاحن (/shipper)</div>
                    </div>
                    <PackageCheck className="w-4 h-4 text-[#34D399] shrink-0" />
                  </button>

                  <button
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => void handleQuickDemo('shipper_commercial')}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/10 hover:bg-[#047857] border border-white/15 px-3.5 py-2.5 text-right transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">شاحن بملف تجاري</div>
                      <div className="text-[10px] text-slate-300">شركة المدار (صنعاء)</div>
                    </div>
                    <Building2 className="w-4 h-4 text-[#34D399] shrink-0" />
                  </button>

                  <button
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => void handleQuickDemo('partner_company')}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/10 hover:bg-[#1D4ED8] border border-white/15 px-3.5 py-2.5 text-right transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">شركة نقل (Company)</div>
                      <div className="text-[10px] text-slate-300">روافد اليمن (/partner)</div>
                    </div>
                    <Truck className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  </button>

                  <button
                    type="button"
                    disabled={demoLoading !== null}
                    onClick={() => void handleQuickDemo('partner_office')}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/10 hover:bg-[#1D4ED8] border border-white/15 px-3.5 py-2.5 text-right transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-extrabold text-white">مكتب نقل (Office)</div>
                      <div className="text-[10px] text-slate-300">مكتب النخبة (الحديدة)</div>
                    </div>
                    <Layers className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-2">
                  <div className="flex items-center gap-2 text-[#10B981] text-xs font-bold">
                    <Building2 className="w-4 h-4" />
                    بوابة الشاحن الموحدة (عادي وتجاري)
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    حساب شاحن موحد يعمل عبر الويب والموبايل، مع إمكانية ترقية الملف التجاري لإدارة الشحنات المتعددة.
                  </p>
                </div>
                <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-2">
                  <div className="flex items-center gap-2 text-[#3B82F6] text-xs font-bold">
                    <Truck className="w-4 h-4" />
                    بوابة شريك النقل الموحدة
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    تجمع شركات ومكاتب النقل في منصة واحدة لإدارة السوق والأسطول وسائقي الأسطول.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive DEC-BE-001 Load Lifecycle Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D92D20]">
              <FileCheck2 className="w-4 h-4" />
              متوافق مع القرار المرجعي DEC-BE-001
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#0B1120]">
              دورة حياة الحمولة المتكاملة عبر البوابات
            </h2>
          </div>
          <p className="text-xs text-[#64748B] max-w-md">
            انقر على أي مرحلة لمشاهدة كيف يتدفق الطلب بأمان بين بوابة الشاحن، وبوابة شريك النقل، والضمان المالي.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {LIFECYCLE_STAGES.map((stage) => {
            const isActive = stage.key === activeStage.key
            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => setActiveStageKey(stage.key)}
                className={cn(
                  'rounded-2xl border p-3.5 text-right transition-all cursor-pointer',
                  isActive
                    ? 'border-[#0B1120] bg-[#0B1120] text-white shadow-md'
                    : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1] text-[#0B1120]'
                )}
              >
                <div
                  className={cn(
                    'text-[11px] font-mono font-black mb-1',
                    isActive ? 'text-[#F59E0B]' : 'text-[#64748B]'
                  )}
                >
                  STEP {stage.stepNumber}
                </div>
                <div className="text-xs font-extrabold leading-snug">{stage.title}</div>
              </button>
            )
          })}
        </div>

        <Card className="p-6 sm:p-8 bg-white border border-[#E2E8F0] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <span
              className={cn(
                'inline-flex items-center px-3 py-1 rounded-full border text-xs font-extrabold',
                activeStage.accent
              )}
            >
              {activeStage.portal}
            </span>
            <h3 className="text-xl font-black text-[#0B1120]">{activeStage.title}</h3>
            <p className="text-sm text-[#475569] leading-relaxed">{activeStage.summary}</p>
          </div>
          <div className="lg:col-span-5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-5 space-y-2.5">
            {activeStage.bullets.map((bullet) => (
              <div key={bullet} className="flex items-start gap-2.5 text-xs text-[#334155] font-semibold">
                <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                <span>{bullet}</span>
              </div>
            ))}
          </div>
        </Card>
      </section>

      {/* Core Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="p-6 space-y-3 border-t-4 border-t-[#D92D20]">
            <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#D92D20] flex items-center justify-center">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-[#0B1120]">حجز فوري ومزايدة هجينة</h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              انشر حمولتك بسعر فوري ثابت بالريال اليمني أو استقبل عروض الأسعار التنافسية مع سجل مراجعة للعروض.
            </p>
          </Card>

          <Card className="p-6 space-y-3 border-t-4 border-t-[#1D4ED8]">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
              <Gavel className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-[#0B1120]">فصل مسارات الشريك (CONF-02)</h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              الحمولات المقبولة من السوق تُنفّذ بأسطول الشريك فقط دون إعادة نشر، بينما تُطرح حمولات العملاء الخارجيين للسائقين المستقلين.
            </p>
          </Card>

          <Card className="p-6 space-y-3 border-t-4 border-t-[#047857]">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#047857] flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-[#0B1120]">ضمان مالي مسبق وخصوصية</h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              تأكيد صريح للضمان المالي الكامل، وحماية بيانات الاتصال والإحداثيات حتى اعتماد الترسية واستلام السائق.
            </p>
          </Card>
        </div>
      </section>

      {/* Dual Entry Gateways */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card id="shippers" className="p-7 space-y-5 border-2 border-[#A7F3D0] bg-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#047857] text-white flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-[#0B1120]">بوابة الشاحن الموحدة (Shipper)</h3>
                <p className="text-xs text-[#64748B]">حساب عادي مع ترقية اختيارية لـ CommercialProfile</p>
              </div>
            </div>
          </div>
          <ul className="space-y-2 text-xs text-[#334155]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              حساب واحد موحد يعمل عبر الويب (`/shipper`) وتطبيق الجوال دون ازدواجية.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              إنشاء مسودة حمولة مرنة بتعدد الأصناف وسياسات الوزن الثمانية.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              مقارنة العروض بالريال اليمني واعتماد الضمان المالي وتتبع الرحلات.
            </li>
          </ul>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <Link to="/auth/login/shipper">
              <Button variant="emerald" size="md">
                دخول الشاحن
              </Button>
            </Link>
            <Link to="/auth/register/shipper">
              <Button variant="outline" size="md">
                تسجيل شاحن جديد
              </Button>
            </Link>
          </div>
        </Card>

        <Card id="partners" className="p-7 space-y-5 border-2 border-[#BFDBFE] bg-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8] text-white flex items-center justify-center">
                <Truck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-[#0B1120]">بوابة شريك النقل (Transport Partner)</h3>
                <p className="text-xs text-[#64748B]">شركات النقل (`Company`) ومكاتب النقل (`Office`)</p>
              </div>
            </div>
          </div>
          <ul className="space-y-2 text-xs text-[#334155]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              بوابة تشغيل موحدة (`/partner`) مع متطلبات التراخيص والعمولات لكل نوع.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              تقديم العروض على سوق الحمولات وتنفيذها بالأسطول (`Inbound`).
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              طرح حمولات الشريك المستقلة (`Outbound`) للسائقين المستقلين.
            </li>
          </ul>
          <div className="flex flex-wrap gap-2.5 pt-2">
            <Link to="/auth/login/partner">
              <Button variant="primary" className="bg-[#1D4ED8] hover:bg-[#1E40AF]" size="md">
                دخول شريك النقل
              </Button>
            </Link>
            <Link to="/auth/register/partner">
              <Button variant="outline" size="md">
                تسجيل شريك نقل جديد
              </Button>
            </Link>
          </div>
        </Card>
      </section>

      {/* Active Yemeni Corridors Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black text-[#0B1120] flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#D92D20]" />
            أبرز خطوط النقل النشطة
          </h3>
          <span className="text-xs text-[#64748B]">أسعار استرشادية تجريبية (YER)</span>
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
                متوسط النقل: {formatYerCurrency(c.sampleRate)}
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Mobile Apps Notice */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#0F172A] text-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center shrink-0 text-[#F59E0B]">
              <Smartphone className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold">
                هل أنت سائق مستقل، سائق أسطول، أو تفضل تطبيق الجوال؟
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                عمليات السائقين المستقلين وسائقي الأسطول تُدار عبر تطبيق حمولة للهواتف الذكية (مع دخول OTP لسائقي الأسطول وعزل البيانات المالية)، بينما يعمل الشاحن عبر الويب والموبايل بحساب واحد.
              </p>
            </div>
          </div>
          <Link to="/services" className="shrink-0">
            <Button variant="outline" className="border-white/25 text-white hover:bg-white/10">
              استعراض كل الخدمات
            </Button>
          </Link>
        </div>
      </section>
    </div>
  )
}
