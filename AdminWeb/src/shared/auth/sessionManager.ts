import { useEffect, useId } from 'react';
import type { ServerAdminLoginPayload } from '../api/adminAuthApi.ts';
import {
  reportConnectivityOffline,
  reportConnectivityOnline,
} from '../connectivity/connectivityState.ts';

const API_BASE_URL =
  (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? '';

export const ADMIN_TOKEN_STORAGE_KEY = 'hamoola.admin.access_token';
export const ADMIN_RETURN_TO_STORAGE_KEY = 'hamoola_adminweb_return_to';
export const ADMIN_EXPIRED_NOTICE_KEY = 'hamoola_adminweb_expired_notice';
const AUTH_CHANNEL_NAME = 'hamoola-adminweb-session';
const REFRESH_LOCK_NAME = 'hamoola_adminweb_refresh_lock';
const PROACTIVE_REFRESH_BUFFER_MS = 60_000;

export type RefreshAttemptResult =
  | { outcome: 'refreshed'; accessToken: string }
  | { outcome: 'unauthorized' }
  | { outcome: 'network_error' };

interface AdminSessionHandlers {
  onSessionSynced: (payload: ServerAdminLoginPayload) => void;
  onRemoteSignOut: () => void;
  onRequireReauthModal: () => void;
  onRedirectToLogin: (returnToPath: string) => void;
  onAccountBlocked?: (code: 'ACCOUNT_LOCKED' | 'PORTAL_SUSPENDED') => void;
  onSyncStaffProfile?: () => Promise<void> | void;
}

interface BroadcastAuthMessage {
  type: 'TOKEN_REFRESHED' | 'SIGNED_OUT';
  payload?: ServerAdminLoginPayload;
  expiresAtMs?: number;
}

let handlers: AdminSessionHandlers | null = null;
let currentAccessToken: string | null = null;
let currentExpiresAtMs: number | null = null;
let sessionGeneration = 1;
let unauthorizedHandledForGeneration = 0;
let inFlightRefresh: Promise<RefreshAttemptResult> | null = null;
let inFlightStaffSync: Promise<void> | null = null;
let lastStaffSyncAtMs = 0;
let broadcastChannel: BroadcastChannel | null = null;
let syncInitialized = false;
let reauthSuppressed = false;

const STAFF_SYNC_DEBOUNCE_MS = 2000;
const activeWorkScopes = new Set<string>();
const dirtyWorkScopes = new Set<string>();
const dirtyWorkScopeListeners = new Set<() => void>();
const reauthSuppressedListeners = new Set<() => void>();

export function parseJwtExpiryMs(token: string | null | undefined): number | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length < 2) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const decoded = JSON.parse(globalThis.atob(padded)) as { exp?: unknown };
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

export function getActiveAdminToken(): string | null {
  return currentAccessToken;
}

export function setActiveAdminToken(token: string | null, expiresAtIso?: string | null): void {
  currentAccessToken = token;
  if (!token) {
    currentExpiresAtMs = null;
    try {
      window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    return;
  }

  const parsedIso = expiresAtIso ? Date.parse(expiresAtIso) : Number.NaN;
  currentExpiresAtMs = Number.isFinite(parsedIso) ? parsedIso : parseJwtExpiryMs(token);
}

export function bumpAdminSessionGeneration(): number {
  sessionGeneration += 1;
  unauthorizedHandledForGeneration = 0;
  inFlightRefresh = null;
  return sessionGeneration;
}

export function hasActiveAdminWorkScope(): boolean {
  return activeWorkScopes.size > 0;
}

export function registerAdminWorkScope(scopeId: string): () => void {
  activeWorkScopes.add(scopeId);
  return () => {
    activeWorkScopes.delete(scopeId);
  };
}

function emitDirtyWorkScopeChange(): void {
  for (const listener of dirtyWorkScopeListeners) {
    listener();
  }
}

export function hasDirtyAdminWorkScope(): boolean {
  return dirtyWorkScopes.size > 0;
}

export function registerDirtyWorkScope(scopeId: string): () => void {
  dirtyWorkScopes.add(scopeId);
  emitDirtyWorkScopeChange();
  return () => {
    if (dirtyWorkScopes.delete(scopeId)) {
      emitDirtyWorkScopeChange();
    }
  };
}

export function subscribeDirtyWorkScope(listener: () => void): () => void {
  dirtyWorkScopeListeners.add(listener);
  return () => {
    dirtyWorkScopeListeners.delete(listener);
  };
}

export function setReauthSuppressed(suppressed: boolean): void {
  if (reauthSuppressed === suppressed) return;
  reauthSuppressed = suppressed;
  for (const listener of reauthSuppressedListeners) {
    listener();
  }
}

export function isReauthSuppressed(): boolean {
  return reauthSuppressed;
}

export function subscribeReauthSuppressed(listener: () => void): () => void {
  reauthSuppressedListeners.add(listener);
  return () => {
    reauthSuppressedListeners.delete(listener);
  };
}

/**
 * Registers an active drawer/form context so terminal 401 opens the Re-Auth modal
 * instead of navigating away and discarding user inputs.
 */
export function useActiveWorkScope(active: boolean, explicitId?: string): void {
  const generatedId = useId();
  const scopeId = explicitId ?? generatedId;

  useEffect(() => {
    if (!active) return;
    return registerAdminWorkScope(scopeId);
  }, [active, scopeId]);
}

/**
 * Marks an active form/drawer as having unsaved edits (`isDirty`), protecting it with:
 * 1. Active work scope (Re-Auth modal on 401 instead of redirect)
 * 2. Dirty work scope (non-destructive live-update banner instead of silent overwrite)
 * 3. Browser `beforeunload` confirmation
 */
export function useDirtyWorkScope(isDirty: boolean, explicitId?: string): void {
  const generatedId = useId();
  const scopeId = explicitId ?? generatedId;

  useActiveWorkScope(isDirty, `${scopeId}:active`);

  useEffect(() => {
    if (!isDirty) return;
    const unregisterDirty = registerDirtyWorkScope(scopeId);
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      unregisterDirty();
    };
  }, [isDirty, scopeId]);
}

function ensureCrossTabSync() {
  if (syncInitialized || typeof window === 'undefined') {
    return;
  }
  syncInitialized = true;

  // Clean up any legacy token persisted in localStorage from older builds.
  try {
    window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }

  if (typeof BroadcastChannel !== 'undefined') {
    broadcastChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
    broadcastChannel.onmessage = (event: MessageEvent<BroadcastAuthMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'TOKEN_REFRESHED' && msg.payload) {
        setActiveAdminToken(msg.payload.accessToken, msg.payload.expiresAt);
        bumpAdminSessionGeneration();
        setReauthSuppressed(false);
        handlers?.onSessionSynced(msg.payload);
      } else if (msg.type === 'SIGNED_OUT') {
        setActiveAdminToken(null);
        bumpAdminSessionGeneration();
        setReauthSuppressed(false);
        handlers?.onRemoteSignOut();
      }
    };
  }
}

export function configureAdminSessionHandlers(nextHandlers: AdminSessionHandlers | null): void {
  ensureCrossTabSync();
  handlers = nextHandlers;
}

export function broadcastAdminSessionRefreshed(payload: ServerAdminLoginPayload): void {
  ensureCrossTabSync();
  setActiveAdminToken(payload.accessToken, payload.expiresAt);
  bumpAdminSessionGeneration();
  setReauthSuppressed(false);
  broadcastChannel?.postMessage({
    type: 'TOKEN_REFRESHED',
    payload,
    expiresAtMs: currentExpiresAtMs ?? undefined,
  } satisfies BroadcastAuthMessage);
}

export function broadcastAdminSignedOut(): void {
  ensureCrossTabSync();
  setActiveAdminToken(null);
  bumpAdminSessionGeneration();
  setReauthSuppressed(false);
  broadcastChannel?.postMessage({
    type: 'SIGNED_OUT',
  } satisfies BroadcastAuthMessage);
}

export function notifyTerminalAdminUnauthorized(): void {
  if (unauthorizedHandledForGeneration === sessionGeneration) {
    return;
  }
  unauthorizedHandledForGeneration = sessionGeneration;

  if (hasActiveAdminWorkScope()) {
    setReauthSuppressed(true);
    handlers?.onRequireReauthModal();
    return;
  }

  const returnTo =
    typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}`
      : '/dashboard';
  try {
    if (returnTo && !returnTo.startsWith('/login')) {
      window.sessionStorage.setItem(ADMIN_RETURN_TO_STORAGE_KEY, returnTo);
    }
    window.sessionStorage.setItem(ADMIN_EXPIRED_NOTICE_KEY, '1');
  } catch {
    // ignore storage errors
  }
  handlers?.onRedirectToLogin(returnTo);
}

export function notifyAccountLockedOrSuspended(
  code: 'ACCOUNT_LOCKED' | 'PORTAL_SUSPENDED',
): void {
  setReauthSuppressed(false);
  broadcastAdminSignedOut();
  if (handlers?.onAccountBlocked) {
    handlers.onAccountBlocked(code);
  } else {
    handlers?.onRedirectToLogin('/login');
  }
}

export async function notifyAdminPermissionSync(force = false): Promise<void> {
  const now = Date.now();
  if (inFlightStaffSync) {
    return inFlightStaffSync;
  }
  if (!force && now - lastStaffSyncAtMs < STAFF_SYNC_DEBOUNCE_MS) {
    return;
  }
  if (!handlers?.onSyncStaffProfile) {
    return;
  }

  lastStaffSyncAtMs = now;
  const run = Promise.resolve(handlers.onSyncStaffProfile()).finally(() => {
    inFlightStaffSync = null;
  });
  inFlightStaffSync = run;
  return run;
}

export async function getFreshAdminAccessToken(language: string): Promise<string | null> {
  const token = getActiveAdminToken();
  if (!token) {
    return null;
  }
  if (!isAccessTokenExpiringSoon(token)) {
    return token;
  }
  const refreshed = await tryRefreshAdminSession(language, token);
  return refreshed.outcome === 'refreshed' ? refreshed.accessToken : getActiveAdminToken();
}

async function runWithCrossTabLock<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(REFRESH_LOCK_NAME, work);
  }
  return work();
}

export async function tryRefreshAdminSession(
  language: string,
  expectedExpiredToken?: string | null,
  options?: { silentOnUnauthorized?: boolean },
): Promise<RefreshAttemptResult> {
  ensureCrossTabSync();

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    reportConnectivityOffline();
    return { outcome: 'network_error' };
  }

  // If another request/tab already rotated the token to a fresh one, reuse it immediately.
  if (
    expectedExpiredToken &&
    currentAccessToken &&
    currentAccessToken !== expectedExpiredToken &&
    !isAccessTokenExpiringSoon(currentAccessToken, 5000)
  ) {
    return { outcome: 'refreshed', accessToken: currentAccessToken };
  }

  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const captureGeneration = sessionGeneration;
  const normalizedLang = language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const execute = async (): Promise<RefreshAttemptResult> => {
    try {
      return await runWithCrossTabLock(async () => {
        // Re-check inside lock in case a sibling tab refreshed and broadcasted while we queued.
        if (
          currentAccessToken &&
          (!expectedExpiredToken || currentAccessToken !== expectedExpiredToken) &&
          !isAccessTokenExpiringSoon(currentAccessToken, 10_000)
        ) {
          return { outcome: 'refreshed', accessToken: currentAccessToken };
        }

        const controller = new AbortController();
        const timeoutId = globalThis.setTimeout(() => controller.abort(), 12_000);

        try {
          const response = await fetch(`${API_BASE_URL}/api/v1/staff/auth/refresh`, {
            method: 'POST',
            credentials: 'include',
            headers: {
              Accept: 'application/json',
              'Accept-Language': normalizedLang,
            },
            signal: controller.signal,
          });

          if (response.status >= 500) {
            return { outcome: 'network_error' };
          }

          if (response.status === 401 || response.status === 403) {
            if (!options?.silentOnUnauthorized && captureGeneration === sessionGeneration) {
              notifyTerminalAdminUnauthorized();
            }
            return { outcome: 'unauthorized' };
          }

          if (!response.ok) {
            return { outcome: 'network_error' };
          }

          const parsed = (await response.json()) as {
            success?: boolean;
            data?: ServerAdminLoginPayload;
          };

          if (!parsed?.success || !parsed.data?.accessToken) {
            if (!options?.silentOnUnauthorized && captureGeneration === sessionGeneration) {
              notifyTerminalAdminUnauthorized();
            }
            return { outcome: 'unauthorized' };
          }

          if (captureGeneration !== sessionGeneration) {
            return { outcome: 'unauthorized' };
          }

          reportConnectivityOnline();
          broadcastAdminSessionRefreshed(parsed.data);
          handlers?.onSessionSynced(parsed.data);
          return { outcome: 'refreshed', accessToken: parsed.data.accessToken };
        } catch {
          if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            reportConnectivityOffline();
          }
          return { outcome: 'network_error' };
        } finally {
          globalThis.clearTimeout(timeoutId);
        }
      });
    } finally {
      inFlightRefresh = null;
    }
  };

  inFlightRefresh = execute();
  return inFlightRefresh;
}
