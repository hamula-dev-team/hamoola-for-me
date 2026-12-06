import {
  createUnifiedAuthService,
  localizeApiError,
  type ApiResponse,
  type DraftDocumentViewDto,
  type DraftReadinessDto,
  type PersonalIdentityDraftData,
  type SubmitDraftResponse,
  type UserProfileDraftViewDto,
} from '@hamoola/web-core'
import { apiClient, tokenStorage } from '../core/api/apiClient'

export interface CommercialActivityOption {
  id: string
  code?: string
  arabicName?: string
  nameAr?: string
  englishName?: string
  nameEn?: string
}

export interface CompanyLegalFormOption {
  id: string
  code: string
  arabicName?: string
  nameAr?: string
}

export interface CompanyMerchantDraftData {
  companyLegalName?: string | null
  tradeName?: string | null
  legalForm?: string | null
  commercialRegistrationNumber?: string | null
  taxNumber?: string | null
  primaryActivityCode?: string | null
  secondaryActivitySummary?: string | null
  issuingOffice?: string | null
  registrationDate?: string | null
  renewalOrExpiryDate?: string | null
  governorate?: string | null
  registeredAddress?: string | null
  officialEmail?: string | null
  officialPhone?: string | null
  businessDescription?: string | null
  legalFormCode?: string | null
  otherLegalFormName?: string | null
  district?: string | null
  companyPurpose?: string | null
  registeredActivitiesText?: string | null
  registeredCapital?: number | null
  draftSelectedActivityIds?: string[] | null
  representative?: {
    fullName?: string | null
    identityDocumentType?: string | null
    identityDocumentNumber?: string | null
    representativeCapacity?: string | null
    authorizationExpiryDate?: string | null
    representationBasis?: string | null
  } | null
}

export interface UpdateCompanyMerchantRequest {
  expectedEditVersion: number
  companyLegalName?: string | null
  tradeName?: string | null
  legalForm?: string | null
  commercialRegistrationNumber?: string | null
  taxNumber?: string | null
  primaryActivityCode?: string | null
  issuingOffice?: string | null
  registrationDate?: string | null
  renewalOrExpiryDate?: string | null
  governorate?: string | null
  registeredAddress?: string | null
  officialEmail?: string | null
  officialPhone?: string | null
  representativeCapacity?: string | null
  representativeFullName?: string | null
  representativeIdentityDocumentNumber?: string | null
  selectedActivityIds?: string[] | null
  legalFormCode?: string | null
  otherLegalFormName?: string | null
  district?: string | null
  companyPurpose?: string | null
  registeredActivitiesText?: string | null
  representationBasis?: string | null
}

export interface CommercialMerchantDraftViewDto {
  draftId: string
  userProfileId: string
  accountType: string
  draftStatus: string
  editVersion: number
  isCommercialApproved: boolean
  companyMerchant?: CompanyMerchantDraftData | null
  selectedActivityIds: string[]
  documents: DraftDocumentViewDto[]
  updatedAtUtc: string
  rejectionInfo?: {
    rejectedAtUtc?: string | null
    rejectionReasonSummary?: string | null
    submissionNumber: number
  } | null
}

export interface CommercialSubmissionResultDto {
  verificationRequestId: string
  snapshotId: string
  submissionNumber: number
  requestStatus: string
  editVersion: number
  submittedAtUtc: string
}

function unwrap<T>(res: ApiResponse<T>, fallback: string): T {
  if (!res.succeeded || res.data === null || res.data === undefined) {
    throw new Error(res.message || fallback)
  }
  return res.data
}

const unifiedAuth = createUnifiedAuthService({ apiClient, tokenStorage })

export const commercialOnboardingService = {
  // Stage 1: Personal Identity
  getIdentityDraft: (): Promise<UserProfileDraftViewDto> => unifiedAuth.getPersonalIdentityDraft(),

  saveIdentityDraft: async (
    expectedEditVersion: number,
    data: PersonalIdentityDraftData
  ): Promise<UserProfileDraftViewDto> => {
    try {
      return await unifiedAuth.updatePersonalIdentityDraft(expectedEditVersion, data)
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حفظ الهوية الشخصية.'))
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
      throw new Error(localizeApiError(err, 'تعذر رفع الوثيقة.'))
    }
  },

  deleteIdentityDoc: async (documentId: string, expectedEditVersion: number): Promise<void> => {
    try {
      await unifiedAuth.deletePersonalIdentityDocument(documentId, expectedEditVersion)
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حذف الوثيقة.'))
    }
  },

  getIdentityReadiness: (): Promise<DraftReadinessDto> => unifiedAuth.getPersonalIdentityReadiness(),

  submitIdentityDraft: async (expectedEditVersion: number): Promise<SubmitDraftResponse> => {
    try {
      return await unifiedAuth.submitPersonalIdentityDraft(expectedEditVersion)
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر إرسال الهوية.'))
    }
  },

  // Stage 2: CompanyMerchant Commercial Draft
  getCommercialDraft: async (): Promise<CommercialMerchantDraftViewDto | null> => {
    try {
      const res = await apiClient.get<ApiResponse<CommercialMerchantDraftViewDto>>(
        '/api/user-management/merchants/me/draft/commercial'
      )
      return res.succeeded ? res.data : null
    } catch {
      return null
    }
  },

  saveCompanyDraft: async (
    payload: UpdateCompanyMerchantRequest
  ): Promise<CommercialMerchantDraftViewDto> => {
    try {
      const res = await apiClient.put<ApiResponse<CommercialMerchantDraftViewDto>>(
        '/api/user-management/merchants/me/draft/commercial/company',
        payload
      )
      return unwrap(res, 'تعذر حفظ بيانات المنشأة.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حفظ بيانات المنشأة.'))
    }
  },

  uploadCommercialDoc: async (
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
        '/api/user-management/merchants/me/draft/commercial/documents',
        fd
      )
      return unwrap(res, 'تعذر رفع الوثيقة.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر رفع الوثيقة.'))
    }
  },

  deleteCommercialDoc: async (documentId: string, expectedEditVersion: number): Promise<void> => {
    try {
      await apiClient.delete(
        `/api/user-management/merchants/me/draft/commercial/documents/${documentId}?expectedEditVersion=${expectedEditVersion}`
      )
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر حذف الوثيقة.'))
    }
  },

  getCommercialReadiness: async (): Promise<DraftReadinessDto> => {
    const res = await apiClient.get<ApiResponse<DraftReadinessDto>>(
      '/api/user-management/merchants/me/draft/commercial/readiness'
    )
    return unwrap(res, 'تعذر فحص جاهزية المنشأة.')
  },

  submitCommercialDraft: async (
    expectedEditVersion: number
  ): Promise<CommercialSubmissionResultDto> => {
    try {
      const res = await apiClient.post<ApiResponse<CommercialSubmissionResultDto>>(
        '/api/user-management/merchants/me/draft/commercial/submit',
        { expectedEditVersion }
      )
      return unwrap(res, 'تعذر إرسال ملف المنشأة.')
    } catch (err) {
      throw new Error(localizeApiError(err, 'تعذر إرسال ملف المنشأة.'))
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

  getCommercialActivities: async (): Promise<CommercialActivityOption[]> => {
    try {
      const res = await apiClient.get<ApiResponse<CommercialActivityOption[]>>(
        '/api/user-management/commercial-activities',
        { skipAuth: true }
      )
      return res.succeeded && Array.isArray(res.data) ? res.data : []
    } catch {
      return []
    }
  },
}
