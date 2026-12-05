import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { localizeApiError } from '@hamoola/web-core'
import { AlertCircle, ArrowRight, Building2, Eye, EyeOff, KeyRound, Lock, Phone, User } from 'lucide-react'
import { Button, Input } from '@hamoola/web-ui'
import { useCommercialAuth } from '../state/CommercialAuthContext'

type Step = 'INFO' | 'OTP' | 'PASSWORD'

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate()
  const {
    validateRegistrationPhone,
    startRegistration,
    verifyRegistrationOtp,
    resendRegistrationOtp,
    completeRegistration,
    login,
    registrationSession,
    saveRegistrationSession,
    clearRegistrationSession,
  } = useCommercialAuth()

  const [step, setStep] = useState<Step>(() =>
    registrationSession?.registrationBindingId ? 'OTP' : 'INFO'
  )
  const [fullName, setFullName] = useState(registrationSession?.fullName || '')
  const [phoneNumber, setPhoneNumber] = useState(registrationSession?.phoneNumber || '')
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!fullName.trim() || !phoneNumber.trim()) {
      setError('أدخل الاسم ورقم الهاتف.')
      return
    }
    setIsLoading(true)
    try {
      const check = await validateRegistrationPhone(phoneNumber.trim())
      if (!check.isValid) throw new Error('رقم الهاتف غير صالح.')
      if (!check.isAvailable) throw new Error('رقم الهاتف مسجل مسبقاً.')
      const e164 = check.phoneNumberE164 || phoneNumber.trim()
      const res = await startRegistration({
        idempotencyKey: crypto.randomUUID(),
        accountType: 'CompanyMerchant',
        fullName: fullName.trim(),
        phoneNumber: e164,
        termsAccepted: true,
        termsVersion: 'local-test-v1',
      })
      saveRegistrationSession({
        registrationBindingId: res.registrationBindingId,
        registrationAccessToken: res.registrationAccessToken,
        maskedPhoneNumber: res.maskedPhoneNumber,
        fullName: fullName.trim(),
        phoneNumber: e164,
        otpExpiresAtUtc: res.otpExpiresAtUtc ?? null,
        resendAvailableAtUtc: res.resendAvailableAtUtc ?? null,
      })
      setCooldown(60)
      setStep('OTP')
    } catch (err) {
      setError(localizeApiError(err, 'تعذر بدء التسجيل.'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!registrationSession) {
      setStep('INFO')
      return
    }
    if (otp.trim().length < 4) {
      setError('أدخل رمز التحقق.')
      return
    }
    setIsLoading(true)
    try {
      await verifyRegistrationOtp(
        registrationSession.registrationBindingId,
        otp.trim(),
        registrationSession.registrationAccessToken
      )
      setStep('PASSWORD')
    } catch (err) {
      setError(localizeApiError(err, 'رمز التحقق غير صحيح.'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!registrationSession) {
      setStep('INFO')
      return
    }
    if (password.length < 8) {
      setError('كلمة المرور 8 أحرف على الأقل.')
      return
    }
    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.')
      return
    }
    setIsLoading(true)
    try {
      await completeRegistration(
        registrationSession.registrationBindingId,
        password,
        registrationSession.registrationAccessToken
      )
      const phone = registrationSession.phoneNumber
      clearRegistrationSession()
      await login(phone, password)
      navigate('/onboarding/welcome', { replace: true })
    } catch (err) {
      setError(localizeApiError(err, 'تعذر إكمال التسجيل.'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#047857] text-white flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-black text-[#0F172A]">حساب منشأة تجارية</h1>
            <p className="text-xs text-[#64748B]">إنشاء الحساب والتحقق بالهاتف</p>
          </div>
        </div>

        <ol className="flex items-center gap-2 text-xs font-bold">
          {[
            { k: 'INFO', n: 1, l: 'البيانات' },
            { k: 'OTP', n: 2, l: 'التحقق' },
            { k: 'PASSWORD', n: 3, l: 'كلمة المرور' },
          ].map((s) => {
            const active = s.k === step
            return (
              <li
                key={s.k}
                className={`flex-1 py-2 px-2.5 rounded-xl border text-center ${
                  active
                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B]'
                }`}
              >
                {s.n}. {s.l}
              </li>
            )
          })}
        </ol>

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-2 text-xs text-[#991B1B]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === 'INFO' && (
          <form onSubmit={handleStart} className="space-y-4">
            <Input
              label="اسم المفوض / المسؤول *"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              rightIcon={<User className="w-4 h-4" />}
              required
            />
            <Input
              label="رقم الهاتف *"
              type="tel"
              dir="ltr"
              className="text-left font-mono"
              placeholder="+967770000000"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              rightIcon={<Phone className="w-4 h-4" />}
              required
            />
            <Button type="submit" variant="emerald" className="w-full" isLoading={isLoading}>
              إرسال رمز التحقق
            </Button>
          </form>
        )}

        {step === 'OTP' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <p className="text-xs text-[#475569]">
              أدخل الرمز المرسل إلى{' '}
              <span dir="ltr" className="font-mono font-bold text-[#0F172A]">
                {registrationSession?.maskedPhoneNumber || phoneNumber}
              </span>
            </p>
            <Input
              label="رمز التحقق *"
              dir="ltr"
              inputMode="numeric"
              className="text-center font-mono tracking-[0.35em] font-bold"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              rightIcon={<KeyRound className="w-4 h-4" />}
              maxLength={6}
              required
            />
            <Button type="submit" variant="emerald" className="w-full" isLoading={isLoading}>
              تأكيد الرمز
            </Button>
            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => setStep('INFO')}
                className="inline-flex items-center gap-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>تعديل الرقم</span>
              </button>
              <button
                type="button"
                disabled={cooldown > 0 || isLoading}
                onClick={async () => {
                  if (!registrationSession) return
                  setIsLoading(true)
                  try {
                    await resendRegistrationOtp(
                      registrationSession.registrationBindingId,
                      registrationSession.registrationAccessToken
                    )
                    setCooldown(60)
                  } catch (err) {
                    setError(localizeApiError(err, 'تعذر إعادة الإرسال.'))
                  } finally {
                    setIsLoading(false)
                  }
                }}
                className="font-bold text-[#047857] disabled:text-[#94A3B8] cursor-pointer"
              >
                {cooldown > 0 ? `إعادة الإرسال (${cooldown})` : 'إعادة إرسال'}
              </button>
            </div>
          </form>
        )}

        {step === 'PASSWORD' && (
          <form onSubmit={handleComplete} className="space-y-4">
            <Input
              label="كلمة المرور *"
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              className="text-left"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              rightIcon={<Lock className="w-4 h-4" />}
              leftAction={
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="p-1 text-[#64748B] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
              required
            />
            <Input
              label="تأكيد كلمة المرور *"
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              className="text-left"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              rightIcon={<Lock className="w-4 h-4" />}
              required
            />
            <Button type="submit" variant="emerald" className="w-full" isLoading={isLoading}>
              إنشاء الحساب
            </Button>
          </form>
        )}

        <div className="pt-4 border-t border-[#E2E8F0] text-center text-xs text-[#475569]">
          لديك حساب؟{' '}
          <Link to="/auth/login" className="font-bold text-[#047857] hover:underline">
            تسجيل الدخول
          </Link>
        </div>
      </div>
    </div>
  )
}
