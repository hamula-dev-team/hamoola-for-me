import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import {
  formatMoneyAmount,
  formatUtcTimestamp,
  type UiLang,
} from '../../marketplace/utils/marketplaceFormatting.ts';

export interface WaybillDataProps {
  publicLoadNumber: string;
  statusLabel: string;
  isOutbound?: boolean;
  /** NEVER pass or print ExternalClientName/ExternalClientReference per DB-PH01-048 Blind Waybill policy. */
  issuerName: string;
  carrierName: string;
  driverName?: string | null;
  driverPhone?: string | null;
  vehiclePlate?: string | null;
  originSummary: string;
  destinationSummary: string;
  pickupWindowUtc?: string | null;
  deliveryDeadlineUtc?: string | null;
  cargoSummary?: string | null;
  weightKg?: number | null;
  handlingInstructions?: string | null;
  agreedFreightAmount?: number | null;
  netPayoutAmount?: number | null;
  currencyCode?: string | null;
  epodStatusLabel?: string | null;
  receiverName?: string | null;
  receiverPhone?: string | null;
  escrowReference?: string | null;
}

interface DispatchOrderWaybillModalProps {
  open: boolean;
  onClose: () => void;
  data: WaybillDataProps;
}

/**
 * Printable A4 Bilingual eCMR / Dispatch Order Waybill (PartnerWeb).
 * Security & Commercial Invariants:
 *  - NEVER prints ExternalClientName or ExternalClientReference (DB-PH01-048 Blind Waybill).
 *  - NEVER prints plaintext Delivery OTP digits.
 *  - Includes 1-click "Hide Freight Amount (Driver / Receiver Copy)" rate-blind toggle.
 */
export function DispatchOrderWaybillModal({
  open,
  onClose,
  data,
}: DispatchOrderWaybillModalProps) {
  const { i18n } = useTranslation();
  const lang: UiLang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const [hideRate, setHideRate] = useState(false);

  if (!open) return null;

  const isAr = lang === 'ar';
  const generatedAt = formatUtcTimestamp(new Date().toISOString(), lang);

  const handlePrint = () => {
    window.print();
  };

  return (
    <CenteredModal
      open={open}
      onClose={onClose}
      title={isAr ? 'أمر التشغيل وبوليصة الشحن' : 'Dispatch Order & Digital Waybill'}
      closeAriaLabel={isAr ? 'إغلاق' : 'Close'}
      size="lg"
    >
      <div className="space-y-4">
        {/* Controls Toolbar (hidden in @media print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-bold text-ink">
            <input
              id="partner-waybill-hide-rate"
              type="checkbox"
              checked={hideRate}
              onChange={(e) => setHideRate(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>
              {isAr
                ? 'إخفاء الأجرة المالية (نسخة السائق / المستلم)'
                : 'Hide freight rate (Driver / Receiver Copy)'}
            </span>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="partner-btn-press inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
            >
              <AppIcon name="file-text" size="xs" />
              <span>{isAr ? 'طباعة أو حفظ' : 'Print / Save'}</span>
            </button>
          </div>
        </div>

        {/* Printable A4 Sheet */}
        <article
          id="hamoola-printable-waybill"
          className="waybill-print-sheet space-y-4 rounded-[14px] border border-line bg-surface p-5 text-ink"
        >
          {/* Header */}
          <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
            <div>
              <p className="text-[11px] font-bold tracking-wide text-primary-text">
                {isAr ? 'بوابة حمولة للنقل البري' : 'HAMOOLA FREIGHT PLATFORM'}
              </p>
              <h2 className="mt-1 text-[18px] font-extrabold text-ink">
                {data.isOutbound
                  ? (isAr ? 'بوليصة الشحن — نسخة الناقل' : 'Carrier Copy Dispatch Waybill')
                  : (isAr ? 'أمر التشغيل وبوليصة الشحن' : 'Dispatch Order & Digital Waybill')}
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
              <p className="mt-0.5 text-[11.5px] font-bold text-primary-text">
                {data.statusLabel}
              </p>
            </div>
          </header>

          {data.isOutbound && (
            <div className="rounded-[10px] border border-primary-border bg-primary-soft px-3 py-2 text-[11.5px] font-semibold text-primary-text">
              {isAr
                ? 'تنبيه سرية العميل: هذه الوثيقة صادرة باسم شركة النقل المنسّقة وتُحجب فيها بيانات العميل النهائي.'
                : 'Blind Waybill Notice: Issued under the coordinating transport company; end-client commercial identity is strictly omitted.'}
            </div>
          )}

          {/* Parties & Driver Grid */}
          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'الجهة المنسّقة / مالك الطلب' : 'Dispatching Party / Order Owner'}
              </p>
              <p className="mt-1 text-[13.5px] font-extrabold text-ink">{data.issuerName}</p>
            </div>
            <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'شريك النقل المنفّذ / السائق' : 'Executing Carrier / Driver'}
              </p>
              <p className="mt-1 text-[13.5px] font-extrabold text-ink">{data.carrierName}</p>
              {data.driverName && (
                <p className="mt-1 text-[12px] text-ink-secondary">
                  {data.driverName}
                  {data.vehiclePlate ? ` • ${data.vehiclePlate}` : ''}
                  {data.driverPhone ? (
                    <>
                      {' • '}
                      <span dir="ltr" className="tabular-nums">{data.driverPhone}</span>
                    </>
                  ) : null}
                </p>
              )}
            </div>
          </section>

          {/* Route & Schedule */}
          <section className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'محطة التحميل' : 'Pickup Origin'}
              </p>
              <p className="mt-1 text-[13px] font-bold text-ink">{data.originSummary}</p>
              {data.pickupWindowUtc && (
                <p className="mt-1 text-[11.5px] text-ink-muted">
                  {isAr ? 'موعد التحميل:' : 'Pickup:'}{' '}
                  <span dir="ltr" className="tabular-nums">
                    {formatUtcTimestamp(data.pickupWindowUtc, lang)}
                  </span>
                </p>
              )}
            </div>

            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'محطة التفريغ' : 'Dropoff Destination'}
              </p>
              <p className="mt-1 text-[13px] font-bold text-ink">{data.destinationSummary}</p>
              {data.deliveryDeadlineUtc && (
                <p className="mt-1 text-[11.5px] text-ink-muted">
                  {isAr ? 'الموعد المستهدف للتسليم:' : 'Target Delivery:'}{' '}
                  <span dir="ltr" className="tabular-nums">
                    {formatUtcTimestamp(data.deliveryDeadlineUtc, lang)}
                  </span>
                </p>
              )}
            </div>
          </section>

          {/* Cargo & Financial Strip */}
          <section className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'مواصفات الشحنة' : 'Cargo Specification'}
              </p>
              <p className="mt-1 text-[13px] font-bold text-ink">
                {data.cargoSummary || (isAr ? 'بضاعة عامة موثّقة' : 'Verified Freight Cargo')}
              </p>
              {typeof data.weightKg === 'number' && data.weightKg > 0 && (
                <p dir="ltr" className="mt-0.5 text-[12px] font-semibold tabular-nums text-ink-secondary">
                  {isAr
                    ? `${(data.weightKg / 1000).toFixed(2)} طن (${data.weightKg} كجم)`
                    : `${(data.weightKg / 1000).toFixed(2)} T (${data.weightKg} kg)`}
                </p>
              )}
            </div>

            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'توثيق التسليم' : 'Delivery Proof'}
              </p>
              <p className="mt-1 text-[13px] font-bold text-ink">
                {data.epodStatusLabel || (isAr ? 'يُوثّق عند التسليم عبر المنصة' : 'Verified digitally at dropoff')}
              </p>
              {data.receiverName && (
                <p className="mt-0.5 text-[11.5px] text-ink-secondary">
                  {data.receiverName}
                  {data.receiverPhone ? ` • ${data.receiverPhone}` : ''}
                </p>
              )}
            </div>

            <div className="rounded-[10px] border border-line-subtle p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'الأجرة المالية' : 'Freight Rate'}
              </p>
              {hideRate ? (
                <p className="mt-1 text-[12.5px] font-bold text-ink-muted">
                  {isAr ? 'محجوبة — نسخة السائق / المستلم' : 'Hidden — Driver / Receiver Copy'}
                </p>
              ) : typeof data.agreedFreightAmount === 'number' && data.currencyCode ? (
                <div>
                  <p dir="ltr" className="mt-1 text-[14px] font-extrabold tabular-nums text-ink">
                    {formatMoneyAmount(data.agreedFreightAmount, data.currencyCode, lang)}
                  </p>
                  {typeof data.netPayoutAmount === 'number' && (
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      {isAr ? 'صافي المستحق:' : 'Net Payout:'}{' '}
                      <span dir="ltr" className="tabular-nums">
                        {formatMoneyAmount(data.netPayoutAmount, data.currencyCode, lang)}
                      </span>
                    </p>
                  )}
                </div>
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

          {/* 3-Party Signature Boxes */}
          <section className="grid grid-cols-3 gap-3 border-t border-line pt-4">
            <div className="rounded-[10px] border border-dashed border-line p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'توقيع المُرسِل / التحميل' : 'Shipper / Pickup Sign-off'}
              </p>
              <div className="mt-8 border-t border-line-subtle pt-1 text-[10.5px] text-ink-muted">
                {isAr ? 'الاسم والتاريخ والختم' : 'Name, Date & Stamp'}
              </div>
            </div>
            <div className="rounded-[10px] border border-dashed border-line p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'توقيع السائق الناقل' : 'Carrier Driver Sign-off'}
              </p>
              <div className="mt-8 border-t border-line-subtle pt-1 text-[10.5px] text-ink-muted">
                {isAr ? 'الاسم ورقم اللوحة' : 'Name & Plate #'}
              </div>
            </div>
            <div className="rounded-[10px] border border-dashed border-line p-3">
              <p className="text-[11px] font-bold text-ink-muted">
                {isAr ? 'توقيع المستلم النهائي' : 'Consignee / Receiver Sign-off'}
              </p>
              <div className="mt-8 border-t border-line-subtle pt-1 text-[10.5px] text-ink-muted">
                {isAr ? 'تأكيد استلام سليم' : 'Clean Receipt Confirmed'}
              </div>
            </div>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-2 text-[10.5px] text-ink-muted">
            <span>
              {isAr
                ? 'وثيقة إلكترونية صادرة من منصة حمولة — لا تتضمن رمز التسليم السري.'
                : 'Electronic dispatch document issued by Hamoola — never includes secret delivery code.'}
            </span>
            {data.escrowReference && (
              <span className="tabular-nums">
                {isAr ? 'المرجع:' : 'Ref:'}{' '}
                <span dir="ltr" className="font-mono">{data.escrowReference.slice(-8).toUpperCase()}</span>
              </span>
            )}
          </footer>
        </article>
      </div>
    </CenteredModal>
  );
}
