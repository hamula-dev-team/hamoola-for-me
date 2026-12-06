import React, { createContext, useContext, useState, useRef, useCallback } from 'react'
import type { EntityKind } from '../types/dashboard.types'

interface DashboardShellContextValue {
  searchQuery: string
  setSearchQuery: (q: string) => void
  focusSearchInput: () => void
  searchInputRef: React.RefObject<HTMLInputElement | null>
  previewEntityKind: EntityKind
  setPreviewEntityKind: (kind: EntityKind) => void
  canSwitchPreviewEntity: boolean
  shellToast: string | null
  showShellToast: (message: string) => void
}

const DashboardShellContext = createContext<DashboardShellContextValue | null>(null)

export const DashboardShellProvider: React.FC<{
  initialEntityKind?: EntityKind
  allowPreviewEntitySwitch?: boolean
  children: React.ReactNode
}> = ({
  initialEntityKind = 'TransportOffice',
  allowPreviewEntitySwitch = false,
  children,
}) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [previewEntityKind, setPreviewEntityKindState] = useState<EntityKind>(initialEntityKind)
  const [shellToast, setShellToast] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const toastTimerRef = useRef<number | null>(null)

  const setPreviewEntityKind = useCallback(
    (kind: EntityKind) => {
      // Strictly ignore preview entity switches outside unauthenticated Preview/Dev mode
      if (!allowPreviewEntitySwitch) return
      setPreviewEntityKindState(kind)
    },
    [allowPreviewEntitySwitch]
  )

  const focusSearchInput = useCallback(() => {
    searchInputRef.current?.focus()
    searchInputRef.current?.select()
  }, [])

  const showShellToast = useCallback((message: string) => {
    setShellToast(message)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setShellToast(null)
    }, 3500)
  }, [])

  return (
    <DashboardShellContext.Provider
      value={{
        searchQuery,
        setSearchQuery,
        focusSearchInput,
        searchInputRef,
        previewEntityKind: allowPreviewEntitySwitch ? previewEntityKind : initialEntityKind,
        setPreviewEntityKind,
        canSwitchPreviewEntity: allowPreviewEntitySwitch,
        shellToast,
        showShellToast,
      }}
    >
      {children}
    </DashboardShellContext.Provider>
  )
}

export function useDashboardShell(): DashboardShellContextValue | null {
  return useContext(DashboardShellContext)
}
