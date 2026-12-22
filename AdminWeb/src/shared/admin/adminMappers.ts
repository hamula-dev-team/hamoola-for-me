import type { ServerAdminStaffProfile } from '../api/adminAuthApi.ts';
import type {
  AdminAuditLogDto,
  AdminShipperListItemDto,
  AdminVerificationRequestDto,
} from '../api/verificationAdminApi.ts';
import type {
  AdminAuditLogItem,
  AdminStaffMember,
  VerificationRequestItem,
  VerifiedCompanyRecord,
  VerifiedEntityItem,
  VerifiedIdentityRecord,
  VerifiedShipperProfile,
} from './types.ts';

export function formatServerTimestamp(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toISOString().slice(0, 16).replace('T', ' ');
}

export function mapServerRequestToItem(
  dto: AdminVerificationRequestDto,
): VerificationRequestItem {
  return {
    id: dto.requestId,
    userId: dto.userId,
    applicantName: dto.applicantName,
    applicantPhone: dto.applicantPhone,
    requestType: dto.requestType,
    subRoleLabel: dto.subRoleLabel,
    attemptNumber: dto.attemptNumber,
    status: dto.status,
    submittedAt: formatServerTimestamp(dto.submittedAt),
    reviewedAt: dto.reviewedAt ? formatServerTimestamp(dto.reviewedAt) : null,
    reviewedByStaffCode: dto.reviewedByStaffId ?? null,
    rejectionReason: dto.rejectionReason ?? null,
    isAssignedToCaller: dto.isAssignedToCaller,
    isAssignedToOther: dto.isAssignedToOther,
    assignedStaffId: dto.assignedStaffId,
    assignedStaffNameAr: dto.assignedStaffNameAr,
    assignedStaffNameEn: dto.assignedStaffNameEn,
    assignedStaffEmployeeCode: dto.assignedStaffEmployeeCode,
    assignedAt: dto.assignedAt,
    assignmentExpiresAt: dto.assignmentExpiresAt,
    assignmentVersion: dto.assignmentVersion,
    hasSavedDraft: dto.hasSavedDraft,
    reviewDraftData: dto.reviewDraftData,
    reviewDraftNotes: dto.reviewDraftNotes,
    submittedDraft: dto.submittedDraft,
    verifiedProfile: dto.status === 'APPROVED' ? dto.submittedDraft : null,
    officerEdits: {},
    documents: dto.documents.map((doc) => ({
      id: doc.id,
      requestId: dto.requestId,
      documentType: doc.documentType,
      fileName: doc.documentType,
      mimeType: doc.mimeType,
      sizeLabel: `${Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB`,
    })),
  };
}

export function mapServerShippers(items: AdminShipperListItemDto[]) {
  const shippers: VerifiedShipperProfile[] = [];
  const identities: VerifiedIdentityRecord[] = [];
  const companies: VerifiedCompanyRecord[] = [];
  const entities: VerifiedEntityItem[] = [];

  for (const dto of items) {
    const identityId = `ident-${dto.shipperId}`;
    const companyId = dto.enterpriseName ? `comp-${dto.shipperId}` : null;
    const shipperType: VerifiedShipperProfile['shipperType'] =
      dto.shipperType === 'SHIPPER_BUSINESS' ? 'BUSINESS' : 'INDIVIDUAL';
    const approvedDate = dto.approvedAt.slice(0, 10);
    const phone = [dto.countryCode, dto.phoneNumber].filter(Boolean).join('');
    const staffCode = dto.approvedByStaffCode?.trim() || '—';

    identities.push({
      id: identityId,
      userId: dto.userId,
      sourceRequestId: dto.identitySourceRequestId,
      firstName: dto.firstName,
      secondName: dto.secondName,
      thirdName: dto.thirdName,
      lastName: dto.lastName,
      fullNameAr: dto.fullName,
      phone,
      idDocumentType: dto.idDocumentType || 'NATIONAL_ID',
      nationalityCode: dto.nationalityCode.trim(),
      idNumber: dto.idNumber,
      idIssuingAuthority: dto.idIssuingAuthority || '—',
      idIssueDate: dto.idIssueDate || '',
      idExpiryDate: dto.idExpiryDate,
      placeOfBirth: dto.placeOfBirth || '—',
      dateOfBirth: dto.dateOfBirth || '',
      operationalStatus: dto.operationalStatus,
      approvedByStaffCode: staffCode,
      approvedAt: approvedDate,
      statusReason: dto.statusReason,
      documents: (dto.approvedIdentityDocuments ?? []).map((doc) => ({
        id: doc.id,
        requestId: dto.identitySourceRequestId,
        documentType: doc.documentType,
        fileName: doc.documentType,
        mimeType: doc.mimeType,
        sizeLabel: `${Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB`,
        isApprovedArchive: true,
      })),
    });

    if (companyId && dto.enterpriseName) {
      companies.push({
        id: companyId,
        personalIdentityId: identityId,
        sourceRequestId: dto.sourceRequestId,
        enterpriseName: dto.enterpriseName,
        commercialRegistrationNumber: dto.commercialRegistrationNumber ?? '',
        crExpiryDate: dto.crExpiryDate ?? '',
        operationalStatus: dto.operationalStatus,
        approvedByStaffCode: staffCode,
        approvedAt: approvedDate,
        statusReason: dto.statusReason,
        documents: (dto.approvedCompanyDocuments ?? []).map((doc) => ({
          id: doc.id,
          requestId: dto.sourceRequestId,
          documentType: doc.documentType,
          fileName: doc.documentType,
          mimeType: doc.mimeType,
          sizeLabel: `${Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB`,
          isApprovedArchive: true,
        })),
      });
    }

    shippers.push({
      id: dto.shipperId,
      portalAccountId: dto.portalAccountId,
      userId: dto.userId,
      customerCode: dto.customerCode?.trim() || null,
      shipperType,
      identityId,
      companyId,
      sourceRequestId: dto.sourceRequestId,
      operationalStatus: dto.operationalStatus,
      approvedByStaffCode: staffCode,
      approvedAt: approvedDate,
      statusReason: dto.statusReason,
    });

    entities.push({
      id: dto.shipperId,
      userId: dto.userId,
      entityKind: 'SHIPPER',
      title:
        shipperType === 'BUSINESS' && dto.enterpriseName
          ? dto.enterpriseName
          : dto.fullName,
      identifier:
        shipperType === 'BUSINESS' && dto.commercialRegistrationNumber
          ? `BUSINESS • ${dto.commercialRegistrationNumber}`
          : dto.idNumber,
      operationalStatus: dto.operationalStatus,
      statusReason: dto.statusReason,
      approvedAt: approvedDate,
    });
  }

  return { shippers, identities, companies, entities };
}

export function mapServerAuditLogs(
  items: AdminAuditLogDto[],
  isEn: boolean,
): AdminAuditLogItem[] {
  return items.map((item) => ({
    id: item.id,
    actorStaffId: item.actorStaffId,
    actorEmployeeCode: item.actorEmployeeCode,
    actorNameAr: isEn ? item.actorFullNameEn : item.actorFullNameAr,
    permissionUsed: item.permissionUsed,
    actionCode: item.actionCode,
    targetSchema: item.targetSchema,
    targetTable: item.targetTable,
    reason: item.reason,
    createdAt: formatServerTimestamp(item.createdAt),
  }));
}

export const UNAUTHENTICATED_STAFF: AdminStaffMember = {
  id: '',
  employeeCode: '',
  fullNameAr: '',
  fullNameEn: '',
  email: '',
  departmentCode: 'VERIFICATION',
  employmentStatus: 'SUSPENDED',
  statusReason: null,
  hiredAt: '',
  isSystemProtected: false,
  roles: [],
  directPermissions: [],
  lastLoginAt: null,
  passwordUpdatedAt: null,
  passwordUpdatedByStaffCode: null,
};

export function mapServerProfileToStaff(profile: ServerAdminStaffProfile): AdminStaffMember {
  return {
    id: profile.staffId,
    employeeCode: profile.employeeCode,
    fullNameAr: profile.fullNameAr,
    fullNameEn: profile.fullNameEn,
    email: profile.email,
    departmentCode: profile.departmentCode,
    employmentStatus: profile.employmentStatus,
    statusReason: null,
    hiredAt: '',
    isSystemProtected: profile.isSystemProtected,
    roles: profile.roles,
    directPermissions: [],
    lastLoginAt: profile.lastLoginAt,
    passwordUpdatedAt: null,
    passwordUpdatedByStaffCode: null,
  };
}
