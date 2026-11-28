export const DEFAULT_DEV_OFFICE_NAME = 'مكتب النور للنقل البري'

const OFFICE_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="none">
  <rect width="96" height="96" rx="22" fill="#0B1120"/>
  <rect x="6" y="6" width="84" height="84" rx="18" stroke="#1E293B" stroke-width="2"/>
  <path d="M22 60V36C22 32.6863 24.6863 30 28 30H54C57.3137 30 60 32.6863 60 36V60H22Z" fill="#0F172A" stroke="#1D4ED8" stroke-width="2.5"/>
  <path d="M60 40H68.5C70.6217 40 72.6566 40.8429 74.1569 42.3431L77.6569 45.8431C79.1571 47.3434 80 49.3783 80 51.5V60H60V40Z" fill="#D92D20"/>
  <rect x="29" y="38" width="23" height="6" rx="3" fill="#F8FAFC" fill-opacity="0.9"/>
  <rect x="29" y="48" width="16" height="5" rx="2.5" fill="#F59E0B" fill-opacity="0.9"/>
  <circle cx="34" cy="64" r="7" fill="#0B1120" stroke="#F8FAFC" stroke-width="2.5"/>
  <circle cx="68" cy="64" r="7" fill="#0B1120" stroke="#F8FAFC" stroke-width="2.5"/>
  <path d="M18 74H78" stroke="#D92D20" stroke-width="3" stroke-linecap="round"/>
</svg>`

export const DEFAULT_OFFICE_LOGO_DATA_URL = `data:image/svg+xml;utf8,${encodeURIComponent(OFFICE_LOGO_SVG)}`

export function isCorruptedDisplayString(value?: string | null): boolean {
  if (!value) return true
  const trimmed = value.trim()
  if (!trimmed) return true
  if (trimmed.includes('\uFFFD')) return true
  if (/^[\s?\u061F._-]+$/.test(trimmed)) return true
  if (/\?{2,}/.test(trimmed)) return true
  return false
}

export function resolveOfficeDisplayName(options: {
  customName?: string | null
  profileOfficeName?: string | null
  userFullName?: string | null
  fallback?: string
}): string {
  const candidates = [
    options.profileOfficeName,
    options.customName,
    options.userFullName,
    options.fallback,
    DEFAULT_DEV_OFFICE_NAME,
  ]
  for (const candidate of candidates) {
    if (candidate && !isCorruptedDisplayString(candidate)) {
      return candidate.trim()
    }
  }
  return DEFAULT_DEV_OFFICE_NAME
}
