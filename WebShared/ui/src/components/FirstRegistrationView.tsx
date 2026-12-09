import React, { useState } from 'react'
import { CheckSquare, ChevronRight, Loader2, MessageCircle, Phone, Square } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  normalizeFullName,
  normalizeYemeniPhone,
  validateFullName,
  validateYemeniPhone,
} from '../../../core/src/validation/validators'
import type { AuthSplitShellTheme } from './AuthSplitShell'

export type WebPrimaryIntent = 'Shipper' | 'TransportPartner'

export interface WebFirstRegistrationPayload {
  primaryIntent: WebPrimaryIntent
  fullName: string
  phoneNumber: string
  termsAccepted: true
  termsVersion: string
}

export interface FirstRegistrationViewProps {
  primaryIntent: WebPrimaryIntent
  theme: AuthSplitShellTheme
  fullName: string
  phoneNumber: string
  termsAccepted: boolean
  termsVersion?: string
  onFullNameChange: (value: string) => void
  onPhoneNumberChange: (value: string) => void
  onOpenTerms: () => void
  onNavigateToLogin: () => void
  onSubmit?: (payload: WebFirstRegistrationPayload) => Promise<void>
}

export const FirstRegistrationView: React.FC<FirstRegistrationViewProps> = ({
  primaryIntent,
  theme,
  fullName,
  phoneNumber,
  termsAccepted,
  termsVersion = 'v1',
  onFullNameChange,
  onPhoneNumberChange,
  onOpenTerms,
  onNavigateToLogin,
  onSubmit,
}) => {
  const { t } = useTranslation('auth')
  const [nameTouched, setNameTouched] = useState(false)
  const [phoneTouched, setPhoneTouched] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submissionError, setSubmissionError] = useState<string | null>(null)
  const [supportNotice, setSupportNotice] = useState<string | null>(null)

  const nameError = validateFullName(fullName)
  const phoneError = validateYemeniPhone(phoneNumber)
  const canSubmit = !isSubmitting && nameError === null && phoneError === null && termsAccepted

  const nameErrorText = !nameTouched
    ? null
    : nameError === 'required'
      ? t('validation.nameRequired')
      : nameError === 'tooShort'
        ? t('validation.nameTooShort')
        : nameError === 'tooLong'
          ? t('validation.nameTooLong')
          : nameError === 'invalidCharacters'
            ? t('validation.nameInvalidChars')
            : null

  const phoneErrorText = !phoneTouched
    ? null
    : phoneError === 'required'
      ? t('validation.yePhoneRequired')
      : phoneError === 'invalidFormat'
        ? t('validation.yePhoneInvalid')
        : null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setNameTouched(true)
    setPhoneTouched(true)
    setSubmissionError(null)

    if (nameError !== null || phoneError !== null || !termsAccepted) {
      return
    }

    if (!onSubmit) {
      setSubmissionError(t('registration.submissionUnavailable'))
      return
    }

    setIsSubmitting(true)
    try {
      await onSubmit({
        primaryIntent,
        fullName: normalizeFullName(fullName),
        phoneNumber: normalizeYemeniPhone(phoneNumber),
        termsAccepted: true,
        termsVersion,
      })
    } catch (err) {
      setSubmissionError(
        err instanceof Error ? err.message : t('errors.unexpectedError')
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {/* 1 & 2. Welcome & Screen Titles */}
      <div className="space-y-1.5">
        <h1
          className="text-xl sm:text-2xl font-extrabold"
          style={{ color: theme.primaryColor }}
        >
          {t('registration.welcomeTitle')}
        </h1>
        <p className="text-sm sm:text-base font-semibold text-[#0F172A]">
          {t('registration.screenTitle')}
        </p>
      </div>

      {/* 3. Full Name (Placeholder inside field) */}
      <div>
        <input
          type="text"
          name="fullName"
          aria-label={t('registration.fullNamePlaceholder')}
          placeholder={t('registration.fullNamePlaceholder')}
          value={fullName}
          onChange={(e) => {
            setNameTouched(true)
            setSubmissionError(null)
            onFullNameChange(e.target.value)
          }}
          style={{
            borderColor: nameErrorText ? '#EF4444' : '#CBD5E1',
            outlineColor: theme.primaryColor,
          }}
          className="w-full min-h-[48px] rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder-[#64748B] transition-colors focus:outline-2"
        />
        {nameErrorText && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-[#EF4444]">
            {nameErrorText}
          </p>
        )}
      </div>

      {/* 4. Phone Number + Yemen (+967) selector (always LTR) */}
      <div>
        <div className="flex items-start gap-2.5">
          <input
            type="tel"
            name="phoneNumber"
            dir="ltr"
            aria-label={t('registration.phonePlaceholder')}
            placeholder={t('registration.phonePlaceholder')}
            value={phoneNumber}
            onChange={(e) => {
              setPhoneTouched(true)
              setSubmissionError(null)
              onPhoneNumberChange(e.target.value)
            }}
            style={{
              borderColor: phoneErrorText ? '#EF4444' : '#CBD5E1',
              outlineColor: theme.primaryColor,
            }}
            className="flex-1 min-w-0 min-h-[48px] rounded-xl border bg-white px-3.5 py-2.5 text-sm font-mono text-[#0F172A] placeholder-[#64748B] transition-colors focus:outline-2"
          />
          <div
            dir="ltr"
            aria-label={`${t('registration.countryYemen')} +967`}
            className="min-h-[48px] shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#0F172A]"
          >
            <span aria-hidden="true">🇾🇪</span>
            <span>{t('registration.countryYemen')}</span>
            <span className="font-mono">+967</span>
          </div>
        </div>
        {phoneErrorText && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-[#EF4444]">
            {phoneErrorText}
          </p>
        )}
      </div>

      {/* 5. Terms & Conditions trigger */}
      <button
        type="button"
        onClick={onOpenTerms}
        className="w-full min-h-[48px] flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-start transition-colors cursor-pointer"
        style={{
          backgroundColor: termsAccepted ? theme.softSurfaceColor : '#FFFFFF',
          borderColor: termsAccepted ? '#10B981' : '#CBD5E1',
        }}
      >
        {termsAccepted ? (
          <CheckSquare className="h-5 w-5 shrink-0 text-[#10B981]" />
        ) : (
          <Square className="h-5 w-5 shrink-0 text-[#64748B]" />
        )}
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-[#0F172A]">
            {t('registration.termsAgree')}
          </div>
          <div
            className="text-xs"
            style={{ color: termsAccepted ? '#10B981' : '#64748B' }}
          >
            {termsAccepted
              ? t('registration.termsAgreedBadge')
              : t('registration.termsNotAgreedHint')}
          </div>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-[#64748B] rtl:rotate-180" />
      </button>

      {submissionError && (
        <div
          role="alert"
          className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs font-medium text-[#EF4444]"
        >
          {submissionError}
        </div>
      )}

      {/* 6. Submit button */}
      <button
        type="submit"
        disabled={!canSubmit}
        style={{
          backgroundColor: theme.primaryColor,
        }}
        className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          t('registration.submitButton')
        )}
      </button>

      {/* 7. Already have an account? Sign In */}
      <div className="flex items-center justify-center gap-1.5 text-xs text-[#64748B]">
        <span>{t('registration.alreadyHaveAccount')}</span>
        <button
          type="button"
          onClick={onNavigateToLogin}
          style={{ color: theme.primaryColor }}
          className="min-h-[36px] px-1.5 font-bold hover:underline cursor-pointer"
        >
          {t('registration.loginLink')}
        </button>
      </div>

      {/* 8. Two separate support actions: Toll-Free & Customer Service */}
      <div className="pt-2 border-t border-[#E2E8F0] grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setSupportNotice(t('registration.supportNotConfigured'))}
          className="min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
        >
          <Phone className="h-4 w-4 text-[#0F172A]" />
          <span>{t('registration.tollFree')}</span>
        </button>
        <button
          type="button"
          onClick={() => setSupportNotice(t('registration.supportNotConfigured'))}
          className="min-h-[52px] flex flex-col items-center justify-center gap-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
        >
          <MessageCircle className="h-4 w-4 text-[#0F172A]" />
          <span>{t('registration.customerService')}</span>
        </button>
      </div>

      {supportNotice && (
        <p className="text-center text-xs text-[#64748B]" role="status">
          {supportNotice}
        </p>
      )}
    </form>
  )
}
