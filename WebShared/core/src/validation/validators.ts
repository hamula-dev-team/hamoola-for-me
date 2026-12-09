export interface PasswordStrengthResult {
  isValid: boolean
  minLength: boolean
  hasUpper: boolean
  hasLower: boolean
  hasDigit: boolean
  hasSymbol: boolean
}

export function normalizePhoneInput(raw: string): string {
  return raw.replace(/[\s()-]/g, '').trim()
}

export function isValidInternationalPhone(raw: string): boolean {
  const normalized = normalizePhoneInput(raw)
  return /^\+?[0-9]{8,15}$/.test(normalized)
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const minLength = password.length >= 8
  const hasUpper = /[A-Z]/.test(password)
  const hasLower = /[a-z]/.test(password)
  const hasDigit = /[0-9]/.test(password)
  const hasSymbol = /[^A-Za-z0-9]/.test(password)
  return {
    isValid: minLength && hasUpper && hasLower && hasDigit && hasSymbol,
    minLength,
    hasUpper,
    hasLower,
    hasDigit,
    hasSymbol,
  }
}

export function validatePositiveNumber(value: number | string): boolean {
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) && num > 0
}

export function validateFileLimits(
  file: { size: number; type?: string; name?: string },
  options: { maxSizeMb: number; allowedMimePrefixesOrExact: string[] }
): { valid: boolean; reason?: 'FILE_TOO_LARGE' | 'UNSUPPORTED_FILE_TYPE' } {
  const maxBytes = options.maxSizeMb * 1024 * 1024
  if (file.size <= 0 || file.size > maxBytes) {
    return { valid: false, reason: 'FILE_TOO_LARGE' }
  }
  const mime = (file.type || '').toLowerCase()
  const ok = options.allowedMimePrefixesOrExact.some((allowed) =>
    allowed.endsWith('/') ? mime.startsWith(allowed) : mime === allowed
  )
  if (!ok) {
    return { valid: false, reason: 'UNSUPPORTED_FILE_TYPE' }
  }
  return { valid: true }
}

export type FullNameValidationError =
  | 'required'
  | 'tooShort'
  | 'tooLong'
  | 'invalidCharacters'

export type YemeniPhoneValidationError = 'required' | 'invalidFormat'

export function normalizeFullName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

export function validateFullName(raw: string): FullNameValidationError | null {
  const normalized = normalizeFullName(raw)
  if (!normalized) return 'required'
  if (normalized.length < 3) return 'tooShort'
  if (normalized.length > 200) return 'tooLong'
  const allowed = /^[\u0621-\u064A\u064B-\u065F\u0670\u0671-\u06D3A-Za-z\s\-']+$/
  if (!allowed.test(normalized)) return 'invalidCharacters'
  return null
}

export function normalizeYemeniPhone(raw: string): string {
  const stripped = raw.replace(/[\s\-().]/g, '').trim()
  if (!stripped) return ''
  let digits = stripped
  if (digits.startsWith('+967')) {
    digits = digits.slice(4)
  } else if (digits.startsWith('00967')) {
    digits = digits.slice(5)
  } else if (digits.startsWith('967') && digits.length >= 11) {
    digits = digits.slice(3)
  }
  if (digits.startsWith('0') && digits.length >= 8 && digits.length <= 10) {
    digits = digits.slice(1)
  }
  return `+967${digits}`
}

export function validateYemeniPhone(raw: string): YemeniPhoneValidationError | null {
  const stripped = raw.replace(/[\s\-().]/g, '').trim()
  if (!stripped) return 'required'
  if (!/^\+?[0-9]+$/.test(stripped)) return 'invalidFormat'
  const normalized = normalizeYemeniPhone(stripped)
  if (!/^\+967(?:7[0-9]{8}|[1-6][0-9]{6,7})$/.test(normalized)) {
    return 'invalidFormat'
  }
  return null
}
