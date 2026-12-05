import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../core/auth/AuthContext'
import { useI18n } from '../../../core/i18n'
import { HamoolaInput } from '../../../shared/components/HamoolaInput'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { AuthSplitShell } from '../components/AuthSplitShell'
import { buildAuthRouteWithEntity } from '../utils/entitySelection'
import type { EntityKind } from '../../dashboard/types/dashboard.types'
import { getEntityTheme } from '../../../shared/utils/entityTheme'
import { Lock, Phone, AlertCircle, Eye, EyeOff, Wrench } from 'lucide-react'

export const LoginPage: React.FC = () => {
  const { login } = useAuth()
  const { t } = useI18n()
  const navigate = useNavigate()

  const selectedEntity: EntityKind = 'TransportOffice'
  const [phoneNumber, setPhoneNumber] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const theme = getEntityTheme(selectedEntity)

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
      await login(phoneNumber.trim(), password)
      navigate('/', { replace: true })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('auth.login.errors.loginFailedFallback')
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDevOfficeFill = () => {
    setPhoneNumber('+967770000011')
    setPassword('Office@Dev2026!')
    setError(null)
  }

  return (
    <AuthSplitShell entityKind={selectedEntity}>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-[#0F172A] tracking-tight">دخول مكتب النقل</h1>
        <p className="mt-1.5 text-xs text-[#475569] leading-relaxed">
          الوصول إلى بوابة مكتب النقل وإدارة عملياتك اليومية.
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

      <form onSubmit={handleSubmit} className="space-y-4">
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

      <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex flex-col gap-2">
        <p className="text-xs text-[#475569] text-center">
          ليس لديك حساب؟{' '}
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
    </AuthSplitShell>
  )
}
