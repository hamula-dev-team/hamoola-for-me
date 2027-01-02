import type {
  VerificationAttachment,
  AdminSectionDecisionInput,
  VerificationRejectionReason,
  VerificationRequestItem,
  VerificationSectionItem,
  VerificationSectionType,
} from '../../../shared/admin/types.ts';

export type SectionDecisionMap = Partial<
  Record<VerificationSectionType, AdminSectionDecisionInput>
>;

/** Each inner list is a set of acceptable document alternatives for one requirement. */
const REQUIRED_DOCUMENT_TYPE_GROUPS: Record<VerificationSectionType, string[][]> = {
  PERSONAL_ID: [['ID_FRONT'], ['ID_BACK'], ['SELFIE_WITH_ID']],
  DRIVER_LICENSE: [['LICENSE_FRONT'], ['LICENSE_BACK']],
  COMMERCIAL_GUARANTEE: [['COMMERCIAL_GUARANTEE']],
  COMPANY_DOCS: [['CR_PDF', 'CR_FRONT'], ['CR_PDF', 'CR_BACK'], ['TAX_CARD']],
  TRANSPORT_LICENSE: [['TRANSPORT_LICENSE']],
};

/**
 * Approval requires every server-defined document requirement to have a current
 * attachment whose protected bytes loaded successfully in this review session.
 */
export function areRequiredDocumentsReadyForApproval(
  sectionType: VerificationSectionType,
  documents: VerificationAttachment[],
  previewedDocumentIds: ReadonlySet<string>,
): boolean {
  const currentDocuments = documents.filter((document) => !document.isApprovedArchive);
  return REQUIRED_DOCUMENT_TYPE_GROUPS[sectionType].every((group) =>
    currentDocuments.some(
      (document) =>
        group.includes(document.documentType.toUpperCase()) &&
        previewedDocumentIds.has(document.id),
    ),
  );
}

/**
 * Returns only the sections currently submitted and awaiting review in this dossier.
 * Previously approved or untouched sections are excluded so Screens 6 & 7 count (0/1) etc.
 */
export function getReviewableSections(
  item: VerificationRequestItem,
): VerificationSectionItem[] {
  return item.sections.filter((sec) => sec.status === 'SUBMITTED');
}

/**
 * Returns all sections that should be displayed in the Parent Container
 * (excluding NOT_SUBMITTED and DRAFT).
 */
export function getVisibleDossierSections(
  item: VerificationRequestItem,
): VerificationSectionItem[] {
  return item.sections.filter(
    (sec) => sec.status !== 'NOT_SUBMITTED' && sec.status !== 'DRAFT',
  );
}

/** Counts how many reviewable sections currently have a temporary decision in React State. */
export function countDecidedSections(
  reviewableSections: VerificationSectionItem[],
  decisions: SectionDecisionMap,
): number {
  let count = 0;
  for (const sec of reviewableSections) {
    if (decisions[sec.sectionType]) {
      count += 1;
    }
  }
  return count;
}

/** Returns true only when there is at least 1 reviewable section and all of them are decided. */
export function isDossierReadyToSubmit(
  reviewableSections: VerificationSectionItem[],
  decisions: SectionDecisionMap,
): boolean {
  if (reviewableSections.length === 0) return false;
  return (
    countDecidedSections(reviewableSections, decisions) ===
    reviewableSections.length
  );
}

/** Builds the atomic `sectionDecisions` payload for `POST .../decide`. */
export function buildSectionDecisionsPayload(
  reviewableSections: VerificationSectionItem[],
  decisions: SectionDecisionMap,
): AdminSectionDecisionInput[] {
  const result: AdminSectionDecisionInput[] = [];
  for (const sec of reviewableSections) {
    const dec = decisions[sec.sectionType];
    if (!dec) continue;
    result.push({
      sectionType: sec.sectionType,
      decision: dec.decision,
      rejectionCode: dec.decision === 'REJECT' ? (dec.rejectionCode ?? null) : null,
      rejectType: dec.decision === 'REJECT' ? (dec.rejectType ?? 'RETRY') : null,
      rejectionReason:
        dec.decision === 'REJECT' ? (dec.rejectionReason ?? null) : null,
    });
  }
  return result;
}

/** Filters active rejection reasons applicable to the given section, sorted by sortOrder. */
export function filterRejectionReasonsForSection(
  reasons: VerificationRejectionReason[],
  sectionType: VerificationSectionType,
): VerificationRejectionReason[] {
  return reasons
    .filter(
      (r) =>
        r.isActive &&
        (r.applicableSections.length === 0 ||
          r.applicableSections.includes(sectionType)),
    )
    .sort((a, b) => a.sortOrder - b.sortOrder);
}
