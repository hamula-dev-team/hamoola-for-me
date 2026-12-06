import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  PackageCheck,
  Phone,
  RefreshCw,
  Truck,
  User,
  UserPlus,
} from 'lucide-react'
import {
  evaluatePasswordStrength,
  isValidInternationalPhone,
  localizeApiError,
  normalizePhoneInput,
  type BusinessShipperKind,
  type TransportPartnerType,
} from '@hamoola/web-core'
import { Button, Card, Input, cn } from '@hamoola/web-ui'
import { useMainAuth } from '../../../core/auth/MainAuthContext'
import { AuthSplitShell } from '../components/AuthSplitShell'

type RegisterStep = 'INFO' | 'OTP' | 'PASSWORD'
type RegisterAccountType = 'Shipper' | 'TransportPartner'

interface RegisterPageProps {
  defaultAccountType?: RegisterAccountType
}

export const RegisterPage: React.FC<RegisterPageProps> = ({
  defaultAccountType = 'Shipper',
}) => {
  const {
    apiMode,
    validateRegistrationPhone,
    startRegistration,
    verifyRegistrationOtp,
    resendRegistrationOtp,
    completeRegistration,
    login,
    setTransportPartnerType,
    initializeBusinessShipperKind,
    redirectToAuthoritativePortal,
    registrationSession,
    saveRegistrationSession,
    clearRegistrationSession,
  } = useMainAuth()
  const navigate = useNavigate()

  const [step, setStep] = useState<RegisterStep>(() =>
    registrationSession ? 'OTP' : 'INFO'
  )
  const [accountType, setAccountType] = useState<RegisterAccountType>(
    registrationSession?.accountType || defaultAccountType
  )
  const [wantsCommercialUpgrade, setWantsCommercialUpgrade] = useState<boolean>(
    registrationSession?.wantsCommercialUpgrade ?? false
  )
  const [shipperKind, setShipperKind] = useState<BusinessShipperKind>(
    registrationSession?.shipperKind || 'Individual'
  )
  const [partnerType, setPartnerType] = useState<TransportPartnerType>(
    registrationSession?.partnerType || 'Company'
  )
  const [establishmentName, setEstablishmentName] = useState('')
  const [fullName, setFullName] = useState(registrationSession?.fullName || '')
  const [phoneNumber, setPhoneNumber] = useState(registrationSession?.phoneNumber || '')
  const [termsAccepted, setTermsAccepted] = useState(true)

  const [otp, setOtp] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!registrationSession) {
      setAccountType(defaultAccountType)
    }
  }, [defaultAccountType, registrationSession])

  useEffect(() => {
    if (resendCooldown <= 0) return
    const id = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(id)
  }, [resendCooldown])

  const pwdStrength = useMemo(() => evaluatePasswordStrength(password), [password])
  const modeForShell = accountType === 'TransportPartner' ? 'partner' : 'shipper'

  const handleStartRegistration = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const trimmedName = fullName.trim()
    const normalizedPhone = normalizePhoneInput(phoneNumber)

    if (trimmedName.length < 3) {
      setError('يرجى إدخال الاسم الكامل (3 أحرف على الأقل).')
      return
    }
    if (!isValidInternationalPhone(normalizedPhone)) {
      setError('يرجى إدخال رقم جوال دولي أو محلي صحيح.')
      return
    }
    if (
      accountType === 'Shipper' &&
      wantsCommercialUpgrade &&
      shipperKind === 'Establishment' &&
      establishmentName.trim().length < 2
    ) {
      setError('يرجى إدخال اسم المنشأة التجارية.')
      return
    }
    if (!termsAccepted) {
      setError('يجب الموافقة على الشروط والأحكام للمتابعة.')
      return
    }

    setIsSubmitting(true)
    try {
      const check = await validateRegistrationPhone(normalizedPhone)
      if (!check.isValid) {
        setError('صيغة رقم الجوال غير مقبولة من النظام.')
        return
      }
      if (!check.isAvailable) {
        setError('رقم الجوال مسجل مسبقاً. يمكنك تسجيل الدخول أو استعادة كلمة المرور.')
        return
      }

      const started = await startRegistration({
        idempotencyKey: crypto.randomUUID(),
        accountType,
        fullName: trimmedName,
        phoneNumber: check.phoneNumberE164 || normalizedPhone,
        termsAccepted: true,
        termsVersion: '2026.1',
      })

      saveRegistrationSession({
        registrationBindingId: started.registrationBindingId,
        registrationAccessToken: started.registrationAccessToken,
        maskedPhoneNumber: started.maskedPhoneNumber,
        fullName: trimmedName,
        phoneNumber: check.phoneNumberE164 || normalizedPhone,
        accountType,
        partnerType: accountType === 'TransportPartner' ? partnerType : undefined,
        shipperKind: accountType === 'Shipper' && wantsCommercialUpgrade ? shipperKind : undefined,
        wantsCommercialUpgrade: accountType === 'Shipper' ? wantsCommercialUpgrade : undefined,
        otpExpiresAtUtc: started.otpExpiresAtUtc ?? null,
        resendAvailableAtUtc: started.resendAvailableAtUtc ?? null,
      })

      setResendCooldown(45)
      setStep('OTP')
    } catch (err) {
      setError(localizeApiError(err, 'تعذر بدء عملية التسجيل. حاول مرة أخرى.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!registrationSession) return
    setError(null)

    const cleanOtp = otp.trim()
    if (cleanOtp.length < 4) {
      setError('يرجى إدخال رمز التحقق المرسل إلى جوالك.')
      return
    }

    setIsSubmitting(true)
    try {
      await verifyRegistrationOtp(
        registrationSession.registrationBindingId,
        cleanOtp,
        registrationSession.registrationAccessToken
      )
      setStep('PASSWORD')
    } catch (err) {
      setError(localizeApiError(err, 'رمز التحقق غير صحيح أو منتهي الصلاحية.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResendOtp = async () => {
    if (!registrationSession || resendCooldown > 0) return
    setError(null)
    try {
      await resendRegistrationOtp(
        registrationSession.registrationBindingId,
        registrationSession.registrationAccessToken
      )
      setResendCooldown(45)
    } catch (err) {
      setError(localizeApiError(err, 'تعذر إعادة إرسال رمز التحقق حالياً.'))
    }
  }

  const handleCompletePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!registrationSession) return
    setError(null)

    if (!pwdStrength.isValid) {
      setError('كلمة المرور لا تستوفي متطلبات الأمان المطلوبة.')
      return
    }
    if (password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.')
      return
    }

    setIsSubmitting(true)
    try {
      await completeRegistration(
        registrationSession.registrationBindingId,
        password,
        registrationSession.registrationAccessToken
      )

      const loggedInUser = await login(
        registrationSession.phoneNumber,
        password,
        registrationSession.accountType === 'TransportPartner' ? 'partner' : 'shipper'
      )

      if (registrationSession.accountType === 'TransportPartner' && registrationSession.partnerType) {
        try {
          await setTransportPartnerType(registrationSession.partnerType)
        } catch {
          // Onboarding wizard in PartnerWeb allows confirming PartnerType if deferred.
        }
      } else if (
        registrationSession.accountType === 'Shipper' &&
        registrationSession.wantsCommercialUpgrade &&
        registrationSession.shipperKind
      ) {
        try {
          await initializeBusinessShipperKind(
            registrationSession.shipperKind,
            establishmentName.trim() || null
          )
        } catch {
          // ShipperWeb onboarding also allows completing commercial profile later.
        }
      }

      clearRegistrationSession()
      redirectToAuthoritativePortal(loggedInUser, navigate)
    } catch (err) {
      setError(localizeApiError(err, 'تعذر إتمام تعيين كلمة المرور وتشغيل الحساب.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResetFlow = () => {
    clearRegistrationSession()
    setOtp('')
    setError(null)
    setStep('INFO')
  }

  return (
    <AuthSplitShell mode={modeForShell}>
      <div className="space-y-6">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#64748B]">
            <span>الخطوة {step === 'INFO' ? '1' : step === 'OTP' ? '2' : '3'} من 3</span>
            <span>إنشاء حساب منصة حمولة</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#0B1120]">
            {step === 'INFO'
              ? 'تسجيل حساب جديد'
              : step === 'OTP'
              ? 'التحقق من رقم الجوال'
              : 'تعيين كلمة المرور'}
          </h1>
          <p className="text-sm text-[#475569]">
            {step === 'INFO'
              ? 'اختر تصنيف الحساب وأكمل بيانات التسجيل الأساسية للبدء.'
              : step === 'OTP'
              ? `أدخل رمز التحقق المرسل إلى ${registrationSession?.maskedPhoneNumber || phoneNumber}.`
              : 'أنشئ كلمة مرور قوية لإكمال تفعيل حسابك والدخول لبوابتك.'}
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

        {step === 'INFO' && (
          <form onSubmit={handleStartRegistration} className="space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#334155]">نوع الحساب الرئيسي</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setAccountType('Shipper')}
                  className={cn(
                    'rounded-xl border-2 p-3 text-right transition-all cursor-pointer',
                    accountType === 'Shipper'
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]'
                  )}
                >
                  <PackageCheck className="w-4 h-4 mb-1.5" />
                  <div className="text-xs font-black">شاحن</div>
                  <div className="text-[11px] opacity-80">أفراد ومنشآت تجارية</div>
                </button>

                <button
                  type="button"
                  onClick={() => setAccountType('TransportPartner')}
                  className={cn(
                    'rounded-xl border-2 p-3 text-right transition-all cursor-pointer',
                    accountType === 'TransportPartner'
                      ? 'border-[#047857] bg-[#ECFDF5] text-[#047857]'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]'
                  )}
                >
                  <Truck className="w-4 h-4 mb-1.5" />
                  <div className="text-xs font-black">شريك نقل</div>
                  <div className="text-[11px] opacity-80">شركة أو مكتب نقل</div>
                </button>
              </div>
            </div>

            {accountType === 'Shipper' ? (
              <div className="space-y-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                <label className="flex items-center justify-between gap-2 text-xs font-bold text-[#334155] cursor-pointer">
                  <span>تفعيل الملف التجاري الآن (اختياري — يمكن ترقيته لاحقاً)</span>
                  <input
                    type="checkbox"
                    checked={wantsCommercialUpgrade}
                    onChange={(e) => setWantsCommercialUpgrade(e.target.checked)}
                    className="rounded border-[#CBD5E1] accent-[#1D4ED8]"
                  />
                </label>

                {wantsCommercialUpgrade ? (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setShipperKind('Individual')}
                        className={cn(
                          'rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer transition-colors',
                          shipperKind === 'Individual'
                            ? 'border-[#1D4ED8] bg-white text-[#1D4ED8] shadow-xs'
                            : 'border-[#E2E8F0] text-[#475569]'
                        )}
                      >
                        تاجر فرد
                      </button>
                      <button
                        type="button"
                        onClick={() => setShipperKind('Establishment')}
                        className={cn(
                          'rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer transition-colors',
                          shipperKind === 'Establishment'
                            ? 'border-[#1D4ED8] bg-white text-[#1D4ED8] shadow-xs'
                            : 'border-[#E2E8F0] text-[#475569]'
                        )}
                      >
                        منشأة / شركة
                      </button>
                    </div>

                    {shipperKind === 'Establishment' && (
                      <Input
                        label="اسم المنشأة التجارية"
                        name="establishmentName"
                        placeholder="مثال: شركة آفاق للتجارة والتوزيع"
                        value={establishmentName}
                        onChange={(e) => setEstablishmentName(e.target.value)}
                        rightIcon={<Building2 className="w-4 h-4" />}
                        required
                      />
                    )}
                  </>
                ) : (
                  <p className="text-[11px] text-[#64748B] leading-relaxed">
                    ستبدأ بحساب شاحن عادي فوراً، ويمكنك في أي وقت رفع بيانات الملف التجاري من داخل بوابة الشاحن لتفعيل المزايا التجارية وتخصيص الجمهور.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5">
                <label className="block text-xs font-bold text-[#334155]">
                  تصنيف شريك النقل
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPartnerType('Company')}
                    className={cn(
                      'rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer transition-colors',
                      partnerType === 'Company'
                        ? 'border-[#047857] bg-white text-[#047857] shadow-xs'
                        : 'border-[#E2E8F0] text-[#475569]'
                    )}
                  >
                    شركة نقل
                  </button>
                  <button
                    type="button"
                    onClick={() => setPartnerType('Office')}
                    className={cn(
                      'rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer transition-colors',
                      partnerType === 'Office'
                        ? 'border-[#047857] bg-white text-[#047857] shadow-xs'
                        : 'border-[#E2E8F0] text-[#475569]'
                    )}
                  >
                    مكتب نقل
                  </button>
                </div>
                <p className="text-[11px] text-[#64748B] leading-relaxed">
                  يعمل كلا التصنيفين من نفس بوابة شريك النقل الموحدة مع التراخيص الملائمة لكل نشاط.
                </p>
              </div>
            )}

            <Input
              label="الاسم الكامل للمفوض / صاحب الحساب"
              name="fullName"
              placeholder="الاسم الثلاثي"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              rightIcon={<User className="w-4 h-4" />}
              required
            />

            <Input
              label="رقم الجوال"
              name="phoneNumber"
              type="tel"
              dir="ltr"
              placeholder="+96777XXXXXXX"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              rightIcon={<Phone className="w-4 h-4" />}
              required
            />

            <label className="flex items-start gap-2.5 text-xs text-[#475569] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 rounded border-[#CBD5E1] accent-[#D92D20]"
              />
              <span>أوافق على شروط الاستخدام وسياسة الخصوصية لمنصة حمولة.</span>
            </label>

            <Button
              type="submit"
              variant={accountType === 'TransportPartner' ? 'emerald' : 'primary'}
              size="lg"
              isLoading={isSubmitting}
              className="w-full"
              leftIcon={<UserPlus className="w-4 h-4" />}
            >
              إرسال رمز التحقق والمتابعة
            </Button>
          </form>
        )}

        {step === 'OTP' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <Input
              label="رمز التحقق"
              name="otp"
              type="text"
              dir="ltr"
              inputMode="numeric"
              maxLength={8}
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              rightIcon={<KeyRound className="w-4 h-4" />}
              required
            />
            {apiMode === 'mock' && (
              <p className="text-[11px] text-[#047857] font-semibold">
                للمعاينة التجريبية: يمكنك إدخال أي رمز مكون من 4 أرقام مثل <span dir="ltr" className="font-mono">1234</span>.
              </p>
            )}

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resendCooldown > 0}
                className="inline-flex items-center gap-1.5 font-bold text-[#D92D20] disabled:text-[#94A3B8] cursor-pointer disabled:cursor-not-allowed"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {resendCooldown > 0
                    ? `إعادة الإرسال خلال ${resendCooldown} ثانية`
                    : 'إعادة إرسال الرمز'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleResetFlow}
                className="inline-flex items-center gap-1 text-[#475569] hover:text-[#0B1120] font-semibold cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>تعديل رقم الجوال</span>
              </button>
            </div>

            <Button
              type="submit"
              variant={accountType === 'TransportPartner' ? 'emerald' : 'primary'}
              size="lg"
              isLoading={isSubmitting}
              className="w-full"
            >
              تأكيد الرمز
            </Button>
          </form>
        )}

        {step === 'PASSWORD' && (
          <form onSubmit={handleCompletePassword} className="space-y-4">
            <Input
              label="كلمة المرور"
              name="password"
              type="password"
              dir="ltr"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              rightIcon={<Lock className="w-4 h-4" />}
              required
            />

            <Input
              label="تأكيد كلمة المرور"
              name="confirmPassword"
              type="password"
              dir="ltr"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              rightIcon={<Lock className="w-4 h-4" />}
              required
            />

            <Card variant="subtle" className="p-3.5 space-y-1.5 text-xs">
              <div className="font-bold text-[#0B1120] mb-1">متطلبات كلمة المرور:</div>
              {[
                { ok: pwdStrength.minLength, text: '8 أحرف على الأقل' },
                { ok: pwdStrength.hasUpper, text: 'حرف إنجليزي كبير (A-Z)' },
                { ok: pwdStrength.hasLower, text: 'حرف إنجليزي صغير (a-z)' },
                { ok: pwdStrength.hasDigit, text: 'رقم واحد على الأقل (0-9)' },
                { ok: pwdStrength.hasSymbol, text: 'رمز خاص مثل (!@#$%)' },
              ].map((rule) => (
                <div
                  key={rule.text}
                  className={cn(
                    'flex items-center gap-2',
                    rule.ok ? 'text-[#047857] font-semibold' : 'text-[#64748B]'
                  )}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{rule.text}</span>
                </div>
              ))}
            </Card>

            <Button
              type="submit"
              variant={accountType === 'TransportPartner' ? 'emerald' : 'primary'}
              size="lg"
              isLoading={isSubmitting}
              className="w-full"
            >
              إنشاء الحساب والدخول للبوابة
            </Button>
          </form>
        )}

        <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#475569]">
          <span>لديك حساب بالفعل؟</span>
          <Link to="/auth/login" className="font-extrabold text-[#D92D20] hover:underline">
            تسجيل الدخول الموحد
          </Link>
        </div>
      </div>
    </AuthSplitShell>
  )
}
