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
  getActiveShipperToken,
  isAccessTokenExpiringSoon,
  tryRefreshShipperSession,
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

export type RealtimeEventListener = (envelope: SystemEventEnvelope) => void;

const TOKEN_LOCK_NAME = 'hamoola_shipperweb_signalr_token_lock';
const MAX_SEEN_EVENTS = 250;
const RETRY_DELAYS_MS = [0, 2000, 5000, 10_000, 30_000];

function isAuthRejectionError(error: unknown): boolean {
  if (!error) return false;
  const message =
    error instanceof Error ? error.message : String(error);
  return /\b(401|403|Unauthorized|Forbidden)\b/i.test(message);
}

class ShipperRealtimeBus {
  private connection: HubConnection | null = null;
  private startPromise: Promise<void> | null = null;
  private epoch = 0;
  private activeLanguage = 'ar';
  private terminalAuthStopped = false;
  private readonly listeners = new Set<RealtimeEventListener>();
  private readonly seenEventIds: string[] = [];
  private readonly seenEventIdSet = new Set<string>();

  private readonly retryPolicy: IRetryPolicy = {
    nextRetryDelayInMilliseconds: (retryContext: RetryContext): number | null => {
      if (this.terminalAuthStopped || !getActiveShipperToken()) {
        return null;
      }
      if (isAuthRejectionError(retryContext.retryReason)) {
        this.terminalAuthStopped = true;
        return null;
      }
      const idx = Math.min(
        retryContext.previousRetryCount,
        RETRY_DELAYS_MS.length - 1,
      );
      return RETRY_DELAYS_MS[idx] ?? 30_000;
    },
  };

  subscribe(listener: RealtimeEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  markTerminalAuthStop(): void {
    this.terminalAuthStopped = true;
  }

  resetAuthStop(): void {
    this.terminalAuthStopped = false;
  }

  private recordEventId(eventId: string): boolean {
    if (!eventId) return true;
    if (this.seenEventIdSet.has(eventId)) {
      return false;
    }
    this.seenEventIdSet.add(eventId);
    this.seenEventIds.push(eventId);
    if (this.seenEventIds.length > MAX_SEEN_EVENTS) {
      const oldest = this.seenEventIds.shift();
      if (oldest) {
        this.seenEventIdSet.delete(oldest);
      }
    }
    return true;
  }

  private async resolveAccessToken(): Promise<string> {
    const work = async (): Promise<string> => {
      const current = getActiveShipperToken();
      if (!current) return '';
      if (isAccessTokenExpiringSoon(current)) {
        const refreshed = await tryRefreshShipperSession(
          this.activeLanguage,
          current,
        );
        if (refreshed.outcome === 'refreshed') {
          return refreshed.accessToken;
        }
        if (refreshed.outcome === 'unauthorized') {
          this.terminalAuthStopped = true;
          return '';
        }
      }
      return getActiveShipperToken() ?? current;
    };

    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      return navigator.locks.request(TOKEN_LOCK_NAME, work);
    }
    return work();
  }

  private ensureConnection(): HubConnection {
    if (this.connection) {
      return this.connection;
    }

    const baseUrl = getApiBaseUrl();
    const hubUrl = baseUrl ? `${baseUrl}/hubs/portal-events` : '/hubs/portal-events';

    const conn = new HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: () => this.resolveAccessToken(),
        withCredentials: true,
      })
      .withAutomaticReconnect(this.retryPolicy)
      .configureLogging(LogLevel.Warning)
      .build();

    conn.on('SystemEvent', (envelope: SystemEventEnvelope) => {
      if (!envelope || typeof envelope !== 'object') return;
      if (!this.recordEventId(envelope.eventId)) return;
      for (const listener of this.listeners) {
        try {
          listener(envelope);
        } catch {
          // Isolate listener errors
        }
      }
    });

    conn.onclose((err) => {
      if (isAuthRejectionError(err)) {
        this.terminalAuthStopped = true;
      }
    });

    this.connection = conn;
    return conn;
  }

  async start(language: string): Promise<void> {
    this.activeLanguage = language.toLowerCase().startsWith('en') ? 'en' : 'ar';
    if (!getActiveShipperToken()) return;
    this.terminalAuthStopped = false;

    const conn = this.ensureConnection();
    if (
      conn.state === HubConnectionState.Connected ||
      conn.state === HubConnectionState.Connecting ||
      conn.state === HubConnectionState.Reconnecting
    ) {
      return;
    }

    if (this.startPromise) {
      return this.startPromise;
    }

    const captureEpoch = ++this.epoch;
    this.startPromise = (async () => {
      try {
        await conn.start();
        if (captureEpoch !== this.epoch && conn.state === HubConnectionState.Connected) {
          await conn.stop().catch(() => {});
        }
      } catch (err) {
        if (isAuthRejectionError(err)) {
          this.terminalAuthStopped = true;
        }
      } finally {
        this.startPromise = null;
      }
    })();

    return this.startPromise;
  }

  async stop(): Promise<void> {
    this.epoch += 1;
    const conn = this.connection;
    if (!conn) return;
    try {
      if (conn.state !== HubConnectionState.Disconnected) {
        await conn.stop();
      }
    } catch {
      // Ignore stop errors during StrictMode unmount/cleanup
    }
  }
}

export const shipperRealtimeBus = new ShipperRealtimeBus();
