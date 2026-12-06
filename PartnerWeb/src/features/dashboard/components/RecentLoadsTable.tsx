import React from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  FileSearch,
  Globe,
  Package,
  RotateCcw,
  Truck,
} from 'lucide-react'
import type { LoadOperationalStatus, RecentLoadItem } from '../types/dashboard.types'
import { cn } from '../../../shared/utils/cn'

export type LoadTableFilter = 'all' | LoadOperationalStatus

interface RecentLoadsTableProps {
  loads: RecentLoadItem[]
  totalCount: number
  activeFilter: LoadTableFilter
  searchQuery: string
  onFilterChange: (filter: LoadTableFilter) => void
  onClearSearch: () => void
  onSelectLoad: (load: RecentLoadItem) => void
  isDataAvailable?: boolean
}

const FILTER_TABS: { key: LoadTableFilter; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'available', label: 'متاحة' },
  { key: 'offer_review', label: 'مراجعة العروض' },
  { key: 'in_transit', label: 'جاري النقل' },
  { key: 'awaiting_pickup', label: 'بانتظار التحميل' },
  { key: 'completed', label: 'مكتملة' },
]

const STATUS_BADGE_MAP: Record<
  LoadOperationalStatus,
  {
    className: string
    Icon: React.ComponentType<{ className?: string }>
  }
> = {
  available: {
    className: 'bg-[#F0F9FF] text-[#075985] border-[#BAE6FD]',
    Icon: Globe,
  },
  offer_review: {
    className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    Icon: Clock,
  },
  in_transit: {
    className: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    Icon: Truck,
  },
  awaiting_pickup: {
    className: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    Icon: Package,
  },
  completed: {
    className: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
    Icon: CheckCircle2,
  },
}

export const RecentLoadsTable: React.FC<RecentLoadsTableProps> = ({
  loads,
  totalCount,
  activeFilter,
  searchQuery,
  onFilterChange,
  onClearSearch,
  onSelectLoad,
  isDataAvailable = true,
}) => {
  const hasFilters = activeFilter !== 'all' || searchQuery.trim() !== ''

  if (!isDataAvailable) {
    return (
      <section
        aria-labelledby="recent-loads-title"
        className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#E2E8F0]">
          <h2 id="recent-loads-title" className="text-sm sm:text-base font-extrabold text-[#0F172A]">
            أحدث الحمولات والطلبات
          </h2>
        </div>
        <div className="min-h-[130px] flex items-center justify-center px-5 py-8">
          <p data-testid="recent-loads-data-state" className="text-sm font-semibold text-[#64748B]">
            البيانات غير متاحة
          </p>
        </div>
      </section>
    )
  }

  return (
    <section
      aria-labelledby="recent-loads-title"
      className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden"
    >
      {/* Header & Filter Bar */}
      <div className="px-5 py-4 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 id="recent-loads-title" className="text-sm sm:text-base font-extrabold text-[#0F172A]">
            أحدث الحمولات والطلبات
          </h2>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-bold text-[#334155] tabular-nums">
            {loads.length} من {totalCount}
          </span>
          {searchQuery.trim() !== '' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-bold text-[#1D4ED8]">
              <span>نتائج البحث: «{searchQuery.trim()}»</span>
              <button
                type="button"
                onClick={onClearSearch}
                className="underline hover:text-[#1E40AF] cursor-pointer"
              >
                مسح
              </button>
            </span>
          )}
        </div>

        {/* Status Filter Pills */}
        <div
          role="tablist"
          aria-label="تصفية الحمولات حسب الحالة"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0"
        >
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onFilterChange(tab.key)}
                className={cn(
                  'min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap border transition-colors cursor-pointer',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
                  active
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                )}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Empty State */}
      {loads.length === 0 ? (
        <div className="p-10 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#94A3B8] flex items-center justify-center mb-3">
            <FileSearch className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-[#0F172A]">لا توجد حمولات مطابقة للتصفية الحالية</p>
          <p className="text-xs text-[#64748B] mt-1">
            جرّب تغيير حالة التصفية أو مسح عبارة البحث لعرض جميع السجلات.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                onFilterChange('all')
                onClearSearch()
              }}
              className="mt-4 min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0F172A] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة ضبط التصفية</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop / Tablet Table (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold text-[#64748B]">
                  <th className="py-3 px-4 w-[120px]">رقم الحمولة</th>
                  <th className="py-3 px-4">نقطة التحميل</th>
                  <th className="py-3 px-4">نقطة التفريغ</th>
                  <th className="py-3 px-4">نوع الحمولة</th>
                  <th className="py-3 px-4 w-[170px]">الحالة</th>
                  <th className="py-3 px-4 w-[140px]">تاريخ النشر</th>
                  <th className="py-3 px-4 w-[96px] text-center">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-xs">
                {loads.map((load) => {
                  const statusStyle = STATUS_BADGE_MAP[load.status]
                  const StatusIcon = statusStyle.Icon
                  return (
                    <tr
                      key={load.id}
                      onClick={() => onSelectLoad(load)}
                      className="hover:bg-[#F8FAFC] transition-colors cursor-pointer group"
                    >
                      <td className="py-3.5 px-4">
                        <span
                          dir="ltr"
                          className="inline-block font-mono font-bold tabular-nums text-[#0F172A] group-hover:text-[#D92D20] transition-colors"
                        >
                          {load.loadNumber}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#0F172A]">{load.pickupCity}</div>
                        <div className="text-xs text-[#475569] truncate max-w-[175px]">
                          {load.pickupPoint.replace(`${load.pickupCity} — `, '')}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#0F172A]">{load.dropoffCity}</div>
                        <div className="text-xs text-[#475569] truncate max-w-[175px]">
                          {load.dropoffPoint.replace(`${load.dropoffCity} — `, '')}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#0F172A]">{load.cargoType}</div>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-[#F1F5F9] text-[11px] font-bold text-[#334155] tabular-nums">
                          {load.cargoWeight}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold whitespace-nowrap',
                            statusStyle.className
                          )}
                        >
                          <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{load.statusLabel}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#334155] tabular-nums">
                          {load.publishedAt}
                        </div>
                        <div className="text-xs text-[#64748B] mt-0.5">
                          {load.publishedRelative}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onSelectLoad(load)
                          }}
                          className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0F172A] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#64748B]" />
                          <span>عرض</span>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards (< md) */}
          <div className="md:hidden divide-y divide-[#F1F5F9]">
            {loads.map((load) => {
              const statusStyle = STATUS_BADGE_MAP[load.status]
              const StatusIcon = statusStyle.Icon
              return (
                <div
                  key={load.id}
                  onClick={() => onSelectLoad(load)}
                  className="p-4 space-y-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      dir="ltr"
                      className="font-mono font-bold tabular-nums text-xs text-[#0F172A]"
                    >
                      {load.loadNumber}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-bold',
                        statusStyle.className
                      )}
                    >
                      <StatusIcon className="w-3 h-3 shrink-0" />
                      <span>{load.statusLabel}</span>
                    </span>
                  </div>

                  <div>
                    <div className="text-sm font-bold text-[#0F172A]">{load.cargoType}</div>
                    <div className="text-xs text-[#64748B] mt-0.5">
                      {load.cargoWeight} • {load.vehicleRequired}
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-[#0F172A] min-w-0">
                      <span className="truncate">{load.pickupCity}</span>
                      <ArrowLeft className="w-3.5 h-3.5 text-[#D92D20] shrink-0" />
                      <span className="truncate">{load.dropoffCity}</span>
                    </div>
                    <span className="text-[11px] text-[#64748B] shrink-0 tabular-nums">
                      {load.publishedAt}
                    </span>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelectLoad(load)
                      }}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F172A] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#64748B]" />
                      <span>عرض التفاصيل</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
