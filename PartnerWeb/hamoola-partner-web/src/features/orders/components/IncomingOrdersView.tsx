import React from 'react'
import {
  ArrowLeft,
  Check,
  Clock,
  Eye,
  FileSearch,
  Globe,
  RotateCcw,
  Send,
  ShieldCheck,
  Target,
  Truck,
  X,
} from 'lucide-react'
import type { IncomingRequestItem } from '../types/order.types'
import {
  IncomingStatusBadge,
  TargetPathBadge,
  formatCurrencyAmount,
} from './OrderBadges'
import { cn } from '../../../shared/utils/cn'

interface IncomingOrdersViewProps {
  items: IncomingRequestItem[]
  selectedId?: string | null
  hasActiveFilters: boolean
  onSelect: (item: IncomingRequestItem) => void
  onAcceptSpecific: (item: IncomingRequestItem) => void
  onDeclineSpecific: (item: IncomingRequestItem) => void
  onOpenSubmitBid: (item: IncomingRequestItem) => void
  onOpenDispatchChoice: (item: IncomingRequestItem) => void
  onResetFilters: () => void
}

const EmptyIncomingState: React.FC<{ hasActiveFilters: boolean; onResetFilters: () => void }> = ({
  hasActiveFilters,
  onResetFilters,
}) => (
  <div className="bg-white rounded-xl border border-[#E2E8F0] p-10 text-center flex flex-col items-center justify-center">
    <div className="w-11 h-11 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#94A3B8] flex items-center justify-center mb-3">
      <FileSearch className="w-5 h-5" />
    </div>
    <p className="text-sm font-extrabold text-[#0B1120]">لا توجد طلبات واردة مطابقة</p>
    {hasActiveFilters && (
      <button
        type="button"
        onClick={onResetFilters}
        className="mt-3 min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0B1120] cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>إعادة تعيين الفلاتر</span>
      </button>
    )}
  </div>
)

export const IncomingOrdersView: React.FC<IncomingOrdersViewProps> = ({
  items,
  selectedId,
  hasActiveFilters,
  onSelect,
  onAcceptSpecific,
  onDeclineSpecific,
  onOpenSubmitBid,
  onOpenDispatchChoice,
  onResetFilters,
}) => {
  const directedItems = items.filter((i) => i.path === 'SpecificOffice')
  const availableItems = items.filter((i) => i.path === 'AllOffices')

  if (items.length === 0) {
    return <EmptyIncomingState hasActiveFilters={hasActiveFilters} onResetFilters={onResetFilters} />
  }

  const renderActions = (item: IncomingRequestItem) => {
    const detailsBtn = (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onSelect(item)
        }}
        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0B1120] cursor-pointer"
      >
        <Eye className="w-3.5 h-3.5" />
        <span>التفاصيل</span>
      </button>
    )

    if (item.path === 'SpecificOffice' && item.status === 'AwaitingOfficeResponse') {
      return (
        <div className="flex flex-wrap items-center justify-end md:justify-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onAcceptSpecific(item)
            }}
            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>قبول</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onDeclineSpecific(item)
            }}
            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#D92D20] text-xs font-bold cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>اعتذار</span>
          </button>
          {detailsBtn}
        </div>
      )
    }

    if (item.path === 'AllOffices' && item.status === 'OpenForBids') {
      return (
        <div className="flex flex-wrap items-center justify-end md:justify-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenSubmitBid(item)
            }}
            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D92D20] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>تقديم عرض</span>
          </button>
          {detailsBtn}
        </div>
      )
    }

    if (item.status === 'Agreed' && !item.dispatchCompletedTo) {
      return (
        <div className="flex flex-wrap items-center justify-end md:justify-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenDispatchChoice(item)
            }}
            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold cursor-pointer"
          >
            <Truck className="w-3.5 h-3.5" />
            <span>تجهيز الإسناد</span>
          </button>
          {detailsBtn}
        </div>
      )
    }

    return <div className="flex items-center justify-end md:justify-center">{detailsBtn}</div>
  }

  const renderSection = (
    title: string,
    hint: string,
    sectionItems: IncomingRequestItem[],
    Icon: React.ComponentType<{ className?: string }>,
    accentCls: string
  ) => {
    if (sectionItems.length === 0) return null

    return (
      <section aria-label={title} className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0', accentCls)}>
              <Icon className="w-4 h-4" />
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-black text-[#0B1120]">{title}</h3>
              <span className="text-[11px] font-semibold text-[#64748B]">{hint}</span>
            </div>
          </div>
          <span
            dir="ltr"
            className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-xs font-mono font-extrabold text-[#0B1120] tabular-nums"
          >
            {sectionItems.length}
          </span>
        </div>

        {/* Desktop Table (lg+) */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] font-bold text-[#64748B] bg-white">
                <th className="py-2.5 px-3 whitespace-nowrap">رقم الطلب</th>
                <th className="py-2.5 px-3 whitespace-nowrap">الحمولة والمرسل</th>
                <th className="py-2.5 px-3 whitespace-nowrap">المسار</th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  {sectionItems[0].path === 'SpecificOffice' ? 'السعر المحدد' : 'الميزانية / العروض'}
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">المهلة</th>
                <th className="py-2.5 px-3 whitespace-nowrap">الحالة</th>
                <th className="py-2.5 px-3 text-center whitespace-nowrap">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-xs">
              {sectionItems.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => onSelect(item)}
                  className={cn(
                    'transition-colors cursor-pointer hover:bg-[#F8FAFC]',
                    selectedId === item.id && 'bg-[#FFF7ED]/50'
                  )}
                >
                  <td className="py-3 px-3 align-middle whitespace-nowrap">
                    <span dir="ltr" className="font-mono font-extrabold text-[#0B1120] tabular-nums block">
                      {item.id}
                    </span>
                    <span className="text-[10px] text-[#64748B]">{item.publishedAtLabel}</span>
                  </td>

                  <td className="py-3 px-3 align-middle">
                    <div className="font-extrabold text-[#0B1120] line-clamp-1">{item.cargoTitle}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#475569]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                      <span className="truncate">{item.requesterName}</span>
                      <span className="text-[#94A3B8]">•</span>
                      <span className="shrink-0">{item.vehicleType}</span>
                    </div>
                  </td>

                  <td className="py-3 px-3 align-middle whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5 font-bold text-[#0B1120]">
                      <span>{item.pickupCity}</span>
                      <ArrowLeft className="w-3.5 h-3.5 text-[#D92D20]" />
                      <span>{item.dropoffCity}</span>
                    </div>
                    <div className="text-[11px] text-[#64748B] tabular-nums">{item.loadingDate}</div>
                  </td>

                  <td className="py-3 px-3 align-middle whitespace-nowrap">
                    <div className="font-black text-[#0B1120] tabular-nums">
                      {formatCurrencyAmount(item.priceAmount, item.currency)}
                    </div>
                    {item.path === 'AllOffices' && (
                      <div className="text-[11px] text-[#475569] tabular-nums">
                        {item.officeBid
                          ? `عرضنا: ${formatCurrencyAmount(item.officeBid.amount, item.officeBid.currency)}`
                          : `${item.competingBidsCount} عروض مقدمة`}
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-3 align-middle whitespace-nowrap">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-[11px] font-bold',
                        item.deadlineHoursRemaining > 0 && item.deadlineHoursRemaining <= 6
                          ? 'text-[#D92D20]'
                          : 'text-[#475569]'
                      )}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.deadlineLabel}</span>
                    </span>
                  </td>

                  <td className="py-3 px-3 align-middle whitespace-nowrap">
                    <IncomingStatusBadge status={item.status} />
                  </td>

                  <td className="py-3 px-3 align-middle whitespace-nowrap">{renderActions(item)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Tablet & Mobile Cards (< lg) */}
        <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-3 md:p-3.5">
          {sectionItems.map((item) => (
            <div
              key={item.id}
              onClick={() => onSelect(item)}
              className="p-3.5 md:rounded-xl md:border md:border-[#E2E8F0] md:bg-white space-y-2.5 cursor-pointer hover:bg-[#F8FAFC]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span dir="ltr" className="font-mono text-xs font-extrabold text-[#0B1120] tabular-nums">
                    {item.id}
                  </span>
                  <TargetPathBadge path={item.path} />
                </div>
                <IncomingStatusBadge status={item.status} />
              </div>

              <div>
                <p className="text-xs font-extrabold text-[#0B1120]">{item.cargoTitle}</p>
                <p className="text-[11px] text-[#64748B] mt-0.5">{item.requesterName}</p>
              </div>

              <div className="flex items-center justify-between text-xs bg-[#F8FAFC] rounded-lg px-3 py-2 border border-[#E2E8F0]">
                <div className="inline-flex items-center gap-1 font-bold text-[#0B1120]">
                  <span>{item.pickupCity}</span>
                  <ArrowLeft className="w-3.5 h-3.5 text-[#D92D20]" />
                  <span>{item.dropoffCity}</span>
                </div>
                <span className="font-black text-[#0B1120] tabular-nums">
                  {formatCurrencyAmount(item.priceAmount, item.currency)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#64748B]">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{item.deadlineLabel}</span>
                </span>
                {renderActions(item)}
              </div>
            </div>
          ))}
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-5">
      {renderSection(
        'طلبات موجهة إلينا',
        'سعر وشروط محددة مسبقاً — مهلة 24 ساعة (قبول أو اعتذار)',
        directedItems,
        Target,
        'bg-[#EFF6FF] text-[#1D4ED8]'
      )}
      {renderSection(
        'طلبات متاحة لنا',
        'نطاق النشر: جميع المكاتب — عروض أسعار متزامنة',
        availableItems,
        Globe,
        'bg-[#FEF2F2] text-[#D92D20]'
      )}
    </div>
  )
}
