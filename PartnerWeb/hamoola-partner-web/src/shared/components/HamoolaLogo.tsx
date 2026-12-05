import React from 'react'
import { cn } from '../utils/cn'

export type HamoolaLogoVariant = 'mark' | 'horizontal' | 'vertical'
export type HamoolaLogoTone = 'color' | 'mono-dark' | 'mono-light'

interface HamoolaLogoProps {
  variant?: HamoolaLogoVariant
  tone?: HamoolaLogoTone
  onDarkSurface?: boolean
  size?: 'sm' | 'md' | 'lg'
  subtitle?: string
  className?: string
}

const MARK_SIZES = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
}

/**
 * Official Approved Hamoola Brand Mark — Cargo Link (Direction 1)
 * Hybrid Palette:
 * - Obsidian Black (#0B1120): Luxury & Structural Container
 * - Hamoola Crimson (#EF4444 / #D92D20): Power & Corridor Energy
 * - Tech Royal Blue (#3B82F6 / #1D4ED8): Trust & Origin Link
 * - Burnished Gold (#F59E0B): Value & Destination Node
 */
export const HamoolaBrandMark: React.FC<{
  tone?: HamoolaLogoTone
  className?: string
}> = ({ tone = 'color', className }) => {
  if (tone === 'mono-dark') {
    return (
      <svg
        viewBox="0 0 96 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn('shrink-0', className)}
        aria-hidden="true"
      >
        <rect width="96" height="96" rx="24" fill="#0B1120" />
        <path d="M48 18L73 32.5V63.5L48 78L23 63.5V32.5L48 18Z" stroke="#FFFFFF" strokeWidth="5.5" strokeLinejoin="round" />
        <path d="M35 43L48 35.5L61 43V57L48 64.5" stroke="#FFFFFF" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M35 57L48 49.5L61 43" stroke="#FFFFFF" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="35" cy="57" r="5.5" fill="#0B1120" stroke="#FFFFFF" strokeWidth="3" />
        <circle cx="61" cy="43" r="5.2" fill="#FFFFFF" />
      </svg>
    )
  }

  if (tone === 'mono-light') {
    return (
      <svg
        viewBox="0 0 96 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn('shrink-0', className)}
        aria-hidden="true"
      >
        <rect width="96" height="96" rx="24" fill="#FFFFFF" />
        <path d="M48 18L73 32.5V63.5L48 78L23 63.5V32.5L48 18Z" stroke="#0B1120" strokeWidth="5.5" strokeLinejoin="round" />
        <path d="M35 43L48 35.5L61 43V57L48 64.5" stroke="#0B1120" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M35 57L48 49.5L61 43" stroke="#0B1120" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="35" cy="57" r="5.5" fill="#FFFFFF" stroke="#0B1120" strokeWidth="3" />
        <circle cx="61" cy="43" r="5.2" fill="#0B1120" />
      </svg>
    )
  }

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <rect width="96" height="96" rx="24" fill="#0B1120" />
      <rect x="2" y="2" width="92" height="92" rx="22" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1.5" />
      <path d="M48 18L73 32.5V63.5L48 78L23 63.5V32.5L48 18Z" stroke="#FFFFFF" strokeWidth="5.5" strokeLinejoin="round" />
      <path d="M35 43L48 35.5L61 43V57L48 64.5" stroke="#EF4444" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M35 57L48 49.5L61 43" stroke="#3B82F6" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="35" cy="57" r="5.5" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="2.6" />
      <circle cx="61" cy="43" r="5.5" fill="#F59E0B" stroke="#0B1120" strokeWidth="1.5" />
    </svg>
  )
}

export const HamoolaLogo: React.FC<HamoolaLogoProps> = ({
  variant = 'horizontal',
  tone = 'color',
  onDarkSurface = false,
  size = 'md',
  subtitle,
  className,
}) => {
  const isLightText = tone === 'mono-light' || onDarkSurface
  const titleColor = isLightText ? 'text-white' : 'text-[#0B1120]'
  const subColor = isLightText ? 'text-white/75' : 'text-[#475569]'

  if (variant === 'mark') {
    return <HamoolaBrandMark tone={tone} className={cn(MARK_SIZES[size], className)} />
  }

  if (variant === 'vertical') {
    return (
      <div className={cn('inline-flex flex-col items-center text-center gap-2', className)}>
        <HamoolaBrandMark tone={tone} className={MARK_SIZES[size]} />
        <div>
          <span className={cn('block text-lg font-black tracking-tight leading-none', titleColor)}>
            حمولة
          </span>
          {subtitle && (
            <span className={cn('block text-[11px] font-semibold mt-1', subColor)}>
              {subtitle}
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={cn('inline-flex items-center gap-3 min-w-0', className)}>
      <HamoolaBrandMark tone={tone} className={MARK_SIZES[size]} />
      <div className="min-w-0">
        <span
          className={cn(
            'block font-black tracking-tight leading-tight truncate',
            size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg',
            titleColor
          )}
        >
          حمولة
        </span>
        {subtitle && (
          <span className={cn('block text-[11px] font-semibold truncate mt-0.5', subColor)}>
            {subtitle}
          </span>
        )}
      </div>
    </div>
  )
}
