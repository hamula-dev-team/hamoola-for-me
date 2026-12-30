import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import type { TripExecutionDetailDto } from '../types/execution.types.ts';

interface AdminDispatchWaybillModalProps {
  open: boolean;
  onClose: () => void;
  detail: TripExecutionDetailDto;
}

function fmtUtc(iso: string | null | undefined, lang: 'ar' | 'en'): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ar-YE-u-nu-latn', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(dt);
}

function fmtMoney(amount: number, currency: string): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount)} ${currency}`;
}

/**
 * Single-page A4 Bilingual eCMR / Dispatch Order Waybill (AdminWeb).
 * Security Invariants:
 *  - NEVER prints ExternalClientName/ExternalClientReference.
 *  - NEVER prints plaintext Delivery OTP digits.
 *  - Supports 1-click "Hide Freight Rate (Driver / Receiver Copy)" toggle.
 */
export function AdminDispatchWaybillModal({
  open,
  onClose,
  detail,
}: AdminDispatchWaybillModalProps) {
  const { t, i18n } = useTranslation(['execution', 'common']);
  const lang: 'ar' | 'en' = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const isAr = lang === 'ar';
  const [hideRate, setHideRate] = useState(false);

  if (!open) return null;

  const generatedAt = fmtUtc(new Date().toISOString(), lang);

  return (
    <CenteredModal
      open={open}
      onClose={onClose}
      title={isAr ? 'أمر التشغيل وبوليصة الشحن الإلكترونية (eCMR)' : 'Dispatch Order & Digital Waybill (eCMR)'}
      closeAriaLabel={isAr ? 'إغلاق' : 'Close'}
      size="lg"
    >
      <div className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-bold text-ink">
            <input
              id="admin-waybill-hide-rate"
              type="checkbox"
              checked={hideRate}
              onChange={(e) => setHideRate(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>
              {isAr
                ? 'إخفاء الأجرة المالية (نسخة السائق / المستلم)'
                : 'Hide freight amount (Driver / Receiver Copy)'}
            </span>
          </label>

          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 px-4 text-[13px]"
          >
            <AppIcon name="fileText" size="xs" />
            <span>{isAr ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}</span>
          </button>
        </div>

        <article
          id="hamoola-printable-waybill"
          className="waybill-print-sheet space-y-4 rounded-[14px] border border-line bg-surface p-5 text-ink"
        >
          <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary-text">
                HAMOOLA FREIGHT • بوابة حمولة للنقل البري
              </p>
              <h2 className="mt-1 text-[18px] font-extrabold text-ink">
                {isAr ? 'أمر تشغيل وبوليصة شحن إلكترونية (eCMR)' : 'Dispatch Order & Digital Waybill (eCMR)'}
              </h2>
              <p className="mt-0.5 text-[11.5px] text-ink-muted">
                {isAr ? 'تاريخ الإصدار:' : 'Issued:'}{' '}
                <span dir="ltr" className="tabular-nums">{generatedAt}</span>
              </p>
            </div>
            <div className="rounded-[10px] border border-line bg-surface-subtle px-3.5 py-2 text-end">
              <p className="text-[11px] font-semibold text-ink-muted">
                {isAr ? 'رقم الحمولة المرجعي' : 'Reference Load #'}
              </p>
              <p dir="ltr" className="text-[16px] font-extrabold tabular-nums text-ink">
                {detail.publicLoadNumber}
              </p>
              <p className="mt-0.5 text-[11.5px] font-bold text-primary-text">
                {t(`execution:statuses.${detail.executionStatus}`, { defaultValue: detail.executionStatus })}
              </p>
            </div>
          </header>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'مالك الطلب / الجهة المنسّقة' : 'Order Owner / Shipper'}
              </p>
              <p className="mt-1 text-[13.5px] font-extrabold text-ink">{detail.ownerDisplayName}</p>
            </div>
            <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'شريك النقل المنفّذ والسائق' : 'Executing Carrier & Driver'}
              </p>
              <p className="mt-1 text-[13.5px] font-extrabold text-ink">{detail.providerDisplayName}</p>
              {detail.assignedDriverName && (
                <p className="mt-1 text-[12px] text-ink-secondary">
                  {detail.assignedDriverName}
                  {detail.assignedVehiclePlate ? ` • ${detail.assignedVehiclePlate}` : ''}
                  {detail.assignedDriverPhone ? ` • ${detail.assignedDriverPhone}` : ''}
                </p>
              )}
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'الجدول الزمني للرحلة' : 'Trip Schedule'}
              </p>
              <p className="mt-1 text-[12px] text-ink-secondary">
                {isAr ? 'التحميل:' : 'Pickup:'}{' '}
                <span dir="ltr" className="tabular-nums">{fmtUtc(detail.pickupWindowStartUtc, lang)}</span>
              </p>
              <p className="mt-0.5 text-[12px] text-ink-secondary">
                {isAr ? 'التسليم:' : 'Deadline:'}{' '}
                <span dir="ltr" className="tabular-nums">{fmtUtc(detail.deliveryDeadlineUtc, lang)}</span>
              </p>
            </div>

            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'توثيق التسليم (ePOD)' : 'Delivery Proof (ePOD)'}
              </p>
              <p className="mt-1 text-[13px] font-bold text-ink">
                {t(`execution:proofStatuses.${detail.deliveryProof.proofStatus}`, {
                  defaultValue: detail.deliveryProof.proofStatus,
                })}
              </p>
              {detail.deliveryProof.receiverName && (
                <p className="mt-0.5 text-[11.5px] text-ink-secondary">
                  {detail.deliveryProof.receiverName}
                  {detail.deliveryProof.receiverPhone ? ` • ${detail.deliveryProof.receiverPhone}` : ''}
                </p>
              )}
            </div>

            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'التسوية والأجرة المالية' : 'Freight Rate & Settlement'}
              </p>
              {hideRate ? (
                <p className="mt-1 text-[12.5px] font-bold text-ink-muted">
                  {isAr ? 'محجوبة — نسخة السائق / المستلم' : 'Hidden — Driver / Receiver Copy'}
                </p>
              ) : (
                <div>
                  <p dir="ltr" className="mt-1 text-[14.5px] font-extrabold tabular-nums text-ink">
                    {fmtMoney(detail.agreedFreightAmount, detail.currencyCode)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    {isAr ? 'صافي الناقل:' : 'Carrier Net:'}{' '}
                    <span dir="ltr" className="tabular-nums">
                      {fmtMoney(detail.estimatedNetPayoutAmount, detail.currencyCode)}
                    </span>
                  </p>
                </div>
              )}
            </div>
          </section>

          <section className="grid grid-cols-3 gap-3 border-t border-line pt-4">
            <div className="rounded-[10px] border border-dashed border-line p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'توقيع المُرسِل / التحميل' : 'Shipper / Pickup'}
              </p>
              <div className="mt-8 border-t border-line-subtle pt-1 text-[10.5px] text-ink-muted">
                {isAr ? 'الاسم والتاريخ والختم' : 'Name, Date & Stamp'}
              </div>
            </div>
            <div className="rounded-[10px] border border-dashed border-line p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'توقيع السائق الناقل' : 'Carrier Driver'}
              </p>
              <div className="mt-8 border-t border-line-subtle pt-1 text-[10.5px] text-ink-muted">
                {isAr ? 'الاسم ورقم اللوحة' : 'Name & Plate #'}
              </div>
            </div>
            <div className="rounded-[10px] border border-dashed border-line p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'توقيع المستلم النهائي' : 'Final Consignee'}
              </p>
              <div className="mt-8 border-t border-line-subtle pt-1 text-[10.5px] text-ink-muted">
                {isAr ? 'تأكيد استلام سليم' : 'Clean Receipt Confirmed'}
              </div>
            </div>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-2 text-[10.5px] text-ink-muted">
            <span>
              {isAr
                ? 'نسخة إشرافية إلكترونية صادرة من منصة حمولة — لا تتضمن رمز التسليم السري OTP.'
                : 'Electronic dispatch document issued by Hamoola — never includes secret delivery OTP.'}
            </span>
            <span dir="ltr" className="font-mono tabular-nums">
              Ref: {detail.escrowOperationId.slice(0, 8).toUpperCase()}
            </span>
          </footer>
        </article>
      </div>
    </CenteredModal>
  );
}
