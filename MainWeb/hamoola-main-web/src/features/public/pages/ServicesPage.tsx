import React from 'react'
import { Link } from 'react-router-dom'
import { Building2, CheckCircle2, ShieldCheck, Smartphone, Truck } from 'lucide-react'
import { Button, Card } from '@hamoola/web-ui'

export const ServicesPage: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-black text-[#0B1120]">خدمات منصة حمولة</h1>
        <p className="text-sm text-[#64748B] max-w-2xl">
          هيكل تشغيلي موحد يخدم الشاحنين وشركاء النقل وأساطيل الشحن، مع فصل تام بين بوابات الأعمال وتطبيق الموبايل وإدارة المنصة المعزولة.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#047857] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1120]">خدمات الشاحن</h2>
              <p className="text-xs text-[#64748B]">Shipper (عادي + ترقية اختيارية لـ CommercialProfile)</p>
            </div>
          </div>
          <ul className="space-y-2 text-xs text-[#334155]">
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#047857]" /> نشر الحمولات بالحجز الفوري أو نظام المزايدة.</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#047857]" /> تعدد الأصناف وسياسات الوزن وإدارة دورات إعادة النشر.</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#047857]" /> حساب موحد يعمل عبر بوابة الشاحن وتطبيق الهاتف دون ازدواجية.</li>
          </ul>
          <Link to="/auth/register/shipper" className="inline-block">
            <Button variant="emerald" size="sm">إنشاء حساب شاحن</Button>
          </Link>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1120]">خدمات شريك النقل</h2>
              <p className="text-xs text-[#64748B]">TransportPartner (Company | Office)</p>
            </div>
          </div>
          <ul className="space-y-2 text-xs text-[#334155]">
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#1D4ED8]" /> بوابة واحدة للشركات ومكاتب النقل لإدارة السوق والعروض والرحلات.</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#1D4ED8]" /> إدارة الأسطول وإضافة سائقي الأسطول وإسناد المركبات.</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#1D4ED8]" /> فصل مسار تنفيذ الأسطول (Inbound) عن حمولات الشريك المستقلة (Outbound).</li>
          </ul>
          <Link to="/auth/register/partner" className="inline-block">
            <Button variant="primary" className="bg-[#1D4ED8] hover:bg-[#1E40AF]" size="sm">إنشاء حساب شريك نقل</Button>
          </Link>
        </Card>
      </div>

      <Card className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#D92D20] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-[#0B1120]">دخول آمن وعزل إداري كامل</h3>
            <p className="text-xs text-[#64748B]">
              تتحقق البوابة الموحدة من نوع الحساب وصلاحياته وتوجهك لبوابتك المعتمدة، بينما تبقى لوحة إدارة المنصة معزولة على رابطها الإداري الخاص.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-[#475569]">
          <Smartphone className="w-4 h-4 text-[#F59E0B]" />
          <span>السائقون والموبايل عبر التطبيق</span>
        </div>
      </Card>
    </div>
  )
}
