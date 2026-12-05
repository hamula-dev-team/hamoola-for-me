import React, { useEffect } from 'react'
import { X } from 'lucide-react'
import { cn } from '../utils/cn'

export interface DrawerProps {
  isOpen: boolean
  onClose: () => void
  title: string
  subtitle?: string
  badge?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
  side?: 'start' | 'end'
  widthClass?: string
}

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  badge,
  children,
  footer,
  side = 'end',
  widthClass = 'max-w-xl',
}) => {
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose()
    }
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', handleEscape)
    }
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      className={cn(
        'fixed inset-0 z-50 flex',
        side === 'end' ? 'justify-end' : 'justify-start'
      )}
    >
      <div
        className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-xs animate-hamoola-backdrop"
        onClick={onClose}
      />
      <aside
        className={cn(
          'relative z-10 w-full bg-white h-full shadow-2xl border-[#E2E8F0] flex flex-col',
          side === 'end' ? 'border-r animate-hamoola-drawer-end' : 'border-l animate-hamoola-drawer-start',
          widthClass
        )}
      >
        <header className="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#E2E8F0] shrink-0">
          <div className="min-w-0 space-y-1">
            {badge}
            <h2 className="text-base font-extrabold text-[#0B1120] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#64748B]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-xl text-[#64748B] hover:text-[#0B1120] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
        {footer && (
          <footer className="px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-end gap-3 shrink-0">
            {footer}
          </footer>
        )}
      </aside>
    </div>
  )
}
