export type PortalKind =
  | 'Main'
  | 'TransportPartner'
  | 'BusinessShipper'
  | 'TransportOffice'
  | 'TransportCompany'
  | 'CompanyMerchant'
  | 'Admin'

export interface PortalThemePreset {
  kind: PortalKind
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

export const HAMOOLA_BRAND_COLORS = {
  primary: '#D92D20',
  primaryHover: '#B91C1C',
  obsidian: '#0B1120',
  navyDark: '#0F172A',
  gold: '#D97706',
  blue: '#1D4ED8',
  emerald: '#047857',
  bgApp: '#F8FAFC',
  surfaceWhite: '#FFFFFF',
  borderDefault: '#E2E8F0',
} as const

export const PORTAL_THEME_PRESETS: Record<PortalKind, PortalThemePreset> = {
  Main: {
    kind: 'Main',
    label: 'منصة حمولة',
    portalTitle: 'منصة حمولة للخدمات اللوجستية',
    secondaryHex: '#D92D20',
    secondaryHoverHex: '#B91C1C',
    secondarySoftBg: '#FEF2F2',
    secondarySoftBorder: '#FECACA',
    secondarySoftText: '#991B1B',
    badgeClass: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
    accentBorderClass: 'border-[#D92D20]',
    panelGradientClass: 'from-[#0B1120] via-[#0F172A] to-[#1E293B]',
  },
  TransportPartner: {
    kind: 'TransportPartner',
    label: 'شريك نقل',
    portalTitle: 'بوابة شريك النقل الموحدة',
    secondaryHex: '#1D4ED8',
    secondaryHoverHex: '#1E40AF',
    secondarySoftBg: '#EFF6FF',
    secondarySoftBorder: '#BFDBFE',
    secondarySoftText: '#1E40AF',
    badgeClass: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
    accentBorderClass: 'border-[#1D4ED8]',
    panelGradientClass: 'from-[#0B1120] via-[#0F172A] to-[#1E3A8A]',
  },
  BusinessShipper: {
    kind: 'BusinessShipper',
    label: 'شاحن تجاري',
    portalTitle: 'بوابة الشاحن التجاري الموحدة',
    secondaryHex: '#047857',
    secondaryHoverHex: '#065F46',
    secondarySoftBg: '#ECFDF5',
    secondarySoftBorder: '#A7F3D0',
    secondarySoftText: '#065F46',
    badgeClass: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    accentBorderClass: 'border-[#047857]',
    panelGradientClass: 'from-[#0B1120] via-[#0F172A] to-[#064E3B]',
  },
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
  CompanyMerchant: {
    kind: 'CompanyMerchant',
    label: 'منشأة تجارية',
    portalTitle: 'بوابة المنشأة التجارية',
    secondaryHex: '#047857',
    secondaryHoverHex: '#065F46',
    secondarySoftBg: '#ECFDF5',
    secondarySoftBorder: '#A7F3D0',
    secondarySoftText: '#065F46',
    badgeClass: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    accentBorderClass: 'border-[#047857]',
    panelGradientClass: 'from-[#0B1120] via-[#0F172A] to-[#064E3B]',
  },
  Admin: {
    kind: 'Admin',
    label: 'إدارة المنصة',
    portalTitle: 'بوابة إدارة المنصة',
    secondaryHex: '#FF6B00',
    secondaryHoverHex: '#E05E00',
    secondarySoftBg: '#FFF7ED',
    secondarySoftBorder: '#FED7AA',
    secondarySoftText: '#9A3412',
    badgeClass: 'bg-[#FFF7ED] text-[#9A3412] border-[#FED7AA]',
    accentBorderClass: 'border-[#FF6B00]',
    panelGradientClass: 'from-[#0A1420] via-[#0F172A] to-[#1E293B]',
  },
}
