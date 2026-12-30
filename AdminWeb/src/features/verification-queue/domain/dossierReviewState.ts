import type {
  AdminSectionDecisionInput,
  VerificationRejectionReason,
  VerificationRequestItem,
  VerificationSectionItem,
  VerificationSectionType,
} from '../../../shared/admin/types.ts';

export type SectionDecisionMap = Partial<
  Record<VerificationSectionType, AdminSectionDecisionInput>
>;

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
