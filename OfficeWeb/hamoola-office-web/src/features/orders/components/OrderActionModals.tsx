import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Edit3,
  PlusCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  Truck,
  UserCheck,
  X,
} from 'lucide-react'
import {
  APPROVED_REJECTION_REASONS,
  type AssignedOperationItem,
  type FacilityInternalDriver,
  type FacilityManagedVehicle,
  type FinalAgreementRejectionReasonCode,
  type IncomingRequestItem,
  type PublishedDriverBid,
  type PublishedDriverRequestItem,
} from '../types/order.types'
import { formatCurrencyAmount } from './OrderBadges'
import { cn } from '../../../shared/utils/cn'

interface ModalShellProps {
  title: string
  subtitle?: string
  onClose: () => void
  children: React.ReactNode
  maxWidthCls?: string
}

const ModalShell: React.FC<ModalShellProps> = ({
  title,
  subtitle,
  onClose,
  children,
  maxWidthCls = 'max-w-lg',
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#0B1120]/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          'w-full bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]',
          maxWidthCls
        )}
      >
        <header className="px-5 py-4 border-b border-[#E2E8F0] flex items-start justify-between gap-3 bg-white shrink-0">
          <div>
            <h3 className="text-base font-black text-[#0B1120]">{title}</h3>
            {subtitle && (
              <p dir="ltr" className="text-xs font-mono text-[#64748B] mt-0.5 text-right">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#0B1120] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="p-5 overflow-y-auto space-y-4">{children}</div>
      </div>
    </div>
  )
}

// ─── 1. SpecificOffice Accept / Decline Confirmation Modal ───────────────────

export const SpecificResponseModal: React.FC<{
  item: IncomingRequestItem
  mode: 'accept' | 'decline'
  onClose: () => void
  onConfirm: (item: IncomingRequestItem, mode: 'accept' | 'decline', reasonNote?: string) => void
}> = ({ item, mode, onClose, onConfirm }) => {
  const [note, setNote] = useState('')
  const isAccept = mode === 'accept'

  return (
    <ModalShell
      title={isAccept ? 'تأكيد قبول الطلب الموجه' : 'تأكيد الاعتذار عن الطلب'}
      subtitle={`${item.id} • ${item.cargoTitle}`}
      onClose={onClose}
    >
      <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 text-xs space-y-1.5">
        <div className="flex justify-between">
          <span className="text-[#64748B] font-semibold">السعر المحدد</span>
          <span className="font-black text-[#0B1120] tabular-nums">
            {formatCurrencyAmount(item.priceAmount, item.currency)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#64748B] font-semibold">المسار</span>
          <span className="font-bold text-[#0B1120]">
            {item.pickupCity} ← {item.dropoffCity}
          </span>
        </div>
      </div>

      {!isAccept && (
        <div>
          <label className="block text-xs font-bold text-[#0B1120] mb-1.5">
            سبب الاعتذار (اختياري)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="مثال: عدم توفر شاحنة مناسبة في الموعد المحدد"
            className="w-full rounded-xl border border-[#CBD5E1] p-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          />
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0B1120] hover:bg-[#F8FAFC] cursor-pointer"
        >
          إلغاء
        </button>
        <button
          type="button"
          onClick={() => onConfirm(item, mode, note.trim() || undefined)}
          className={cn(
            'min-h-[40px] px-4 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer',
            isAccept ? 'bg-[#059669] hover:bg-[#047857]' : 'bg-[#D92D20] hover:bg-[#B91C1C]'
          )}
        >
          {isAccept ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
          <span>{isAccept ? 'تأكيد القبول' : 'تأكيد الاعتذار'}</span>
        </button>
      </div>
    </ModalShell>
  )
}

// ─── 2. AllOffices Submit Bid Modal (Single Price Offer — Decision 005) ─────

export const SubmitOfficeBidModal: React.FC<{
  item: IncomingRequestItem
  onClose: () => void
  onSubmit: (item: IncomingRequestItem, amount: number, note: string) => void
}> = ({ item, onClose, onSubmit }) => {
  const [amount, setAmount] = useState<string>(String(item.priceAmount))
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const num = Number(amount)
    if (!Number.isFinite(num) || num <= 0) {
      setError('أدخل مبلغاً صحيحاً أكبر من صفر.')
      return
    }
    onSubmit(item, num, note.trim())
  }

  return (
    <ModalShell
      title="تقديم عرض سعر"
      subtitle={`${item.id} • ${item.cargoTitle}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-xs flex items-center justify-between">
          <span className="font-semibold text-[#64748B]">الميزانية الاسترشادية</span>
          <span className="font-black text-[#0B1120] tabular-nums">
            {formatCurrencyAmount(item.priceAmount, item.currency)}
          </span>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1120] mb-1.5">
            قيمة العرض ({item.currency})
          </label>
          <input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              setError(null)
            }}
            className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] px-3 text-sm font-black text-[#0B1120] tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1120] mb-1.5">
            ملاحظة التنفيذ (اختياري)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="مثال: توفر الشاحنة وجاهزية التحميل في الموعد"
            className="w-full rounded-xl border border-[#CBD5E1] p-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          />
        </div>

        {error && (
          <p className="text-xs font-bold text-[#D92D20]">{error}</p>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0B1120] hover:bg-[#F8FAFC] cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="min-h-[40px] px-4 rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>إرسال العرض</span>
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

// ─── 3. Final Agreement Confirmation Modal (Decision 031) ─────────────────────

export const FinalAgreementConfirmModal: React.FC<{
  request: PublishedDriverRequestItem
  offer?: PublishedDriverBid
  onClose: () => void
  onConfirm: (request: PublishedDriverRequestItem, offer?: PublishedDriverBid) => void
}> = ({ request, offer, onClose, onConfirm }) => {
  const driverName = offer ? offer.driverName : request.targetDriver?.name || 'السائق المحدد'
  const vehicleLabel = offer
    ? `${offer.vehicleType} (${offer.plateNumber})`
    : `${request.targetDriver?.vehicleType || request.vehicleType} (${request.targetDriver?.plateNumber || ''})`
  const agreedAmount = offer ? offer.amount : request.budgetAmount
  const currency = offer ? offer.currency : request.currency

  return (
    <ModalShell
      title="تأكيد الاتفاق النهائي"
      subtitle={`${request.id} • ${request.cargoTitle}`}
      onClose={onClose}
    >
      <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] p-3.5 text-xs space-y-2">
        <div className="flex justify-between">
          <span className="text-[#065F46] font-semibold">السائق</span>
          <span className="font-black text-[#0B1120]">{driverName}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#065F46] font-semibold">المركبة</span>
          <span className="font-bold text-[#0B1120]">{vehicleLabel}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#065F46] font-semibold">الأجرة النهائية</span>
          <span className="font-black text-[#047857] tabular-nums">
            {formatCurrencyAmount(agreedAmount, currency)}
          </span>
        </div>
      </div>

      <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-3 text-xs text-[#92400E] font-semibold flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
        <span>عند التأكيد يُبرم الاتفاق وتُغلق العروض الأخرى وتنتقل العملية لقائمة الإسناد.</span>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0B1120] hover:bg-[#F8FAFC] cursor-pointer"
        >
          تراجع
        </button>
        <button
          type="button"
          onClick={() => onConfirm(request, offer)}
          className="min-h-[40px] px-4 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>تأكيد الاتفاق النهائي</span>
        </button>
      </div>
    </ModalShell>
  )
}

// ─── 4. Reject Final Agreement Confirmation Modal (Decision 033 — 6 Approved Reasons) ──

export const RejectConfirmationModal: React.FC<{
  request: PublishedDriverRequestItem
  offer?: PublishedDriverBid
  onClose: () => void
  onSubmitReject: (
    request: PublishedDriverRequestItem,
    reasonCode: FinalAgreementRejectionReasonCode,
    reasonLabel: string,
    note: string | undefined,
    offer?: PublishedDriverBid
  ) => void
}> = ({ request, offer, onClose, onSubmitReject }) => {
  const [selectedCode, setSelectedCode] = useState<FinalAgreementRejectionReasonCode | ''>('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const selectedReason = APPROVED_REJECTION_REASONS.find((r) => r.code === selectedCode)
  const isNoteRequired = Boolean(selectedReason?.requiresNote)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedReason) {
      setError('اختر سبب الرفض.')
      return
    }
    if (selectedReason.requiresNote && !note.trim()) {
      setError('الملاحظة إلزامية عند اختيار «سبب آخر».')
      return
    }
    onSubmitReject(request, selectedReason.code, selectedReason.label, note.trim() || undefined, offer)
  }

  return (
    <ModalShell
      title="رفض تأكيد الاتفاق النهائي"
      subtitle={`${request.id} • ${request.cargoTitle}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label className="block text-xs font-bold text-[#0B1120]">سبب الرفض</label>
          <div className="space-y-1.5">
            {APPROVED_REJECTION_REASONS.map((reason) => {
              const checked = selectedCode === reason.code
              return (
                <label
                  key={reason.code}
                  className={cn(
                    'flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors',
                    checked
                      ? 'border-[#D92D20] bg-[#FEF2F2]/60 text-[#0B1120]'
                      : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#334155]'
                  )}
                >
                  <input
                    type="radio"
                    name="rejection_reason"
                    value={reason.code}
                    checked={checked}
                    onChange={() => {
                      setSelectedCode(reason.code)
                      setError(null)
                    }}
                    className="accent-[#D92D20]"
                  />
                  <span>{reason.label}</span>
                </label>
              )
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1120] mb-1.5">
            {isNoteRequired ? 'ملاحظة توضيحية (إلزامية)' : 'ملاحظة توضيحية (اختياري)'}
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => {
              setNote(e.target.value)
              setError(null)
            }}
            placeholder={isNoteRequired ? 'اكتب سبب الرفض...' : 'توضيح مختصر يظهر للسائق...'}
            className="w-full rounded-xl border border-[#CBD5E1] p-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          />
        </div>

        {error && <p className="text-xs font-bold text-[#D92D20]">{error}</p>}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0B1120] hover:bg-[#F8FAFC] cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="min-h-[40px] px-4 rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>تأكيد الرفض</span>
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

// ─── 5. Edit Published Request Modal (Decision 034 Section 5) ───────────────

export const EditPublishedRequestModal: React.FC<{
  item: PublishedDriverRequestItem
  onClose: () => void
  onSaveEdit: (
    item: PublishedDriverRequestItem,
    updates: {
      budgetAmount: number
      loadingDate: string
      handlingTerms: string
      notes: string
    }
  ) => void
}> = ({ item, onClose, onSaveEdit }) => {
  const [budgetAmount, setBudgetAmount] = useState<string>(String(item.budgetAmount))
  const [loadingDate, setLoadingDate] = useState<string>(item.loadingDate)
  const [handlingTerms, setHandlingTerms] = useState<string>(item.handlingTerms)
  const [notes, setNotes] = useState<string>(item.notes || '')
  const [error, setError] = useState<string | null>(null)

  const hasResponsesOrOffers =
    item.offers.some((o) => o.status === 'Submitted') || item.specificDriverResponse === 'Accepted'

  const willAffectBudgetOrTerms =
    Number(budgetAmount) !== item.budgetAmount ||
    loadingDate !== item.loadingDate ||
    handlingTerms.trim() !== item.handlingTerms.trim()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const num = Number(budgetAmount)
    if (!Number.isFinite(num) || num <= 0) {
      setError('أدخل ميزانية/سعراً صحيحاً.')
      return
    }
    if (!loadingDate) {
      setError('حدد تاريخ التحميل.')
      return
    }
    onSaveEdit(item, {
      budgetAmount: num,
      loadingDate,
      handlingTerms: handlingTerms.trim(),
      notes: notes.trim(),
    })
  }

  return (
    <ModalShell
      title="تعديل الطلب المنشور"
      subtitle={`${item.id} • v${item.version}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {hasResponsesOrOffers && willAffectBudgetOrTerms && (
          <div className="rounded-xl bg-[#FFFBEB] border border-[#FCD34D] p-3 text-xs text-[#92400E] font-semibold flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
            <span>
              {item.targetPath === 'SpecificDriver'
                ? 'تعديل السعر أو الشروط يبطل القبول السابق ويتطلب إعادة استجابة السائق.'
                : 'تعديل السعر أو الشروط ينهي صلاحية العروض السابقة ويتطلب عروضاً جديدة.'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#0B1120] mb-1">
              {item.pricingMode === 'FixedPreSet'
                ? `السعر المحدد (${item.currency})`
                : `الميزانية الاسترشادية (${item.currency})`}
            </label>
            <input
              type="number"
              min={1}
              value={budgetAmount}
              onChange={(e) => {
                setBudgetAmount(e.target.value)
                setError(null)
              }}
              className="w-full min-h-[40px] rounded-xl border border-[#CBD5E1] px-3 text-xs font-bold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B1120] mb-1">تاريخ التحميل</label>
            <input
              type="date"
              value={loadingDate}
              onChange={(e) => setLoadingDate(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#CBD5E1] px-3 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1120] mb-1">الشروط المؤثرة</label>
          <textarea
            rows={2}
            value={handlingTerms}
            onChange={(e) => setHandlingTerms(e.target.value)}
            className="w-full rounded-xl border border-[#CBD5E1] p-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1120] mb-1">ملاحظات إضافية</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full min-h-[40px] rounded-xl border border-[#CBD5E1] px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          />
        </div>

        {error && <p className="text-xs font-bold text-[#D92D20]">{error}</p>}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0B1120] hover:bg-[#F8FAFC] cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="min-h-[40px] px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            <span>حفظ التعديل</span>
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

// ─── 6. Dispatch Choice & Direct Internal Driver Assignment Modal ────────────

export const DispatchChoiceAndInternalModal: React.FC<{
  incoming: IncomingRequestItem
  internalDrivers: FacilityInternalDriver[]
  managedVehicles: FacilityManagedVehicle[]
  onClose: () => void
  onPublishToIndependentDrivers: (
    incoming: IncomingRequestItem,
    path: 'AllDrivers' | 'SpecificDriver'
  ) => void
  onDirectAssignInternal: (
    incoming: IncomingRequestItem,
    driver: FacilityInternalDriver,
    vehicle: FacilityManagedVehicle
  ) => void
}> = ({
  incoming,
  internalDrivers,
  managedVehicles,
  onClose,
  onPublishToIndependentDrivers,
  onDirectAssignInternal,
}) => {
  const [mode, setMode] = useState<'internal' | 'independent'>('internal')
  const [selectedDriverId, setSelectedDriverId] = useState(internalDrivers[0]?.id || '')
  const [selectedVehicleId, setSelectedVehicleId] = useState(managedVehicles[0]?.id || '')
  const [indPath, setIndPath] = useState<'AllDrivers' | 'SpecificDriver'>('AllDrivers')

  const chosenDriver = internalDrivers.find((d) => d.id === selectedDriverId)
  const chosenVehicle = managedVehicles.find((v) => v.id === selectedVehicleId)

  return (
    <ModalShell
      title="تجهيز الإسناد والتنفيذ"
      subtitle={`${incoming.id} • ${incoming.cargoTitle}`}
      onClose={onClose}
    >
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setMode('internal')}
          className={cn(
            'min-h-[44px] p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer',
            mode === 'internal'
              ? 'border-[#0B1120] bg-[#0B1120] text-white'
              : 'border-[#E2E8F0] bg-white text-[#334155]'
          )}
        >
          <UserCheck className="w-4 h-4" />
          <span>سائق تابع للمنشأة</span>
        </button>

        <button
          type="button"
          onClick={() => setMode('independent')}
          className={cn(
            'min-h-[44px] p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer',
            mode === 'independent'
              ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
              : 'border-[#E2E8F0] bg-white text-[#334155]'
          )}
        >
          <Truck className="w-4 h-4" />
          <span>سائقون مستقلون</span>
        </button>
      </div>

      {mode === 'internal' ? (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-[#0B1120] mb-1">
              السائق التابع (سجل داخلي)
            </label>
            <select
              value={selectedDriverId}
              onChange={(e) => setSelectedDriverId(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-bold"
            >
              {internalDrivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} — {d.licenseCategory}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0B1120] mb-1">
              المركبة من أسطول المنشأة
            </label>
            <select
              value={selectedVehicleId}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs font-bold"
            >
              {managedVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.plateNumber}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0B1120] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={!chosenDriver || !chosenVehicle}
              onClick={() => {
                if (chosenDriver && chosenVehicle) {
                  onDirectAssignInternal(incoming, chosenDriver, chosenVehicle)
                }
              }}
              className="min-h-[40px] px-4 rounded-xl bg-[#0B1120] hover:bg-[#1E293B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              تأكيد الإسناد المباشر
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 p-2.5 rounded-xl border border-[#E2E8F0] text-xs font-bold cursor-pointer">
              <input
                type="radio"
                name="ind_dispatch_path"
                checked={indPath === 'AllDrivers'}
                onChange={() => setIndPath('AllDrivers')}
              />
              <span>نشر لجميع السائقين المستقلين</span>
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border border-[#E2E8F0] text-xs font-bold cursor-pointer">
              <input
                type="radio"
                name="ind_dispatch_path"
                checked={indPath === 'SpecificDriver'}
                onChange={() => setIndPath('SpecificDriver')}
              />
              <span>توجيه لسائق مستقل محدد</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0B1120] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => onPublishToIndependentDrivers(incoming, indPath)}
              className="min-h-[40px] px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold cursor-pointer"
            >
              نشر في طلباتنا المنشورة
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  )
}

// ─── 7. OPR-ASN-01 Pre-Pickup Cancel Assignment Modal ────────────────────────

export const CancelAssignmentModal: React.FC<{
  operation: AssignedOperationItem
  onClose: () => void
  onConfirmCancel: (operation: AssignedOperationItem, reason: string) => void
}> = ({ operation, onClose, onConfirmCancel }) => {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) {
      setError('أدخل سبب إلغاء الإسناد.')
      return
    }
    onConfirmCancel(operation, reason.trim())
  }

  return (
    <ModalShell
      title="إلغاء الإسناد قبل الاستلام"
      subtitle={`${operation.id} • ${operation.driver.name}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] p-3 text-xs font-semibold text-[#991B1B]">
          يُسمح بإلغاء الإسناد قبل استلام البضاعة فقط، مع إتاحة إسناد بديل أو إعادة النشر.
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1120] mb-1">سبب الإلغاء</label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              setError(null)
            }}
            placeholder="مثال: تعذر وصول السائق لموقع التحميل في الموعد"
            className="w-full rounded-xl border border-[#CBD5E1] p-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          />
        </div>

        {error && <p className="text-xs font-bold text-[#D92D20]">{error}</p>}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0B1120] cursor-pointer"
          >
            تراجع
          </button>
          <button
            type="submit"
            className="min-h-[40px] px-4 rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
          >
            تأكيد إلغاء الإسناد
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

// ─── 8. OPR-TRK-01 Unit Change Request Modal ─────────────────────────────────

export const UnitChangeRequestModal: React.FC<{
  operation: AssignedOperationItem
  onClose: () => void
  onSubmitChange: (
    operation: AssignedOperationItem,
    payload: { reason: string; requestedUnitLabel: string; requestedPlate: string }
  ) => void
}> = ({ operation, onClose, onSubmitChange }) => {
  const isPostPickup = operation.executionStatus !== 'AwaitingPickup'
  const [unitLabel, setUnitLabel] = useState('')
  const [plate, setPlate] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!unitLabel.trim() || !plate.trim() || !reason.trim()) {
      setError('أكمل بيانات الوحدة البديلة والسبب.')
      return
    }
    onSubmitChange(operation, {
      requestedUnitLabel: unitLabel.trim(),
      requestedPlate: plate.trim(),
      reason: reason.trim(),
    })
  }

  return (
    <ModalShell
      title={isPostPickup ? 'طلب تغيير طارئ للإدارة' : 'طلب تغيير قاطرة أو مقطورة'}
      subtitle={`${operation.id} • ${operation.vehicle.plateNumber}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-3 text-xs font-semibold text-[#1E40AF]">
          {isPostPickup
            ? 'بعد استلام البضاعة يخضع الاستبدال لإجراء طارئ تعتمده إدارة حمولة فقط.'
            : 'يُرسل الطلب للمنصة للتحقق من ملاءمة الوحدة البديلة واعتمادها.'}
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1120] mb-1">الوحدة البديلة</label>
          <input
            type="text"
            value={unitLabel}
            onChange={(e) => {
              setUnitLabel(e.target.value)
              setError(null)
            }}
            placeholder="مثال: مقطورة مسطحة بديلة 40 طن"
            className="w-full min-h-[40px] rounded-xl border border-[#CBD5E1] px-3 text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1120] mb-1">رقم اللوحة</label>
          <input
            type="text"
            value={plate}
            onChange={(e) => {
              setPlate(e.target.value)
              setError(null)
            }}
            placeholder="مثال: م ق 7710"
            className="w-full min-h-[40px] rounded-xl border border-[#CBD5E1] px-3 text-xs font-mono"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[#0B1120] mb-1">سبب الطلب</label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value)
              setError(null)
            }}
            placeholder="وضح سبب الاستبدال..."
            className="w-full rounded-xl border border-[#CBD5E1] p-2.5 text-xs"
          />
        </div>

        {error && <p className="text-xs font-bold text-[#D92D20]">{error}</p>}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0B1120] cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="min-h-[40px] px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إرسال الطلب</span>
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

// ─── 9. Lightweight Create Request Entry Preview Modal ───────────────────────

export const CreateRequestEntryModal: React.FC<{
  onClose: () => void
  onCreateSamplePreview: (targetPath: 'AllDrivers' | 'SpecificDriver') => void
}> = ({ onClose, onCreateSamplePreview }) => {
  const [targetPath, setTargetPath] = useState<'AllDrivers' | 'SpecificDriver'>('AllDrivers')

  return (
    <ModalShell
      title="إنشاء طلب نقل"
      subtitle="معاينة نقطة الدخول"
      onClose={onClose}
    >
      <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 text-xs text-[#475569] font-semibold">
        نموذج الإنشاء الموحد الكامل مخصص لمرحلة مستقلة لاحقة. اختر مسار النشر لإضافة طلب معاينة في «طلباتنا المنشورة».
      </div>

      <div className="space-y-2">
        <label className="flex items-center justify-between p-3 rounded-xl border border-[#E2E8F0] text-xs font-bold cursor-pointer hover:bg-[#F8FAFC]">
          <div className="flex items-center gap-2">
            <input
              type="radio"
              name="entry_target_path"
              checked={targetPath === 'AllDrivers'}
              onChange={() => setTargetPath('AllDrivers')}
              className="accent-[#D92D20]"
            />
            <span>جميع السائقين المستقلين</span>
          </div>
          <span className="text-[11px] text-[#64748B]">عروض متزامنة</span>
        </label>

        <label className="flex items-center justify-between p-3 rounded-xl border border-[#E2E8F0] text-xs font-bold cursor-pointer hover:bg-[#F8FAFC]">
          <div className="flex items-center gap-2">
            <input
              type="radio"
              name="entry_target_path"
              checked={targetPath === 'SpecificDriver'}
              onChange={() => setTargetPath('SpecificDriver')}
              className="accent-[#D92D20]"
            />
            <span>سائق مستقل محدد</span>
          </div>
          <span className="text-[11px] text-[#64748B]">قبول أو اعتذار • 24س</span>
        </label>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] px-4 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#0B1120] cursor-pointer"
        >
          إغلاق
        </button>
        <button
          type="button"
          onClick={() => onCreateSamplePreview(targetPath)}
          className="min-h-[40px] px-4 rounded-xl bg-[#D92D20] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          <span>إضافة طلب معاينة</span>
        </button>
      </div>
    </ModalShell>
  )
}
