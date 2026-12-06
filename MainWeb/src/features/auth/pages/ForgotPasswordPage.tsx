import React, { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, KeyRound, Lock, Phone } from 'lucide-react'
import {
  evaluatePasswordStrength,
  localizeApiError,
  normalizePhoneInput,
} from '@hamoola/web-core'
import { Button, Card, Input, cn } from '@hamoola/web-ui'
import { useMainAuth } from '../../../core/auth/MainAuthContext'
import { AuthSplitShell } from '../components/AuthSplitShell'

type RecoveryStep = 'PHONE' | 'OTP' | 'RESET'

export const ForgotPasswordPage: React.FC = () => {
  const { startPasswordRecovery, verifyPasswordRecoveryOtp, completePasswordRecovery } =
    useMainAuth()
  const navigate = useNavigate()

  const [step, setStep] = useState<RecoveryStep>('PHONE')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [recoveryRequestId, setRecoveryRequestId] = useState('')
  const [otp, setOtp] = useState('')
  const [recoveryToken, setRecoveryToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const pwdStrength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword])

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const normalized = normalizePhoneInput(phoneNumber)
    if (!normalized) {
      setError('يرجى إدخال رقم الجوال.')
      return
    }
    setIsSubmitting(true)
    try {
      const res = await startPasswordRecovery(normalized)
      setRecoveryRequestId(res.recoveryRequestId)
      setStep('OTP')
    } catch (err) {
      setError(localizeApiError(err, 'تعذر بدء استعادة كلمة المرور.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!otp.trim()) {
      setError('يرجى إدخال رمز التحقق.')
      return
    }
    setIsSubmitting(true)
    try {
      const res = await verifyPasswordRecoveryOtp(recoveryRequestId, otp.trim())
      setRecoveryToken(res.recoveryToken)
      setStep('RESET')
    } catch (err) {
      setError(localizeApiError(err, 'رمز التحقق غير صحيح أو منتهي الصلاحية.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!pwdStrength.isValid) {
      setError('كلمة المرور الجديدة لا تستوفي متطلبات الأمان.')
      return
    }
    if (newPassword !== confirmNewPassword) {
      setError('كلمتا المرور غير متطابقتين.')
      return
    }
    setIsSubmitting(true)
    try {
      await completePasswordRecovery(recoveryToken, newPassword, confirmNewPassword)
      setSuccessMsg('تم تحديث كلمة المرور بنجاح. جاري تحويلك لصفحة الدخول...')
      window.setTimeout(() => {
        navigate('/auth/login', { replace: true })
      }, 1500)
    } catch (err) {
      setError(localizeApiError(err, 'تعذر تعيين كلمة المرور الجديدة.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthSplitShell mode="shipper">
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black text-[#0B1120]">استعادة كلمة المرور</h1>
          <p className="text-sm text-[#475569]">
            {step === 'PHONE'
              ? 'أدخل رقم الجوال المسجل لاستلام رمز التحقق.'
              : step === 'OTP'
              ? 'أدخل رمز التحقق المرسل إلى جوالك.'
              : 'أدخل كلمة المرور الجديدة وتأكيدها.'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 flex items-start gap-2.5 text-xs text-[#065F46]">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {step === 'PHONE' && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <Input
              label="رقم الجوال المسجل"
              name="phoneNumber"
              type="tel"
              dir="ltr"
              placeholder="+9665XXXXXXXX"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              rightIcon={<Phone className="w-4 h-4" />}
              required
            />
            <Button type="submit" variant="primary" size="lg" isLoading={isSubmitting} className="w-full">
              إرسال رمز التحقق
            </Button>
          </form>
        )}

        {step === 'OTP' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <Input
              label="رمز التحقق (OTP)"
              name="otp"
              type="text"
              dir="ltr"
              inputMode="numeric"
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              rightIcon={<KeyRound className="w-4 h-4" />}
              required
            />
            <Button type="submit" variant="primary" size="lg" isLoading={isSubmitting} className="w-full">
              تأكيد الرمز
            </Button>
          </form>
        )}

        {step === 'RESET' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <Input
              label="كلمة المرور الجديدة"
              name="newPassword"
              type="password"
              dir="ltr"
              placeholder="••••••••"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              rightIcon={<Lock className="w-4 h-4" />}
              required
            />
            <Input
              label="تأكيد كلمة المرور الجديدة"
              name="confirmNewPassword"
              type="password"
              dir="ltr"
              placeholder="••••••••"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              rightIcon={<Lock className="w-4 h-4" />}
              required
            />

            <Card variant="subtle" className="p-3.5 space-y-1.5 text-xs">
              {[
                { ok: pwdStrength.minLength, text: '8 أحرف على الأقل' },
                { ok: pwdStrength.hasUpper && pwdStrength.hasLower, text: 'أحرف كبيرة وصغيرة' },
                { ok: pwdStrength.hasDigit && pwdStrength.hasSymbol, text: 'رقم ورمز خاص' },
              ].map((item) => (
                <div
                  key={item.text}
                  className={cn(
                    'flex items-center gap-2',
                    item.ok ? 'text-[#047857] font-semibold' : 'text-[#64748B]'
                  )}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.text}</span>
                </div>
              ))}
            </Card>

            <Button type="submit" variant="primary" size="lg" isLoading={isSubmitting} className="w-full">
              حفظ كلمة المرور الجديدة
            </Button>
          </form>
        )}

        <div className="pt-4 border-t border-[#E2E8F0] text-center text-xs">
          <Link to="/auth/login" className="font-bold text-[#475569] hover:text-[#0B1120]">
            العودة إلى صفحة تسجيل الدخول
          </Link>
        </div>
      </div>
    </AuthSplitShell>
  )
}
