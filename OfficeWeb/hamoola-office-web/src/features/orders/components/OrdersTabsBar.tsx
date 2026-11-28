import React from 'react'
import { Inbox, Send, Truck } from 'lucide-react'
import { cn } from '../../../shared/utils/cn'
import type { OrdersWorkspaceTab } from '../types/order.types'

interface OrdersTabsBarProps {
  activeTab: OrdersWorkspaceTab
  onTabChange: (tab: OrdersWorkspaceTab) => void
  counts: {
    incomingTotal: number
    incomingActionable: number
    publishedTotal: number
    publishedActionable: number
    assignedTotal: number
    assignedPrePickup: number
  }
}

export const OrdersTabsBar: React.FC<OrdersTabsBarProps> = ({
  activeTab,
  onTabChange,
  counts,
}) => {
  const tabs = [
    {
      id: 'incoming' as const,
      label: 'الطلبات الواردة إلينا',
      Icon: Inbox,
      total: counts.incomingTotal,
      actionable: counts.incomingActionable,
      actionLabel: `${counts.incomingActionable} إجراء`,
    },
    {
      id: 'published' as const,
      label: 'طلباتنا المنشورة',
      Icon: Send,
      total: counts.publishedTotal,
      actionable: counts.publishedActionable,
      actionLabel: `${counts.publishedActionable} إجراء`,
    },
    {
      id: 'assigned' as const,
      label: 'عمليات النقل المسندة',
      Icon: Truck,
      total: counts.assignedTotal,
      actionable: counts.assignedPrePickup,
      actionLabel: `${counts.assignedPrePickup} قبل الاستلام`,
    },
  ]

  return (
    <div
      role="tablist"
      aria-label="أقسام طلبات النقل"
      className="flex flex-wrap sm:flex-nowrap items-stretch gap-2 bg-white rounded-xl border border-[#E2E8F0] p-1.5 shadow-2xs"
    >
      {tabs.map((tab) => {
        const Icon = tab.Icon
        const isActive = activeTab === tab.id

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              'flex-1 min-h-[44px] px-3.5 py-2 rounded-lg flex items-center justify-between gap-2 text-xs font-bold transition-all cursor-pointer',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
              isActive
                ? 'bg-[#0B1120] text-white shadow-xs'
                : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0B1120]'
            )}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Icon className={cn('w-4 h-4 shrink-0', isActive ? 'text-[#FBBF24]' : 'text-[#64748B]')} />
              <span className="leading-snug">{tab.label}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 shrink-0">
              {tab.actionable > 0 && (
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums',
                    isActive
                      ? 'bg-[#D92D20] text-white'
                      : 'bg-[#FEF2F2] text-[#D92D20] border border-[#FECACA]'
                  )}
                >
                  {tab.actionLabel}
                </span>
              )}
              <span
                dir="ltr"
                className={cn(
                  'px-2 py-0.5 rounded-md text-[11px] font-mono font-extrabold tabular-nums',
                  isActive ? 'bg-white/15 text-white' : 'bg-[#F1F5F9] text-[#0B1120]'
                )}
              >
                {tab.total}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
