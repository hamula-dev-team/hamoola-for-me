import { createContext, useContext } from 'react';
import type { AdminAuditLogsQueryParams } from '../api/verificationAdminApi.ts';
import type {
  AdminAuditLogActionOption,
  AdminAuditLogItem,
  AdminAuditLogKpis,
  AdminPortalRole,
  AdminQueueNotice,
  AdminSectionDecisionInput,
  AdminStaffMember,
  AdminVerificationQueueSummary,
  EffectivePermissionEntry,
  FleetAffiliationItem,
  OperationalStatus,
  PermissionCode,
  ProfileEntityKind,
  StatusCascadePreview,
  VerificationPaginationMeta,
  VerificationRequestItem,
  VerifiedCompanyRecord,
  VerifiedDriverProfile,
  VerifiedEntityItem,
  VerifiedIdentityRecord,
  VerifiedPartnerProfile,
  VerifiedShipperProfile,
} from './types.ts';

export interface AdminActionResult {
  ok: boolean;
  code?: string;
  message?: string;
  fallbackKey?: string;
}

export interface AdminItemActionResult extends AdminActionResult {
  item?: VerificationRequestItem;
}

export interface AdminStoreValue {
  staffList: AdminStaffMember[];
  currentStaff: AdminStaffMember;
  isAuthenticated: boolean;
  isAuthChecking: boolean;
  reauthRequired: boolean;
  hasPendingLiveUpdate?: boolean;
  applyPendingLiveUpdate?: () => Promise<void>;
  dismissPendingLiveUpdate?: () => void;
  accessToken: string | null;
  effectivePermissions: EffectivePermissionEntry[];
  hasPermission: (code: PermissionCode) => boolean;
  requests: VerificationRequestItem[];
  verificationRevision: number;
  queueSummary: AdminVerificationQueueSummary | null;
  pendingNotices: AdminQueueNotice[];
  entities: VerifiedEntityItem[];
  identities: VerifiedIdentityRecord[];
  companies: VerifiedCompanyRecord[];
  shippers: VerifiedShipperProfile[];
  drivers: VerifiedDriverProfile[];
  partners: VerifiedPartnerProfile[];
  affiliations: FleetAffiliationItem[];
  auditLogs: AdminAuditLogItem[];
  auditLogsPagination: VerificationPaginationMeta;
  auditLogsAvailableActionCodes: string[];
  auditLogsAvailableActions: AdminAuditLogActionOption[];
  auditLogsKpis: AdminAuditLogKpis | null;
  loginWithCredentials: (
    email: string,
    password: string,
    language: string,
  ) => Promise<AdminActionResult>;
  reauthenticateSession: (
    password: string,
    language: string,
  ) => Promise<AdminActionResult>;
  signOut: () => void;
  releaseVerificationRequestInBackground: (
    requestId: string,
    options?: {
      assignmentVersion?: number | null;
      voluntaryClose?: boolean;
    },
  ) => void;
  decideDossier: (
    requestId: string,
    sectionDecisions: AdminSectionDecisionInput[],
    assignmentVersion?: number | null,
  ) => Promise<AdminActionResult>;
  pickRequest: (requestId: string) => Promise<AdminItemActionResult>;
  returnRequestToQueue: (
    requestId: string,
    payload: {
      assignmentVersion?: number | null;
      voluntaryClose?: boolean;
    },
  ) => Promise<AdminActionResult>;
  acknowledgeQueueNotice: (requestId: string) => Promise<AdminActionResult>;
  takeoverRequest: (requestId: string) => Promise<AdminItemActionResult>;
  closeRequest: (
    requestId: string,
    reason: string | null,
    assignmentVersion?: number | null,
  ) => Promise<AdminActionResult>;
  refreshVerificationData: () => Promise<void>;
  refreshAuditLogs: (query?: AdminAuditLogsQueryParams, signal?: AbortSignal) => Promise<void>;
  previewStatusCascade: (
    kind: ProfileEntityKind,
    profileId: string,
    nextStatus: OperationalStatus,
  ) => StatusCascadePreview;
  updateProfileStatus: (
    kind: ProfileEntityKind,
    profileId: string,
    nextStatus: OperationalStatus,
    reason: string,
    rowVersion?: string,
  ) => Promise<AdminActionResult>;
}

export function deriveAdminPortalRole(
  roles: readonly string[],
  departmentCode: string,
): AdminPortalRole {
  if (roles.includes('SUPER_ADMIN')) return 'SuperAdmin';
  if (roles.includes('FINANCE_AUDITOR') || departmentCode === 'FINANCE') {
    return 'FinanceAdmin';
  }
  return 'Admin';
}

export const AdminStoreContext = createContext<AdminStoreValue | null>(null);

export function useAdminStore(): AdminStoreValue {
  const ctx = useContext(AdminStoreContext);
  if (!ctx) {
    throw new Error('useAdminStore must be used inside AdminStoreProvider');
  }
  return ctx;
}
