type ConnectivityListener = (isOnline: boolean) => void;

let currentOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
let initialized = false;
const listeners = new Set<ConnectivityListener>();

function emitOnlineState(nextOnline: boolean) {
  if (currentOnline === nextOnline) {
    return;
  }
  currentOnline = nextOnline;
  for (const listener of listeners) {
    listener(currentOnline);
  }
}

function ensureListenersAttached() {
  if (initialized || typeof window === 'undefined') {
    return;
  }
  initialized = true;

  window.addEventListener('online', () => emitOnlineState(true));
  window.addEventListener('offline', () => emitOnlineState(false));
}

export function getConnectivityOnline(): boolean {
  ensureListenersAttached();
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  return currentOnline;
}

export function reportConnectivityOffline(): void {
  ensureListenersAttached();
  emitOnlineState(false);
}

export function reportConnectivityOnline(): void {
  ensureListenersAttached();
  if (typeof navigator === 'undefined' || navigator.onLine) {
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
