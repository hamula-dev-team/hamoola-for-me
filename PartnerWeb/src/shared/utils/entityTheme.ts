import { PORTAL_THEME_PRESETS } from '@hamoola/tokens'
import type { TransportPartnerType } from '@hamoola/web-core'
import type { EntityKind } from '../../features/dashboard/types/dashboard.types'

export interface EntityThemeTokens {
  kind: EntityKind
  label: string
  portalTitle: string
  secondaryHex: string
  secondaryHoverHex: string
  secondarySoftBg: string
  secondarySoftBorder: string
  secondarySoftText: string
  badgeClass: string
  accentBorderClass: string
  panelGradientClass: string
}

export const ENTITY_THEME_MAP: Record<EntityKind, EntityThemeTokens> = {
  TransportOffice: {
    ...PORTAL_THEME_PRESETS.TransportOffice,
    kind: 'TransportOffice',
  },
  TransportCompany: {
    ...PORTAL_THEME_PRESETS.TransportCompany,
    kind: 'TransportCompany',
  },
}

export function resolveEntityKind(
  accountType?: string | null,
  partnerType?: TransportPartnerType | null
): EntityKind {
  if (partnerType === 'Company' || accountType === 'TransportCompany') {
    return 'TransportCompany'
  }
  if (partnerType === 'Office' || accountType === 'TransportOffice') {
    return 'TransportOffice'
  }
  return 'TransportCompany'
}

export function getEntityTheme(
  accountType?: string | null,
  partnerType?: TransportPartnerType | null
): EntityThemeTokens {
  return ENTITY_THEME_MAP[resolveEntityKind(accountType, partnerType)]
}

/**
 * Preview entity switcher is allowed ONLY in unauthenticated UI preview mode.
 * Authenticated users always get their authoritative Backend PartnerType.
 */
export function canUseEntityPreviewSwitcher(options?: {
  previewMode?: boolean
  isAuthenticated?: boolean
  hasUserAccount?: boolean
}): boolean {
  return Boolean(options?.previewMode && !options?.isAuthenticated && !options?.hasUserAccount)
}

export function resolveEffectiveEntityKind(options?: {
  previewMode?: boolean
  isAuthenticated?: boolean
  userAccountType?: string | null
  userPartnerType?: TransportPartnerType | null
  previewEntityKind?: EntityKind
}): EntityKind {
  if (options?.previewMode && !options?.isAuthenticated && options?.previewEntityKind) {
    return options.previewEntityKind
  }
  return resolveEntityKind(options?.userAccountType, options?.userPartnerType)
}
