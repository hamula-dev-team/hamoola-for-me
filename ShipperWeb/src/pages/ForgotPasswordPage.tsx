import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { localizeApiError } from '@hamoola/web-core'
import { AlertCircle, ArrowRight, KeyRound, Lock, Phone } from 'lucide-react'
import { Button, Input } from '@hamoola/web-ui'
import { useCommercialAuth } from '../state/CommercialAuthContext'

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate()
  const { startPasswordRecovery, verifyPasswordRecoveryOtp, completePasswordRecovery } =
    useCommercialAuth()

  const [step, setStep] = useState<'PHONE' | 'OTP' | 'RESET'>('PHONE')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [requestId, setRequestId] = useState('')
  const [otp, setOtp] = useState('')
  const [recoveryToken, setRecoveryToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)
    try {
      const res = await startPasswordRecovery(phoneNumber.trim())
      setRequestId(res.recoveryRequestId)
      setStep('OTP')
    } catch (err) {
      setError(localizeApiError(err, 'تعذر بدء الاستعادة.'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)
    try {
      const res = await verifyPasswordRecoveryOtp(requestId, otp.trim())
      setRecoveryToken(res.recoveryToken)
      setStep('RESET')
    } catch (err) {
      setError(localizeApiError(err, 'رمز التحقق غير صحيح.'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (newPassword !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.')
      return
    }
    setIsLoading(true)
    try {
      await completePasswordRecovery(recoveryToken, newPassword, confirmPassword)
      navigate('/auth/login', { replace: true })
    } catch (err) {
      setError(localizeApiError(err, 'تعذر تحديث كلمة المرور.'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="text-xl font-black text-[#0F172A]">استعادة كلمة المرور</h1>
          <p className="text-xs text-[#64748B] mt-1">تعيين كلمة مرور جديدة لحسابك</p>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-2 text-xs text-[#991B1B]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 'PHONE' && (
          <form onSubmit={handleStart} className="space-y-4">
            <Input
              label="رقم الهاتف *"
              type="tel"
              dir="ltr"
              className="text-left font-mono"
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
          <form onSubmit={handleVerify} className="space-y-4">
            <Input
              label="رمز التحقق *"
              dir="ltr"
              className="text-center font-mono tracking-[0.35em] font-bold"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              rightIcon={<KeyRound className="w-4 h-4" />}
              required
            />
            <Button type="submit" variant="emerald" className="w-full" isLoading={isLoading}>
              تحقق
            </Button>
          </form>
        )}

        {step === 'RESET' && (
          <form onSubmit={handleComplete} className="space-y-4">
            <Input
              label="كلمة المرور الجديدة *"
              type="password"
              dir="ltr"
              className="text-left"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              rightIcon={<Lock className="w-4 h-4" />}
              required
            />
            <Input
              label="تأكيد كلمة المرور *"
              type="password"
              dir="ltr"
              className="text-left"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              rightIcon={<Lock className="w-4 h-4" />}
              required
            />
            <Button type="submit" variant="emerald" className="w-full" isLoading={isLoading}>
              حفظ كلمة المرور
            </Button>
          </form>
        )}

        <div className="pt-4 border-t border-[#E2E8F0]">
          <Link to="/auth/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#64748B] hover:text-[#0F172A]">
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة لتسجيل الدخول</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
