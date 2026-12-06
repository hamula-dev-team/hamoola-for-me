import React, { useCallback, useEffect } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { LoadAttachment } from '../types/loads.types'
import { cn } from '../../../shared/utils/cn'

interface LoadAttachmentLightboxProps {
  attachments: LoadAttachment[]
  activeIndex: number | null
  onSelectIndex: (index: number) => void
  onClose: () => void
}

export const LoadAttachmentLightbox: React.FC<LoadAttachmentLightboxProps> = ({
  attachments,
  activeIndex,
  onSelectIndex,
  onClose,
}) => {
  const totalCount = attachments.length
  const safeIndex =
    activeIndex !== null && totalCount > 0
      ? Math.max(0, Math.min(activeIndex, totalCount - 1))
      : null
  const isOpen = safeIndex !== null && attachments[safeIndex] !== undefined
  const hasPrev = safeIndex !== null && safeIndex > 0
  const hasNext = safeIndex !== null && safeIndex < totalCount - 1

  const handlePrev = useCallback(() => {
    if (safeIndex !== null && safeIndex > 0) {
      onSelectIndex(safeIndex - 1)
    }
  }, [safeIndex, onSelectIndex])

  const handleNext = useCallback(() => {
    if (safeIndex !== null && safeIndex < totalCount - 1) {
      onSelectIndex(safeIndex + 1)
    }
  }, [safeIndex, totalCount, onSelectIndex])

  useEffect(() => {
    if (!isOpen || safeIndex === null) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      } else if (event.key === 'ArrowLeft') {
        handleNext()
      } else if (event.key === 'ArrowRight') {
        handlePrev()
      }
    }
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [isOpen, safeIndex, onClose, handlePrev, handleNext])

  if (!isOpen || safeIndex === null) return null

  const current = attachments[safeIndex]

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={current.title}
    >
      <div
        className="fixed inset-0 bg-[#0B1120]/80 backdrop-blur-xs animate-hamoola-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-2xl bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden animate-hamoola-pop">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h4 className="text-sm font-extrabold text-[#0B1120] truncate">{current.title}</h4>
            <p className="text-xs text-[#64748B] truncate">{current.caption}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق عارض الصور"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-[#475569] hover:text-[#0B1120] hover:bg-[#F1F5F9] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative bg-[#0B1120] flex items-center justify-center p-4 sm:p-6">
          <img
            src={current.url}
            alt={current.title}
            className="max-h-[65vh] w-auto max-w-full rounded-lg object-contain"
          />

          {totalCount > 1 && (
            <>
              <button
                type="button"
                aria-label="الصورة السابقة"
                disabled={!hasPrev}
                onClick={handlePrev}
                className={cn(
                  'absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 text-[#0B1120] shadow flex items-center justify-center transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
                  hasPrev
                    ? 'hover:bg-white cursor-pointer'
                    : 'opacity-35 cursor-not-allowed'
                )}
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="الصورة التالية"
                disabled={!hasNext}
                onClick={handleNext}
                className={cn(
                  'absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 text-[#0B1120] shadow flex items-center justify-center transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
                  hasNext
                    ? 'hover:bg-white cursor-pointer'
                    : 'opacity-35 cursor-not-allowed'
                )}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-center gap-2 text-xs font-bold text-[#475569] tabular-nums">
          <span dir="ltr" data-testid="lightbox-counter">
            {safeIndex + 1} / {totalCount}
          </span>
        </div>
      </div>
    </div>
  )
}
