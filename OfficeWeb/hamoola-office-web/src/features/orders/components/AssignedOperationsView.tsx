import React from 'react'
import {
  ArrowLeft,
  Ban,
  Eye,
  FileSearch,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react'
import type { AssignedOperationItem } from '../types/order.types'
import {
  DriverKindBadge,
  ExecutionStatusBadge,
  formatCurrencyAmount,
} from './OrderBadges'
import { cn } from '../../../shared/utils/cn'

interface AssignedOperationsViewProps {
  items: AssignedOperationItem[]
  selectedId?: string | null
  hasActiveFilters: boolean
  onSelect: (item: AssignedOperationItem) => void
  onOpenCancelAssignment: (item: AssignedOperationItem) => void
  onOpenUnitChange: (item: AssignedOperationItem) => void
  onResetFilters: () => void
}

export const AssignedOperationsView: React.FC<AssignedOperationsViewProps> = ({
  items,
  selectedId,
  hasActiveFilters,
  onSelect,
  onOpenCancelAssignment,
  onOpenUnitChange,
  onResetFilters,
}) => {
  if (items.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-10 text-center flex flex-col items-center justify-center">
        <div className="w-11 h-11 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#94A3B8] flex items-center justify-center mb-3">
          <FileSearch className="w-5 h-5" />
        </div>
        <p className="text-sm font-extrabold text-[#0B1120]">لا توجد عمليات نقل مسندة مطابقة</p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-3 min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0B1120] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة تعيين الفلاتر</span>
          </button>
        )}
      </div>
    )
  }

  const renderEscrowCell = (item: AssignedOperationItem) => {
    if (item.driverKind === 'InternalDriver') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F1F5F9] text-[#475569] text-[11px] font-bold">
          سائق داخلي — خارج المحفظة
        </span>
      )
    }

    if (!item.escrowStatus) return null
    return item.escrowStatus.isFullyReserved ? (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] text-[11px] font-bold">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>محجوز 100%</span>
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEF2F2] text-[#D92D20] border border-[#FECACA] text-[11px] font-bold">
        بانتظار إكمال حجز 100%
      </span>
    )
  }

  const renderActions = (item: AssignedOperationItem) => {
    const canCancelPrePickup = item.executionStatus === 'AwaitingPickup'
    const isCancelledOrDone =
      item.executionStatus === 'CancelledPrePickup' || item.executionStatus === 'Completed'

    return (
      <div className="flex flex-wrap items-center justify-end md:justify-center gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onSelect(item)
          }}
          className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0B1120] cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>التفاصيل</span>
        </button>

        {canCancelPrePickup && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenCancelAssignment(item)
            }}
            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#D92D20] text-xs font-bold cursor-pointer"
          >
            <Ban className="w-3.5 h-3.5" />
            <span>إلغاء الإسناد</span>
          </button>
        )}

        {!isCancelledOrDone && !item.unitChangeRequest && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenUnitChange(item)
            }}
            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#1D4ED8] text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{item.executionStatus === 'AwaitingPickup' ? 'تغيير الوحدة' : 'تغيير طارئ'}</span>
          </button>
        )}

        {item.executionStatus === 'InTransit' && (
          <span
            title="يُمنع إلغاء الإسناد بعد استلام البضاعة"
            className="min-h-[34px] inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F1F5F9] text-[#64748B] text-[10px] font-bold"
          >
            <Lock className="w-3 h-3" />
            <span>بدأ النقل</span>
          </span>
        )}
      </div>
    )
  }

  return (
    <section
      aria-label="عمليات النقل المسندة"
      className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden"
    >
      {/* Desktop Table (lg+) */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold text-[#64748B]">
              <th className="py-3 px-3 whitespace-nowrap">العملية</th>
              <th className="py-3 px-3 whitespace-nowrap">الحمولة والمسار</th>
              <th className="py-3 px-3 whitespace-nowrap">السائق والنوع</th>
              <th className="hidden lg:table-cell py-3 px-3 whitespace-nowrap">المركبة / القاطرة</th>
              <th className="hidden lg:table-cell py-3 px-3 whitespace-nowrap">الضمان المالي</th>
              <th className="py-3 px-3 whitespace-nowrap">حالة التنفيذ</th>
              <th className="py-3 px-3 text-center whitespace-nowrap">الإجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] text-xs">
            {items.map((item) => (
              <tr
                key={item.id}
                onClick={() => onSelect(item)}
                className={cn(
                  'transition-colors cursor-pointer hover:bg-[#F8FAFC]',
                  selectedId === item.id && 'bg-[#FFF7ED]/50'
                )}
              >
                <td className="py-3 px-3 align-middle whitespace-nowrap">
                  <span dir="ltr" className="font-mono font-extrabold text-[#0B1120] tabular-nums block">
                    {item.id}
                  </span>
                  <span dir="ltr" className="font-mono text-[10px] text-[#64748B]">
                    {item.sourceRequestId}
                  </span>
                </td>

                <td className="py-3 px-3 align-middle">
                  <div className="font-extrabold text-[#0B1120] line-clamp-1">{item.cargoTitle}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#475569]">
                    <span className="inline-flex items-center gap-1 font-bold text-[#0B1120]">
                      <span>{item.pickupCity}</span>
                      <ArrowLeft className="w-3 h-3 text-[#D92D20]" />
                      <span>{item.dropoffCity}</span>
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatCurrencyAmount(item.agreedPrice, item.currency)}
                    </span>
                  </div>
                </td>

                <td className="py-3 px-3 align-middle">
                  <div className="font-bold text-[#0B1120]">{item.driver.name}</div>
                  <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                    <DriverKindBadge kind={item.driverKind} />
                    {item.driver.isEndorsed && (
                      <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] text-[10px] font-bold">
                        مزكّى
                      </span>
                    )}
                  </div>
                </td>

                <td className="hidden lg:table-cell py-3 px-3 align-middle">
                  <div className="inline-flex items-center gap-1 font-bold text-[#0B1120]">
                    <Truck className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                    <span className="line-clamp-1">{item.vehicle.label}</span>
                  </div>
                  <div dir="ltr" className="text-[11px] font-mono text-[#64748B] mt-0.5">
                    {item.vehicle.plateNumber}
                    {item.vehicle.trailerPlateNumber ? ` + ${item.vehicle.trailerPlateNumber}` : ''}
                  </div>
                </td>

                <td className="hidden lg:table-cell py-3 px-3 align-middle whitespace-nowrap">
                  {renderEscrowCell(item)}
                </td>

                <td className="py-3 px-3 align-middle whitespace-nowrap">
                  <div className="space-y-1">
                    <ExecutionStatusBadge status={item.executionStatus} />
                    {item.unitChangeRequest && (
                      <div className="text-[10px] font-bold text-[#1D4ED8]">
                        طلب تغيير وحدة قيد المراجعة
                      </div>
                    )}
                  </div>
                </td>

                <td className="py-3 px-3 align-middle whitespace-nowrap">{renderActions(item)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Tablet & Mobile Cards (< lg) */}
      <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-3 md:p-3.5">
        {items.map((item) => (
          <div
            key={item.id}
            onClick={() => onSelect(item)}
            className="p-3.5 md:rounded-xl md:border md:border-[#E2E8F0] md:bg-white space-y-2.5 cursor-pointer hover:bg-[#F8FAFC]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span dir="ltr" className="font-mono text-xs font-extrabold text-[#0B1120] tabular-nums">
                  {item.id}
                </span>
                <DriverKindBadge kind={item.driverKind} />
              </div>
              <ExecutionStatusBadge status={item.executionStatus} />
            </div>

            <div>
              <p className="text-xs font-extrabold text-[#0B1120]">{item.cargoTitle}</p>
              <p className="text-[11px] text-[#475569] mt-0.5">
                {item.driver.name} — {item.vehicle.label}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs bg-[#F8FAFC] rounded-lg px-3 py-2 border border-[#E2E8F0]">
              <div className="inline-flex items-center gap-1 font-bold text-[#0B1120]">
                <span>{item.pickupCity}</span>
                <ArrowLeft className="w-3.5 h-3.5 text-[#D92D20]" />
                <span>{item.dropoffCity}</span>
              </div>
              {renderEscrowCell(item)}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="font-black text-xs text-[#0B1120] tabular-nums">
                {formatCurrencyAmount(item.agreedPrice, item.currency)}
              </span>
              {renderActions(item)}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
