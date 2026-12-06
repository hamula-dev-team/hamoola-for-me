import type { BusinessShipperKind, CurrentUserInfo, TransportPartnerType } from '../types/common'

export const SHARED_WEB_STORAGE_PREFIX = 'hamoola_web'

export interface WebPortalUrls {
  mainBase: string
  partnerBase: string
  shipperBase: string
  adminUrl: string
}

export const DEFAULT_WEB_PORTAL_URLS: WebPortalUrls = {
  mainBase: '/',
  partnerBase: '/partner',
  shipperBase: '/shipper',
  adminUrl: 'http://localhost:3000/login',
}

export type WebPostAuthDestination =
  | {
      kind: 'suspended'
      targetPath: string
    }
  | {
      kind: 'partner'
      targetPath: string
      partnerType: TransportPartnerType | null
      needsOnboarding: boolean
    }
  | {
      kind: 'shipper'
      targetPath: string
      shipperKind: BusinessShipperKind | null
      needsOnboarding: boolean
    }
  | {
      kind: 'mobile_only'
      accountType: string
    }
  | {
      kind: 'admin'
      accountType: string
      adminUrl: string
    }
  | {
      kind: 'unknown'
      accountType: string | null
    }

const PARTNER_ACCOUNT_TYPES = new Set([
  'TransportPartner',
  'TransportOffice',
  'TransportCompany',
])

const SHIPPER_ACCOUNT_TYPES = new Set([
  'Shipper',
  'BusinessShipper',
  'IndividualMerchant',
  'CompanyMerchant',
])

const MOBILE_ONLY_ACCOUNT_TYPES = new Set([
  'Customer',
  'IndependentDriver',
  'FleetDriver',
  'Driver',
])

const ADMIN_ACCOUNT_TYPES = new Set([
  'Admin',
  'SuperAdmin',
  'VerificationReviewer',
  'FinanceAdmin',
  'Support',
  'SupportAgent',
  'OperationsMonitor',
])

export function isPartnerAccountType(accountType?: string | null): boolean {
  return Boolean(accountType && PARTNER_ACCOUNT_TYPES.has(accountType))
}

export function isShipperAccountType(accountType?: string | null): boolean {
  return Boolean(accountType && SHIPPER_ACCOUNT_TYPES.has(accountType))
}

export function isMobileOnlyAccountType(accountType?: string | null): boolean {
  return Boolean(accountType && MOBILE_ONLY_ACCOUNT_TYPES.has(accountType))
}

export function isWebAllowedAccountType(accountType?: string | null): boolean {
  return isPartnerAccountType(accountType) || isShipperAccountType(accountType)
}

export function isExactAccessTokenCleared(
  key: string | null,
  newValue: string | null,
  storagePrefix: string = SHARED_WEB_STORAGE_PREFIX
): boolean {
  return key === `${storagePrefix}_access_token` && !newValue
}

function joinBase(base: string, subPath: string): string {
  const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base
  const normalizedSub = subPath.startsWith('/') ? subPath : `/${subPath}`
  if (!normalizedBase) return normalizedSub
  return `${normalizedBase}${normalizedSub}`
}

/**
 * Resolves the authoritative post-authentication destination strictly from
 * backend-returned CurrentUserInfo (or MockSessionStore in Frontend-only mode),
 * never from unverified UI selection alone.
 */
export function resolveAuthoritativePortalTarget(
  user: CurrentUserInfo,
  urls: Partial<WebPortalUrls> = {}
): WebPostAuthDestination {
  const resolvedUrls: WebPortalUrls = { ...DEFAULT_WEB_PORTAL_URLS, ...urls }
  const accountType = user.accountType?.trim() || null
  const status = user.verification?.status

  if (user.isRestrictedAccess || user.accountStatus === 'Suspended') {
    if (isShipperAccountType(accountType)) {
      return { kind: 'suspended', targetPath: joinBase(resolvedUrls.shipperBase, '/verification/suspended') }
    }
    if (isPartnerAccountType(accountType)) {
      return { kind: 'suspended', targetPath: joinBase(resolvedUrls.partnerBase, '/verification/suspended') }
    }
    return { kind: 'suspended', targetPath: '/auth/suspended' }
  }

  if (accountType && MOBILE_ONLY_ACCOUNT_TYPES.has(accountType)) {
    return { kind: 'mobile_only', accountType }
  }

  if (
    (accountType && ADMIN_ACCOUNT_TYPES.has(accountType)) ||
    user.roles.some((r) => ADMIN_ACCOUNT_TYPES.has(r))
  ) {
    return {
      kind: 'admin',
      accountType: accountType || user.roles[0] || 'Admin',
      adminUrl: resolvedUrls.adminUrl,
    }
  }

  const needsOnboarding =
    !user.isIdentityApproved &&
    status !== 'Submitted' &&
    status !== 'UnderReview' &&
    status !== 'Approved' &&
    status !== 'Rejected' &&
    status !== 'ActionRequired' &&
    status !== 'ClarificationRequested'

  if (isPartnerAccountType(accountType)) {
    const inferredPartnerType: TransportPartnerType | null =
      user.partnerType ??
      (accountType === 'TransportCompany'
        ? 'Company'
        : accountType === 'TransportOffice'
          ? 'Office'
          : null)

    const targetPath =
      needsOnboarding && !user.verificationDeferredAtUtc
        ? joinBase(resolvedUrls.partnerBase, '/onboarding/welcome')
        : joinBase(resolvedUrls.partnerBase, '/')

    return {
      kind: 'partner',
      targetPath,
      partnerType: inferredPartnerType,
      needsOnboarding,
    }
  }

  if (isShipperAccountType(accountType)) {
    const inferredShipperKind: BusinessShipperKind | null =
      user.shipperKind ??
      (accountType === 'CompanyMerchant'
        ? 'Establishment'
        : accountType === 'IndividualMerchant'
          ? 'Individual'
          : null)

    const targetPath =
      needsOnboarding && !user.verificationDeferredAtUtc && accountType !== 'Shipper'
        ? joinBase(resolvedUrls.shipperBase, '/onboarding/welcome')
        : joinBase(resolvedUrls.shipperBase, '/dashboard')

    return {
      kind: 'shipper',
      targetPath,
      shipperKind: inferredShipperKind,
      needsOnboarding,
    }
  }

  return { kind: 'unknown', accountType }
}

export interface MainPortalUrlResolveOptions {
  pathname?: string
  mainPortalEnvUrl?: string
}

/**
 * Resolves central MainWeb paths (`/`, `/auth/login`, `/auth/register`, etc.) cleanly
 * across unified-proxy (`/shipper/*`, `/partner/*` on port 3004) and standalone portal dev ports.
 */
export function resolveMainPortalPath(
  mainPath:
    | '/'
    | '/services'
    | '/auth/login'
    | '/auth/login/shipper'
    | '/auth/login/partner'
    | '/auth/register'
    | '/auth/register/shipper'
    | '/auth/register/partner'
    | '/auth/forgot-password' = '/auth/login',
  options: MainPortalUrlResolveOptions = {}
): string {
  const configured = options.mainPortalEnvUrl?.trim()
  const currentPath =
    options.pathname ??
    (typeof globalThis !== 'undefined' && 'location' in globalThis && globalThis.location
      ? globalThis.location.pathname
      : '/')
  const currentOrigin =
    typeof globalThis !== 'undefined' && 'location' in globalThis && globalThis.location
      ? globalThis.location.origin
      : ''
  const currentPort =
    typeof globalThis !== 'undefined' && 'location' in globalThis && globalThis.location
      ? globalThis.location.port
      : ''

  if (configured) {
    const base = configured.endsWith('/') ? configured.slice(0, -1) : configured
    if (currentOrigin === base) {
      return mainPath
    }
    return `${base}${mainPath}`
  }

  if (
    (currentPath.startsWith('/shipper') || currentPath.startsWith('/partner')) &&
    currentPort !== '3003' &&
    currentPort !== '3001'
  ) {
    return mainPath
  }

  return `http://localhost:3004${mainPath}`
}
