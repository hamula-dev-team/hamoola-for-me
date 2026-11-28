import React from 'react'
import { cn } from '../../../shared/utils/cn'
import type {
  AssignedDriverKind,
  CurrencyCode,
  IncomingRequestStatus,
  OperationExecutionStatus,
  PublishedRequestStatus,
} from '../types/order.types'

export function formatCurrencyAmount(amount: number, currency: CurrencyCode): string {
  const formatted = amount.toLocaleString('en-US')
  switch (currency) {
    case 'SAR':
      return `${formatted} ر.س`
    case 'USD':
      return `${formatted} $`
    case 'YER':
    default:
      return `${formatted} ر.ي`
  }
}

export const TargetPathBadge: React.FC<{
  path: 'SpecificOffice' | 'AllOffices' | 'AllDrivers' | 'SpecificDriver'
  size?: 'sm' | 'md'
}> = ({ path, size = 'sm' }) => {
  const config = {
    SpecificOffice: {
      label: 'موجه إلينا',
      cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    },
    AllOffices: {
      label: 'جميع المكاتب',
      cls: 'bg-[#F8FAFC] text-[#0B1120] border-[#CBD5E1]',
    },
    AllDrivers: {
      label: 'جميع السائقين المستقلين',
      cls: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
    },
    SpecificDriver: {
      label: 'سائق مستقل محدد',
      cls: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
    },
  }[path]

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border font-bold whitespace-nowrap',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        config.cls
      )}
    >
      {config.label}
    </span>
  )
}

export const IncomingStatusBadge: React.FC<{
  status: IncomingRequestStatus
  size?: 'sm' | 'md'
}> = ({ status, size = 'sm' }) => {
  const config: Record<IncomingRequestStatus, { label: string; cls: string }> = {
    AwaitingOfficeResponse: {
      label: 'بانتظار الرد',
      cls: 'bg-[#FEF2F2] text-[#D92D20] border-[#FECACA]',
    },
    AcceptedPendingConfirmation: {
      label: 'بانتظار التأكيد النهائي',
      cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    },
    DeclinedByOffice: {
      label: 'تم الاعتذار',
      cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    },
    OpenForBids: {
      label: 'متاح لتقديم عرض',
      cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    },
    BidSubmitted: {
      label: 'تم تقديم عرض',
      cls: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]',
    },
    UnderAgreementReview: {
      label: 'عرضنا قيد مراجعة الاتفاق',
      cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]',
    },
    Agreed: {
      label: 'تم الاتفاق النهائي',
      cls: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    },
    RejectedAtConfirmation: {
      label: 'مرفوض عند التأكيد النهائي',
      cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    },
    ClosedByOtherAssignment: {
      label: 'مغلق لإسناد الطلب لناقل آخر',
      cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    },
    Expired: {
      label: 'منتهي الصلاحية',
      cls: 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]',
    },
  }

  const item = config[status]
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border font-bold whitespace-nowrap',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        item.cls
      )}
    >
      {item.label}
    </span>
  )
}

export const PublishedStatusBadge: React.FC<{
  status: PublishedRequestStatus
  size?: 'sm' | 'md'
}> = ({ status, size = 'sm' }) => {
  const config: Record<PublishedRequestStatus, { label: string; cls: string }> = {
    AwaitingDriverResponse: {
      label: 'بانتظار استجابة السائق',
      cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    },
    RequiresDriverReResponse: {
      label: 'يتطلب إعادة استجابة السائق',
      cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]',
    },
    OpenForOffers: {
      label: 'تستقبل عروضاً',
      cls: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]',
    },
    UnderAgreementReview: {
      label: 'قيد مراجعة الاتفاق',
      cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    },
    PendingFinalConfirmation: {
      label: 'بانتظار تأكيدك النهائي',
      cls: 'bg-[#FEF2F2] text-[#D92D20] border-[#FECACA]',
    },
    Agreed: {
      label: 'تم الاتفاق النهائي',
      cls: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    },
    DeclinedByDriver: {
      label: 'اعتذر السائق',
      cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    },
    RejectedAtConfirmation: {
      label: 'تم رفض التأكيد النهائي',
      cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    },
    Cancelled: {
      label: 'ملغى',
      cls: 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]',
    },
    Expired: {
      label: 'منتهي المهلة',
      cls: 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]',
    },
  }

  const item = config[status]
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border font-bold whitespace-nowrap',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        item.cls
      )}
    >
      {item.label}
    </span>
  )
}

export const DriverKindBadge: React.FC<{
  kind: AssignedDriverKind
  size?: 'sm' | 'md'
}> = ({ kind, size = 'sm' }) => {
  const isIndependent = kind === 'IndependentDriver'
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border font-bold whitespace-nowrap',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        isIndependent
          ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
          : 'bg-[#0B1120] text-white border-[#0B1120]'
      )}
    >
      {isIndependent ? 'سائق مستقل' : 'سائق تابع للمنشأة'}
    </span>
  )
}

export const ExecutionStatusBadge: React.FC<{
  status: OperationExecutionStatus
  size?: 'sm' | 'md'
}> = ({ status, size = 'sm' }) => {
  const config: Record<OperationExecutionStatus, { label: string; cls: string }> = {
    AwaitingPickup: {
      label: 'بانتظار الاستلام',
      cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    },
    InTransit: {
      label: 'قيد النقل',
      cls: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    },
    DeliveredPendingRecipient: {
      label: 'مسلّم — بانتظار التأكيد',
      cls: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]',
    },
    Completed: {
      label: 'مكتمل',
      cls: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    },
    CancelledPrePickup: {
      label: 'ملغى الإسناد قبل الاستلام',
      cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
    },
  }

  const item = config[status]
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border font-bold whitespace-nowrap',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        item.cls
      )}
    >
      {item.label}
    </span>
  )
}
