import React from 'react'
import { ArrowLeft, CalendarDays, Eye, MapPin, Package } from 'lucide-react'
import type { PublishedDriverRequestItem } from '../../orders/types/order.types'
import { formatCurrencyAmount, PublishedStatusBadge, TargetPathBadge } from '../../orders/components/OrderBadges'
import { EmptyState } from '../../../shared/components/StateFeedback'

interface OutgoingPrivateLoadsViewProps {
  items: PublishedDriverRequestItem[]
  hasActiveFilters: boolean
  onOpenDetails: (item: PublishedDriverRequestItem) => void
  onResetFilters: () => void
}

function networkStatus(item: PublishedDriverRequestItem): { text: string; className: string } {
  if (item.targetDriver?.isEndorsed === true) {
    return { text: 'مزكّى ضمن الشبكة', className: 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]' }
  }
  if (item.targetDriver?.isEndorsed === false) {
    return { text: 'خارج شبكة المكتب', className: 'border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]' }
  }
  return { text: 'حالة الشبكة غير محددة', className: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]' }
}

function priceLabel(item: PublishedDriverRequestItem): string {
  return item.pricingMode === 'FixedPreSet' ? 'السعر المعروض' : 'الميزانية الإرشادية'
}

function DriverSummary({ item }: { item: PublishedDriverRequestItem }) {
  const network = networkStatus(item)

  return (
    <div className="space-y-1">
      <div className="font-bold text-[#0B1120]">{item.targetDriver?.name || 'بيانات السائق غير متاحة'}</div>
      <div className="flex flex-wrap items-center gap-1.5">
        <TargetPathBadge path="SpecificDriver" />
        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${network.className}`}>
          {network.text}
        </span>
      </div>
    </div>
  )
}

export const OutgoingPrivateLoadsView: React.FC<OutgoingPrivateLoadsViewProps> = ({
  items,
  hasActiveFilters,
  onOpenDetails,
  onResetFilters,
}) => {
  const privateItems = items.filter((item) => item.targetPath === 'SpecificDriver')

  if (privateItems.length === 0) {
    return (
      <EmptyState
        title={hasActiveFilters ? 'لا توجد حمولات صادرة مطابقة' : 'لا توجد حمولات صادرة'}
        description={hasActiveFilters ? 'جرّب تغيير البحث أو الفلاتر.' : 'ستظهر هنا الحمولات الموجهة إلى سائق مستقل محدد.'}
        actionLabel={hasActiveFilters ? 'إعادة تعيين الفلاتر' : undefined}
        onAction={hasActiveFilters ? onResetFilters : undefined}
      />
    )
  }

  return (
    <section
      aria-label="الحمولات الخاصة الصادرة إلى سائق محدد"
      className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-2xs"
    >
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[980px] border-collapse text-right">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold text-[#64748B]">
              <th scope="col" className="whitespace-nowrap px-3 py-3">مرجع الطلب</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3">الحمولة والمركبة</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3">السائق المستهدف</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3">المسار</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3">السعر المعروض</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3">الحالة والمهلة</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3 text-center">التفاصيل</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] text-xs">
            {privateItems.map((item) => (
              <tr key={item.id} className="align-middle hover:bg-[#F8FAFC]">
                <td className="px-3 py-3">
                  <div dir="ltr" className="font-mono font-extrabold tabular-nums text-[#0B1120]">{item.id}</div>
                  <div className="mt-1 text-[11px] text-[#64748B]">{item.publishedAtLabel}</div>
                </td>
                <td className="px-3 py-3">
                  <div className="max-w-56 font-extrabold text-[#0B1120]">{item.cargoTitle}</div>
                  <div className="mt-1 text-[11px] text-[#64748B]">{item.weightDisplay} · {item.vehicleType}</div>
                </td>
                <td className="px-3 py-3"><DriverSummary item={item} /></td>
                <td className="px-3 py-3">
                  <div className="inline-flex items-center gap-1.5 font-bold text-[#334155]">
                    <span>{item.pickupCity}</span><ArrowLeft className="h-3.5 w-3.5 text-[#94A3B8]" /><span>{item.dropoffCity}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#64748B]">موعد التحميل: {item.loadingDate}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  <div className="text-[10px] font-bold text-[#64748B]">{priceLabel(item)}</div>
                  <div className="mt-1 font-mono font-extrabold tabular-nums text-[#0B1120]">
                    {formatCurrencyAmount(item.budgetAmount, item.currency)}
                  </div>
                </td>
                <td className="px-3 py-3">
                  <PublishedStatusBadge status={item.status} />
                  <div className="mt-1.5 text-[11px] text-[#64748B]">{item.deadlineLabel}</div>
                </td>
                <td className="px-3 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => onOpenDetails(item)}
                    aria-label={`عرض تفاصيل الطلب ${item.id}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1120] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
                  >
                    <Eye className="h-3.5 w-3.5" /><span>عرض التفاصيل</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 p-3 lg:hidden">
        {privateItems.map((item) => (
          <article key={item.id} className="rounded-xl border border-[#E2E8F0] p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div dir="ltr" className="text-right font-mono text-xs font-extrabold tabular-nums text-[#0B1120]">{item.id}</div>
              <PublishedStatusBadge status={item.status} />
            </div>
            <div className="mt-3 flex items-start gap-2">
              <Package className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" />
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-[#0B1120]">{item.cargoTitle}</h3>
                <p className="mt-1 text-xs text-[#64748B]">{item.weightDisplay} · {item.vehicleType}</p>
              </div>
            </div>
            <div className="mt-3"><DriverSummary item={item} /></div>
            <div className="mt-3 flex items-start gap-2 text-xs text-[#475569]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" />
              <span>{item.pickupCity} ← {item.dropoffCity}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
              <div>
                <div className="text-[10px] font-bold text-[#64748B]">{priceLabel(item)}</div>
                <div className="mt-0.5 font-mono text-sm font-extrabold tabular-nums text-[#0B1120]">{formatCurrencyAmount(item.budgetAmount, item.currency)}</div>
                <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                  <CalendarDays className="h-3.5 w-3.5" />موعد التحميل: {item.loadingDate}
                </div>
                <div className="mt-1 text-[11px] text-[#64748B]">أُرسل {item.publishedAtLabel} · {item.deadlineLabel}</div>
              </div>
              <button
                type="button"
                onClick={() => onOpenDetails(item)}
                aria-label={`عرض تفاصيل الطلب ${item.id}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0B1120] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
              >
                <Eye className="h-3.5 w-3.5" /><span>عرض التفاصيل</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

