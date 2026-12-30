import type { ServerAdminStaffProfile } from '../api/adminAuthApi.ts';
import type {
  AdminDriverListItemDto,
  AdminPartnerListItemDto,
  AdminShipperListItemDto,
  ApprovedDocumentDto,
} from '../api/profilesAdminApi.ts';
import type {
  AdminAuditLogDto,
  AdminVerificationRequestDto,
} from '../api/verificationAdminApi.ts';
import type {
  AdminAuditLogItem,
  AdminStaffMember,
  VerificationAttachment,
  VerificationRequestItem,
  VerifiedCompanyRecord,
  VerifiedDriverProfile,
  VerifiedEntityItem,
  VerifiedIdentityRecord,
  VerifiedPartnerProfile,
  VerifiedShipperProfile,
} from './types.ts';

export function formatServerTimestamp(value: string | null | undefined): string {
  if (!value) return '—';
  const trimmed = value.trim();
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const normalized =
    !hasTimezone && /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(trimmed)
      ? `${trimmed.replace(' ', 'T')}Z`
      : trimmed;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return value;
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  const hours = String(parsed.getHours()).padStart(2, '0');
  const minutes = String(parsed.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

export function mapServerRequestToItem(
  dto: AdminVerificationRequestDto,
): VerificationRequestItem {
  return {
    id: dto.requestId,
    userId: dto.userId,
    portalAccountId: dto.portalAccountId,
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
    submittedDraft: dto.submittedDraft,
    verifiedProfile: dto.status === 'APPROVED' ? dto.submittedDraft : null,
    documents: dto.documents.map((doc) => ({
      id: doc.id,
      requestId: dto.requestId,
      documentType: doc.documentType,
      sectionType: (doc.sectionType as VerificationRequestItem['documents'][number]['sectionType']) ?? null,
      fileName: doc.documentType,
      mimeType: doc.mimeType,
      sizeLabel: `${Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB`,
    })),
    sections: (dto.sections ?? []).map((sec) => ({
      sectionType: sec.sectionType,
      status: sec.status,
      rejectionReason: sec.rejectionReason ?? null,
      rejectType: sec.rejectType ?? null,
      rejectionCode: sec.rejectionCode ?? null,
      submittedAt: sec.submittedAt ? formatServerTimestamp(sec.submittedAt) : null,
      reviewedAt: sec.reviewedAt ? formatServerTimestamp(sec.reviewedAt) : null,
      canEdit: sec.canEdit,
    })),
  };
}

function mapApprovedDocuments(
  docs: ApprovedDocumentDto[] | undefined,
  requestId: string,
): VerificationAttachment[] {
  return (docs ?? []).map((doc) => ({
    id: doc.id,
    requestId,
    documentType: doc.documentType,
    fileName: doc.documentType,
    mimeType: doc.mimeType,
    sizeLabel: `${Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB`,
    isApprovedArchive: true,
    expiryDate: doc.expiryDate,
    expiryStatus: doc.expiryStatus,
  }));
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
      dto.shipperType === 'BUSINESS' || dto.shipperType === 'SHIPPER_BUSINESS'
        ? 'BUSINESS'
        : 'INDIVIDUAL';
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
      documents: mapApprovedDocuments(dto.approvedIdentityDocuments, dto.identitySourceRequestId),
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
        documents: mapApprovedDocuments(dto.approvedCompanyDocuments, dto.sourceRequestId),
      });
    }

    shippers.push({
      id: dto.shipperId,
      portalAccountId: dto.portalAccountId,
      userId: dto.userId,
      customerCode: dto.customerCode?.trim() || null,
      email: dto.email?.trim() || null,
      shipperType,
      identityId,
      companyId,
      sourceRequestId: dto.sourceRequestId,
      operationalStatus: dto.operationalStatus,
      approvedByStaffCode: staffCode,
      approvedByStaffName: dto.approvedByStaffName?.trim() || null,
      approvedAt: approvedDate,
      statusReason: dto.statusReason,
      expiryStatus: dto.expiryStatus,
      nextDocumentExpiry: dto.nextDocumentExpiry,
      rowVersion: dto.rowVersion,
      openUpdateRequestId: dto.openUpdateRequestId ?? null,
      openUpgradeRequestId: dto.openUpgradeRequestId ?? null,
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

export function mapServerDrivers(items: AdminDriverListItemDto[]) {
  const drivers: VerifiedDriverProfile[] = [];
  const identities: VerifiedIdentityRecord[] = [];
  const entities: VerifiedEntityItem[] = [];

  for (const dto of items) {
    const identityId = `ident-drv-${dto.driverId}`;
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
      documents: mapApprovedDocuments(dto.approvedIdentityDocuments, dto.identitySourceRequestId),
    });

    drivers.push({
      id: dto.driverId,
      portalAccountId: dto.portalAccountId,
      userId: dto.userId,
      customerCode: dto.customerCode?.trim() || null,
      email: dto.email?.trim() || null,
      driverType: dto.driverType,
      identityId,
      sourceRequestId: dto.sourceRequestId,
      licenseNumber: dto.licenseNumber,
      licenseCategory: dto.licenseCategory,
      licenseExpiryDate: dto.licenseExpiryDate,
      operationalStatus: dto.operationalStatus,
      approvedByStaffCode: staffCode,
      approvedByStaffName: dto.approvedByStaffName?.trim() || null,
      approvedAt: approvedDate,
      statusReason: dto.statusReason,
      expiryStatus: dto.expiryStatus,
      nextDocumentExpiry: dto.nextDocumentExpiry,
      rowVersion: dto.rowVersion,
      openUpdateRequestId: dto.openUpdateRequestId ?? null,
      licenseDocuments: mapApprovedDocuments(dto.approvedLicenseDocuments, dto.sourceRequestId),
    });

    entities.push({
      id: dto.driverId,
      userId: dto.userId,
      entityKind: 'DRIVER',
      title: dto.fullName,
      identifier: dto.licenseNumber,
      operationalStatus: dto.operationalStatus,
      statusReason: dto.statusReason,
      approvedAt: approvedDate,
    });
  }

  return { drivers, identities, entities };
}

export function mapServerPartners(items: AdminPartnerListItemDto[]) {
  const partners: VerifiedPartnerProfile[] = [];
  const identities: VerifiedIdentityRecord[] = [];
  const companies: VerifiedCompanyRecord[] = [];
  const entities: VerifiedEntityItem[] = [];

  for (const dto of items) {
    const identityId = `ident-prt-${dto.partnerId}`;
    const companyId = `comp-prt-${dto.partnerId}`;
    const approvedDate = dto.approvedAt.slice(0, 10);
    const phone = [dto.countryCode, dto.phoneNumber].filter(Boolean).join('');
    const staffCode = dto.approvedByStaffCode?.trim() || '—';

    identities.push({
      id: identityId,
      userId: dto.userId,
      sourceRequestId: dto.identitySourceRequestId,
      firstName: dto.repFirstName,
      secondName: dto.repSecondName,
      thirdName: dto.repThirdName,
      lastName: dto.repLastName,
      fullNameAr: dto.repFullName,
      phone,
      idDocumentType: dto.repIdDocumentType || 'NATIONAL_ID',
      nationalityCode: dto.repNationalityCode.trim(),
      idNumber: dto.repIdNumber,
      idIssuingAuthority: dto.repIdIssuingAuthority || '—',
      idIssueDate: dto.repIdIssueDate || '',
      idExpiryDate: dto.repIdExpiryDate,
      placeOfBirth: dto.repPlaceOfBirth || '—',
      dateOfBirth: dto.repDateOfBirth || '',
      operationalStatus: dto.operationalStatus,
      approvedByStaffCode: staffCode,
      approvedAt: approvedDate,
      statusReason: dto.statusReason,
      documents: mapApprovedDocuments(dto.approvedIdentityDocuments, dto.identitySourceRequestId),
    });

    companies.push({
      id: companyId,
      personalIdentityId: identityId,
      sourceRequestId: dto.sourceRequestId,
      enterpriseName: dto.enterpriseName,
      commercialRegistrationNumber: dto.commercialRegistrationNumber,
      crExpiryDate: dto.crExpiryDate,
      operationalStatus: dto.operationalStatus,
      approvedByStaffCode: staffCode,
      approvedAt: approvedDate,
      statusReason: dto.statusReason,
      documents: mapApprovedDocuments(dto.approvedCompanyDocuments, dto.sourceRequestId),
    });

    partners.push({
      id: dto.partnerId,
      portalAccountId: dto.portalAccountId,
      userId: dto.userId,
      customerCode: dto.customerCode?.trim() || null,
      email: dto.email?.trim() || null,
      companyId,
      sourceRequestId: dto.sourceRequestId,
      companyCode: dto.companyCode,
      transportLicenseNumber: dto.transportLicenseNumber,
      transportLicenseExpiryDate: dto.transportLicenseExpiryDate,
      operationalStatus: dto.operationalStatus,
      approvedByStaffCode: staffCode,
      approvedByStaffName: dto.approvedByStaffName?.trim() || null,
      approvedAt: approvedDate,
      statusReason: dto.statusReason,
      expiryStatus: dto.expiryStatus,
      nextDocumentExpiry: dto.nextDocumentExpiry,
      rowVersion: dto.rowVersion,
      openUpdateRequestId: dto.openUpdateRequestId ?? null,
      transportDocuments: mapApprovedDocuments(dto.approvedTransportDocuments, dto.sourceRequestId),
    });

    entities.push({
      id: dto.partnerId,
      userId: dto.userId,
      entityKind: 'PARTNER',
      title: dto.enterpriseName,
      identifier: `${dto.companyCode} • ${dto.commercialRegistrationNumber}`,
      operationalStatus: dto.operationalStatus,
      statusReason: dto.statusReason,
      approvedAt: approvedDate,
    });
  }

  return { partners, identities, companies, entities };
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
