import React, { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../core/auth/AuthContext'
import { useI18n } from '../../../core/i18n'
import { HamoolaInput } from '../../../shared/components/HamoolaInput'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { AuthSplitShell } from '../components/AuthSplitShell'
import { EntityTypeSelector } from '../components/EntityTypeSelector'
import { PrimaryDevicePromptModal } from '../components/PrimaryDevicePromptModal'
import {
  buildAuthRouteWithEntity,
  getInitialSelectedEntityKind,
  saveSelectedEntityKind,
} from '../utils/entitySelection'
import type { EntityKind } from '../../dashboard/types/dashboard.types'
import { getEntityTheme } from '../../../shared/utils/entityTheme'
import {
  Lock,
  Phone,
  AlertCircle,
  ShieldCheck,
  Eye,
  EyeOff,
  Wrench,
  ArrowRight,
} from 'lucide-react'

export const LoginPage: React.FC = () => {
  const { login, verifyDeviceChallenge, resendDeviceChallenge, setPrimaryDevice, refreshCurrentUser } =
    useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()

  const [selectedEntity, setSelectedEntity] = useState<EntityKind>(() =>
    getInitialSelectedEntityKind(location.search)
  )
  const [phoneNumber, setPhoneNumber] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Device verification state
  const [step, setStep] = useState<'credentials' | 'deviceVerification'>('credentials')
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [otp, setOtp] = useState('')
  const [resendCooldown, setResendCooldown] = useState(60)
  const [showPrimaryModal, setShowPrimaryModal] = useState(false)
  const [verifiedDeviceId, setVerifiedDeviceId] = useState<string | null>(null)

  const theme = getEntityTheme(selectedEntity)

  const handleEntityChange = (next: EntityKind) => {
    setSelectedEntity(next)
    saveSelectedEntityKind(next)
    setError(null)
  }

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>
    if (step === 'deviceVerification' && resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0))
      }, 1000)
    }
    return () => clearInterval(timer)
  }, [step, resendCooldown])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!phoneNumber.trim()) {
      setError(t('auth.login.errors.phoneRequired'))
      return
    }

    if (!password) {
      setError(t('auth.login.errors.passwordRequired'))
      return
    }

    setIsLoading(true)
    try {
      const result = await login(phoneNumber.trim(), password)
      if (result.requiresDeviceVerification && result.challengeId) {
        setChallengeId(result.challengeId)
        setStep('deviceVerification')
        setResendCooldown(60)
      } else {
        // Post-login routing always uses user.accountType from /api/me (enforced in AppRouter)
        navigate('/', { replace: true })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('auth.login.errors.loginFailedFallback')
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!challengeId || otp.length !== 6 || isLoading) return
    setError(null)
    setIsLoading(true)

    try {
      const result = await verifyDeviceChallenge(challengeId, otp.trim())
      if (!result.succeeded) {
        setError(t('auth.login.errors.otpInvalidOrExpired'))
        return
      }

      if (result.isFirstDevice && result.deviceId) {
        setVerifiedDeviceId(result.deviceId)
        setShowPrimaryModal(true)
      } else {
        navigate('/', { replace: true })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('auth.login.errors.otpVerifyFailed')
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  const handleResendOtp = async () => {
    if (!challengeId || resendCooldown > 0 || isLoading) return
    setError(null)
    setIsLoading(true)
    try {
      const success = await resendDeviceChallenge(challengeId)
      if (success) {
        setResendCooldown(60)
      } else {
        setError(t('auth.login.errors.resendUnavailable'))
      }
    } catch {
      setError(t('auth.login.errors.resendFailed'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleConfirmPrimary = async (setPrimary: boolean) => {
    setIsLoading(true)
    try {
      if (setPrimary && verifiedDeviceId) {
        try {
          await setPrimaryDevice(verifiedDeviceId)
        } catch {
          // Continue even if setting primary fails
        }
      }
      await refreshCurrentUser()
      setShowPrimaryModal(false)
      navigate('/', { replace: true })
    } finally {
      setIsLoading(false)
    }
  }

  const handleDevOfficeFill = () => {
    setPhoneNumber('+967770000005')
    setPassword('Office@Dev2026!')
    setError(null)
  }

  const maskPhone = (phone: string) => {
    const cleaned = phone.replace(/\s+/g, '')
    if (cleaned.length < 8) return cleaned
    return `${cleaned.slice(0, 5)} *** ${cleaned.slice(-3)}`
  }

  return (
    <AuthSplitShell entityKind={selectedEntity}>
      {/* Section Heading */}
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-[#0F172A] tracking-tight">
          {step === 'credentials'
            ? selectedEntity === 'TransportCompany'
              ? 'دخول شركة النقل'
              : 'دخول مكتب النقل'
            : t('auth.login.deviceOtpTitle')}
        </h1>

        {step === 'credentials' ? (
          <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
            {selectedEntity === 'TransportCompany'
              ? 'الوصول إلى بوابة شركة النقل لإدارة الأسطول والحمولات والعمليات.'
              : 'الوصول إلى بوابة مكتب النقل وإدارة عملياتك اليومية.'}
          </p>
        ) : (
          <p className="mt-2 text-xs text-[#475569] flex items-center gap-1.5 flex-wrap">
            <span>{t('auth.login.deviceOtpSubtitlePrefix')}</span>
            <span dir="ltr" className="font-mono font-bold text-[#0F172A] tabular-nums">
              {maskPhone(phoneNumber)}
            </span>
          </p>
        )}
      </div>

      {/* Error Feedback */}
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

      {step === 'credentials' ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <EntityTypeSelector
            value={selectedEntity}
            onChange={handleEntityChange}
            disabled={isLoading}
          />

          <HamoolaInput
            id="office-phone"
            label={t('auth.login.phoneLabel')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            placeholder={t('auth.login.phonePlaceholder')}
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            rightIcon={<Phone className="w-4 h-4" />}
            dir="ltr"
            className="text-left font-mono tabular-nums"
          />

          <div className="space-y-1.5">
            <HamoolaInput
              id="office-password"
              label={t('auth.login.passwordLabel')}
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder={t('auth.login.passwordPlaceholder')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              rightIcon={<Lock className="w-4 h-4" />}
              dir="ltr"
              className="text-left"
              leftAction={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? t('auth.login.hidePassword') : t('auth.login.showPassword')
                  }
                  className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />

            <div className="flex justify-end">
              <Link
                to={buildAuthRouteWithEntity('/auth/forgot-password', selectedEntity)}
                className="text-xs font-bold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20] rounded px-1 py-0.5"
                style={{ color: theme.secondaryHex }}
              >
                نسيت كلمة المرور؟
              </Link>
            </div>
          </div>

          <div className="pt-1">
            <HamoolaButton type="submit" variant="primary" className="w-full" isLoading={isLoading}>
              {t('auth.login.submit')}
            </HamoolaButton>
          </div>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-5">
          <div>
            <label htmlFor="device-otp" className="block text-xs font-semibold text-[#334155] mb-1.5">
              {t('auth.login.otpLabel')}
            </label>
            <div className="relative flex items-center">
              <ShieldCheck className="w-4 h-4 text-[#D92D20] absolute right-3.5 pointer-events-none" />
              <input
                id="device-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                autoFocus
                dir="ltr"
                placeholder={t('auth.login.otpPlaceholder')}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                className="w-full min-h-[48px] text-center text-2xl font-mono tabular-nums tracking-[0.45em] font-bold px-10 py-2 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#D92D20]/20 focus:border-[#D92D20] transition-all"
              />
            </div>
          </div>

          <HamoolaButton
            type="submit"
            variant="primary"
            className="w-full"
            isLoading={isLoading}
            disabled={otp.length !== 6}
          >
            {t('auth.login.verifyBrowser')}
          </HamoolaButton>

          <div className="flex items-center justify-between text-xs text-[#475569] pt-1">
            <button
              type="button"
              onClick={() => {
                setStep('credentials')
                setOtp('')
                setError(null)
              }}
              className="min-h-[44px] inline-flex items-center gap-1 hover:text-[#0F172A] transition-colors cursor-pointer px-1"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>{t('auth.login.back')}</span>
            </button>

            {resendCooldown > 0 ? (
              <span className="min-h-[44px] inline-flex items-center tabular-nums">
                {t('auth.login.resendAfter', { seconds: resendCooldown })}
              </span>
            ) : (
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={isLoading}
                className="min-h-[44px] inline-flex items-center font-bold text-[#D92D20] hover:text-[#B91C1C] transition-colors cursor-pointer px-1"
              >
                {t('auth.login.resend')}
              </button>
            )}
          </div>
        </form>
      )}

      {step === 'credentials' && (
        <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex flex-col gap-2">
          <p className="text-xs text-[#475569] text-center">
            {selectedEntity === 'TransportCompany' ? 'شركة جديدة؟' : 'ليس لديك حساب؟'}{' '}
            <Link
              to={buildAuthRouteWithEntity('/auth/register', selectedEntity)}
              className="inline-flex items-center min-h-[40px] px-1 font-bold text-[#D92D20] hover:text-[#B91C1C] transition-colors"
            >
              {t('auth.login.createAccountLink')}
            </Link>
          </p>

          {import.meta.env.DEV && (
            <div className="flex items-center justify-center gap-3 pt-1 text-[11px]">
              <button
                type="button"
                onClick={handleDevOfficeFill}
                className="inline-flex items-center gap-1 font-semibold text-[#64748B] hover:text-[#D92D20] transition-colors py-1 px-2 rounded-lg hover:bg-[#F8FAFC] cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>{t('auth.login.devFillLabel')}</span>
              </button>
              <span className="text-[#CBD5E1]">•</span>
              <Link
                to={`/dashboard-preview?type=${selectedEntity}`}
                className="font-semibold text-[#64748B] hover:text-[#D92D20] transition-colors py-1 px-2 rounded-lg hover:bg-[#F8FAFC]"
              >
                فتح لوحة التحكم
              </Link>
            </div>
          )}
        </div>
      )}

      <PrimaryDevicePromptModal
        isOpen={showPrimaryModal}
        isLoading={isLoading}
        titleId="primary-device-title"
        onConfirm={handleConfirmPrimary}
      />
    </AuthSplitShell>
  )
}
