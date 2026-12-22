import type { ShipperSessionUser } from './shipperSession.ts';

const SIDEBAR_DISMISSED_KEY = 'hamoola_shipper_sidebar_pulse_dismissed';

export function buildVerificationEventKey(user: ShipperSessionUser | null): string | null {
  if (!user || !user.verificationRequestId) return null;
  const status = user.identity.status;
  if (status !== 'REJECTED' && status !== 'APPROVED') {
    return null;
  }
  return [
    user.id,
    user.verificationRequestId,
    status,
    user.verificationReviewedAt ?? user.identity.verifiedAt ?? '',
    user.identity.rejectionReason ?? '',
  ].join(':');
}

function readStoredKey(storageKey: string): string | null {
  try {
    return window.localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function writeStoredKey(storageKey: string, value: string): void {
  try {
    window.localStorage.setItem(storageKey, value);
  } catch {
    // Ignore storage quota / privacy errors.
  }
}

export function isSidebarPulseDismissed(eventKey: string | null): boolean {
  if (!eventKey) return true;
  return readStoredKey(SIDEBAR_DISMISSED_KEY) === eventKey;
}

export function dismissSidebarPulse(eventKey: string | null): void {
  if (!eventKey) return;
  writeStoredKey(SIDEBAR_DISMISSED_KEY, eventKey);
}
