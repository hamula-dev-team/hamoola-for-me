import React from 'react'
import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '../utils/cn'
import {
  changeAuthLanguage,
  isSupportedLanguage,
  type SupportedLanguage,
} from '../../../core/src/i18n'

export interface LanguageSwitcherProps {
  className?: string
  size?: 'sm' | 'md'
}

const LANGUAGE_OPTIONS: ReadonlyArray<{ code: SupportedLanguage; label: string }> = [
  { code: 'ar', label: 'العربية' },
  { code: 'en', label: 'English' },
]

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  className,
  size = 'sm',
}) => {
  const { i18n, t } = useTranslation('auth')
  const activeLanguage: SupportedLanguage = isSupportedLanguage(i18n.language)
    ? i18n.language
    : 'ar'

  const handleSelect = (language: SupportedLanguage) => {
    void changeAuthLanguage(i18n, language)
  }

  return (
    <div
      role="group"
      aria-label={t('language.label', { defaultValue: 'Language' })}
      className={cn(
        'inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-xs',
        className
      )}
    >
      <span className="inline-flex items-center px-1.5 text-[#64748B]" aria-hidden="true">
        <Languages className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      </span>
      {LANGUAGE_OPTIONS.map((option) => {
        const isActive = activeLanguage === option.code
        return (
          <button
            key={option.code}
            type="button"
            onClick={() => handleSelect(option.code)}
            aria-pressed={isActive}
            aria-label={t('language.switchTo', {
              language: option.label,
              defaultValue: option.label,
            })}
            lang={option.code}
            className={cn(
              'rounded-lg font-semibold transition-colors cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-[#D92D20]/30',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm',
              isActive
                ? 'bg-[#0B1120] text-white shadow-xs'
                : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0B1120]'
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
