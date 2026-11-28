import React from 'react'
import { ArrowLeft, CalendarDays, Eye, MapPin, Package } from 'lucide-react'
import type { IncomingPrivateLoadItem } from '../types/privateLoads.types'
import { formatCurrencyAmount, IncomingStatusBadge } from '../../orders/components/OrderBadges'
import { EmptyState } from '../../../shared/components/StateFeedback'

interface IncomingPrivateLoadsViewProps {
  items: IncomingPrivateLoadItem[]
  hasActiveFilters: boolean
  onOpenDetails: (item: IncomingPrivateLoadItem) => void
  onResetFilters: () => void
}

function routeLabel(item: IncomingPrivateLoadItem): string {
  return `${item.pickupCity} ← ${item.dropoffCity}`
}

function requesterTypeLabel(item: IncomingPrivateLoadItem): string {
  return item.requesterType === 'Merchant' ? 'تاجر' : 'عميل'
}

function priceLabel(item: IncomingPrivateLoadItem): string {
  return item.pricingMode === 'FixedPreSet' ? 'السعر المحدد' : 'الميزانية الإرشادية'
}

export const IncomingPrivateLoadsView: React.FC<IncomingPrivateLoadsViewProps> = ({
  items,
  hasActiveFilters,
  onOpenDetails,
  onResetFilters,
}) => {
  const privateItems = items.filter((item) => item.path === 'SpecificOffice')

  if (privateItems.length === 0) {
    return (
      <EmptyState
        title={hasActiveFilters ? 'لا توجد حمولات واردة مطابقة' : 'لا توجد حمولات واردة'}
        description={hasActiveFilters ? 'جرّب تغيير البحث أو الفلاتر.' : 'ستظهر هنا الحمولات الموجهة إلى هذا المكتب.'}
        actionLabel={hasActiveFilters ? 'إعادة تعيين الفلاتر' : undefined}
        onAction={hasActiveFilters ? onResetFilters : undefined}
      />
    )
  }

  return (
    <section
      aria-label="الحمولات الخاصة الواردة إلى المكتب"
      className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-2xs"
    >
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[900px] border-collapse text-right">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold text-[#64748B]">
              <th scope="col" className="whitespace-nowrap px-3 py-3">مرجع الطلب والجهة</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3">الحمولة والمركبة</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3">المسار</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3">قيمة النقل</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3">الحالة والمهلة</th>
              <th scope="col" className="whitespace-nowrap px-3 py-3 text-center">التفاصيل</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] text-xs">
            {privateItems.map((item) => (
              <tr key={item.id} className="align-middle hover:bg-[#F8FAFC]">
                <td className="px-3 py-3">
                  <div dir="ltr" className="font-mono font-extrabold tabular-nums text-[#0B1120]">{item.id}</div>
                  <div className="mt-1 font-semibold text-[#334155]">{item.requesterName}</div>
                  <div className="mt-1 text-[11px] text-[#64748B]">{requesterTypeLabel(item)} · وصل التوجيه {item.publishedAtLabel}</div>
                </td>
                <td className="px-3 py-3">
                  <div className="max-w-56 font-extrabold text-[#0B1120]">{item.cargoTitle}</div>
                  <div className="mt-1 text-[11px] text-[#64748B]">{item.weightDisplay} · {item.vehicleType}</div>
                </td>
                <td className="px-3 py-3">
                  <div className="inline-flex items-center gap-1.5 font-bold text-[#334155]">
                    <span>{item.pickupCity}</span><ArrowLeft className="h-3.5 w-3.5 text-[#94A3B8]" /><span>{item.dropoffCity}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#64748B]">موعد التحميل: {item.loadingDate}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  <div className="text-[10px] font-bold text-[#64748B]">{priceLabel(item)}</div>
                  <div className="mt-1 font-mono font-extrabold tabular-nums text-[#0B1120]">
                    {formatCurrencyAmount(item.priceAmount, item.currency)}
                  </div>
                </td>
                <td className="px-3 py-3">
                  <IncomingStatusBadge status={item.status} />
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
              <div>
                <div dir="ltr" className="text-right font-mono text-xs font-extrabold tabular-nums text-[#0B1120]">{item.id}</div>
                <div className="mt-1 text-xs font-bold text-[#475569]">{item.requesterName} · {requesterTypeLabel(item)}</div>
              </div>
              <IncomingStatusBadge status={item.status} />
            </div>
            <div className="mt-3 flex items-start gap-2">
              <Package className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" />
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-[#0B1120]">{item.cargoTitle}</h3>
                <p className="mt-1 text-xs text-[#64748B]">{item.weightDisplay} · {item.vehicleType}</p>
              </div>
            </div>
            <div className="mt-3 flex items-start gap-2 text-xs text-[#475569]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" />
              <span>{routeLabel(item)}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F5F9] pt-3">
              <div>
                <div className="text-[10px] font-bold text-[#64748B]">{priceLabel(item)}</div>
                <div className="mt-0.5 font-mono text-sm font-extrabold tabular-nums text-[#0B1120]">{formatCurrencyAmount(item.priceAmount, item.currency)}</div>
                <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                  <CalendarDays className="h-3.5 w-3.5" />{item.loadingDate}
                </div>
                <div className="mt-1 text-[11px] text-[#64748B]">وصل التوجيه {item.publishedAtLabel} · {item.deadlineLabel}</div>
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

