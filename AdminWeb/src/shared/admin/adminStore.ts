import { createContext, useContext } from 'react';
import type {
  AdminAuditLogItem,
  AdminQueueNotice,
  AdminStaffMember,
  AdminVerificationQueueSummary,
  EffectivePermissionEntry,
  FleetAffiliationItem,
  OperationalStatus,
  PermissionCode,
  ProfileEntityKind,
  StatusCascadePreview,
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
  accessToken: string | null;
  effectivePermissions: EffectivePermissionEntry[];
  hasPermission: (code: PermissionCode) => boolean;
  requests: VerificationRequestItem[];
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
  approveRequest: (
    requestId: string,
    verifiedData: Record<string, string>,
    assignmentVersion?: number | null,
  ) => Promise<AdminActionResult>;
  approveRequestBatch: (
    entries: Array<{
      requestId: string;
      verifiedData: Record<string, string>;
      assignmentVersion?: number | null;
    }>,
  ) => Promise<AdminActionResult>;
  rejectRequest: (
    requestId: string,
    reason: string,
    assignmentVersion?: number | null,
  ) => Promise<AdminActionResult>;
  pickRequest: (requestId: string) => Promise<AdminItemActionResult>;
  saveReviewDraft: (
    requestId: string,
    assignmentVersion: number,
    draftData: Record<string, string> | null,
    notes: string | null,
  ) => Promise<AdminItemActionResult>;
  returnRequestToQueue: (
    requestId: string,
    payload: {
      assignmentVersion?: number | null;
      draftData?: Record<string, string> | null;
      notes?: string | null;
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
  refreshAuditLogs: () => Promise<void>;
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
  ) => Promise<AdminActionResult>;
}

export const AdminStoreContext = createContext<AdminStoreValue | null>(null);

export function useAdminStore(): AdminStoreValue {
  const ctx = useContext(AdminStoreContext);
  if (!ctx) {
    throw new Error('useAdminStore must be used inside AdminStoreProvider');
  }
  return ctx;
}
