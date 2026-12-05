import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  FileCheck2,
  AlertTriangle,
} from 'lucide-react';
import { Modal } from '../../../shared/components/ui/Modal';
import { Button } from '../../../shared/components/ui/Button';
import type {
  DocumentAuditItem,
  DocumentAuditStatus,
  RejectionReasonInput,
  RejectionTargetType,
  RejectVerificationCaseRequest,
  ReviewDocumentRequest,
} from '../types';
import { getDocumentTypeLabel } from './verificationUtils';

// ----------------------------------------------------------------------------
// 1. APPROVE MODAL
// ----------------------------------------------------------------------------
interface ApproveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (notes?: string) => Promise<void>;
  applicantName: string;
}

export const ApproveModal: React.FC<ApproveModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  applicantName,
}) => {
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleConfirm = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await onConfirm(notes.trim() || undefined);
      setNotes('');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل اعتماد الحالة.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="تأكيد اعتماد حالة التحقق"
      size="sm"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            إلغاء
          </Button>
          <Button
            variant="amber"
            size="sm"
            onClick={handleConfirm}
            isLoading={isLoading}
            icon={<CheckCircle2 className="w-4 h-4" />}
          >
            تأكيد الاعتماد النهائي
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 font-medium">
            {error}
          </div>
        )}
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-300 text-center leading-relaxed">
          هل أنت متأكد من مطابقة جميع الوثائق والبيانات واعتماد حالة{' '}
          <strong className="text-slate-900 dark:text-white font-bold">{applicantName}</strong>؟
        </p>
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            ملاحظات الاعتماد (اختياري)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="مثال: تم التحقق من جميع الوثائق والبيانات بنجاح..."
            className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
        </div>
      </div>
    </Modal>
  );
};

// ----------------------------------------------------------------------------
// 2. REJECT MODAL (Structured RejectionReasons required by Backend)
// ----------------------------------------------------------------------------
interface RejectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (request: RejectVerificationCaseRequest) => Promise<void>;
  applicantName: string;
  documents: DocumentAuditItem[];
}

const DEFAULT_REASON: RejectionReasonInput = {
  targetType: 'Document',
  targetIdentifier: '',
  reasonCode: 'BLURRY_IMAGE',
  description: '',
  requiresReplacement: true,
};

const COMMON_REASON_CODES = [
  { code: 'BLURRY_IMAGE', label: 'صورة غير واضحة (BLURRY_IMAGE)' },
  { code: 'EXPIRED_DOCUMENT', label: 'وثيقة منتهية الصلاحية (EXPIRED_DOCUMENT)' },
  { code: 'MISMATCHED_DATA', label: 'بيانات غير مطابقة (MISMATCHED_DATA)' },
  { code: 'INCOMPLETE_DOCUMENT', label: 'وثيقة ناقصة أو مقصوصة (INCOMPLETE_DOCUMENT)' },
  { code: 'INVALID_DOCUMENT', label: 'وثيقة غير صالحة (INVALID_DOCUMENT)' },
  { code: 'MISSING_CLARIFICATION', label: 'يتطلب توضيحاً إضافياً (MISSING_CLARIFICATION)' },
];

export const RejectModal: React.FC<RejectModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  applicantName,
  documents,
}) => {
  const [notes, setNotes] = useState('');
  const [reasons, setReasons] = useState<RejectionReasonInput[]>([{ ...DEFAULT_REASON }]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const documentsRef = useRef(documents);
  documentsRef.current = documents;

  useEffect(() => {
    if (!isOpen) return;
    const currentDocuments = documentsRef.current;
    const flaggedDocs = currentDocuments.filter(
      (d) =>
        d.auditStatus === 'Rejected' ||
        d.auditStatus === 'RequiresResubmissionOrClarification'
    );
    if (flaggedDocs.length > 0) {
      setReasons(
        flaggedDocs.map((d) => ({
          targetType: 'Document',
          targetIdentifier: d.documentId,
          reasonCode: d.reasonCode || 'BLURRY_IMAGE',
          description: d.reviewerNotes || `${getDocumentTypeLabel(d.documentType)} يتطلب إعادة رفع`,
          requiresReplacement: true,
        }))
      );
    } else {
      setReasons([
        {
          ...DEFAULT_REASON,
          targetIdentifier: currentDocuments[0]?.documentId || '',
        },
      ]);
    }
    setNotes('');
    setError(null);
  }, [isOpen]);

  const updateReason = (index: number, patch: Partial<RejectionReasonInput>) => {
    setReasons((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const addReason = () => {
    setReasons((prev) => [
      ...prev,
      {
        ...DEFAULT_REASON,
        targetIdentifier: documents[0]?.documentId || '',
      },
    ]);
  };

  const removeReason = (index: number) => {
    setReasons((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  };

  const handleConfirm = async () => {
    const validReasons = reasons.map((r) => ({
      ...r,
      targetIdentifier: r.targetIdentifier?.trim() || null,
      reasonCode: r.reasonCode.trim(),
      description: r.description.trim(),
    }));

    if (validReasons.length === 0) {
      setError('يجب إضافة سبب رفض واحد على الأقل.');
      return;
    }

    const incomplete = validReasons.find((r) => !r.reasonCode || !r.description);
    if (incomplete) {
      setError('يرجى إدخال رمز السبب والوصف لكل بند رفض.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await onConfirm({
        notes: notes.trim() || undefined,
        rejectionReasons: validReasons,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل تنفيذ الرفض.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="رفض حالة التحقق وإعادة فتح المسودة"
      description={`الحالة الخاصة بـ: ${applicantName}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            إلغاء
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={handleConfirm}
            isLoading={isLoading}
            icon={<XCircle className="w-4 h-4" />}
          >
            تأكيد الرفض وإرسال الأسباب
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 font-medium">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            أسباب الرفض المهيكلة (إلزامي بند واحد على الأقل)
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addReason}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            إضافة سبب
          </Button>
        </div>

        <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
          {reasons.map((reason, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-500">
                  بند الرفض #{idx + 1}
                </span>
                {reasons.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeReason(idx)}
                    className="text-rose-500 hover:text-rose-700 p-1 rounded-lg"
                    title="حذف البند"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    نوع الهدف (TargetType)
                  </label>
                  <select
                    value={reason.targetType}
                    onChange={(e) =>
                      updateReason(idx, {
                        targetType: e.target.value as RejectionTargetType,
                        targetIdentifier:
                          e.target.value === 'Document'
                            ? documents[0]?.documentId || ''
                            : '',
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs"
                  >
                    <option value="Document">مستند (Document)</option>
                    <option value="Field">حقل بيانات (Field)</option>
                    <option value="GeneralClarification">توضيح عام (GeneralClarification)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {reason.targetType === 'Document'
                      ? 'المستند المستهدف'
                      : 'معرّف الهدف (اختياري)'}
                  </label>
                  {reason.targetType === 'Document' && documents.length > 0 ? (
                    <select
                      value={reason.targetIdentifier || ''}
                      onChange={(e) => updateReason(idx, { targetIdentifier: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs"
                    >
                      <option value="">— اختر مستنداً —</option>
                      {documents.map((doc) => (
                        <option key={doc.documentId} value={doc.documentId}>
                          {getDocumentTypeLabel(doc.documentType)} ({doc.fileName})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={reason.targetIdentifier || ''}
                      onChange={(e) => updateReason(idx, { targetIdentifier: e.target.value })}
                      placeholder={
                        reason.targetType === 'Field'
                          ? 'مثال: IdentityData.DocumentNumber'
                          : 'معرّف إضافي إن وجد'
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs"
                    />
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    رمز السبب (ReasonCode) *
                  </label>
                  <select
                    value={
                      COMMON_REASON_CODES.some((c) => c.code === reason.reasonCode)
                        ? reason.reasonCode
                        : 'CUSTOM'
                    }
                    onChange={(e) => {
                      if (e.target.value !== 'CUSTOM') {
                        updateReason(idx, { reasonCode: e.target.value });
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs mb-1"
                  >
                    {COMMON_REASON_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                    <option value="CUSTOM">رمز مخصص...</option>
                  </select>
                  <input
                    type="text"
                    value={reason.reasonCode}
                    onChange={(e) => updateReason(idx, { reasonCode: e.target.value })}
                    placeholder="ReasonCode"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-xs font-mono"
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={reason.requiresReplacement}
                      onChange={(e) =>
                        updateReason(idx, { requiresReplacement: e.target.checked })
                      }
                      className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                    />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      يتطلب استبدال / إعادة رفع (RequiresReplacement)
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  وصف السبب للمستخدم (Description) *
                </label>
                <textarea
                  rows={2}
                  value={reason.description}
                  onChange={(e) => updateReason(idx, { description: e.target.value })}
                  placeholder="مثال: صورة الهوية الوطنية غير واضحة ومقصوصة من الأطراف، يرجى إعادة تصويرها بوضوح."
                  className="w-full text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-2.5"
                />
              </div>
            </div>
          ))}
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            ملاحظات المراجع العامة (Notes — اختياري)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات إضافية حول قرار الرفض..."
            className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-2.5"
          />
        </div>
      </div>
    </Modal>
  );
};

// ----------------------------------------------------------------------------
// 3. DOCUMENT REVIEW MODAL (PUT /{id}/documents/{documentId}/review)
// ----------------------------------------------------------------------------
interface DocumentReviewModalProps {
  document: DocumentAuditItem | null;
  onClose: () => void;
  onConfirm: (documentId: string, request: ReviewDocumentRequest) => Promise<void>;
}

export const DocumentReviewModal: React.FC<DocumentReviewModalProps> = ({
  document,
  onClose,
  onConfirm,
}) => {
  const [status, setStatus] = useState<DocumentAuditStatus>('Rejected');
  const [reasonCode, setReasonCode] = useState('BLURRY_IMAGE');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!document) return;
    setStatus(
      document.auditStatus === 'PendingReview' ? 'Rejected' : document.auditStatus
    );
    setReasonCode(document.reasonCode || 'BLURRY_IMAGE');
    setNotes(document.reviewerNotes || '');
    setError(null);
  }, [document]);

  if (!document) return null;

  const requiresReasonCode =
    status === 'Rejected' || status === 'RequiresResubmissionOrClarification';

  const handleSubmit = async () => {
    if (requiresReasonCode && !reasonCode.trim()) {
      setError('رمز السبب (ReasonCode) إلزامي عند رفض المستند أو طلب إعادة رفعه.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await onConfirm(document.documentId, {
        status,
        reasonCode: requiresReasonCode ? reasonCode.trim() : null,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ تقييم المستند.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(document)}
      onClose={onClose}
      title="تقييم المستند"
      description={getDocumentTypeLabel(document.documentType)}
      size="sm"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            إلغاء
          </Button>
          <Button
            variant="amber"
            size="sm"
            onClick={handleSubmit}
            isLoading={isLoading}
            icon={<FileCheck2 className="w-4 h-4" />}
          >
            حفظ التقييم
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-xs">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-medium">
            {error}
          </div>
        )}

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            حالة فحص المستند
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as DocumentAuditStatus)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5"
          >
            <option value="Accepted">مقبول (Accepted)</option>
            <option value="Rejected">مرفوض (Rejected)</option>
            <option value="RequiresResubmissionOrClarification">
              يتطلب إعادة رفع / توضيح (RequiresResubmissionOrClarification)
            </option>
          </select>
        </div>

        {requiresReasonCode && (
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              رمز السبب (ReasonCode) *
            </label>
            <input
              type="text"
              value={reasonCode}
              onChange={(e) => setReasonCode(e.target.value)}
              placeholder="مثال: BLURRY_IMAGE"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 font-mono"
            />
          </div>
        )}

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            ملاحظات المراجع (اختياري)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ملاحظات حول وضوح المستند أو صحته..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5"
          />
        </div>
      </div>
    </Modal>
  );
};
