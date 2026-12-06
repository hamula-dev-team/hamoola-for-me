import type { BusinessShipperKind, CurrentUserInfo, TransportPartnerType } from '../types/common'
import { SHARED_WEB_STORAGE_PREFIX } from '../routing/portalRouting'

const MOCK_USER_STORAGE_KEY = `${SHARED_WEB_STORAGE_PREFIX}_mock_user`
const MOCK_REG_PHONE_KEY = `${SHARED_WEB_STORAGE_PREFIX}_mock_reg_phone`
const MOCK_REG_NAME_KEY = `${SHARED_WEB_STORAGE_PREFIX}_mock_reg_name`
const MOCK_REG_TYPE_KEY = `${SHARED_WEB_STORAGE_PREFIX}_mock_reg_type`
const MOCK_REG_PARTNER_TYPE_KEY = `${SHARED_WEB_STORAGE_PREFIX}_mock_reg_partner_type`
const MOCK_REG_SHIPPER_KIND_KEY = `${SHARED_WEB_STORAGE_PREFIX}_mock_reg_shipper_kind`
const MOCK_REG_EST_NAME_KEY = `${SHARED_WEB_STORAGE_PREFIX}_mock_reg_est_name`

function normalizeMockPhone(raw: string): string {
  return raw.replace(/[\s()-]/g, '').trim()
}

export type MockDemoPersonaKey =
  | 'shipper_regular'
  | 'shipper_commercial'
  | 'partner_company'
  | 'partner_office'
  | 'driver_mobile_only'
  | 'admin_isolated'

export function buildDemoUser(persona: MockDemoPersonaKey): CurrentUserInfo {
  switch (persona) {
    case 'shipper_regular':
      return {
        userId: 'usr-shipper-001',
        ownerAccountId: 'acc-shipper-001',
        phoneNumber: '+967771112233',
        fullName: 'عبدالله أحمد السالمي',
        accountType: 'Shipper',
        profileType: 'Shipper',
        shipperKind: 'Individual',
        commercialProfile: { status: 'None', shipperKind: null },
        roles: ['Shipper'],
        canEdit: true,
        profileCompleted: true,
        isIdentityApproved: true,
        verification: {
          verificationId: 'ver-shipper-001',
          status: 'Approved',
          submissionNumber: 1,
          canEdit: true,
          submittedAtUtc: '2026-12-01T10:00:00Z',
          reviewedAtUtc: '2026-12-01T12:00:00Z',
          publicNotes: null,
        },
        accountStatus: 'Active',
        isRestrictedAccess: false,
      }
    case 'shipper_commercial':
      return {
        userId: 'usr-shipper-002',
        ownerAccountId: 'acc-shipper-002',
        phoneNumber: '+967772223344',
        fullName: 'شركة المدار للتجارة والتوريد (صنعاء)',
        accountType: 'Shipper',
        profileType: 'Shipper',
        shipperKind: 'Establishment',
        commercialProfile: {
          status: 'Approved',
          shipperKind: 'Establishment',
          establishmentName: 'شركة المدار للتجارة والتوريد',
          commercialRegisterNumber: '1010458921',
          expiresAtUtc: '2027-08-15T00:00:00Z',
        },
        roles: ['Shipper'],
        canEdit: true,
        profileCompleted: true,
        isIdentityApproved: true,
        verification: {
          verificationId: 'ver-shipper-002',
          status: 'Approved',
          submissionNumber: 1,
          canEdit: true,
          submittedAtUtc: '2026-12-01T10:00:00Z',
          reviewedAtUtc: '2026-12-01T12:00:00Z',
          publicNotes: null,
        },
        accountStatus: 'Active',
        isRestrictedAccess: false,
      }
    case 'partner_company':
      return {
        userId: 'usr-partner-001',
        ownerAccountId: 'acc-partner-001',
        phoneNumber: '+967773334455',
        fullName: 'شركة روافد اليمن للنقل الموحد',
        accountType: 'TransportPartner',
        profileType: 'TransportPartner',
        partnerType: 'Company',
        roles: ['TransportPartner'],
        canEdit: true,
        profileCompleted: true,
        isIdentityApproved: true,
        verification: {
          verificationId: 'ver-partner-001',
          status: 'Approved',
          submissionNumber: 1,
          canEdit: true,
          submittedAtUtc: '2026-12-01T09:00:00Z',
          reviewedAtUtc: '2026-12-01T11:30:00Z',
          publicNotes: null,
        },
        accountStatus: 'Active',
        isRestrictedAccess: false,
      }
    case 'partner_office':
      return {
        userId: 'usr-partner-002',
        ownerAccountId: 'acc-partner-002',
        phoneNumber: '+967774445566',
        fullName: 'مكتب النخبة للخدمات اللوجستية (الحديدة)',
        accountType: 'TransportPartner',
        profileType: 'TransportPartner',
        partnerType: 'Office',
        roles: ['TransportPartner'],
        canEdit: true,
        profileCompleted: true,
        isIdentityApproved: true,
        verification: {
          verificationId: 'ver-partner-002',
          status: 'Approved',
          submissionNumber: 1,
          canEdit: true,
          submittedAtUtc: '2026-12-01T09:00:00Z',
          reviewedAtUtc: '2026-12-01T11:30:00Z',
          publicNotes: null,
        },
        accountStatus: 'Active',
        isRestrictedAccess: false,
      }
    case 'driver_mobile_only':
      return {
        userId: 'usr-driver-001',
        ownerAccountId: 'acc-driver-001',
        phoneNumber: '+967775556677',
        fullName: 'سعد علي الحاشدي',
        accountType: 'IndependentDriver',
        profileType: 'IndependentDriver',
        roles: ['IndependentDriver'],
        canEdit: false,
        profileCompleted: true,
        isIdentityApproved: true,
        verification: null,
        accountStatus: 'Active',
        isRestrictedAccess: false,
      }
    case 'admin_isolated':
      return {
        userId: 'usr-admin-001',
        ownerAccountId: 'acc-admin-001',
        phoneNumber: '+967770000001',
        fullName: 'مشرف منصة حمولة',
        accountType: 'SuperAdmin',
        profileType: 'Admin',
        roles: ['SuperAdmin'],
        canEdit: true,
        profileCompleted: true,
        isIdentityApproved: true,
        verification: null,
        accountStatus: 'Active',
        isRestrictedAccess: false,
      }
  }
}

export const mockSessionStore = {
  getStoredUser(): CurrentUserInfo | null {
    const ls = typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined
    if (!ls) return null
    try {
      const raw = ls.getItem(MOCK_USER_STORAGE_KEY)
      return raw ? (JSON.parse(raw) as CurrentUserInfo) : null
    } catch {
      return null
    }
  },

  setStoredUser(user: CurrentUserInfo | null) {
    const ls = typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined
    if (!ls) return
    if (!user) {
      ls.removeItem(MOCK_USER_STORAGE_KEY)
      return
    }
    ls.setItem(MOCK_USER_STORAGE_KEY, JSON.stringify(user))
  },

  savePendingRegistration(
    fullName: string,
    phoneNumber: string,
    accountType: string,
    extra?: {
      partnerType?: TransportPartnerType
      shipperKind?: BusinessShipperKind
      establishmentName?: string
    }
  ) {
    const ss = typeof globalThis !== 'undefined' ? globalThis.sessionStorage : undefined
    if (!ss) return
    ss.setItem(MOCK_REG_NAME_KEY, fullName.trim())
    ss.setItem(MOCK_REG_PHONE_KEY, normalizeMockPhone(phoneNumber))
    ss.setItem(MOCK_REG_TYPE_KEY, accountType)
    if (extra?.partnerType) ss.setItem(MOCK_REG_PARTNER_TYPE_KEY, extra.partnerType)
    else ss.removeItem(MOCK_REG_PARTNER_TYPE_KEY)
    if (extra?.shipperKind) ss.setItem(MOCK_REG_SHIPPER_KIND_KEY, extra.shipperKind)
    else ss.removeItem(MOCK_REG_SHIPPER_KIND_KEY)
    if (extra?.establishmentName) ss.setItem(MOCK_REG_EST_NAME_KEY, extra.establishmentName.trim())
    else ss.removeItem(MOCK_REG_EST_NAME_KEY)
  },

  buildUserFromRegistration(): CurrentUserInfo {
    const ss = typeof globalThis !== 'undefined' ? globalThis.sessionStorage : undefined
    const fullName = ss?.getItem(MOCK_REG_NAME_KEY) || 'مستخدم جديد'
    const phoneNumber = ss?.getItem(MOCK_REG_PHONE_KEY) || '+967770000000'
    const accountType = ss?.getItem(MOCK_REG_TYPE_KEY) || 'Shipper'
    const regPartnerType = ss?.getItem(MOCK_REG_PARTNER_TYPE_KEY) as TransportPartnerType | null
    const regShipperKind = ss?.getItem(MOCK_REG_SHIPPER_KIND_KEY) as BusinessShipperKind | null
    const estName = ss?.getItem(MOCK_REG_EST_NAME_KEY)

    const isPartner = accountType === 'TransportPartner'
    return {
      userId: `usr-mock-${Date.now()}`,
      ownerAccountId: `acc-mock-${Date.now()}`,
      phoneNumber,
      fullName: estName || fullName,
      accountType: isPartner ? 'TransportPartner' : 'Shipper',
      profileType: isPartner ? 'TransportPartner' : 'Shipper',
      partnerType: isPartner ? (regPartnerType || 'Company') : null,
      shipperKind: isPartner ? null : (regShipperKind || 'Individual'),
      commercialProfile: isPartner
        ? null
        : regShipperKind === 'Establishment' || estName
          ? {
              status: 'Approved',
              shipperKind: regShipperKind || 'Establishment',
              establishmentName: estName || fullName,
            }
          : { status: 'None', shipperKind: null },
      roles: [isPartner ? 'TransportPartner' : 'Shipper'],
      canEdit: true,
      profileCompleted: true,
      isIdentityApproved: true,
      verification: {
        verificationId: `ver-mock-${Date.now()}`,
        status: 'Approved',
        submissionNumber: 1,
        canEdit: true,
        submittedAtUtc: new Date().toISOString(),
        reviewedAtUtc: new Date().toISOString(),
        publicNotes: null,
      },
      accountStatus: 'Active',
      isRestrictedAccess: false,
    }
  },

  loginByPhone(phoneNumber: string, preferredPortal?: 'shipper' | 'partner'): CurrentUserInfo {
    const clean = normalizeMockPhone(phoneNumber)
    const existing = mockSessionStore.getStoredUser()
    if (existing && normalizeMockPhone(existing.phoneNumber) === clean) {
      return existing
    }
    if (clean.endsWith('112233') || clean.endsWith('2233')) {
      return buildDemoUser('shipper_regular')
    }
    if (clean.endsWith('223344') || clean.endsWith('3344') || clean.includes('commercial')) {
      return buildDemoUser('shipper_commercial')
    }
    if (clean.endsWith('334455') || clean.endsWith('4455') || clean.includes('company')) {
      return buildDemoUser('partner_company')
    }
    if (clean.endsWith('445566') || clean.endsWith('5566') || clean.includes('office')) {
      return buildDemoUser('partner_office')
    }
    if (clean.endsWith('556677') || clean.endsWith('6677') || clean.includes('driver')) {
      return buildDemoUser('driver_mobile_only')
    }
    if (clean.endsWith('000001') || clean.endsWith('0001') || clean.includes('admin')) {
      return buildDemoUser('admin_isolated')
    }
    if (preferredPortal === 'partner') {
      return {
        ...buildDemoUser('partner_company'),
        phoneNumber: clean || '+967773334455',
      }
    }
    return {
      ...buildDemoUser('shipper_regular'),
      phoneNumber: clean || '+967771112233',
    }
  },

  updatePartnerType(partnerType: TransportPartnerType): CurrentUserInfo | null {
    const user = mockSessionStore.getStoredUser()
    if (!user) return null
    const updated: CurrentUserInfo = { ...user, partnerType }
    mockSessionStore.setStoredUser(updated)
    return updated
  },

  upgradeShipperCommercialProfile(
    shipperKind: BusinessShipperKind,
    establishmentName?: string | null,
    commercialRegisterNumber?: string | null
  ): CurrentUserInfo | null {
    const user = mockSessionStore.getStoredUser()
    if (!user) return null
    const updated: CurrentUserInfo = {
      ...user,
      shipperKind,
      commercialProfile: {
        status: 'Submitted',
        shipperKind,
        establishmentName: establishmentName || user.fullName,
        commercialRegisterNumber: commercialRegisterNumber || '1010998877',
      },
    }
    mockSessionStore.setStoredUser(updated)
    return updated
  },
}
