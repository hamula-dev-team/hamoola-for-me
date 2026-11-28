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

/**
 * Unified Entity Theme Tokens harmonized with Hamoola's 4-color Hybrid Brand System:
 * - Common Brand Core: Hamoola Crimson (#D92D20) + Obsidian Black (#0B1120)
 * - TransportOffice Secondary: Tech Royal Blue (#1D4ED8)
 * - TransportCompany Secondary: Burnished Gold (#B45309 / #D97706)
 */
export const ENTITY_THEME_MAP: Record<EntityKind, EntityThemeTokens> = {
  TransportOffice: {
    kind: 'TransportOffice',
    label: 'مكتب نقل',
    portalTitle: 'بوابة مكتب النقل',
    secondaryHex: '#1D4ED8',
    secondaryHoverHex: '#1E40AF',
    secondarySoftBg: '#EFF6FF',
    secondarySoftBorder: '#BFDBFE',
    secondarySoftText: '#1E40AF',
    badgeClass: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
    accentBorderClass: 'border-[#1D4ED8]',
    panelGradientClass: 'from-[#0B1120] via-[#0F172A] to-[#1E3A8A]',
  },
  TransportCompany: {
    kind: 'TransportCompany',
    label: 'شركة نقل',
    portalTitle: 'بوابة شركة النقل',
    secondaryHex: '#B45309',
    secondaryHoverHex: '#92400E',
    secondarySoftBg: '#FFFBEB',
    secondarySoftBorder: '#FDE68A',
    secondarySoftText: '#92400E',
    badgeClass: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    accentBorderClass: 'border-[#D97706]',
    panelGradientClass: 'from-[#0B1120] via-[#131824] to-[#451A03]',
  },
}

export function resolveEntityKind(accountType?: string | null): EntityKind {
  return accountType === 'TransportCompany' ? 'TransportCompany' : 'TransportOffice'
}

export function getEntityTheme(accountType?: string | null): EntityThemeTokens {
  return ENTITY_THEME_MAP[resolveEntityKind(accountType)]
}

/**
 * The TransportOffice <-> TransportCompany UI switcher is strictly reserved for unauthenticated
 * design preview / development contexts. Authenticated users MUST NEVER switch facility type.
 */
export function canUseEntityPreviewSwitcher(options: {
  previewMode?: boolean
  isAuthenticated?: boolean
  hasUserAccount?: boolean
}): boolean {
  return Boolean(options.previewMode && !options.isAuthenticated && !options.hasUserAccount)
}

export function resolveEffectiveEntityKind(options: {
  previewMode?: boolean
  isAuthenticated?: boolean
  userAccountType?: string | null
  previewEntityKind?: EntityKind
}): EntityKind {
  if (
    canUseEntityPreviewSwitcher({
      previewMode: options.previewMode,
      isAuthenticated: options.isAuthenticated,
      hasUserAccount: Boolean(options.userAccountType),
    })
  ) {
    return options.previewEntityKind ?? 'TransportOffice'
  }
  return resolveEntityKind(options.userAccountType)
}
