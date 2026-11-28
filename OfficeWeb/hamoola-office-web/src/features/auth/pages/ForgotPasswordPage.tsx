import React, { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Phone, KeyRound, Lock, Eye, EyeOff, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react'
import { apiClient, ApiClientError } from '../../../core/api/apiClient'
import type {
  ApiResponse,
  PasswordRecoveryStartResponse,
  PasswordRecoveryVerificationResponse,
} from '../../../core/api/types'
import { HamoolaInput } from '../../../shared/components/HamoolaInput'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { AuthSplitShell } from '../components/AuthSplitShell'
import { EntityTypeSelector } from '../components/EntityTypeSelector'
import {
  buildAuthRouteWithEntity,
  getInitialSelectedEntityKind,
  saveSelectedEntityKind,
} from '../utils/entitySelection'
import type { EntityKind } from '../../dashboard/types/dashboard.types'
import { getEntityTheme } from '../../../shared/utils/entityTheme'

type RecoveryStep = 'PHONE' | 'OTP' | 'RESET' | 'DONE'

export const ForgotPasswordPage: React.FC = () => {
  const location = useLocation()

  const [selectedEntity, setSelectedEntity] = useState<EntityKind>(() =>
    getInitialSelectedEntityKind(location.search)
  )
  const [step, setStep] = useState<RecoveryStep>('PHONE')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [recoveryRequestId, setRecoveryRequestId] = useState<string | null>(null)
  const [recoveryToken, setRecoveryToken] = useState<string | null>(null)
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const theme = getEntityTheme(selectedEntity)

  const handleEntityChange = (next: EntityKind) => {
    setSelectedEntity(next)
    saveSelectedEntityKind(next)
    setError(null)
  }

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendCooldown])

  // Step 1: Start recovery via existing POST /api/identity/password/recovery/start
  const handleStartRecovery = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!phoneNumber.trim()) {
      setError('أدخل رقم الهاتف المرتبط بحسابك.')
      return
    }

    setIsLoading(true)
    try {
      const response = await apiClient.post<ApiResponse<PasswordRecoveryStartResponse>>(
        '/api/identity/password/recovery/start',
        { phoneNumber: phoneNumber.trim() },
        { skipAuth: true }
      )
      if (!response.succeeded || !response.data?.recoveryRequestId) {
        throw new Error(response.message || 'تعذر إرسال رمز الاستعادة حالياً.')
      }
      setRecoveryRequestId(response.data.recoveryRequestId)
      setResendCooldown(60)
      setStep('OTP')
    } catch (err: unknown) {
      if (err instanceof ApiClientError || err instanceof Error) {
        setError(err.message)
      } else {
        setError('تعذر بدء استعادة كلمة المرور، تحقق من الاتصال.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Step 2: Verify OTP via POST /api/identity/password/recovery/verify
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!recoveryRequestId) {
      setStep('PHONE')
      return
    }
    if (otp.trim().length < 4) {
      setError('أدخل رمز التحقق المرسل إلى هاتفك.')
      return
    }

    setIsLoading(true)
    try {
      const response = await apiClient.post<ApiResponse<PasswordRecoveryVerificationResponse>>(
        '/api/identity/password/recovery/verify',
        { recoveryRequestId, otp: otp.trim() },
        { skipAuth: true }
      )
      if (!response.succeeded || !response.data?.recoveryToken) {
        throw new Error(response.message || 'رمز التحقق غير صحيح أو منتهي الصلاحية.')
      }
      setRecoveryToken(response.data.recoveryToken)
      setStep('RESET')
    } catch (err: unknown) {
      if (err instanceof ApiClientError || err instanceof Error) {
        setError(err.message)
      } else {
        setError('تعذر التحقق من الرمز.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Resend OTP
  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isLoading || !phoneNumber.trim()) return
    setError(null)
    setIsLoading(true)
    try {
      const response = await apiClient.post<ApiResponse<PasswordRecoveryStartResponse>>(
        '/api/identity/password/recovery/start',
        { phoneNumber: phoneNumber.trim() },
        { skipAuth: true }
      )
      if (response.succeeded && response.data?.recoveryRequestId) {
        setRecoveryRequestId(response.data.recoveryRequestId)
        setResendCooldown(60)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر إعادة إرسال الرمز.')
    } finally {
      setIsLoading(false)
    }
  }

  // Step 3: Complete recovery via POST /api/identity/password/recovery/complete
  const handleCompleteRecovery = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!recoveryToken) {
      setStep('PHONE')
      return
    }
    if (newPassword.length < 8) {
      setError('كلمة المرور الجديدة يجب أن تكون 8 خانات على الأقل.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setError('كلمتا المرور غير متطابقتين.')
      return
    }

    setIsLoading(true)
    try {
      await apiClient.post<void>(
        '/api/identity/password/recovery/complete',
        {
          recoveryToken,
          newPassword,
          confirmNewPassword,
        },
        { skipAuth: true }
      )
      setStep('DONE')
    } catch (err: unknown) {
      if (err instanceof ApiClientError || err instanceof Error) {
        setError(err.message)
      } else {
        setError('تعذر تحديث كلمة المرور.')
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthSplitShell entityKind={selectedEntity}>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-[#0F172A] tracking-tight">
          استعادة كلمة المرور
        </h1>
        <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
          {step === 'PHONE' && `أدخل رقم الهاتف المسجل لحساب ${theme.label} لإرسال رمز التحقق.`}
          {step === 'OTP' && 'أدخل رمز التحقق المرسل عبر SMS لإثبات ملكية الحساب.'}
          {step === 'RESET' && 'عيّن كلمة مرور جديدة لحسابك. سيتم إغلاق الجلسات السابقة تلقائياً.'}
          {step === 'DONE' && 'تمت إعادة تعيين كلمة المرور بنجاح.'}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="mb-5 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-2.5 text-xs font-medium text-[#991B1B]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#EF4444]" />
          <span>{error}</span>
        </div>
      )}

      {step === 'PHONE' && (
        <form onSubmit={handleStartRecovery} className="space-y-4">
          <EntityTypeSelector
            value={selectedEntity}
            onChange={handleEntityChange}
            disabled={isLoading}
          />

          <HamoolaInput
            id="recovery-phone"
            label="رقم الهاتف المسجل"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            placeholder="+967770000005"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            rightIcon={<Phone className="w-4 h-4" />}
            dir="ltr"
            className="text-left font-mono tabular-nums"
          />

          <div className="pt-1">
            <HamoolaButton type="submit" variant="primary" className="w-full" isLoading={isLoading}>
              إرسال رمز التحقق
            </HamoolaButton>
          </div>
        </form>
      )}

      {step === 'OTP' && (
        <form onSubmit={handleVerifyOtp} className="space-y-5">
          <HamoolaInput
            id="recovery-otp"
            label="رمز التحقق (OTP)"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            placeholder="••••••"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
            rightIcon={<KeyRound className="w-4 h-4" />}
            dir="ltr"
            className="text-center text-xl font-mono tabular-nums tracking-[0.45em] font-bold"
            autoFocus
          />

          <HamoolaButton type="submit" variant="primary" className="w-full" isLoading={isLoading}>
            تأكيد الرمز والمتابعة
          </HamoolaButton>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => {
                setStep('PHONE')
                setError(null)
              }}
              className="min-h-[44px] inline-flex items-center gap-1 text-[#475569] hover:text-[#0F172A] font-medium cursor-pointer px-1"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>تغيير الرقم</span>
            </button>

            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resendCooldown > 0 || isLoading}
              className="min-h-[44px] inline-flex items-center font-bold text-[#D92D20] disabled:text-[#94A3B8] disabled:cursor-not-allowed hover:text-[#B91C1C] cursor-pointer px-1 tabular-nums"
            >
              {resendCooldown > 0 ? `إعادة الإرسال (${resendCooldown}ث)` : 'إعادة الإرسال'}
            </button>
          </div>
        </form>
      )}

      {step === 'RESET' && (
        <form onSubmit={handleCompleteRecovery} className="space-y-4">
          <HamoolaInput
            id="recovery-new-password"
            label="كلمة المرور الجديدة"
            type={showNewPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            placeholder="••••••••"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            rightIcon={<Lock className="w-4 h-4" />}
            dir="ltr"
            className="text-left"
            helperText="8 خانات على الأقل تحتوي على أحرف وأرقام"
            leftAction={
              <button
                type="button"
                onClick={() => setShowNewPassword((p) => !p)}
                aria-label={showNewPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          <HamoolaInput
            id="recovery-confirm-password"
            label="تأكيد كلمة المرور الجديدة"
            type={showConfirmPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            placeholder="••••••••"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            rightIcon={<Lock className="w-4 h-4" />}
            dir="ltr"
            className="text-left"
            leftAction={
              <button
                type="button"
                onClick={() => setShowConfirmPassword((p) => !p)}
                aria-label={showConfirmPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          <HamoolaButton type="submit" variant="primary" className="w-full" isLoading={isLoading}>
            حفظ كلمة المرور الجديدة
          </HamoolaButton>
        </form>
      )}

      {step === 'DONE' && (
        <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-5 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-white text-[#10B981] border border-[#A7F3D0] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="text-sm font-extrabold text-[#065F46]">تم تحديث كلمة المرور بنجاح</div>
          <p className="text-xs text-[#047857]">
            يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.
          </p>
          <Link
            to={buildAuthRouteWithEntity('/auth/login', selectedEntity)}
            className="mt-2 min-h-[42px] w-full inline-flex items-center justify-center rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] text-xs font-bold text-white transition-colors"
          >
            العودة إلى تسجيل الدخول
          </Link>
        </div>
      )}

      {step !== 'DONE' && (
        <div className="mt-6 pt-5 border-t border-[#E2E8F0] text-center">
          <Link
            to={buildAuthRouteWithEntity('/auth/login', selectedEntity)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-2 text-xs font-bold text-[#475569] hover:text-[#D92D20] transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة إلى تسجيل الدخول</span>
          </Link>
        </div>
      )}
    </AuthSplitShell>
  )
}
