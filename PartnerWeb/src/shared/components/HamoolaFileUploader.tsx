import React, { useState, useRef, useEffect } from 'react'
import { apiClient, ApiClientError } from '../../core/api/apiClient'
import { useI18n } from '../../core/i18n'
import type {
  ApiResponse,
  ProfileDocumentType,
  ProfileDocumentUploadResponse,
  ProfileDocumentView,
} from '../../core/api/types'
import {
  setDocumentPreview,
  getDocumentPreview,
  removeDocumentPreview,
} from '../utils/documentPreviewCache'
import { CameraCaptureModal } from './CameraCaptureModal'
import {
  Upload,
  Camera,
  CheckCircle2,
  Trash2,
  FileText,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  Eye,
  X,
} from 'lucide-react'
import { cn } from '../utils/cn'

interface HamoolaFileUploaderProps {
  documentType: ProfileDocumentType
  title: string
  description?: string
  accept?: string
  maxSizeBytes?: number
  currentDocument?: ProfileDocumentView | null
  disabled?: boolean
  required?: boolean
  allowCamera?: boolean
  onUploadSuccess: (document: ProfileDocumentView) => void
  onDeleteSuccess?: (documentId: string) => void
}

export const HamoolaFileUploader: React.FC<HamoolaFileUploaderProps> = ({
  documentType,
  title,
  description,
  accept = 'image/jpeg,image/png,application/pdf',
  maxSizeBytes = 15 * 1024 * 1024,
  currentDocument,
  disabled = false,
  required = false,
  allowCamera = true,
  onUploadSuccess,
  onDeleteSuccess,
}) => {
  const { t } = useI18n()
  const [isUploading, setIsUploading] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const [previewUrl, setPreviewUrl] = useState<string | null>(() =>
    getDocumentPreview(currentDocument?.id)
  )

  useEffect(() => {
    setPreviewUrl(getDocumentPreview(currentDocument?.id))
  }, [currentDocument?.id])

  useEffect(() => {
    if (!lightboxOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxOpen])

  const acceptsPdf = accept.includes('pdf')
  const maxMb = Math.round(maxSizeBytes / (1024 * 1024))
  const formatTag = acceptsPdf
    ? t('common.uploader.formatsPdfImage', { maxMb })
    : t('common.uploader.formatsImageOnly', { maxMb })

  const handleFile = async (file: File) => {
    setError(null)

    if (file.size > maxSizeBytes) {
      setError(t('common.uploader.errors.maxSize', { maxMb }))
      return
    }

    const fileType = file.type
    const isPdf = fileType === 'application/pdf'
    const isImage = fileType === 'image/jpeg' || fileType === 'image/png'

    if (!isPdf && !isImage) {
      setError(t('common.uploader.errors.unsupportedType'))
      return
    }

    setIsUploading(true)
    try {
      const response = await apiClient.uploadFile<ApiResponse<ProfileDocumentUploadResponse>>(
        `/api/user-management/profiles/me/documents/${documentType}`,
        file
      )

      if (response.succeeded && response.data) {
        if (currentDocument?.id) {
          removeDocumentPreview(currentDocument.id)
        }
        const newUrl = setDocumentPreview(response.data.document.id, file)
        setPreviewUrl(newUrl)
        onUploadSuccess(response.data.document)
      } else {
        setError(response.message || t('common.uploader.errors.uploadFailed'))
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else {
        setError(t('common.uploader.errors.uploadUnexpected'))
      }
    } finally {
      setIsUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleDelete = async (docId: string) => {
    if (disabled || isDeleting) return
    setIsDeleting(true)
    setError(null)
    try {
      await apiClient.delete(`/api/user-management/profiles/me/documents/${docId}`)
      removeDocumentPreview(docId)
      setPreviewUrl(null)
      if (onDeleteSuccess) {
        onDeleteSuccess(docId)
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else {
        setError(t('common.uploader.errors.deleteFailed'))
      }
    } finally {
      setIsDeleting(false)
    }
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (disabled) return
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (disabled || isUploading) return
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0])
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return t('common.uploader.sizeUnits.bytes', { value: bytes })
    if (bytes < 1024 * 1024)
      return t('common.uploader.sizeUnits.kb', { value: (bytes / 1024).toFixed(1) })
    return t('common.uploader.sizeUnits.mb', { value: (bytes / (1024 * 1024)).toFixed(1) })
  }

  return (
    <div className="w-full text-right">
      {/* Header Label + Format Chip */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="min-w-0 flex items-center gap-1.5">
          <span className="text-xs font-bold text-[#0F172A] truncate">
            {title}
            {required && <span className="text-[#EF4444] mr-1">*</span>}
          </span>
          {description && !currentDocument && (
            <span className="hidden sm:inline text-[11px] text-[#64748B] truncate">
              · {description}
            </span>
          )}
        </div>

        {currentDocument ? (
          <span
            className="text-[11px] text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-full flex items-center gap-1 font-bold shrink-0"
            data-testid={`uploaded-${documentType}`}
          >
            <CheckCircle2 className="w-3 h-3" />
            {t('common.uploader.uploadedBadge')}
          </span>
        ) : (
          <span dir="ltr" className="text-[10px] font-mono tabular-nums text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded-full shrink-0">
            {formatTag}
          </span>
        )}
      </div>

      {/* Hidden File Input (always mounted so replace & E2E setInputFiles work cleanly) */}
      <input
        ref={inputRef}
        type="file"
        data-testid={`file-input-${documentType}`}
        accept={accept}
        disabled={disabled || isUploading}
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        className="hidden"
      />

      {currentDocument ? (
        <div className="rounded-xl border border-[#A7F3D0] bg-[#F0FDF4]/70 p-3 flex items-center justify-between gap-3 transition-all">
          <div className="flex items-center gap-3 min-w-0">
            {previewUrl ? (
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                aria-label={t('common.uploader.previewImage')}
                className="relative w-12 h-12 rounded-lg overflow-hidden border border-[#86EFAC] shrink-0 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
              >
                <img src={previewUrl} alt={title} className="w-full h-full object-cover" />
                <span className="absolute inset-0 bg-[#0F172A]/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                  <Eye className="w-4 h-4" />
                </span>
              </button>
            ) : (
              <div className="w-12 h-12 rounded-lg bg-[#DCFCE7] border border-[#BBF7D0] flex items-center justify-center text-[#16A34A] shrink-0">
                {currentDocument.contentType.includes('pdf') ? (
                  <FileText className="w-5 h-5" />
                ) : (
                  <ImageIcon className="w-5 h-5" />
                )}
              </div>
            )}

            <div className="min-w-0">
              <p className="text-xs font-bold text-[#065F46] truncate">{title}</p>
              <p className="text-[11px] font-mono tabular-nums text-[#059669] mt-0.5">
                {formatFileSize(currentDocument.length)}
              </p>
            </div>
          </div>

          {!disabled && (
            <div className="flex items-center gap-1.5 shrink-0">
              {allowCamera && (
                <button
                  type="button"
                  onClick={() => setCameraOpen(true)}
                  disabled={isUploading}
                  aria-label={t('common.uploader.retakeAction')}
                  title={t('common.uploader.retakeAction')}
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border border-[#BBF7D0] bg-white text-[#0F172A] hover:border-[#D92D20] hover:text-[#D92D20] transition-colors cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={isUploading}
                aria-label={t('common.uploader.replaceAction')}
                title={t('common.uploader.replaceAction')}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border border-[#BBF7D0] bg-white text-[#0F172A] hover:border-[#D92D20] hover:text-[#D92D20] transition-colors cursor-pointer"
              >
                {isUploading ? <Loader2 className="w-4 h-4 animate-spin text-[#D92D20]" /> : <Upload className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => handleDelete(currentDocument.id)}
                disabled={isDeleting}
                aria-label={t('common.uploader.deleteAndReplace')}
                title={t('common.uploader.deleteAndReplace')}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border border-[#FECACA] bg-white text-[#EF4444] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
              >
                {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={cn(
            'rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC]/70 p-3.5 transition-all',
            dragActive && 'border-[#D92D20] bg-[#FEF2F2]',
            disabled && 'opacity-60 cursor-not-allowed',
            error && 'border-[#EF4444] bg-[#FEF2F2]/40'
          )}
        >
          {isUploading ? (
            <div className="flex items-center justify-center gap-2.5 py-2.5">
              <Loader2 className="w-5 h-5 text-[#D92D20] animate-spin" />
              <span className="text-xs font-semibold text-[#D92D20]">
                {t('common.uploader.uploading')}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#D92D20] hover:bg-[#FEF2F2]/40 text-xs font-bold text-[#0F172A] transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
              >
                <Upload className="w-4 h-4 text-[#D92D20] shrink-0" />
                <span>{t('common.uploader.uploadAction')}</span>
              </button>

              {allowCamera && (
                <button
                  type="button"
                  disabled={disabled}
                  data-testid={`camera-btn-${documentType}`}
                  onClick={() => setCameraOpen(true)}
                  aria-label={t('common.uploader.cameraAction')}
                  title={t('common.uploader.cameraAction')}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>{t('common.uploader.cameraAction')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="mt-1.5 text-xs text-[#EF4444] font-medium flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      <CameraCaptureModal
        isOpen={cameraOpen}
        title={title}
        filePrefix={documentType.toLowerCase()}
        onCapture={handleFile}
        onClose={() => setCameraOpen(false)}
      />

      {lightboxOpen && previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/80 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxOpen(false)}
        >
          <div className="relative max-w-2xl w-full bg-white rounded-2xl p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2.5 px-2">
              <span className="text-xs font-bold text-[#0F172A]">{title}</span>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label={t('common.actions.close')}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={previewUrl} alt={title} className="w-full max-h-[75vh] object-contain rounded-xl bg-[#F8FAFC]" />
          </div>
        </div>
      )}
    </div>
  )
}
