import React, { useEffect } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  History,
  Lock,
  Navigation,
  Package,
  RefreshCw,
  Send,
  ShieldCheck,
  Truck,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react'
import type {
  AssignedOperationItem,
  IncomingRequestItem,
  PublishedDriverBid,
  PublishedDriverRequestItem,
} from '../types/order.types'
import {
  DriverKindBadge,
  ExecutionStatusBadge,
  IncomingStatusBadge,
  PublishedStatusBadge,
  TargetPathBadge,
  formatCurrencyAmount,
} from './OrderBadges'
import { canEditPublishedRequest } from './PublishedRequestsView'
import { cn } from '../../../shared/utils/cn'

export type DrawerSelection =
  | { kind: 'incoming'; item: IncomingRequestItem }
  | { kind: 'published'; item: PublishedDriverRequestItem }
  | { kind: 'assigned'; item: AssignedOperationItem }
  | null

interface OrderDetailsDrawerProps {
  selection: DrawerSelection
  onClose: () => void
  // Tab 1 actions
  onAcceptSpecific: (item: IncomingRequestItem) => void
  onDeclineSpecific: (item: IncomingRequestItem) => void
  onOpenSubmitBid: (item: IncomingRequestItem) => void
  onOpenDispatchChoice: (item: IncomingRequestItem) => void
  // Tab 2 actions
  onOpenEditPublished: (item: PublishedDriverRequestItem) => void
  onPreliminarySelectOffer: (item: PublishedDriverRequestItem, offer: PublishedDriverBid) => void
  onWithdrawPreliminary: (item: PublishedDriverRequestItem) => void
  onOpenFinalConfirm: (item: PublishedDriverRequestItem, offer?: PublishedDriverBid) => void
  onOpenRejectConfirmation: (item: PublishedDriverRequestItem, offer?: PublishedDriverBid) => void
  // Tab 3 actions
  onCompleteEscrowReserve: (op: AssignedOperationItem) => void
  onOpenCancelAssignment: (op: AssignedOperationItem) => void
  onOpenUnitChange: (op: AssignedOperationItem) => void
}

const OFFER_STATUS_LABELS: Record<PublishedDriverBid['status'], { label: string; cls: string }> = {
  Submitted: {
    label: 'عرض مفتوح',
    cls: 'bg-[#F0F9FF] text-[#0369A1] border-[#BAE6FD]',
  },
  UnderAgreementReview: {
    label: 'قيد مراجعة الاتفاق',
    cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FCD34D]',
  },
  Confirmed: {
    label: 'مؤكد نهائياً',
    cls: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  },
  Rejected: {
    label: 'مرفوض',
    cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  },
  ClosedByOtherAssignment: {
    label: 'مغلق لإسناد الطلب لسائق آخر',
    cls: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  },
  ExpiredDueToRequestModification: {
    label: 'انتهى بسبب تعديل الشروط',
    cls: 'bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]',
  },
}

export const OrderDetailsDrawer: React.FC<OrderDetailsDrawerProps> = ({
  selection,
  onClose,
  onAcceptSpecific,
  onDeclineSpecific,
  onOpenSubmitBid,
  onOpenDispatchChoice,
  onOpenEditPublished,
  onPreliminarySelectOffer,
  onWithdrawPreliminary,
  onOpenFinalConfirm,
  onOpenRejectConfirmation,
  onCompleteEscrowReserve,
  onOpenCancelAssignment,
  onOpenUnitChange,
}) => {
  useEffect(() => {
    if (!selection) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [selection, onClose])

  if (!selection) return null

  return (
    <div
      className="fixed inset-0 z-[55] flex justify-start"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-details-drawer-title"
    >
      <div
        className="fixed inset-0 bg-[#0B1120]/35 backdrop-blur-[1px] animate-hamoola-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-[560px] bg-white h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col animate-hamoola-drawer-start">
        {selection.kind === 'incoming' && (
          <IncomingDrawerContent
            item={selection.item}
            onClose={onClose}
            onAcceptSpecific={onAcceptSpecific}
            onDeclineSpecific={onDeclineSpecific}
            onOpenSubmitBid={onOpenSubmitBid}
            onOpenDispatchChoice={onOpenDispatchChoice}
          />
        )}

        {selection.kind === 'published' && (
          <PublishedDrawerContent
            item={selection.item}
            onClose={onClose}
            onOpenEditPublished={onOpenEditPublished}
            onPreliminarySelectOffer={onPreliminarySelectOffer}
            onWithdrawPreliminary={onWithdrawPreliminary}
            onOpenFinalConfirm={onOpenFinalConfirm}
            onOpenRejectConfirmation={onOpenRejectConfirmation}
          />
        )}

        {selection.kind === 'assigned' && (
          <AssignedDrawerContent
            op={selection.item}
            onClose={onClose}
            onCompleteEscrowReserve={onCompleteEscrowReserve}
            onOpenCancelAssignment={onOpenCancelAssignment}
            onOpenUnitChange={onOpenUnitChange}
          />
        )}
      </aside>
    </div>
  )
}

// ─── Incoming Drawer ──────────────────────────────────────────────────────────

const IncomingDrawerContent: React.FC<{
  item: IncomingRequestItem
  onClose: () => void
  onAcceptSpecific: (item: IncomingRequestItem) => void
  onDeclineSpecific: (item: IncomingRequestItem) => void
  onOpenSubmitBid: (item: IncomingRequestItem) => void
  onOpenDispatchChoice: (item: IncomingRequestItem) => void
}> = ({
  item,
  onClose,
  onAcceptSpecific,
  onDeclineSpecific,
  onOpenSubmitBid,
  onOpenDispatchChoice,
}) => (
  <>
    <header className="px-5 py-4 border-b border-[#E2E8F0] flex items-start justify-between gap-3 shrink-0">
      <div className="space-y-1.5 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span dir="ltr" className="px-2 py-0.5 rounded-md bg-[#0B1120] text-white font-mono text-xs font-extrabold tabular-nums">
            {item.id}
          </span>
          <TargetPathBadge path={item.path} />
          <IncomingStatusBadge status={item.status} />
        </div>
        <h3 id="order-details-drawer-title" className="text-base font-black text-[#0B1120] leading-snug">
          {item.cargoTitle}
        </h3>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="إغلاق التفاصيل"
        className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0B1120] hover:bg-[#F1F5F9] cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>
    </header>

    <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
      {/* Route */}
      <section className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-[#0B1120]">
            <Navigation className="w-4 h-4 text-[#D92D20]" />
            <span>المسار والمواعيد</span>
          </span>
          <span dir="ltr" className="font-mono font-bold text-[#475569] tabular-nums">
            {item.distanceKm} كم • {item.expectedDuration}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="bg-white rounded-lg border border-[#E2E8F0] p-2.5">
            <span className="text-[11px] font-bold text-[#64748B]">التحميل</span>
            <p className="font-extrabold text-[#0B1120] mt-0.5">{item.pickupCity}</p>
            <p className="text-[11px] text-[#475569]">{item.pickupAddress}</p>
          </div>
          <div className="bg-white rounded-lg border border-[#E2E8F0] p-2.5">
            <span className="text-[11px] font-bold text-[#64748B]">التفريغ</span>
            <p className="font-extrabold text-[#0B1120] mt-0.5">{item.dropoffCity}</p>
            <p className="text-[11px] text-[#475569]">{item.dropoffAddress}</p>
          </div>
        </div>
        <div className="flex items-center justify-between pt-1 text-[11px] text-[#475569] font-semibold">
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            التحميل: {item.loadingDate}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {item.deadlineLabel}
          </span>
        </div>
      </section>

      {/* Cargo & Financial */}
      <section className="rounded-xl border border-[#E2E8F0] p-4 space-y-2.5">
        <div className="inline-flex items-center gap-1.5 font-extrabold text-[#0B1120]">
          <Package className="w-4 h-4 text-[#1D4ED8]" />
          <span>بيانات الحمولة والتسعير</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="bg-[#F8FAFC] rounded-lg p-2.5">
            <span className="text-[#64748B] block">طالب الخدمة</span>
            <span className="font-extrabold text-[#0B1120] mt-0.5 block">{item.requesterName}</span>
          </div>
          <div className="bg-[#F8FAFC] rounded-lg p-2.5">
            <span className="text-[#64748B] block">
              {item.pricingMode === 'FixedPreSet' ? 'السعر المحدد' : 'الميزانية الاسترشادية'}
            </span>
            <span className="font-black text-[#0B1120] mt-0.5 block tabular-nums">
              {formatCurrencyAmount(item.priceAmount, item.currency)}
            </span>
          </div>
          <div className="bg-[#F8FAFC] rounded-lg p-2.5">
            <span className="text-[#64748B] block">المركبة المطلوبة</span>
            <span className="font-bold text-[#0B1120] mt-0.5 block">
              {item.vehicleType} ({item.bodyType})
            </span>
          </div>
          <div className="bg-[#F8FAFC] rounded-lg p-2.5">
            <span className="text-[#64748B] block">الوزن والكمية</span>
            <span className="font-bold text-[#0B1120] mt-0.5 block">
              {item.weightDisplay} • {item.quantityDisplay}
            </span>
          </div>
        </div>
        <div className="bg-[#F8FAFC] rounded-lg p-2.5 border border-[#E2E8F0]">
          <span className="text-[11px] font-bold text-[#64748B] block">الشروط وإثبات التسليم</span>
          <p className="font-semibold text-[#0B1120] mt-0.5">{item.termsSummary}</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {item.podRequirements.map((pod) => (
              <span
                key={pod}
                className="px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10px] font-bold text-[#334155]"
              >
                {pod}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Rejection Notice per Decision 027 */}
      {item.rejectionFeedback && (
        <section className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3.5 space-y-1">
          <span className="font-extrabold text-[#B91C1C] block">سبب رفض التأكيد النهائي</span>
          <p className="font-bold text-[#0B1120]">{item.rejectionFeedback.reasonLabel}</p>
          {item.rejectionFeedback.note && (
            <p className="text-[11px] text-[#475569]">{item.rejectionFeedback.note}</p>
          )}
        </section>
      )}

      {/* Office Submitted Bid or Competing Market Bids (AllOffices — no counter-offers) */}
      {item.path === 'AllOffices' && (
        <section className="rounded-xl border border-[#E2E8F0] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-[#0B1120]">عروض جميع المكاتب</span>
            <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
              {item.competingBidsCount} عروض
            </span>
          </div>

          {item.officeBid && (
            <div className="rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] p-2.5 flex items-center justify-between">
              <div>
                <span className="font-extrabold text-[#1E40AF] block">عرضنا المقدم</span>
                {item.officeBid.note && (
                  <span className="text-[11px] text-[#334155]">{item.officeBid.note}</span>
                )}
              </div>
              <span className="font-black text-[#0B1120] tabular-nums">
                {formatCurrencyAmount(item.officeBid.amount, item.officeBid.currency)}
              </span>
            </div>
          )}

          {item.competingBidsPreview && item.competingBidsPreview.length > 0 && (
            <div className="space-y-1.5">
              {item.competingBidsPreview.map((bid) => (
                <div
                  key={bid.id}
                  className={cn(
                    'rounded-lg border p-2.5 flex items-center justify-between gap-2',
                    bid.isOurBid ? 'bg-[#FFFBEB] border-[#FDE68A]' : 'bg-[#F8FAFC] border-[#E2E8F0]'
                  )}
                >
                  <div>
                    <span className="font-bold text-[#0B1120] block">{bid.bidderLabel}</span>
                    <span className="text-[10px] text-[#64748B]">
                      {bid.submittedAt} • {bid.statusLabel}
                    </span>
                  </div>
                  <span className="font-black text-[#0B1120] tabular-nums">
                    {formatCurrencyAmount(bid.amount, bid.currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>

    <footer className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-end gap-2 shrink-0">
      {item.path === 'SpecificOffice' && item.status === 'AwaitingOfficeResponse' && (
        <>
          <button
            type="button"
            onClick={() => onDeclineSpecific(item)}
            className="min-h-[40px] px-4 rounded-xl border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#D92D20] text-xs font-bold cursor-pointer"
          >
            اعتذار
          </button>
          <button
            type="button"
            onClick={() => onAcceptSpecific(item)}
            className="min-h-[40px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>قبول الطلب</span>
          </button>
        </>
      )}

      {item.path === 'AllOffices' && item.status === 'OpenForBids' && (
        <button
          type="button"
          onClick={() => onOpenSubmitBid(item)}
          className="min-h-[40px] px-4 rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span>تقديم عرض سعر</span>
        </button>
      )}

      {item.status === 'Agreed' && !item.dispatchCompletedTo && (
        <button
          type="button"
          onClick={() => onOpenDispatchChoice(item)}
          className="min-h-[40px] px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Truck className="w-4 h-4" />
          <span>تجهيز الإسناد والتنفيذ</span>
        </button>
      )}

      <button
        type="button"
        onClick={onClose}
        className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0B1120] cursor-pointer"
      >
        إغلاق
      </button>
    </footer>
  </>
)

// ─── Published Drawer ─────────────────────────────────────────────────────────

const PublishedDrawerContent: React.FC<{
  item: PublishedDriverRequestItem
  onClose: () => void
  onOpenEditPublished: (item: PublishedDriverRequestItem) => void
  onPreliminarySelectOffer: (item: PublishedDriverRequestItem, offer: PublishedDriverBid) => void
  onWithdrawPreliminary: (item: PublishedDriverRequestItem) => void
  onOpenFinalConfirm: (item: PublishedDriverRequestItem, offer?: PublishedDriverBid) => void
  onOpenRejectConfirmation: (item: PublishedDriverRequestItem, offer?: PublishedDriverBid) => void
}> = ({
  item,
  onClose,
  onOpenEditPublished,
  onPreliminarySelectOffer,
  onWithdrawPreliminary,
  onOpenFinalConfirm,
  onOpenRejectConfirmation,
}) => {
  const editCheck = canEditPublishedRequest(item)
  const prelimOffer = item.offers.find((o) => o.status === 'UnderAgreementReview')

  return (
    <>
      <header className="px-5 py-4 border-b border-[#E2E8F0] flex items-start justify-between gap-3 shrink-0">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span dir="ltr" className="px-2 py-0.5 rounded-md bg-[#0B1120] text-white font-mono text-xs font-extrabold tabular-nums">
              {item.id}
            </span>
            <TargetPathBadge path={item.targetPath} />
            <PublishedStatusBadge status={item.status} />
          </div>
          <h3 id="order-details-drawer-title" className="text-base font-black text-[#0B1120] leading-snug">
            {item.cargoTitle}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق التفاصيل"
          className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0B1120] hover:bg-[#F1F5F9] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
        {/* Driver Re-response Warning */}
        {item.requiresDriverReResponse && (
          <div className="rounded-xl bg-[#FFFBEB] border border-[#FCD34D] p-3.5 text-[#92400E] font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#D97706]" />
            <span>مطلوب إعادة استجابة السائق على الشروط المحدّثة.</span>
          </div>
        )}

        {/* Current Terms */}
        <section className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-[#0B1120]">الشروط الحالية (النسخة v{item.version})</span>
            <span className="font-black text-[#0B1120] tabular-nums">
              {formatCurrencyAmount(item.budgetAmount, item.currency)}
            </span>
          </div>
          <div className="flex items-center gap-2 font-bold text-[#0B1120]">
            <span>{item.pickupCity}</span>
            <ArrowLeft className="w-3.5 h-3.5 text-[#D92D20]" />
            <span>{item.dropoffCity}</span>
            <span className="text-[#64748B] font-semibold">• التحميل: {item.loadingDate}</span>
          </div>
          <p className="text-[11px] font-semibold text-[#334155] bg-white rounded-lg border border-[#E2E8F0] p-2.5">
            {item.handlingTerms}
          </p>
        </section>

        {/* Rejection Feedback if present */}
        {item.rejectionFeedback && (
          <section className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3.5 space-y-1">
            <span className="font-extrabold text-[#B91C1C] block">تم رفض التأكيد النهائي</span>
            <p className="font-bold text-[#0B1120]">{item.rejectionFeedback.reasonLabel}</p>
            {item.rejectionFeedback.note && (
              <p className="text-[11px] text-[#475569]">{item.rejectionFeedback.note}</p>
            )}
          </section>
        )}

        {/* SpecificDriver Response Block */}
        {item.targetPath === 'SpecificDriver' && item.targetDriver && (
          <section className="rounded-xl border border-[#E2E8F0] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-[#0B1120]">{item.targetDriver.name}</span>
                {item.targetDriver.isEndorsed && (
                  <span className="px-2 py-0.5 rounded bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] text-[10px] font-bold">
                    مزكّى
                  </span>
                )}
              </div>
              <span className="text-[11px] font-bold text-[#64748B]">{item.deadlineLabel}</span>
            </div>
            <div className="text-[11px] text-[#475569]">
              {item.targetDriver.vehicleType} •{' '}
              <span dir="ltr" className="font-mono">
                {item.targetDriver.plateNumber}
              </span>
            </div>

            {item.status === 'PendingFinalConfirmation' && (
              <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenFinalConfirm(item)}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تأكيد الاتفاق النهائي</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenRejectConfirmation(item)}
                  className="min-h-[38px] px-3.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#D92D20] font-bold cursor-pointer"
                >
                  رفض التأكيد
                </button>
              </div>
            )}
          </section>
        )}

        {/* AllDrivers Offers Comparison Block */}
        {item.targetPath === 'AllDrivers' && (
          <section className="rounded-xl border border-[#E2E8F0] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-[#0B1120]">عروض السائقين</span>
              <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                {item.offers.length} عروض
              </span>
            </div>

            <div className="space-y-2.5">
              {item.offers.map((offer) => {
                const statusInfo = OFFER_STATUS_LABELS[offer.status]
                const isPrelim = offer.status === 'UnderAgreementReview'
                const canSelectPrelim =
                  offer.status === 'Submitted' &&
                  item.status !== 'Agreed' &&
                  !prelimOffer

                return (
                  <div
                    key={offer.id}
                    className={cn(
                      'rounded-xl border p-3 space-y-2',
                      isPrelim
                        ? 'bg-[#FFFBEB]/60 border-[#FCD34D]'
                        : offer.status === 'ExpiredDueToRequestModification'
                          ? 'bg-[#F8FAFC] border-[#E2E8F0] opacity-80'
                          : 'bg-white border-[#E2E8F0]'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-extrabold text-[#0B1120]">{offer.driverName}</span>
                          {offer.isEndorsed && (
                            <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] text-[10px] font-bold">
                              مزكّى
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#64748B]">
                          {offer.vehicleType} •{' '}
                          <span dir="ltr" className="font-mono">
                            {offer.plateNumber}
                          </span>
                        </p>
                      </div>

                      <div className="text-left">
                        <span className="font-black text-sm text-[#0B1120] tabular-nums block">
                          {formatCurrencyAmount(offer.amount, offer.currency)}
                        </span>
                        <span
                          className={cn(
                            'inline-block mt-1 px-2 py-0.5 rounded-full border text-[10px] font-bold',
                            statusInfo.cls
                          )}
                        >
                          {statusInfo.label}
                        </span>
                      </div>
                    </div>

                    {offer.note && <p className="text-[11px] text-[#475569]">{offer.note}</p>}

                    {offer.rejectionFeedback && (
                      <p className="text-[11px] text-[#B91C1C] font-semibold">
                        السبب: {offer.rejectionFeedback.reasonLabel}
                        {offer.rejectionFeedback.note ? ` — ${offer.rejectionFeedback.note}` : ''}
                      </p>
                    )}

                    {/* Action buttons strictly matching Decisions 031 & 032 */}
                    {canSelectPrelim && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => onPreliminarySelectOffer(item, offer)}
                          className="min-h-[34px] px-3 rounded-lg bg-[#0B1120] hover:bg-[#1E293B] text-white text-[11px] font-bold cursor-pointer"
                        >
                          اختيار مبدئي للمراجعة
                        </button>
                      </div>
                    )}

                    {isPrelim && (
                      <div className="pt-2 border-t border-[#FDE68A] flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenFinalConfirm(item, offer)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تأكيد الاتفاق النهائي</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenRejectConfirmation(item, offer)}
                          className="min-h-[36px] px-3 rounded-lg border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#D92D20] text-[11px] font-bold cursor-pointer"
                        >
                          رفض التأكيد
                        </button>
                        <button
                          type="button"
                          onClick={() => onWithdrawPreliminary(item)}
                          className="min-h-[36px] px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#334155] text-[11px] font-bold cursor-pointer"
                        >
                          تراجع عن الاختيار
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* Edit History Log */}
        <section className="rounded-xl border border-[#E2E8F0] p-4 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 font-extrabold text-[#0B1120]">
            <History className="w-4 h-4 text-[#1D4ED8]" />
            <span>تاريخ التعديلات</span>
          </div>

          {item.editHistory.length === 0 ? (
            <p className="text-[11px] text-[#64748B]">لم يتم تعديل هذا الطلب بعد نشره.</p>
          ) : (
            <div className="space-y-2">
              {item.editHistory.map((entry) => (
                <div key={entry.id} className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span dir="ltr" className="font-mono font-bold text-[#0B1120]">
                      v{entry.version}
                    </span>
                    <span className="text-[#64748B]">{entry.editedAt}</span>
                  </div>
                  {entry.changedFields.map((cf, idx) => (
                    <div key={idx} className="text-[11px] text-[#334155]">
                      <span className="font-bold">{cf.fieldLabel}:</span> {cf.beforeValue} ←{' '}
                      <span className="font-bold text-[#0B1120]">{cf.afterValue}</span>
                    </div>
                  ))}
                  <p className="text-[11px] font-semibold text-[#B45309]">{entry.impactSummary}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <footer className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2 shrink-0">
        {editCheck.allowed ? (
          <button
            type="button"
            onClick={() => onOpenEditPublished(item)}
            className="min-h-[40px] px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            <span>تعديل الطلب</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#64748B]">
            <Lock className="w-3.5 h-3.5" />
            <span>{editCheck.reason}</span>
          </span>
        )}

        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0B1120] cursor-pointer"
        >
          إغلاق
        </button>
      </footer>
    </>
  )
}

// ─── Assigned Operation Drawer ────────────────────────────────────────────────

const AssignedDrawerContent: React.FC<{
  op: AssignedOperationItem
  onClose: () => void
  onCompleteEscrowReserve: (op: AssignedOperationItem) => void
  onOpenCancelAssignment: (op: AssignedOperationItem) => void
  onOpenUnitChange: (op: AssignedOperationItem) => void
}> = ({
  op,
  onClose,
  onCompleteEscrowReserve,
  onOpenCancelAssignment,
  onOpenUnitChange,
}) => {
  const isPrePickup = op.executionStatus === 'AwaitingPickup'
  const isCancelledOrDone =
    op.executionStatus === 'CancelledPrePickup' || op.executionStatus === 'Completed'

  return (
    <>
      <header className="px-5 py-4 border-b border-[#E2E8F0] flex items-start justify-between gap-3 shrink-0">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span dir="ltr" className="px-2 py-0.5 rounded-md bg-[#0B1120] text-white font-mono text-xs font-extrabold tabular-nums">
              {op.id}
            </span>
            <DriverKindBadge kind={op.driverKind} />
            <ExecutionStatusBadge status={op.executionStatus} />
          </div>
          <h3 id="order-details-drawer-title" className="text-base font-black text-[#0B1120] leading-snug">
            {op.cargoTitle}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق التفاصيل"
          className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#0B1120] hover:bg-[#F1F5F9] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
        {/* Driver & Vehicle */}
        <section className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-[#0B1120]">
              <UserCheck className="w-4 h-4 text-[#1D4ED8]" />
              <span>السائق والمركبة</span>
            </span>
            <span className="text-[11px] font-bold text-[#64748B]">{op.sourcePathLabel}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="bg-white rounded-lg border border-[#E2E8F0] p-2.5 space-y-0.5">
              <span className="text-[10px] font-bold text-[#64748B]">السائق</span>
              <p className="font-extrabold text-[#0B1120]">{op.driver.name}</p>
              <p className="text-[11px] text-[#475569]">{op.driver.accountBadgeLabel}</p>
            </div>

            <div className="bg-white rounded-lg border border-[#E2E8F0] p-2.5 space-y-0.5">
              <span className="text-[10px] font-bold text-[#64748B]">المركبة / القاطرة والمقطورة</span>
              <p className="font-extrabold text-[#0B1120]">{op.vehicle.label}</p>
              <p dir="ltr" className="text-[11px] font-mono text-[#475569]">
                {op.vehicle.plateNumber}
                {op.vehicle.trailerPlateNumber ? ` + ${op.vehicle.trailerPlateNumber}` : ''}
              </p>
            </div>
          </div>
        </section>

        {/* FIN-SEQ-01 Financial Escrow Section */}
        <section className="rounded-xl border border-[#E2E8F0] p-4 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 font-extrabold text-[#0B1120]">
            <Wallet className="w-4 h-4 text-[#059669]" />
            <span>الضمان والتسوية المالية (FIN-SEQ-01)</span>
          </div>

          {op.driverKind === 'InternalDriver' ? (
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-[#475569] font-semibold">
              سائق تابع للمنشأة — مستبعد من نظام المحافظ والحجز المالي في V1.
            </div>
          ) : op.escrowStatus ? (
            <div
              className={cn(
                'rounded-lg border p-3 space-y-2',
                op.escrowStatus.isFullyReserved
                  ? 'bg-[#ECFDF5] border-[#A7F3D0]'
                  : 'bg-[#FEF2F2] border-[#FECACA]'
              )}
            >
              <div className="flex items-center justify-between font-bold">
                <span>الحجز المطلوب (100%)</span>
                <span className="tabular-nums">
                  {formatCurrencyAmount(op.escrowStatus.reservedAmount, op.escrowStatus.currency)} /{' '}
                  {formatCurrencyAmount(op.escrowStatus.requiredAmount, op.escrowStatus.currency)}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-[#334155]">
                {op.escrowStatus.payoutScheduleLabel}
              </p>
              {!op.escrowStatus.isFullyReserved && isPrePickup && (
                <button
                  type="button"
                  onClick={() => onCompleteEscrowReserve(op)}
                  className="min-h-[34px] px-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>إكمال حجز 100% الآن</span>
                </button>
              )}
            </div>
          ) : null}
        </section>

        {/* OPR-TRK-01 Unit Change Request Status */}
        {op.unitChangeRequest && (
          <section className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3.5 space-y-1">
            <span className="font-extrabold text-[#1D4ED8] block">
              طلب تغيير وحدة قيد المتابعة ({op.unitChangeRequest.id})
            </span>
            <p className="font-bold text-[#0B1120]">
              {op.unitChangeRequest.requestedUnitLabel} ({op.unitChangeRequest.requestedPlate})
            </p>
            <p className="text-[11px] text-[#334155]">السبب: {op.unitChangeRequest.reason}</p>
          </section>
        )}

        {/* Cancellation Note */}
        {op.cancellationReason && (
          <section className="rounded-xl bg-[#F1F5F9] border border-[#CBD5E1] p-3.5 space-y-1">
            <span className="font-extrabold text-[#0B1120] block">تم إلغاء الإسناد قبل الاستلام</span>
            <p className="text-[11px] text-[#475569]">{op.cancellationReason}</p>
          </section>
        )}

        {/* Execution & Tracking Notice (No fake live GPS) */}
        <section className="rounded-xl border border-[#E2E8F0] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-extrabold text-[#0B1120]">سجل التشغيل</span>
            <span className="text-[11px] font-semibold text-[#64748B]">{op.trackingStatusLabel}</span>
          </div>
          <div className="space-y-1.5">
            {op.timeline.map((t) => (
              <div key={t.id} className="flex items-start justify-between gap-2 bg-[#F8FAFC] rounded-lg p-2.5">
                <span className="font-semibold text-[#0B1120]">{t.title}</span>
                <span className="text-[10px] text-[#64748B] shrink-0">{t.time}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <footer className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-end gap-2 shrink-0">
        {isPrePickup && (
          <button
            type="button"
            onClick={() => onOpenCancelAssignment(op)}
            className="min-h-[40px] px-3.5 rounded-xl border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#D92D20] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Ban className="w-4 h-4" />
            <span>إلغاء الإسناد</span>
          </button>
        )}

        {!isCancelledOrDone && !op.unitChangeRequest && (
          <button
            type="button"
            onClick={() => onOpenUnitChange(op)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{isPrePickup ? 'تغيير القاطرة/المقطورة' : 'طلب تغيير طارئ'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0B1120] cursor-pointer"
        >
          إغلاق
        </button>
      </footer>
    </>
  )
}
