import React from 'react'
import { ClipboardCheck, Inbox, Send, Truck } from 'lucide-react'
import { cn } from '../../../shared/utils/cn'
import type { OrdersWorkspaceTab } from '../types/order.types'

interface OrdersSummaryStripProps {
  incomingTotal: number
  incomingActionable: number
  publishedTotal: number
  publishedActionable: number
  assignedTotal: number
  assignedPrePickup: number
  pendingFinalConfirmationTotal: number
  activeTab: OrdersWorkspaceTab
  onSelectOverviewCard: (target: 'incoming' | 'published' | 'assigned' | 'pending_confirm') => void
}

export const OrdersSummaryStrip: React.FC<OrdersSummaryStripProps> = ({
  incomingTotal,
  incomingActionable,
  publishedTotal,
  publishedActionable,
  assignedTotal,
  assignedPrePickup,
  pendingFinalConfirmationTotal,
  activeTab,
  onSelectOverviewCard,
}) => {
  const cards = [
    {
      key: 'incoming' as const,
      label: 'الطلبات الواردة',
      value: incomingTotal,
      subLabel: `${incomingActionable} بانتظار إجراء`,
      Icon: Inbox,
      iconCls: 'bg-[#EFF6FF] text-[#1D4ED8]',
      activeCls: 'border-[#1D4ED8] ring-1 ring-[#1D4ED8]/20 bg-[#EFF6FF]/40',
      isSelected: activeTab === 'incoming',
    },
    {
      key: 'published' as const,
      label: 'طلباتنا المنشورة',
      value: publishedTotal,
      subLabel: `${publishedActionable} تحتاج مراجعة`,
      Icon: Send,
      iconCls: 'bg-[#FFFBEB] text-[#D97706]',
      activeCls: 'border-[#D97706] ring-1 ring-[#D97706]/20 bg-[#FFFBEB]/40',
      isSelected: activeTab === 'published',
    },
    {
      key: 'assigned' as const,
      label: 'عمليات النقل المسندة',
      value: assignedTotal,
      subLabel: `${assignedPrePickup} قبل الاستلام`,
      Icon: Truck,
      iconCls: 'bg-[#0B1120]/8 text-[#0B1120]',
      activeCls: 'border-[#0B1120] ring-1 ring-[#0B1120]/20 bg-[#F8FAFC]',
      isSelected: activeTab === 'assigned',
    },
    {
      key: 'pending_confirm' as const,
      label: 'بانتظار التأكيد النهائي',
      value: pendingFinalConfirmationTotal,
      subLabel: pendingFinalConfirmationTotal > 0 ? 'يتطلب قراراً الآن' : 'لا توجد طلبات معلقة',
      Icon: ClipboardCheck,
      iconCls: 'bg-[#FEF2F2] text-[#D92D20]',
      activeCls: 'border-[#D92D20] ring-1 ring-[#D92D20]/20 bg-[#FEF2F2]/40',
      isSelected: false,
    },
  ]

  return (
    <section aria-label="مؤشرات طلبات النقل" className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
      {cards.map((card) => {
        const Icon = card.Icon
        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelectOverviewCard(card.key)}
            className={cn(
              'text-right rounded-xl border bg-white px-3.5 py-3 transition-all flex items-center justify-between gap-2.5 cursor-pointer',
              'hover:border-[#CBD5E1] hover:shadow-2xs active:scale-[0.985]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
              card.isSelected ? card.activeCls : 'border-[#E2E8F0]'
            )}
          >
            <div className="min-w-0">
              <span className="block text-[11px] font-bold text-[#475569] leading-snug">
                {card.label}
              </span>
              <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                <span className="text-lg sm:text-xl font-black text-[#0B1120] tabular-nums leading-none">
                  {card.value.toLocaleString('en-US')}
                </span>
                <span className="text-[11px] font-semibold text-[#64748B] leading-snug">
                  {card.subLabel}
                </span>
              </div>
            </div>
            <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center shrink-0', card.iconCls)}>
              <Icon className="w-4 h-4" />
            </div>
          </button>
        )
      })}
    </section>
  )
}
