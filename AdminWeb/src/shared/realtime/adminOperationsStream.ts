import {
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

/**
 * Ref-counted singleton SSE stream manager for AdminWeb operational queues (Rule 19).
 * Guarantees at most ONE open HTTP SSE connection per browser tab across all screens,
 * routes invalidation signals by topic, pauses when hidden/offline, and reconnects with
 * exponential backoff + jitter.
 */
class AdminOperationsStreamManager {
  private readonly listeners = new Map<string, Set<AdminOperationsTopicListener>>();
  private totalListeners = 0;
  private activeController: AbortController | null = null;
  private reconnectTimer: number | null = null;
  private running = false;
  private attempt = 0;
  private language = 'ar';
  private lifecycleBound = false;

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

    this.ensureConnected();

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

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.stop();
      } else if (this.totalListeners > 0) {
        this.ensureConnected();
      }
    });

    window.addEventListener('offline', () => {
      this.stop();
    });

    window.addEventListener('online', () => {
      if (this.totalListeners > 0) {
        this.attempt = 0;
        this.ensureConnected();
      }
    });
  }

  private canConnect(): boolean {
    if (typeof window === 'undefined') return false;
    if (this.totalListeners === 0) return false;
    if (document.visibilityState === 'hidden') return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    return Boolean(getActiveAdminToken());
  }

  private ensureConnected(): void {
    if (this.running || !this.canConnect()) return;
    this.running = true;
    void this.runLoop();
  }

  private stop(): void {
    this.activeController?.abort();
    this.activeController = null;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.running = false;
  }

  private dispatch(event: AdminOperationsQueueEvent): void {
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

  private async runLoop(): Promise<void> {
    while (this.canConnect()) {
      const token = getActiveAdminToken();
      if (!token) break;

      const controller = new AbortController();
      this.activeController = controller;

      try {
        await consumeAdminSseStream(STREAM_PATH, {
          token,
          language: this.language,
          signal: controller.signal,
          onConnected: () => {
            this.attempt = 0;
          },
          onEvent: (msg) => {
            if (msg.event !== 'queue_changed') return;
            try {
              const parsed = JSON.parse(msg.data) as Partial<AdminOperationsQueueEvent>;
              if (typeof parsed.topic === 'string' && parsed.topic.trim()) {
                this.dispatch({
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
      } finally {
        if (this.activeController === controller) {
          this.activeController = null;
        }
      }

      if (!this.canConnect()) break;

      const baseDelay = Math.min(1000 * Math.pow(2, this.attempt), 15000);
      const jitter = Math.floor(Math.random() * 400);
      this.attempt += 1;

      await new Promise<void>((resolve) => {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          resolve();
        }, baseDelay + jitter);
      });
    }

    this.running = false;
  }
}

export const adminOperationsStream = new AdminOperationsStreamManager();
