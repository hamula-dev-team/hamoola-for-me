import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useI18n } from '../../core/i18n'
import { Camera, X, RefreshCw, Check, RotateCcw, Upload, AlertCircle } from 'lucide-react'
import { HamoolaButton } from './HamoolaButton'

interface CameraCaptureModalProps {
  isOpen: boolean
  title: string
  filePrefix: string
  onCapture: (file: File) => void
  onClose: () => void
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  isOpen,
  title,
  filePrefix,
  onCapture,
  onClose,
}) => {
  const { t } = useI18n()
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fallbackInputRef = useRef<HTMLInputElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [isStarting, setIsStarting] = useState(false)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null)
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null)

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  const startCamera = useCallback(async () => {
    if (!isOpen) return
    stopStream()
    setCameraError(null)
    setIsStarting(true)

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(t('common.uploader.cameraModal.unavailable'))
      setIsStarting(false)
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
    } catch {
      setCameraError(t('common.uploader.cameraModal.permissionDenied'))
    } finally {
      setIsStarting(false)
    }
  }, [facingMode, isOpen, stopStream, t])

  useEffect(() => {
    if (!isOpen) {
      stopStream()
      if (capturedUrl) {
        URL.revokeObjectURL(capturedUrl)
      }
      setCapturedUrl(null)
      setCapturedBlob(null)
      setCameraError(null)
      return
    }

    if (!capturedUrl) {
      startCamera()
    }

    return () => {
      stopStream()
    }
  }, [isOpen, capturedUrl, startCamera, stopStream])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleTakeSnapshot = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) return

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (!blob) return
        stopStream()
        const url = URL.createObjectURL(blob)
        setCapturedBlob(blob)
        setCapturedUrl(url)
      },
      'image/jpeg',
      0.92
    )
  }

  const handleRetake = () => {
    if (capturedUrl) {
      URL.revokeObjectURL(capturedUrl)
    }
    setCapturedUrl(null)
    setCapturedBlob(null)
  }

  const handleConfirm = () => {
    if (!capturedBlob) return
    const file = new File([capturedBlob], `${filePrefix}-${Date.now()}.jpg`, {
      type: 'image/jpeg',
    })
    onCapture(file)
    onClose()
  }

  const handleFallbackFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    onCapture(file)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-capture-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden text-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] text-[#D92D20] flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h2 id="camera-capture-title" className="text-sm font-bold text-[#0F172A]">
                {title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.actions.close')}
            className="min-w-[44px] min-h-[44px] -ml-2 inline-flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Viewfinder / Preview */}
        <div className="bg-[#0F172A] relative aspect-[4/3] w-full flex items-center justify-center overflow-hidden">
          <canvas ref={canvasRef} className="hidden" />
          <input
            ref={fallbackInputRef}
            type="file"
            accept="image/jpeg,image/png"
            capture="environment"
            onChange={handleFallbackFile}
            className="hidden"
          />

          {capturedUrl ? (
            <img
              src={capturedUrl}
              alt={title}
              className="w-full h-full object-contain"
            />
          ) : cameraError ? (
            <div className="p-6 text-center space-y-4 max-w-sm">
              <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2]/15 text-[#FCA5A5] flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6" />
              </div>
              <p className="text-xs font-medium text-white/90 leading-relaxed">{cameraError}</p>
              <HamoolaButton
                type="button"
                variant="primary"
                size="md"
                onClick={() => fallbackInputRef.current?.click()}
                leftIcon={<Upload className="w-4 h-4" />}
              >
                {t('common.uploader.cameraModal.fallbackUpload')}
              </HamoolaButton>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {/* Subtle framing reticle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-6 border-2 border-dashed border-white/40 rounded-xl"
              />
              {isStarting && (
                <div className="absolute inset-0 bg-[#0F172A]/60 flex items-center justify-center">
                  <div className="w-8 h-8 border-4 border-[#D92D20] border-t-transparent rounded-full animate-spin" />
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-5 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between gap-3">
          {capturedUrl ? (
            <>
              <HamoolaButton
                type="button"
                variant="outline"
                size="md"
                onClick={handleRetake}
                leftIcon={<RotateCcw className="w-4 h-4" />}
              >
                {t('common.uploader.cameraModal.retake')}
              </HamoolaButton>
              <HamoolaButton
                type="button"
                variant="primary"
                size="md"
                onClick={handleConfirm}
                leftIcon={<Check className="w-4 h-4" />}
              >
                {t('common.uploader.cameraModal.confirmPhoto')}
              </HamoolaButton>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
                disabled={Boolean(cameraError)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{t('common.uploader.cameraModal.switchCamera')}</span>
              </button>

              {!cameraError && (
                <HamoolaButton
                  type="button"
                  variant="primary"
                  size="md"
                  disabled={isStarting}
                  onClick={handleTakeSnapshot}
                  leftIcon={<Camera className="w-4 h-4" />}
                >
                  {t('common.uploader.cameraModal.takePhoto')}
                </HamoolaButton>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
