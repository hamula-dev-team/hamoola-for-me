import React from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Gavel,
  MapPin,
  ShieldCheck,
  Smartphone,
  Truck,
  Zap,
} from 'lucide-react'
import { Button, Card } from '@hamoola/web-ui'

export const HomePage: React.FC = () => {
  return (
    <div className="space-y-16 pb-16">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#1E293B] text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.06] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-[#F59E0B]">
              <ShieldCheck className="w-4 h-4" />
              منظومة نقل موثقة للشاحنين وشركاء النقل
            </span>
            <h1 className="text-3xl sm:text-5xl font-black leading-tight tracking-tight">
              منصة <span className="text-[#EF4444]">حمولة</span> الموحدة لإدارة الشحنات والأساطيل
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              اربط شحناتك مباشرةً بشركات ومكاتب النقل والسائقين المستقلين الموثقين، مع دعم الحجز الفوري والمزايدة والضمان المالي الآمن وإدارة الأساطيل وتتبع الرحلات لحظياً.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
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
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-2">
              <div className="flex items-center gap-2 text-[#10B981] text-xs font-bold">
                <Building2 className="w-4 h-4" />
                بوابة الشاحن الموحدة (عادي وتجاري)
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                حساب شاحن موحد يعمل عبر الويب والموبايل، مع إمكانية ترقية الملف التجاري لتخصيص الجمهور وإدارة الشحنات المتعددة.
              </p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-5 space-y-2">
              <div className="flex items-center gap-2 text-[#3B82F6] text-xs font-bold">
                <Truck className="w-4 h-4" />
                بوابة شريك النقل الموحدة
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                تجمع شركات النقل ومكاتب النقل في منصة تشغيل واحدة لإدارة العروض والأسطول وسائقي الأسطول وحمولات السائقين المستقلين.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Core Platform Services */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-2 max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-black text-[#0B1120]">قدرات تشغيلية متكاملة</h2>
          <p className="text-sm text-[#64748B]">
            مصممة وفق دورة حياة الحمولة المعتمدة لضمان الشفافية والموثوقية في كل رحلة.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="p-6 space-y-3 border-t-4 border-t-[#D92D20]">
            <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#D92D20] flex items-center justify-center">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-[#0B1120]">حجز فوري ومزايدة هجينة</h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              انشر حمولتك بسعر فوري ثابت أو استقبل عروض الأسعار التنافسية مع سجل مراجعة للعروض وضمان مالي مسبق.
            </p>
          </Card>

          <Card className="p-6 space-y-3 border-t-4 border-t-[#1D4ED8]">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
              <Gavel className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-[#0B1120]">إدارة الأسطول وسائقي الأسطول</h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              أضف سائقيك برقم الجوال، واربط كل سائق بالمركبة المناسبة مع خصوصية تامة للبيانات المالية وتأكيد استلام المهمة.
            </p>
          </Card>

          <Card className="p-6 space-y-3 border-t-4 border-t-[#047857]">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#047857] flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <h3 className="text-base font-extrabold text-[#0B1120]">تتبع الرحلات وإثبات التسليم</h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              مسار واضح من التحميل وحتى التسليم مع رفع مستندات POD وتأكيد الاستلام بـ OTP ومراجعتها رقمياً.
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
                <h3 className="text-lg font-black text-[#0B1120]">الشاحن (Shipper Portal)</h3>
                <p className="text-xs text-[#64748B]">الشاحن العادي والملف التجاري المعتمد</p>
              </div>
            </div>
          </div>
          <ul className="space-y-2 text-xs text-[#334155]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              حساب واحد موحد يعمل عبر الويب والموبايل مع ترقية اختيارية للملف التجاري.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              إنشاء مسودة حمولة مرنة بتعدد الأصناف وسياسات الوزن الثمانية.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
              تأكيد الضمان المالي بشفافية ومتابعة التسليم والتقييم المتبادل.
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
                <h3 className="text-lg font-black text-[#0B1120]">شريك النقل (Transport Partner)</h3>
                <p className="text-xs text-[#64748B]">شركات النقل ومكاتب النقل</p>
              </div>
            </div>
          </div>
          <ul className="space-y-2 text-xs text-[#334155]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              بوابة تشغيل موحدة للشركات والمكاتب تحافظ على المتطلبات القانونية لكل نوع.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              تقديم العروض على حمولات السوق وتنفيذها بالأسطول (`Inbound`).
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

      {/* Mobile Apps Notice */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-[#0F172A] text-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center shrink-0 text-[#F59E0B]">
              <Smartphone className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold">هل أنت سائق مستقل، سائق أسطول، أو تفضل تطبيق الجوال؟</h3>
              <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                عمليات السائقين المستقلين وسائقي الأسطول تُدار عبر تطبيق حمولة للهواتف الذكية، مع تسجيل دخول بالـ OTP لسائقي الأسطول وإمكانية استخدام الشاحن للويب والموبايل.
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
