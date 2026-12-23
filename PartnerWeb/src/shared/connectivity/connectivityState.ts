import { useEffect, useState } from 'react';

type ConnectivityListener = (offline: boolean) => void;

const listeners = new Set<ConnectivityListener>();
let isOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;
let debounceTimer: number | null = null;
let initialized = false;

function notify(next: boolean): void {
  if (isOffline === next) return;
  isOffline = next;
  listeners.forEach((listener) => listener(next));
}

function scheduleUpdate(next: boolean): void {
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
  }
  debounceTimer = window.setTimeout(() => {
    debounceTimer = null;
    notify(next);
  }, 450);
}

export function initConnectivityMonitoring(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  window.addEventListener('offline', () => scheduleUpdate(true));
  window.addEventListener('online', () => scheduleUpdate(false));
}

export function reportConnectivityOffline(): void {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    scheduleUpdate(true);
  }
}

export function reportConnectivityOnline(): void {
  scheduleUpdate(false);
}

export function useConnectivityOffline(): boolean {
  const [offline, setOffline] = useState<boolean>(isOffline);

  useEffect(() => {
    initConnectivityMonitoring();
    const handler: ConnectivityListener = (next) => setOffline(next);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  return offline;
}
