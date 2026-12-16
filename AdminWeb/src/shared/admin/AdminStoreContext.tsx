import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  type ServerAdminStaffProfile,
  fetchCurrentAdminStaffApi,
  loginAdminStaffApi,
} from '../api/adminAuthApi.ts';
import {
  type AdminLoginResult,
  AdminStoreContext,
  type AdminStoreValue,
  type CreateStaffInput,
} from './adminStore.ts';
import {
  ADMIN_DEPARTMENTS,
  ADMIN_PERMISSION_DEPENDENCIES,
  ADMIN_PERMISSIONS,
  ADMIN_ROLES,
  INITIAL_AUDIT_LOGS,
  INITIAL_COMPANIES,
  INITIAL_COMPATIBILITIES,
  INITIAL_DRIVERS,
  INITIAL_FLEET_AFFILIATIONS,
  INITIAL_FLEET_ASSIGNMENTS,
  INITIAL_IDENTITIES,
  INITIAL_PARTNERS,
  INITIAL_SHIPPERS,
  INITIAL_STAFF,
  INITIAL_VEHICLES,
  INITIAL_VERIFICATION_REQUESTS,
  INITIAL_VERIFIED_ENTITIES,
} from './seedData.ts';
import type {
  AdminAuditLogItem,
  AdminStaffMember,
  DepartmentCode,
  EffectivePermissionEntry,
  EmploymentStatus,
  FleetAffiliationItem,
  FleetAssignmentItem,
  LicenseCategoryCode,
  LicenseCompatibilityItem,
  OperationalStatus,
  PermissionCode,
  ProfileEntityKind,
  RoleCode,
  StatusCascadePreview,
  VerificationRequestItem,
  VerifiedCompanyRecord,
  VerifiedDriverProfile,
  VerifiedEntityItem,
  VerifiedIdentityRecord,
  VerifiedPartnerProfile,
  VerifiedShipperProfile,
  VerifiedVehicleProfile,
} from './types.ts';

function nowFormatted(): string {
  return new Date().toISOString().slice(0, 16).replace('T', ' ');
}

function generatePartnerCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 8; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `HML-TP-${suffix}`;
}

const REQUEST_EXECUTION_ORDER: Record<VerificationRequestItem['requestType'], number> = {
  PERSONAL_ID: 1,
  DRIVER: 2,
  COMPANY: 2,
  VEHICLE: 3,
};

function getApprovePermissionForRequest(
  target: VerificationRequestItem,
): PermissionCode {
  if (
    target.requestType === 'DRIVER' ||
    (target.requestType === 'PERSONAL_ID' && target.subRoleLabel === 'DRIVER')
  ) {
    return 'verification.drivers.approve';
  }
  if (target.requestType === 'VEHICLE') {
    return 'verification.vehicles.approve';
  }
  if (
    (target.requestType === 'COMPANY' &&
      target.subRoleLabel === 'TRANSPORT_PARTNER') ||
    (target.requestType === 'PERSONAL_ID' && target.subRoleLabel === 'PARTNER')
  ) {
    return 'verification.partners.approve';
  }
  return 'verification.shippers.approve';
}

function processApprovalEntries(
  currentRequests: VerificationRequestItem[],
  currentIdentities: VerifiedIdentityRecord[],
  currentCompanies: VerifiedCompanyRecord[],
  currentShippers: VerifiedShipperProfile[],
  currentDrivers: VerifiedDriverProfile[],
  currentPartners: VerifiedPartnerProfile[],
  currentVehicles: VerifiedVehicleProfile[],
  currentEntities: VerifiedEntityItem[],
  entries: Array<{ requestId: string; verifiedData: Record<string, string> }>,
  staffCode: string,
  reviewedTimestamp: string,
): {
  ok: boolean;
  error?: string;
  nextRequests: VerificationRequestItem[];
  nextIdentities: VerifiedIdentityRecord[];
  nextCompanies: VerifiedCompanyRecord[];
  nextShippers: VerifiedShipperProfile[];
  nextDrivers: VerifiedDriverProfile[];
  nextPartners: VerifiedPartnerProfile[];
  nextVehicles: VerifiedVehicleProfile[];
  nextEntities: VerifiedEntityItem[];
  auditEntries: Array<{
    permUsed: PermissionCode;
    reason: string;
  }>;
} {
  let working = currentRequests.map((r) => ({ ...r }));
  const workingIdentities = [...currentIdentities];
  const workingCompanies = [...currentCompanies];
  const workingShippers = [...currentShippers];
  const workingDrivers = [...currentDrivers];
  const workingPartners = [...currentPartners];
  const workingVehicles = [...currentVehicles];
  const workingEntities = [...currentEntities];
  const auditEntries: Array<{ permUsed: PermissionCode; reason: string }> = [];

  const upsertSummaryEntity = (item: VerifiedEntityItem) => {
    const idx = workingEntities.findIndex((e) => e.id === item.id);
    if (idx >= 0) {
      workingEntities[idx] = item;
    } else {
      workingEntities.unshift(item);
    }
  };

  const ordered = [...entries].sort((a, b) => {
    const reqA = working.find((r) => r.id === a.requestId);
    const reqB = working.find((r) => r.id === b.requestId);
    const orderA = reqA ? REQUEST_EXECUTION_ORDER[reqA.requestType] : 99;
    const orderB = reqB ? REQUEST_EXECUTION_ORDER[reqB.requestType] : 99;
    return orderA - orderB;
  });

  for (const entry of ordered) {
    const target = working.find((r) => r.id === entry.requestId);
    if (!target || target.status !== 'SUBMITTED') {
      return {
        ok: false,
        error: 'invalidStatus',
        nextRequests: currentRequests,
        nextIdentities: currentIdentities,
        nextCompanies: currentCompanies,
        nextShippers: currentShippers,
        nextDrivers: currentDrivers,
        nextPartners: currentPartners,
        nextVehicles: currentVehicles,
        nextEntities: currentEntities,
        auditEntries: [],
      };
    }

    if (target.requestType === 'DRIVER' || target.requestType === 'COMPANY') {
      const pendingPersonalId = working.find(
        (r) =>
          r.userId === target.userId &&
          r.requestType === 'PERSONAL_ID' &&
          r.status !== 'APPROVED',
      );
      if (pendingPersonalId) {
        return {
          ok: false,
          error: 'personalIdRequiredFirst',
          nextRequests: currentRequests,
          nextIdentities: currentIdentities,
          nextCompanies: currentCompanies,
          nextShippers: currentShippers,
          nextDrivers: currentDrivers,
          nextPartners: currentPartners,
          nextVehicles: currentVehicles,
          nextEntities: currentEntities,
          auditEntries: [],
        };
      }
    }

    const permUsed = getApprovePermissionForRequest(target);
    const normalized: Record<string, string> = {};
    for (const [k, v] of Object.entries(entry.verifiedData)) {
      normalized[k] = v.trim();
    }

    const officerEdits: Record<string, { submitted: string; verified: string }> = {};
    for (const [key, draftVal] of Object.entries(target.submittedDraft)) {
      const nextVal = normalized[key];
      if (nextVal !== undefined && nextVal !== draftVal.trim()) {
        officerEdits[key] = { submitted: draftVal, verified: nextVal };
      }
    }

    const verifiedFullName =
      target.requestType === 'PERSONAL_ID'
        ? [
            normalized.first_name,
            normalized.second_name,
            normalized.third_name,
            normalized.last_name,
          ]
            .filter(Boolean)
            .join(' ')
        : null;

    working = working.map((r) => {
      if (r.id === entry.requestId) {
        return {
          ...r,
          status: 'APPROVED',
          reviewedAt: reviewedTimestamp,
          reviewedByStaffCode: staffCode,
          rejectionReason: null,
          verifiedProfile: normalized,
          officerEdits,
        };
      }
      if (verifiedFullName && r.userId === target.userId && r.requestType !== 'COMPANY') {
        return { ...r, applicantName: verifiedFullName };
      }
      return r;
    });

    const approvedDate = reviewedTimestamp.slice(0, 10);

    if (target.requestType === 'PERSONAL_ID') {
      let existingId = workingIdentities.find((i) => i.userId === target.userId);
      const idRecord: VerifiedIdentityRecord = {
        id: existingId?.id ?? `idn-${Date.now()}-${workingIdentities.length}`,
        userId: target.userId,
        sourceRequestId: target.id,
        firstName: normalized.first_name ?? '',
        secondName: normalized.second_name ?? '',
        thirdName: normalized.third_name ?? '',
        lastName: normalized.last_name ?? '',
        fullNameAr: verifiedFullName || target.applicantName,
        phone: target.applicantPhone,
        idDocumentType: normalized.id_document_type || 'NATIONAL_ID',
        nationalityCode: normalized.nationality_code || 'YE',
        idNumber: normalized.id_number ?? '',
        idIssuingAuthority: normalized.id_issuing_authority ?? '',
        idIssueDate: normalized.id_issue_date ?? '',
        idExpiryDate: normalized.id_expiry_date ?? '',
        placeOfBirth: normalized.place_of_birth ?? '',
        dateOfBirth: normalized.date_of_birth ?? '',
        operationalStatus: existingId?.operationalStatus ?? 'ACTIVE',
        approvedByStaffCode: staffCode,
        approvedAt: approvedDate,
        statusReason: existingId?.statusReason ?? null,
        documents: target.documents,
      };
      if (existingId) {
        const idx = workingIdentities.findIndex((i) => i.id === existingId!.id);
        workingIdentities[idx] = idRecord;
      } else {
        workingIdentities.unshift(idRecord);
        existingId = idRecord;
      }

      if (target.subRoleLabel === 'SHIPPER') {
        const existingShipper = workingShippers.find(
          (s) => s.userId === target.userId,
        );
        if (!existingShipper) {
          const shipperId = `shp-${Date.now()}-${workingShippers.length}`;
          workingShippers.unshift({
            id: shipperId,
            portalAccountId: `pa-${target.userId}`,
            userId: target.userId,
            shipperType: 'INDIVIDUAL',
            identityId: existingId.id,
            companyId: null,
            sourceRequestId: target.id,
            operationalStatus: 'ACTIVE',
            approvedByStaffCode: staffCode,
            approvedAt: approvedDate,
            statusReason: null,
          });
          upsertSummaryEntity({
            id: shipperId,
            userId: target.userId,
            entityKind: 'SHIPPER',
            title: idRecord.fullNameAr,
            identifier: `INDIVIDUAL • ${idRecord.idNumber}`,
            operationalStatus: 'ACTIVE',
            statusReason: null,
            approvedAt: approvedDate,
          });
        }
      }
    } else if (target.requestType === 'DRIVER') {
      const identity = workingIdentities.find((i) => i.userId === target.userId);
      const driverType =
        normalized.driver_type === 'FLEET' ? 'FLEET' : 'INDEPENDENT';
      const existingDriverIdx = workingDrivers.findIndex(
        (d) => d.userId === target.userId,
      );
      const driverId =
        existingDriverIdx >= 0
          ? workingDrivers[existingDriverIdx].id
          : `drv-${Date.now()}-${workingDrivers.length}`;
      const driverProfile: VerifiedDriverProfile = {
        id: driverId,
        portalAccountId: `pa-${target.userId}`,
        userId: target.userId,
        driverType,
        identityId: identity?.id ?? '',
        sourceRequestId: target.id,
        licenseNumber: normalized.license_number ?? '',
        licenseCategory:
          (normalized.license_category as LicenseCategoryCode) ||
          'HEAVY_TRANSPORT',
        licenseExpiryDate: normalized.license_expiry_date ?? '',
        operationalStatus: 'ACTIVE',
        approvedByStaffCode: staffCode,
        approvedAt: approvedDate,
        statusReason: null,
        licenseDocuments: target.documents,
      };
      if (existingDriverIdx >= 0) {
        workingDrivers[existingDriverIdx] = driverProfile;
      } else {
        workingDrivers.unshift(driverProfile);
      }
      upsertSummaryEntity({
        id: driverId,
        userId: target.userId,
        entityKind: 'DRIVER',
        title: identity?.fullNameAr || target.applicantName,
        identifier: `${driverType} • ${driverProfile.licenseNumber}`,
        operationalStatus: 'ACTIVE',
        statusReason: null,
        approvedAt: approvedDate,
      });
    } else if (target.requestType === 'COMPANY') {
      const identity = workingIdentities.find((i) => i.userId === target.userId);
      const companyId = `cmp-${Date.now()}-${workingCompanies.length}`;
      const companyDocs = target.documents.filter(
        (doc) => doc.documentType !== 'TRANSPORT_LICENSE',
      );
      const transportDocs = target.documents.filter(
        (doc) => doc.documentType === 'TRANSPORT_LICENSE',
      );
      const companyRecord: VerifiedCompanyRecord = {
        id: companyId,
        personalIdentityId: identity?.id ?? '',
        sourceRequestId: target.id,
        enterpriseName: normalized.enterprise_name || target.applicantName,
        commercialRegistrationNumber:
          normalized.commercial_registration_number ?? '',
        crExpiryDate: normalized.cr_expiry_date ?? '',
        operationalStatus: 'ACTIVE',
        approvedByStaffCode: staffCode,
        approvedAt: approvedDate,
        statusReason: null,
        documents: companyDocs,
      };
      workingCompanies.unshift(companyRecord);

      if (target.subRoleLabel === 'TRANSPORT_PARTNER') {
        const partnerId = `prt-${Date.now()}-${workingPartners.length}`;
        const companyCode = generatePartnerCode();
        workingPartners.unshift({
          id: partnerId,
          portalAccountId: `pa-${target.userId}`,
          userId: target.userId,
          companyId,
          sourceRequestId: target.id,
          companyCode,
          transportLicenseNumber: normalized.transport_license_number ?? '',
          transportLicenseExpiryDate:
            normalized.transport_license_expiry_date ?? '',
          operationalStatus: 'ACTIVE',
          approvedByStaffCode: staffCode,
          approvedAt: approvedDate,
          statusReason: null,
          transportDocuments: transportDocs,
        });
        upsertSummaryEntity({
          id: partnerId,
          userId: target.userId,
          entityKind: 'PARTNER',
          title: companyRecord.enterpriseName,
          identifier: companyCode,
          operationalStatus: 'ACTIVE',
          statusReason: null,
          approvedAt: approvedDate,
        });
      } else {
        const existingShipperIdx = workingShippers.findIndex(
          (s) => s.userId === target.userId,
        );
        const shipperId =
          existingShipperIdx >= 0
            ? workingShippers[existingShipperIdx].id
            : `shp-${Date.now()}-${workingShippers.length}`;
        const upgradedShipper: VerifiedShipperProfile = {
          id: shipperId,
          portalAccountId:
            existingShipperIdx >= 0
              ? workingShippers[existingShipperIdx].portalAccountId
              : `pa-${target.userId}`,
          userId: target.userId,
          shipperType: 'BUSINESS',
          identityId: identity?.id ?? '',
          companyId,
          sourceRequestId: target.id,
          operationalStatus: 'ACTIVE',
          approvedByStaffCode: staffCode,
          approvedAt: approvedDate,
          statusReason: null,
        };
        if (existingShipperIdx >= 0) {
          workingShippers[existingShipperIdx] = upgradedShipper;
        } else {
          workingShippers.unshift(upgradedShipper);
        }
        upsertSummaryEntity({
          id: shipperId,
          userId: target.userId,
          entityKind: 'SHIPPER',
          title: companyRecord.enterpriseName,
          identifier: `BUSINESS • ${companyRecord.commercialRegistrationNumber}`,
          operationalStatus: 'ACTIVE',
          statusReason: null,
          approvedAt: approvedDate,
        });
      }
    } else if (target.requestType === 'VEHICLE') {
      const ownerPartner = workingPartners.find(
        (p) => p.userId === target.userId,
      );
      const ownerDriver = workingDrivers.find(
        (d) => d.userId === target.userId && d.driverType === 'INDEPENDENT',
      );
      const vehicleId = `veh-${Date.now()}-${workingVehicles.length}`;
      const vehicleProfile: VerifiedVehicleProfile = {
        id: vehicleId,
        portalAccountId:
          ownerPartner?.portalAccountId ??
          ownerDriver?.portalAccountId ??
          `pa-${target.userId}`,
        ownerUserId: target.userId,
        ownerKind: ownerPartner ? 'PARTNER' : 'DRIVER_INDEPENDENT',
        ownerId: ownerPartner?.id ?? ownerDriver?.id ?? '',
        sourceRequestId: target.id,
        plateNumber: normalized.plate_number || target.submittedDraft.plate_number || '',
        transportUnitType:
          normalized.transport_unit_type || target.subRoleLabel,
        bodyType: normalized.body_type ?? '',
        maxLoadTons: normalized.max_load_tons ?? '',
        registrationExpiryDate: normalized.registration_expiry_date ?? '',
        operationalStatus: 'ACTIVE',
        approvedByStaffCode: staffCode,
        approvedAt: approvedDate,
        statusReason: null,
        documents: target.documents,
      };
      workingVehicles.unshift(vehicleProfile);
      upsertSummaryEntity({
        id: vehicleId,
        userId: target.userId,
        entityKind: 'VEHICLE',
        title: `${vehicleProfile.plateNumber} (${vehicleProfile.transportUnitType})`,
        identifier: `${vehicleProfile.bodyType} • ${vehicleProfile.maxLoadTons} T`,
        operationalStatus: 'ACTIVE',
        statusReason: null,
        approvedAt: approvedDate,
      });
    }

    const editedKeys = Object.keys(officerEdits);
    const editNote =
      editedKeys.length > 0
        ? ` | تعديلات التدقيق (${editedKeys.join(', ')})`
        : ' | مطابقة تامة للمرسل';

    auditEntries.push({
      permUsed,
      reason: `${target.requestType}: ${verifiedFullName || normalized.enterprise_name || normalized.plate_number || target.applicantName}${editNote}`,
    });
  }

  return {
    ok: true,
    nextRequests: working,
    nextIdentities: workingIdentities,
    nextCompanies: workingCompanies,
    nextShippers: workingShippers,
    nextDrivers: workingDrivers,
    nextPartners: workingPartners,
    nextVehicles: workingVehicles,
    nextEntities: workingEntities,
    auditEntries,
  };
}

const ADMIN_TOKEN_STORAGE_KEY = 'hamoola.admin.access_token';

const UNAUTHENTICATED_STAFF: AdminStaffMember = {
  id: '',
  employeeCode: '',
  fullNameAr: '',
  fullNameEn: '',
  jobTitleAr: '',
  jobTitleEn: '',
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

function mapServerProfileToStaff(profile: ServerAdminStaffProfile): AdminStaffMember {
  return {
    id: profile.staffId,
    employeeCode: profile.employeeCode,
    fullNameAr: profile.fullNameAr,
    fullNameEn: profile.fullNameEn,
    jobTitleAr: profile.jobTitleAr,
    jobTitleEn: profile.jobTitleEn,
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

export function AdminStoreProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const [staffList, setStaffList] = useState<AdminStaffMember[]>(INITIAL_STAFF);
  const [accessToken, setAccessToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [authProfile, setAuthProfile] = useState<ServerAdminStaffProfile | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [requests, setRequests] = useState<VerificationRequestItem[]>(
    INITIAL_VERIFICATION_REQUESTS,
  );
  const [entities, setEntities] = useState<VerifiedEntityItem[]>(
    INITIAL_VERIFIED_ENTITIES,
  );
  const [identities, setIdentities] =
    useState<VerifiedIdentityRecord[]>(INITIAL_IDENTITIES);
  const [companies, setCompanies] =
    useState<VerifiedCompanyRecord[]>(INITIAL_COMPANIES);
  const [shippers, setShippers] =
    useState<VerifiedShipperProfile[]>(INITIAL_SHIPPERS);
  const [drivers, setDrivers] =
    useState<VerifiedDriverProfile[]>(INITIAL_DRIVERS);
  const [partners, setPartners] =
    useState<VerifiedPartnerProfile[]>(INITIAL_PARTNERS);
  const [vehicles, setVehicles] =
    useState<VerifiedVehicleProfile[]>(INITIAL_VEHICLES);
  const [affiliations, setAffiliations] = useState<FleetAffiliationItem[]>(
    INITIAL_FLEET_AFFILIATIONS,
  );
  const [assignments, setAssignments] = useState<FleetAssignmentItem[]>(
    INITIAL_FLEET_ASSIGNMENTS,
  );
  const [compatibilities, setCompatibilities] = useState<LicenseCompatibilityItem[]>(
    INITIAL_COMPATIBILITIES,
  );
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItem[]>(INITIAL_AUDIT_LOGS);

  const isAuthenticated = Boolean(accessToken && authProfile);

  const currentStaff = useMemo(
    () => (authProfile ? mapServerProfileToStaff(authProfile) : UNAUTHENTICATED_STAFF),
    [authProfile],
  );

  const effectivePermissions = useMemo<EffectivePermissionEntry[]>(
    () =>
      authProfile
        ? authProfile.permissions.map((code) => ({
            code,
            source: 'ROLE' as const,
          }))
        : [],
    [authProfile],
  );

  const permissionSet = useMemo(
    () => new Set(effectivePermissions.map((e) => e.code)),
    [effectivePermissions],
  );

  const hasPermission = useCallback(
    (code: PermissionCode) => permissionSet.has(code),
    [permissionSet],
  );

  useEffect(() => {
    if (!accessToken || authProfile) {
      return;
    }

    let cancelled = false;
    void fetchCurrentAdminStaffApi(accessToken, i18n.language).then((res) => {
      if (cancelled) return;
      if (res.ok && res.data) {
        setAuthProfile(res.data);
      } else {
        try {
          localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
        } catch {
          // ignore storage errors
        }
        setAccessToken(null);
        setAuthProfile(null);
      }
      setIsAuthChecking(false);
    });

    return () => {
      cancelled = true;
    };
  }, [accessToken, authProfile, i18n.language]);

  const pushAudit = useCallback(
    (
      permissionUsed: PermissionCode | null,
      actionCode: string,
      targetSchema: string,
      targetTable: string,
      reason: string | null,
    ) => {
      const entry: AdminAuditLogItem = {
        id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        actorStaffId: currentStaff.id,
        actorEmployeeCode: currentStaff.employeeCode,
        actorNameAr: currentStaff.fullNameAr,
        permissionUsed,
        actionCode,
        targetSchema,
        targetTable,
        reason,
        createdAt: nowFormatted(),
      };
      setAuditLogs((prev) => [entry, ...prev]);
    },
    [currentStaff],
  );

  const loginWithCredentials = useCallback(
    async (
      email: string,
      password: string,
      language: string,
    ): Promise<AdminLoginResult> => {
      const res = await loginAdminStaffApi(email, password, language);
      if (res.ok && res.data) {
        try {
          localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, res.data.accessToken);
        } catch {
          // ignore storage errors
        }
        setAccessToken(res.data.accessToken);
        setAuthProfile(res.data.staff);
        setIsAuthChecking(false);
        return { ok: true };
      }

      return {
        ok: false,
        message: res.message,
        fallbackKey: res.fallbackKey,
      };
    },
    [],
  );

  const signOut = useCallback(() => {
    try {
      localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setAccessToken(null);
    setAuthProfile(null);
    setIsAuthChecking(false);
  }, []);

  const approveRequestBatch = useCallback(
    (
      entries: Array<{ requestId: string; verifiedData: Record<string, string> }>,
    ): { ok: boolean; error?: string } => {
      if (entries.length === 0) return { ok: true };
      const reviewedTimestamp = nowFormatted();
      const result = processApprovalEntries(
        requests,
        identities,
        companies,
        shippers,
        drivers,
        partners,
        vehicles,
        entities,
        entries,
        currentStaff.employeeCode,
        reviewedTimestamp,
      );
      if (!result.ok) {
        return { ok: false, error: result.error };
      }

      setRequests(result.nextRequests);
      setIdentities(result.nextIdentities);
      setCompanies(result.nextCompanies);
      setShippers(result.nextShippers);
      setDrivers(result.nextDrivers);
      setPartners(result.nextPartners);
      setVehicles(result.nextVehicles);
      setEntities(result.nextEntities);
      for (const aud of result.auditEntries) {
        pushAudit(
          aud.permUsed,
          'VERIFICATION_APPROVED',
          'verification',
          'requests',
          aud.reason,
        );
      }
      return { ok: true };
    },
    [
      requests,
      identities,
      companies,
      shippers,
      drivers,
      partners,
      vehicles,
      entities,
      currentStaff.employeeCode,
      pushAudit,
    ],
  );

  const approveRequest = useCallback(
    (
      requestId: string,
      verifiedData: Record<string, string>,
    ): { ok: boolean; error?: string } =>
      approveRequestBatch([{ requestId, verifiedData }]),
    [approveRequestBatch],
  );

  const rejectRequest = useCallback(
    (requestId: string, reason: string): { ok: boolean; error?: string } => {
      const clean = reason.trim();
      if (!clean) return { ok: false, error: 'reasonRequired' };
      const target = requests.find((r) => r.id === requestId);
      if (!target || target.status !== 'SUBMITTED') {
        return { ok: false, error: 'invalidStatus' };
      }

      const reviewedTimestamp = nowFormatted();
      setRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: 'REJECTED',
                reviewedAt: reviewedTimestamp,
                reviewedByStaffCode: currentStaff.employeeCode,
                rejectionReason: clean,
              }
            : r,
        ),
      );
      pushAudit(
        'verification.requests.review',
        'VERIFICATION_REJECTED',
        'verification',
        'requests',
        clean,
      );
      return { ok: true };
    },
    [requests, currentStaff.employeeCode, pushAudit],
  );

  const previewStatusCascade = useCallback(
    (
      kind: ProfileEntityKind,
      profileId: string,
      nextStatus: OperationalStatus,
    ): StatusCascadePreview => {
      if (nextStatus === 'ACTIVE') {
        return {
          affectedAffiliationsCount: 0,
          affectedAssignmentsCount: 0,
          summaryAr:
            'سيتم إعادة تفعيل الكيان تشغيلياً مع عدم إعادة تفعيل الارتباطات أو العُهد المنتهية سابقاً تلقائياً.',
          summaryEn:
            'Entity will become ACTIVE. Previously suspended/ended affiliations or assignments remain unchanged until re-established.',
        };
      }

      if (kind === 'PARTNER') {
        const affCount = affiliations.filter(
          (a) =>
            a.partnerId === profileId &&
            (a.status === 'ACTIVE' ||
              a.status === 'PENDING' ||
              (nextStatus === 'REVOKED' && a.status === 'SUSPENDED')),
        ).length;
        const partnerVehIds = new Set(
          vehicles
            .filter((v) => v.ownerKind === 'PARTNER' && v.ownerId === profileId)
            .map((v) => v.id),
        );
        const asgCount = assignments.filter(
          (asg) =>
            asg.status === 'ACTIVE' &&
            (asg.partnerId === profileId || partnerVehIds.has(asg.vehicleId)),
        ).length;

        return {
          affectedAffiliationsCount: affCount,
          affectedAssignmentsCount: asgCount,
          summaryAr: `تطبيق مشغّل profiles.propagate_partner_status: سيؤدي هذا الإجراء تلقائياً إلى تعليق/إنهاء/إلغاء (${affCount}) ارتباط سائق، وإغلاق (${asgCount}) عهدة مركبة نشطة (بينما تبقى حالة المركبات المملوكة كما هي).`,
          summaryEn: `Database trigger profiles.propagate_partner_status will automatically suspend/terminate/cancel ${affCount} driver affiliation(s) and end ${asgCount} active assignment(s).`,
        };
      }

      if (kind === 'DRIVER') {
        const affCount = affiliations.filter(
          (a) =>
            a.driverId === profileId &&
            (a.status === 'ACTIVE' ||
              a.status === 'PENDING' ||
              (nextStatus === 'REVOKED' && a.status === 'SUSPENDED')),
        ).length;
        const asgCount = assignments.filter(
          (asg) => asg.driverId === profileId && asg.status === 'ACTIVE',
        ).length;
        return {
          affectedAffiliationsCount: affCount,
          affectedAssignmentsCount: asgCount,
          summaryAr: `تطبيق مشغّل profiles.propagate_driver_status: سيؤدي هذا الإجراء تلقائياً إلى إنهاء (${asgCount}) عهدة مركبة نشطة وتعليق/إنهاء/إلغاء (${affCount}) ارتباط أسطول.`,
          summaryEn: `Database trigger profiles.propagate_driver_status will automatically end ${asgCount} active vehicle assignment(s) and suspend/terminate/cancel ${affCount} fleet affiliation(s).`,
        };
      }

      if (kind === 'VEHICLE') {
        const asgCount = assignments.filter(
          (asg) => asg.vehicleId === profileId && asg.status === 'ACTIVE',
        ).length;
        return {
          affectedAffiliationsCount: 0,
          affectedAssignmentsCount: asgCount,
          summaryAr: `تطبيق مشغّل profiles.propagate_vehicle_status: سيؤدي هذا الإجراء تلقائياً إلى إنهاء (${asgCount}) عهدة قيادة نشطة لهذه المركبة.`,
          summaryEn: `Database trigger profiles.propagate_vehicle_status will automatically end ${asgCount} active driving assignment(s) for this vehicle.`,
        };
      }

      return {
        affectedAffiliationsCount: 0,
        affectedAssignmentsCount: 0,
        summaryAr:
          nextStatus === 'REVOKED'
            ? 'سيتم إلغاء اعتماد حساب الشاحن ومنع نشر أو إدارة أي شحنات جديدة نهائياً.'
            : 'سيتم تعليق حساب الشاحن مؤقتاً لحين معالجة السبب وإعادة التفعيل.',
        summaryEn:
          nextStatus === 'REVOKED'
            ? 'Shipper account will be permanently REVOKED from creating or managing shipments.'
            : 'Shipper account will be SUSPENDED temporarily until reactivated.',
      };
    },
    [affiliations, assignments, vehicles],
  );

  const updateProfileStatus = useCallback(
    (
      kind: ProfileEntityKind,
      profileId: string,
      nextStatus: OperationalStatus,
      reason: string,
    ) => {
      const clean = nextStatus === 'ACTIVE' ? null : reason.trim();
      const targetTable =
        kind === 'SHIPPER'
          ? 'shippers'
          : kind === 'DRIVER'
            ? 'drivers'
            : kind === 'PARTNER'
              ? 'partners'
              : 'vehicles';

      setEntities((prev) =>
        prev.map((e) =>
          e.id === profileId
            ? { ...e, operationalStatus: nextStatus, statusReason: clean }
            : e,
        ),
      );

      if (kind === 'SHIPPER') {
        setShippers((prev) =>
          prev.map((s) =>
            s.id === profileId
              ? { ...s, operationalStatus: nextStatus, statusReason: clean }
              : s,
          ),
        );
      } else if (kind === 'DRIVER') {
        setDrivers((prev) =>
          prev.map((d) =>
            d.id === profileId
              ? { ...d, operationalStatus: nextStatus, statusReason: clean }
              : d,
          ),
        );
        if (nextStatus !== 'ACTIVE') {
          setAssignments((prev) =>
            prev.map((asg) =>
              asg.driverId === profileId && asg.status === 'ACTIVE'
                ? { ...asg, status: 'ENDED' }
                : asg,
            ),
          );
          setAffiliations((prev) =>
            prev.map((aff) => {
              if (aff.driverId !== profileId) return aff;
              if (aff.status === 'PENDING') {
                return {
                  ...aff,
                  status: 'CANCELLED',
                  updatedAt: nowFormatted(),
                };
              }
              if (
                nextStatus === 'SUSPENDED' &&
                aff.status === 'ACTIVE'
              ) {
                return {
                  ...aff,
                  status: 'SUSPENDED',
                  updatedAt: nowFormatted(),
                };
              }
              if (
                nextStatus === 'REVOKED' &&
                (aff.status === 'ACTIVE' || aff.status === 'SUSPENDED')
              ) {
                return {
                  ...aff,
                  status: 'TERMINATED',
                  updatedAt: nowFormatted(),
                };
              }
              return aff;
            }),
          );
        }
      } else if (kind === 'PARTNER') {
        setPartners((prev) =>
          prev.map((p) =>
            p.id === profileId
              ? { ...p, operationalStatus: nextStatus, statusReason: clean }
              : p,
          ),
        );
        if (nextStatus !== 'ACTIVE') {
          const partnerVehIds = new Set(
            vehicles
              .filter((v) => v.ownerKind === 'PARTNER' && v.ownerId === profileId)
              .map((v) => v.id),
          );
          setAffiliations((prev) =>
            prev.map((aff) => {
              if (aff.partnerId !== profileId) return aff;
              if (aff.status === 'PENDING') {
                return {
                  ...aff,
                  status: 'CANCELLED',
                  updatedAt: nowFormatted(),
                };
              }
              if (
                nextStatus === 'SUSPENDED' &&
                aff.status === 'ACTIVE'
              ) {
                return {
                  ...aff,
                  status: 'SUSPENDED',
                  updatedAt: nowFormatted(),
                };
              }
              if (
                nextStatus === 'REVOKED' &&
                (aff.status === 'ACTIVE' || aff.status === 'SUSPENDED')
              ) {
                return {
                  ...aff,
                  status: 'TERMINATED',
                  updatedAt: nowFormatted(),
                };
              }
              return aff;
            }),
          );
          setAssignments((prev) =>
            prev.map((asg) =>
              asg.status === 'ACTIVE' &&
              (asg.partnerId === profileId || partnerVehIds.has(asg.vehicleId))
                ? { ...asg, status: 'ENDED' }
                : asg,
            ),
          );
        }
      } else if (kind === 'VEHICLE') {
        setVehicles((prev) =>
          prev.map((v) =>
            v.id === profileId
              ? { ...v, operationalStatus: nextStatus, statusReason: clean }
              : v,
          ),
        );
        if (nextStatus !== 'ACTIVE') {
          setAssignments((prev) =>
            prev.map((asg) =>
              asg.vehicleId === profileId && asg.status === 'ACTIVE'
                ? { ...asg, status: 'ENDED' }
                : asg,
            ),
          );
        }
      }

      pushAudit(
        'verification.entities.status_manage',
        `ENTITY_${nextStatus}`,
        'profiles',
        targetTable,
        clean ? `${profileId}: ${clean}` : `${profileId}: REACTIVATED`,
      );
    },
    [vehicles, pushAudit],
  );

  const updateEntityStatus = useCallback(
    (entityId: string, status: OperationalStatus, reason: string) => {
      const target = entities.find((e) => e.id === entityId);
      if (target) {
        updateProfileStatus(target.entityKind, entityId, status, reason);
        return;
      }
      const clean = status === 'ACTIVE' ? null : reason.trim();
      setEntities((prev) =>
        prev.map((e) =>
          e.id === entityId
            ? { ...e, operationalStatus: status, statusReason: clean }
            : e,
        ),
      );
      pushAudit(
        'verification.entities.status_manage',
        `ENTITY_${status}`,
        'profiles',
        'entities',
        clean,
      );
    },
    [entities, updateProfileStatus, pushAudit],
  );

  const toggleCompatibility = useCallback(
    (
      licenseCategory: LicenseCompatibilityItem['licenseCategory'],
      unitType: string,
    ) => {
      setCompatibilities((prev) =>
        prev.map((c) =>
          c.licenseCategory === licenseCategory &&
          c.transportUnitType === unitType
            ? { ...c, isActive: !c.isActive }
            : c,
        ),
      );
      pushAudit(
        'fleet.compatibilities.manage',
        'COMPATIBILITY_UPDATED',
        'fleet',
        'license_vehicle_compatibilities',
        `${licenseCategory} / ${unitType}`,
      );
    },
    [pushAudit],
  );

  const createStaff = useCallback(
    (input: CreateStaffInput) => {
      const nextNum = String(staffList.length + 1).padStart(3, '0');
      const newMember: AdminStaffMember = {
        id: `stf-${Date.now()}`,
        employeeCode: `HML-EMP-${nextNum}`,
        fullNameAr: input.fullNameAr.trim(),
        fullNameEn: input.fullNameEn.trim() || input.fullNameAr.trim(),
        jobTitleAr: input.jobTitleAr.trim(),
        jobTitleEn: input.jobTitleEn.trim() || input.jobTitleAr.trim(),
        email: input.email.trim().toLowerCase(),
        departmentCode: input.departmentCode,
        employmentStatus: 'ACTIVE',
        statusReason: null,
        hiredAt: nowFormatted().slice(0, 10),
        isSystemProtected: false,
        roles: input.roles,
        directPermissions: input.directPermissions,
        lastLoginAt: null,
        passwordUpdatedAt: nowFormatted().slice(0, 10),
        passwordUpdatedByStaffCode: currentStaff.employeeCode,
      };
      setStaffList((prev) => [...prev, newMember]);
      pushAudit(
        'administration.staff.manage',
        'STAFF_CREATED',
        'administration',
        'admin_staff',
        `${newMember.employeeCode} (${newMember.departmentCode})`,
      );
    },
    [staffList.length, currentStaff.employeeCode, pushAudit],
  );

  const updateStaffStatus = useCallback(
    (staffId: string, status: EmploymentStatus, reason: string) => {
      const target = staffList.find((s) => s.id === staffId);
      if (!target || target.isSystemProtected) return;
      const clean = status === 'ACTIVE' ? null : reason.trim();
      setStaffList((prev) =>
        prev.map((s) =>
          s.id === staffId
            ? { ...s, employmentStatus: status, statusReason: clean }
            : s,
        ),
      );
      pushAudit(
        'administration.staff.manage',
        `STAFF_${status}`,
        'administration',
        'admin_staff',
        clean,
      );
    },
    [staffList, pushAudit],
  );

  const updateStaffDepartmentAndAccess = useCallback(
    (
      staffId: string,
      departmentCode: DepartmentCode,
      roles: RoleCode[],
      directPermissions: PermissionCode[],
    ) => {
      const target = staffList.find((s) => s.id === staffId);
      if (!target) return;
      const resolvedRoles =
        target.isSystemProtected && !roles.includes('SUPER_ADMIN')
          ? (['SUPER_ADMIN', ...roles] as RoleCode[])
          : roles;
      setStaffList((prev) =>
        prev.map((s) =>
          s.id === staffId
            ? {
                ...s,
                departmentCode: target.isSystemProtected
                  ? 'EXECUTIVE'
                  : departmentCode,
                roles: resolvedRoles,
                directPermissions,
              }
            : s,
        ),
      );
      pushAudit(
        'administration.staff.manage',
        'STAFF_ACCESS_UPDATED',
        'administration',
        'admin_staff_roles',
        `${target.employeeCode} -> ${resolvedRoles.join(', ')}`,
      );
    },
    [staffList, pushAudit],
  );

  const resetStaffPassword = useCallback(
    (staffId: string) => {
      const target = staffList.find((s) => s.id === staffId);
      if (!target) return;
      setStaffList((prev) =>
        prev.map((s) =>
          s.id === staffId
            ? {
                ...s,
                passwordUpdatedAt: nowFormatted(),
                passwordUpdatedByStaffCode: currentStaff.employeeCode,
              }
            : s,
        ),
      );
      pushAudit(
        'administration.staff.manage',
        'STAFF_PASSWORD_RESET',
        'administration',
        'admin_staff',
        `${target.employeeCode} (${currentStaff.employeeCode})`,
      );
    },
    [staffList, currentStaff.employeeCode, pushAudit],
  );

  const value: AdminStoreValue = {
    departments: ADMIN_DEPARTMENTS,
    roles: ADMIN_ROLES,
    permissions: ADMIN_PERMISSIONS,
    dependencies: ADMIN_PERMISSION_DEPENDENCIES,
    staffList,
    currentStaff,
    isAuthenticated,
    isAuthChecking,
    accessToken,
    effectivePermissions,
    hasPermission,
    requests,
    entities,
    identities,
    companies,
    shippers,
    drivers,
    partners,
    vehicles,
    affiliations,
    assignments,
    compatibilities,
    auditLogs,
    loginWithCredentials,
    signOut,
    approveRequest,
    approveRequestBatch,
    rejectRequest,
    updateEntityStatus,
    previewStatusCascade,
    updateProfileStatus,
    toggleCompatibility,
    createStaff,
    updateStaffStatus,
    updateStaffDepartmentAndAccess,
    resetStaffPassword,
  };

  return (
    <AdminStoreContext.Provider value={value}>
      {children}
    </AdminStoreContext.Provider>
  );
}
