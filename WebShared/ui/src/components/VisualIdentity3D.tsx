import React, { useEffect, useRef, useState } from 'react'
import { cn } from '../utils/cn'

export type PortalAvatarVariant =
  | 'Admin'
  | 'Reviewer'
  | 'TransportOffice'
  | 'TransportCompany'
  | 'CompanyMerchant'

export interface Avatar3DProps {
  variant: PortalAvatarVariant
  name?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg'
  className?: string
}

const AVATAR_PALETTE: Record<
  PortalAvatarVariant,
  { bgTop: string; bgBottom: string; ring: string; accent: string; head: string; body: string }
> = {
  Admin: {
    bgTop: '#F59E0B',
    bgBottom: '#B45309',
    ring: '#FDE68A',
    accent: '#FFFBEB',
    head: '#FEF3C7',
    body: '#FFFBEB',
  },
  Reviewer: {
    bgTop: '#4F46E5',
    bgBottom: '#312E81',
    ring: '#C7D2FE',
    accent: '#EEF2FF',
    head: '#E0E7FF',
    body: '#EEF2FF',
  },
  TransportOffice: {
    bgTop: '#FF6B00',
    bgBottom: '#B91C1C',
    ring: '#FED7AA',
    accent: '#FFF7ED',
    head: '#FFEDD5',
    body: '#FFF7ED',
  },
  TransportCompany: {
    bgTop: '#F59E0B',
    bgBottom: '#92400E',
    ring: '#FDE68A',
    accent: '#FFFBEB',
    head: '#FEF3C7',
    body: '#FFFBEB',
  },
  CompanyMerchant: {
    bgTop: '#10B981',
    bgBottom: '#065F46',
    ring: '#A7F3D0',
    accent: '#ECFDF5',
    head: '#D1FAE5',
    body: '#ECFDF5',
  },
}

const AVATAR_SIZES: Record<NonNullable<Avatar3DProps['size']>, string> = {
  xs: 'w-7 h-7 rounded-lg',
  sm: 'w-9 h-9 rounded-xl',
  md: 'w-11 h-11 rounded-2xl',
  lg: 'w-14 h-14 rounded-2xl',
}

export const Avatar3D: React.FC<Avatar3DProps> = ({
  variant,
  name,
  size = 'sm',
  className,
}) => {
  const p = AVATAR_PALETTE[variant] || AVATAR_PALETTE.TransportOffice
  const gradId = `av3d-${variant}`

  return (
    <div
      aria-label={name || variant}
      className={cn(
        'relative shrink-0 overflow-hidden shadow-md ring-1 ring-white/60 select-none',
        AVATAR_SIZES[size],
        className
      )}
      style={{
        boxShadow: '0 6px 14px -4px rgba(15, 23, 42, 0.25), inset 0 1px 1px rgba(255,255,255,0.45)',
      }}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full block" role="img" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={p.bgTop} />
            <stop offset="100%" stopColor={p.bgBottom} />
          </linearGradient>
          <radialGradient id={`${gradId}-glow`} cx="28%" cy="22%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="64" height="64" fill={`url(#${gradId})`} />
        <rect width="64" height="64" fill={`url(#${gradId}-glow)`} />
        <ellipse cx="32" cy="57" rx="18" ry="6" fill="#0F172A" fillOpacity="0.22" />
        <path
          d="M14 56 C14 43 22 38 32 38 C42 38 50 43 50 56 Z"
          fill={p.body}
          fillOpacity="0.95"
        />
        <path
          d="M25 39 L32 45 L39 39"
          fill="none"
          stroke={p.bgBottom}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.45"
        />
        <circle cx="32" cy="24" r="11" fill={p.head} />
        <path
          d="M24 20 C26 16 32 15 36 17"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.7"
        />
      </svg>
    </div>
  )
}

export type EntityBadgeKind = 'TransportOffice' | 'TransportCompany' | 'CompanyMerchant'

export interface EntityLogo3DProps {
  entityKind: EntityBadgeKind
  name: string
  logoUrl?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg'
  className?: string
}

const ENTITY_LOGO_SIZES: Record<NonNullable<EntityLogo3DProps['size']>, string> = {
  xs: 'w-8 h-8 rounded-xl',
  sm: 'w-10 h-10 rounded-xl',
  md: 'w-12 h-12 rounded-2xl',
  lg: 'w-16 h-16 rounded-2xl',
}

export const EntityLogo3D: React.FC<EntityLogo3DProps> = ({
  entityKind,
  name,
  logoUrl,
  size = 'md',
  className,
}) => {
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
  }, [logoUrl])

  if (logoUrl && !imgFailed) {
    return (
      <div
        className={cn(
          'relative shrink-0 overflow-hidden bg-white border border-[#E2E8F0] shadow-xs',
          ENTITY_LOGO_SIZES[size],
          className
        )}
      >
        <img
          src={logoUrl}
          alt={name}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    )
  }

  return (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden shadow-md ring-1 ring-white/50 select-none',
        ENTITY_LOGO_SIZES[size],
        className
      )}
      style={{
        boxShadow: '0 8px 18px -6px rgba(15, 23, 42, 0.28), inset 0 1px 1px rgba(255,255,255,0.4)',
      }}
      title={name}
    >
      {entityKind === 'TransportOffice' && (
        <svg viewBox="0 0 64 64" className="w-full h-full block" role="img" aria-label={name}>
          <defs>
            <linearGradient id="el-office" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FF7A1A" />
              <stop offset="100%" stopColor="#B91C1C" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#el-office)" />
          <circle cx="16" cy="14" r="18" fill="#FFFFFF" fillOpacity="0.16" />
          <rect x="15" y="18" width="22" height="30" rx="3.5" fill="#FFF7ED" />
          <rect x="33" y="25" width="16" height="23" rx="3" fill="#FFEDD5" />
          <rect x="19" y="23" width="5" height="5" rx="1" fill="#EA580C" opacity="0.85" />
          <rect x="27" y="23" width="5" height="5" rx="1" fill="#EA580C" opacity="0.85" />
          <rect x="19" y="31" width="5" height="5" rx="1" fill="#EA580C" opacity="0.7" />
          <rect x="27" y="31" width="5" height="5" rx="1" fill="#EA580C" opacity="0.7" />
          <rect x="37" y="30" width="8" height="4" rx="1" fill="#C2410C" opacity="0.75" />
          <rect x="37" y="37" width="8" height="4" rx="1" fill="#C2410C" opacity="0.75" />
          <path d="M23 48 V41 H29 V48" fill="#9A3412" />
        </svg>
      )}

      {entityKind === 'TransportCompany' && (
        <svg viewBox="0 0 64 64" className="w-full h-full block" role="img" aria-label={name}>
          <defs>
            <linearGradient id="el-company" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#el-company)" />
          <circle cx="18" cy="14" r="18" fill="#FFFFFF" fillOpacity="0.16" />
          <rect x="12" y="22" width="27" height="19" rx="3.5" fill="#FFFBEB" />
          <path d="M39 27 H48 L52 33 V41 H39 Z" fill="#FEF3C7" />
          <rect x="41" y="29" width="7" height="5" rx="1" fill="#B45309" opacity="0.8" />
          <circle cx="20" cy="43" r="4.5" fill="#451A03" />
          <circle cx="20" cy="43" r="2" fill="#FDE68A" />
          <circle cx="44" cy="43" r="4.5" fill="#451A03" />
          <circle cx="44" cy="43" r="2" fill="#FDE68A" />
          <rect x="16" y="27" width="18" height="3" rx="1.5" fill="#D97706" opacity="0.55" />
          <rect x="16" y="33" width="12" height="3" rx="1.5" fill="#D97706" opacity="0.4" />
        </svg>
      )}

      {entityKind === 'CompanyMerchant' && (
        <svg viewBox="0 0 64 64" className="w-full h-full block" role="img" aria-label={name}>
          <defs>
            <linearGradient id="el-merchant" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#065F46" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="url(#el-merchant)" />
          <circle cx="16" cy="14" r="18" fill="#FFFFFF" fillOpacity="0.18" />
          <polygon points="32,14 50,23 32,32 14,23" fill="#ECFDF5" />
          <polygon points="14,23 32,32 32,50 14,41" fill="#D1FAE5" />
          <polygon points="50,23 32,32 32,50 50,41" fill="#A7F3D0" />
          <path d="M23 18.5 L41 27.5" stroke="#047857" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
        </svg>
      )}
    </div>
  )
}

export function usePersistedBusinessLogo(
  businessLogoDocumentId: string | null | undefined,
  fetchBlob?: () => Promise<{ blob: Blob; objectUrl: string; contentType: string } | null>
): string | null {
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const fetchBlobRef = useRef(fetchBlob)
  fetchBlobRef.current = fetchBlob

  useEffect(() => {
    let active = true
    let createdUrl: string | null = null

    if (!businessLogoDocumentId || !fetchBlobRef.current) {
      setLogoUrl(null)
      return
    }

    fetchBlobRef
      .current()
      .then((res) => {
        if (!active) {
          if (res?.objectUrl) URL.revokeObjectURL(res.objectUrl)
          return
        }
        if (res?.objectUrl) {
          createdUrl = res.objectUrl
          setLogoUrl(res.objectUrl)
        } else {
          setLogoUrl(null)
        }
      })
      .catch(() => {
        if (active) setLogoUrl(null)
      })

    return () => {
      active = false
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    }
  }, [businessLogoDocumentId])

  return logoUrl
}
