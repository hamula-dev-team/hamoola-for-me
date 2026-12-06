import React from 'react'
import { Link } from 'react-router-dom'
import { Building2, CheckCircle2, ShieldCheck, Smartphone, Truck } from 'lucide-react'
import { Button, Card } from '@hamoola/web-ui'

const ACCOUNT_COMPARISON = [
  {
    role: 'الشاحن',
    channel: 'بوابة الشاحن وتطبيق الجوال',
    capabilities: 'نشر الشحنات، استقبال العروض، اعتماد الضمان، ومتابعة التسليم',
  },
  {
    role: 'الشاحن التجاري',
    channel: 'بوابة الشاحن وتطبيق الجوال',
    capabilities: 'كافة مزايا الشاحن مع توثيق المنشأة وتخصيص الفئات المستهدفة',
  },
  {
    role: 'شريك النقل (شركة أو مكتب)',
    channel: 'بوابة شريك النقل الموحدة',
    capabilities: 'استعراض السوق، تقديم العروض، إدارة المركبات والسائقين، والمحفظة',
  },
  {
    role: 'السائق (مستقل / أسطول)',
    channel: 'تطبيق الجوال',
    capabilities: 'استلام المهام، تحديث حالة الرحلة، ورفع إثبات التسليم',
  },
]

export const ServicesPage: React.FC = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-2">
        <h1 className="text-3xl font-black text-[#0B1120]">خدمات منصة حمولة</h1>
        <p className="text-sm text-[#64748B] max-w-2xl">
          منظومة لوجستية متكاملة تربط الشاحنين وشركاء النقل وأساطيل الشحن عبر مدن الجمهورية بإجراءات موثقة وشفافة.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1120]">بوابة الشاحن</h2>
              <p className="text-xs text-[#64748B]">للأفراد والمنشآت التجارية</p>
            </div>
          </div>
          <ul className="space-y-2 text-xs text-[#334155]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8]" /> نشر الشحنات بالحجز الفوري أو نظام العروض التنافسية.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8]" /> إدارة تفاصيل الأصناف والأوزان ومواعيد التحميل بدقة.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8]" /> ترقية اختيارية للملف التجاري في أي وقت.
            </li>
          </ul>
          <Link to="/auth/register/shipper" className="inline-block">
            <Button variant="primary" className="bg-[#1D4ED8] hover:bg-[#1E40AF]" size="sm">إنشاء حساب شاحن</Button>
          </Link>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#047857] flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1120]">بوابة شريك النقل</h2>
              <p className="text-xs text-[#64748B]">شركات النقل ومكاتب النقل في نظام واحد</p>
            </div>
          </div>
          <ul className="space-y-2 text-xs text-[#334155]">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857]" /> لوحة عمليات موحدة لشركات ومكاتب النقل.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857]" /> إدارة الأساطيل والسائقين وجدولة الرحلات لحظياً.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#047857]" /> متابعة العروض والمدفوعات والمحفظة في مكان واحد.
            </li>
          </ul>
          <Link to="/auth/register/partner" className="inline-block">
            <Button variant="emerald" size="sm">إنشاء حساب شريك نقل</Button>
          </Link>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0] bg-[#F8FAFC]">
          <h2 className="text-base font-black text-[#0B1120]">نظرة عامة على الحسابات والقنوات</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-white border-b border-[#E2E8F0] text-[#64748B]">
              <tr>
                <th className="py-3 px-4 font-bold">نوع الحساب</th>
                <th className="py-3 px-4 font-bold">قناة الاستخدام</th>
                <th className="py-3 px-4 font-bold">أبرز المهام</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {ACCOUNT_COMPARISON.map((row) => (
                <tr key={row.role} className="hover:bg-[#F8FAFC]">
                  <td className="py-3.5 px-4 font-extrabold text-[#0B1120]">{row.role}</td>
                  <td className="py-3.5 px-4 font-bold text-[#047857]">{row.channel}</td>
                  <td className="py-3.5 px-4 text-[#334155]">{row.capabilities}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#D92D20] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-[#0B1120]">أمان وموثوقية في كل رحلة</h3>
            <p className="text-xs text-[#64748B]">
              توثيق رسمي للحسابات، ضمان مالي يحفظ حقوق الطرفين، ومتابعة مباشرة من التحميل حتى التسليم.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold text-[#475569]">
          <Smartphone className="w-4 h-4 text-[#F59E0B]" />
          <span>متوفر للويب وتطبيق الجوال</span>
        </div>
      </Card>
    </div>
  )
}
