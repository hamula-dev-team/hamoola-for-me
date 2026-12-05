import {
  createUnifiedAuthService,
  localizeApiError,
  type TransportPartnerType,
} from '@hamoola/web-core'
import { apiClient, tokenStorage } from '../../../core/api/apiClient'
import type {
  ApiResponse,
  DraftDocumentViewDto,
  DraftReadinessDto,
  PersonalIdentityDraftData,
  SubmitDraftResponse,
  UserProfileDraftViewDto,
} from '../../../core/api/types'

const unifiedAuth = createUnifiedAuthService({ apiClient, tokenStorage })

function unwrap<T>(res: ApiResponse<T>, fallback: string): T {
  if (!res.succeeded || res.data === null || res.data === undefined) {
    throw new Error(res.message || fallback)
  }
  return res.data
}

export type UnifiedCompanyActivityKind =
  | 'GeneralFreight'
  | 'RefrigeratedTransport'
  | 'HeavyHaul'
  | 'HazardousMaterials'
  | 'ParcelAndCourier'
  | 'FleetOperator'

export type UnifiedOfficeActivityKind = 'CargoTransportOffice' | 'CargoTransportAgency'
export type UnifiedPartnerActivityKind = UnifiedCompanyActivityKind | UnifiedOfficeActivityKind

export type LegacyCompanyActivityKind =
  | 'GeneralCargo'
  | 'RefrigeratedFrozen'
  | 'Containers'
  | 'PetroleumDerivatives'
  | 'HazardousMaterials'
  | 'HeavyExceptionalLoads'

export const COMPANY_PARTNER_ACTIVITIES: Array<{ id: UnifiedCompanyActivityKind; label: string }> = [
  { id: 'GeneralFreight', label: 'نقل البضائع العامة' },
  { id: 'RefrigeratedTransport', label: 'النقل المبرد والمجمد' },
  { id: 'HeavyHaul', label: 'الأحمال الثقيلة والاستثنائية' },
  { id: 'HazardousMaterials', label: 'نقل المواد الخطرة' },
  { id: 'ParcelAndCourier', label: 'الطرود والتوصيل السريع' },
  { id: 'FleetOperator', label: 'تشغيل الأساطيل اللوجستية' },
]

export const OFFICE_PARTNER_ACTIVITIES: Array<{ id: UnifiedOfficeActivityKind; label: string }> = [
  { id: 'CargoTransportOffice', label: 'مكتب نقل بضائع' },
  { id: 'CargoTransportAgency', label: 'وكالة نقل بضائع' },
]

export interface TransportPartnerOverviewDto {
  userProfileId: string
  partnerType: TransportPartnerType
  partnerTypeLabel: string
  accountVerificationStatus: string
  isIdentityApproved: boolean
  isFoundationApproved: boolean
  foundationVerifiedVersion: number
  selectedActivityKinds: string[]
  commissionSchedule: {
    partnerType: TransportPartnerType
    scheduleCode: string
    defaultPlatformFeePercent: number
  }
  isOperationalEligible: boolean
  blockingReasons: string[]
}

export interface TransportPartnerFoundationDraftDto {
  draftId: string
  transportPartnerProfileId: string
  partnerType: TransportPartnerType
  status: string
  legalEntityName?: string | null
  entityNameEn?: string | null
  commercialRegistrationNumber?: string | null
  commercialIssuingOffice?: string | null
  commercialRegistrationDate?: string | null
  commercialRenewalOrExpiryDate?: string | null
  taxNumber?: string | null
  legalFormCode?: string | null
  formationDocumentNumber?: string | null
  formationDate?: string | null
  foundationDocumentId?: string | null
  commercialRegistryDocumentId?: string | null
  selectedActivityKinds: string[]
  reviewNotes?: string | null
  updatedAtUtc: string
}

export interface SaveTransportPartnerFoundationDraftRequest {
  partnerType?: TransportPartnerType | null
  legalEntityName?: string | null
  entityNameEn?: string | null
  commercialRegistrationNumber?: string | null
  commercialIssuingOffice?: string | null
  commercialRegistrationDate?: string | null
  commercialRenewalOrExpiryDate?: string | null
  taxNumber?: string | null
  legalFormCode?: string | null
  formationDocumentNumber?: string | null
  formationDate?: string | null
  foundationDocumentId?: string | null
  commercialRegistryDocumentId?: string | null
  selectedActivityKinds?: UnifiedPartnerActivityKind[] | null
}

export interface TransportPartnerLicenseDraftDto {
  draftId: string
  transportPartnerProfileId: string
  activityKind: string
  status: string
  licenseNumber?: string | null
  issuingAuthority?: string | null
  issueDate?: string | null
  expiryDate?: string | null
  licenseDocumentId?: string | null
  reviewNotes?: string | null
  updatedAtUtc: string
}

export interface SaveTransportPartnerLicenseDraftRequest {
  activityKind: UnifiedPartnerActivityKind
  licenseNumber?: string | null
  issuingAuthority?: string | null
  issueDate?: string | null
  expiryDate?: string | null
  licenseDocumentId?: string | null
}

export interface TransportPartnerEligibilityDto {
  isEligible: boolean
  partnerType: TransportPartnerType
  commissionSchedule: {
    partnerType: TransportPartnerType
    scheduleCode: string
    defaultPlatformFeePercent: number
  }
  isIdentityApproved: boolean
  isFoundationApproved: boolean
  hasActiveApprovedLicense: boolean
  activeApprovedActivities: string[]
  blockingReasons: string[]
}

export interface FleetDriverSummaryDto {
  driverUserProfileId: string
  driverUserId: string
  fullName: string
  phoneNumberE164: string
  fleetStatus: string
  isIdentityApproved: boolean
  isDriverLicenseApproved: boolean
  assignedByPartnerAtUtc?: string | null
  assignedVehicle?: {
    vehicleId: string
    plateNumber: string
    vehicleType: string
    bodyType: string
  } | null
}

export interface FleetVehicleSummaryDto {
  vehicleId: string
  unitRole: string
  vehicleType: string
  bodyType: string
  plateNumber: string
  chassisNumber: string
  manufactureYear: number
  maxPayloadKg: number
  availabilityStatus?: string
  assignedFleetDriverUserProfileId?: string | null
  assignedDriverName?: string | null
}

export interface RegisterFleetVehicleRequest {
  unitRole: string
  vehicleType: string
  bodyType: string
  plateNumber: string
  chassisNumber: string
  manufactureYear: number
  maxPayloadKg: number
  inputPayloadUnit: string
  volumeCapacityCubicMeters: number
  make?: string | null
  model?: string | null
  color?: string | null
}

export interface CompanyLegalFormOption {
  id: string
  code: string
  arabicName?: string
  nameAr?: string
  englishName?: string
  nameEn?: string
}

export interface TransportLicenseAuthorityOption {
  id: string
  arabicName?: string
  nameAr?: string
  englishName?: string
  nameEn?: string
  governorateCode?: string
  governorateNameAr?: string
}

export const partnerOnboardingService = {
  // Stage 1: Common Personal Identity
  getIdentityDraft: (): Promise<UserProfileDraftViewDto> => unifiedAuth.getPersonalIdentityDraft(),

  saveIdentityDraft: async (
    expectedEditVersion: number,
    identityData: PersonalIdentityDraftData
  ): Promise<UserProfileDraftViewDto> => {
    try {
      return await unifiedAuth.updatePersonalIdentityDraft(expectedEditVersion, identityData)
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حفظ مسودة الهوية الشخصية.'))
    }
  },

  uploadIdentityDoc: async (
    documentType: string,
    expectedEditVersion: number,
    file: File
  ): Promise<DraftDocumentViewDto> => {
    try {
      return await unifiedAuth.uploadPersonalIdentityDocument(documentType, expectedEditVersion, file)
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر رفع وثيقة الهوية.'))
    }
  },

  deleteIdentityDoc: async (documentId: string, expectedEditVersion: number): Promise<void> => {
    try {
      await unifiedAuth.deletePersonalIdentityDocument(documentId, expectedEditVersion)
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حذف وثيقة الهوية.'))
    }
  },

  getIdentityReadiness: (): Promise<DraftReadinessDto> => unifiedAuth.getPersonalIdentityReadiness(),

  submitIdentityDraft: async (expectedEditVersion: number): Promise<SubmitDraftResponse> => {
    try {
      return await unifiedAuth.submitPersonalIdentityDraft(expectedEditVersion)
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر إرسال الهوية للمراجعة.'))
    }
  },

  // Unified TransportPartner APIs (/api/user-management/transport-partners/me/*)
  getOverview: async (): Promise<TransportPartnerOverviewDto | null> => {
    try {
      const res = await apiClient.get<ApiResponse<TransportPartnerOverviewDto>>(
        '/api/user-management/transport-partners/me'
      )
      return res.succeeded ? res.data : null
    } catch {
      return null
    }
  },

  setPartnerType: async (partnerType: TransportPartnerType): Promise<TransportPartnerOverviewDto> => {
    try {
      const res = await apiClient.put<ApiResponse<TransportPartnerOverviewDto>>(
        '/api/user-management/transport-partners/me/partner-type',
        { partnerType }
      )
      return unwrap(res, 'تعذر تحديد نوع شريك النقل.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر تحديث نوع شريك النقل.'))
    }
  },

  getPartnerFoundationDraft: async (): Promise<TransportPartnerFoundationDraftDto> => {
    const res = await apiClient.get<ApiResponse<TransportPartnerFoundationDraftDto>>(
      '/api/user-management/transport-partners/me/draft/foundation'
    )
    return unwrap(res, 'تعذر تحميل مسودة التأسيس لشريك النقل.')
  },

  savePartnerFoundationDraft: async (
    payload: SaveTransportPartnerFoundationDraftRequest
  ): Promise<TransportPartnerFoundationDraftDto> => {
    try {
      const res = await apiClient.put<ApiResponse<TransportPartnerFoundationDraftDto>>(
        '/api/user-management/transport-partners/me/draft/foundation',
        payload
      )
      return unwrap(res, 'تعذر حفظ مسودة التأسيس.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حفظ مسودة التأسيس.'))
    }
  },

  submitPartnerFoundationDraft: async (): Promise<TransportPartnerFoundationDraftDto> => {
    try {
      const res = await apiClient.post<ApiResponse<TransportPartnerFoundationDraftDto>>(
        '/api/user-management/transport-partners/me/draft/foundation/submit',
        {}
      )
      return unwrap(res, 'تعذر إرسال ملف التأسيس للمراجعة.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر إرسال ملف التأسيس للمراجعة.'))
    }
  },

  getPartnerLicenseDrafts: async (): Promise<TransportPartnerLicenseDraftDto[]> => {
    const res = await apiClient.get<ApiResponse<TransportPartnerLicenseDraftDto[]>>(
      '/api/user-management/transport-partners/me/draft/licenses'
    )
    return unwrap(res, 'تعذر تحميل تراخيص النشاط.')
  },

  savePartnerLicenseDraft: async (
    payload: SaveTransportPartnerLicenseDraftRequest
  ): Promise<TransportPartnerLicenseDraftDto> => {
    try {
      const res = await apiClient.put<ApiResponse<TransportPartnerLicenseDraftDto>>(
        '/api/user-management/transport-partners/me/draft/licenses',
        payload
      )
      return unwrap(res, 'تعذر حفظ مسودة الترخيص.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حفظ مسودة الترخيص.'))
    }
  },

  submitPartnerLicenseDraft: async (
    draftId: string
  ): Promise<TransportPartnerLicenseDraftDto> => {
    try {
      const res = await apiClient.post<ApiResponse<TransportPartnerLicenseDraftDto>>(
        `/api/user-management/transport-partners/me/draft/licenses/${draftId}/submit`,
        {}
      )
      return unwrap(res, 'تعذر إرسال ملف الترخيص للمراجعة.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر إرسال ملف الترخيص للمراجعة.'))
    }
  },

  getPartnerEligibility: async (): Promise<TransportPartnerEligibilityDto | null> => {
    try {
      const res = await apiClient.get<ApiResponse<TransportPartnerEligibilityDto>>(
        '/api/user-management/transport-partners/me/eligibility'
      )
      return res.succeeded ? res.data : null
    } catch {
      return null
    }
  },

  uploadUserManagementDocument: async (
    documentType: string,
    file: File
  ): Promise<{ id: string; originalFileName?: string }> => {
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('documentType', documentType)
      const res = await apiClient.upload<ApiResponse<{ id: string; originalFileName?: string }>>(
        '/api/user-management/documents/upload',
        fd
      )
      return unwrap(res, 'تعذر رفع الوثيقة.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر رفع الوثيقة.'))
    }
  },

  // Live Fleet Drivers API (/api/user-management/transport-partners/me/fleet-drivers)
  getFleetDrivers: async (): Promise<FleetDriverSummaryDto[]> => {
    const res = await apiClient.get<ApiResponse<FleetDriverSummaryDto[]>>(
      '/api/user-management/transport-partners/me/fleet-drivers'
    )
    return unwrap(res, 'تعذر تحميل قائمة سائقي الأسطول.')
  },

  addFleetDriver: async (fullName: string, phoneNumber: string): Promise<FleetDriverSummaryDto> => {
    try {
      const res = await apiClient.post<ApiResponse<FleetDriverSummaryDto>>(
        '/api/user-management/transport-partners/me/fleet-drivers',
        { fullName, phoneNumber }
      )
      return unwrap(res, 'تعذر إضافة سائق الأسطول.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر إضافة سائق الأسطول.'))
    }
  },

  updateFleetDriverStatus: async (
    driverUserProfileId: string,
    action: 'Suspend' | 'Reactivate' | 'Unlink',
    reason?: string
  ): Promise<FleetDriverSummaryDto> => {
    try {
      const res = await apiClient.put<ApiResponse<FleetDriverSummaryDto>>(
        `/api/user-management/transport-partners/me/fleet-drivers/${driverUserProfileId}/status`,
        { action, reason: reason || null }
      )
      return unwrap(res, 'تعذر تحديث حالة سائق الأسطول.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر تحديث حالة سائق الأسطول.'))
    }
  },

  // Live Fleet Vehicles API (/api/transport-resources/transport-partners/me/fleet/*)
  getFleetVehicles: async (): Promise<FleetVehicleSummaryDto[]> => {
    const res = await apiClient.get<ApiResponse<FleetVehicleSummaryDto[]>>(
      '/api/transport-resources/transport-partners/me/fleet/vehicles'
    )
    return unwrap(res, 'تعذر تحميل مركبات الأسطول.')
  },

  registerFleetVehicle: async (
    payload: RegisterFleetVehicleRequest
  ): Promise<FleetVehicleSummaryDto> => {
    try {
      const res = await apiClient.post<ApiResponse<FleetVehicleSummaryDto>>(
        '/api/transport-resources/transport-partners/me/fleet/vehicles',
        payload
      )
      return unwrap(res, 'تعذر تسجيل المركبة.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر تسجيل المركبة.'))
    }
  },

  assignFleetVehicleToDriver: async (
    fleetDriverUserProfileId: string,
    vehicleId: string,
    notes?: string
  ): Promise<unknown> => {
    try {
      const res = await apiClient.post<ApiResponse<unknown>>(
        '/api/transport-resources/transport-partners/me/fleet/assignments',
        { fleetDriverUserProfileId, vehicleId, notes: notes || null }
      )
      return unwrap(res, 'تعذر إسناد المركبة إلى السائق.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر إسناد المركبة إلى السائق.'))
    }
  },

  unassignFleetDriver: async (fleetDriverUserProfileId: string): Promise<void> => {
    try {
      await apiClient.delete(
        `/api/transport-resources/transport-partners/me/fleet/assignments/${fleetDriverUserProfileId}`
      )
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر فك إسناد المركبة عن السائق.'))
    }
  },

  // Catalogs
  getLegalForms: async (): Promise<CompanyLegalFormOption[]> => {
    try {
      const res = await apiClient.get<ApiResponse<CompanyLegalFormOption[]>>(
        '/api/user-management/company-legal-forms',
        { skipAuth: true }
      )
      return res.succeeded && Array.isArray(res.data) ? res.data : []
    } catch {
      return []
    }
  },

  getLicenseAuthorities: async (): Promise<TransportLicenseAuthorityOption[]> => {
    try {
      const res = await apiClient.get<ApiResponse<TransportLicenseAuthorityOption[]>>(
        '/api/user-management/transport-license-authorities',
        { skipAuth: true }
      )
      return res.succeeded && Array.isArray(res.data) ? res.data : []
    } catch {
      return []
    }
  },
}
