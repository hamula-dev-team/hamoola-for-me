import React from 'react'
import { CheckCircle2, Clock, Globe, Package, Truck } from 'lucide-react'
import type { LoadOperationalStatus } from '../../dashboard/types/dashboard.types'
import { cn } from '../../../shared/utils/cn'

const STATUS_BADGE_CONFIG: Record<
  LoadOperationalStatus,
  {
    label: string
    className: string
    Icon: React.ComponentType<{ className?: string }>
  }
> = {
  available: {
    label: 'متاحة',
    className: 'bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]',
    Icon: Globe,
  },
  offer_review: {
    label: 'بانتظار مراجعة العروض',
    className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    Icon: Clock,
  },
  awaiting_pickup: {
    label: 'بانتظار التحميل',
    className: 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1]',
    Icon: Package,
  },
  in_transit: {
    label: 'جاري النقل',
    className: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    Icon: Truck,
  },
  completed: {
    label: 'مكتملة',
    className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    Icon: CheckCircle2,
  },
}

interface LoadStatusBadgeProps {
  status: LoadOperationalStatus
  label?: string
  size?: 'sm' | 'md'
}

export const LoadStatusBadge: React.FC<LoadStatusBadgeProps> = ({
  status,
  label,
  size = 'sm',
}) => {
  const cfg = STATUS_BADGE_CONFIG[status]
  const Icon = cfg.Icon

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-bold whitespace-nowrap',
        size === 'sm' ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs',
        cfg.className
      )}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{label || cfg.label}</span>
    </span>
  )
}
