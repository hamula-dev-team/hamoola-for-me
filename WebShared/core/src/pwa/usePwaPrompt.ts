import { useCallback, useEffect, useState } from 'react'

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export interface UsePwaLifecycleResult {
  needRefresh: boolean
  offlineReady: boolean
  canInstall: boolean
  isInstalled: boolean
  applyUpdate: () => Promise<void>
  dismissUpdate: () => void
  dismissInstall: () => void
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>
}

/**
 * Shared PWA Prompt-on-Update & Installability hook (aligned with PWA-UPDATE-01).
 * Works cleanly when vite-plugin-pwa is registered or in standalone/dev fallback.
 */
export function usePwaPrompt(options?: {
  onBeforeReload?: () => void | Promise<void>
  registerServiceWorker?: boolean
}): UsePwaLifecycleResult {
  const [needRefresh, setNeedRefresh] = useState(false)
  const [offlineReady, setOfflineReady] = useState(false)
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [installDismissed, setInstallDismissed] = useState(false)
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return (
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
    )
  })
  const [updateSwFn, setUpdateSwFn] = useState<((reloadPage?: boolean) => Promise<void>) | null>(
    null
  )

  useEffect(() => {
    if (typeof window === 'undefined') return

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as BeforeInstallPromptEvent)
    }

    const handleInstalled = () => {
      setIsInstalled(true)
      setInstallEvent(null)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  useEffect(() => {
    if (options?.registerServiceWorker === false || typeof window === 'undefined') return
    if (!('serviceWorker' in navigator)) return

    let cancelled = false
    const registerPath = 'virtual:pwa-register'

    import(/* @vite-ignore */ registerPath)
      .then((mod: {
        registerSW?: (cfg: {
          immediate?: boolean
          onNeedRefresh?: () => void
          onOfflineReady?: () => void
        }) => (reloadPage?: boolean) => Promise<void>
      }) => {
        if (cancelled || typeof mod?.registerSW !== 'function') return
        const updater = mod.registerSW({
          immediate: false,
          onNeedRefresh() {
            if (!cancelled) setNeedRefresh(true)
          },
          onOfflineReady() {
            if (!cancelled) setOfflineReady(true)
          },
        })
        if (!cancelled) {
          setUpdateSwFn(() => updater)
        }
      })
      .catch(() => {
        // Safe no-op when running under Vite dev or tests without generated virtual:pwa-register
      })

    return () => {
      cancelled = true
    }
  }, [options?.registerServiceWorker])

  const applyUpdate = useCallback(async () => {
    if (options?.onBeforeReload) {
      await options.onBeforeReload()
    }
    if (updateSwFn) {
      await updateSwFn(true)
    } else {
      window.location.reload()
    }
  }, [options, updateSwFn])

  const dismissUpdate = useCallback(() => {
    setNeedRefresh(false)
  }, [])

  const dismissInstall = useCallback(() => {
    setInstallDismissed(true)
  }, [])

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!installEvent) return 'unavailable'
    await installEvent.prompt()
    const choice = await installEvent.userChoice
    if (choice.outcome === 'accepted') {
      setInstallEvent(null)
      setIsInstalled(true)
    }
    return choice.outcome
  }, [installEvent])

  return {
    needRefresh,
    offlineReady,
    canInstall: Boolean(installEvent) && !isInstalled && !installDismissed,
    isInstalled,
    applyUpdate,
    dismissUpdate,
    dismissInstall,
    promptInstall,
  }
}
