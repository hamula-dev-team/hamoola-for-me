import React from 'react'
import { cn } from '../../../shared/utils/cn'
import { useI18n } from '../../../core/i18n'
import type { TransportOrderStatus } from '../types/order.types'
import {
  Clock,
  CheckCircle2,
  Inbox,
  Globe,
  FileEdit,
  Route,
  X,
  Truck,
  Check,
} from 'lucide-react'

interface OrderStatusBadgeProps {
  status: TransportOrderStatus
  label?: string
  className?: string
  size?: 'sm' | 'md'
}

export const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({
  status,
  label,
  className,
  size = 'md',
}) => {
  const { t } = useI18n()

  const configs: Record<
    TransportOrderStatus,
    { label: string; bg: string; text: string; border: string; icon: React.ReactNode }
  > = {
    DRAFT: {
      label: t('orders.statusBadge.draft'),
      bg: 'bg-[#F1F5F9]',
      text: 'text-[#475569]',
      border: 'border-[#CBD5E1]',
      icon: <FileEdit className="w-3.5 h-3.5 text-[#64748B]" />,
    },
    PUBLISHED: {
      label: t('orders.statusBadge.published'),
      bg: 'bg-[#F0F9FF]',
      text: 'text-[#0369A1]',
      border: 'border-[#BAE6FD]',
      icon: <Globe className="w-3.5 h-3.5 text-[#0284C7]" />,
    },
    PENDING_OFFERS: {
      label: t('orders.statusBadge.pendingOffers'),
      bg: 'bg-[#EEF2FF]',
      text: 'text-[#1E3A5F]',
      border: 'border-[#C7D2FE]',
      icon: <Clock className="w-3.5 h-3.5 text-[#1E3A5F]" />,
    },
    AVAILABLE: {
      label: t('orders.statusBadge.available'),
      bg: 'bg-[#F0F9FF]',
      text: 'text-[#0C4A6E]',
      border: 'border-[#BAE6FD]',
      icon: <Globe className="w-3.5 h-3.5 text-[#0284C7]" />,
    },
    OFFERS_RECEIVED: {
      label: t('orders.statusBadge.offersReceived'),
      bg: 'bg-[#FFF7ED]',
      text: 'text-[#C2410C]',
      border: 'border-[#FFEDD5]',
      icon: <Inbox className="w-3.5 h-3.5 text-[#EA580C]" />,
    },
    BID_SUBMITTED: {
      label: t('orders.statusBadge.bidSubmitted'),
      bg: 'bg-[#FEF3C7]',
      text: 'text-[#92400E]',
      border: 'border-[#FDE68A]',
      icon: <Clock className="w-3.5 h-3.5 text-[#D97706]" />,
    },
    OFFICE_SELECTED: {
      label: t('orders.statusBadge.officeSelected'),
      bg: 'bg-[#FEF9C3]',
      text: 'text-[#854D0E]',
      border: 'border-[#FEF08A]',
      icon: <Check className="w-3.5 h-3.5 text-[#CA8A04]" />,
    },
    PENDING_DRIVER: {
      label: t('orders.statusBadge.pendingDriver'),
      bg: 'bg-[#FFFBEB]',
      text: 'text-[#B45309]',
      border: 'border-[#FDE68A]',
      icon: <Clock className="w-3.5 h-3.5 text-[#D97706]" />,
    },
    DRIVER_ASSIGNED: {
      label: t('orders.statusBadge.driverAssigned'),
      bg: 'bg-[#ECFDF5]',
      text: 'text-[#065F46]',
      border: 'border-[#A7F3D0]',
      icon: <Truck className="w-3.5 h-3.5 text-[#10B981]" />,
    },
    IN_PROGRESS: {
      label: t('orders.statusBadge.inProgress'),
      bg: 'bg-[#EFF6FF]',
      text: 'text-[#1D4ED8]',
      border: 'border-[#BFDBFE]',
      icon: <Route className="w-3.5 h-3.5 text-[#2563EB]" />,
    },
    COMPLETED: {
      label: t('orders.statusBadge.completed'),
      bg: 'bg-[#ECFDF5]',
      text: 'text-[#065F46]',
      border: 'border-[#A7F3D0]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />,
    },
    CANCELLED: {
      label: t('orders.statusBadge.cancelled'),
      bg: 'bg-[#FEF2F2]',
      text: 'text-[#991B1B]',
      border: 'border-[#FECACA]',
      icon: <X className="w-3.5 h-3.5 text-[#EF4444]" />,
    },
  }

  const current = configs[status] || {
    label: label || status,
    bg: 'bg-[#F1F5F9]',
    text: 'text-[#334155]',
    border: 'border-[#E2E8F0]',
    icon: <Clock className="w-3.5 h-3.5" />,
  }

  const sizes = {
    sm: 'text-[11px] px-2 py-0.5 gap-1 font-medium',
    md: 'text-xs px-2.5 py-1 gap-1.5 font-semibold',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border shadow-2xs select-none whitespace-nowrap',
        current.bg,
        current.text,
        current.border,
        sizes[size],
        className
      )}
    >
      {current.icon}
      <span>{label || current.label}</span>
    </span>
  )
}
