import test from 'node:test'
import assert from 'node:assert/strict'

function normalizePhoneInput(raw) {
  return raw.replace(/[\s()-]/g, '').trim()
}

function isValidInternationalPhone(raw) {
  return /^\+?[0-9]{8,15}$/.test(normalizePhoneInput(raw))
}

function evaluatePasswordStrength(password) {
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

function isExactAccessTokenCleared(key, newValue, storagePrefix = 'hamoola_web') {
  return key === `${storagePrefix}_access_token` && !newValue
}

function resolveAuthoritativeDestination(user) {
  if (user.isRestrictedAccess || user.accountStatus === 'Suspended') {
    return 'suspended'
  }
  if (['Customer', 'IndependentDriver', 'FleetDriver', 'Driver'].includes(user.accountType)) {
    return 'mobile_only'
  }
  if (['TransportPartner', 'TransportOffice', 'TransportCompany'].includes(user.accountType)) {
    return 'partner'
  }
  if (['Shipper', 'BusinessShipper', 'IndividualMerchant', 'CompanyMerchant'].includes(user.accountType)) {
    return 'shipper'
  }
  if ((user.roles || []).some((r) => ['Admin', 'SuperAdmin', 'VerificationReviewer', 'FinanceAdmin', 'Support'].includes(r))) {
    return 'admin'
  }
  return 'unknown'
}

test('phone normalization and international validation', () => {
  assert.equal(normalizePhoneInput(' +967 (771) 204-881 '), '+967771204881')
  assert.equal(isValidInternationalPhone('+967771204881'), true)
  assert.equal(isValidInternationalPhone('12345'), false)
})

test('password strength validation enforces all policy dimensions', () => {
  assert.equal(evaluatePasswordStrength('Hamoola@2026').isValid, true)
  assert.equal(evaluatePasswordStrength('weakpass').isValid, false)
  assert.equal(evaluatePasswordStrength('NoDigits!').isValid, false)
})

test('exact token storage key matching ignores unrelated portals', () => {
  assert.equal(isExactAccessTokenCleared('hamoola_web_access_token', null, 'hamoola_web'), true)
  assert.equal(isExactAccessTokenCleared('hamoola_admin_access_token', null, 'hamoola_web'), false)
  assert.equal(isExactAccessTokenCleared('hamoola_web_access_token', 'jwt', 'hamoola_web'), false)
})

test('authoritative routing enforces unified Shipper and TransportPartner model', () => {
  assert.equal(resolveAuthoritativeDestination({ accountType: 'TransportPartner', roles: [] }), 'partner')
  assert.equal(resolveAuthoritativeDestination({ accountType: 'Shipper', roles: [] }), 'shipper')
  assert.equal(resolveAuthoritativeDestination({ accountType: 'BusinessShipper', roles: [] }), 'shipper')
  assert.equal(resolveAuthoritativeDestination({ accountType: 'FleetDriver', roles: [] }), 'mobile_only')
  assert.equal(resolveAuthoritativeDestination({ accountType: 'IndependentDriver', roles: [] }), 'mobile_only')
  assert.equal(resolveAuthoritativeDestination({ accountType: 'TransportPartner', accountStatus: 'Suspended', roles: [] }), 'suspended')
  assert.equal(resolveAuthoritativeDestination({ accountType: null, roles: ['VerificationReviewer'] }), 'admin')
})

test('resolveMainPortalPath routes proxy paths and standalone ports to MainWeb without token query strings', () => {
  function resolveMainPortalPath(mainPath, currentPath, mainPortalEnvUrl) {
    if (currentPath.startsWith('/shipper') || currentPath.startsWith('/partner')) {
      return mainPath
    }
    const base = (mainPortalEnvUrl || 'http://localhost:3004').replace(/\/$/, '')
    return `${base}${mainPath}`
  }

  assert.equal(resolveMainPortalPath('/auth/login/shipper', '/shipper/dashboard'), '/auth/login/shipper')
  assert.equal(resolveMainPortalPath('/auth/login/partner', '/partner/loads'), '/auth/login/partner')
  assert.equal(resolveMainPortalPath('/auth/login/shipper', '/dashboard'), 'http://localhost:3004/auth/login/shipper')
})
