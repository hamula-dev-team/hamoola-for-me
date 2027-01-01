import {
  type HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  type IRetryPolicy,
  LogLevel,
  type RetryContext,
} from '@microsoft/signalr';
import {
  getActiveAdminToken,
  getFreshAdminAccessToken,
  notifyAdminPermissionSync,
  notifyTerminalAdminUnauthorized,
} from '../auth/sessionManager.ts';

const API_BASE_URL =
  (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') ?? '';

export interface SystemEventEnvelope {
  eventId: string;
  eventType: string;
  entity: string;
  entityId: string;
  revision?: number | null;
  occurredAtUtc: string;
  correlationId?: string | null;
  payload?: unknown;
}

export type AdminRealtimeListener = (events: SystemEventEnvelope[]) => void;

const RECONNECT_DELAYS_MS = [0, 1000, 2000, 5000, 10_000] as const;
const MAX_SEEN_EVENT_IDS = 250;
const COALESCE_WINDOW_MS = 250;

const SECURITY_EVENT_TYPES = new Set([
  'SessionRevoked',
  'ForceLogout',
  'session.revoked',
  'staff.session.revoked',
  'force_logout',
  'staff.access.changed',
  'staff.permissions.changed',
  'staff.role.changed',
  'PermissionsUpdated',
  'StaffAccessUpdated',
]);

export function isTerminalSignalRError(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(401|403)\b|unauthorized|forbidden|SESSION_REVOKED|ACCOUNT_LOCKED|PORTAL_SUSPENDED|DEVICE_UNTRUSTED/i.test(
    msg,
  );
}

/**
 * Policy-isolated SignalR wrapper for `/hubs/admin-events` with:
 * - `navigator.locks`-guarded `accessTokenFactory`
 * - Immediate retry-loop termination on 401/403
 * - React 19 StrictMode double-mount safety
 * - `eventId` deduplication and 250ms burst coalescing
 */
export class AdminRealtimeBus {
  private connection: HubConnection | null = null;
  private lifecycleGen = 0;
  private isDisposed = false;
  private coalesceTimer: number | null = null;
  private pendingCoalesced: SystemEventEnvelope[] = [];
  private seenEventIds: string[] = [];
  private seenEventIdSet = new Set<string>();
  private listeners = new Set<AdminRealtimeListener>();
  private language = 'ar';

  subscribe(listener: AdminRealtimeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(events: SystemEventEnvelope[]): void {
    if (events.length === 0) return;
    for (const listener of this.listeners) {
      listener(events);
    }
  }

  private recordEventId(eventId: string): boolean {
    if (!eventId) return true;
    if (this.seenEventIdSet.has(eventId)) {
      return false;
    }
    this.seenEventIdSet.add(eventId);
    this.seenEventIds.push(eventId);
    if (this.seenEventIds.length > MAX_SEEN_EVENT_IDS) {
      const oldest = this.seenEventIds.shift();
      if (oldest) {
        this.seenEventIdSet.delete(oldest);
      }
    }
    return true;
  }

  private handleIncomingEvent = (envelope: SystemEventEnvelope): void => {
    if (!envelope || typeof envelope !== 'object') return;
    if (!this.recordEventId(envelope.eventId)) {
      return;
    }

    if (SECURITY_EVENT_TYPES.has(envelope.eventType)) {
      this.emit([envelope]);
      return;
    }

    this.pendingCoalesced.push(envelope);
    if (this.coalesceTimer !== null) {
      return;
    }

    this.coalesceTimer = window.setTimeout(() => {
      this.coalesceTimer = null;
      const batch = this.pendingCoalesced.splice(0, this.pendingCoalesced.length);
      this.emit(batch);
    }, COALESCE_WINDOW_MS);
  };

  async start(language: string): Promise<void> {
    this.language = language;
    this.isDisposed = false;
    const gen = ++this.lifecycleGen;

    if (
      this.connection &&
      (this.connection.state === HubConnectionState.Connected ||
        this.connection.state === HubConnectionState.Connecting ||
        this.connection.state === HubConnectionState.Reconnecting)
    ) {
      return;
    }

    const retryPolicy: IRetryPolicy = {
      nextRetryDelayInMilliseconds: (retryContext: RetryContext): number | null => {
        if (this.isDisposed || gen !== this.lifecycleGen) {
          return null;
        }
        if (!getActiveAdminToken()) {
          return null;
        }
        if (isTerminalSignalRError(retryContext.retryReason)) {
          const msg =
            retryContext.retryReason instanceof Error
              ? retryContext.retryReason.message
              : String(retryContext.retryReason ?? '');
          if (/\b403\b|forbidden/i.test(msg)) {
            void notifyAdminPermissionSync();
          } else {
            notifyTerminalAdminUnauthorized();
          }
          return null;
        }
        if (retryContext.previousRetryCount >= RECONNECT_DELAYS_MS.length) {
          return RECONNECT_DELAYS_MS[RECONNECT_DELAYS_MS.length - 1];
        }
        return RECONNECT_DELAYS_MS[retryContext.previousRetryCount];
      },
    };

    const hubUrl = `${API_BASE_URL}/hubs/admin-events`;
    const conn = new HubConnectionBuilder()
      .withUrl(hubUrl, {
        accessTokenFactory: async () => {
          const token = await getFreshAdminAccessToken(this.language);
          return token ?? '';
        },
        withCredentials: true,
      })
      .withAutomaticReconnect(retryPolicy)
      .configureLogging(LogLevel.Warning)
      .build();

    conn.on('SystemEvent', this.handleIncomingEvent);
    this.connection = conn;

    try {
      await conn.start();
      if (this.isDisposed || gen !== this.lifecycleGen) {
        await conn.stop().catch(() => {});
      }
    } catch (err) {
      if (this.isDisposed || gen !== this.lifecycleGen) {
        return;
      }
      if (isTerminalSignalRError(err)) {
        const msg = err instanceof Error ? err.message : String(err ?? '');
        if (/\b403\b|forbidden/i.test(msg)) {
          void notifyAdminPermissionSync();
        } else {
          notifyTerminalAdminUnauthorized();
        }
      }
    }
  }

  async stop(): Promise<void> {
    this.isDisposed = true;
    this.lifecycleGen += 1;

    if (this.coalesceTimer !== null) {
      window.clearTimeout(this.coalesceTimer);
      this.coalesceTimer = null;
    }
    this.pendingCoalesced = [];

    const conn = this.connection;
    this.connection = null;
    if (!conn) return;

    conn.off('SystemEvent', this.handleIncomingEvent);
    try {
      if (conn.state !== HubConnectionState.Disconnected) {
        await conn.stop();
      }
    } catch {
      // Ignore stop errors during StrictMode teardown.
    }
  }
}

export const adminRealtimeBus = new AdminRealtimeBus();
