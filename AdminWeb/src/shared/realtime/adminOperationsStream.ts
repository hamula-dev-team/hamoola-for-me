import {
  AdminSseRateLimitedError,
  AdminSseUnauthorizedError,
  consumeAdminSseStream,
} from '../api/httpClient.ts';
import { getActiveAdminToken } from '../auth/sessionManager.ts';

export interface AdminOperationsQueueEvent {
  topic: string;
  reason: string;
  emittedAtUtc?: string;
}

export type AdminOperationsTopicListener = (event: AdminOperationsQueueEvent) => void;

const STREAM_PATH = '/api/v1/admin/operations/stream';
const LEADER_LOCK_NAME = 'hamoola_admin_ops_sse_leader';
const SSE_CHANNEL_NAME = 'hamoola_admin_ops_sse';
const CONNECT_DEBOUNCE_MS = 50;

/**
 * Ref-counted singleton SSE stream manager for AdminWeb operational queues (Rule 19).
 *
 * Guarantees at most ONE open HTTP SSE connection ACROSS ALL OPEN BROWSER TABS
 * via `navigator.locks` leader election + `BroadcastChannel` fan-out so HTTP/1.1
 * dev/proxy origins never exhaust Chrome's 6-socket-per-origin limit.
 * Also guards against React StrictMode mount/unmount races via a monotonic generation
 * counter and short connect debounce, pauses when hidden/offline, and aborts on pagehide.
 */
class AdminOperationsStreamManager {
  private readonly listeners = new Map<string, Set<AdminOperationsTopicListener>>();
  private totalListeners = 0;
  private lockController: AbortController | null = null;
  private streamController: AbortController | null = null;
  private connectTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectResolve: (() => void) | null = null;
  private running = false;
  private generation = 0;
  private attempt = 0;
  private language = 'ar';
  private lifecycleBound = false;
  private channel: BroadcastChannel | null = null;
  private readonly handleBroadcastMessage = (
    msg: MessageEvent<AdminOperationsQueueEvent>,
  ) => {
    if (msg.data && typeof msg.data.topic === 'string' && msg.data.topic.trim()) {
      this.dispatchLocal(msg.data);
    }
  };
  private readonly handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      this.stop();
    } else if (this.totalListeners > 0) {
      this.scheduleConnect();
    }
  };
  private readonly handleOffline = () => {
    this.stop();
  };
  private readonly handleOnline = () => {
    if (this.totalListeners > 0) {
      this.attempt = 0;
      this.scheduleConnect();
    }
  };
  private readonly handleUnload = () => {
    this.stop();
  };

  subscribe(
    topic: string,
    listener: AdminOperationsTopicListener,
    language?: string,
  ): () => void {
    if (language) this.language = language;
    this.ensureLifecycleListeners();

    let bucket = this.listeners.get(topic);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(topic, bucket);
    }
    bucket.add(listener);
    this.totalListeners += 1;

    this.scheduleConnect();

    return () => {
      const current = this.listeners.get(topic);
      if (current?.delete(listener)) {
        this.totalListeners = Math.max(0, this.totalListeners - 1);
        if (current.size === 0) {
          this.listeners.delete(topic);
        }
      }
      if (this.totalListeners === 0) {
        this.stop();
      }
    };
  }

  private ensureLifecycleListeners(): void {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(SSE_CHANNEL_NAME);
      this.channel.addEventListener('message', this.handleBroadcastMessage);
    }

    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    window.addEventListener('offline', this.handleOffline);
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('pagehide', this.handleUnload);
    window.addEventListener('beforeunload', this.handleUnload);
  }

  /** Tears down sockets, timers, BroadcastChannel, and DOM listeners (used by Vite HMR dispose). */
  dispose(): void {
    this.stop();
    this.listeners.clear();
    this.totalListeners = 0;
    if (this.channel) {
      this.channel.removeEventListener('message', this.handleBroadcastMessage);
      this.channel.close();
      this.channel = null;
    }
    if (this.lifecycleBound && typeof window !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      window.removeEventListener('offline', this.handleOffline);
      window.removeEventListener('online', this.handleOnline);
      window.removeEventListener('pagehide', this.handleUnload);
      window.removeEventListener('beforeunload', this.handleUnload);
      this.lifecycleBound = false;
    }
  }

  private canConnect(): boolean {
    if (typeof window === 'undefined') return false;
    if (this.totalListeners === 0) return false;
    if (document.visibilityState === 'hidden') return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    return Boolean(getActiveAdminToken());
  }

  private scheduleConnect(): void {
    if (this.running || !this.canConnect() || this.connectTimer !== null) return;
    this.connectTimer = window.setTimeout(() => {
      this.connectTimer = null;
      this.ensureConnected();
    }, CONNECT_DEBOUNCE_MS);
  }

  private ensureConnected(): void {
    if (this.running || !this.canConnect()) return;
    this.running = true;
    const myGen = ++this.generation;
    void this.runWithOptionalLeaderLock(myGen);
  }

  private stop(): void {
    this.generation += 1;
    if (this.connectTimer !== null) {
      window.clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    this.streamController?.abort();
    this.streamController = null;
    this.lockController?.abort();
    this.lockController = null;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.reconnectResolve) {
      const resolve = this.reconnectResolve;
      this.reconnectResolve = null;
      resolve();
    }
    this.running = false;
  }

  private dispatchLocal(event: AdminOperationsQueueEvent): void {
    const exact = this.listeners.get(event.topic);
    if (exact) {
      for (const listener of exact) {
        listener(event);
      }
    }
    const wildcard = this.listeners.get('*');
    if (wildcard) {
      for (const listener of wildcard) {
        listener(event);
      }
    }
  }

  private dispatchAndBroadcast(event: AdminOperationsQueueEvent): void {
    this.dispatchLocal(event);
    this.channel?.postMessage(event);
  }

  private async runWithOptionalLeaderLock(myGen: number): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
      const controller = new AbortController();
      this.lockController = controller;
      try {
        await navigator.locks.request(
          LEADER_LOCK_NAME,
          { signal: controller.signal },
          async () => {
            if (myGen !== this.generation || !this.canConnect()) return;
            await this.runLoop(myGen);
          },
        );
      } catch {
        // Lock acquisition aborted cleanly when tab stopped/hidden/unmounted.
      } finally {
        if (this.lockController === controller) {
          this.lockController = null;
        }
        if (myGen === this.generation) {
          this.running = false;
        }
      }
      return;
    }

    await this.runLoop(myGen);
    if (myGen === this.generation) {
      this.running = false;
    }
  }

  private async runLoop(myGen: number): Promise<void> {
    while (myGen === this.generation && this.canConnect()) {
      const token = getActiveAdminToken();
      if (!token) break;

      const controller = new AbortController();
      this.streamController = controller;
      let retryAfterMs: number | null = null;

      try {
        await consumeAdminSseStream(STREAM_PATH, {
          token,
          language: this.language,
          signal: controller.signal,
          onConnected: () => {
            if (myGen === this.generation) this.attempt = 0;
          },
          onEvent: (msg) => {
            if (myGen !== this.generation || msg.event !== 'queue_changed') return;
            try {
              const parsed = JSON.parse(msg.data) as Partial<AdminOperationsQueueEvent>;
              if (typeof parsed.topic === 'string' && parsed.topic.trim()) {
                this.dispatchAndBroadcast({
                  topic: parsed.topic.trim(),
                  reason: typeof parsed.reason === 'string' ? parsed.reason : 'QUEUE_UPDATED',
                  emittedAtUtc: parsed.emittedAtUtc,
                });
              }
            } catch {
              // Ignore malformed heartbeat/event frames safely.
            }
          },
        });
      } catch (err) {
        if (err instanceof AdminSseUnauthorizedError) {
          break;
        }
        if (err instanceof AdminSseRateLimitedError) {
          retryAfterMs = err.retryAfterMs;
        }
      } finally {
        if (this.streamController === controller) {
          this.streamController = null;
        }
      }

      if (myGen !== this.generation || !this.canConnect()) break;

      const baseDelay =
        retryAfterMs !== null
          ? Math.min(Math.max(retryAfterMs, 5000), 30000)
          : Math.min(1000 * Math.pow(2, this.attempt), 30000);
      const jitter = Math.floor(Math.random() * 600);
      this.attempt += 1;

      await new Promise<void>((resolve) => {
        this.reconnectResolve = resolve;
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          if (this.reconnectResolve === resolve) {
            this.reconnectResolve = null;
          }
          resolve();
        }, baseDelay + jitter);
      });
    }
  }
}

export const adminOperationsStream = new AdminOperationsStreamManager();

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    adminOperationsStream.dispose();
  });
}
