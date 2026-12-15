import { Maximize2, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import { useState } from 'react';
import type { VerificationRequestItem } from '../../../shared/admin/types.ts';
import { formatHumanValue } from '../domain/verificationSchemas.ts';

interface DocumentViewerPaneProps {
  item: VerificationRequestItem;
  stepDocTypes: string[];
  isAr: boolean;
}

const DOC_LABELS: Record<string, { ar: string; en: string }> = {
  ID_FRONT: { ar: 'بطاقة الهوية الوطنية (الوجه)', en: 'National ID (Front)' },
  ID_BACK: { ar: 'بطاقة الهوية الوطنية (الظهر)', en: 'National ID (Back)' },
  SELFIE_WITH_ID: { ar: 'صورة التحقق الحي مع البطاقة', en: 'Selfie with ID' },
  LICENSE_FRONT: { ar: 'رخصة القيادة (الوجه)', en: 'Driver License (Front)' },
  LICENSE_BACK: { ar: 'رخصة القيادة (الظهر)', en: 'Driver License (Back)' },
  COMMERCIAL_GUARANTEE: { ar: 'الضمان التجاري', en: 'Commercial Guarantee' },
  CR_PDF: { ar: 'السجل التجاري', en: 'Commercial Register' },
  CR_FRONT: { ar: 'السجل التجاري (الوجه)', en: 'Commercial Register (Front)' },
  CR_BACK: { ar: 'السجل التجاري (الظهر)', en: 'Commercial Register (Back)' },
  TAX_CARD: { ar: 'البطاقة الضريبية', en: 'Tax Card' },
  TRANSPORT_LICENSE: { ar: 'ترخيص مزاولة النقل', en: 'Transport License' },
  VEHICLE_FRONT: { ar: 'المركبة من الأمام', en: 'Vehicle Front' },
  VEHICLE_BACK: { ar: 'المركبة من الخلف', en: 'Vehicle Back' },
  VEHICLE_SIDE: { ar: 'المركبة من الجانب', en: 'Vehicle Side' },
  VEHICLE_PLATE: { ar: 'لوحة المركبة', en: 'Vehicle Plate' },
  REG_CARD_FRONT: { ar: 'استمارة السير (الوجه)', en: 'Registration (Front)' },
  REG_CARD_BACK: { ar: 'استمارة السير (الظهر)', en: 'Registration (Back)' },
};

function renderDocumentScanPreview(
  item: VerificationRequestItem,
  docType: string,
  isAr: boolean,
) {
  const d = item.submittedDraft;
  const fullNameOfficial =
    item.id === 'req-id-101'
      ? 'أحمد محمد علي الحميري'
      : [d.first_name, d.second_name, d.third_name, d.last_name]
          .filter(Boolean)
          .join(' ') || item.applicantName;

  if (
    docType === 'ID_FRONT' ||
    docType === 'ID_BACK' ||
    docType === 'SELFIE_WITH_ID'
  ) {
    const nat = formatHumanValue(d.nationality_code, isAr);
    return (
      <svg
        style={{ direction: 'ltr' }}
        viewBox="0 0 500 300"
        className="h-auto w-full max-w-[520px] rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-sm"
      >
        <rect width="500" height="300" rx="14" fill="#FFFFFF" />
        <rect width="500" height="48" rx="14" fill="#1E293B" />
        <rect y="36" width="500" height="12" fill="#1E293B" />
        <text
          x="250"
          y="30"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="14.5"
          fontWeight="bold"
        >
          {docType === 'ID_FRONT'
            ? 'بطاقة الهوية الوطنية — الوجه الأمامي'
            : docType === 'ID_BACK'
              ? 'بطاقة الهوية الوطنية — بيانات الإصدار'
              : 'صورة التحقق الحي مع الهوية'}
        </text>

        {docType === 'SELFIE_WITH_ID' ? (
          <>
            <circle
              cx="155"
              cy="160"
              r="50"
              fill="#F1F5F9"
              stroke="#CBD5E1"
              strokeWidth="2"
            />
            <circle cx="155" cy="145" r="19" fill="#94A3B8" />
            <path d="M118 200 C125 174, 185 174, 192 200" fill="#94A3B8" />
            <rect
              x="236"
              y="112"
              width="228"
              height="118"
              rx="10"
              fill="#EEF2FF"
              stroke="#C7D2FE"
              strokeWidth="1.5"
            />
            <text
              x="350"
              y="150"
              textAnchor="middle"
              fill="#1E1B4B"
              fontSize="14"
              fontWeight="bold"
            >
              {fullNameOfficial}
            </text>
            <text
              x="350"
              y="182"
              textAnchor="middle"
              fill="#4338CA"
              fontSize="14"
              fontWeight="bold"
            >
              {d.id_number ?? '—'}
            </text>
            <text
              x="350"
              y="210"
              textAnchor="middle"
              fill="#64748B"
              fontSize="12"
            >
              مطابقة الوجه والبطاقة
            </text>
          </>
        ) : (
          <>
            <rect
              x="28"
              y="76"
              width="102"
              height="130"
              rx="10"
              fill="#F1F5F9"
              stroke="#E2E8F0"
            />
            <circle cx="79" cy="122" r="22" fill="#94A3B8" />
            <path d="M46 184 C52 160, 106 160, 112 184" fill="#94A3B8" />
            <text x="466" y="92" textAnchor="end" fill="#64748B" fontSize="12">
              الاسم الكامل
            </text>
            <text
              x="466"
              y="118"
              textAnchor="end"
              fill="#0F172A"
              fontSize="16.5"
              fontWeight="bold"
            >
              {fullNameOfficial}
            </text>
            <text
              x="466"
              y="150"
              textAnchor="end"
              fill="#64748B"
              fontSize="12"
            >
              رقم البطاقة والجنسية
            </text>
            <text
              x="466"
              y="174"
              textAnchor="end"
              fill="#4338CA"
              fontSize="16"
              fontWeight="bold"
            >
              {d.id_number ?? '—'} — {nat}
            </text>
            <text
              x="466"
              y="206"
              textAnchor="end"
              fill="#475569"
              fontSize="12.5"
            >
              الميلاد: {d.place_of_birth ?? '—'} • {d.date_of_birth ?? '—'}
            </text>
            <text
              x="466"
              y="234"
              textAnchor="end"
              fill="#475569"
              fontSize="12.5"
            >
              الإصدار: {d.id_issue_date ?? '—'} • الانتهاء: {d.id_expiry_date ?? '—'}
            </text>
            <text
              x="466"
              y="262"
              textAnchor="end"
              fill="#0F172A"
              fontSize="12.5"
              fontWeight="bold"
            >
              {d.id_issuing_authority ?? '—'}
            </text>
          </>
        )}
      </svg>
    );
  }

  if (docType.startsWith('LICENSE_') || docType === 'COMMERCIAL_GUARANTEE') {
    const drvType = formatHumanValue(d.driver_type, isAr);
    const licCat = formatHumanValue(d.license_category, isAr);
    return (
      <svg
        style={{ direction: 'ltr' }}
        viewBox="0 0 500 300"
        className="h-auto w-full max-w-[520px] rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-sm"
      >
        <rect width="500" height="300" rx="14" fill="#FFFFFF" />
        <rect width="500" height="48" rx="14" fill="#312E81" />
        <rect y="36" width="500" height="12" fill="#312E81" />
        <text
          x="250"
          y="30"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="14.5"
          fontWeight="bold"
        >
          {DOC_LABELS[docType]?.ar ?? docType}
        </text>
        <text x="466" y="96" textAnchor="end" fill="#64748B" fontSize="12">
          اسم السائق
        </text>
        <text
          x="466"
          y="122"
          textAnchor="end"
          fill="#0F172A"
          fontSize="16.5"
          fontWeight="bold"
        >
          {item.applicantName}
        </text>
        <text x="466" y="156" textAnchor="end" fill="#64748B" fontSize="12">
          رقم الرخصة الرسمي
        </text>
        <text
          x="466"
          y="182"
          textAnchor="end"
          fill="#4338CA"
          fontSize="17"
          fontWeight="bold"
        >
          {d.license_number ?? '—'}
        </text>
        <text
          x="466"
          y="218"
          textAnchor="end"
          fill="#0F172A"
          fontSize="13"
          fontWeight="bold"
        >
          الفئة: {licCat} • التصنيف: {drvType}
        </text>
        <text x="466" y="248" textAnchor="end" fill="#475569" fontSize="13">
          تاريخ انتهاء الصلاحية: {d.license_expiry_date ?? '—'}
        </text>
      </svg>
    );
  }

  if (
    docType.startsWith('CR_') ||
    docType === 'TAX_CARD' ||
    docType === 'TRANSPORT_LICENSE'
  ) {
    return (
      <svg
        style={{ direction: 'ltr' }}
        viewBox="0 0 500 300"
        className="h-auto w-full max-w-[520px] rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-sm"
      >
        <rect width="500" height="300" rx="14" fill="#FFFFFF" />
        <rect width="500" height="48" rx="14" fill="#1E293B" />
        <rect y="36" width="500" height="12" fill="#1E293B" />
        <text
          x="250"
          y="30"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="14.5"
          fontWeight="bold"
        >
          {DOC_LABELS[docType]?.ar ?? docType}
        </text>
        <text x="466" y="96" textAnchor="end" fill="#64748B" fontSize="12">
          اسم المنشأة
        </text>
        <text
          x="466"
          y="124"
          textAnchor="end"
          fill="#0F172A"
          fontSize="17"
          fontWeight="bold"
        >
          {d.enterprise_name ?? item.applicantName}
        </text>
        <text x="466" y="160" textAnchor="end" fill="#475569" fontSize="13">
          رقم السجل التجاري: {d.commercial_registration_number ?? '—'}
        </text>
        <text x="466" y="190" textAnchor="end" fill="#475569" fontSize="13">
          انتهاء السجل: {d.cr_expiry_date ?? '—'}
        </text>
        {d.transport_license_number && (
          <text
            x="466"
            y="226"
            textAnchor="end"
            fill="#4338CA"
            fontSize="13"
            fontWeight="bold"
          >
            ترخيص النقل: {d.transport_license_number} • ينتهي{' '}
            {d.transport_license_expiry_date}
          </text>
        )}
      </svg>
    );
  }

  const unitLabel = formatHumanValue(d.transport_unit_type, isAr);
  const bodyLabel = formatHumanValue(d.body_type, isAr);

  return (
    <svg
      style={{ direction: 'ltr' }}
      viewBox="0 0 500 300"
      className="h-auto w-full max-w-[520px] rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-sm"
    >
      <rect width="500" height="300" rx="14" fill="#FFFFFF" />
      <rect width="500" height="48" rx="14" fill="#312E81" />
      <rect y="36" width="500" height="12" fill="#312E81" />
      <text
        x="250"
        y="30"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="14.5"
        fontWeight="bold"
      >
        {DOC_LABELS[docType]?.ar ?? docType}
      </text>
      <rect
        x="28"
        y="84"
        width="148"
        height="122"
        rx="12"
        fill="#EEF2FF"
        stroke="#C7D2FE"
        strokeWidth="1.5"
      />
      <text
        x="102"
        y="142"
        textAnchor="middle"
        fill="#1E1B4B"
        fontSize="15"
        fontWeight="bold"
      >
        {d.plate_number ?? '—'}
      </text>
      <text x="102" y="170" textAnchor="middle" fill="#4338CA" fontSize="12">
        {unitLabel}
      </text>
      <text
        x="466"
        y="108"
        textAnchor="end"
        fill="#0F172A"
        fontSize="15"
        fontWeight="bold"
      >
        المالك: {item.applicantName}
      </text>
      <text x="466" y="146" textAnchor="end" fill="#475569" fontSize="13">
        نوع الوحدة: {unitLabel}
      </text>
      <text x="466" y="176" textAnchor="end" fill="#475569" fontSize="13">
        الهيكل: {bodyLabel} • الحمولة: {d.max_load_tons ?? '—'} طن
      </text>
      <text
        x="466"
        y="212"
        textAnchor="end"
        fill="#4338CA"
        fontSize="13"
        fontWeight="bold"
      >
        انتهاء الاستمارة: {d.registration_expiry_date ?? '—'}
      </text>
    </svg>
  );
}

export function DocumentViewerPane({
  item,
  stepDocTypes,
  isAr,
}: DocumentViewerPaneProps) {
  const stepDocs = item.documents.filter((d) =>
    stepDocTypes.includes(d.documentType),
  );
  const docsToShow = stepDocs.length > 0 ? stepDocs : item.documents;

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);

  const safeIdx = Math.min(selectedIdx, Math.max(0, docsToShow.length - 1));
  const currentDoc = docsToShow[safeIdx];

  if (!currentDoc) {
    return null;
  }

  const label = DOC_LABELS[currentDoc.documentType];

  return (
    <div className="flex h-full flex-col rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
        <h3 className="text-[14px] font-bold text-[#0F172A]">
          {isAr ? 'معاينة الوثيقة الحالية: ' : 'Current Document: '}
          <span className="text-[#4338CA]">
            {isAr
              ? label?.ar ?? currentDoc.documentType
              : label?.en ?? currentDoc.documentType}
          </span>
        </h3>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11.5px] font-semibold text-[#475569] hover:bg-[#F1F5F9]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            {isAr ? 'تدوير' : 'Rotate'}
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(80, z - 15))}
            aria-label={isAr ? 'تصغير' : 'Zoom Out'}
            className="cursor-pointer rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] p-1.5 text-[#475569] hover:bg-[#F1F5F9]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[40px] text-center text-[11.5px] font-bold text-[#475569]">
            {zoom}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(150, z + 15))}
            aria-label={isAr ? 'تكبير' : 'Zoom In'}
            className="cursor-pointer rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] p-1.5 text-[#475569] hover:bg-[#F1F5F9]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(100);
              setRotation(0);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11.5px] font-semibold text-[#475569] hover:bg-[#F1F5F9]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            {isAr ? 'ملء الإطار' : 'Reset'}
          </button>
        </div>
      </div>

      <div className="mt-3 flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-[12px] bg-[#F8FAFC] p-4">
        <div
          className="flex w-full justify-center transition-transform duration-200"
          style={{
            transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
          }}
        >
          {renderDocumentScanPreview(item, currentDoc.documentType, isAr)}
        </div>
      </div>

      {docsToShow.length > 1 && (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {docsToShow.map((doc, idx) => {
            const active = idx === safeIdx;
            const docLabel = DOC_LABELS[doc.documentType];
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  setSelectedIdx(idx);
                  setRotation(0);
                }}
                className={[
                  'cursor-pointer rounded-[9px] border px-3 py-1.5 text-[12px] font-semibold transition-colors',
                  active
                    ? 'border-[#4338CA] bg-[#EEF2FF] text-[#312E81]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC]',
                ].join(' ')}
              >
                {isAr
                  ? docLabel?.ar ?? doc.documentType
                  : docLabel?.en ?? doc.documentType}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
