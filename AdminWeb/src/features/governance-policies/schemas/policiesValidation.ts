import {
  isSensitiveActorEdit,
  isSensitiveMatrixEdit,
  type ActorOperationPolicyDto,
  type ActorPolicyFormInput,
  type MatrixPolicyFormInput,
  type PolicyFieldError,
  type PublishingPolicyMatrixDto,
} from '../types/policies.types.ts';

/** Rule 09 sequential validator for Audience / Distribution / Pricing Matrix Policy form. */
export function validateMatrixPolicyForm(
  original: PublishingPolicyMatrixDto,
  draft: MatrixPolicyFormInput,
  allRowsInTab: PublishingPolicyMatrixDto[],
): PolicyFieldError | null {
  if (!draft.nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!draft.nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }

  const otherActiveRows = allRowsInTab.filter(
    (r) => r.code !== original.code && r.isActive,
  );

  // Per-Actor Minimum 1 Active Option Lock
  if (
    original.isActive &&
    original.allowedForIndividualShipper &&
    !(draft.isActive && draft.allowedForIndividualShipper) &&
    otherActiveRows.filter((r) => r.allowedForIndividualShipper).length === 0
  ) {
    return {
      field: !draft.isActive ? 'isActive' : 'allowedForIndividualShipper',
      messageKey: 'validation.lastActiveForIndividualLocked',
    };
  }

  if (
    original.isActive &&
    original.allowedForCommercialShipper &&
    !(draft.isActive && draft.allowedForCommercialShipper) &&
    otherActiveRows.filter((r) => r.allowedForCommercialShipper).length === 0
  ) {
    return {
      field: !draft.isActive ? 'isActive' : 'allowedForCommercialShipper',
      messageKey: 'validation.lastActiveForCommercialLocked',
    };
  }

  if (
    original.isActive &&
    original.allowedForOutboundPartner &&
    !(draft.isActive && draft.allowedForOutboundPartner) &&
    otherActiveRows.filter((r) => r.allowedForOutboundPartner).length === 0
  ) {
    return {
      field: !draft.isActive ? 'isActive' : 'allowedForOutboundPartner',
      messageKey: 'validation.lastActiveForOutboundLocked',
    };
  }

  if (isSensitiveMatrixEdit(original, draft)) {
    const reason = draft.auditReason.trim();
    if (!reason) {
      return {
        field: 'auditReason',
        messageKey: 'validation.auditReasonRequired',
      };
    }
    if (reason.length < 5) {
      return {
        field: 'auditReason',
        messageKey: 'validation.auditReasonMinLength',
      };
    }
  }

  if (!Number.isInteger(draft.sortOrder) || draft.sortOrder < 0) {
    return { field: 'sortOrder', messageKey: 'validation.sortOrderInvalid' };
  }

  return null;
}

/** Rule 09 sequential validator for Actor Role Operation & Commission Policy form. */
export function validateActorPolicyForm(
  original: ActorOperationPolicyDto,
  draft: ActorPolicyFormInput,
): PolicyFieldError | null {
  if (!draft.nameAr.trim()) {
    return { field: 'nameAr', messageKey: 'validation.nameArRequired' };
  }
  if (!draft.nameEn.trim()) {
    return { field: 'nameEn', messageKey: 'validation.nameEnRequired' };
  }

  const ownerPct = Number(draft.ownerCommissionPercent);
  if (
    !draft.ownerCommissionPercent.trim() ||
    !Number.isFinite(ownerPct) ||
    ownerPct < 0 ||
    ownerPct > 100
  ) {
    return {
      field: 'ownerCommissionPercent',
      messageKey: 'validation.commissionRange',
    };
  }

  const provPct = Number(draft.providerCommissionPercent);
  if (
    !draft.providerCommissionPercent.trim() ||
    !Number.isFinite(provPct) ||
    provPct < 0 ||
    provPct > 100
  ) {
    return {
      field: 'providerCommissionPercent',
      messageKey: 'validation.commissionRange',
    };
  }

  if (draft.maxPublishedLoadsOverride.trim() !== '') {
    const loadsCap = Number(draft.maxPublishedLoadsOverride);
    if (!Number.isInteger(loadsCap) || loadsCap < 1) {
      return {
        field: 'maxPublishedLoadsOverride',
        messageKey: 'validation.overridePositive',
      };
    }
  }

  if (draft.maxPendingBidsOverride.trim() !== '') {
    const bidsCap = Number(draft.maxPendingBidsOverride);
    if (!Number.isInteger(bidsCap) || bidsCap < 1) {
      return {
        field: 'maxPendingBidsOverride',
        messageKey: 'validation.overridePositive',
      };
    }
  }

  if (isSensitiveActorEdit(original, draft)) {
    const reason = draft.auditReason.trim();
    if (!reason) {
      return {
        field: 'auditReason',
        messageKey: 'validation.auditReasonRequired',
      };
    }
    if (reason.length < 5) {
      return {
        field: 'auditReason',
        messageKey: 'validation.auditReasonMinLength',
      };
    }
  }

  return null;
}
