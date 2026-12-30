export type PoliciesTabKey = 'audience' | 'distribution' | 'pricing' | 'actors';

export type MatrixActorKey = 'individual' | 'commercial' | 'outbound';

export type ActorRoleCode =
  | 'IndividualShipper'
  | 'CommercialShipper'
  | 'TransportPartner'
  | 'IndependentDriver';

export type MaxPendingBidsMode = 'InheritDefault' | 'CustomLimit' | 'Unlimited';

export type ActorCapabilityKey =
  | 'canCreateAndPublishLoads'
  | 'canUsePrivateNetwork'
  | 'canPlaceBids'
  | 'canInstantBook'
  | 'canRequestReversal';

export interface PublishingPolicyMatrixDto {
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  allowedForIndividualShipper: boolean;
  isDefaultForIndividualShipper: boolean;
  allowedForCommercialShipper: boolean;
  isDefaultForCommercialShipper: boolean;
  allowedForOutboundPartner: boolean;
  isDefaultForOutboundPartner: boolean;
  iconKey?: string | null;
  sortOrder: number;
  isActive: boolean;
  updatedAtUtc?: string | null;
  rowVersion?: string | null;
}

export interface ActorOperationPolicyDto {
  actorRoleCode: ActorRoleCode;
  nameAr: string;
  nameEn: string;
  ownerCommissionRate: number;
  providerCommissionRate: number;
  canCreateAndPublishLoads: boolean;
  canUsePrivateNetwork: boolean;
  canPlaceBids: boolean;
  canInstantBook: boolean;
  canRequestReversal: boolean;
  canTopupWallet: boolean;
  canWithdrawPayout: boolean;
  maxPublishedLoadsOverride: number | null;
  maxPendingBidsOverride: number | null;
  maxPendingBidsMode?: MaxPendingBidsMode;
  isActive: boolean;
  updatedAtUtc?: string | null;
  rowVersion?: string | null;
}

export interface PolicyVersionsPayload {
  version?: number;
}

export interface MatrixPolicyFormInput {
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  allowedForIndividualShipper: boolean;
  isDefaultForIndividualShipper: boolean;
  allowedForCommercialShipper: boolean;
  isDefaultForCommercialShipper: boolean;
  allowedForOutboundPartner: boolean;
  isDefaultForOutboundPartner: boolean;
  sortOrder: number;
  isActive: boolean;
  auditReason: string;
}

export interface ActorPolicyFormInput {
  nameAr: string;
  nameEn: string;
  canCreateAndPublishLoads: boolean;
  canUsePrivateNetwork: boolean;
  canPlaceBids: boolean;
  canInstantBook: boolean;
  canRequestReversal: boolean;
  maxPublishedLoadsOverride: string;
  maxPendingBidsMode: MaxPendingBidsMode;
  maxPendingBidsOverride: string;
  isActive: boolean;
  auditReason: string;
}

export type PolicyDrawerMode =
  | {
      kind: 'matrix';
      tab: 'audience' | 'distribution' | 'pricing';
      item: PublishingPolicyMatrixDto;
    }
  | { kind: 'actor'; item: ActorOperationPolicyDto };

export interface PolicyFieldError {
  field: string;
  messageKey: string;
}

export const ACTOR_CAPABILITY_KEYS: readonly ActorCapabilityKey[] = [
  'canCreateAndPublishLoads',
  'canUsePrivateNetwork',
  'canPlaceBids',
  'canInstantBook',
  'canRequestReversal',
] as const;

export function isActorColumnSystemLocked(
  tab: 'audience' | 'distribution' | 'pricing',
  code: string,
  actor: MatrixActorKey,
): boolean {
  if (tab === 'audience' && code === 'TransportPartnersOnly') {
    return actor === 'outbound';
  }
  if (tab === 'distribution' && code !== 'OpenMarketplaceOnly') {
    return actor === 'individual' || actor === 'commercial';
  }
  return false;
}

export function getActorCapabilityLocks(
  roleCode: ActorRoleCode,
): Record<ActorCapabilityKey, boolean> {
  if (
    roleCode === 'IndividualShipper' ||
    roleCode === 'CommercialShipper'
  ) {
    return {
      canCreateAndPublishLoads: false,
      canUsePrivateNetwork: true,
      canPlaceBids: true,
      canInstantBook: true,
      canRequestReversal: false,
    };
  }
  if (roleCode === 'IndependentDriver') {
    return {
      canCreateAndPublishLoads: true,
      canUsePrivateNetwork: true,
      canPlaceBids: false,
      canInstantBook: false,
      canRequestReversal: false,
    };
  }
  return {
    canCreateAndPublishLoads: false,
    canUsePrivateNetwork: false,
    canPlaceBids: false,
    canInstantBook: false,
    canRequestReversal: false,
  };
}

export function isLastActiveOptionAcrossAnyActor(
  row: PublishingPolicyMatrixDto,
  allRows: PublishingPolicyMatrixDto[],
): boolean {
  if (!row.isActive) return false;
  const activeRows = allRows.filter((r) => r.isActive);

  if (
    row.allowedForIndividualShipper &&
    activeRows.filter((r) => r.allowedForIndividualShipper).length <= 1
  ) {
    return true;
  }
  if (
    row.allowedForCommercialShipper &&
    activeRows.filter((r) => r.allowedForCommercialShipper).length <= 1
  ) {
    return true;
  }
  if (
    row.allowedForOutboundPartner &&
    activeRows.filter((r) => r.allowedForOutboundPartner).length <= 1
  ) {
    return true;
  }
  return false;
}

export function isSensitiveMatrixEdit(
  original: PublishingPolicyMatrixDto,
  draft: MatrixPolicyFormInput,
): boolean {
  return (
    (original.isActive && !draft.isActive) ||
    (original.allowedForIndividualShipper &&
      !draft.allowedForIndividualShipper) ||
    (original.allowedForCommercialShipper &&
      !draft.allowedForCommercialShipper) ||
    (original.allowedForOutboundPartner && !draft.allowedForOutboundPartner)
  );
}

export function isSensitiveActorEdit(
  original: ActorOperationPolicyDto,
  draft: ActorPolicyFormInput,
): boolean {
  if (original.isActive && !draft.isActive) {
    return true;
  }
  return ACTOR_CAPABILITY_KEYS.some(
    (key) => original[key] && !draft[key],
  );
}
