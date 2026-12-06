import React, { useRef, useState } from 'react'
import { Upload, CheckCircle2, Trash2, FileText, Loader2, AlertCircle } from 'lucide-react'
import type { DraftDocumentViewDto } from '../../../core/api/types'
import { cn } from '../../../shared/utils/cn'

interface DraftDocumentSlotProps {
  title: string
  accept?: string
  maxSizeMb?: number
  currentDocument?: DraftDocumentViewDto | null
  disabled?: boolean
  required?: boolean
  onUpload: (file: File) => Promise<void>
  onDelete?: (documentId: string) => Promise<void>
}

export const DraftDocumentSlot: React.FC<DraftDocumentSlotProps> = ({
  title,
  accept = 'image/jpeg,image/png,application/pdf',
  maxSizeMb = 15,
  currentDocument,
  disabled = false,
  required = false,
  onUpload,
  onDelete,
}) => {
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    if (file.size > maxSizeMb * 1024 * 1024) {
      setError(`الحد الأقصى لحجم الملف ${maxSizeMb} ميجابايت`)
      return
    }
    setIsBusy(true)
    try {
      await onUpload(file)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر رفع الملف')
    } finally {
      setIsBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleDelete = async () => {
    if (!currentDocument || !onDelete || disabled) return
    setError(null)
    setIsBusy(true)
    try {
      await onDelete(currentDocument.documentId)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر حذف الملف')
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div
      className={cn(
        'rounded-xl border p-3.5 transition-colors',
        currentDocument ? 'border-[#A7F3D0] bg-[#ECFDF5]/40' : 'border-[#E2E8F0] bg-white',
        error && 'border-[#FECACA]'
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-bold text-[#0F172A]">
          {title}
          {required && <span className="text-[#EF4444] mr-1">*</span>}
        </span>
        {currentDocument && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#065F46]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
            <span>مرفق</span>
          </span>
        )}
      </div>

      {currentDocument ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-[#FF6B00] shrink-0" />
            <span className="text-xs font-medium text-[#334155] truncate" dir="ltr">
              {currentDocument.fileName || currentDocument.originalFileName || currentDocument.documentType}
            </span>
          </div>
          {!disabled && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={isBusy}
                className="text-[11px] font-bold px-2 py-1 rounded-md text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                استبدال
              </button>
              {onDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={isBusy}
                  aria-label="حذف"
                  className="p-1.5 rounded-md text-[#EF4444] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || isBusy}
          onClick={() => inputRef.current?.click()}
          className="w-full py-2.5 px-3 rounded-lg border border-dashed border-[#CBD5E1] hover:border-[#FF6B00] hover:bg-[#FFF0E6]/25 flex items-center justify-center gap-2 text-xs font-semibold text-[#475569] transition-colors cursor-pointer disabled:opacity-50"
        >
          {isBusy ? <Loader2 className="w-4 h-4 animate-spin text-[#FF6B00]" /> : <Upload className="w-4 h-4 text-[#FF6B00]" />}
          <span>{isBusy ? 'جاري الرفع...' : 'اختيار ملف'}</span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => handleFileChange(e.target.files?.[0])}
      />

      {error && (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#DC2626]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
