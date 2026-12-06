import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Building2, Eye, EyeOff, Lock, PackageCheck, Phone, Sparkles } from 'lucide-react'
import { PORTAL_THEME_PRESETS } from '@hamoola/tokens'
import { Button, Input } from '@hamoola/web-ui'
import { useCommercialAuth } from '../state/CommercialAuthContext'

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const { apiMode, login, loginDemoPersona } = useCommercialAuth()
  const theme = PORTAL_THEME_PRESETS.CompanyMerchant

  const [phoneNumber, setPhoneNumber] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!phoneNumber.trim() || !password) {
      setError('أدخل رقم الهاتف وكلمة المرور.')
      return
    }
    setIsLoading(true)
    try {
      await login(phoneNumber.trim(), password)
      navigate('/dashboard', { replace: true })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'بيانات الدخول غير صحيحة.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDemo = async (persona: 'shipper_regular' | 'shipper_commercial') => {
    setIsLoading(true)
    try {
      await loginDemoPersona(persona)
      navigate('/dashboard', { replace: true })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] grid grid-cols-1 lg:grid-cols-12">
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10 bg-white">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#047857] text-white flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <span className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${theme.badgeClass}`}>
                بوابة الشاحن الموحدة
              </span>
              <p className="text-xs font-bold text-[#64748B] mt-0.5">Shipper & Commercial Profile</p>
            </div>
          </div>

          <div>
            <h1 className="text-2xl font-black text-[#0F172A]">دخول الشاحن</h1>
            <p className="mt-1 text-xs text-[#64748B]">حساب موحد للشاحن العادي والملف التجاري المعتمد.</p>
          </div>

          {error && (
            <div role="alert" className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-2.5 text-xs text-[#991B1B]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#EF4444]" />
              <span className="font-semibold">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="shipper-phone"
              label="رقم الجوال *"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              className="text-left font-mono"
              placeholder="+966501112233"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              rightIcon={<Phone className="w-4 h-4" />}
              required
            />

            <div className="space-y-1.5">
              <Input
                id="shipper-password"
                label="كلمة المرور *"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                dir="ltr"
                className="text-left"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                rightIcon={<Lock className="w-4 h-4" />}
                required
                leftAction={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                }
              />
              <div className="flex justify-end">
                <Link to="/auth/forgot-password" className="text-xs font-bold text-[#047857] hover:underline">
                  نسيت كلمة المرور؟
                </Link>
              </div>
            </div>

            <Button type="submit" variant="emerald" className="w-full" isLoading={isLoading}>
              تسجيل الدخول
            </Button>
          </form>

          {apiMode === 'mock' && (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-black text-[#0F172A]">
                <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                <span>دخول سريع — Frontend Only Demo</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<PackageCheck className="w-3.5 h-3.5" />}
                  onClick={() => void handleDemo('shipper_regular')}
                >
                  شاحن عادي
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<Building2 className="w-3.5 h-3.5" />}
                  onClick={() => void handleDemo('shipper_commercial')}
                >
                  شاحن بملف تجاري
                </Button>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[#E2E8F0] space-y-2 text-center">
            <p className="text-xs text-[#475569]">
              مستخدم جديد؟{' '}
              <Link to="/auth/register" className="font-bold text-[#047857] hover:underline">
                إنشاء حساب شاحن
              </Link>
            </p>
          </div>
        </div>
      </div>

      <div className="hidden lg:flex lg:col-span-7 bg-[#0B1120] text-white p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#047857] flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
          <span className="text-lg font-black">حمولة — بوابة الشاحن الموحدة</span>
        </div>
        <div className="space-y-4 max-w-lg">
          <h2 className="text-3xl font-black leading-snug">
            إدارة الحمولات والضمان المالي والعروض في مسار واحد موحد
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            أنشئ مسوداتك بمرونة، أضف الأصناف وسياسات الوزن الدقيقة، قارن عروض الشركاء والسائقين، وأكّد الضمان المالي بشفافية حتى إثبات التسليم والتقييم.
          </p>
        </div>
        <div className="text-xs text-slate-400">
          متوافق مع وثيقة DEC-BE-001 المعتمدة • جاهز للربط المباشر بالباك إند
        </div>
      </div>
    </div>
  )
}
