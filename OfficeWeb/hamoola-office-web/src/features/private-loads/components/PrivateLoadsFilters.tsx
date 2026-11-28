import React from 'react'
import { RotateCcw, Search } from 'lucide-react'
import type { IncomingRequestStatus, PublishedRequestStatus } from '../../orders/types/order.types'
import type { PrivateLoadNetworkFilter, PrivateLoadStatus, PrivateLoadsTab } from '../types/privateLoads.types'

const incomingPrivateStatusOptions: Array<[IncomingRequestStatus, string]> = [
  ['AwaitingOfficeResponse', 'بانتظار رد المكتب'],
  ['AcceptedPendingConfirmation', 'بانتظار التأكيد النهائي'],
  ['DeclinedByOffice', 'تم الاعتذار'],
  ['Agreed', 'تم الاتفاق النهائي'],
  ['RejectedAtConfirmation', 'رُفض التأكيد النهائي'],
  ['Expired', 'انتهت المهلة'],
]

const outgoingPrivateStatusOptions: Array<[PublishedRequestStatus, string]> = [
  ['AwaitingDriverResponse', 'بانتظار رد السائق'],
  ['RequiresDriverReResponse', 'بانتظار إعادة رد السائق'],
  ['PendingFinalConfirmation', 'بانتظار التأكيد النهائي'],
  ['Agreed', 'تم الاتفاق النهائي'],
  ['DeclinedByDriver', 'اعتذر السائق'],
  ['RejectedAtConfirmation', 'رُفض التأكيد النهائي'],
  ['Cancelled', 'ملغى'],
  ['Expired', 'انتهت المهلة'],
]

interface PrivateLoadsFiltersProps {
  activeTab: PrivateLoadsTab
  query: string
  status: PrivateLoadStatus
  city: string
  cities: string[]
  disabled?: boolean
  hasActiveFilters: boolean
  driverQuery: string
  networkFilter: PrivateLoadNetworkFilter
  onQueryChange: (value: string) => void
  onStatusChange: (value: PrivateLoadStatus) => void
  onCityChange: (value: string) => void
  onDriverQueryChange: (value: string) => void
  onNetworkFilterChange: (value: PrivateLoadNetworkFilter) => void
  onReset: () => void
}

const controlClassName =
  'min-h-11 w-full min-w-0 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#0B1120] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20] disabled:cursor-not-allowed disabled:opacity-55'

const labelClassName = 'mb-1.5 block text-[10px] font-bold text-[#64748B]'

function SearchControl({
  activeTab,
  query,
  disabled,
  onQueryChange,
}: Pick<PrivateLoadsFiltersProps, 'activeTab' | 'query' | 'disabled' | 'onQueryChange'>) {
  const placeholder = activeTab === 'incoming'
    ? 'ابحث بمرجع الطلب أو الحمولة أو المرسل أو المدينة'
    : 'ابحث بمرجع الطلب أو الحمولة أو السائق أو المدينة'

  return (
    <div className={activeTab === 'outgoing' ? 'md:col-span-2' : ''}>
      <label htmlFor="private-loads-search" className={labelClassName}>البحث</label>
      <div className="relative">
        <Search className="pointer-events-none absolute inset-y-0 right-3 my-auto h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
        <input
          id="private-loads-search"
          data-testid="private-loads-search"
          type="search"
          value={query}
          disabled={disabled}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={placeholder}
          className={`${controlClassName} pr-9`}
        />
      </div>
    </div>
  )
}

function StatusControl({
  activeTab,
  status,
  disabled,
  onStatusChange,
}: Pick<PrivateLoadsFiltersProps, 'activeTab' | 'status' | 'disabled' | 'onStatusChange'>) {
  const options = activeTab === 'incoming' ? incomingPrivateStatusOptions : outgoingPrivateStatusOptions

  return (
    <div>
      <label htmlFor="private-loads-status" className={labelClassName}>الحالة</label>
      <select
        id="private-loads-status"
        aria-label="تصفية حسب الحالة"
        value={status}
        disabled={disabled}
        onChange={(event) => onStatusChange(event.target.value as PrivateLoadStatus)}
        className={controlClassName}
      >
        <option value="all">كل الحالات</option>
        {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </div>
  )
}

function CityControl({
  city,
  cities,
  disabled,
  onCityChange,
}: Pick<PrivateLoadsFiltersProps, 'city' | 'cities' | 'disabled' | 'onCityChange'>) {
  return (
    <div>
      <label htmlFor="private-loads-city" className={labelClassName}>المدينة</label>
      <select
        id="private-loads-city"
        aria-label="تصفية حسب المدينة"
        value={city}
        disabled={disabled}
        onChange={(event) => onCityChange(event.target.value)}
        className={controlClassName}
      >
        <option value="all">كل المدن</option>
        {cities.map((value) => <option key={value} value={value}>{value}</option>)}
      </select>
    </div>
  )
}

function DateControl({ id, label, disabled }: { id: string; label: string; disabled?: boolean }) {
  return (
    <div>
      <label htmlFor={id} className={labelClassName}>{label}</label>
      <input id={id} data-testid={id} type="date" disabled={disabled} className={controlClassName} />
    </div>
  )
}

function IncomingFilters(props: PrivateLoadsFiltersProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <SearchControl {...props} />
      <StatusControl {...props} />
      <CityControl {...props} />
      <DateControl id="private-loads-received-date" label="تاريخ وصول التوجيه" disabled />
    </div>
  )
}

function OutgoingFilters(props: PrivateLoadsFiltersProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <SearchControl {...props} />
      <StatusControl {...props} />
      <div>
        <label htmlFor="private-loads-driver" className={labelClassName}>السائق</label>
        <input
          id="private-loads-driver"
          data-testid="private-loads-driver-filter"
          type="search"
          value={props.driverQuery}
          disabled={props.disabled}
          onChange={(event) => props.onDriverQueryChange(event.target.value)}
          placeholder="ابحث باسم السائق"
          className={controlClassName}
        />
      </div>
      <div>
        <label htmlFor="private-loads-network" className={labelClassName}>حالة التزكية</label>
        <select
          id="private-loads-network"
          data-testid="private-loads-network-filter"
          disabled={props.disabled}
          value={props.networkFilter}
          onChange={(event) => props.onNetworkFilterChange(event.target.value as PrivateLoadNetworkFilter)}
          className={controlClassName}
        >
          <option value="all">كل السائقين</option>
          <option value="endorsed">مزكّى ضمن شبكة المكتب</option>
          <option value="external">خارج شبكة المكتب</option>
        </select>
      </div>
      <CityControl {...props} />
      <DateControl id="private-loads-sent-date" label="تاريخ الإرسال" disabled />
    </div>
  )
}

export const PrivateLoadsFilters: React.FC<PrivateLoadsFiltersProps> = (props) => (
  <section
    aria-label={`فلاتر الحمولات الخاصة ${props.activeTab === 'incoming' ? 'الواردة' : 'الصادرة'}`}
    className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs sm:p-4"
  >
    {props.activeTab === 'incoming' ? <IncomingFilters {...props} /> : <OutgoingFilters {...props} />}
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
      {props.disabled ? (
        <p className="text-[11px] leading-relaxed text-[#64748B]">
          لا تتاح أدوات التصفية قبل اتصال القائمة بمصدر البيانات التشغيلي.
        </p>
      ) : (
        <p className="text-[11px] leading-relaxed text-[#64748B]">
          لا تتاح التصفية بالتاريخ دون وقت وصول أو إرسال موثوق.
        </p>
      )}
      {props.hasActiveFilters && !props.disabled && (
        <button
          type="button"
          onClick={props.onReset}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#D92D20] hover:bg-[#FEE2E2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>إعادة تعيين الفلاتر</span>
        </button>
      )}
    </div>
  </section>
)
