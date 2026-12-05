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
