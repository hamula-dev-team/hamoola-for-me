import React from 'react'
import { Package, ClipboardList, Truck, CheckCircle2 } from 'lucide-react'
import type { DashboardKpiMetric } from '../types/dashboard.types'
import { cn } from '../../../shared/utils/cn'

interface KpiMetricCardProps {
  metric: DashboardKpiMetric
  isSelected?: boolean
  onSelect?: (metric: DashboardKpiMetric) => void
}

const TONE_STYLES: Record<
  DashboardKpiMetric['tone'],
  {
    iconWrap: string
    deltaBadge: string
    selectedRing: string
    Icon: React.ComponentType<{ className?: string }>
  }
> = {
  info: {
    iconWrap: 'bg-[#F0F9FF] text-[#0284C7] border-[#BAE6FD]',
    deltaBadge: 'bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]',
    selectedRing: 'border-[#0284C7] ring-2 ring-[#0284C7]/15',
    Icon: Package,
  },
  warning: {
    iconWrap: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
    deltaBadge: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    selectedRing: 'border-[#D97706] ring-2 ring-[#D97706]/15',
    Icon: ClipboardList,
  },
  active: {
    iconWrap: 'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]',
    deltaBadge: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    selectedRing: 'border-[#2563EB] ring-2 ring-[#2563EB]/15',
    Icon: Truck,
  },
  success: {
    iconWrap: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
    deltaBadge: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    selectedRing: 'border-[#10B981] ring-2 ring-[#10B981]/15',
    Icon: CheckCircle2,
  },
}

export const KpiMetricCard: React.FC<KpiMetricCardProps> = ({
  metric,
  isSelected = false,
  onSelect,
}) => {
  const tone = TONE_STYLES[metric.tone]
  const Icon = tone.Icon
  const cardContent = (
    <>
      <div className="flex items-start justify-between gap-2 sm:gap-3 w-full">
        <div className="min-w-0">
          <span className="block text-[11px] sm:text-xs font-bold text-[#475569] leading-snug">
            {metric.label}
          </span>
          <span
            data-testid="dashboard-kpi-value"
            className="mt-1.5 sm:mt-2 block text-2xl sm:text-3xl font-black text-[#0F172A] tracking-tight tabular-nums leading-none"
          >
            {metric.value === null ? '—' : metric.value.toLocaleString('en-US')}
          </span>
        </div>

        <div
          className={cn(
            'w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl border flex items-center justify-center shrink-0',
            tone.iconWrap
          )}
        >
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
      </div>

      {metric.deltaText && (
        <div className="pt-2.5 sm:pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-1.5 w-full">
          <span
            className={cn(
              'inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-xl border text-[10.5px] sm:text-[11px] font-bold leading-snug text-right max-w-full',
              tone.deltaBadge
            )}
          >
            {metric.deltaText}
          </span>
          {onSelect && (
            <span className="hidden sm:inline text-xs font-semibold text-[#475569] shrink-0">
              {isSelected ? 'معروض بالجدول' : 'تصفية'}
            </span>
          )}
        </div>
      )}
    </>
  )

  const cardClassName = cn(
    'w-full text-right bg-white rounded-xl border p-3.5 sm:p-5 transition-all duration-150 flex flex-col justify-between gap-3 sm:gap-4',
    onSelect && 'active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
    isSelected
      ? tone.selectedRing
      : 'border-[#E2E8F0] shadow-2xs',
    onSelect && !isSelected && 'hover:border-[#CBD5E1] hover:shadow-sm hover:-translate-y-0.5'
  )

  if (!onSelect) {
    return (
      <article className={cardClassName} aria-label={`${metric.label}: ${metric.value === null ? 'غير متاح' : metric.value}`}>
        {cardContent}
      </article>
    )
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(metric)}
      aria-pressed={isSelected}
      className={cardClassName}
    >
      {cardContent}
    </button>
  )
}
