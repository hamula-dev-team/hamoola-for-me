import React, { useState, useRef, useEffect } from 'react'
import {
  ArrowUpDown,
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import type {
  LoadsSortOrder,
  LoadsStatusFilter,
  PublishedDateRangeFilter,
} from '../types/loads.types'
import { cn } from '../../../shared/utils/cn'

interface LoadsToolbarProps {
  searchQuery: string
  statusFilter: LoadsStatusFilter
  pickupCityFilter: string
  dropoffCityFilter: string
  publishedRangeFilter: PublishedDateRangeFilter
  cargoTypeFilter: string
  sortOrder: LoadsSortOrder
  pickupCities: string[]
  dropoffCities: string[]
  cargoTypes: string[]
  hasActiveFilters: boolean
  activeFilterCount: number
  onSearchChange: (value: string) => void
  onStatusChange: (value: LoadsStatusFilter) => void
  onPickupCityChange: (value: string) => void
  onDropoffCityChange: (value: string) => void
  onPublishedRangeChange: (value: PublishedDateRangeFilter) => void
  onCargoTypeChange: (value: string) => void
  onSortOrderChange: (value: LoadsSortOrder) => void
  onResetAll: () => void
}

const STATUS_OPTIONS: { value: LoadsStatusFilter; label: string }[] = [
  { value: 'all', label: 'جميع الحالات' },
  { value: 'available', label: 'متاحة' },
  { value: 'offer_review', label: 'بانتظار مراجعة العروض' },
  { value: 'awaiting_pickup', label: 'بانتظار التحميل' },
  { value: 'in_transit', label: 'جاري النقل' },
  { value: 'completed', label: 'مكتملة' },
]

const DATE_RANGE_OPTIONS: { value: PublishedDateRangeFilter; label: string }[] = [
  { value: 'all', label: 'جميع التواريخ' },
  { value: 'today', label: 'اليوم' },
  { value: 'last_3_days', label: 'آخر 3 أيام' },
  { value: 'last_7_days', label: 'آخر 7 أيام' },
  { value: 'this_month', label: 'هذا الشهر' },
]

export const LoadsToolbar: React.FC<LoadsToolbarProps> = ({
  searchQuery,
  statusFilter,
  pickupCityFilter,
  dropoffCityFilter,
  publishedRangeFilter,
  cargoTypeFilter,
  sortOrder,
  pickupCities,
  dropoffCities,
  cargoTypes,
  hasActiveFilters,
  activeFilterCount,
  onSearchChange,
  onStatusChange,
  onPickupCityChange,
  onDropoffCityChange,
  onPublishedRangeChange,
  onCargoTypeChange,
  onSortOrderChange,
  onResetAll,
}) => {
  const [filterPanelOpen, setFilterPanelOpen] = useState(false)
  const panelWrapperRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!filterPanelOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (panelWrapperRef.current && !panelWrapperRef.current.contains(event.target as Node)) {
        setFilterPanelOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFilterPanelOpen(false)
      }
    }

    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [filterPanelOpen])

  const selectClass =
    'w-full h-10 px-3 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0B1120] focus:outline-none focus:border-[#D92D20] focus:ring-2 focus:ring-[#D92D20]/15'

  return (
    <section
      aria-label="أدوات البحث وتصفية الحمولات"
      className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 sm:p-4 shadow-2xs space-y-3"
    >
      <div className="flex flex-col md:flex-row md:items-center gap-2.5 sm:gap-3">
        {/* 1. Search Input */}
        <div className="relative flex-1 min-w-0 flex items-center">
          <Search className="w-4 h-4 text-[#64748B] absolute right-3.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ابحث برقم الحمولة، نوع البضاعة، أو مدينة التحميل والتفريغ..."
            aria-label="البحث في الحمولات"
            className="w-full h-10 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl pr-10 pl-9 text-xs sm:text-sm text-[#0B1120] placeholder-[#64748B] focus:outline-none focus:bg-white focus:border-[#D92D20] focus:ring-2 focus:ring-[#D92D20]/15 transition-all"
          />
          {searchQuery !== '' && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="مسح البحث"
              title="مسح البحث"
              className="absolute left-2.5 w-7 h-7 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:text-[#0B1120] hover:bg-[#E2E8F0]/70 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 2. Controls Row: Sort + Filter Popover Trigger + Reset */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Published Date Sort */}
          <div className="relative flex items-center">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#64748B] absolute right-3 pointer-events-none" />
            <select
              aria-label="ترتيب الحمولات حسب تاريخ النشر"
              value={sortOrder}
              onChange={(e) => onSortOrderChange(e.target.value as LoadsSortOrder)}
              className="h-10 pr-8 pl-3 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0B1120] focus:outline-none focus:border-[#D92D20] focus:ring-2 focus:ring-[#D92D20]/15 cursor-pointer"
            >
              <option value="newest">الأحدث نشراً</option>
              <option value="oldest">الأقدم نشراً</option>
            </select>
          </div>

          {/* Filter Dropdown / Popover Container */}
          <div ref={panelWrapperRef} className="relative">
            <button
              type="button"
              aria-expanded={filterPanelOpen}
              aria-controls="loads-filter-panel"
              onClick={() => setFilterPanelOpen((prev) => !prev)}
              className={cn(
                'h-10 inline-flex items-center gap-2 px-3.5 rounded-xl border text-xs font-bold transition-all cursor-pointer',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]',
                filterPanelOpen || activeFilterCount > 0
                  ? 'border-[#0B1120] bg-[#0B1120] text-white'
                  : 'border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0B1120]'
              )}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>عوامل التصفية</span>
              {activeFilterCount > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#D92D20] text-white text-[11px] font-bold font-mono tabular-nums inline-flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
              <ChevronDown
                className={cn(
                  'w-3.5 h-3.5 transition-transform duration-150',
                  filterPanelOpen && 'rotate-180'
                )}
              />
            </button>

            {filterPanelOpen && (
              <div
                id="loads-filter-panel"
                role="dialog"
                aria-label="خيارات تصفية الحمولات"
                className="fixed inset-x-4 top-28 sm:top-full sm:inset-x-auto sm:left-0 sm:absolute w-auto sm:w-[420px] max-w-[calc(100vw-2rem)] bg-white rounded-xl border border-[#E2E8F0] shadow-xl z-40 p-4 space-y-3.5 animate-hamoola-pop"
              >
                <div className="flex items-center justify-between pb-2.5 border-b border-[#F1F5F9]">
                  <span className="text-xs font-extrabold text-[#0B1120]">تصفية الحمولات</span>
                  <button
                    type="button"
                    onClick={() => setFilterPanelOpen(false)}
                    aria-label="إغلاق لوحة التصفية"
                    className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:text-[#0B1120] hover:bg-[#F1F5F9] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="filter-status"
                      className="block text-[11px] font-bold text-[#475569] mb-1"
                    >
                      حالة الحمولة
                    </label>
                    <select
                      id="filter-status"
                      value={statusFilter}
                      onChange={(e) => onStatusChange(e.target.value as LoadsStatusFilter)}
                      className={selectClass}
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="filter-published-date"
                      className="block text-[11px] font-bold text-[#475569] mb-1"
                    >
                      تاريخ النشر
                    </label>
                    <select
                      id="filter-published-date"
                      value={publishedRangeFilter}
                      onChange={(e) =>
                        onPublishedRangeChange(e.target.value as PublishedDateRangeFilter)
                      }
                      className={selectClass}
                    >
                      {DATE_RANGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="filter-pickup-city"
                      className="block text-[11px] font-bold text-[#475569] mb-1"
                    >
                      مدينة التحميل
                    </label>
                    <select
                      id="filter-pickup-city"
                      value={pickupCityFilter}
                      onChange={(e) => onPickupCityChange(e.target.value)}
                      className={selectClass}
                    >
                      <option value="all">جميع المدن</option>
                      {pickupCities.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="filter-dropoff-city"
                      className="block text-[11px] font-bold text-[#475569] mb-1"
                    >
                      مدينة التفريغ
                    </label>
                    <select
                      id="filter-dropoff-city"
                      value={dropoffCityFilter}
                      onChange={(e) => onDropoffCityChange(e.target.value)}
                      className={selectClass}
                    >
                      <option value="all">جميع المدن</option>
                      {dropoffCities.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="filter-cargo-type"
                      className="block text-[11px] font-bold text-[#475569] mb-1"
                    >
                      نوع البضاعة
                    </label>
                    <select
                      id="filter-cargo-type"
                      value={cargoTypeFilter}
                      onChange={(e) => onCargoTypeChange(e.target.value)}
                      className={selectClass}
                    >
                      <option value="all">جميع أنواع البضائع</option>
                      {cargoTypes.map((cargo) => (
                        <option key={cargo} value={cargo}>
                          {cargo}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetAll()
                      setFilterPanelOpen(false)
                    }}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#334155] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>إعادة تعيين</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFilterPanelOpen(false)}
                    className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#D92D20] hover:bg-[#B91C1C] text-xs font-bold text-white transition-colors cursor-pointer"
                  >
                    تطبيق
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Inline Reset Button (always accessible when any filter or search is applied) */}
          <button
            type="button"
            onClick={onResetAll}
            disabled={!hasActiveFilters}
            className="h-10 inline-flex items-center gap-1.5 px-3 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#334155] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            <span>إعادة تعيين</span>
          </button>
        </div>
      </div>
    </section>
  )
}
