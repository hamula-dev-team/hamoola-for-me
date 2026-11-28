import React from 'react'
import { cn } from '../utils/cn'
import { useI18n } from '../../core/i18n'
import type { VerificationStatus } from '../../core/api/types'
import { CheckCircle2, Clock, AlertTriangle, XCircle, FileEdit } from 'lucide-react'

interface StatusBadgeProps {
  status: VerificationStatus | null | undefined
  size?: 'sm' | 'md'
  showIcon?: boolean
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  size = 'md',
  showIcon = true,
}) => {
  const { t } = useI18n()

  const configs: Record<
    VerificationStatus | 'DraftFallback',
    { label: string; bg: string; text: string; border: string; icon: React.ReactNode }
  > = {
    Approved: {
      label: t('common.verificationStatus.approved'),
      bg: 'bg-[#ECFDF5]',
      text: 'text-[#065F46]',
      border: 'border-[#A7F3D0]',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />,
    },
    Submitted: {
      label: t('common.verificationStatus.submitted'),
      bg: 'bg-[#FEF3C7]',
      text: 'text-[#92400E]',
      border: 'border-[#FDE68A]',
      icon: <Clock className="w-3.5 h-3.5 text-[#D97706]" />,
    },
    ClarificationRequested: {
      label: t('common.verificationStatus.clarificationRequested'),
      bg: 'bg-[#FFFBEB]',
      text: 'text-[#92400E]',
      border: 'border-[#F59E0B]',
      icon: <AlertTriangle className="w-3.5 h-3.5 text-[#D97706]" />,
    },
    Rejected: {
      label: t('common.verificationStatus.rejected'),
      bg: 'bg-[#FEF2F2]',
      text: 'text-[#991B1B]',
      border: 'border-[#FECACA]',
      icon: <XCircle className="w-3.5 h-3.5 text-[#EF4444]" />,
    },
    Draft: {
      label: t('common.verificationStatus.draft'),
      bg: 'bg-[#F1F5F9]',
      text: 'text-[#334155]',
      border: 'border-[#CBD5E1]',
      icon: <FileEdit className="w-3.5 h-3.5 text-[#64748B]" />,
    },
    DraftFallback: {
      label: t('common.verificationStatus.incomplete'),
      bg: 'bg-[#F1F5F9]',
      text: 'text-[#334155]',
      border: 'border-[#CBD5E1]',
      icon: <FileEdit className="w-3.5 h-3.5 text-[#64748B]" />,
    },
  }

  const current = status ? configs[status] || configs.DraftFallback : configs.DraftFallback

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
