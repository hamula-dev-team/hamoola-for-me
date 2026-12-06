import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Building2,
  Calendar,
  FileText,
  Image as ImageIcon,
  MapPin,
  Navigation,
  Package,
  ShieldCheck,
  Truck,
  X,
  ZoomIn,
  Send,
  CheckCircle2,
} from 'lucide-react'
import { formatYerCurrency, submitPartnerOffer, type LoadRecord } from '@hamoola/web-core'
import type { LoadListItem } from '../types/loads.types'
import { LoadStatusBadge } from './LoadStatusBadge'
import { LoadAttachmentLightbox } from './LoadAttachmentLightbox'

interface LoadDetailsDrawerProps {
  load: LoadListItem | null
  marketplaceRecord?: LoadRecord | null
  providerAccountId?: string
  providerDisplayName?: string
  onClose: () => void
}

export const LoadDetailsDrawer: React.FC<LoadDetailsDrawerProps> = ({
  load,
  marketplaceRecord = null,
  providerAccountId = 'acc-partner-001',
  providerDisplayName = 'شركة روافد اليمن للنقل الموحد',
  onClose,
}) => {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [offerPrice, setOfferPrice] = useState('')
  const [proposedTruck, setProposedTruck] = useState('')
  const [offerNotes, setOfferNotes] = useState('')
  const [offerSentBanner, setOfferSentBanner] = useState<string | null>(null)
  const [offerError, setOfferError] = useState<string | null>(null)

  useEffect(() => {
    setLightboxIndex(null)
    setOfferSentBanner(null)
    setOfferError(null)
    if (marketplaceRecord) {
      const initialPrice =
        marketplaceRecord.fixedPriceSar ?? marketplaceRecord.indicativeBudgetSar ?? 1850000
      setOfferPrice(String(initialPrice))
      setProposedTruck(marketplaceRecord.preferredTruckType || '')
      setOfferNotes('')
    }
  }, [load?.id, marketplaceRecord])

  useEffect(() => {
    if (!load) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && lightboxIndex === null) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [load, lightboxIndex, onClose])

  if (!load) return null

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex justify-start"
        role="dialog"
        aria-modal="true"
        aria-labelledby="load-details-drawer-title"
      >
        {/* Light translucent backdrop */}
        <div
          className="fixed inset-0 bg-[#0B1120]/35 backdrop-blur-[1px] animate-hamoola-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Right-side sliding drawer (start side in RTL) */}
        <aside className="relative z-10 w-full max-w-[520px] bg-white h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col animate-hamoola-drawer-start">
          {/* A. Drawer Header */}
          <header className="px-5 py-4 border-b border-[#E2E8F0] flex items-start justify-between gap-3 shrink-0 bg-white">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  dir="ltr"
                  className="inline-block font-mono text-xs font-extrabold tabular-nums px-2 py-0.5 rounded-md bg-[#0B1120] text-white"
                >
                  {load.loadNumber}
                </span>
                <LoadStatusBadge status={load.status} label={load.statusLabel} size="sm" />
              </div>

              <h3
                id="load-details-drawer-title"
                className="text-base sm:text-lg font-black text-[#0B1120] leading-snug"
              >
                {load.cargoType}
              </h3>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق تفاصيل الحمولة"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#0B1120] hover:bg-[#F1F5F9] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
            >
              <X className="w-5 h-5" />
            </button>
          </header>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* B. Transport Route */}
            <section className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B1120]">
                  <Navigation className="w-3.5 h-3.5 text-[#D92D20]" />
                  <span>مسار النقل</span>
                </span>
                {load.coordinates && (
                  <span className="text-[11px] font-bold text-[#475569] tabular-nums">
                    {load.coordinates.distanceKm} كم • {load.coordinates.estimatedDuration}
                  </span>
                )}
              </div>

              {/* Visual Route Between Origin & Destination */}
              <div className="space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <span className="mt-1 w-2.5 h-2.5 rounded-full bg-[#1D4ED8] ring-4 ring-[#DBEAFE] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#64748B]">موقع التحميل</div>
                    <div className="text-xs sm:text-sm font-extrabold text-[#0B1120]">
                      {load.pickupCity} — <span className="font-semibold">{load.pickupRegion}</span>
                    </div>
                  </div>
                </div>

                <div className="mr-1 border-r-2 border-dashed border-[#CBD5E1] h-3" aria-hidden="true" />

                <div className="flex items-start gap-2.5">
                  <span className="mt-1 w-2.5 h-2.5 rounded-full bg-[#D97706] ring-4 ring-[#FEF3C7] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#64748B]">موقع التفريغ</div>
                    <div className="text-xs sm:text-sm font-extrabold text-[#0B1120]">
                      {load.dropoffCity} —{' '}
                      <span className="font-semibold">{load.dropoffRegion}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Compact Route Mini-Map (rendered when coordinates exist) */}
              {load.coordinates && (
                <div
                  dir="ltr"
                  className="relative h-32 rounded-lg bg-[#E8F1F8] border border-[#CBD5E1] overflow-hidden select-none"
                  aria-label={`خريطة مسار النقل من ${load.pickupCity} إلى ${load.dropoffCity}`}
                >
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    {[25, 50, 75].map((pos) => (
                      <g key={pos}>
                        <line
                          x1={pos}
                          y1={0}
                          x2={pos}
                          y2={100}
                          stroke="#94A3B8"
                          strokeOpacity={0.22}
                          strokeWidth={0.25}
                        />
                        <line
                          x1={0}
                          y1={pos}
                          x2={100}
                          y2={pos}
                          stroke="#94A3B8"
                          strokeOpacity={0.22}
                          strokeWidth={0.25}
                        />
                      </g>
                    ))}
                    <path
                      d="M 18 22 L 38 14 L 58 12 L 82 14 L 94 26 L 92 48 L 83 58 L 74 63 L 62 72 L 50 85 L 39 87 L 31 82 L 24 68 L 19 52 L 16 36 Z"
                      fill="#F8FAFC"
                      stroke="#CBD5E1"
                      strokeWidth={0.6}
                    />
                    <line
                      x1={load.coordinates.originX}
                      y1={load.coordinates.originY}
                      x2={load.coordinates.destX}
                      y2={load.coordinates.destY}
                      stroke="#D92D20"
                      strokeWidth={1.5}
                      strokeDasharray="2.5 1.5"
                    />
                    <circle
                      cx={load.coordinates.originX}
                      cy={load.coordinates.originY}
                      r={2.8}
                      fill="#1D4ED8"
                      stroke="#FFFFFF"
                      strokeWidth={0.9}
                    />
                    <circle
                      cx={load.coordinates.destX}
                      cy={load.coordinates.destY}
                      r={2.8}
                      fill="#D97706"
                      stroke="#FFFFFF"
                      strokeWidth={0.9}
                    />
                  </svg>

                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[11px] font-bold pointer-events-none">
                    <span className="px-2 py-0.5 rounded bg-white/95 text-[#1D4ED8] border border-[#BFDBFE] shadow-2xs inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {load.pickupCity}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white/95 text-[#92400E] border border-[#FDE68A] shadow-2xs inline-flex items-center gap-1">
                      <ArrowLeft className="w-3 h-3" />
                      {load.dropoffCity}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* C. Load Details */}
            <section className="space-y-3">
              <h4 className="text-xs font-extrabold text-[#0B1120] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#475569]" />
                <span>تفاصيل الحمولة</span>
              </h4>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-xs text-[#334155] leading-relaxed">
                {load.cargoDescription}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
                  <div className="flex items-center gap-1.5 text-[#64748B] mb-1">
                    <Package className="w-3.5 h-3.5" />
                    <span>الوزن</span>
                  </div>
                  <div className="font-bold text-[#0B1120] tabular-nums">{load.cargoWeight}</div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
                  <div className="flex items-center gap-1.5 text-[#64748B] mb-1">
                    <Truck className="w-3.5 h-3.5" />
                    <span>المركبة المطلوبة</span>
                  </div>
                  <div className="font-bold text-[#0B1120]">{load.vehicleRequired}</div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
                  <div className="flex items-center gap-1.5 text-[#64748B] mb-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>تاريخ التحميل</span>
                  </div>
                  <div className="font-bold text-[#0B1120] tabular-nums">
                    {load.loadingDateLabel}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
                  <div className="flex items-center gap-1.5 text-[#64748B] mb-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>تاريخ النشر</span>
                  </div>
                  <div className="font-bold text-[#0B1120] tabular-nums">{load.publishedAt}</div>
                </div>
              </div>

              {(load.specialRequirements.length > 0 || load.notes) && (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2 text-xs">
                  {load.specialRequirements.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {load.specialRequirements.map((req) => (
                        <span
                          key={req}
                          className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[11px] font-semibold text-[#334155]"
                        >
                          {req}
                        </span>
                      ))}
                    </div>
                  )}
                  {load.notes && <p className="text-[#475569] leading-relaxed">{load.notes}</p>}
                </div>
              )}
            </section>

            {/* D. Publisher Info */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-extrabold text-[#0B1120] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#475569]" />
                <span>بيانات الناشر</span>
              </h4>

              <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#0B1120] text-white flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4 text-[#F59E0B]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold text-[#0B1120] truncate">
                      {load.merchantName}
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">{load.merchantCity}</div>
                  </div>
                </div>

                {load.merchantVerified && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-bold text-[#065F46] shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>منشأة موثقة</span>
                  </span>
                )}
              </div>
            </section>

            {/* E. Photos & Attachments */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold text-[#0B1120] flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[#475569]" />
                  <span>الصور والمرفقات</span>
                </h4>
                <span className="text-[11px] font-bold text-[#64748B] tabular-nums">
                  {load.attachments.length} مرفقات
                </span>
              </div>

              {load.attachments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-center">
                  <ImageIcon className="w-6 h-6 text-[#94A3B8] mx-auto mb-1.5" />
                  <p className="text-xs font-bold text-[#475569]">
                    لا توجد صور أو مرفقات مضافة لهذه الحمولة
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {load.attachments.map((att, idx) => (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className="group text-right rounded-xl border border-[#E2E8F0] bg-white overflow-hidden hover:border-[#D92D20] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
                    >
                      <div className="relative aspect-[16/10] bg-[#F1F5F9] overflow-hidden">
                        <img
                          src={att.url}
                          alt={att.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                        />
                        <span className="absolute inset-0 bg-[#0B1120]/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                          <ZoomIn className="w-5 h-5" />
                        </span>
                      </div>
                      <div className="p-2.5">
                        <div className="text-xs font-bold text-[#0B1120] truncate">{att.title}</div>
                        <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                          {att.caption}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {marketplaceRecord && marketplaceRecord.status === 'Published' && (
            <div className="px-5 py-4 border-t border-[#E2E8F0] bg-[#ECFDF5]/60 space-y-3 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-black text-[#065F46]">
                  {marketplaceRecord.pricingMode === 'FixedPriceInstantBook'
                    ? 'حجز فوري (تنفيذ بالأسطول — CONF-02)'
                    : 'تقديم عرض سعر مباشر للشاحن'}
                </h4>
                <span className="text-[11px] font-bold text-[#047857]">
                  العروض الحالية: {marketplaceRecord.offers.length}
                </span>
              </div>

              {offerError && (
                <p className="text-[11px] font-bold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-1.5">
                  {offerError}
                </p>
              )}
              {offerSentBanner && (
                <div className="flex items-center gap-2 text-[11px] font-bold text-[#065F46] bg-white border border-[#A7F3D0] rounded-lg px-3 py-2">
                  <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0" />
                  <span>{offerSentBanner}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="number"
                  dir="ltr"
                  disabled={marketplaceRecord.pricingMode === 'FixedPriceInstantBook'}
                  value={offerPrice}
                  onChange={(e) => setOfferPrice(e.target.value)}
                  placeholder="السعر بالريال اليمني"
                  className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-mono disabled:bg-[#F1F5F9]"
                />
                <input
                  type="text"
                  value={proposedTruck}
                  onChange={(e) => setProposedTruck(e.target.value)}
                  placeholder="نوع الشاحنة المقترحة"
                  className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={offerNotes}
                  onChange={(e) => setOfferNotes(e.target.value)}
                  placeholder="ملاحظات العرض وموعد التحميل..."
                  className="flex-1 h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    setOfferError(null)
                    try {
                      const numeric = Number(offerPrice)
                      if (!Number.isFinite(numeric) || numeric <= 0) {
                        setOfferError('يرجى إدخال سعر عرض صالح أكبر من الصفر.')
                        return
                      }
                      submitPartnerOffer(marketplaceRecord.id, {
                        providerAccountId,
                        providerDisplayName,
                        providerType: 'TransportPartner',
                        priceYer: numeric,
                        proposedTruckType: proposedTruck,
                        notes: offerNotes,
                      })
                      setOfferSentBanner(
                        `تم إرسال عرضك (${formatYerCurrency(numeric)}) وسيظهر فوراً في بوابة الشاحن.`
                      )
                    } catch (err) {
                      setOfferError(err instanceof Error ? err.message : 'تعذر إرسال العرض.')
                    }
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#047857] hover:bg-[#065F46] text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {marketplaceRecord.pricingMode === 'FixedPriceInstantBook'
                      ? 'اعتماد الحجز الفوري'
                      : 'إرسال العرض'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Drawer Footer (Clean Close Only - No Unapproved Operational Mutations) */}
          <footer className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3 shrink-0">
            <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
              نُشرت {load.publishedRelative}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#0B1120] hover:bg-[#1E293B] text-xs font-bold text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D20]"
            >
              إغلاق
            </button>
          </footer>
        </aside>
      </div>

      <LoadAttachmentLightbox
        attachments={load.attachments}
        activeIndex={lightboxIndex}
        onSelectIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />
    </>
  )
}
