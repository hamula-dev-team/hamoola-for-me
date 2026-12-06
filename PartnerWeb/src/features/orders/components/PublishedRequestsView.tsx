import React from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileSearch,
  Lock,
  RotateCcw,
  Users,
} from 'lucide-react'
import type { PublishedDriverRequestItem } from '../types/order.types'
import {
  PublishedStatusBadge,
  TargetPathBadge,
  formatCurrencyAmount,
} from './OrderBadges'
import { cn } from '../../../shared/utils/cn'

interface PublishedRequestsViewProps {
  items: PublishedDriverRequestItem[]
  selectedId?: string | null
  hasActiveFilters: boolean
  onSelect: (item: PublishedDriverRequestItem) => void
  onOpenEdit: (item: PublishedDriverRequestItem) => void
  onResetFilters: () => void
}

export function canEditPublishedRequest(item: PublishedDriverRequestItem): {
  allowed: boolean
  reason?: string
} {
  if (item.status === 'UnderAgreementReview' || item.status === 'PendingFinalConfirmation') {
    return {
      allowed: false,
      reason: 'مقفل أثناء مراجعة الاتفاق حتى التأكيد أو التراجع',
    }
  }
  if (item.status === 'Agreed') {
    return {
      allowed: false,
      reason: 'بعد تأكيد الاتفاق النهائي يتطلب التغيير إجراءً مستقلاً',
    }
  }
  if (item.status === 'Cancelled' || item.status === 'Expired') {
    return { allowed: false, reason: 'الطلب منتهٍ أو ملغى' }
  }
  return { allowed: true }
}

export const PublishedRequestsView: React.FC<PublishedRequestsViewProps> = ({
  items,
  selectedId,
  hasActiveFilters,
  onSelect,
  onOpenEdit,
  onResetFilters,
}) => {
  if (items.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-10 text-center flex flex-col items-center justify-center">
        <div className="w-11 h-11 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#94A3B8] flex items-center justify-center mb-3">
          <FileSearch className="w-5 h-5" />
        </div>
        <p className="text-sm font-extrabold text-[#0B1120]">لا توجد طلبات منشورة مطابقة</p>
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

  const renderTargetSummary = (item: PublishedDriverRequestItem) => {
    if (item.targetPath === 'SpecificDriver' && item.targetDriver) {
      return (
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-[#0B1120]">{item.targetDriver.name}</span>
            {item.targetDriver.isEndorsed && (
              <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] text-[10px] font-bold">
                مزكّى
              </span>
            )}
          </div>
          <div className="text-[11px] text-[#64748B]">
            {item.targetDriver.vehicleType} •{' '}
            <span dir="ltr" className="font-mono">
              {item.targetDriver.plateNumber}
            </span>
          </div>
        </div>
      )
    }

    const activeOffersCount = item.offers.filter((o) => o.status === 'Submitted' || o.status === 'UnderAgreementReview').length
    const expiredByEditCount = item.offers.filter((o) => o.status === 'ExpiredDueToRequestModification').length

    return (
      <div className="space-y-0.5">
        <div className="inline-flex items-center gap-1.5 font-bold text-[#0B1120]">
          <Users className="w-3.5 h-3.5 text-[#D97706]" />
          <span className="tabular-nums">{activeOffersCount} عروض نشطة</span>
        </div>
        {expiredByEditCount > 0 && (
          <div className="text-[11px] font-semibold text-[#B45309] tabular-nums">
            +{expiredByEditCount} منتهي بسبب تعديل الشروط
          </div>
        )}
      </div>
    )
  }

  const renderActions = (item: PublishedDriverRequestItem) => {
    const editCheck = canEditPublishedRequest(item)
    const needsDecision =
      item.status === 'UnderAgreementReview' ||
      item.status === 'PendingFinalConfirmation' ||
      (item.targetPath === 'AllDrivers' &&
        item.offers.some((o) => o.status === 'Submitted'))

    return (
      <div className="flex flex-wrap items-center justify-end md:justify-center gap-1.5">
        {needsDecision ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelect(item)
            }}
            className={cn(
              'min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-white text-xs font-bold cursor-pointer',
              item.status === 'UnderAgreementReview' || item.status === 'PendingFinalConfirmation'
                ? 'bg-[#D92D20] hover:bg-[#B91C1C]'
                : 'bg-[#0B1120] hover:bg-[#1E293B]'
            )}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {item.status === 'UnderAgreementReview' || item.status === 'PendingFinalConfirmation'
                ? 'تأكيد الاتفاق'
                : 'مراجعة العروض'}
            </span>
          </button>
        ) : (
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
        )}

        {editCheck.allowed ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenEdit(item)
            }}
            title="تعديل الطلب"
            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-bold text-[#0B1120] cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>تعديل</span>
          </button>
        ) : (
          <span
            title={editCheck.reason}
            className="min-h-[34px] inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F1F5F9] text-[#64748B] text-[11px] font-bold"
          >
            <Lock className="w-3 h-3" />
            <span>مقفل</span>
          </span>
        )}
      </div>
    )
  }

  return (
    <section
      aria-label="طلباتنا المنشورة للسائقين المستقلين"
      className="bg-white rounded-xl border border-[#E2E8F0] shadow-2xs overflow-hidden"
    >
      {/* Desktop Table (lg+) */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold text-[#64748B]">
              <th className="py-3 px-3 whitespace-nowrap">رقم الطلب</th>
              <th className="py-3 px-3 whitespace-nowrap">الحمولة والمركبة</th>
              <th className="py-3 px-3 whitespace-nowrap">المسار والتوجيه</th>
              <th className="py-3 px-3 whitespace-nowrap">الميزانية / السعر</th>
              <th className="hidden lg:table-cell py-3 px-3 whitespace-nowrap">العروض / المستجيب</th>
              <th className="py-3 px-3 whitespace-nowrap">الحالة</th>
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
                  <div className="flex items-center gap-1.5">
                    <span dir="ltr" className="font-mono font-extrabold text-[#0B1120] tabular-nums">
                      {item.id}
                    </span>
                    {item.version > 1 && (
                      <span
                        dir="ltr"
                        className="px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] text-[10px] font-mono font-bold"
                      >
                        v{item.version}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-[#64748B] block mt-0.5">{item.publishedAtLabel}</span>
                </td>

                <td className="py-3 px-3 align-middle">
                  <div className="font-extrabold text-[#0B1120] line-clamp-1">{item.cargoTitle}</div>
                  <div className="text-[11px] text-[#475569] mt-0.5">
                    {item.vehicleType} • {item.bodyType}
                  </div>
                </td>

                <td className="py-3 px-3 align-middle whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5 font-bold text-[#0B1120]">
                    <span>{item.pickupCity}</span>
                    <ArrowLeft className="w-3.5 h-3.5 text-[#D92D20]" />
                    <span>{item.dropoffCity}</span>
                  </div>
                  <div className="mt-1">
                    <TargetPathBadge path={item.targetPath} />
                  </div>
                </td>

                <td className="py-3 px-3 align-middle whitespace-nowrap">
                  <div className="font-black text-[#0B1120] tabular-nums">
                    {formatCurrencyAmount(item.budgetAmount, item.currency)}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    {item.pricingMode === 'FixedPreSet' ? 'سعر محدد' : 'ميزانية استرشادية'}
                  </div>
                </td>

                <td className="hidden lg:table-cell py-3 px-3 align-middle">
                  {renderTargetSummary(item)}
                </td>

                <td className="py-3 px-3 align-middle whitespace-nowrap">
                  <div className="space-y-1">
                    <PublishedStatusBadge status={item.status} />
                    {item.requiresDriverReResponse && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-bold text-[#B45309]">
                        <AlertTriangle className="w-3 h-3" />
                        <span>بانتظار موافقة جديدة</span>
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
                <TargetPathBadge path={item.targetPath} />
              </div>
              <PublishedStatusBadge status={item.status} />
            </div>

            <div>
              <p className="text-xs font-extrabold text-[#0B1120]">{item.cargoTitle}</p>
              <div className="mt-1">{renderTargetSummary(item)}</div>
            </div>

            <div className="flex items-center justify-between text-xs bg-[#F8FAFC] rounded-lg px-3 py-2 border border-[#E2E8F0]">
              <div className="inline-flex items-center gap-1 font-bold text-[#0B1120]">
                <span>{item.pickupCity}</span>
                <ArrowLeft className="w-3.5 h-3.5 text-[#D92D20]" />
                <span>{item.dropoffCity}</span>
              </div>
              <span className="font-black text-[#0B1120] tabular-nums">
                {formatCurrencyAmount(item.budgetAmount, item.currency)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#64748B]">
                <Clock className="w-3.5 h-3.5" />
                <span>{item.deadlineLabel}</span>
              </span>
              {renderActions(item)}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
