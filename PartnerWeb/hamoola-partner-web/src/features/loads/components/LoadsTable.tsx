import React from 'react'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileSearch,
  RotateCcw,
} from 'lucide-react'
import type { LoadListItem } from '../types/loads.types'
import { LoadStatusBadge } from './LoadStatusBadge'
import { cn } from '../../../shared/utils/cn'

interface LoadsTableProps {
  loads: LoadListItem[]
  totalFilteredCount: number
  currentPage: number
  totalPages: number
  pageSize: number
  selectedLoadId?: string | null
  hasActiveFilters: boolean
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  onSelectLoad: (load: LoadListItem) => void
  onResetFilters: () => void
}

const PAGE_SIZE_OPTIONS = [10, 20, 30]

export const LoadsTable: React.FC<LoadsTableProps> = ({
  loads,
  totalFilteredCount,
  currentPage,
  totalPages,
  pageSize,
  selectedLoadId,
  hasActiveFilters,
  onPageChange,
  onPageSizeChange,
  onSelectLoad,
  onResetFilters,
}) => {
  const startItem = totalFilteredCount === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const endItem = Math.min(currentPage * pageSize, totalFilteredCount)

  const pageNumbers: number[] = []
  const maxVisiblePages = 5
  let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2))
  const endPage = Math.min(totalPages, startPage + maxVisiblePages - 1)
  if (endPage - startPage + 1 < maxVisiblePages) {
    startPage = Math.max(1, endPage - maxVisiblePages + 1)
  }
  for (let p = startPage; p <= endPage; p += 1) {
    pageNumbers.push(p)
  }

  return (
    <section
      aria-label="قائمة الحمولات"
      className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden"
    >
      {loads.length === 0 ? (
        <div className="p-12 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#94A3B8] flex items-center justify-center mb-3">
            <FileSearch className="w-6 h-6" />
          </div>
          <p className="text-sm font-extrabold text-[#0B1120]">لا توجد حمولات مطابقة</p>
          <p className="text-xs text-[#64748B] mt-1 max-w-sm">
            جرّب تعديل كلمة البحث أو تغيير عوامل التصفية لعرض نتائج أخرى.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0B1120] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة تعيين</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Table (md+): Exact 8 columns requested in RTL order */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold text-[#64748B]">
                  <th className="py-3 px-2 lg:px-3 xl:px-4 whitespace-nowrap">رقم الحمولة</th>
                  <th className="py-3 px-2 lg:px-3 xl:px-4 whitespace-nowrap">نوع البضاعة</th>
                  <th className="py-3 px-2 lg:px-3 xl:px-4 whitespace-nowrap">موقع التحميل</th>
                  <th className="py-3 px-2 lg:px-3 xl:px-4 whitespace-nowrap">موقع التفريغ</th>
                  <th className="hidden lg:table-cell py-3 px-2 lg:px-3 xl:px-4 whitespace-nowrap">
                    الوزن
                  </th>
                  <th className="hidden lg:table-cell py-3 px-2 lg:px-3 xl:px-4 whitespace-nowrap">
                    تاريخ التحميل
                  </th>
                  <th className="py-3 px-2 lg:px-3 xl:px-4 whitespace-nowrap">حالة الحمولة</th>
                  <th className="py-3 px-2 lg:px-3 xl:px-4 text-center whitespace-nowrap">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-xs">
                {loads.map((load) => {
                  const isSelected = selectedLoadId === load.id
                  return (
                    <tr
                      key={load.id}
                      onClick={() => onSelectLoad(load)}
                      className={cn(
                        'transition-colors cursor-pointer group',
                        isSelected ? 'bg-[#FEF2F2]/40' : 'hover:bg-[#F8FAFC]'
                      )}
                    >
                      {/* 1. رقم الحمولة */}
                      <td className="py-3 px-2 lg:px-3 xl:px-4 whitespace-nowrap">
                        <span
                          dir="ltr"
                          className="inline-block font-mono font-extrabold tabular-nums text-[#0B1120] group-hover:text-[#D92D20] transition-colors"
                        >
                          {load.loadNumber}
                        </span>
                      </td>

                      {/* 2. نوع البضاعة */}
                      <td className="py-3 px-2 lg:px-3 xl:px-4">
                        <div className="font-bold text-[#0B1120] truncate max-w-[125px] lg:max-w-none">
                          {load.cargoType}
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5 truncate max-w-[125px] lg:max-w-[180px]">
                          {load.vehicleRequired}
                          <span className="lg:hidden"> • {load.cargoWeight}</span>
                        </div>
                      </td>

                      {/* 3. موقع التحميل */}
                      <td className="py-3 px-2 lg:px-3 xl:px-4">
                        <div className="font-bold text-[#0B1120]">{load.pickupCity}</div>
                        <div className="text-[11px] text-[#64748B] truncate max-w-[90px] lg:max-w-[155px]">
                          {load.pickupRegion}
                        </div>
                      </td>

                      {/* 4. موقع التفريغ */}
                      <td className="py-3 px-2 lg:px-3 xl:px-4">
                        <div className="font-bold text-[#0B1120]">{load.dropoffCity}</div>
                        <div className="text-[11px] text-[#64748B] truncate max-w-[90px] lg:max-w-[155px]">
                          {load.dropoffRegion}
                        </div>
                      </td>

                      {/* 5. الوزن */}
                      <td className="hidden lg:table-cell py-3 px-2 lg:px-3 xl:px-4 whitespace-nowrap">
                        <span className="font-bold text-[#0B1120] tabular-nums">
                          {load.cargoWeight}
                        </span>
                      </td>

                      {/* 6. تاريخ التحميل */}
                      <td className="hidden lg:table-cell py-3 px-2 lg:px-3 xl:px-4 whitespace-nowrap">
                        <div className="font-semibold text-[#334155] tabular-nums">
                          {load.loadingDateLabel}
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          نُشرت {load.publishedAt}
                        </div>
                      </td>

                      {/* 7. حالة الحمولة */}
                      <td className="py-3 px-2 lg:px-3 xl:px-4 whitespace-nowrap">
                        <LoadStatusBadge status={load.status} label={load.statusLabel} />
                      </td>

                      {/* 8. الإجراء */}
                      <td className="py-3 px-2 lg:px-3 xl:px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onSelectLoad(load)
                          }}
                          className="min-h-[34px] inline-flex items-center gap-1 px-2 lg:px-3 py-1 rounded-lg border border-[#CBD5E1] bg-white hover:border-[#D92D20] hover:text-[#D92D20] text-[11px] lg:text-xs font-bold text-[#0B1120] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
                        >
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                          <span>عرض التفاصيل</span>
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
            {loads.map((load) => (
              <div
                key={load.id}
                onClick={() => onSelectLoad(load)}
                className="p-4 space-y-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    dir="ltr"
                    className="font-mono font-extrabold tabular-nums text-xs text-[#0B1120]"
                  >
                    {load.loadNumber}
                  </span>
                  <LoadStatusBadge status={load.status} label={load.statusLabel} />
                </div>

                <div>
                  <div className="text-sm font-extrabold text-[#0B1120]">{load.cargoType}</div>
                  <div className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                    {load.cargoWeight} • {load.loadingDateLabel}
                  </div>
                </div>

                <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#0B1120] min-w-0">
                    <span className="truncate">{load.pickupCity}</span>
                    <ArrowLeft className="w-3.5 h-3.5 text-[#D92D20] shrink-0" />
                    <span className="truncate">{load.dropoffCity}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#64748B] shrink-0">
                    {load.vehicleRequired}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelectLoad(load)
                  }}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:border-[#D92D20] hover:text-[#D92D20] text-xs font-bold text-[#0B1120] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>عرض التفاصيل</span>
                </button>
              </div>
            ))}
          </div>

          {/* Pagination Footer */}
          <div className="px-4 sm:px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
              <span className="tabular-nums font-semibold">
                عرض {startItem}–{endItem} من {totalFilteredCount} حمولة
              </span>

              <div className="flex items-center gap-1.5">
                <label htmlFor="loads-page-size" className="text-[11px] font-bold text-[#64748B]">
                  صفوف الصفحة:
                </label>
                <select
                  id="loads-page-size"
                  value={pageSize}
                  onChange={(e) => onPageSizeChange(Number(e.target.value))}
                  className="h-8 px-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-bold text-[#0B1120] tabular-nums focus:outline-none focus:border-[#D92D20] cursor-pointer"
                >
                  {PAGE_SIZE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <nav aria-label="ترقيم صفحات الحمولات" className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => onPageChange(currentPage - 1)}
                aria-label="الصفحة السابقة"
                className="min-w-[36px] h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0B1120] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
                <span className="hidden sm:inline">السابق</span>
              </button>

              {pageNumbers.map((pageNum) => {
                const active = pageNum === currentPage
                return (
                  <button
                    key={pageNum}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onPageChange(pageNum)}
                    className={cn(
                      'min-w-[36px] h-9 px-2.5 rounded-lg border text-xs font-bold tabular-nums transition-colors cursor-pointer',
                      active
                        ? 'bg-[#D92D20] border-[#D92D20] text-white'
                        : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F1F5F9]'
                    )}
                  >
                    {pageNum}
                  </button>
                )
              })}

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => onPageChange(currentPage + 1)}
                aria-label="الصفحة التالية"
                className="min-w-[36px] h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0B1120] disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
              >
                <span className="hidden sm:inline">التالي</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </nav>
          </div>
        </>
      )}
    </section>
  )
}
