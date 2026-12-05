import { createUnifiedAuthService, localizeApiError } from '@hamoola/web-core'
import { apiClient, tokenStorage } from '../../../core/api/apiClient'
import type {
  ApiResponse,
  DraftDocumentViewDto,
  DraftReadinessDto,
  PersonalIdentityDraftData,
  SubmitDraftResponse,
  UserProfileDraftViewDto,
} from '../../../core/api/types'

export type TransportOfficeActivityKind = 'CargoTransportOffice' | 'CargoTransportAgency'
export type EntityLegalNature = 'SoleProprietorship' | 'Company'
export type RepresentationBasis =
  | 'CompanyDocuments'
  | 'AdministrativeAppointment'
  | 'CompanyAuthorization'
  | 'LegalPowerOfAttorney'

export interface CompanyLegalFormOption {
  id: string
  code: string
  arabicName?: string
  nameAr?: string
  englishName?: string
  nameEn?: string
  allowsCombinedFormationDocument?: boolean
  requiredDocumentTypesJson?: string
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

export interface TransportOfficeFoundationDraftData {
  commercialRegistrationNumber?: string | null
  legalEntityName?: string | null
  registeredCommercialActivitiesText?: string | null
  commercialIssuingOffice?: string | null
  commercialRegistrationDate?: string | null
  commercialRenewalOrExpiryDate?: string | null
  entityLegalNature?: EntityLegalNature | null
  legalFormCode?: string | null
  otherLegalFormName?: string | null
  formationDocumentNumber?: string | null
  formationDate?: string | null
  representativeCapacity?: string | null
  representationBasis?: RepresentationBasis | null
  authorizationDocumentNumber?: string | null
  authorizationIssueDate?: string | null
  authorizationIssuingAuthority?: string | null
  authorizationExpiryDate?: string | null
  chamberMembershipNumber?: string | null
  chamberIssuingAuthority?: string | null
  chamberCardExpiryDate?: string | null
}

export interface TransportOfficeFoundationDraftView {
  draftId: string
  userProfileId: string
  draftStatus: string
  editVersion: number
  submissionCycleId: string
  isFoundationApproved: boolean
  foundationVerifiedVersion: number
  foundation: TransportOfficeFoundationDraftData | null
  documents: DraftDocumentViewDto[]
  updatedAtUtc: string
}

export interface TransportOfficeLicenseDraftData {
  activityKind: TransportOfficeActivityKind
  transportLicenseNumber?: string | null
  issuingAuthorityId?: string | null
  isOtherIssuingAuthority: boolean
  customIssuingAuthorityName?: string | null
  licenseGovernorateCode?: string | null
  licenseBranchName?: string | null
  licensedEntityName?: string | null
  licensedActivityText?: string | null
  transportCategory?: string | null
  licenseIssueDate?: string | null
  licenseExpiryDate?: string | null
}

export interface TransportOfficeLicenseDraftView {
  draftId: string
  userProfileId: string
  activityKind: TransportOfficeActivityKind
  draftStatus: string
  editVersion: number
  submissionCycleId: string
  currentAuthorizationStatus: string
  license: TransportOfficeLicenseDraftData | null
  documents: DraftDocumentViewDto[]
  updatedAtUtc: string
}

export interface TransportOfficeSubmissionResult {
  verificationRequestId: string
  snapshotId: string
  submissionNumber: number
  submissionCycleId: string
  requestStatus: string
  editVersion: number
  submittedAtUtc: string
}

export interface TransportOfficeOperationalEligibility {
  userProfileId: string
  verificationStatus: string
  isIdentityApproved: boolean
  isFoundationApproved: boolean
  isOfficeApproved: boolean
  activities: Array<{
    activityKind: TransportOfficeActivityKind
    authorizationStatus: string
    isApproved: boolean
    isOperationallyEligible: boolean
    licenseExpiryDate?: string | null
    blockingReasons: string[]
  }>
}

function unwrap<T>(res: ApiResponse<T>, fallback: string): T {
  if (!res.succeeded || res.data === null || res.data === undefined) {
    throw new Error(res.message || fallback)
  }
  return res.data
}

const unifiedAuth = createUnifiedAuthService({ apiClient, tokenStorage })

export const officeOnboardingService = {
  // Stage 1: Personal Identity
  getIdentityDraft: async (): Promise<UserProfileDraftViewDto> => {
    try {
      return await unifiedAuth.getPersonalIdentityDraft()
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر تحميل بيانات الهوية الشخصية.'))
    }
  },

  saveIdentityDraft: async (
    expectedEditVersion: number,
    data: PersonalIdentityDraftData
  ): Promise<UserProfileDraftViewDto> => {
    try {
      return await unifiedAuth.updatePersonalIdentityDraft(expectedEditVersion, data)
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حفظ بيانات الهوية الشخصية.'))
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
      throw new Error(localizeApiError(err, 'تعذر حذف الوثيقة.'))
    }
  },

  getIdentityReadiness: async (): Promise<DraftReadinessDto> => {
    return unifiedAuth.getPersonalIdentityReadiness()
  },

  submitIdentityDraft: async (expectedEditVersion: number): Promise<SubmitDraftResponse> => {
    try {
      return await unifiedAuth.submitPersonalIdentityDraft(expectedEditVersion)
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر إرسال الهوية للمراجعة.'))
    }
  },

  resumeIdentityDraft: async (expectedEditVersion?: number): Promise<UserProfileDraftViewDto> => {
    try {
      return await unifiedAuth.resumePersonalIdentityDraft(expectedEditVersion)
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر استئناف التعديل.'))
    }
  },

  // Stage 2: Foundation
  getFoundationDraft: async (): Promise<TransportOfficeFoundationDraftView> => {
    const res = await apiClient.get<ApiResponse<TransportOfficeFoundationDraftView>>(
      '/api/user-management/transport-offices/me/draft/foundation'
    )
    return unwrap(res, 'تعذر تحميل مسودة بيانات التأسيس.')
  },

  saveFoundationDraft: async (
    expectedEditVersion: number,
    data: TransportOfficeFoundationDraftData
  ): Promise<TransportOfficeFoundationDraftView> => {
    try {
      const res = await apiClient.put<ApiResponse<TransportOfficeFoundationDraftView>>(
        '/api/user-management/transport-offices/me/draft/foundation',
        { expectedEditVersion, ...data }
      )
      return unwrap(res, 'تعذر حفظ بيانات التأسيس.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حفظ بيانات التأسيس.'))
    }
  },

  uploadFoundationDoc: async (
    documentType: string,
    expectedEditVersion: number,
    file: File
  ): Promise<DraftDocumentViewDto> => {
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('documentType', documentType)
      fd.append('expectedEditVersion', String(expectedEditVersion))
      const res = await apiClient.upload<ApiResponse<DraftDocumentViewDto>>(
        '/api/user-management/transport-offices/me/draft/foundation/documents',
        fd
      )
      return unwrap(res, 'تعذر رفع وثيقة التأسيس.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر رفع وثيقة التأسيس.'))
    }
  },

  deleteFoundationDoc: async (documentId: string, expectedEditVersion: number): Promise<void> => {
    try {
      await apiClient.delete(
        `/api/user-management/transport-offices/me/draft/foundation/documents/${documentId}?expectedEditVersion=${expectedEditVersion}`
      )
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حذف الوثيقة.'))
    }
  },

  getFoundationReadiness: async (): Promise<DraftReadinessDto> => {
    const res = await apiClient.get<ApiResponse<DraftReadinessDto>>(
      '/api/user-management/transport-offices/me/draft/foundation/readiness'
    )
    return unwrap(res, 'تعذر فحص جاهزية التأسيس.')
  },

  submitFoundationDraft: async (
    expectedEditVersion: number
  ): Promise<TransportOfficeSubmissionResult> => {
    try {
      const res = await apiClient.post<ApiResponse<TransportOfficeSubmissionResult>>(
        '/api/user-management/transport-offices/me/draft/foundation/submit',
        { expectedEditVersion }
      )
      return unwrap(res, 'تعذر إرسال ملف التأسيس للمراجعة.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر إرسال ملف التأسيس للمراجعة.'))
    }
  },

  // Stage 2: Activity Licenses
  getLicenseDraft: async (
    activityKind: TransportOfficeActivityKind
  ): Promise<TransportOfficeLicenseDraftView> => {
    const res = await apiClient.get<ApiResponse<TransportOfficeLicenseDraftView>>(
      `/api/user-management/transport-offices/me/draft/licenses/${activityKind}`
    )
    return unwrap(res, 'تعذر تحميل مسودة الترخيص.')
  },

  saveLicenseDraft: async (
    activityKind: TransportOfficeActivityKind,
    expectedEditVersion: number,
    data: Omit<TransportOfficeLicenseDraftData, 'activityKind'>
  ): Promise<TransportOfficeLicenseDraftView> => {
    try {
      const res = await apiClient.put<ApiResponse<TransportOfficeLicenseDraftView>>(
        `/api/user-management/transport-offices/me/draft/licenses/${activityKind}`,
        { expectedEditVersion, ...data }
      )
      return unwrap(res, 'تعذر حفظ مسودة الترخيص.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حفظ مسودة الترخيص.'))
    }
  },

  uploadLicenseDoc: async (
    activityKind: TransportOfficeActivityKind,
    documentType: string,
    expectedEditVersion: number,
    file: File
  ): Promise<DraftDocumentViewDto> => {
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('documentType', documentType)
      fd.append('expectedEditVersion', String(expectedEditVersion))
      const res = await apiClient.upload<ApiResponse<DraftDocumentViewDto>>(
        `/api/user-management/transport-offices/me/draft/licenses/${activityKind}/documents`,
        fd
      )
      return unwrap(res, 'تعذر رفع وثيقة الترخيص.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر رفع وثيقة الترخيص.'))
    }
  },

  getLicenseReadiness: async (
    activityKind: TransportOfficeActivityKind
  ): Promise<DraftReadinessDto> => {
    const res = await apiClient.get<ApiResponse<DraftReadinessDto>>(
      `/api/user-management/transport-offices/me/draft/licenses/${activityKind}/readiness`
    )
    return unwrap(res, 'تعذر فحص جاهزية الترخيص.')
  },

  submitLicenseDraft: async (
    activityKind: TransportOfficeActivityKind,
    expectedEditVersion: number
  ): Promise<TransportOfficeSubmissionResult> => {
    try {
      const res = await apiClient.post<ApiResponse<TransportOfficeSubmissionResult>>(
        `/api/user-management/transport-offices/me/draft/licenses/${activityKind}/submit`,
        { expectedEditVersion }
      )
      return unwrap(res, 'تعذر إرسال ملف الترخيص للمراجعة.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر إرسال ملف الترخيص للمراجعة.'))
    }
  },

  // Catalogs & Eligibility
  getOperationalEligibility: async (): Promise<TransportOfficeOperationalEligibility | null> => {
    try {
      const res = await apiClient.get<ApiResponse<TransportOfficeOperationalEligibility>>(
        '/api/user-management/transport-offices/me/operational-eligibility'
      )
      return res.succeeded ? res.data : null
    } catch {
      return null
    }
  },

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
