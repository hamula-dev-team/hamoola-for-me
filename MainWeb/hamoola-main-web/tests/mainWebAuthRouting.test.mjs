import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { transformWithOxc } from 'vite'

const mainWebRoot = path.resolve(import.meta.dirname, '..')
const webSharedRoot = path.resolve(mainWebRoot, '..', '..', 'WebShared')

async function loadTsModule(tsFilePath) {
  const source = fs.readFileSync(tsFilePath, 'utf8')
  const { code } = await transformWithOxc(source, tsFilePath)
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`
  return import(dataUrl)
}

const portalRouting = await loadTsModule(path.join(webSharedRoot, 'core/src/routing/portalRouting.ts'))
const validators = await loadTsModule(path.join(webSharedRoot, 'core/src/validation/validators.ts'))

test('MainWeb declares all required unified public & auth routes without duplicate legacy login', () => {
  const appSource = fs.readFileSync(path.join(mainWebRoot, 'src/app/App.tsx'), 'utf8')
  const expectedRoutes = [
    'path="/"',
    'path="/services"',
    'path="/auth/login"',
    'path="/auth/login/shipper"',
    'path="/auth/login/partner"',
    'path="/auth/register"',
    'path="/auth/register/shipper"',
    'path="/auth/register/partner"',
    'path="/auth/forgot-password"',
    'path="/auth/suspended"',
  ]
  for (const route of expectedRoutes) {
    assert.ok(appSource.includes(route), `Missing route ${route} in App.tsx`)
  }
})

test('MainWeb uses shared web storage prefix & safe token clearance (no localStorage.clear)', () => {
  const srcFiles = [
    'src/core/api/apiClient.ts',
    'src/core/auth/MainAuthContext.tsx',
    'src/features/auth/pages/PortalLoginPage.tsx',
    'src/features/auth/pages/RegisterPage.tsx',
  ]
  for (const rel of srcFiles) {
    const content = fs.readFileSync(path.join(mainWebRoot, rel), 'utf8')
    assert.equal(content.includes('localStorage.clear('), false, `Forbidden localStorage.clear() found in ${rel}`)
  }

  const apiClientSrc = fs.readFileSync(path.join(mainWebRoot, 'src/core/api/apiClient.ts'), 'utf8')
  assert.ok(apiClientSrc.includes('SHARED_WEB_STORAGE_PREFIX'))
  assert.ok(apiClientSrc.includes("clientChannel: 'WebPortal'"))
})

test('resolveAuthoritativePortalTarget routes TransportPartner (Company & Office) to unified /partner', () => {
  const companyPartner = portalRouting.resolveAuthoritativePortalTarget({
    userId: 'u1',
    phoneNumber: '+966500000001',
    fullName: 'شركة النخبة للنقل',
    accountType: 'TransportPartner',
    profileType: 'TransportPartner',
    partnerType: 'Company',
    roles: ['TransportPartner'],
    canEdit: true,
    profileCompleted: true,
    isIdentityApproved: true,
    verification: { status: 'Approved', verificationId: 'v1', submissionNumber: 1, canEdit: false, submittedAtUtc: null, reviewedAtUtc: null, publicNotes: null },
  })
  assert.equal(companyPartner.kind, 'partner')
  assert.equal(companyPartner.partnerType, 'Company')
  assert.equal(companyPartner.targetPath, '/partner/')
  assert.equal(companyPartner.needsOnboarding, false)

  const legacyOfficeUnverified = portalRouting.resolveAuthoritativePortalTarget({
    userId: 'u2',
    phoneNumber: '+966500000002',
    fullName: 'مكتب السلامة',
    accountType: 'TransportOffice',
    profileType: 'TransportOffice',
    roles: ['TransportOffice'],
    canEdit: true,
    profileCompleted: false,
    isIdentityApproved: false,
    verification: { status: 'Draft', verificationId: 'v2', submissionNumber: 0, canEdit: true, submittedAtUtc: null, reviewedAtUtc: null, publicNotes: null },
  })
  assert.equal(legacyOfficeUnverified.kind, 'partner')
  assert.equal(legacyOfficeUnverified.partnerType, 'Office')
  assert.equal(legacyOfficeUnverified.targetPath, '/partner/onboarding/welcome')
  assert.equal(legacyOfficeUnverified.needsOnboarding, true)
})

test('resolveAuthoritativePortalTarget routes BusinessShipper (Individual/Establishment/legacy) to /shipper', () => {
  const approvedShipper = portalRouting.resolveAuthoritativePortalTarget({
    userId: 'u3',
    phoneNumber: '+966500000003',
    fullName: 'متجر الريادة',
    accountType: 'BusinessShipper',
    profileType: 'BusinessShipper',
    shipperKind: 'Establishment',
    roles: ['BusinessShipper'],
    canEdit: false,
    profileCompleted: true,
    isIdentityApproved: true,
    verification: { status: 'Approved', verificationId: 'v3', submissionNumber: 1, canEdit: false, submittedAtUtc: null, reviewedAtUtc: null, publicNotes: null },
  })
  assert.equal(approvedShipper.kind, 'shipper')
  assert.equal(approvedShipper.shipperKind, 'Establishment')
  assert.equal(approvedShipper.targetPath, '/shipper/dashboard')

  const deferredLegacyIndividual = portalRouting.resolveAuthoritativePortalTarget({
    userId: 'u4',
    phoneNumber: '+966500000004',
    fullName: 'تاجر فرد',
    accountType: 'IndividualMerchant',
    profileType: 'IndividualMerchant',
    roles: ['IndividualMerchant'],
    canEdit: true,
    profileCompleted: false,
    isIdentityApproved: false,
    verificationDeferredAtUtc: '2026-12-01T10:00:00Z',
    verification: { status: 'Draft', verificationId: 'v4', submissionNumber: 0, canEdit: true, submittedAtUtc: null, reviewedAtUtc: null, publicNotes: null },
  })
  assert.equal(deferredLegacyIndividual.kind, 'shipper')
  assert.equal(deferredLegacyIndividual.shipperKind, 'Individual')
  assert.equal(deferredLegacyIndividual.targetPath, '/shipper/dashboard')
})

test('resolveAuthoritativePortalTarget blocks mobile-only accounts & routes suspended/admin safely', () => {
  for (const mobileRole of ['Customer', 'IndependentDriver', 'FleetDriver', 'Driver']) {
    const res = portalRouting.resolveAuthoritativePortalTarget({
      userId: 'm1',
      phoneNumber: '+966500000010',
      fullName: 'حساب جوال',
      accountType: mobileRole,
      profileType: mobileRole,
      roles: [mobileRole],
      canEdit: true,
      profileCompleted: true,
      verification: null,
    })
    assert.equal(res.kind, 'mobile_only', `Expected mobile_only for ${mobileRole}`)
  }

  const suspendedShipper = portalRouting.resolveAuthoritativePortalTarget({
    userId: 's1',
    phoneNumber: '+966500000011',
    fullName: 'حساب معلق',
    accountType: 'BusinessShipper',
    profileType: 'BusinessShipper',
    roles: ['BusinessShipper'],
    canEdit: false,
    profileCompleted: true,
    accountStatus: 'Suspended',
    verification: null,
  })
  assert.equal(suspendedShipper.kind, 'suspended')
  assert.equal(suspendedShipper.targetPath, '/shipper/verification/suspended')

  const adminUser = portalRouting.resolveAuthoritativePortalTarget({
    userId: 'a1',
    phoneNumber: '+966500000012',
    fullName: 'مشرف',
    accountType: null,
    profileType: null,
    roles: ['VerificationReviewer'],
    canEdit: false,
    profileCompleted: true,
    verification: null,
  })
  assert.equal(adminUser.kind, 'admin')
})

test('MainWeb phone & password validation matches WebShared core policy', () => {
  assert.equal(validators.normalizePhoneInput(' +966 (55) 123-4567 '), '+966551234567')
  assert.equal(validators.isValidInternationalPhone('+966551234567'), true)
  assert.equal(validators.isValidInternationalPhone('123'), false)
  assert.equal(validators.evaluatePasswordStrength('Hamoola@2026').isValid, true)
  assert.equal(validators.evaluatePasswordStrength('password123').isValid, false)
})
