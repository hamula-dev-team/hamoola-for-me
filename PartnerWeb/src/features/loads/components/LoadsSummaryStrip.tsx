import React from 'react'
import { CheckCircle2, Clock, Globe, Layers, Truck } from 'lucide-react'
import type { LoadsStatusFilter, LoadsSummaryCounts } from '../types/loads.types'
import { cn } from '../../../shared/utils/cn'

interface LoadsSummaryStripProps {
  counts: LoadsSummaryCounts
  activeStatus: LoadsStatusFilter
  onSelectStatus: (status: LoadsStatusFilter) => void
}

interface SummaryCardDef {
  key: LoadsStatusFilter
  label: string
  value: number
  Icon: React.ComponentType<{ className?: string }>
  iconClass: string
  activeClass: string
}

export const LoadsSummaryStrip: React.FC<LoadsSummaryStripProps> = ({
  counts,
  activeStatus,
  onSelectStatus,
}) => {
  const cards: SummaryCardDef[] = [
    {
      key: 'all',
      label: 'إجمالي الحمولات',
      value: counts.total,
      Icon: Layers,
      iconClass: 'bg-[#0B1120]/8 text-[#0B1120]',
      activeClass: 'border-[#0B1120] ring-1 ring-[#0B1120]/20 bg-[#F8FAFC]',
    },
    {
      key: 'available',
      label: 'الحمولات المتاحة',
      value: counts.available,
      Icon: Globe,
      iconClass: 'bg-[#F0F9FF] text-[#075985]',
      activeClass: 'border-[#0284C7] ring-1 ring-[#0284C7]/25 bg-[#F0F9FF]/50',
    },
    {
      key: 'offer_review',
      label: 'تنتظر مراجعة العروض',
      value: counts.offerReview,
      Icon: Clock,
      iconClass: 'bg-[#FFFBEB] text-[#D97706]',
      activeClass: 'border-[#D97706] ring-1 ring-[#D97706]/25 bg-[#FFFBEB]/50',
    },
    {
      key: 'in_transit',
      label: 'الحمولات الجاري نقلها',
      value: counts.inTransit,
      Icon: Truck,
      iconClass: 'bg-[#EFF6FF] text-[#1D4ED8]',
      activeClass: 'border-[#1D4ED8] ring-1 ring-[#1D4ED8]/25 bg-[#EFF6FF]/50',
    },
    {
      key: 'completed',
      label: 'الحمولات المكتملة',
      value: counts.completed,
      Icon: CheckCircle2,
      iconClass: 'bg-[#ECFDF5] text-[#059669]',
      activeClass: 'border-[#10B981] ring-1 ring-[#10B981]/25 bg-[#ECFDF5]/50',
    },
  ]

  return (
    <section
      aria-label="مؤشرات الحمولات"
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3"
    >
      {cards.map((card, index) => {
        const Icon = card.Icon
        const isActive = activeStatus === card.key
        const isLastOddMobile = index === cards.length - 1

        return (
          <button
            key={card.key}
            type="button"
            aria-pressed={isActive}
            onClick={() =>
              onSelectStatus(card.key === 'all' ? 'all' : isActive ? 'all' : card.key)
            }
            className={cn(
              'text-right rounded-xl border bg-white px-3.5 py-3 transition-all duration-150 flex items-center justify-between gap-2.5 cursor-pointer',
              'hover:border-[#CBD5E1] hover:shadow-2xs active:scale-[0.985]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
              isLastOddMobile && 'col-span-2 sm:col-span-1',
              isActive ? card.activeClass : 'border-[#E2E8F0]'
            )}
          >
            <div className="min-w-0">
              <span className="block text-[11px] font-bold text-[#475569] leading-snug">
                {card.label}
              </span>
              <span className="mt-1.5 block text-lg sm:text-xl font-black text-[#0B1120] tabular-nums leading-none">
                {card.value.toLocaleString('en-US')}
              </span>
            </div>

            <span
              className={cn(
                'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                card.iconClass
              )}
            >
              <Icon className="w-4 h-4" />
            </span>
          </button>
        )
      })}
    </section>
  )
}
