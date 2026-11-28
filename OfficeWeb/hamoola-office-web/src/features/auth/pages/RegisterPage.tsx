import React, { useState, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../core/auth/AuthContext'
import { useI18n } from '../../../core/i18n'
import { apiClient, ApiClientError } from '../../../core/api/apiClient'
import type {
  RegistrationPhoneValidationResponse,
  StartRegistrationRequest,
  StartRegistrationResponse,
  RegistrationPhoneOperationResponse,
  CompleteRegistrationResponse,
} from '../../../core/api/types'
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
  Phone,
  User,
  Lock,
  KeyRound,
  Check,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  Building2,
  Truck,
} from 'lucide-react'

type RegisterStep = 'INFO' | 'OTP' | 'PASSWORD' | 'DEVICE_OTP'

export const RegisterPage: React.FC = () => {
  const {
    login,
    verifyDeviceChallenge,
    resendDeviceChallenge,
    setPrimaryDevice,
    refreshCurrentUser,
    registrationSession,
    saveRegistrationSession,
    clearRegistrationSession,
  } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()
  const location = useLocation()

  const steps: { key: RegisterStep; num: number; label: string }[] = [
    { key: 'INFO', num: 1, label: t('auth.register.steps.info') },
    { key: 'OTP', num: 2, label: t('auth.register.steps.otp') },
    { key: 'PASSWORD', num: 3, label: t('auth.register.steps.password') },
  ]

  const [selectedEntity, setSelectedEntity] = useState<EntityKind>(() => {
    if (registrationSession?.accountType) {
      return registrationSession.accountType
    }
    return getInitialSelectedEntityKind(location.search)
  })

  // Step state
  const [step, setStep] = useState<RegisterStep>(() => {
    return registrationSession?.registrationBindingId ? 'OTP' : 'INFO'
  })

  // Form State
  const [fullName, setFullName] = useState(registrationSession?.fullName || '')
  const [phoneNumber, setPhoneNumber] = useState(registrationSession?.phoneNumber || '')
  const [termsAccepted, setTermsAccepted] = useState(true)
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Post-registration device verification state
  const [deviceChallengeId, setDeviceChallengeId] = useState<string | null>(null)
  const [deviceOtp, setDeviceOtp] = useState('')
  const [deviceResendCooldown, setDeviceResendCooldown] = useState(60)
  const [showPrimaryModal, setShowPrimaryModal] = useState(false)
  const [verifiedDeviceId, setVerifiedDeviceId] = useState<string | null>(null)
  const [completedPhone, setCompletedPhone] = useState('')

  // Loading & error
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Resend OTP countdown
  const [resendCooldown, setResendCooldown] = useState(0)

  const theme = getEntityTheme(selectedEntity)
  const EntityIcon = selectedEntity === 'TransportCompany' ? Truck : Building2

  const handleEntityChange = (next: EntityKind) => {
    setSelectedEntity(next)
    saveSelectedEntityKind(next)
    setError(null)
  }

  useEffect(() => {
    let timer: number
    if (resendCooldown > 0) {
      timer = window.setInterval(() => setResendCooldown((prev) => prev - 1), 1000)
    }
    return () => clearInterval(timer)
  }, [resendCooldown])

  useEffect(() => {
    let timer: number
    if (step === 'DEVICE_OTP' && deviceResendCooldown > 0) {
      timer = window.setInterval(() => setDeviceResendCooldown((prev) => prev - 1), 1000)
    }
    return () => clearInterval(timer)
  }, [step, deviceResendCooldown])

  // Step 1: Start Registration
  const handleStartRegistration = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!fullName.trim()) {
      setError(
        selectedEntity === 'TransportCompany'
          ? 'أدخل الاسم الكامل لمالك أو ممثل الشركة.'
          : t('auth.register.errors.fullNameRequired')
      )
      return
    }

    if (!phoneNumber.trim()) {
      setError(t('auth.register.errors.phoneRequired'))
      return
    }

    if (!termsAccepted) {
      setError(t('auth.register.errors.termsRequired'))
      return
    }

    setIsLoading(true)
    try {
      const validateRes = await apiClient.post<RegistrationPhoneValidationResponse>(
        '/api/user-management/registrations/phone/validate',
        { phoneNumber: phoneNumber.trim() },
        { skipAuth: true }
      )

      if (!validateRes.isValid) {
        throw new Error(t('auth.register.errors.phoneInvalid'))
      }

      if (!validateRes.isAvailable) {
        throw new Error(t('auth.register.errors.phoneUnavailable'))
      }

      const startPayload: StartRegistrationRequest = {
        idempotencyKey: crypto.randomUUID(),
        accountType: selectedEntity,
        requesterProfileType: null,
        fullName: fullName.trim(),
        phoneNumber: validateRes.phoneNumberE164 || phoneNumber.trim(),
        termsAccepted: true,
        termsVersion: 'local-test-v1',
      }

      const startRes = await apiClient.post<StartRegistrationResponse>(
        '/api/user-management/registrations',
        startPayload,
        { skipAuth: true }
      )

      saveRegistrationSession({
        registrationBindingId: startRes.registrationBindingId,
        registrationAccessToken: startRes.registrationAccessToken,
        maskedPhoneNumber: startRes.maskedPhoneNumber,
        fullName: fullName.trim(),
        phoneNumber: validateRes.phoneNumberE164 || phoneNumber.trim(),
        accountType: selectedEntity,
        otpExpiresAtUtc: startRes.otpExpiresAtUtc,
        resendAvailableAtUtc: startRes.resendAvailableAtUtc,
      })

      setResendCooldown(60)
      setStep('OTP')
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (
          selectedEntity === 'TransportCompany' &&
          (err.code === 'InvalidAccountType' ||
            err.message.toLowerCase().includes('accounttype') ||
            err.message.includes('نوع الحساب'))
        ) {
          setError(
            'نوع الحساب «شركة نقل» معتمد في الواجهة وفق DEC-COMP-01، لكن خادم التسجيل الحالي يقبل TransportOffice فقط حتى تحديث نموذج الخادم.'
          )
        } else {
          setError(err.message)
        }
      } else if (err instanceof Error) {
        setError(err.message)
      } else {
        setError(t('auth.register.errors.startFailed'))
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!registrationSession) {
      setError(t('auth.register.errors.sessionExpired'))
      setStep('INFO')
      return
    }

    if (!otp.trim() || otp.trim().length < 4) {
      setError(t('auth.register.errors.otpLength'))
      return
    }

    setIsLoading(true)
    try {
      await apiClient.post<RegistrationPhoneOperationResponse>(
        `/api/user-management/registrations/${registrationSession.registrationBindingId}/otp/verify`,
        { otp: otp.trim() },
        { registrationToken: registrationSession.registrationAccessToken }
      )

      setStep('PASSWORD')
    } catch (err: unknown) {
      if (err instanceof ApiClientError || err instanceof Error) {
        setError(err.message)
      } else {
        setError(t('auth.register.errors.otpInvalidOrExpired'))
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Resend OTP
  const handleResendOtp = async () => {
    if (!registrationSession || resendCooldown > 0 || isLoading) return
    setError(null)
    setIsLoading(true)
    try {
      await apiClient.post<RegistrationPhoneOperationResponse>(
        `/api/user-management/registrations/${registrationSession.registrationBindingId}/otp/resend`,
        {},
        { registrationToken: registrationSession.registrationAccessToken }
      )
      setResendCooldown(60)
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message)
      } else {
        setError(t('auth.register.errors.resendFailed'))
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Step 3: Complete Registration
  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!registrationSession) {
      setError(t('auth.register.errors.sessionExpired'))
      setStep('INFO')
      return
    }

    if (password.length < 8) {
      setError(t('auth.register.errors.passwordMinLength'))
      return
    }

    if (password !== confirmPassword) {
      setError(t('auth.register.errors.passwordMismatch'))
      return
    }

    setIsLoading(true)
    try {
      await apiClient.post<CompleteRegistrationResponse>(
        `/api/user-management/registrations/${registrationSession.registrationBindingId}/complete`,
        { password },
        { registrationToken: registrationSession.registrationAccessToken }
      )

      const registeredPhone = registrationSession.phoneNumber
      setCompletedPhone(registeredPhone)
      clearRegistrationSession()

      const loginResult = await login(registeredPhone, password)
      if (loginResult.requiresDeviceVerification && loginResult.challengeId) {
        setDeviceChallengeId(loginResult.challengeId)
        setDeviceResendCooldown(60)
        setStep('DEVICE_OTP')
      } else {
        navigate('/onboarding/complete-profile', { replace: true })
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError || err instanceof Error) {
        setError(err.message)
      } else {
        setError(t('auth.register.errors.completeFailed'))
      }
    } finally {
      setIsLoading(false)
    }
  }

  // Step 4 (Device OTP if untrusted browser)
  const handleVerifyDeviceOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!deviceChallengeId || deviceOtp.length !== 6 || isLoading) return
    setError(null)
    setIsLoading(true)

    try {
      const result = await verifyDeviceChallenge(deviceChallengeId, deviceOtp.trim())
      if (!result.succeeded) {
        setError(t('auth.register.errors.otpInvalidOrExpired'))
        return
      }

      if (result.isFirstDevice && result.deviceId) {
        setVerifiedDeviceId(result.deviceId)
        setShowPrimaryModal(true)
      } else {
        navigate('/onboarding/complete-profile', { replace: true })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('auth.register.errors.deviceOtpVerifyFailed')
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  const handleResendDeviceOtp = async () => {
    if (!deviceChallengeId || deviceResendCooldown > 0 || isLoading) return
    setError(null)
    setIsLoading(true)
    try {
      const success = await resendDeviceChallenge(deviceChallengeId)
      if (success) {
        setDeviceResendCooldown(60)
      } else {
        setError(t('auth.register.errors.deviceResendFailed'))
      }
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
      navigate('/onboarding/complete-profile', { replace: true })
    } finally {
      setIsLoading(false)
    }
  }

  const activeStepNumber =
    step === 'INFO' ? 1 : step === 'OTP' ? 2 : step === 'PASSWORD' ? 3 : 4

  return (
    <AuthSplitShell entityKind={selectedEntity}>
      {/* Heading */}
      <div className="mb-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h1 className="text-2xl font-extrabold text-[#0F172A] tracking-tight">
            {step === 'DEVICE_OTP'
              ? t('auth.register.deviceOtpTitle')
              : selectedEntity === 'TransportCompany'
              ? 'تسجيل شركة نقل جديدة'
              : t('auth.register.title')}
          </h1>

          {step !== 'INFO' && (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${theme.badgeClass}`}
            >
              <EntityIcon className="w-3.5 h-3.5" />
              <span>{theme.label}</span>
            </span>
          )}
        </div>

        <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
          {selectedEntity === 'TransportCompany'
            ? 'أنشئ حساب شركة النقل وأكمل التوثيق والتحقق عبر الهاتف.'
            : 'أنشئ حساب مكتب النقل وأكمل التحقق برمز OTP لإدارة حمولاتك.'}
        </p>

        {/* Clean 3-Step Indicator */}
        {step !== 'DEVICE_OTP' && (
          <ol aria-label={t('auth.register.stepsAriaLabel')} className="mt-5 flex items-center gap-2">
            {steps.map((s) => {
              const isDone = activeStepNumber > s.num
              const isCurrent = activeStepNumber === s.num
              return (
                <li
                  key={s.key}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`flex-1 flex items-center gap-1.5 py-2 px-2.5 rounded-xl border text-xs font-bold transition-colors ${
                    isCurrent
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                      : isDone
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] font-mono tabular-nums flex items-center justify-center shrink-0 ${
                      isCurrent
                        ? 'bg-[#D92D20] text-white'
                        : isDone
                        ? 'bg-[#10B981] text-white'
                        : 'bg-[#E2E8F0] text-[#475569]'
                    }`}
                  >
                    {isDone ? <Check className="w-3 h-3" /> : s.num}
                  </span>
                  <span className="truncate">{s.label}</span>
                </li>
              )
            })}
          </ol>
        )}
      </div>

      {/* Error Banner */}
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

      {/* STEP 1: Basic Info */}
      {step === 'INFO' && (
        <form onSubmit={handleStartRegistration} className="space-y-4">
          <EntityTypeSelector
            value={selectedEntity}
            onChange={handleEntityChange}
            disabled={isLoading}
          />

          <HamoolaInput
            id="reg-fullname"
            label={
              selectedEntity === 'TransportCompany'
                ? 'الاسم الكامل لمالك / ممثل الشركة'
                : t('auth.register.step1.fullNameLabel')
            }
            autoComplete="name"
            required
            placeholder={t('auth.register.step1.fullNamePlaceholder')}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            rightIcon={<User className="w-4 h-4" />}
          />

          <HamoolaInput
            id="reg-phone"
            label={t('auth.register.step1.phoneLabel')}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            placeholder={t('auth.register.step1.phonePlaceholder')}
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            rightIcon={<Phone className="w-4 h-4" />}
            dir="ltr"
            className="text-left font-mono tabular-nums"
          />

          <div className="flex items-center gap-2.5 pt-1">
            <input
              id="terms"
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#D92D20] focus:ring-[#D92D20] cursor-pointer shrink-0"
            />
            <label htmlFor="terms" className="text-xs text-[#475569] select-none cursor-pointer">
              {t('auth.register.step1.termsLabel')}
            </label>
          </div>

          <div className="pt-2">
            <HamoolaButton type="submit" variant="primary" className="w-full" isLoading={isLoading}>
              {t('auth.register.step1.submit')}
            </HamoolaButton>
          </div>
        </form>
      )}

      {/* STEP 2: Registration OTP */}
      {step === 'OTP' && (
        <form onSubmit={handleVerifyOtp} className="space-y-5">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">{t('auth.register.step2.heading')}</h2>
            <p className="mt-1.5 text-xs text-[#475569] flex items-center gap-1.5 flex-wrap">
              <span>{t('auth.register.step2.sentToPrefix')}</span>
              <span dir="ltr" className="font-mono font-bold text-[#0F172A] tabular-nums">
                {registrationSession?.maskedPhoneNumber || phoneNumber}
              </span>
            </p>
          </div>

          <HamoolaInput
            id="reg-otp"
            label={t('auth.register.step2.otpLabel')}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            placeholder={t('auth.register.step2.otpPlaceholder')}
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
            rightIcon={<KeyRound className="w-4 h-4" />}
            dir="ltr"
            className="text-center text-xl font-mono tabular-nums tracking-[0.45em] font-bold"
            autoFocus
          />

          <HamoolaButton type="submit" variant="primary" className="w-full" isLoading={isLoading}>
            {t('auth.register.step2.submit')}
          </HamoolaButton>

          <div className="flex items-center justify-between text-xs pt-1">
            <button
              type="button"
              onClick={() => {
                setStep('INFO')
                setError(null)
              }}
              className="min-h-[44px] inline-flex items-center gap-1 text-[#475569] hover:text-[#0F172A] font-medium cursor-pointer px-1"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>{t('auth.register.step2.editPhone')}</span>
            </button>

            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resendCooldown > 0 || isLoading}
              className="min-h-[44px] inline-flex items-center font-bold text-[#D92D20] disabled:text-[#94A3B8] disabled:cursor-not-allowed hover:text-[#B91C1C] cursor-pointer px-1 tabular-nums"
            >
              {resendCooldown > 0
                ? t('auth.register.step2.resendCooldown', { seconds: resendCooldown })
                : t('auth.register.step2.resend')}
            </button>
          </div>
        </form>
      )}

      {/* STEP 3: Set Password */}
      {step === 'PASSWORD' && (
        <form onSubmit={handleCompleteRegistration} className="space-y-4">
          <h2 className="text-sm font-bold text-[#0F172A]">{t('auth.register.step3.heading')}</h2>

          <HamoolaInput
            id="reg-password"
            label={t('auth.register.step3.passwordLabel')}
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            placeholder={t('auth.register.step3.passwordPlaceholder')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            rightIcon={<Lock className="w-4 h-4" />}
            dir="ltr"
            className="text-left"
            helperText={t('auth.register.step3.passwordHelper')}
            leftAction={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t('auth.register.step3.hidePassword') : t('auth.register.step3.showPassword')}
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          <HamoolaInput
            id="reg-confirm-password"
            label={t('auth.register.step3.confirmPasswordLabel')}
            type={showConfirmPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            placeholder={t('auth.register.step3.passwordPlaceholder')}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            rightIcon={<Check className="w-4 h-4" />}
            dir="ltr"
            className="text-left"
            leftAction={
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? t('auth.register.step3.hideConfirmPassword')
                    : t('auth.register.step3.showConfirmPassword')
                }
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          <div className="pt-2">
            <HamoolaButton type="submit" variant="primary" className="w-full" isLoading={isLoading}>
              {t('auth.register.step3.submit')}
            </HamoolaButton>
          </div>
        </form>
      )}

      {/* STEP 4: Trust New Browser Challenge (after registration completion) */}
      {step === 'DEVICE_OTP' && (
        <form onSubmit={handleVerifyDeviceOtp} className="space-y-5">
          <p className="text-xs text-[#475569] flex items-center gap-1.5 flex-wrap">
            <span>{t('auth.register.step4.promptPrefix')}</span>
            <span dir="ltr" className="font-mono font-bold text-[#0F172A] tabular-nums">
              {completedPhone}
            </span>
          </p>

          <div className="relative flex items-center">
            <ShieldCheck className="w-4 h-4 text-[#D92D20] absolute right-3.5 pointer-events-none" />
            <input
              id="reg-device-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              autoFocus
              dir="ltr"
              placeholder={t('auth.register.step4.otpPlaceholder')}
              value={deviceOtp}
              onChange={(e) => setDeviceOtp(e.target.value.replace(/\D/g, ''))}
              className="w-full min-h-[48px] text-center text-2xl font-mono tabular-nums tracking-[0.45em] font-bold px-10 py-2 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#D92D20]/20 focus:border-[#D92D20] transition-all"
            />
          </div>

          <HamoolaButton
            type="submit"
            variant="primary"
            className="w-full"
            isLoading={isLoading}
            disabled={deviceOtp.length !== 6}
          >
            {t('auth.register.step4.submit')}
          </HamoolaButton>

          <div className="flex items-center justify-between text-xs pt-1">
            <Link
              to={buildAuthRouteWithEntity('/auth/login', selectedEntity)}
              className="min-h-[44px] inline-flex items-center gap-1 text-[#475569] hover:text-[#0F172A] font-medium px-1"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>{t('auth.register.step4.backToLogin')}</span>
            </Link>

            <button
              type="button"
              onClick={handleResendDeviceOtp}
              disabled={deviceResendCooldown > 0 || isLoading}
              className="min-h-[44px] inline-flex items-center font-bold text-[#D92D20] disabled:text-[#94A3B8] disabled:cursor-not-allowed hover:text-[#B91C1C] cursor-pointer px-1 tabular-nums"
            >
              {deviceResendCooldown > 0
                ? t('auth.register.step4.resendCooldown', { seconds: deviceResendCooldown })
                : t('auth.register.step4.resend')}
            </button>
          </div>
        </form>
      )}

      {step !== 'DEVICE_OTP' && (
        <div className="mt-7 pt-5 border-t border-[#E2E8F0] text-center">
          <p className="text-xs text-[#475569]">
            {t('auth.register.haveAccountPrompt')}{' '}
            <Link
              to={buildAuthRouteWithEntity('/auth/login', selectedEntity)}
              className="inline-flex items-center min-h-[44px] px-1 font-bold text-[#D92D20] hover:text-[#B91C1C] transition-colors"
            >
              {t('auth.register.loginLink')}
            </Link>
          </p>
        </div>
      )}

      <PrimaryDevicePromptModal
        isOpen={showPrimaryModal}
        isLoading={isLoading}
        titleId="reg-primary-device-title"
        onConfirm={handleConfirmPrimary}
      />
    </AuthSplitShell>
  )
}
