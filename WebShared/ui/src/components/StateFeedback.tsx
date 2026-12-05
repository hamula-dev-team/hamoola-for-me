import React, { useEffect } from 'react'
import { AlertTriangle, Inbox, RefreshCw, X } from 'lucide-react'
import { cn } from '../utils/cn'

export const MockDataBadge: React.FC<{ label?: string; className?: string }> = ({
  label = 'بيانات تجريبية (Mock)',
  className,
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-[#CBD5E1] text-[10px] font-bold text-[#475569]',
      className
    )}
  >
    <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
    <span>{label}</span>
  </span>
)

export const LoadingState: React.FC<{ title?: string; rows?: number }> = ({
  title = 'جاري تحميل البيانات...',
  rows = 3,
}) => (
  <div
    role="status"
    aria-live="polite"
    className="bg-white rounded-xl border border-[#E2E8F0] p-6 space-y-4 animate-pulse"
  >
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-[#E2E8F0]" />
      <div className="space-y-1.5 flex-1 max-w-xs">
        <div className="h-3.5 bg-[#E2E8F0] rounded w-2/3" />
        <div className="h-2.5 bg-[#F1F5F9] rounded w-1/2" />
      </div>
    </div>
    <span className="sr-only">{title}</span>
    <div className="space-y-2.5">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-12 bg-[#F8FAFC] border border-[#F1F5F9] rounded-lg" />
      ))}
    </div>
  </div>
)

export const EmptyState: React.FC<{
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="bg-white rounded-xl border border-[#E2E8F0] p-8 text-center flex flex-col items-center justify-center gap-3">
    <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center text-[#64748B]">
      <Inbox className="w-6 h-6" />
    </div>
    <div className="space-y-1 max-w-md">
      <h3 className="text-sm font-extrabold text-[#0F172A]">{title}</h3>
      <p className="text-xs text-[#475569] leading-relaxed">{description}</p>
    </div>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-1 min-h-[40px] px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0F172A] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
      >
        {actionLabel}
      </button>
    )}
  </div>
)

export const ErrorState: React.FC<{
  title?: string
  description: string
  retryLabel?: string
  onRetry?: () => void
}> = ({
  title = 'تعذر تحميل البيانات حاليًا',
  description,
  retryLabel = 'إعادة المحاولة',
  onRetry,
}) => (
  <div
    role="alert"
    className="bg-[#FEF2F2] rounded-xl border border-[#FECACA] p-6 text-[#991B1B] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
  >
    <div className="flex items-start gap-3">
      <div className="w-10 h-10 rounded-xl bg-white border border-[#FECACA] flex items-center justify-center text-[#D92D20] shrink-0">
        <AlertTriangle className="w-5 h-5" />
      </div>
      <div>
        <h3 className="text-sm font-extrabold">{title}</h3>
        <p className="text-xs text-[#7F1D1D] mt-0.5">{description}</p>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#FECACA] hover:bg-[#FEE2E2] text-xs font-bold text-[#991B1B] cursor-pointer shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>{retryLabel}</span>
      </button>
    )}
  </div>
)

export const ToastBanner: React.FC<{
  message: string | null
  onDismiss: () => void
  tone?: 'info' | 'success' | 'warning'
}> = ({ message, onDismiss, tone = 'info' }) => {
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(onDismiss, 4500)
    return () => window.clearTimeout(timer)
  }, [message, onDismiss])

  if (!message) return null

  const toneClasses = {
    info: 'bg-[#0B1120] text-white border-[#1E293B]',
    success: 'bg-[#065F46] text-white border-[#047857]',
    warning: 'bg-[#92400E] text-white border-[#B45309]',
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'fixed bottom-5 left-5 z-50 max-w-md rounded-xl border px-4 py-3 shadow-xl flex items-center gap-3 text-xs font-semibold animate-hamoola-pop',
        toneClasses[tone]
      )}
    >
      <span className="flex-1 leading-relaxed">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="إغلاق الإشعار"
        className="p-1 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
