import { useEffect, useId } from 'react';
import type { AuthSessionPayload } from '../api/identityAuthApi.ts';
import { getApiBaseUrl } from '../config/portalConfig.ts';
import {
  reportConnectivityOffline,
  reportConnectivityOnline,
} from '../connectivity/connectivityState.ts';

export const SHIPPER_TOKEN_STORAGE_KEY = 'hamoola_shipperweb_access_token';
export const SHIPPER_RETURN_TO_STORAGE_KEY = 'hamoola_shipperweb_return_to';
export const SHIPPER_EXPIRED_NOTICE_KEY = 'hamoola_shipperweb_expired_notice';
const AUTH_CHANNEL_NAME = 'hamoola-shipperweb-session';
const REFRESH_LOCK_NAME = 'hamoola_shipperweb_refresh_lock';
const PROACTIVE_REFRESH_BUFFER_MS = 60_000;

export type RefreshAttemptResult =
  | { outcome: 'refreshed'; accessToken: string }
  | { outcome: 'unauthorized' }
  | { outcome: 'network_error' };

interface ShipperSessionHandlers {
  onSessionSynced: (payload: AuthSessionPayload) => void;
  onRemoteSignOut: () => void;
  onRequireReauthModal: () => void;
  onRedirectToLogin: (returnToPath: string) => void;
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

const activeWorkScopes = new Set<string>();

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

export function useActiveWorkScope(active: boolean, explicitId?: string): void {
  const generatedId = useId();
  const scopeId = explicitId ?? generatedId;

  useEffect(() => {
    if (!active) return;
    return registerShipperWorkScope(scopeId);
  }, [active, scopeId]);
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

export function notifyTerminalShipperUnauthorized(): void {
  if (unauthorizedHandledForGeneration === sessionGeneration) {
    return;
  }
  unauthorizedHandledForGeneration = sessionGeneration;

  if (hasActiveShipperWorkScope()) {
    handlers?.onRequireReauthModal();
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
            },
            signal: controller.signal,
          });

          if (response.status >= 500) {
            return { outcome: 'network_error' };
          }

          if (response.status === 401 || response.status === 403) {
            if (captureGeneration === sessionGeneration) {
              notifyTerminalShipperUnauthorized();
            }
            return { outcome: 'unauthorized' };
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
