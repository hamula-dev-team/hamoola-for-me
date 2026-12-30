import { useEffect, useId } from 'react';
import type { AuthSessionPayload } from '../api/identityAuthApi.ts';
import { getApiBaseUrl } from '../config/portalConfig.ts';
import {
  reportConnectivityOffline,
  reportConnectivityOnline,
} from '../connectivity/connectivityState.ts';

import { getShipperDeviceMetadataHeaders } from './deviceMetadata.ts';

export const SHIPPER_TOKEN_STORAGE_KEY = 'hamoola_shipperweb_access_token';
export const SHIPPER_RETURN_TO_STORAGE_KEY = 'hamoola_shipperweb_return_to';
export const SHIPPER_EXPIRED_NOTICE_KEY = 'hamoola_shipperweb_expired_notice';
const AUTH_CHANNEL_NAME = 'hamoola-shipperweb-session';
const REFRESH_LOCK_NAME = 'hamoola_shipperweb_refresh_lock';
const PROACTIVE_REFRESH_BUFFER_MS = 60_000;

export type ShipperAuthMachineCode =
  | 'TOKEN_EXPIRED'
  | 'SESSION_REVOKED'
  | 'DEVICE_UNTRUSTED'
  | 'ACCOUNT_LOCKED'
  | 'PORTAL_SUSPENDED'
  | 'PERMISSION_DENIED';

export type RefreshAttemptResult =
  | { outcome: 'refreshed'; accessToken: string }
  | { outcome: 'unauthorized'; code?: string }
  | { outcome: 'network_error' };

interface ShipperSessionHandlers {
  onSessionSynced: (payload: AuthSessionPayload) => void;
  onRemoteSignOut: () => void;
  onRequireReauthModal: (options?: { requiresDeviceOtp?: boolean }) => void;
  onRedirectToLogin: (returnToPath: string) => void;
  onSecurityBlock: (reason: 'locked' | 'suspended', minutes?: number) => void;
  onPermissionDeniedSync: () => void;
}

interface BroadcastAuthMessage {
  type: 'TOKEN_REFRESHED' | 'SIGNED_OUT';
  payload?: AuthSessionPayload;
}

let handlers: ShipperSessionHandlers | null = null;
let currentAccessToken: string | null = null;
let currentExpiresAtMs: number | null = null;
let sessionGeneration = 1;
let unauthorizedHandledForGeneration = 0;
let inFlightRefresh: Promise<RefreshAttemptResult> | null = null;
let broadcastChannel: BroadcastChannel | null = null;
let syncInitialized = false;
let reauthSuppressed = false;
let permissionSyncInFlight = false;

const activeWorkScopes = new Set<string>();

export function isReauthToastSuppressed(): boolean {
  return reauthSuppressed;
}

export function setReauthToastSuppressed(suppressed: boolean): void {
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

export function getActiveShipperToken(): string | null {
  return currentAccessToken;
}

export function setActiveShipperToken(
  token: string | null,
  expiresAtIso?: string | null,
): void {
  currentAccessToken = token;
  if (!token) {
    currentExpiresAtMs = null;
    try {
      window.localStorage.removeItem(SHIPPER_TOKEN_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    return;
  }

  const parsedIso = expiresAtIso ? Date.parse(expiresAtIso) : Number.NaN;
  currentExpiresAtMs = Number.isFinite(parsedIso)
    ? parsedIso
    : parseJwtExpiryMs(token);
  try {
    window.localStorage.setItem(SHIPPER_TOKEN_STORAGE_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function bumpShipperSessionGeneration(): number {
  sessionGeneration += 1;
  unauthorizedHandledForGeneration = 0;
  inFlightRefresh = null;
  return sessionGeneration;
}

export function hasActiveShipperWorkScope(): boolean {
  return activeWorkScopes.size > 0;
}

export function registerShipperWorkScope(scopeId: string): () => void {
  activeWorkScopes.add(scopeId);
  return () => {
    activeWorkScopes.delete(scopeId);
  };
}

export function useBeforeUnloadGuard(active: boolean): void {
  useEffect(() => {
    if (!active || typeof window === 'undefined') return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [active]);
}

export function useActiveWorkScope(
  active: boolean,
  explicitId?: string,
  options?: { warnOnUnload?: boolean },
): void {
  const generatedId = useId();
  const scopeId = explicitId ?? generatedId;

  useEffect(() => {
    if (!active) return;
    return registerShipperWorkScope(scopeId);
  }, [active, scopeId]);

  useBeforeUnloadGuard(Boolean(active && options?.warnOnUnload));
}

function ensureCrossTabSync() {
  if (syncInitialized || typeof window === 'undefined') {
    return;
  }
  syncInitialized = true;

  if (typeof BroadcastChannel !== 'undefined') {
    broadcastChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
    broadcastChannel.onmessage = (event: MessageEvent<BroadcastAuthMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'TOKEN_REFRESHED' && msg.payload) {
        setActiveShipperToken(msg.payload.accessToken, msg.payload.expiresAt);
        bumpShipperSessionGeneration();
        handlers?.onSessionSynced(msg.payload);
      } else if (msg.type === 'SIGNED_OUT') {
        setActiveShipperToken(null);
        bumpShipperSessionGeneration();
        handlers?.onRemoteSignOut();
      }
    };
  }

  window.addEventListener('storage', (event: StorageEvent) => {
    if (event.key !== SHIPPER_TOKEN_STORAGE_KEY) return;
    if (!event.newValue) {
      setActiveShipperToken(null);
      bumpShipperSessionGeneration();
      handlers?.onRemoteSignOut();
    } else if (event.newValue !== currentAccessToken) {
      setActiveShipperToken(event.newValue);
      bumpShipperSessionGeneration();
    }
  });
}

export function configureShipperSessionHandlers(
  nextHandlers: ShipperSessionHandlers | null,
): void {
  ensureCrossTabSync();
  handlers = nextHandlers;
}

export function broadcastShipperSessionRefreshed(payload: AuthSessionPayload): void {
  ensureCrossTabSync();
  setActiveShipperToken(payload.accessToken, payload.expiresAt);
  bumpShipperSessionGeneration();
  broadcastChannel?.postMessage({
    type: 'TOKEN_REFRESHED',
    payload,
  } satisfies BroadcastAuthMessage);
}

export function broadcastShipperSignedOut(): void {
  ensureCrossTabSync();
  setActiveShipperToken(null);
  bumpShipperSessionGeneration();
  broadcastChannel?.postMessage({
    type: 'SIGNED_OUT',
  } satisfies BroadcastAuthMessage);
}

export function extractLockMinutesFromPayload(
  payload?: { data?: unknown; message?: string } | null,
): number | undefined {
  if (!payload) return undefined;
  const dataObj =
    payload.data && typeof payload.data === 'object'
      ? (payload.data as Record<string, unknown>)
      : null;
  if (dataObj) {
    const rawMin = dataObj.minutes ?? dataObj.remainingMinutes ?? dataObj.lockedMinutes;
    if (typeof rawMin === 'number' && Number.isFinite(rawMin) && rawMin > 0) {
      return Math.ceil(rawMin);
    }
  }
  if (payload.message) {
    const match = payload.message.match(/(\d+)\s*(?:دقيقة|دقائق|minute|minutes|min)/i);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }
  return undefined;
}

export function handleShipperAuthMachineCode(
  status: number,
  code?: string | null,
  details?: { data?: unknown; message?: string } | null,
): boolean {
  if (status !== 401 && status !== 403) return false;
  const normalizedCode = code?.trim().toUpperCase();

  if (normalizedCode === 'ACCOUNT_LOCKED' || normalizedCode === 'PORTAL_SUSPENDED') {
    const minutes = extractLockMinutesFromPayload(details);
    notifyTerminalShipperUnauthorized({
      code: normalizedCode,
      minutes,
    });
    return true;
  }

  if (normalizedCode === 'DEVICE_UNTRUSTED') {
    notifyTerminalShipperUnauthorized({ code: 'DEVICE_UNTRUSTED' });
    return true;
  }

  if (normalizedCode === 'SESSION_REVOKED') {
    notifyTerminalShipperUnauthorized({ code: 'SESSION_REVOKED' });
    return true;
  }

  if (status === 403) {
    if (!permissionSyncInFlight) {
      permissionSyncInFlight = true;
      Promise.resolve(handlers?.onPermissionDeniedSync()).finally(() => {
        permissionSyncInFlight = false;
      });
    }
    return true;
  }

  return false;
}

export function notifyTerminalShipperUnauthorized(options?: {
  code?: string;
  minutes?: number;
}): void {
  const code = options?.code?.trim().toUpperCase();

  if (code === 'ACCOUNT_LOCKED' || code === 'PORTAL_SUSPENDED') {
    if (unauthorizedHandledForGeneration === sessionGeneration) {
      return;
    }
    unauthorizedHandledForGeneration = sessionGeneration;
    setReauthToastSuppressed(false);
    broadcastShipperSignedOut();
    handlers?.onSecurityBlock(
      code === 'PORTAL_SUSPENDED' ? 'suspended' : 'locked',
      options?.minutes,
    );
    return;
  }

  if (code === 'DEVICE_UNTRUSTED') {
    setReauthToastSuppressed(true);
    handlers?.onRequireReauthModal({ requiresDeviceOtp: true });
    return;
  }

  if (code === 'SESSION_REVOKED') {
    setReauthToastSuppressed(true);
    handlers?.onRequireReauthModal({ requiresDeviceOtp: false });
    return;
  }

  if (unauthorizedHandledForGeneration === sessionGeneration) {
    return;
  }
  unauthorizedHandledForGeneration = sessionGeneration;

  if (hasActiveShipperWorkScope()) {
    setReauthToastSuppressed(true);
    handlers?.onRequireReauthModal({ requiresDeviceOtp: false });
    return;
  }

  const returnTo =
    typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}`
      : '/dashboard';
  try {
    if (returnTo && !returnTo.startsWith('/login')) {
      window.sessionStorage.setItem(SHIPPER_RETURN_TO_STORAGE_KEY, returnTo);
    }
    window.sessionStorage.setItem(SHIPPER_EXPIRED_NOTICE_KEY, '1');
  } catch {
    // ignore storage errors
  }
  handlers?.onRedirectToLogin(returnTo);
}

async function runWithCrossTabLock<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(REFRESH_LOCK_NAME, work);
  }
  return work();
}

export async function tryRefreshShipperSession(
  language: string,
  expectedExpiredToken?: string | null,
): Promise<RefreshAttemptResult> {
  ensureCrossTabSync();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    reportConnectivityOffline();
    return { outcome: 'network_error' };
  }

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
  const baseUrl = getApiBaseUrl();

  const execute = async (): Promise<RefreshAttemptResult> => {
    try {
      return await runWithCrossTabLock(async () => {
        if (
          currentAccessToken &&
          (!expectedExpiredToken || currentAccessToken !== expectedExpiredToken) &&
          !isAccessTokenExpiringSoon(currentAccessToken, 10_000)
        ) {
          return { outcome: 'refreshed', accessToken: currentAccessToken };
        }

        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 12_000);

        try {
          const response = await fetch(`${baseUrl}/api/v1/identity/auth/refresh`, {
            method: 'POST',
            credentials: 'include',
            headers: {
              Accept: 'application/json',
              'Accept-Language': normalizedLang,
              ...getShipperDeviceMetadataHeaders(),
            },
            signal: controller.signal,
          });

          if (response.status >= 500) {
            return { outcome: 'network_error' };
          }

          if (response.status === 401 || response.status === 403) {
            let errorPayload: {
              code?: string;
              message?: string;
              data?: unknown;
            } | null = null;
            try {
              errorPayload = (await response.json()) as {
                code?: string;
                message?: string;
                data?: unknown;
              };
            } catch {
              errorPayload = null;
            }

            if (captureGeneration === sessionGeneration) {
              const machineCode = errorPayload?.code?.trim().toUpperCase();
              if (
                machineCode === 'ACCOUNT_LOCKED' ||
                machineCode === 'PORTAL_SUSPENDED' ||
                machineCode === 'DEVICE_UNTRUSTED' ||
                machineCode === 'SESSION_REVOKED'
              ) {
                notifyTerminalShipperUnauthorized({
                  code: machineCode,
                  minutes: extractLockMinutesFromPayload(errorPayload),
                });
              } else {
                notifyTerminalShipperUnauthorized();
              }
            }
            return { outcome: 'unauthorized', code: errorPayload?.code };
          }

          if (!response.ok) {
            return { outcome: 'network_error' };
          }

          const parsed = (await response.json()) as {
            success?: boolean;
            data?: AuthSessionPayload;
          };

          if (!parsed?.success || !parsed.data?.accessToken) {
            if (captureGeneration === sessionGeneration) {
              notifyTerminalShipperUnauthorized();
            }
            return { outcome: 'unauthorized' };
          }

          if (captureGeneration !== sessionGeneration) {
            return { outcome: 'unauthorized' };
          }

          reportConnectivityOnline();
          setReauthToastSuppressed(false);
          broadcastShipperSessionRefreshed(parsed.data);
          handlers?.onSessionSynced(parsed.data);
          return { outcome: 'refreshed', accessToken: parsed.data.accessToken };
        } catch {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            reportConnectivityOffline();
          }
          return { outcome: 'network_error' };
        } finally {
          window.clearTimeout(timeoutId);
        }
      });
    } finally {
      inFlightRefresh = null;
    }
  };

  inFlightRefresh = execute();
  return inFlightRefresh;
}
