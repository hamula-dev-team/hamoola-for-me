import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';

export interface ShipperWaybillDataProps {
  publicLoadNumber: string;
  statusLabel: string;
  isAwardedOrFunded: boolean;
  shipperName: string;
  carrierName: string;
  originCityLabel: string;
  originFacility?: string | null;
  originAddress?: string | null;
  originContactName?: string | null;
  originContactPhone?: string | null;
  destinationCityLabel: string;
  destinationFacility?: string | null;
  destinationAddress?: string | null;
  destinationContactName?: string | null;
  destinationContactPhone?: string | null;
  pickupWindowUtc?: string | null;
  deliveryDeadlineUtc?: string | null;
  cargoCategoryLabel?: string | null;
  weightKg?: number | null;
  handlingInstructions?: string | null;
  agreedFreightAmount?: number | null;
  currencyCode?: string | null;
  escrowReference?: string | null;
}

interface DispatchOrderWaybillModalProps {
  open: boolean;
  onClose: () => void;
  data: ShipperWaybillDataProps;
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
 * Single-page A4 Bilingual eCMR / Dispatch Order Waybill for ShipperWeb.
 * Security & Progressive Disclosure Invariants:
 *  - Masks exact facility address & contact phones before award/funding.
 *  - NEVER prints plaintext Delivery OTP.
 *  - Includes 1-click "Hide Freight Amount (Driver / Receiver Copy)" rate-blind toggle.
 */
export function DispatchOrderWaybillModal({
  open,
  onClose,
  data,
}: DispatchOrderWaybillModalProps) {
  const { i18n } = useTranslation();
  const lang: 'ar' | 'en' = i18n.language === 'en' ? 'en' : 'ar';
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
              id="shipper-waybill-hide-rate"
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
            className="shipper-btn-press inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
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
                {data.publicLoadNumber}
              </p>
              <p className="mt-0.5 text-[11.5px] font-bold text-primary-text">{data.statusLabel}</p>
            </div>
          </header>

          {!data.isAwardedOrFunded && (
            <div className="rounded-[10px] border border-warning-border bg-warning-bg px-3 py-2 text-[11.5px] font-semibold text-warning-strong">
              {isAr
                ? 'نسخة معاينة قبل الترسية: تُحجب العناوين التفصيلية وأرقام التواصل تلقائياً حتى اكتمال الترسية والضمان المالي.'
                : 'Pre-Award Preview: Detailed street addresses and contact phones remain masked until award & escrow funding.'}
            </div>
          )}

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'الشاحن / مالك الشحنة' : 'Shipper / Consignor'}
              </p>
              <p className="mt-1 text-[13.5px] font-extrabold text-ink">{data.shipperName}</p>
            </div>
            <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'شريك النقل المنفّذ' : 'Assigned Carrier'}
              </p>
              <p className="mt-1 text-[13.5px] font-extrabold text-ink">{data.carrierName}</p>
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'محطة التحميل (Origin)' : 'Pickup Origin'}
              </p>
              <p className="mt-1 text-[13.5px] font-bold text-ink">{data.originCityLabel}</p>
              {data.isAwardedOrFunded ? (
                <>
                  {data.originFacility && <p className="mt-0.5 text-[12px] text-ink-secondary">{data.originFacility}</p>}
                  {data.originAddress && <p className="mt-0.5 text-[11.5px] text-ink-muted">{data.originAddress}</p>}
                  {data.originContactName && (
                    <p className="mt-1 text-[11.5px] text-ink-secondary">
                      {data.originContactName}
                      {data.originContactPhone ? ` • ${data.originContactPhone}` : ''}
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-0.5 text-[11.5px] text-ink-muted">
                  {isAr ? 'العنوان التفصيلي محجوب قبل الترسية' : 'Exact address masked pre-award'}
                </p>
              )}
              {data.pickupWindowUtc && (
                <p className="mt-1 text-[11.5px] text-ink-muted">
                  {isAr ? 'نافذة التحميل:' : 'Pickup:'}{' '}
                  <span dir="ltr" className="tabular-nums">{fmtUtc(data.pickupWindowUtc, lang)}</span>
                </p>
              )}
            </div>

            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'محطة التفريغ (Destination)' : 'Dropoff Destination'}
              </p>
              <p className="mt-1 text-[13.5px] font-bold text-ink">{data.destinationCityLabel}</p>
              {data.isAwardedOrFunded ? (
                <>
                  {data.destinationFacility && <p className="mt-0.5 text-[12px] text-ink-secondary">{data.destinationFacility}</p>}
                  {data.destinationAddress && <p className="mt-0.5 text-[11.5px] text-ink-muted">{data.destinationAddress}</p>}
                  {data.destinationContactName && (
                    <p className="mt-1 text-[11.5px] text-ink-secondary">
                      {data.destinationContactName}
                      {data.destinationContactPhone ? ` • ${data.destinationContactPhone}` : ''}
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-0.5 text-[11.5px] text-ink-muted">
                  {isAr ? 'العنوان التفصيلي محجوب قبل الترسية' : 'Exact address masked pre-award'}
                </p>
              )}
              {data.deliveryDeadlineUtc && (
                <p className="mt-1 text-[11.5px] text-ink-muted">
                  {isAr ? 'موعد التسليم:' : 'Deadline:'}{' '}
                  <span dir="ltr" className="tabular-nums">{fmtUtc(data.deliveryDeadlineUtc, lang)}</span>
                </p>
              )}
            </div>
          </section>

          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'مواصفات الشحنة' : 'Cargo Specification'}
              </p>
              <p className="mt-1 text-[13px] font-bold text-ink">
                {data.cargoCategoryLabel || (isAr ? 'بضاعة عامة موثّقة' : 'Verified Freight Cargo')}
              </p>
              {typeof data.weightKg === 'number' && data.weightKg > 0 && (
                <p dir="ltr" className="mt-0.5 text-[12px] font-semibold tabular-nums text-ink-secondary">
                  {(data.weightKg / 1000).toFixed(2)} T ({data.weightKg} kg)
                </p>
              )}
            </div>

            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'أجرة النقل المتفق عليها' : 'Agreed Freight Rate'}
              </p>
              {hideRate ? (
                <p className="mt-1 text-[12.5px] font-bold text-ink-muted">
                  {isAr ? 'محجوبة — نسخة السائق / المستلم' : 'Hidden — Driver / Receiver Copy'}
                </p>
              ) : typeof data.agreedFreightAmount === 'number' && data.currencyCode ? (
                <p dir="ltr" className="mt-1 text-[15px] font-extrabold tabular-nums text-ink">
                  {fmtMoney(data.agreedFreightAmount, data.currencyCode)}
                </p>
              ) : (
                <p className="mt-1 text-[12.5px] text-ink-muted">—</p>
              )}
            </div>
          </section>

          {data.handlingInstructions && (
            <section className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'تعليمات المناولة والسلامة' : 'Handling & Safety Instructions'}
              </p>
              <p className="mt-1 text-[12.5px] text-ink-secondary">{data.handlingInstructions}</p>
            </section>
          )}

          <section className="grid grid-cols-3 gap-3 border-t border-line pt-4">
            <div className="rounded-[10px] border border-dashed border-line p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'توقيع الشاحن / المستودع' : 'Shipper / Warehouse'}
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
                ? 'وثيقة إلكترونية صادرة من منصة حمولة — لا تتضمن رمز التسليم السري OTP.'
                : 'Electronic dispatch document issued by Hamoola — never includes secret delivery OTP.'}
            </span>
            {data.escrowReference && (
              <span dir="ltr" className="font-mono tabular-nums">
                Ref: {data.escrowReference.slice(0, 8).toUpperCase()}
              </span>
            )}
          </footer>
        </article>
      </div>
    </CenteredModal>
  );
}
