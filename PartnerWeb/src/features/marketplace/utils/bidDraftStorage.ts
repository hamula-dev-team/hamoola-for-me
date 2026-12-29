export interface SavedBidDraft {
  publishingCycleId: string;
  offeredAmount: string;
  proposedTruckTypeId: string;
  proposedBodyTypeId: string;
  proposedTrailerTypeId: string;
  proposedVehicleSummary: string;
  driverNotes: string;
  savedAtUtc: string;
}

const DRAFT_KEY_PREFIX = 'hamoola.partnerweb.bidDraft';

function buildDraftKey(partnerAccountId: string, publishingCycleId: string): string {
  return `${DRAFT_KEY_PREFIX}:${partnerAccountId}:${publishingCycleId}`;
}

/**
 * Saves a minimal non-sensitive bid draft in sessionStorage when navigating
 * from a blocked bid modal to Security Deposit replenishment.
 */
export function saveBidDraft(
  partnerAccountId: string,
  draft: Omit<SavedBidDraft, 'savedAtUtc'>,
): void {
  if (!partnerAccountId || !draft.publishingCycleId) return;
  try {
    const payload: SavedBidDraft = {
      publishingCycleId: draft.publishingCycleId,
      offeredAmount: draft.offeredAmount,
      proposedTruckTypeId: draft.proposedTruckTypeId,
      proposedBodyTypeId: draft.proposedBodyTypeId,
      proposedTrailerTypeId: draft.proposedTrailerTypeId,
      proposedVehicleSummary: draft.proposedVehicleSummary,
      driverNotes: draft.driverNotes,
      savedAtUtc: new Date().toISOString(),
    };
    window.sessionStorage.setItem(
      buildDraftKey(partnerAccountId, draft.publishingCycleId),
      JSON.stringify(payload),
    );
  } catch {
    // Ignore storage quota/privacy restrictions.
  }
}

export function readBidDraft(
  partnerAccountId: string,
  publishingCycleId: string,
): SavedBidDraft | null {
  if (!partnerAccountId || !publishingCycleId) return null;
  try {
    const raw = window.sessionStorage.getItem(
      buildDraftKey(partnerAccountId, publishingCycleId),
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedBidDraft>;
    if (parsed.publishingCycleId !== publishingCycleId) return null;
    return {
      publishingCycleId,
      offeredAmount: String(parsed.offeredAmount ?? ''),
      proposedTruckTypeId: String(parsed.proposedTruckTypeId ?? ''),
      proposedBodyTypeId: String(parsed.proposedBodyTypeId ?? ''),
      proposedTrailerTypeId: String(parsed.proposedTrailerTypeId ?? ''),
      proposedVehicleSummary: String(parsed.proposedVehicleSummary ?? ''),
      driverNotes: String(parsed.driverNotes ?? ''),
      savedAtUtc: String(parsed.savedAtUtc ?? new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export function clearBidDraft(
  partnerAccountId: string,
  publishingCycleId: string,
): void {
  if (!partnerAccountId || !publishingCycleId) return;
  try {
    window.sessionStorage.removeItem(buildDraftKey(partnerAccountId, publishingCycleId));
  } catch {
    // Ignore storage restrictions.
  }
}

export function clearAllBidDrafts(partnerAccountId?: string): void {
  try {
    const prefix = partnerAccountId
      ? `${DRAFT_KEY_PREFIX}:${partnerAccountId}:`
      : `${DRAFT_KEY_PREFIX}:`;
    const toRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(prefix)) toRemove.push(k);
    }
    for (const k of toRemove) window.sessionStorage.removeItem(k);
  } catch {
    // Ignore storage restrictions.
  }
}
