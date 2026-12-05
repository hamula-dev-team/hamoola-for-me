import React from 'react'
import { RotateCcw, Search, X } from 'lucide-react'
import type { OrdersWorkspaceTab } from '../types/order.types'

interface OrdersFilterBarProps {
  activeTab: OrdersWorkspaceTab
  searchQuery: string
  pathFilter: string
  statusFilter: string
  cityFilter: string
  sortOrder: 'newest' | 'deadline' | 'price_desc'
  cities: string[]
  hasActiveFilters: boolean
  onSearchChange: (value: string) => void
  onPathFilterChange: (value: string) => void
  onStatusFilterChange: (value: string) => void
  onCityFilterChange: (value: string) => void
  onSortOrderChange: (value: 'newest' | 'deadline' | 'price_desc') => void
  onResetFilters: () => void
}

export const OrdersFilterBar: React.FC<OrdersFilterBarProps> = ({
  activeTab,
  searchQuery,
  pathFilter,
  statusFilter,
  cityFilter,
  sortOrder,
  cities,
  hasActiveFilters,
  onSearchChange,
  onPathFilterChange,
  onStatusFilterChange,
  onCityFilterChange,
  onSortOrderChange,
  onResetFilters,
}) => {
  const selectClass =
    'min-h-[40px] text-xs bg-[#F8FAFC] border border-[#CBD5E1] text-[#0B1120] rounded-lg px-3 py-1.5 font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20] cursor-pointer'

  const pathOptions =
    activeTab === 'incoming'
      ? [
          { value: 'all', label: 'كل المسارات الواردة' },
          { value: 'SpecificOffice', label: 'طلبات موجهة إلينا' },
          { value: 'AllOffices', label: 'جميع المكاتب' },
        ]
      : activeTab === 'published'
        ? [
            { value: 'all', label: 'كل مسارات السائقين' },
            { value: 'AllDrivers', label: 'جميع السائقين المستقلين' },
            { value: 'SpecificDriver', label: 'سائق مستقل محدد' },
          ]
        : [
            { value: 'all', label: 'جميع السائقين' },
            { value: 'IndependentDriver', label: 'سائق مستقل' },
            { value: 'InternalDriver', label: 'سائق تابع للمنشأة' },
          ]

  const statusOptions =
    activeTab === 'incoming'
      ? [
          { value: 'all', label: 'جميع الحالات' },
          { value: 'AwaitingOfficeResponse', label: 'بانتظار الرد' },
          { value: 'OpenForBids', label: 'متاح لتقديم عرض' },
          { value: 'AcceptedPendingConfirmation', label: 'بانتظار التأكيد النهائي' },
          { value: 'UnderAgreementReview', label: 'عرضنا قيد المراجعة' },
          { value: 'Agreed', label: 'تم الاتفاق النهائي' },
          { value: 'RejectedAtConfirmation', label: 'مرفوض عند التأكيد النهائي' },
          { value: 'DeclinedByOffice', label: 'تم الاعتذار' },
        ]
      : activeTab === 'published'
        ? [
            { value: 'all', label: 'جميع الحالات' },
            { value: 'OpenForOffers', label: 'تستقبل عروضاً' },
            { value: 'AwaitingDriverResponse', label: 'بانتظار استجابة السائق' },
            { value: 'RequiresDriverReResponse', label: 'يتطلب إعادة استجابة السائق' },
            { value: 'UnderAgreementReview', label: 'قيد مراجعة الاتفاق' },
            { value: 'PendingFinalConfirmation', label: 'بانتظار تأكيدك النهائي' },
            { value: 'Agreed', label: 'تم الاتفاق النهائي' },
            { value: 'RejectedAtConfirmation', label: 'تم رفض التأكيد النهائي' },
            { value: 'DeclinedByDriver', label: 'اعتذر السائق' },
          ]
        : [
            { value: 'all', label: 'جميع الحالات' },
            { value: 'AwaitingPickup', label: 'بانتظار الاستلام' },
            { value: 'InTransit', label: 'قيد النقل' },
            { value: 'DeliveredPendingRecipient', label: 'مسلّم — بانتظار التأكيد' },
            { value: 'CancelledPrePickup', label: 'ملغى الإسناد قبل الاستلام' },
          ]

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 shadow-2xs space-y-3">
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[#94A3B8]">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ابحث برقم الطلب، البضاعة، المدينة، أو الطرف..."
            aria-label="بحث في طلبات النقل"
            className="w-full min-h-[40px] pr-9 pl-9 py-1.5 text-xs text-[#0B1120] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="مسح البحث"
              className="absolute inset-y-0 left-0 pl-3 flex items-center text-[#94A3B8] hover:text-[#0B1120] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={pathFilter}
            onChange={(e) => onPathFilterChange(e.target.value)}
            aria-label="تصفية حسب المسار أو النوع"
            className={selectClass}
          >
            {pathOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            aria-label="تصفية حسب الحالة"
            className={selectClass}
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={cityFilter}
            onChange={(e) => onCityFilterChange(e.target.value)}
            aria-label="تصفية حسب المدينة"
            className={selectClass}
          >
            <option value="all">كل المدن</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={sortOrder}
            onChange={(e) => onSortOrderChange(e.target.value as 'newest' | 'deadline' | 'price_desc')}
            aria-label="ترتيب القائمة"
            className={selectClass}
          >
            <option value="newest">الأحدث</option>
            {activeTab !== 'assigned' && <option value="deadline">الأقرب انتهاءً للمهلة</option>}
            <option value="price_desc">الأعلى قيمة</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#D92D20] hover:bg-[#FEE2E2] text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة تعيين</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
