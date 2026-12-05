import React from 'react'
import { CheckCircle2, Clock, AlertTriangle, XCircle, FileEdit } from 'lucide-react'
import { cn } from '../utils/cn'
import type { VerificationStatus } from '../../../core/src/types/common'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'amber' | 'emerald'
  size?: 'sm' | 'md'
  dot?: boolean
}

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = 'neutral',
  size = 'md',
  dot = false,
  children,
  ...props
}) => {
  const variants = {
    success: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    emerald: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    warning: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    amber: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
    error: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
    info: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
    neutral: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
  }
  const dots = {
    success: 'bg-[#10B981]',
    emerald: 'bg-[#047857]',
    warning: 'bg-[#F59E0B]',
    amber: 'bg-[#D97706]',
    error: 'bg-[#EF4444]',
    info: 'bg-[#1D4ED8]',
    neutral: 'bg-[#64748B]',
  }
  const sizes = {
    sm: 'text-[11px] px-2.5 py-0.5 gap-1.5',
    md: 'text-xs px-3 py-1 gap-1.5',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center font-semibold rounded-full border select-none',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dots[variant])} />}
      <span>{children}</span>
    </span>
  )
}

export interface VerificationStatusBadgeProps {
  status: VerificationStatus | null | undefined
  size?: 'sm' | 'md'
  showIcon?: boolean
  labels?: Partial<Record<VerificationStatus | 'Incomplete', string>>
}

const DEFAULT_STATUS_LABELS: Record<VerificationStatus | 'Incomplete', string> = {
  Approved: 'موثق ومعتمد',
  Submitted: 'قيد المراجعة',
  UnderReview: 'قيد المراجعة',
  ClarificationRequested: 'مطلوب استيضاح',
  ActionRequired: 'مطلوب استكمال',
  Rejected: 'مرفوض',
  Draft: 'مسودة',
  Reopened: 'مفتوح للتعديل',
  DraftedAfterApprovedChange: 'تعديل بعد الاعتماد',
  Unverified: 'غير موثق',
  Incomplete: 'غير مكتمل',
}

export const VerificationStatusBadge: React.FC<VerificationStatusBadgeProps> = ({
  status,
  size = 'md',
  showIcon = true,
  labels,
}) => {
  const merged = { ...DEFAULT_STATUS_LABELS, ...labels }
  const pendingConfig = {
    label: merged.Submitted,
    bg: 'bg-[#FEF3C7]',
    text: 'text-[#92400E]',
    border: 'border-[#FDE68A]',
    icon: <Clock className="w-3.5 h-3.5 text-[#D97706]" />,
  }
  const actionConfig = {
    label: merged.ActionRequired,
    bg: 'bg-[#FFFBEB]',
    text: 'text-[#92400E]',
    border: 'border-[#F59E0B]',
    icon: <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" />,
  }
  const draftConfig = {
    label: merged.Draft,
    bg: 'bg-[#F1F5F9]',
    text: 'text-[#334155]',
    border: 'border-[#CBD5E1]',
    icon: <FileEdit className="w-3.5 h-3.5 text-[#64748B]" />,
  }
  const configs: Record<
    VerificationStatus | 'Incomplete',
    { label: string; bg: string; text: string; border: string; icon: React.ReactNode }
  > = {
    Approved: {
      label: merged.Approved,
      bg: 'bg-[#ECFDF5]',
      text: 'text-[#065F46]',
      border: 'border-[#A7F3D0]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />,
    },
    Submitted: pendingConfig,
    UnderReview: { ...pendingConfig, label: merged.UnderReview },
    ClarificationRequested: { ...actionConfig, label: merged.ClarificationRequested },
    ActionRequired: actionConfig,
    Rejected: {
      label: merged.Rejected,
      bg: 'bg-[#FEF2F2]',
      text: 'text-[#991B1B]',
      border: 'border-[#FECACA]',
      icon: <XCircle className="w-3.5 h-3.5 text-[#EF4444]" />,
    },
    Draft: draftConfig,
    Reopened: { ...draftConfig, label: merged.Reopened },
    DraftedAfterApprovedChange: { ...draftConfig, label: merged.DraftedAfterApprovedChange },
    Unverified: { ...draftConfig, label: merged.Unverified },
    Incomplete: { ...draftConfig, label: merged.Incomplete },
  }

  const current = status ? configs[status] || configs.Incomplete : configs.Incomplete
  const sizes = {
    sm: 'text-xs px-2.5 py-0.5 gap-1.5',
    md: 'text-xs font-semibold px-3 py-1 gap-1.5',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border shadow-2xs font-medium select-none',
        current.bg,
        current.text,
        current.border,
        sizes[size]
      )}
    >
      {showIcon && current.icon}
      <span>{current.label}</span>
    </span>
  )
}
