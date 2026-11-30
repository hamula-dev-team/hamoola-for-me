import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, FileText, HelpCircle, Shield, Truck, XCircle } from 'lucide-react';
import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';
import { Modal } from '../../../shared/components/ui/Modal';
import type {
  DriverTransportUnitData,
  ProfileDocumentType,
  ProfileDocumentView,
  TransportUnitReviewDecisionRequest,
  TransportUnitReviewView,
  TransportUnitType,
} from '../types';
import { formatBytes, formatDateTime } from '../../../shared/utils/dateUtils';
import { getDocumentTypeLabel } from './verificationUtils';

type UnitAction = 'approve' | 'reject' | 'request-clarification';

interface TransportUnitReviewCardProps {
  review: TransportUnitReviewView;
  data: DriverTransportUnitData;
  documents: ProfileDocumentView[];
  canReview: boolean;
  onPreview: (document: ProfileDocumentView) => void;
  onReview: (unitType: TransportUnitType, action: UnitAction, decision: TransportUnitReviewDecisionRequest) => Promise<void>;
}

const FIELD_OPTIONS: Record<TransportUnitType, { path: string; label: string }[]> = {
  Vehicle: [
    ['Manufacturer', 'الماركة'], ['Model', 'الموديل'], ['Year', 'سنة الصنع'], ['PlateNumber', 'رقم اللوحة'],
    ['ChassisNumber', 'رقم الشاصي'], ['Color', 'اللون'], ['BodyType', 'نوع الهيكل'],
    ['RegistrationCardNumber', 'رقم كرت التسجيل'], ['RegistrationIssueDate', 'تاريخ إصدار الكرت'],
    ['RegistrationExpiryDate', 'تاريخ انتهاء الكرت'], ['RegistrationIssuingAuthority', 'جهة إصدار الكرت'],
  ].map(([key, label]) => ({ path: `VehicleData.Unit.${key}`, label })),
  Tractor: [
    ['Manufacturer', 'الماركة'], ['Model', 'الموديل'], ['Year', 'سنة الصنع'], ['PlateNumber', 'رقم اللوحة'],
    ['ChassisNumber', 'رقم الشاصي'], ['Color', 'اللون'], ['RegistrationCardNumber', 'رقم كرت التسجيل'],
    ['RegistrationIssueDate', 'تاريخ إصدار الكرت'], ['RegistrationExpiryDate', 'تاريخ انتهاء الكرت'],
    ['RegistrationIssuingAuthority', 'جهة إصدار الكرت'],
  ].map(([key, label]) => ({ path: `VehicleData.Unit.${key}`, label })),
  Trailer: [
    ['TrailerType', 'نوع المقطورة'], ['Manufacturer', 'الماركة'], ['Model', 'الموديل'], ['Year', 'سنة الصنع'],
    ['PlateNumber', 'رقم اللوحة'], ['ChassisNumber', 'رقم الشاصي'], ['Color', 'اللون'], ['BodyType', 'نوع الهيكل'],
    ['RegistrationCardNumber', 'رقم كرت التسجيل'], ['RegistrationIssueDate', 'تاريخ إصدار الكرت'],
    ['RegistrationExpiryDate', 'تاريخ انتهاء الكرت'], ['RegistrationIssuingAuthority', 'جهة إصدار الكرت'],
  ].map(([key, label]) => ({ path: `VehicleData.Trailer.${key}`, label })),
};

const DOCUMENT_OPTIONS: Record<TransportUnitType, { type: ProfileDocumentType; label: string }[]> = {
  Vehicle: [
    ['VehicleFront', 'صورة أمامية'], ['VehicleBack', 'صورة خلفية'], ['VehicleSide', 'صورة جانبية'], ['VehiclePlate', 'صورة اللوحة'],
    ['VehicleRegistrationFront', 'وجه كرت التسجيل الأمامي'], ['VehicleRegistrationBack', 'وجه كرت التسجيل الخلفي'], ['VehicleOwnership', 'إثبات الملكية'],
  ].map(([type, label]) => ({ type: type as ProfileDocumentType, label })),
  Tractor: [
    ['TractorFront', 'صورة أمامية'], ['TractorBack', 'صورة خلفية'], ['TractorSide', 'صورة جانبية'], ['TractorPlate', 'صورة اللوحة'],
    ['TractorRegistrationFront', 'وجه كرت التسجيل الأمامي'], ['TractorRegistrationBack', 'وجه كرت التسجيل الخلفي'], ['TractorOwnership', 'إثبات الملكية'],
  ].map(([type, label]) => ({ type: type as ProfileDocumentType, label })),
  Trailer: [
    ['TrailerFront', 'صورة أمامية'], ['TrailerBack', 'صورة خلفية'], ['TrailerSide', 'صورة جانبية'], ['TrailerPlate', 'صورة اللوحة'],
    ['TrailerRegistrationFront', 'وجه كرت التسجيل الأمامي'], ['TrailerRegistrationBack', 'وجه كرت التسجيل الخلفي'], ['TrailerOwnership', 'إثبات الملكية'],
  ].map(([type, label]) => ({ type: type as ProfileDocumentType, label })),
};

const UNIT_LABEL: Record<TransportUnitType, string> = {
  Vehicle: 'المركبة',
  Tractor: 'القاطرة',
  Trailer: 'المقطورة',
};

const STATUS: Record<TransportUnitReviewView['status'], { label: string; variant: 'success' | 'warning' | 'error' | 'amber' }> = {
  UnderReview: { label: 'قيد المراجعة', variant: 'warning' },
  Approved: { label: 'معتمد', variant: 'success' },
  Rejected: { label: 'مرفوض ويحتاج تصحيحًا', variant: 'error' },
  ClarificationRequested: { label: 'مطلوب استكمال', variant: 'amber' },
};

function unitDocumentTypes(unitType: TransportUnitType): ProfileDocumentType[] {
  return DOCUMENT_OPTIONS[unitType].map((item) => item.type);
}

function documentTitle(type: ProfileDocumentType): string {
  return DOCUMENT_OPTIONS.Vehicle.concat(DOCUMENT_OPTIONS.Tractor, DOCUMENT_OPTIONS.Trailer)
    .find((item) => item.type === type)?.label ?? getDocumentTypeLabel(type);
}

export const TransportUnitReviewCard: React.FC<TransportUnitReviewCardProps> = ({
  review,
  data,
  documents,
  canReview,
  onPreview,
  onReview,
}) => {
  const [action, setAction] = useState<UnitAction | null>(null);
  const [targetedFields, setTargetedFields] = useState<string[]>([]);
  const [targetedDocuments, setTargetedDocuments] = useState<ProfileDocumentType[]>([]);
  const [publicNotes, setPublicNotes] = useState('');
  const [internalReason, setInternalReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const title = UNIT_LABEL[review.unitType];
  const status = STATUS[review.status];

  const unitDocs = useMemo(() => {
    const allowedTypes = new Set(unitDocumentTypes(review.unitType));
    const references = new Set([
      data.frontDocumentId, data.backDocumentId, data.sideDocumentId, data.plateDocumentId,
      data.registrationFrontDocumentId, data.registrationBackDocumentId, data.ownershipDocumentId,
    ].filter((id): id is string => Boolean(id)));
    return documents.filter((document) => references.has(document.id) || allowedTypes.has(document.type));
  }, [data, documents, review.unitType]);

  const values: [string, string | number | undefined | null][] = [
    ['الماركة', data.manufacturer], ['الموديل', data.model], ['سنة الصنع', data.year],
    ['رقم اللوحة', data.plateNumber], ['رقم الشاصي', data.chassisNumber], ['اللون', data.color],
    ['نوع الهيكل', data.bodyType], ['رقم كرت التسجيل', data.registrationCardNumber],
    ['جهة الإصدار', data.registrationIssuingAuthority], ['تاريخ الإصدار', data.registrationIssueDate],
    ['تاريخ الانتهاء', data.registrationExpiryDate],
  ];

  const openAction = (nextAction: UnitAction) => {
    setAction(nextAction);
    setTargetedFields([]);
    setTargetedDocuments([]);
    setPublicNotes('');
    setInternalReason('');
    setError(null);
  };

  const closeAction = () => {
    if (isSaving) return;
    setAction(null);
    setError(null);
  };

  const toggleField = (path: string) => setTargetedFields((current) =>
    current.includes(path) ? current.filter((item) => item !== path) : [...current, path]);
  const toggleDocument = (type: ProfileDocumentType) => setTargetedDocuments((current) =>
    current.includes(type) ? current.filter((item) => item !== type) : [...current, type]);

  const confirm = async () => {
    if (!action) return;
    const isCorrection = action !== 'approve';
    if (isCorrection && targetedFields.length === 0 && targetedDocuments.length === 0) {
      setError('حدد حقلًا أو مستندًا واحدًا على الأقل للتصحيح.');
      return;
    }
    if (isCorrection && !publicNotes.trim()) {
      setError('اكتب تعليمات التصحيح التي ستظهر للسائق.');
      return;
    }
    if (action === 'reject' && !internalReason.trim()) {
      setError('سبب الرفض الداخلي مطلوب للتدقيق.');
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await onReview(review.unitType, action, {
        internalReason: internalReason.trim() || undefined,
        publicNotes: publicNotes.trim() || undefined,
        targetedFields: isCorrection ? targetedFields : [],
        targetedDocuments: isCorrection ? targetedDocuments : [],
      });
      setAction(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حفظ قرار مراجعة هذا الجزء.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white">{title}</h3>
            <p className="text-[11px] text-slate-500">حالة ومراجعة مستقلة</p>
          </div>
        </div>
        <Badge variant={status.variant} size="sm" dot>{status.label}</Badge>
      </div>

      {review.publicNotes && (
        <div className="mx-5 mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 text-xs text-amber-900 dark:text-amber-200">
          آخر تعليمات للمستخدم: {review.publicNotes}
        </div>
      )}

      <div className="p-5 space-y-5">
        <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {values.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
              <dt className="text-[11px] text-slate-500">{label}</dt>
              <dd className="mt-1 font-semibold text-xs text-slate-900 dark:text-slate-100 break-words">{value}</dd>
            </div>
          ))}
        </dl>

        <div>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">وثائق {title}</h4>
            <span className="text-[11px] text-slate-500">{unitDocs.length} وثائق</span>
          </div>
          {unitDocs.length === 0 ? (
            <p className="rounded-xl bg-slate-50 dark:bg-slate-800/40 p-4 text-xs text-slate-500">لا توجد وثائق لهذا الجزء.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {unitDocs.map((document) => (
                <div key={document.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                  <div className="min-w-0 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-amber-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">{documentTitle(document.type)}</p>
                      <p className="text-[10px] text-slate-500">{formatBytes(document.length)} · {formatDateTime(document.uploadedAtUtc)}</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => onPreview(document)} aria-label={`معاينة ${documentTitle(document.type)}`}>
                    <Eye className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {review.targetedFields.length + review.targetedDocuments.length > 0 && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-4">
            <p className="text-xs font-bold text-amber-900 dark:text-amber-200">المطلوب تصحيحه في هذا الجزء</p>
            <div className="flex flex-wrap gap-2 mt-2">
              {review.targetedFields.map((field) => (
                <span key={field} className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-200">{FIELD_OPTIONS[review.unitType].find((option) => option.path === field)?.label ?? field}</span>
              ))}
              {review.targetedDocuments.map((document) => (
                <span key={document} className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-200">{documentTitle(document)}</span>
              ))}
            </div>
          </div>
        )}

        {canReview && review.status === 'UnderReview' && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 dark:border-slate-800 pt-4">
            <Button variant="outline" size="sm" onClick={() => openAction('request-clarification')} icon={<HelpCircle className="w-4 h-4" />}>
              طلب استكمال لهذا الجزء
            </Button>
            <Button variant="danger" size="sm" onClick={() => openAction('reject')} icon={<XCircle className="w-4 h-4" />}>
              رفض هذا الجزء
            </Button>
            <Button variant="amber" size="sm" onClick={() => openAction('approve')} icon={<CheckCircle2 className="w-4 h-4" />}>
              اعتماد {title}
            </Button>
          </div>
        )}
      </div>

      <Modal
        isOpen={action !== null}
        onClose={closeAction}
        title={action === 'approve' ? `اعتماد ${title}` : action === 'reject' ? `رفض ${title} مع طلب تصحيح` : `طلب استكمال ${title}`}
        description="يؤثر القرار على هذا الجزء فقط؛ تبقى حالة الجزء الآخر وسجله كما هما."
        size="xl"
        footer={(
          <>
            <Button variant="outline" size="sm" onClick={closeAction} disabled={isSaving}>إلغاء</Button>
            <Button variant={action === 'approve' ? 'amber' : action === 'reject' ? 'danger' : 'primary'} size="sm" onClick={confirm} isLoading={isSaving}>
              {action === 'approve' ? 'تأكيد الاعتماد' : action === 'reject' ? 'تسجيل الرفض وطلب التصحيح' : 'إرسال طلب الاستكمال'}
            </Button>
          </>
        )}
      >
        <div className="space-y-5">
          {error && <p role="alert" className="rounded-xl bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-200">{error}</p>}
          {action !== 'approve' && (
            <>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-2">الحقول المطلوب تصحيحها</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {FIELD_OPTIONS[review.unitType].map((field) => (
                    <label key={field.path} className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 text-xs cursor-pointer">
                      <input type="checkbox" checked={targetedFields.includes(field.path)} onChange={() => toggleField(field.path)} />
                      <span>{field.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-2">الوثائق المطلوب تصحيحها</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {DOCUMENT_OPTIONS[review.unitType].map((document) => (
                    <label key={document.type} className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 text-xs cursor-pointer">
                      <input type="checkbox" checked={targetedDocuments.includes(document.type)} onChange={() => toggleDocument(document.type)} />
                      <span>{document.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                تعليمات التصحيح التي ستظهر للسائق <span className="text-rose-600">*</span>
                <textarea rows={3} value={publicNotes} onChange={(event) => setPublicNotes(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 font-normal" maxLength={1000} />
              </label>
              {action === 'reject' && (
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  السبب الداخلي للرفض <span className="text-rose-600">*</span>
                  <span className="flex items-center gap-1 text-[10px] text-slate-500 font-normal mt-1"><Shield className="w-3 h-3" />لا يظهر للمستخدم</span>
                  <textarea rows={2} value={internalReason} onChange={(event) => setInternalReason(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 font-normal" maxLength={1000} />
                </label>
              )}
            </>
          )}
          {action === 'approve' && (
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">سيُسجّل اعتماد {title} مستقلًا. يلزم اعتماد بقية البيانات والأجزاء قبل اعتماد ملف السائق بالكامل.</p>
          )}
        </div>
      </Modal>
    </section>
  );
};
