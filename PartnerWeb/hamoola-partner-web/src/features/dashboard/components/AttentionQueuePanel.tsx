import React from 'react'
import { AlertCircle, Inbox, FileText, Truck, Clock, ArrowLeft } from 'lucide-react'
import type {
  AttentionItem,
  AttentionSeverity,
  AttentionSummaryCounter,
} from '../types/dashboard.types'
import { cn } from '../../../shared/utils/cn'

interface AttentionQueuePanelProps {
  counters: AttentionSummaryCounter[]
  items: AttentionItem[]
  onItemAction: (item: AttentionItem) => void
  isDataAvailable?: boolean
}

const SEVERITY_CONFIG: Record<
  AttentionSeverity,
  {
    counterClass: string
    iconClass: string
    badgeClass: string
    Icon: React.ComponentType<{ className?: string }>
  }
> = {
  new: {
    counterClass: 'bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]',
    iconClass: 'bg-[#F0F9FF] text-[#0284C7] border-[#BAE6FD]',
    badgeClass: 'bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]',
    Icon: FileText,
  },
  review: {
    counterClass: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    iconClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    badgeClass: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    Icon: Inbox,
  },
  active: {
    counterClass: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    iconClass: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]',
    badgeClass: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    Icon: Truck,
  },
}

export const AttentionQueuePanel: React.FC<AttentionQueuePanelProps> = ({
  counters,
  items,
  onItemAction,
  isDataAvailable = true,
}) => {
  return (
    <section
      aria-labelledby="attention-section-title"
      className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden flex flex-col h-full"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A] flex items-center justify-center shrink-0">
            <AlertCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2
              id="attention-section-title"
              className="text-sm font-extrabold text-[#0F172A] truncate"
            >
              العمليات التي تحتاج إلى انتباه
            </h2>
          </div>
        </div>

        {isDataAvailable && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#0F172A] text-white text-[11px] font-bold tabular-nums shrink-0">
            {items.length} أولويات
          </span>
        )}
      </div>

      {/* Priority Summary Strip */}
      {isDataAvailable && (
        <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center gap-2">
          {counters.map((counter) => {
            const cfg = SEVERITY_CONFIG[counter.tone]
            return (
              <div
                key={counter.id}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs"
              >
                <span className="font-semibold text-[#334155]">{counter.label}</span>
                <span
                  className={cn(
                    'px-2 py-0.5 rounded-full border text-[11px] font-bold tabular-nums',
                    cfg.counterClass
                  )}
                >
                  {counter.countLabel}
                </span>
              </div>
            )
          })}
        </div>
      )}

      {/* Actionable List */}
      <div className="divide-y divide-[#F1F5F9] flex-1">
        {!isDataAvailable ? (
          <div className="min-h-[160px] flex items-center justify-center px-5 py-8">
            <p data-testid="attention-data-state" className="text-sm font-semibold text-[#64748B]">
              البيانات غير متاحة
            </p>
          </div>
        ) : (
          items.map((item) => {
          const cfg = SEVERITY_CONFIG[item.severity]
          const ItemIcon = cfg.Icon
          return (
            <div
              key={item.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={cn(
                    'w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5',
                    cfg.iconClass
                  )}
                >
                  <ItemIcon className="w-4 h-4" />
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
                      {item.title}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold',
                        cfg.badgeClass
                      )}
                    >
                      {item.badgeText}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] leading-relaxed">{item.description}</p>
                  <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{item.timestamp}</span>
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onItemAction(item)}
                className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0F172A] transition-colors shrink-0 self-end sm:self-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
              >
                <span>{item.ctaLabel}</span>
                <ArrowLeft className="w-3.5 h-3.5 text-[#64748B]" />
              </button>
            </div>
          )
          })
        )}
      </div>
    </section>
  )
}
