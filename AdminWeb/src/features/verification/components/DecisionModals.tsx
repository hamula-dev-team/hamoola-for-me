import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, HelpCircle, RotateCcw, AlertTriangle, Shield, User } from 'lucide-react';
import { Modal } from '../../../shared/components/ui/Modal';
import { Button } from '../../../shared/components/ui/Button';
import type { ProfileDocumentType, UserProfileType } from '../types';

// ----------------------------------------------------------------------------
// 1. APPROVE MODAL
// ----------------------------------------------------------------------------
interface ApproveModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  applicantName: string;
}

export const ApproveModal: React.FC<ApproveModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  applicantName,
}) => {
  const [isLoading, setIsLoading] = useState(false);

  const handleConfirm = async () => {
    setIsLoading(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="تأكيد اعتماد طلب التحقق"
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
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-300 text-center leading-relaxed">
          هل أنت متأكد من مطابقة جميع الوثائق والبيانات واعتماد حساب{' '}
          <strong className="text-slate-900 dark:text-white font-bold">{applicantName}</strong>؟
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
          سيتم تسجيل اسمك كمراجع إداري في سجل التدقيق وإشعار المستخدم باعتماد حسابه.
        </p>
      </div>
    </Modal>
  );
};

// ----------------------------------------------------------------------------
// 2. REJECT MODAL (Strict Separation: InternalReason vs PublicNotes)
// ----------------------------------------------------------------------------
interface RejectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (internalReason: string, publicNotes?: string) => Promise<void>;
  applicantName: string;
}

export const RejectModal: React.FC<RejectModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  applicantName,
}) => {
  const [internalReason, setInternalReason] = useState('');
  const [publicNotes, setPublicNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleConfirm = async () => {
    if (!internalReason.trim()) {
      setError('السبب الداخلي للرفض إلزامي لأغراض الرقابة والتدقيق.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await onConfirm(internalReason.trim(), publicNotes.trim() || undefined);
      setInternalReason('');
      setPublicNotes('');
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
      title="رفض طلب التحقق"
      description={`الطلب المقدم من: ${applicantName}`}
      size="md"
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
            تأكيد الرفض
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

        {/* Internal Reason (Mandatory) */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white mb-1.5">
            <Shield className="w-3.5 h-3.5 text-rose-600" />
            <span>السبب الداخلي للرفض (سري للمراجعين والإدارة)</span>
            <span className="text-rose-500 mr-1">*</span>
          </label>
          <textarea
            rows={3}
            value={internalReason}
            onChange={(e) => setInternalReason(e.target.value)}
            placeholder="مثال: وثيقة رخصة القيادة مشتبه في تعديلها رقمياً أو غير مطابقة لقاعدة بيانات المرور..."
            className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-3 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            هذا الحقل مسجل حصرياً في سجلات التدقيق الإداري الداخلي (Audit Trail) ولا يظهر للمستخدم نهائياً.
          </p>
        </div>

        {/* Public Notes (Optional) */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white mb-1.5">
            <User className="w-3.5 h-3.5 text-amber-600" />
            <span>ملاحظات عامة للمستخدم (اختياري)</span>
          </label>
          <textarea
            rows={2}
            value={publicNotes}
            onChange={(e) => setPublicNotes(e.target.value)}
            placeholder="مثال: نأسف لعدم قبول الطلب لعدم وضوح صورة رخصة القيادة. يمكنك رفع صورة أوضح عند إعادة التقديم."
            className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-3 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            هذا النص سيظهر للمستخدم في تطبيق الموبايل لتوضيح سبب رفض طلبه.
          </p>
        </div>
      </div>
    </Modal>
  );
};

// ----------------------------------------------------------------------------
// 3. CLARIFICATION MODAL (Mandatory PublicNotes)
// ----------------------------------------------------------------------------
interface ClarificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (publicNotes: string, internalReason: string | undefined, targetedFields: string[], targetedDocuments: ProfileDocumentType[]) => Promise<void>;
  applicantName: string;
  profileType: UserProfileType;
}

const CLARIFICATION_FIELDS: Record<UserProfileType, { path: string; label: string }[]> = {
  IndividualRequester: [
    ['IdentityData.FullName', 'الاسم الكامل'], ['IdentityData.DocumentType', 'نوع الهوية'],
    ['IdentityData.Nationality', 'الجنسية'], ['IdentityData.DocumentNumber', 'رقم الهوية'],
    ['IdentityData.IssuingAuthority', 'جهة الإصدار'], ['IdentityData.IssueDate', 'تاريخ الإصدار'],
    ['IdentityData.ExpiryDate', 'تاريخ الانتهاء'], ['IdentityData.BirthPlace', 'مكان الميلاد'], ['IdentityData.BirthDate', 'تاريخ الميلاد'],
  ].map(([path, label]) => ({ path, label })),
  CommercialRequester: [
    ['IdentityData.FullName', 'الاسم الكامل'], ['IdentityData.DocumentNumber', 'رقم الهوية'],
    ['IdentityData.Nationality', 'الجنسية'], ['IdentityData.IssuingAuthority', 'جهة إصدار الهوية'],
    ['CommercialRegistryData.BusinessName', 'اسم المنشأة'], ['CommercialRegistryData.RegistrationNumber', 'رقم السجل التجاري'],
    ['CommercialRegistryData.LegalForm', 'الشكل القانوني'], ['CommercialRegistryData.BusinessActivity', 'النشاط التجاري'],
    ['CommercialRegistryData.IssuingOffice', 'جهة إصدار السجل'], ['CommercialRegistryData.RegistrationDate', 'تاريخ القيد'],
    ['CommercialRegistryData.RenewalOrExpiryDate', 'تاريخ التجديد أو الانتهاء'], ['CommercialRegistryData.RegisteredAddress', 'العنوان المسجل'],
    ['CommercialRegistryData.TaxNumber', 'الرقم الضريبي'], ['RepresentativeData.FullName', 'اسم المفوض'],
    ['RepresentativeData.IdentityDocumentNumber', 'رقم هوية المفوض'],
  ].map(([path, label]) => ({ path, label })),
  Driver: [
    ['IdentityData.FullName', 'الاسم الكامل'], ['IdentityData.DocumentNumber', 'رقم الهوية'],
    ['IdentityData.Nationality', 'الجنسية'], ['IdentityData.IssuingAuthority', 'جهة إصدار الهوية'],
    ['DriverLicenseData.LicenseNumber', 'رقم رخصة القيادة'], ['DriverLicenseData.LicenseType', 'نوع الرخصة'],
    ['DriverLicenseData.LicenseStatus', 'حالة الرخصة'], ['DriverLicenseData.IssuingAuthority', 'جهة إصدار الرخصة'],
    ['DriverLicenseData.IssueDate', 'تاريخ إصدار الرخصة'], ['DriverLicenseData.ExpiryDate', 'تاريخ انتهاء الرخصة'],
    ['VehicleData.VehicleType', 'نوع المركبة'], ['VehicleData.MaximumCapacityKg', 'الحمولة القصوى'], ['VehicleData.VolumeM3', 'السعة الحجمية'],
  ].map(([path, label]) => ({ path, label })),
  TransportOffice: [
    ['IdentityData.FullName', 'اسم المالك'], ['IdentityData.DocumentNumber', 'رقم هوية المالك'],
    ['CommercialRegistryData.BusinessName', 'اسم المنشأة'], ['CommercialRegistryData.RegistrationNumber', 'رقم السجل التجاري'],
    ['CommercialRegistryData.LegalForm', 'الشكل القانوني'], ['CommercialRegistryData.BusinessActivity', 'النشاط التجاري'],
    ['CommercialRegistryData.RegisteredAddress', 'العنوان المسجل'], ['TransportLicenseData.LicenseNumber', 'رقم ترخيص النقل'],
    ['TransportLicenseData.ExpiryDate', 'تاريخ انتهاء ترخيص النقل'],
  ].map(([path, label]) => ({ path, label })),
};

const CLARIFICATION_DOCUMENTS: Record<UserProfileType, { type: ProfileDocumentType; label: string }[]> = {
  IndividualRequester: [
    ['PersonalPhoto', 'الصورة الشخصية'], ['IdentityFront', 'وجه الهوية الأمامي'], ['IdentityBack', 'وجه الهوية الخلفي'], ['IdentitySelfie', 'صورة التحقق الذاتي'],
  ].map(([type, label]) => ({ type: type as ProfileDocumentType, label })),
  CommercialRequester: [
    ['PersonalPhoto', 'الصورة الشخصية'], ['IdentityFront', 'وجه الهوية الأمامي'], ['IdentityBack', 'وجه الهوية الخلفي'], ['IdentitySelfie', 'صورة التحقق الذاتي'],
    ['CommercialRegistryFront', 'وجه السجل الأمامي'], ['CommercialRegistryBack', 'وجه السجل الخلفي'],
    ['CommercialRegistryPdf', 'ملف السجل التجاري'], ['TaxCard', 'البطاقة الضريبية'], ['RepresentativeAuthorization', 'تفويض الممثل'],
  ].map(([type, label]) => ({ type: type as ProfileDocumentType, label })),
  Driver: [
    ['PersonalPhoto', 'الصورة الشخصية'], ['IdentityFront', 'وجه الهوية الأمامي'], ['IdentityBack', 'وجه الهوية الخلفي'], ['IdentitySelfie', 'صورة التحقق الذاتي'],
    ['DriverLicenseFront', 'وجه رخصة القيادة الأمامي'], ['DriverLicenseBack', 'وجه رخصة القيادة الخلفي'],
  ].map(([type, label]) => ({ type: type as ProfileDocumentType, label })),
  TransportOffice: [
    ['PersonalPhoto', 'الصورة الشخصية'], ['IdentityFront', 'وجه الهوية الأمامي'], ['IdentityBack', 'وجه الهوية الخلفي'], ['IdentitySelfie', 'صورة التحقق الذاتي'],
    ['CommercialRegistryFront', 'وجه السجل الأمامي'], ['CommercialRegistryBack', 'وجه السجل الخلفي'],
    ['CommercialRegistryPdf', 'ملف السجل التجاري'], ['TransportLicenseDocument', 'ترخيص مزاولة نشاط النقل'],
  ].map(([type, label]) => ({ type: type as ProfileDocumentType, label })),
};

export const ClarificationModal: React.FC<ClarificationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  applicantName,
  profileType,
}) => {
  const [publicNotes, setPublicNotes] = useState('');
  const [internalReason, setInternalReason] = useState('');
  const [targetedFields, setTargetedFields] = useState<string[]>([]);
  const [targetedDocuments, setTargetedDocuments] = useState<ProfileDocumentType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setPublicNotes('');
    setInternalReason('');
    setTargetedFields([]);
    setTargetedDocuments([]);
    setError(null);
  }, [isOpen]);

  const handleConfirm = async () => {
    if (!publicNotes.trim()) {
      setError('الملاحظات والتعليمات العامة للمستخدم إلزامية لتوضيح المطلوب منه بدقة.');
      return;
    }
    if (targetedFields.length === 0 && targetedDocuments.length === 0) {
      setError('حدد حقلًا أو مستندًا واحدًا على الأقل لفتحه للتصحيح.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await onConfirm(publicNotes.trim(), internalReason.trim() || undefined, targetedFields, targetedDocuments);
      setPublicNotes('');
      setInternalReason('');
      setTargetedFields([]);
      setTargetedDocuments([]);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل إرسال طلب الاستيضاح.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="طلب استيضاح وإعادة رفع مستندات"
      description={`الطلب المقدم من: ${applicantName}`}
      size="xl"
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
            icon={<HelpCircle className="w-4 h-4" />}
          >
            إرسال طلب الاستيضاح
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

        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
            سيُفتح للمستخدم تصحيح الحقول والوثائق المحددة أدناه فقط، ويبقى باقي الملف مقفلاً أثناء المراجعة.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-2">الحقول المطلوب تصحيحها</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {CLARIFICATION_FIELDS[profileType].map((field) => (
              <label key={field.path} className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 text-xs cursor-pointer">
                <input type="checkbox" checked={targetedFields.includes(field.path)} onChange={() => setTargetedFields((current) => current.includes(field.path) ? current.filter((path) => path !== field.path) : [...current, field.path])} />
                <span>{field.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-2">الوثائق المطلوب استبدالها</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {CLARIFICATION_DOCUMENTS[profileType].map((document) => (
              <label key={document.type} className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 text-xs cursor-pointer">
                <input type="checkbox" checked={targetedDocuments.includes(document.type)} onChange={() => setTargetedDocuments((current) => current.includes(document.type) ? current.filter((type) => type !== document.type) : [...current, document.type])} />
                <span>{document.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Public Notes (Mandatory) */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white mb-1.5">
            <User className="w-3.5 h-3.5 text-amber-600" />
            <span>تعليمات واضحة للمستخدم (تظهر في التطبيق)</span>
            <span className="text-rose-500 mr-1">*</span>
          </label>
          <textarea
            rows={3}
            value={publicNotes}
            onChange={(e) => setPublicNotes(e.target.value)}
            placeholder="مثال: يرجى رفع صورة واضحة للوجه الخلفي من رخصة القيادة، مع التأكد من إظهار تاريخ الانتهاء وختم المرور."
            className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-3 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
        </div>

        {/* Internal Reason (Optional) */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            <Shield className="w-3.5 h-3.5 text-slate-500" />
            <span>سبب الاستيضاح الداخلي (سجل التدقيق فقط - اختياري)</span>
          </label>
          <textarea
            rows={2}
            value={internalReason}
            onChange={(e) => setInternalReason(e.target.value)}
            placeholder="مثال: صورة الرخصة غير مقروءة جزئياً في قسم القيود الطبية."
            className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-3 focus:outline-none focus:ring-2 focus:ring-slate-500/20"
          />
        </div>
      </div>
    </Modal>
  );
};

// ----------------------------------------------------------------------------
// 4. REOPEN MODAL (Mandatory InternalReason)
// ----------------------------------------------------------------------------
interface ReopenModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (internalReason: string) => Promise<void>;
  applicantName: string;
}

export const ReopenModal: React.FC<ReopenModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  applicantName,
}) => {
  const [internalReason, setInternalReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleConfirm = async () => {
    if (!internalReason.trim()) {
      setError('سبب إعادة فتح الطلب إلزامي لتوثيقه في سجل التدقيق.');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await onConfirm(internalReason.trim());
      setInternalReason('');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'فشل إعادة فتح الطلب.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="إعادة فتح ملف تحقق مرفوض"
      description={`الطلب المقدم من: ${applicantName}`}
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
            icon={<RotateCcw className="w-4 h-4" />}
          >
            تأكيد إعادة الفتح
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

        <div>
          <label className="block text-xs font-bold text-slate-900 dark:text-white mb-1.5">
            سبب إعادة فتح الملف <span className="text-rose-500 mr-1">*</span>
          </label>
          <textarea
            rows={3}
            value={internalReason}
            onChange={(e) => setInternalReason(e.target.value)}
            placeholder="مثال: تم التواصل من قبل الإدارة العليا وقبول التوضيح المقدم، أو تم تحديث المستند من جهة الإصدار..."
            className="w-full text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white p-3 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
          />
        </div>
      </div>
    </Modal>
  );
};
