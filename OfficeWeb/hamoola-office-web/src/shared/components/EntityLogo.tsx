import React, { useState } from 'react'
import type { EntityKind } from '../../features/dashboard/types/dashboard.types'
import { cn } from '../utils/cn'

interface EntityLogoProps {
  entityKind: EntityKind
  name: string
  logoUrl?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<EntityLogoProps['size']>, string> = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-10 h-10 rounded-xl',
  lg: 'w-12 h-12 rounded-xl',
}

export const EntityLogo: React.FC<EntityLogoProps> = ({
  entityKind,
  name,
  logoUrl,
  size = 'md',
  className,
}) => {
  const [imageFailed, setImageFailed] = useState(false)
  const hasValidLogo = Boolean(logoUrl && logoUrl.trim() && !imageFailed)

  if (hasValidLogo) {
    return (
      <img
        src={logoUrl!}
        alt={name}
        onError={() => setImageFailed(true)}
        className={cn(
          'object-cover border border-[#E2E8F0] bg-white shrink-0',
          SIZE_CLASSES[size],
          className
        )}
      />
    )
  }

  const isCompany = entityKind === 'TransportCompany'
  const bg = '#0B1120'
  const accent = isCompany ? '#F59E0B' : '#3B82F6'

  return (
    <div
      aria-label={name}
      className={cn(
        'inline-flex items-center justify-center shrink-0 border border-white/15 shadow-2xs overflow-hidden',
        SIZE_CLASSES[size],
        className
      )}
      style={{ backgroundColor: bg }}
    >
      {isCompany ? (
        <svg viewBox="0 0 36 36" fill="none" className="w-[70%] h-[70%]" aria-hidden="true">
          <rect x="4" y="10" width="18" height="14" rx="2.5" stroke="#FFFFFF" strokeWidth="2.2" />
          <path
            d="M22 14H27.2C28.3 14 29.3 14.5 30 15.4L32 18V24H22V14Z"
            fill={accent}
          />
          <circle cx="11" cy="25.5" r="2.7" fill="#0B1120" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="26.5" cy="25.5" r="2.7" fill="#0B1120" stroke="#FFFFFF" strokeWidth="1.8" />
          <path d="M8 15H16" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 36 36" fill="none" className="w-[70%] h-[70%]" aria-hidden="true">
          <rect x="6" y="7" width="16" height="21" rx="2.5" stroke="#FFFFFF" strokeWidth="2.2" />
          <path d="M22 14H28.5C29.3 14 30 14.7 30 15.5V28H22V14Z" fill={accent} />
          <rect x="10" y="12" width="3.5" height="3.5" rx="0.8" fill="#FFFFFF" />
          <rect x="15.5" y="12" width="3.5" height="3.5" rx="0.8" fill="#FFFFFF" />
          <rect x="10" y="18" width="3.5" height="3.5" rx="0.8" fill={accent} />
          <rect x="15.5" y="18" width="3.5" height="3.5" rx="0.8" fill="#FFFFFF" />
        </svg>
      )}
    </div>
  )
}
