import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePwaPrompt() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installDismissed, setInstallDismissed] = useState(false);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
    );
  });
  const [updateSwFn, setUpdateSwFn] = useState<((reloadPage?: boolean) => Promise<void>) | null>(
    null
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallEvent(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    let cancelled = false;
    const registerPath = 'virtual:pwa-register';

    import(/* @vite-ignore */ registerPath)
      .then(
        (mod: {
          registerSW?: (cfg: {
            immediate?: boolean;
            onNeedRefresh?: () => void;
          }) => (reloadPage?: boolean) => Promise<void>;
        }) => {
          if (cancelled || typeof mod?.registerSW !== 'function') return;
          const updater = mod.registerSW({
            immediate: false,
            onNeedRefresh() {
              if (!cancelled) setNeedRefresh(true);
            },
          });
          if (!cancelled) {
            setUpdateSwFn(() => updater);
          }
        }
      )
      .catch(() => {
        // Safe fallback in test or non-SW contexts
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const applyUpdate = useCallback(async () => {
    if (updateSwFn) {
      await updateSwFn(true);
    } else {
      window.location.reload();
    }
  }, [updateSwFn]);

  const dismissUpdate = useCallback(() => {
    setNeedRefresh(false);
  }, []);

  const dismissInstall = useCallback(() => {
    setInstallDismissed(true);
  }, []);

  const promptInstall = useCallback(async () => {
    if (!installEvent) return 'unavailable' as const;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallEvent(null);
      setIsInstalled(true);
    }
    return choice.outcome;
  }, [installEvent]);

  return {
    needRefresh,
    canInstall: Boolean(installEvent) && !isInstalled && !installDismissed,
    applyUpdate,
    dismissUpdate,
    dismissInstall,
    promptInstall,
  };
}
