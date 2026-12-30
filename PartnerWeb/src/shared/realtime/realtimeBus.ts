import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  type IRetryPolicy,
  LogLevel,
  type RetryContext,
} from '@microsoft/signalr';
import { getApiBaseUrl } from '../config/portalConfig.ts';
import {
  getActivePartnerToken,
  isAccessTokenExpiringSoon,
  runWithPartnerTokenLock,
  tryRefreshPartnerSession,
} from '../session/sessionManager.ts';

export interface SystemEventEnvelope {
  eventId: string;
  eventType: string;
  entity: string;
  entityId: string;
  revision?: number | null;
  occurredAtUtc: string;
  correlationId?: string | null;
  payload?: Record<string, unknown> | null;
}

type SystemEventListener = (envelope: SystemEventEnvelope) => void;

const REALTIME_CHANNEL_NAME = 'hamoola-partnerweb-realtime';
const MAX_SEEN_EVENTS = 200;
const RETRY_DELAYS_MS = [0, 2000, 5000, 10000, 30000];

const seenEventIds = new Set<string>();
const seenEventOrder: string[] = [];
const listeners = new Set<SystemEventListener>();

let hubConnection: HubConnection | null = null;
let currentLanguage = 'ar';
let isDesiredActive = false;
let stopTimerId: number | null = null;
let startInFlight: Promise<void> | null = null;
let realtimeChannel: BroadcastChannel | null = null;

function recordEventId(eventId: string): boolean {
  if (!eventId) return true;
  if (seenEventIds.has(eventId)) return false;
  seenEventIds.add(eventId);
  seenEventOrder.push(eventId);
  if (seenEventOrder.length > MAX_SEEN_EVENTS) {
    const oldest = seenEventOrder.shift();
    if (oldest) seenEventIds.delete(oldest);
  }
  return true;
}

function dispatchSystemEvent(envelope: SystemEventEnvelope, fromBroadcast = false): void {
  if (!envelope || typeof envelope.eventType !== 'string') return;
  if (!recordEventId(envelope.eventId)) return;

  if (!fromBroadcast && realtimeChannel) {
    try {
      realtimeChannel.postMessage(envelope);
    } catch {
      // ignore broadcast errors
    }
  }

  for (const listener of listeners) {
    try {
      listener(envelope);
    } catch {
      // isolate subscriber errors
    }
  }
}

function ensureRealtimeBroadcastChannel(): void {
  if (realtimeChannel || typeof BroadcastChannel === 'undefined') return;
  realtimeChannel = new BroadcastChannel(REALTIME_CHANNEL_NAME);
  realtimeChannel.onmessage = (event: MessageEvent<SystemEventEnvelope>) => {
    if (event.data) {
      dispatchSystemEvent(event.data, true);
    }
  };
}

function isAuthFailureError(err: Error | undefined): boolean {
  if (!err) return false;
  const msg = err.message ?? '';
  return (
    msg.includes('401') ||
    msg.includes('403') ||
    /unauthorized|forbidden|status code '?40[13]'?/i.test(msg)
  );
}

const partnerRetryPolicy: IRetryPolicy = {
  nextRetryDelayInMilliseconds(retryContext: RetryContext): number | null {
    if (!isDesiredActive || !getActivePartnerToken()) {
      return null;
    }
    if (isAuthFailureError(retryContext.retryReason)) {
      return null;
    }
    const idx = Math.min(retryContext.previousRetryCount, RETRY_DELAYS_MS.length - 1);
    return RETRY_DELAYS_MS[idx];
  },
};

async function resolveSignalRToken(): Promise<string> {
  return runWithPartnerTokenLock(async () => {
    const token = getActivePartnerToken();
    if (!token) return '';
    if (isAccessTokenExpiringSoon(token)) {
      const refreshed = await tryRefreshPartnerSession(currentLanguage, token);
      if (refreshed.outcome === 'refreshed') {
        return refreshed.accessToken;
      }
      if (refreshed.outcome === 'unauthorized') {
        return '';
      }
    }
    return getActivePartnerToken() ?? token;
  });
}

async function startConnectionInternal(): Promise<void> {
  if (!isDesiredActive || !getActivePartnerToken()) return;
  if (hubConnection && hubConnection.state !== HubConnectionState.Disconnected) {
    return;
  }

  ensureRealtimeBroadcastChannel();

  const connection = new HubConnectionBuilder()
    .withUrl(`${getApiBaseUrl()}/hubs/portal-events`, {
      accessTokenFactory: resolveSignalRToken,
      withCredentials: true,
    })
    .withAutomaticReconnect(partnerRetryPolicy)
    .configureLogging(LogLevel.Warning)
    .build();

  connection.on('SystemEvent', (envelope: SystemEventEnvelope) => {
    dispatchSystemEvent(envelope, false);
  });

  connection.onclose((err) => {
    if (hubConnection === connection) {
      hubConnection = null;
    }
    if (err && isAuthFailureError(err)) {
      isDesiredActive = false;
    }
  });

  hubConnection = connection;

  try {
    await connection.start();
    if (!isDesiredActive && hubConnection === connection) {
      await connection.stop();
      hubConnection = null;
    }
  } catch (err) {
    if (hubConnection === connection) {
      hubConnection = null;
    }
    if (err instanceof Error && isAuthFailureError(err)) {
      isDesiredActive = false;
    }
  }
}

export function startPartnerRealtimeBus(language: string): void {
  currentLanguage = language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  isDesiredActive = true;

  if (stopTimerId !== null) {
    window.clearTimeout(stopTimerId);
    stopTimerId = null;
  }

  if (startInFlight) return;

  startInFlight = startConnectionInternal().finally(() => {
    startInFlight = null;
  });
}

export function stopPartnerRealtimeBus(): void {
  isDesiredActive = false;
  if (stopTimerId !== null) {
    window.clearTimeout(stopTimerId);
  }

  // Defer slightly to guard against React 19 StrictMode mount -> unmount -> remount
  stopTimerId = window.setTimeout(() => {
    stopTimerId = null;
    if (isDesiredActive) return;
    const conn = hubConnection;
    hubConnection = null;
    if (conn && conn.state !== HubConnectionState.Disconnected) {
      void conn.stop();
    }
  }, 60);
}

export function subscribePartnerSystemEvents(
  listener: SystemEventListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
