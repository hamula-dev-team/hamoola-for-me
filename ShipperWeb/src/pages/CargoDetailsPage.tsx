import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Star,
  Wallet,
} from 'lucide-react'
import type { LoadOffer, LoadRecord } from '@hamoola/web-core'
import { Badge, Button, Card, Dialog, EmptyState } from '@hamoola/web-ui'
import { shipperLoadsService, subscribeMarketplaceUpdates } from '../services/shipperLoadsService'
import { useCommercialWorkspace } from '../state/CommercialWorkspaceContext'

export const CargoDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { showToast } = useCommercialWorkspace()

  const [load, setLoad] = useState<LoadRecord | null>(null)
  const [walletBalance, setWalletBalance] = useState(0)
  const [confirmOffer, setConfirmOffer] = useState<LoadOffer | null>(null)
  const [escrowModalOpen, setEscrowModalOpen] = useState(false)
  const [ratingModalOpen, setRatingModalOpen] = useState(false)
  const [ratingScore, setRatingScore] = useState(5)
  const [ratingNote, setRatingNote] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const refresh = async () => {
    if (!id) return
    const found = await shipperLoadsService.getLoadById(id)
    setLoad(found)
    setWalletBalance(shipperLoadsService.getWalletBalance())
  }

  useEffect(() => {
    void refresh()
    return subscribeMarketplaceUpdates(() => {
      void refresh()
    })
  }, [id])

  if (!load) {
    return (
      <div dir="rtl" className="p-6 max-w-4xl mx-auto">
        <Card className="p-8">
          <EmptyState title="الحمولة غير موجودة" description="تحقق من الرابط أو عد إلى قائمة حمولاتي." />
        </Card>
      </div>
    )
  }

  const handlePublishDraft = async () => {
    setErrorMsg(null)
    const { errors } = await shipperLoadsService.publishLoad(load.id)
    if (errors.length > 0) {
      setErrorMsg(errors.map((e) => e.message).join(' — '))
      return
    }
    showToast('تم نشر الحمولة بنجاح.')
    await refresh()
  }

  const handleAcceptOffer = async () => {
    if (!confirmOffer) return
    const updated = await shipperLoadsService.acceptOffer(load.id, confirmOffer.id)
    setLoad(updated)
    setConfirmOffer(null)
    setEscrowModalOpen(true)
    showToast('تمت الترسية بنجاح. يرجى تأكيد حجز الضمان المالي للانتقال إلى الإسناد.')
  }

  const handleConfirmEscrow = async () => {
    setErrorMsg(null)
    try {
      const updated = await shipperLoadsService.confirmEscrow(load.id)
      setLoad(updated)
      setWalletBalance(shipperLoadsService.getWalletBalance())
      setEscrowModalOpen(false)
      showToast('تم حجز الضمان الكامل في المحفظة وتثبيت الترسية بنجاح.')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حجز الضمان.')
    }
  }

  const handleConfirmDelivery = async () => {
    const updated = await shipperLoadsService.confirmDelivery(load.id)
    setLoad(updated)
    showToast('تم تأكيد الاستلام وإفراج الضمان للناقل.')
  }

  const handleSubmitRating = async () => {
    const updated = await shipperLoadsService.submitFinalRating(load.id)
    setLoad(updated)
    setRatingModalOpen(false)
    showToast('تم إرسال التقييم النهائي بنجاح (لا يمكن تعديله بعد الإرسال).')
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs font-bold text-[#64748B]">{load.code}</span>
            <Badge variant="info">{load.status}</Badge>
            {load.activeCycleNumber > 0 && <Badge variant="neutral">دورة النشر #{load.activeCycleNumber}</Badge>}
          </div>
          <h1 className="text-xl font-black text-[#0B1120] mt-1">{load.title}</h1>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/cargos')} leftIcon={<ArrowRight className="w-4 h-4" />}>
          العودة للحمولات
        </Button>
      </div>

      {errorMsg && (
        <Card variant="warning" className="p-4 border-[#FECACA] bg-[#FEF2F2] text-xs font-bold text-[#991B1B] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </Card>
      )}

      {/* Escrow Pending Explicit Confirmation Banner (DEC-BE-001 G3) */}
      {load.status === 'Awarded' && load.escrow?.status === 'PendingConfirmation' && (
        <Card className="p-5 border-2 border-[#F59E0B] bg-[#FFFBEB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-black text-[#92400E]">
              <Wallet className="w-4 h-4" />
              <span>مطلوب تأكيد حجز الضمان المالي (لا يوجد سحب تلقائي صامت)</span>
            </div>
            <p className="text-xs text-[#78350F]">
              الفائز: <strong>{load.awardedProviderName}</strong> • مبلغ الضمان الكامل:{' '}
              <strong>{load.escrow.grossAmountSar.toLocaleString('en-US')} ر.ي</strong> • رصيدك المتاح:{' '}
              <strong>{walletBalance.toLocaleString('en-US')} ر.ي</strong>
            </p>
          </div>
          <Button variant="primary" onClick={() => setEscrowModalOpen(true)} leftIcon={<ShieldCheck className="w-4 h-4" />}>
            تأكيد الترسية وحجز الضمان
          </Button>
        </Card>
      )}

      {load.status === 'Draft' && (
        <Card className="p-4 flex items-center justify-between gap-3 bg-[#F8FAFC]">
          <span className="text-xs font-bold text-[#475569]">هذه الحمولة ما زالت مسودة ولم تُنشر في السوق.</span>
          <Button variant="emerald" size="sm" onClick={() => void handlePublishDraft()}>
            فحص ونشر الحمولة الآن
          </Button>
        </Card>
      )}

      {load.status === 'DeliveredPendingConfirmation' && (
        <Card className="p-5 border-2 border-[#10B981] bg-[#ECFDF5] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-black text-[#065F46]">تم رفع إثبات التسليم (POD) من السائق</h3>
            <p className="text-xs text-[#047857]">راجع مستندات وصور التسليم ثم أكّد الاستلام لإفراج الضمان للناقل.</p>
          </div>
          <Button variant="emerald" onClick={() => void handleConfirmDelivery()} leftIcon={<CheckCircle2 className="w-4 h-4" />}>
            تأكيد الاستلام وإفراج الضمان
          </Button>
        </Card>
      )}

      {load.status === 'Completed' && !load.ratingSubmitted && (
        <Card className="p-5 border border-[#CBD5E1] flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-black text-[#0B1120]">التقييم المتبادل</h3>
            <p className="text-xs text-[#64748B]">التقييم نهائي فور الإرسال (بلا تعديل لاحق) ويظهر بعد إرسال الطرفين.</p>
          </div>
          <Button variant="outline" onClick={() => setRatingModalOpen(true)} leftIcon={<Star className="w-4 h-4 text-[#F59E0B]" />}>
            إرسال التقييم النهائي
          </Button>
        </Card>
      )}

      {/* Summary & Route */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 space-y-2 text-xs">
          <h2 className="text-sm font-black text-[#0B1120] mb-2">تفاصيل المسار والاتصال</h2>
          <p><strong>التحميل:</strong> {load.pickup.cityName} — {load.pickup.addressLine || '—'}</p>
          <p><strong>المرسل:</strong> {load.pickup.contactName || '—'} ({load.pickup.contactPhone || '—'})</p>
          <p><strong>التسليم:</strong> {load.dropoff.cityName} — {load.dropoff.addressLine || '—'}</p>
          <p><strong>المستلم:</strong> {load.dropoff.contactName || '—'} ({load.dropoff.contactPhone || '—'})</p>
        </Card>

        <Card className="p-5 space-y-2 text-xs">
          <h2 className="text-sm font-black text-[#0B1120] mb-2">الوزن والتسعير والضمان</h2>
          <p><strong>طريقة احتساب الوزن:</strong> {load.weightPolicy === 'ItemizedWeightRequired' ? 'وزن كل صنف مطلوب' : 'وزن تقديري إجمالي'}</p>
          <p><strong>الوزن المعتمد:</strong> {load.totalWeightKg.toLocaleString('en-US')} كجم</p>
          <p><strong>نمط التسعير:</strong> {load.pricingMode === 'FixedPriceInstantBook' ? 'حجز فوري بسعر ثابت' : 'عروض أسعار'} {load.fixedPriceSar ? `(${load.fixedPriceSar.toLocaleString('en-US')} ر.ي)` : load.indicativeBudgetSar ? `(ميزانية: ${load.indicativeBudgetSar.toLocaleString('en-US')} ر.ي)` : ''}</p>
          <p><strong>الفئة المستهدفة:</strong> {load.targetAudience === 'TransportPartnersOnly' ? 'شركاء النقل فقط' : load.targetAudience === 'IndependentDriversOnly' ? 'السائقون المستقلون فقط' : 'جميع المزودين'}</p>
          {load.escrow && (
            <p><strong>حالة الضمان:</strong> {load.escrow.status === 'PendingConfirmation' ? 'بانتظار التأكيد' : load.escrow.status === 'Reserved' ? 'محجوز' : load.escrow.status === 'Released' ? 'محرّر' : load.escrow.status} ({load.escrow.grossAmountSar.toLocaleString('en-US')} ر.ي)</p>
          )}
        </Card>
      </div>

      {/* Items */}
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-black text-[#0B1120]">الأصناف ({load.items.length})</h2>
        {load.items.length === 0 ? (
          <p className="text-xs text-[#64748B]">لا توجد أصناف مضافة في هذه المسودة.</p>
        ) : (
          <div className="divide-y divide-[#E2E8F0] text-xs">
            {load.items.map((it) => (
              <div key={it.id} className="py-2.5 flex items-center justify-between">
                <span>{it.name} {it.quantity ? `— الكمية: ${it.quantity} ${it.quantityUnit || ''}` : ''}</span>
                <span className="font-mono font-bold text-[#047857]">
                  {it.itemTotalWeightKg ? `${it.itemTotalWeightKg.toLocaleString('en-US')} KG` : 'وزن تقديري على الرأس'}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Offers */}
      {load.offers.length > 0 && (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-black text-[#0B1120]">العروض المقدمة ({load.offers.length})</h2>
          <div className="space-y-3">
            {load.offers.map((offer) => (
              <div key={offer.id} className="rounded-xl border border-[#E2E8F0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-black text-[#0B1120]">{offer.providerDisplayName}</span>
                    {offer.isModified && <Badge variant="warning">مُعدّل (النسخة #{offer.version})</Badge>}
                    <Badge variant={offer.status === 'Accepted' ? 'success' : 'neutral'}>
                      {offer.status === 'Pending' ? 'قيد المراجعة' : offer.status === 'Accepted' ? 'مقبول' : offer.status === 'Rejected' ? 'مرفوض' : offer.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#64748B]">{offer.notes || 'لا توجد ملاحظات إضافية'}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-base font-black text-[#047857]">{offer.priceSar.toLocaleString('en-US')} ر.ي</span>
                  {load.status === 'Published' && offer.status === 'Pending' && (
                    <Button variant="emerald" size="sm" onClick={() => setConfirmOffer(offer)}>
                      قبول العرض والترسية
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Offer Acceptance Confirmation Dialog */}
      <Dialog
        isOpen={Boolean(confirmOffer)}
        onClose={() => setConfirmOffer(null)}
        title="تأكيد ترسية الحمولة على العرض المختار"
      >
        {confirmOffer && (
          <div className="space-y-4 text-xs">
            <p className="text-[#334155]">
              سيتم ترسية الحمولة <strong>{load.code}</strong> على <strong>{confirmOffer.providerDisplayName}</strong> بمبلغ{' '}
              <strong>{confirmOffer.priceSar.toLocaleString('en-US')} ر.ي</strong>، ثم الانتقال لتأكيد حجز الضمان المالي.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmOffer(null)}>إلغاء</Button>
              <Button variant="emerald" size="sm" onClick={() => void handleAcceptOffer()}>تأكيد الترسية</Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Escrow Confirmation Dialog (DEC-BE-001 G3) */}
      <Dialog
        isOpen={escrowModalOpen}
        onClose={() => setEscrowModalOpen(false)}
        title="تأكيد الترسية وحجز الضمان الكامل"
      >
        {load.escrow && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5">
              <div className="flex justify-between"><span>مقدم الخدمة الفائز:</span><strong>{load.awardedProviderName}</strong></div>
              <div className="flex justify-between"><span>مبلغ الضمان المطلوب (100%):</span><strong>{load.escrow.grossAmountSar.toLocaleString('en-US')} ر.ي</strong></div>
              <div className="flex justify-between"><span>الرصيد المتاح حالياً:</span><strong>{walletBalance.toLocaleString('en-US')} ر.ي</strong></div>
              <div className="flex justify-between border-t pt-1.5">
                <span>الرصيد المتبقي بعد الحجز:</span>
                <strong className={walletBalance >= load.escrow.grossAmountSar ? 'text-[#047857]' : 'text-[#DC2626]'}>
                  {(walletBalance - load.escrow.grossAmountSar).toLocaleString('en-US')} ر.ي
                </strong>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setEscrowModalOpen(false)}>إغلاق</Button>
              <Button variant="emerald" size="sm" onClick={() => void handleConfirmEscrow()}>تأكيد حجز الضمان</Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Final Mutual Rating Dialog */}
      <Dialog
        isOpen={ratingModalOpen}
        onClose={() => setRatingModalOpen(false)}
        title="إرسال التقييم النهائي (غير قابل للتعديل)"
      >
        <div className="space-y-4 text-xs">
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRatingScore(star)}
                className="p-1.5 cursor-pointer"
              >
                <Star className={`w-6 h-6 ${star <= ratingScore ? 'text-[#F59E0B] fill-[#F59E0B]' : 'text-[#CBD5E1]'}`} />
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            placeholder="ملاحظاتك حول الالتزام وجودة التنفيذ..."
            value={ratingNote}
            onChange={(e) => setRatingNote(e.target.value)}
            className="w-full rounded-xl border border-[#CBD5E1] p-3 text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setRatingModalOpen(false)}>إلغاء</Button>
            <Button variant="emerald" size="sm" onClick={() => void handleSubmitRating()}>إرسال نهائياً</Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
