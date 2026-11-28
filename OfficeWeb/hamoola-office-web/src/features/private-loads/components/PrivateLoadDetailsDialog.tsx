import React, { useEffect, useRef, useState } from 'react'
import { CalendarDays, FileSearch, FileText, Image as ImageIcon, MapPin, Package, X } from 'lucide-react'
import type { CargoLocationSnapshot } from '../../../domain/geo.types'
import type { CargoMediaItem, CargoPackagingType, CargoRecord, CargoThermalRequirement, CargoHandlingMethod } from '../../../domain/cargo.types'
import type { PublishedDriverRequestItem } from '../../orders/types/order.types'
import {
  formatCurrencyAmount,
  IncomingStatusBadge,
  PublishedStatusBadge,
  TargetPathBadge,
} from '../../orders/components/OrderBadges'
import { ErrorState, LoadingState } from '../../../shared/components/StateFeedback'
import { cn } from '../../../shared/utils/cn'
import type {
  IncomingPrivateLoadItem,
  PrivateLoadDetailsState,
  PrivateLoadIncomingResponseAction,
  PrivateLoadIncomingResponseAdapter,
  PrivateLoadIncomingResponseOutcome,
  PrivateLoadSelection,
} from '../types/privateLoads.types'

interface PrivateLoadDetailsDialogProps {
  selection: PrivateLoadSelection | null
  onClose: () => void
  detailsState?: PrivateLoadDetailsState
  onIncomingResponse?: PrivateLoadIncomingResponseAdapter
  onIncomingResponseApplied?: (
    itemId: string,
    action: PrivateLoadIncomingResponseAction,
    outcome: 'applied' | 'expired',
  ) => void
}

function DetailField({ label, children, className }: { label: string; children?: React.ReactNode; className?: string }) {
  if (
    children === undefined ||
    children === null ||
    children === '' ||
    (typeof children === 'string' && children.trim() === '')
  ) return null
  return (
    <div className={cn('min-w-0 border-b border-[#F1F5F9] pb-2 last:border-0 last:pb-0', className)}>
      <dt className="text-[10px] font-bold text-[#64748B]">{label}</dt>
      <dd className="mt-1 break-words text-xs font-semibold leading-relaxed text-[#0B1120]">{children}</dd>
    </div>
  )
}

function DetailGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 sm:p-4" aria-label={title}>
      <h3 className="mb-3 text-xs font-extrabold text-[#0B1120]">{title}</h3>
      {children}
    </section>
  )
}

function RouteDetails({ pickup, pickupAddress, dropoff, dropoffAddress }: {
  pickup: string
  pickupAddress: string
  dropoff: string
  dropoffAddress: string
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-lg border border-[#E2E8F0] bg-white p-3">
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#64748B]"><MapPin className="h-3.5 w-3.5" />نقطة التحميل</div>
        <p className="mt-1 text-xs font-extrabold text-[#0B1120]">{pickup}</p>
        <p className="mt-1 text-xs leading-relaxed text-[#475569]">{pickupAddress}</p>
      </div>
      <div className="rounded-lg border border-[#E2E8F0] bg-white p-3">
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#64748B]"><MapPin className="h-3.5 w-3.5" />نقطة التسليم</div>
        <p className="mt-1 text-xs font-extrabold text-[#0B1120]">{dropoff}</p>
        <p className="mt-1 text-xs leading-relaxed text-[#475569]">{dropoffAddress}</p>
      </div>
    </div>
  )
}

const packagingLabels: Record<CargoPackagingType, string> = {
  Bulk: 'سائب',
  Palletized: 'على طبليات',
  Cartons: 'كراتين',
  Bags: 'أكياس',
  Containers: 'حاويات',
  Other: 'نوع آخر',
}

const thermalLabels: Record<CargoThermalRequirement, string> = {
  Standard: 'عادي',
  Refrigerated: 'مبرد',
  Frozen: 'مجمّد',
  Perishable: 'قابل للتلف',
}

const handlingLabels: Record<CargoHandlingMethod, string> = {
  Manual: 'يدوي',
  Forklift: 'رافعة شوكية',
  Crane: 'رافعة',
  Pump: 'مضخة',
  Other: 'طريقة أخرى',
}

const dispatchStateLabels = {
  PendingOfficeResponse: 'بانتظار رد المكتب',
  AcceptedAwaitingOwnerConfirm: 'بانتظار تأكيد مالك الحمولة',
  DeclinedByOffice: 'اعتذر المكتب',
  Expired: 'انتهت المهلة',
} as const

function formatDate(value?: string): string | undefined {
  if (!value) return undefined
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('ar-SA', {
    calendar: 'gregory',
    dateStyle: 'medium',
    ...(value.includes('T') ? { timeStyle: 'short' as const } : {}),
  }).format(date)
}

function formatTimeout(minutes?: number): string | undefined {
  if (minutes === undefined || minutes <= 0) return undefined
  if (minutes % 60 === 0) return `${minutes / 60} ساعة`
  return `${minutes} دقيقة`
}

function formatWeight(cargo?: CargoRecord, fallback?: string): string | undefined {
  if (!cargo) return fallback
  const value = new Intl.NumberFormat('ar-SA', { maximumFractionDigits: 2 }).format(cargo.weightTons)
  return `${value} طن${cargo.isWeightEstimated ? ' (تقديري)' : ''}`
}

function formatQuantity(cargo?: CargoRecord, fallback?: string): string | undefined {
  if (!cargo) return fallback
  const value = new Intl.NumberFormat('ar-SA', { maximumFractionDigits: 2 }).format(cargo.quantity)
  return `${value} ${cargo.quantityUnit}`.trim()
}

function LocationDetails({ title, location, fallbackCity, fallbackAddress }: {
  title: string
  location?: CargoLocationSnapshot
  fallbackCity?: string
  fallbackAddress?: string
}) {
  const city = location?.cityNameAr || fallbackCity
  const country = location?.countryNameAr
  const governorate = location?.governorateNameAr
  const address = location?.streetOrAreaDescription || fallbackAddress
  if (!country && !governorate && !city && !address) return null

  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
      <h4 className="text-[10px] font-bold text-[#64748B]">{title}</h4>
      <p className="mt-1 text-xs font-extrabold leading-relaxed text-[#0B1120]">
        {[country, governorate, city].filter(Boolean).join(' — ')}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-[#475569]">{address}</p>
    </div>
  )
}

function CargoAttachments({ attachments }: { attachments: CargoMediaItem[] }) {
  if (attachments.length === 0) return null

  return (
    <DetailGroup title="الصور والمرفقات">
      <div className="grid gap-3 sm:grid-cols-2">
        {attachments.map((attachment) => {
          const isImage = attachment.kind === 'cargo_photo' && attachment.mimeType.startsWith('image/')
          return (
            <article key={attachment.id} className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
              {isImage && attachment.previewUrl ? (
                <img
                  src={attachment.previewUrl}
                  alt={attachment.fileName}
                  className="h-36 w-full bg-[#F1F5F9] object-cover"
                />
              ) : (
                <div className="flex h-24 items-center justify-center bg-[#F8FAFC] text-[#64748B]">
                  {isImage ? <ImageIcon className="h-7 w-7" aria-hidden="true" /> : <FileText className="h-7 w-7" aria-hidden="true" />}
                </div>
              )}
              <div className="flex items-start justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="break-all text-xs font-bold text-[#0B1120]">{attachment.fileName}</p>
                  <p className="mt-1 text-[10px] text-[#64748B]">{attachment.mimeType}</p>
                </div>
                {!isImage && attachment.previewUrl && (
                  <a
                    href={attachment.previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 text-[11px] font-bold text-[#1D4ED8] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
                  >
                    فتح المرفق
                  </a>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </DetailGroup>
  )
}

interface IncomingResponseConfirmationProps {
  action: PrivateLoadIncomingResponseAction
  item: IncomingPrivateLoadItem
  submitting: boolean
  error?: string
  onCancel: () => void
  onConfirm: () => void
}

function IncomingResponseConfirmation({ action, item, submitting, error, onCancel, onConfirm }: IncomingResponseConfirmationProps) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const title = action === 'accept' ? 'تأكيد قبول التوجيه' : 'تأكيد الاعتذار عن التوجيه'
  const cargoTitle = item.details?.cargo?.cargoTitle || item.cargoTitle
  const amount = item.details?.dispatch?.fixedAmount ?? item.priceAmount
  const currency = item.details?.dispatch?.currency ?? item.currency

  useEffect(() => {
    cancelButtonRef.current?.focus()
  }, [])

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      if (!submitting) onCancel()
      return
    }

    if (event.key !== 'Tab') return
    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
    if (!focusable?.length) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
    event.stopPropagation()
  }

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0B1120]/45 p-4">
      <section
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="private-load-response-title"
        aria-describedby="private-load-response-description"
        className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl"
        onKeyDown={handleKeyDown}
      >
        <header className="border-b border-[#E2E8F0] px-4 py-4 sm:px-5">
          <h3 id="private-load-response-title" className="text-sm font-black text-[#0B1120]">{title}</h3>
          <p id="private-load-response-description" className="mt-1 text-xs leading-relaxed text-[#64748B]">
            {action === 'accept'
              ? 'راجع ملخص التوجيه قبل تأكيد القبول.'
              : 'هل تؤكد الاعتذار عن هذا التوجيه؟ لا يلزم إدخال سبب.'}
          </p>
        </header>

        <div className="space-y-3 p-4 sm:p-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-[#F8FAFC] p-3">
            <div className="col-span-2 min-w-0">
              <dt className="text-[10px] font-bold text-[#64748B]">الحمولة</dt>
              <dd className="mt-1 break-words text-xs font-extrabold text-[#0B1120]">{cargoTitle}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[10px] font-bold text-[#64748B]">المسار</dt>
              <dd className="mt-1 text-xs font-bold text-[#0B1120]">{item.pickupCity} إلى {item.dropoffCity}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[10px] font-bold text-[#64748B]">قيمة النقل</dt>
              <dd className="mt-1 text-xs font-extrabold text-[#0B1120]">{formatCurrencyAmount(amount, currency)}</dd>
            </div>
            <div className="col-span-2 min-w-0">
              <dt className="text-[10px] font-bold text-[#64748B]">شروط النقل</dt>
              <dd className="mt-1 break-words text-xs leading-relaxed text-[#334155]">{item.termsSummary}</dd>
            </div>
            <div className="col-span-2 min-w-0">
              <dt className="text-[10px] font-bold text-[#64748B]">المهلة المتبقية</dt>
              <dd className="mt-1 text-xs font-bold text-[#0B1120]">{item.details?.dispatch?.expiresInLabel || item.deadlineLabel}</dd>
            </div>
          </dl>

          {action === 'accept' && (
            <p className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs font-semibold leading-relaxed text-[#92400E]">
              قبول المكتب لا ينشئ اتفاقًا نهائيًا.
            </p>
          )}

          {error && <div role="alert" className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold leading-relaxed text-[#B91C1C]">{error}</div>}
          {submitting && <p role="status" className="text-xs font-semibold text-[#475569]">جارٍ إرسال الاستجابة</p>}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-[#E2E8F0] bg-white p-4 sm:flex-row sm:justify-end sm:px-5">
          <button
            ref={cancelButtonRef}
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="min-h-11 rounded-lg border border-[#CBD5E1] bg-white px-4 text-xs font-bold text-[#0B1120] hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          >
            رجوع
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className={cn(
              'min-h-11 rounded-lg px-4 text-xs font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
              action === 'accept'
                ? 'bg-[#047857] hover:bg-[#065F46] focus-visible:ring-[#047857]'
                : 'bg-[#D92D20] hover:bg-[#B42318] focus-visible:ring-[#D92D20]'
            )}
          >
            {action === 'accept' ? 'تأكيد القبول' : 'تأكيد الاعتذار'}
          </button>
        </footer>
      </section>
    </div>
  )
}

function IncomingDetails({ item }: { item: IncomingPrivateLoadItem }) {
  const cargo = item.details?.cargo
  const publication = item.details?.publication
  const dispatch = item.details?.dispatch
  const senderType = item.requesterType === 'Merchant' ? 'تاجر' : 'عميل'
  const priceAmount = dispatch?.fixedAmount ?? item.priceAmount
  const currency = dispatch?.currency ?? item.currency
  const statusLabel = dispatch ? dispatchStateLabels[dispatch.responseState] : null
  const responseDeadline = dispatch?.expiresInLabel || publication?.deadlineLabel || item.deadlineLabel
  const responseTimeout = formatTimeout(publication?.responseTimeoutMinutes)

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <TargetPathBadge path="SpecificOffice" />
      </div>
      <DetailGroup title="بيانات الحمولة">
        <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <DetailField label="وصف الحمولة">{cargo?.cargoTitle || item.cargoTitle}</DetailField>
          <DetailField label="التصنيف">{cargo?.categoryLabel || item.cargoCategory}</DetailField>
          <DetailField label="الوزن">{formatWeight(cargo, item.weightDisplay)}</DetailField>
          <DetailField label="الكمية">{formatQuantity(cargo, item.quantityDisplay)}</DetailField>
          <DetailField label="التغليف">
            {cargo && `${packagingLabels[cargo.packagingType]}${cargo.packagingType === 'Other' && cargo.packagingOtherText ? ` — ${cargo.packagingOtherText}` : ''}`}
          </DetailField>
        </dl>
      </DetailGroup>
      <DetailGroup title="الجهة المرسلة">
        <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <DetailField label="نوع الجهة">{senderType}</DetailField>
          <DetailField label="اسم الجهة">{cargo?.merchantOrOwnerName || item.requesterName}</DetailField>
          <DetailField label="مدينة الجهة">{item.requesterCity}</DetailField>
          <DetailField label="حالة التحقق">{item.requesterVerified ? 'موثّق' : 'غير موثّق'}</DetailField>
        </dl>
      </DetailGroup>
      <DetailGroup title="التحميل والتفريغ">
        <div className="grid gap-3 sm:grid-cols-2">
          <LocationDetails title="موقع التحميل" location={cargo?.pickup} fallbackCity={item.pickupCity} fallbackAddress={item.pickupAddress} />
          <LocationDetails title="موقع التفريغ" location={cargo?.delivery} fallbackCity={item.dropoffCity} fallbackAddress={item.dropoffAddress} />
        </div>
      </DetailGroup>
      <DetailGroup title="المواعيد">
        <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <DetailField label="الجاهزية">{formatDate(cargo?.readyDateIso)}</DetailField>
          <DetailField label="التحميل">{formatDate(cargo?.loadingDateIso) || item.loadingDate}</DetailField>
          <DetailField label="التسليم المتوقع">{formatDate(cargo?.deliveryDateIso) || item.deliveryDate}</DetailField>
        </dl>
      </DetailGroup>
      <DetailGroup title="متطلبات النقل">
        <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <DetailField label="المركبة">{cargo?.requiredVehicleTypeLabel || item.vehicleType}</DetailField>
          <DetailField label="الهيكل">{item.bodyType}</DetailField>
          <DetailField label="متطلبات الحرارة">{cargo ? thermalLabels[cargo.thermalRequirement] : undefined}</DetailField>
          <DetailField label="طريقة المناولة">
            {cargo && `${handlingLabels[cargo.handlingMethod]}${cargo.handlingMethod === 'Other' && cargo.handlingOtherText ? ` — ${cargo.handlingOtherText}` : ''}`}
          </DetailField>
          <DetailField label="حمولة خطرة">{cargo ? cargo.isHazardous ? 'نعم' : 'لا' : undefined}</DetailField>
          <DetailField label="الأبعاد">
            {cargo?.dimensions && `${cargo.dimensions.length} × ${cargo.dimensions.width} × ${cargo.dimensions.height} ${cargo.dimensions.unit}`}
          </DetailField>
          <DetailField label="متطلبات خاصة" className="sm:col-span-2">{cargo?.notes}</DetailField>
        </dl>
      </DetailGroup>
      <CargoAttachments attachments={cargo?.attachments || []} />
      <DetailGroup title="السعر والشروط">
        <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <DetailField label="قيمة النقل">{formatCurrencyAmount(priceAmount, currency)}</DetailField>
          <DetailField label="شروط النقل" className="sm:col-span-2">{item.termsSummary}</DetailField>
          {item.podRequirements.length > 0 && (
            <DetailField label="متطلبات إثبات التسليم" className="sm:col-span-2">
              <ul className="list-inside list-disc space-y-1 font-medium">
                {item.podRequirements.map((requirement) => <li key={requirement}>{requirement}</li>)}
              </ul>
            </DetailField>
          )}
        </dl>
      </DetailGroup>
      <DetailGroup title="حالة التوجيه والمهلة">
        <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <DetailField label="وقت الإرسال">{publication?.publishedAtLabel || item.publishedAtLabel}</DetailField>
          <DetailField label="مهلة الاستجابة">{responseTimeout}</DetailField>
          <DetailField label="المتبقي">{responseDeadline}</DetailField>
          <DetailField label="الحالة">
            {statusLabel || <IncomingStatusBadge status={item.status} />}
          </DetailField>
        </dl>
      </DetailGroup>
    </>
  )
}

function OutgoingDetails({ item }: { item: PublishedDriverRequestItem }) {
  const networkLabel = item.targetDriver
    ? item.targetDriver.isEndorsed ? 'مزكّى ضمن شبكة المكتب' : 'خارج شبكة المكتب'
    : 'غير محدد'
  const responseLabels: Record<NonNullable<PublishedDriverRequestItem['specificDriverResponse']>, string> = {
    Pending: 'بانتظار رد السائق',
    Accepted: 'قبل السائق',
    Declined: 'اعتذر السائق',
    InvalidatedByEdit: 'يتطلب ردًا جديدًا',
  }
  const responseLabel = item.specificDriverResponse
    ? responseLabels[item.specificDriverResponse]
    : 'غير متاح'

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <TargetPathBadge path="SpecificDriver" />
        <PublishedStatusBadge status={item.status} />
      </div>
      <DetailGroup title="بيانات الحمولة">
        <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <DetailField label="وصف الحمولة">{item.cargoTitle}</DetailField>
          <DetailField label="نوع الحمولة">{item.cargoCategory}</DetailField>
          <DetailField label="الوزن والهيكل">{item.weightDisplay} · {item.bodyType}</DetailField>
        </dl>
      </DetailGroup>
      <DetailGroup title="السائق المستقل المحدد">
        <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <DetailField label="اسم السائق">{item.targetDriver?.name || 'غير متاح'}</DetailField>
          <DetailField label="معرّف السائق">{item.targetDriver?.id}</DetailField>
          <DetailField label="حالة التزكية">{networkLabel}</DetailField>
          <DetailField label="المركبة">{item.targetDriver?.vehicleType || item.vehicleType}</DetailField>
        </dl>
      </DetailGroup>
      <DetailGroup title="التحميل والتفريغ">
        <RouteDetails
          pickup={item.pickupCity}
          pickupAddress={item.pickupAddress}
          dropoff={item.dropoffCity}
          dropoffAddress={item.dropoffAddress}
        />
        <dl className="mt-3 grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <DetailField label="موعد التحميل"><span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{item.loadingDate}</span></DetailField>
          <DetailField label="المسافة والمدة">{item.distanceKm} كم · {item.expectedDuration}</DetailField>
        </dl>
      </DetailGroup>
      <DetailGroup title="السعر وشروط النقل">
        <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <DetailField label={item.pricingMode === 'FixedPreSet' ? 'السعر المعروض' : 'الميزانية الإرشادية'}>
            {formatCurrencyAmount(item.budgetAmount, item.currency)}
          </DetailField>
          <DetailField label="شروط النقل" className="sm:col-span-2">{item.handlingTerms}</DetailField>
          <DetailField label="ملاحظات">{item.notes}</DetailField>
        </dl>
      </DetailGroup>
      <DetailGroup title="حالة التوجيه والمهلة">
        <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
          <DetailField label="وقت الإرسال">{item.publishedAtLabel}</DetailField>
          <DetailField label="الحالة"><PublishedStatusBadge status={item.status} /></DetailField>
          <DetailField label="حالة استجابة السائق">{responseLabel}</DetailField>
          <DetailField label="تاريخ الاستجابة">{item.specificDriverRespondedAt}</DetailField>
          <DetailField label="المهلة">{item.deadlineLabel}</DetailField>
        </dl>
      </DetailGroup>
    </>
  )
}

function IncomingDetailsState({ state }: { state: PrivateLoadDetailsState }) {
  if (state === 'loading') return <LoadingState title="جارٍ تحميل تفاصيل الحمولة" rows={4} />
  if (state === 'error') {
    return (
      <ErrorState
        title="تعذر تحميل التفاصيل"
        description="لم نتمكن من عرض تفاصيل هذه الحمولة الآن."
      />
    )
  }

  return (
    <div role="status" className="flex flex-col items-center rounded-xl border border-[#E2E8F0] bg-white px-5 py-10 text-center">
      <FileSearch className="h-7 w-7 text-[#64748B]" aria-hidden="true" />
      <h3 className="mt-3 text-sm font-extrabold text-[#0B1120]">تفاصيل الحمولة غير متاحة</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#64748B]">لم يعد سجل هذه الحمولة متاحًا للعرض.</p>
    </div>
  )
}

export const PrivateLoadDetailsDialog: React.FC<PrivateLoadDetailsDialogProps> = ({
  selection,
  onClose,
  detailsState = 'ready',
  onIncomingResponse,
  onIncomingResponseApplied,
}) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const responseTriggerRef = useRef<HTMLElement | null>(null)
  const submittingRef = useRef(false)
  const [responseAction, setResponseAction] = useState<PrivateLoadIncomingResponseAction | null>(null)
  const [responseSubmitting, setResponseSubmitting] = useState(false)
  const [responseError, setResponseError] = useState<string>()
  const [responseNotice, setResponseNotice] = useState<{ kind: 'status' | 'alert'; message: string } | null>(null)
  const [responseBlocked, setResponseBlocked] = useState(false)

  const activeIncomingId = selection?.kind === 'incoming' ? selection.item.id : null

  useEffect(() => {
    setResponseAction(null)
    setResponseSubmitting(false)
    submittingRef.current = false
    setResponseError(undefined)
    setResponseNotice(null)
    setResponseBlocked(false)
  }, [activeIncomingId])

  useEffect(() => {
    if (!selection) return

    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    return () => {
      document.body.style.overflow = previousBodyOverflow
      previousFocus?.focus()
    }
  }, [selection])

  useEffect(() => {
    if (!selection) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (responseAction) {
          if (!responseSubmitting) setResponseAction(null)
        } else {
          onClose()
        }
      }
      if (event.key === 'Tab' && !responseAction) {
        const dialog = document.getElementById('private-load-details-dialog')
        const focusable = dialog?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
        if (!focusable?.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selection, onClose, responseAction, responseSubmitting])

  if (!selection) return null

  const isIncoming = selection.kind === 'incoming'
  const item = selection.item
  const incomingItem = selection.kind === 'incoming' ? selection.item : null
  const dispatch = incomingItem?.details?.dispatch
  const publication = incomingItem?.details?.publication
  const cargo = incomingItem?.details?.cargo
  const associatedRecordsMatch = Boolean(
    dispatch &&
    (!cargo || dispatch.cargoId === cargo.id) &&
    (!publication || (
      publication.targetPath === 'SpecificOffice' &&
      publication.id === dispatch.publicationId &&
      publication.cargoId === dispatch.cargoId
    ))
  )
  const responseStateEligible = Boolean(
    incomingItem &&
    incomingItem.path === 'SpecificOffice' &&
    incomingItem.status === 'AwaitingOfficeResponse' &&
    incomingItem.deadlineHoursRemaining > 0 &&
    dispatch?.responseState === 'PendingOfficeResponse' &&
    associatedRecordsMatch
  )
  const hasResponseAdapter = Boolean(onIncomingResponse && onIncomingResponseApplied)
  const canRespond = Boolean(
    responseStateEligible &&
    hasResponseAdapter &&
    detailsState === 'ready' &&
    !responseBlocked
  )
  const cargoCode = incomingItem?.details?.cargo?.cargoCode
  const title = incomingItem?.details?.cargo?.cargoTitle || item.cargoTitle

  const openResponseConfirmation = (action: PrivateLoadIncomingResponseAction, trigger: HTMLElement) => {
    responseTriggerRef.current = trigger
    setResponseError(undefined)
    setResponseAction(action)
  }

  const closeResponseConfirmation = () => {
    if (responseSubmitting) return
    setResponseAction(null)
    setResponseError(undefined)
    window.requestAnimationFrame(() => responseTriggerRef.current?.focus())
  }

  const handleResponseConfirmation = async () => {
    if (
      !incomingItem ||
      !responseAction ||
      !onIncomingResponse ||
      !onIncomingResponseApplied ||
      !canRespond ||
      submittingRef.current
    ) return

    submittingRef.current = true
    setResponseSubmitting(true)
    setResponseError(undefined)

    try {
      const outcome: PrivateLoadIncomingResponseOutcome = await onIncomingResponse(incomingItem, responseAction)
      if (outcome === 'applied') {
        onIncomingResponseApplied(incomingItem.id, responseAction, 'applied')
        setResponseNotice({
          kind: 'status',
          message: responseAction === 'accept'
            ? 'قبل المكتب التوجيه؛ بانتظار تأكيد مالك الحمولة.'
            : 'اعتذر المكتب عن التوجيه.',
        })
        setResponseAction(null)
      } else if (outcome === 'expired') {
        onIncomingResponseApplied(incomingItem.id, responseAction, 'expired')
        setResponseNotice({ kind: 'alert', message: 'انتهت مهلة الاستجابة، ولا يمكن الرد على هذا التوجيه.' })
        setResponseBlocked(true)
        setResponseAction(null)
      } else if (outcome === 'already-responded') {
        setResponseNotice({ kind: 'alert', message: 'تغيرت حالة التوجيه. حدّث القائمة لمراجعة آخر حالة.' })
        setResponseBlocked(true)
        setResponseAction(null)
      } else if (outcome === 'forbidden') {
        setResponseNotice({ kind: 'alert', message: 'لا تملك صلاحية الاستجابة لهذا التوجيه.' })
        setResponseBlocked(true)
        setResponseAction(null)
      } else {
        setResponseError('لا يمكن تنفيذ الاستجابة الآن. حاول لاحقًا.')
      }
    } catch {
      setResponseError('تعذر الاتصال. حاول مرة أخرى.')
    } finally {
      submittingRef.current = false
      setResponseSubmitting(false)
    }
  }

  return (
    <div
      dir={isIncoming ? 'rtl' : undefined}
      className={isIncoming
        ? 'fixed inset-0 z-50 flex justify-start'
        : 'fixed inset-0 z-50 flex items-end justify-center bg-[#0B1120]/50 p-0 backdrop-blur-[1px] sm:items-center sm:p-4'}
      onClick={onClose}
    >
      {isIncoming && (
        <div
          className="fixed inset-0 bg-[#0B1120]/35 backdrop-blur-[1px] animate-hamoola-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <section
        id="private-load-details-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="private-load-details-title"
        className={isIncoming
          ? 'relative z-10 flex h-[100dvh] w-full flex-col overflow-hidden border border-[#E2E8F0] bg-[#F8FAFC] shadow-2xl animate-hamoola-drawer-start sm:max-w-[520px] sm:rounded-l-2xl sm:border-y sm:border-l sm:border-r-0'
          : 'relative flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-[#E2E8F0] bg-[#F8FAFC] shadow-2xl sm:rounded-2xl'}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              {isIncoming ? (
                cargoCode && <><span dir="ltr" className="font-mono text-[11px] font-extrabold tabular-nums text-[#64748B]">{cargoCode}</span><span className="text-[10px] font-bold text-[#64748B]">رقم الحمولة</span></>
              ) : (
                <><span dir="ltr" className="font-mono text-[11px] font-extrabold tabular-nums text-[#64748B]">{item.id}</span><span className="text-[10px] font-bold text-[#64748B]">مرجع الطلب</span></>
              )}
              {isIncoming && incomingItem && <IncomingStatusBadge status={incomingItem.status} />}
            </div>
            <h2 id="private-load-details-title" className="text-base font-black leading-snug text-[#0B1120] sm:text-lg">{title}</h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="إغلاق تفاصيل الحمولة"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div
          data-testid="private-load-details-body"
          className={isIncoming
            ? 'min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5'
            : 'min-h-0 space-y-4 overflow-y-auto p-4 sm:p-5'}
        >
          {isIncoming && responseNotice && (
            <div
              role={responseNotice.kind === 'alert' ? 'alert' : 'status'}
              className={cn(
                'rounded-xl border px-3 py-2.5 text-xs font-semibold leading-relaxed',
                responseNotice.kind === 'alert'
                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
              )}
            >
              {responseNotice.message}
            </div>
          )}
          {!isIncoming && (
            <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs text-[#475569]">
              <Package className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
              <span className="font-semibold">حمولة خاصة موجهة إلى سائق مستقل محدد</span>
            </div>
          )}
          {selection.kind === 'incoming' ? (
            detailsState === 'ready' ? <IncomingDetails item={selection.item} /> : <IncomingDetailsState state={detailsState} />
          ) : <OutgoingDetails item={item as PublishedDriverRequestItem} />}
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-white px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1">
            {isIncoming && responseStateEligible && !hasResponseAdapter && detailsState === 'ready' && (
              <p role="status" className="text-[11px] font-semibold leading-relaxed text-[#64748B]">
                لا يمكن تنفيذ الاستجابة الآن.
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {canRespond && incomingItem && (
              <>
                <button
                  type="button"
                  onClick={(event) => openResponseConfirmation('accept', event.currentTarget)}
                  className="min-h-11 rounded-lg bg-[#047857] px-3 text-xs font-extrabold text-white hover:bg-[#065F46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#047857] focus-visible:ring-offset-2"
                >
                  قبول التوجيه
                </button>
                <button
                  type="button"
                  onClick={(event) => openResponseConfirmation('decline', event.currentTarget)}
                  className="min-h-11 rounded-lg border border-[#FECACA] bg-white px-3 text-xs font-extrabold text-[#B42318] hover:bg-[#FEF2F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20] focus-visible:ring-offset-2"
                >
                  اعتذار عن التوجيه
                </button>
              </>
            )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-lg border border-[#CBD5E1] bg-white px-4 text-xs font-bold text-[#0B1120] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
          >
            إغلاق التفاصيل
          </button>
          </div>
        </footer>
        {responseAction && incomingItem && (
          <IncomingResponseConfirmation
            action={responseAction}
            item={incomingItem}
            submitting={responseSubmitting}
            error={responseError}
            onCancel={closeResponseConfirmation}
            onConfirm={handleResponseConfirmation}
          />
        )}
      </section>
    </div>
  )
}

