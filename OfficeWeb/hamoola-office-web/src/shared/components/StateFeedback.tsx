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
        <h3 className="text-sm font-extrabold text-[#7F1D1D]">{title}</h3>
        <p className="text-xs text-[#991B1B]/90 mt-1 leading-relaxed">{description}</p>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[40px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] text-white text-xs font-bold shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>{retryLabel}</span>
      </button>
    )}
  </div>
)

export interface ConfirmModalProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'primary' | 'danger'
  onConfirm: () => void
  onCancel: () => void
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'تأكيد المتابعة',
  cancelLabel = 'إلغاء',
  tone = 'primary',
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onCancel])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#0B1120]/50 backdrop-blur-[1px] animate-hamoola-backdrop"
        onClick={onCancel}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl p-5 sm:p-6 space-y-4 animate-hamoola-pop">
        <div className="flex items-start justify-between gap-3">
          <h3 id="confirm-modal-title" className="text-base font-extrabold text-[#0F172A]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">{description}</p>
        <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#334155] cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={cn(
              'min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer transition-colors',
              tone === 'danger'
                ? 'bg-[#D92D20] hover:bg-[#B91C1C]'
                : 'bg-[#0B1120] hover:bg-[#1E293B]'
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
