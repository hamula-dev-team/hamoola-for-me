type ConnectivityListener = (isOnline: boolean) => void;

const OFFLINE_DEBOUNCE_MS = 1000;

let currentOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
let initialized = false;
let pendingOfflineTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<ConnectivityListener>();

function clearPendingOfflineTimer() {
  if (pendingOfflineTimer !== null) {
    clearTimeout(pendingOfflineTimer);
    pendingOfflineTimer = null;
  }
}

function emitOnlineState(nextOnline: boolean) {
  if (currentOnline === nextOnline) {
    return;
  }
  currentOnline = nextOnline;
  for (const listener of listeners) {
    listener(currentOnline);
  }
}

function scheduleOfflineEmission(delayMs = OFFLINE_DEBOUNCE_MS) {
  if (!currentOnline || pendingOfflineTimer !== null) {
    return;
  }
  pendingOfflineTimer = setTimeout(() => {
    pendingOfflineTimer = null;
    if (typeof navigator === 'undefined' || navigator.onLine === false) {
      emitOnlineState(false);
    }
  }, delayMs);
}

function ensureListenersAttached() {
  if (initialized || typeof window === 'undefined') {
    return;
  }
  initialized = true;

  window.addEventListener('online', () => {
    clearPendingOfflineTimer();
    emitOnlineState(true);
  });

  window.addEventListener('offline', () => {
    scheduleOfflineEmission();
  });
}

export function getConnectivityOnline(): boolean {
  ensureListenersAttached();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  return currentOnline;
}

export function reportConnectivityOffline(immediate = false): void {
  ensureListenersAttached();
  if (immediate) {
    clearPendingOfflineTimer();
    emitOnlineState(false);
    return;
  }
  scheduleOfflineEmission();
}

export function reportConnectivityOnline(): void {
  ensureListenersAttached();
  clearPendingOfflineTimer();
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    emitOnlineState(true);
  }
}

export function subscribeConnectivity(listener: ConnectivityListener): () => void {
  ensureListenersAttached();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
