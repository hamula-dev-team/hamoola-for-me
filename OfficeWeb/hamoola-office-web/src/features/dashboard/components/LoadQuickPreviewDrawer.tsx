import React, { useEffect } from 'react'
import { X, MapPin, ArrowLeft, Truck, Building2, Calendar, Banknote, Package } from 'lucide-react'
import type { RecentLoadItem } from '../types/dashboard.types'

interface LoadQuickPreviewDrawerProps {
  load: RecentLoadItem | null
  onClose: () => void
  onNavigateHint?: (message: string) => void
}

export const LoadQuickPreviewDrawer: React.FC<LoadQuickPreviewDrawerProps> = ({
  load,
  onClose,
  onNavigateHint,
}) => {
  useEffect(() => {
    if (!load) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [load, onClose])

  if (!load) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="load-drawer-title">
      <div
        className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[1px] animate-hamoola-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl border-r border-[#E2E8F0] flex flex-col animate-hamoola-drawer-end">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span
              dir="ltr"
              className="inline-block font-mono text-xs font-bold tabular-nums text-[#D92D20]"
            >
              {load.loadNumber}
            </span>
            <h3 id="load-drawer-title" className="text-base font-extrabold text-[#0F172A] truncate">
              {load.cargoType}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المعاينة"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
              <span>المسار التشغيلي</span>
              <span className="font-bold text-[#0F172A]">{load.statusLabel}</span>
            </div>

            <div className="flex items-center gap-2 text-sm font-extrabold text-[#0F172A]">
              <MapPin className="w-4 h-4 text-[#D92D20] shrink-0" />
              <span>{load.pickupCity}</span>
              <ArrowLeft className="w-4 h-4 text-[#94A3B8] shrink-0" />
              <span>{load.dropoffCity}</span>
            </div>

            <div className="grid grid-cols-1 gap-1.5 pt-2 border-t border-[#E2E8F0] text-xs text-[#475569]">
              <div>
                <span className="text-[#64748B]">التحميل: </span>
                <strong className="text-[#0F172A]">{load.pickupPoint}</strong>
              </div>
              <div>
                <span className="text-[#64748B]">التفريغ: </span>
                <strong className="text-[#0F172A]">{load.dropoffPoint}</strong>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-[#E2E8F0] p-3">
              <div className="flex items-center gap-1.5 text-[#64748B] mb-1">
                <Package className="w-3.5 h-3.5" />
                <span>الوزن</span>
              </div>
              <div className="font-bold text-[#0F172A] tabular-nums">{load.cargoWeight}</div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] p-3">
              <div className="flex items-center gap-1.5 text-[#64748B] mb-1">
                <Truck className="w-3.5 h-3.5" />
                <span>المركبة المطلوبة</span>
              </div>
              <div className="font-bold text-[#0F172A]">{load.vehicleRequired}</div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] p-3">
              <div className="flex items-center gap-1.5 text-[#64748B] mb-1">
                <Building2 className="w-3.5 h-3.5" />
                <span>الجهة الطالبة</span>
              </div>
              <div className="font-bold text-[#0F172A] truncate">{load.merchantName}</div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] p-3">
              <div className="flex items-center gap-1.5 text-[#64748B] mb-1">
                <Banknote className="w-3.5 h-3.5" />
                <span>القيمة التقديرية</span>
              </div>
              <div className="font-bold text-[#0F172A] font-mono tabular-nums">
                {load.estimatedRate}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>تاريخ النشر</span>
              </span>
              <span className="font-semibold text-[#0F172A] tabular-nums">
                {load.publishedAt} ({load.publishedRelative})
              </span>
            </div>
            <p className="text-[#334155] leading-relaxed pt-2 border-t border-[#F1F5F9]">
              {load.notes}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0F172A] cursor-pointer"
          >
            إغلاق
          </button>

          <button
            type="button"
            onClick={() => {
              onNavigateHint?.(`تم تحديد الحمولة ${load.loadNumber} للمتابعة.`)
              onClose()
            }}
            className="min-h-[42px] flex-1 px-4 py-2 rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] active:scale-[0.985] text-xs font-bold text-white transition-all cursor-pointer"
          >
            متابعة العملية
          </button>
        </div>
      </aside>
    </div>
  )
}
