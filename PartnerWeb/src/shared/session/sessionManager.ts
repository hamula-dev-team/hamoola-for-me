import { useEffect, useId } from 'react';
import { getPartnerDeviceHeaders } from '../api/deviceMetadata.ts';
import type { AuthSessionPayload } from '../api/identityAuthApi.ts';
import { getApiBaseUrl } from '../config/portalConfig.ts';
import {
  reportConnectivityOffline,
  reportConnectivityOnline,
} from '../connectivity/connectivityState.ts';

export const PARTNER_RETURN_TO_STORAGE_KEY = 'hamoola_partnerweb_return_to';
export const PARTNER_EXPIRED_NOTICE_KEY = 'hamoola_partnerweb_expired_notice';
const AUTH_CHANNEL_NAME = 'hamoola-partnerweb-session';
const AUTH_SYNC_STORAGE_KEY = 'hamoola_partnerweb_session_sync';
const REFRESH_LOCK_NAME = 'hamoola_partnerweb_refresh_lock';
const PROACTIVE_REFRESH_BUFFER_MS = 60_000;

export type RefreshAttemptResult =
  | { outcome: 'refreshed'; accessToken: string }
  | { outcome: 'unauthorized' }
  | { outcome: 'network_error' };

export type TerminalUnauthorizedReason =
  | 'TOKEN_EXPIRED'
  | 'SESSION_REVOKED'
  | 'DEVICE_UNTRUSTED';

export type SecurityBlockReason =
  | 'locked'
  | 'suspended'
  | 'banned'
  | 'revoked'
  | 'deleted';

interface PartnerSessionHandlers {
  onSessionSynced: (payload: AuthSessionPayload) => void;
  onRemoteSignOut: () => void;
  onRequireReauthModal: (options?: { requiresDeviceOtp?: boolean }) => void;
  onRedirectToLogin: (returnToPath: string) => void;
  onSecurityBlock: (reason: SecurityBlockReason) => void;
}

interface BroadcastAuthMessage {
  type: 'TOKEN_REFRESHED' | 'SIGNED_OUT';
  payload?: AuthSessionPayload;
  ts: number;
}

let handlers: PartnerSessionHandlers | null = null;
let currentAccessToken: string | null = null;
let currentExpiresAtMs: number | null = null;
let sessionGeneration = 1;
let unauthorizedHandledForGeneration = 0;
let inFlightRefresh: Promise<RefreshAttemptResult> | null = null;
let broadcastChannel: BroadcastChannel | null = null;
let syncInitialized = false;
let reauthSuppressed = false;
let beforeUnloadAttached = false;

const activeWorkScopes = new Set<string>();

function handleBeforeUnload(event: BeforeUnloadEvent): void {
  if (activeWorkScopes.size === 0) return;
  event.preventDefault();
  event.returnValue = '';
}

function syncBeforeUnloadListener(): void {
  if (typeof window === 'undefined') return;
  if (activeWorkScopes.size > 0 && !beforeUnloadAttached) {
    window.addEventListener('beforeunload', handleBeforeUnload);
    beforeUnloadAttached = true;
  } else if (activeWorkScopes.size === 0 && beforeUnloadAttached) {
    window.removeEventListener('beforeunload', handleBeforeUnload);
    beforeUnloadAttached = false;
  }
}

export function isReauthSuppressed(): boolean {
  return reauthSuppressed;
}

export function setReauthSuppressed(suppressed: boolean): void {
  reauthSuppressed = suppressed;
}

export function parseJwtExpiryMs(token: string | null | undefined): number | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length < 2) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decoded = JSON.parse(window.atob(padded)) as { exp?: unknown };
    return typeof decoded.exp === 'number' && Number.isFinite(decoded.exp)
      ? decoded.exp * 1000
      : null;
  } catch {
    return null;
  }
}

export function isAccessTokenExpiringSoon(
  token: string | null | undefined,
  bufferMs = PROACTIVE_REFRESH_BUFFER_MS,
): boolean {
  if (!token) return false;
  const expMs =
    token === currentAccessToken && currentExpiresAtMs
      ? currentExpiresAtMs
      : parseJwtExpiryMs(token);
  if (!expMs) return false;
  return expMs - Date.now() <= bufferMs;
}

export function getActivePartnerToken(): string | null {
  return currentAccessToken;
}

export function setActivePartnerToken(
  token: string | null,
  expiresAtIso?: string | null,
): void {
  currentAccessToken = token;
  if (!token) {
    currentExpiresAtMs = null;
    return;
  }
  const parsedIso = expiresAtIso ? Date.parse(expiresAtIso) : Number.NaN;
  currentExpiresAtMs = Number.isFinite(parsedIso)
    ? parsedIso
    : parseJwtExpiryMs(token);
}

export function bumpPartnerSessionGeneration(): number {
  sessionGeneration += 1;
  unauthorizedHandledForGeneration = 0;
  inFlightRefresh = null;
  return sessionGeneration;
}

export function hasActivePartnerWorkScope(): boolean {
  return activeWorkScopes.size > 0;
}

export function registerPartnerWorkScope(scopeId: string): () => void {
  activeWorkScopes.add(scopeId);
  syncBeforeUnloadListener();
  return () => {
    activeWorkScopes.delete(scopeId);
    syncBeforeUnloadListener();
  };
}

export function useActiveWorkScope(active: boolean, prefix = 'partner-work'): void {
  const uid = useId();
  useEffect(() => {
    if (!active) return;
    return registerPartnerWorkScope(`${prefix}:${uid}`);
  }, [active, prefix, uid]);
}

function postSyncMessage(message: BroadcastAuthMessage): void {
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage(message);
    } catch {
      // ignore broadcast errors
    }
  }
  try {
    window.localStorage.setItem(AUTH_SYNC_STORAGE_KEY, JSON.stringify(message));
  } catch {
    // ignore storage errors
  }
}

export function broadcastPartnerSessionRefreshed(payload: AuthSessionPayload): void {
  postSyncMessage({ type: 'TOKEN_REFRESHED', payload, ts: Date.now() });
}

export function broadcastPartnerSignedOut(): void {
  postSyncMessage({ type: 'SIGNED_OUT', ts: Date.now() });
}

function handleIncomingSyncMessage(msg: BroadcastAuthMessage): void {
  if (msg.type === 'TOKEN_REFRESHED' && msg.payload?.accessToken) {
    setActivePartnerToken(msg.payload.accessToken, msg.payload.expiresAt);
    unauthorizedHandledForGeneration = 0;
    handlers?.onSessionSynced(msg.payload);
  } else if (msg.type === 'SIGNED_OUT') {
    setActivePartnerToken(null);
    bumpPartnerSessionGeneration();
    handlers?.onRemoteSignOut();
  }
}

export function registerPartnerSessionHandlers(next: PartnerSessionHandlers): void {
  handlers = next;
  if (syncInitialized || typeof window === 'undefined') return;
  syncInitialized = true;

  if (typeof BroadcastChannel !== 'undefined') {
    broadcastChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
    broadcastChannel.onmessage = (event: MessageEvent<BroadcastAuthMessage>) => {
      if (event.data) {
        handleIncomingSyncMessage(event.data);
      }
    };
  }

  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key !== AUTH_SYNC_STORAGE_KEY || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as BroadcastAuthMessage;
      handleIncomingSyncMessage(parsed);
    } catch {
      // ignore malformed sync message
    }
  });
}

export async function runWithPartnerTokenLock<T>(
  task: () => Promise<T>,
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(REFRESH_LOCK_NAME, task);
  }
  return task();
}

export async function tryRefreshPartnerSession(
  language: string,
  failedWithToken?: string | null,
): Promise<RefreshAttemptResult> {
  if (
    failedWithToken &&
    currentAccessToken &&
    currentAccessToken !== failedWithToken
  ) {
    return { outcome: 'refreshed', accessToken: currentAccessToken };
  }

  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const capturedGeneration = sessionGeneration;

  const refreshPromise = runWithPartnerTokenLock<RefreshAttemptResult>(async () => {
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/v1/identity/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'Accept-Language': language.toLowerCase().startsWith('en') ? 'en' : 'ar',
          ...getPartnerDeviceHeaders(),
        },
        body: '{}',
      });

      if (capturedGeneration !== sessionGeneration) {
        return currentAccessToken
          ? { outcome: 'refreshed', accessToken: currentAccessToken }
          : { outcome: 'unauthorized' };
      }

      if (response.status === 401 || response.status === 403) {
        return { outcome: 'unauthorized' };
      }

      if (!response.ok) {
        return { outcome: 'network_error' };
      }

      const json = (await response.json()) as {
        success?: boolean;
        data?: AuthSessionPayload;
      };
      if (!json?.success || !json.data?.accessToken) {
        return { outcome: 'unauthorized' };
      }

      reportConnectivityOnline();
      setActivePartnerToken(json.data.accessToken, json.data.expiresAt);
      unauthorizedHandledForGeneration = 0;
      handlers?.onSessionSynced(json.data);
      broadcastPartnerSessionRefreshed(json.data);
      return { outcome: 'refreshed', accessToken: json.data.accessToken };
    } catch {
      reportConnectivityOffline();
      return { outcome: 'network_error' };
    }
  });

  inFlightRefresh = refreshPromise;
  try {
    return await refreshPromise;
  } finally {
    if (inFlightRefresh === refreshPromise) {
      inFlightRefresh = null;
    }
  }
}

export function handleTerminalPartnerUnauthorized(
  reason: TerminalUnauthorizedReason = 'TOKEN_EXPIRED',
): void {
  const isImmediateModalReason =
    reason === 'SESSION_REVOKED' || reason === 'DEVICE_UNTRUSTED';
  if (
    unauthorizedHandledForGeneration === sessionGeneration &&
    !isImmediateModalReason
  ) {
    return;
  }
  unauthorizedHandledForGeneration = sessionGeneration;
  setActivePartnerToken(null);

  if (isImmediateModalReason || hasActivePartnerWorkScope()) {
    setReauthSuppressed(true);
    handlers?.onRequireReauthModal({
      requiresDeviceOtp: reason === 'DEVICE_UNTRUSTED',
    });
    return;
  }

  const returnTo =
    typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}`
      : '/dashboard';
  try {
    window.sessionStorage.setItem(PARTNER_EXPIRED_NOTICE_KEY, '1');
    window.sessionStorage.setItem(PARTNER_RETURN_TO_STORAGE_KEY, returnTo);
  } catch {
    // ignore storage errors
  }
  handlers?.onRedirectToLogin(returnTo);
}

export function handlePartnerSecurityBlock(reason: SecurityBlockReason): void {
  setActivePartnerToken(null);
  bumpPartnerSessionGeneration();
  setReauthSuppressed(false);
  handlers?.onSecurityBlock(reason);
}
