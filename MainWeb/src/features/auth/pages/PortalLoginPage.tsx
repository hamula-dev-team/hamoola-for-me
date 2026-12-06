import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  Lock,
  PackageCheck,
  Phone,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Truck,
  UserCheck,
} from 'lucide-react'
import { localizeApiError, normalizePhoneInput, type MockDemoPersonaKey } from '@hamoola/web-core'
import { Button, Card, Input } from '@hamoola/web-ui'
import { useMainAuth } from '../../../core/auth/MainAuthContext'
import { AuthSplitShell, type AuthPortalMode } from '../components/AuthSplitShell'

interface PortalLoginPageProps {
  mode: AuthPortalMode
}

export const PortalLoginPage: React.FC<PortalLoginPageProps> = ({ mode }) => {
  const {
    apiMode,
    user,
    isAuthenticated,
    blockedAccess,
    clearBlockedAccess,
    login,
    loginDemoPersona,
    redirectToAuthoritativePortal,
  } = useMainAuth()
  const navigate = useNavigate()

  const [phoneNumber, setPhoneNumber] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isAuthenticated && user) {
      redirectToAuthoritativePortal(user, navigate)
    }
  }, [isAuthenticated, user, redirectToAuthoritativePortal, navigate])

  const isPartner = mode === 'partner'
  const oppositeLoginPath = isPartner ? '/auth/login/shipper' : '/auth/login/partner'
  const registerPath = isPartner ? '/auth/register/partner' : '/auth/register/shipper'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    clearBlockedAccess()

    const normalized = normalizePhoneInput(phoneNumber)
    if (!normalized) {
      setError('يرجى إدخال رقم الجوال المسجل.')
      return
    }
    if (!password) {
      setError('يرجى إدخال كلمة المرور.')
      return
    }

    setIsSubmitting(true)
    try {
      const currentUser = await login(normalized, password, mode)
      redirectToAuthoritativePortal(currentUser, navigate)
    } catch (err) {
      setError(
        localizeApiError(err, 'تعذر تسجيل الدخول. يرجى التحقق من رقم الجوال وكلمة المرور.')
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDemoEnter = async (persona: MockDemoPersonaKey) => {
    setError(null)
    clearBlockedAccess()
    setIsSubmitting(true)
    try {
      const demoUser = await loginDemoPersona(persona)
      redirectToAuthoritativePortal(demoUser, navigate)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthSplitShell mode={mode}>
      <div className="space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black text-[#0B1120]">
            {isPartner ? 'دخول شريك النقل' : 'دخول الشاحن'}
          </h1>
          <p className="text-sm text-[#475569]">
            {isPartner
              ? 'أدخل رقم جوال حساب شريك النقل (شركة نقل أو مكتب نقل) وكلمة المرور.'
              : 'أدخل رقم جوال حساب الشاحن (العادي أو ذي الملف التجاري) وكلمة المرور للوصول لبوابة الشحن.'}
          </p>
        </div>

        {blockedAccess && (
          <Card variant="warning" className="p-5 space-y-3 border-[#F59E0B] bg-[#FFFBEB]">
            <div className="flex items-start gap-3">
              {blockedAccess.kind === 'mobile_only' ? (
                <Smartphone className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
              )}
              <div className="space-y-1.5 text-xs text-[#78350F] leading-relaxed">
                <p className="font-black text-sm text-[#92400E]">
                  {blockedAccess.kind === 'mobile_only'
                    ? 'هذا الحساب مخصص لتطبيق الهاتف فقط'
                    : blockedAccess.kind === 'admin'
                    ? 'هذا الحساب يتبع بوابة الإدارة المعزولة'
                    : 'نوع الحساب غير مصرح له بهذه البوابة'}
                </p>
                {blockedAccess.kind === 'mobile_only' ? (
                  <p>
                    تم التعرف على نوع حسابك (<span className="font-mono font-bold">{blockedAccess.accountType}</span>) وهو حساب مخصص لتطبيق الهاتف المحمول.
                  </p>
                ) : blockedAccess.kind === 'admin' ? (
                  <p>
                    حسابات الإدارة (<span className="font-mono font-bold">{blockedAccess.accountType}</span>) تدخل عبر رابط بوابة الإدارة المستقلة فقط.
                  </p>
                ) : (
                  <p>يرجى مراجعة الدعم الفني للتحقق من تفعيل دور الحساب على بوابة الويب.</p>
                )}
              </div>
            </div>
          </Card>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 flex items-start gap-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="رقم الجوال"
            name="phoneNumber"
            type="tel"
            dir="ltr"
            autoComplete="tel"
            placeholder="+96777XXXXXXX أو 77XXXXXXX"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            rightIcon={<Phone className="w-4 h-4" />}
            required
          />

          <Input
            label="كلمة المرور"
            name="password"
            type={showPassword ? 'text' : 'password'}
            dir="ltr"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            rightIcon={<Lock className="w-4 h-4" />}
            leftAction={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="text-[#64748B] hover:text-[#0B1120] p-1 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
            required
          />

          <div className="flex items-center justify-between text-xs pt-1">
            <Link to="/auth/forgot-password" className="font-bold text-[#D92D20] hover:underline">
              نسيت كلمة المرور؟
            </Link>
            <Link to="/auth/login" className="font-semibold text-[#475569] hover:text-[#0B1120]">
              تغيير نوع الحساب
            </Link>
          </div>

          <Button
            type="submit"
            variant={isPartner ? 'emerald' : 'primary'}
            size="lg"
            isLoading={isSubmitting}
            loadingLabel="جاري التحقق والتوجيه..."
            className="w-full"
            leftIcon={<UserCheck className="w-4 h-4" />}
          >
            تسجيل الدخول والمتابعة
          </Button>
        </form>

        {apiMode === 'mock' && (
          <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-black text-[#0F172A]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                <span>حسابات تجريبية جاهزة للمعاينة</span>
              </span>
              <span className="font-normal text-[#64748B]">انقر للدخول المباشر</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {isPartner ? (
                <>
                  <button
                    type="button"
                    onClick={() => void handleDemoEnter('partner_company')}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#A7F3D0] bg-white hover:bg-[#ECFDF5] px-3 py-2 text-right text-xs font-bold text-[#047857] cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>شركة نقل</span>
                    </span>
                    <span dir="ltr" className="text-[10px] font-mono text-[#64748B]">+967773334455</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDemoEnter('partner_office')}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] bg-white hover:bg-[#EFF6FF] px-3 py-2 text-right text-xs font-bold text-[#1D4ED8] cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 shrink-0" />
                      <span>مكتب نقل</span>
                    </span>
                    <span dir="ltr" className="text-[10px] font-mono text-[#64748B]">+967774445566</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleDemoEnter('shipper_regular')}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-slate-100 px-3 py-2 text-right text-xs font-bold text-[#0F172A] cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <PackageCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>شاحن عادي</span>
                    </span>
                    <span dir="ltr" className="text-[10px] font-mono text-[#64748B]">+967771112233</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDemoEnter('shipper_commercial')}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#BFDBFE] bg-white hover:bg-[#EFF6FF] px-3 py-2 text-right text-xs font-bold text-[#1D4ED8] cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>شاحن تجاري</span>
                    </span>
                    <span dir="ltr" className="text-[10px] font-mono text-[#64748B]">+967772223344</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5 text-xs text-[#475569]">
          <div className="flex items-center justify-between">
            <span>مستخدم جديد على المنصة؟</span>
            <Link to={registerPath} className="font-extrabold text-[#D92D20] hover:underline">
              إنشاء حساب {isPartner ? 'شريك نقل' : 'شاحن'}
            </Link>
          </div>
          <div className="flex items-center justify-between">
            <span>{isPartner ? 'تبحث عن شحن بضائعك؟' : 'تملك أسطولاً أو مكتب نقل؟'}</span>
            <Link to={oppositeLoginPath} className="font-bold text-[#0B1120] hover:underline">
              {isPartner ? 'الانتقال لدخول الشاحن' : 'الانتقال لدخول شريك النقل'}
            </Link>
          </div>
        </div>
      </div>
    </AuthSplitShell>
  )
}
