import React, { useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, FileText, Loader2, Trash2, Upload } from 'lucide-react'
import type { DraftDocumentViewDto } from '@hamoola/web-core'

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

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    if (file.size > maxSizeMb * 1024 * 1024) {
      setError(`الحد الأقصى ${maxSizeMb} ميجابايت`)
      return
    }
    setIsBusy(true)
    try {
      await onUpload(file)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر الرفع')
    } finally {
      setIsBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div
      className={`rounded-xl border p-3.5 ${
        currentDocument ? 'border-[#A7F3D0] bg-[#ECFDF5]/40' : 'border-[#E2E8F0] bg-white'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-bold text-[#0F172A]">
          {title}
          {required && <span className="text-[#EF4444] mr-1">*</span>}
        </span>
        {currentDocument && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#047857]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>مرفق</span>
          </span>
        )}
      </div>

      {currentDocument ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-[#047857] shrink-0" />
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
                  onClick={async () => {
                    setIsBusy(true)
                    try {
                      await onDelete(currentDocument.documentId)
                    } catch (err: unknown) {
                      setError(err instanceof Error ? err.message : 'تعذر الحذف')
                    } finally {
                      setIsBusy(false)
                    }
                  }}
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
          className="w-full py-2.5 px-3 rounded-lg border border-dashed border-[#CBD5E1] hover:border-[#047857] hover:bg-[#ECFDF5]/40 flex items-center justify-center gap-2 text-xs font-semibold text-[#475569] cursor-pointer disabled:opacity-50"
        >
          {isBusy ? <Loader2 className="w-4 h-4 animate-spin text-[#047857]" /> : <Upload className="w-4 h-4 text-[#047857]" />}
          <span>{isBusy ? 'جاري الرفع...' : 'اختيار ملف'}</span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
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
