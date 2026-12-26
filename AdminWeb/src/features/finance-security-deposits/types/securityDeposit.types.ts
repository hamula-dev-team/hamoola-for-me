export type SecurityDepositRoleCode =
  | 'IndividualShipper'
  | 'CommercialShipper'
  | 'IndependentDriver'
  | 'TransportPartner';

export type SecurityDepositEnforcementMode =
  | 'Exempt'
  | 'OptionalBadge'
  | 'FixedRequired'
  | 'ProgressiveReserve';

export type SecurityDepositCaseStatus =
  | 'LockedForReview'
  | 'PendingSuperAdminApproval'
  | 'Settled'
  | 'Released'
  | 'Cancelled';

export type SecurityDepositDecisionType =
  | 'Release'
  | 'CompensateCounterparty'
  | 'PlatformPenalty'
  | 'Split';

export interface SecurityDepositPolicyDto {
  policyId: string;
  actorRoleCode: SecurityDepositRoleCode;
  currencyCode: string;
  enforcementMode: SecurityDepositEnforcementMode;
  requiredAmount?: number | null;
  reserveRatePerSettlement?: number | null;
  replenishGraceHours?: number | null;
  cooldownReleaseHours?: number | null;
  slashMakerCheckerThreshold: number;
  policyVersion: number;
  effectiveFromUtc: string;
  effectiveToUtc?: string | null;
  isActive: boolean;
  auditReason: string;
  createdByActorUserId: string;
  createdAtUtc: string;
  concurrencyVersion: number;
}

export interface PublishSecurityDepositPolicyRequest {
  actorRoleCode: SecurityDepositRoleCode;
  currencyCode: string;
  enforcementMode: SecurityDepositEnforcementMode;
  requiredAmount?: number | null;
  reserveRatePerSettlement?: number | null;
  replenishGraceHours?: number | null;
  cooldownReleaseHours?: number | null;
  slashMakerCheckerThreshold: number;
  auditReason: string;
}

export interface SecurityDepositUserOverrideDto {
  overrideId: string;
  ownerAccountId: string;
  ownerDisplayName: string;
  ownerRoleLabel?: string | null;
  currencyCode: string;
  enforcementMode?: SecurityDepositEnforcementMode | null;
  requiredAmount?: number | null;
  reserveRatePerSettlement?: number | null;
  replenishGraceHours?: number | null;
  cooldownReleaseHours?: number | null;
  slashMakerCheckerThreshold?: number | null;
  reason: string;
  effectiveFromUtc: string;
  effectiveToUtc?: string | null;
  isActive: boolean;
  approvedByActorUserId: string;
  createdAtUtc: string;
  concurrencyVersion: number;
}

export interface UpsertSecurityDepositOverrideRequest {
  ownerAccountId: string;
  currencyCode: string;
  enforcementMode?: SecurityDepositEnforcementMode | null;
  requiredAmount?: number | null;
  reserveRatePerSettlement?: number | null;
  replenishGraceHours?: number | null;
  cooldownReleaseHours?: number | null;
  slashMakerCheckerThreshold?: number | null;
  reason: string;
}

export interface SecurityDepositCaseDto {
  caseId: string;
  caseReference: string;
  violatorOwnerAccountId: string;
  violatorDisplayName: string;
  violatorRoleLabel?: string | null;
  harmedOwnerAccountId?: string | null;
  harmedDisplayName?: string | null;
  loadId?: string | null;
  loadCode?: string | null;
  currencyCode: string;
  policySnapshotJson: string;
  lockedAmount: number;
  compensationAmount: number;
  penaltyAmount: number;
  shortfallAmount: number;
  caseStatus: SecurityDepositCaseStatus;
  decisionType?: SecurityDepositDecisionType | null;
  reason: string;
  decisionReason?: string | null;
  evidenceRef?: string | null;
  proposedByActorUserId?: string | null;
  proposedAtUtc?: string | null;
  resolvedByActorUserId?: string | null;
  resolvedAtUtc?: string | null;
  createdByActorUserId: string;
  createdAtUtc: string;
  ledgerCommitId?: string | null;
  edgeAlertSentAtUtc?: string | null;
  replenishDueAtUtc?: string | null;
  isSelfOwnedCase: boolean;
  canCurrentActorApproveProposal: boolean;
  concurrencyVersion: number;
}

export interface LockSecurityDepositCaseRequest {
  violatorOwnerAccountId: string;
  harmedOwnerAccountId?: string | null;
  loadCode?: string | null;
  currencyCode: string;
  amount: number;
  reason: string;
  evidenceRef?: string | null;
  violatorRoleCode?: string | null;
}

export interface AdjudicateSecurityDepositCaseRequest {
  concurrencyVersion: number;
  decisionType: SecurityDepositDecisionType;
  compensationAmount: number;
  penaltyAmount: number;
  harmedOwnerAccountId?: string | null;
  decisionReason: string;
  evidenceRef?: string | null;
}
