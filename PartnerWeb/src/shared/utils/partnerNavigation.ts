export interface MainPortalUrlOptions {
  pathname?: string
  mainPortalEnvUrl?: string
}

/**
 * Resolves central MainWeb authentication URL without embedding any session tokens in the URL.
 * Behind the unified proxy (/partner/*), MainWeb lives at origin root (/auth/*).
 * When PartnerWeb runs standalone on port 3001, falls back to MainWeb port 3004.
 */
export function resolveMainAuthEntryUrl(
  authPath: '/auth/login/partner' | '/auth/register/partner' | '/auth/forgot-password' | '/auth/login',
  options: MainPortalUrlOptions = {}
): string {
  const configured = options.mainPortalEnvUrl?.trim()
  if (configured) {
    const base = configured.endsWith('/') ? configured.slice(0, -1) : configured
    return `${base}${authPath}`
  }

  const currentPath =
    options.pathname ??
    (typeof window !== 'undefined' ? window.location.pathname : '/partner/')

  if (currentPath.startsWith('/partner')) {
    return authPath
  }

  return `http://localhost:3004${authPath}`
}

export function resolveShipperPortalUrl(): string {
  const configured = import.meta.env.VITE_SHIPPER_PORTAL_URL?.trim()
  if (configured) return configured
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/partner')) {
    return '/shipper/dashboard'
  }
  return 'http://localhost:3003/dashboard'
}

export function getRouterBasename(): string | undefined {
  const base = import.meta.env.BASE_URL || '/'
  if (base === '/') return undefined
  return base.endsWith('/') ? base.slice(0, -1) : base
}
