import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  HelpCircle,
  FileText,
  Eye,
  AlertCircle,
  History,
  Shield,
  User,
  Truck,
  Building2,
  IdCard,
} from 'lucide-react';
import { verificationService } from '../services/verificationService';
import type { VerificationReviewDetails, ProfileDocumentView, ProfileDocumentType } from '../types';
import {
  getProfileTypeLabel,
  getVerificationStatusInfo,
  getDocumentTypeLabel,
  getVerificationHistoryEventLabel,
  getVerificationTargetFieldLabel,
} from '../components/verificationUtils';
import { formatDateTime, formatBytes } from '../../../shared/utils/dateUtils';
import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';
import { DocumentLightboxModal } from '../components/DocumentLightboxModal';
import {
  ApproveModal,
  RejectModal,
  ClarificationModal,
} from '../components/DecisionModals';
import { TransportUnitReviewCard } from '../components/TransportUnitReviewCard';
import type { TransportUnitType } from '../types';

const TRANSPORT_DOCUMENT_TYPES = new Set([
  'VehicleFront', 'VehicleBack', 'VehicleSide', 'VehiclePlate', 'VehicleRegistrationFront', 'VehicleRegistrationBack', 'VehicleOwnership',
  'TractorFront', 'TractorBack', 'TractorSide', 'TractorPlate', 'TractorRegistrationFront', 'TractorRegistrationBack', 'TractorOwnership',
  'TrailerFront', 'TrailerBack', 'TrailerSide', 'TrailerPlate', 'TrailerRegistrationFront', 'TrailerRegistrationBack', 'TrailerOwnership',
]);

export const VerificationReviewDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [details, setDetails] = useState<VerificationReviewDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Document Lightbox
  const [selectedDoc, setSelectedDoc] = useState<ProfileDocumentView | null>(null);

  // Decision Modals State
  const [isApproveOpen, setIsApproveOpen] = useState(false);
  const [isRejectOpen, setIsRejectOpen] = useState(false);
  const [isClarificationOpen, setIsClarificationOpen] = useState(false);

  const fetchDetails = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await verificationService.getReviewDetails(id);
      setDetails(data);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'فشل في تحميل تفاصيل ملف التحقق.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  const handleApprove = async () => {
    if (!id) return;
    await verificationService.approve(id);
    setSuccessToast('تم اعتماد ملف التحقق بنجاح وتحديث حالة الحساب.');
    await fetchDetails();
  };

  const handleReject = async (internalReason: string, publicNotes?: string) => {
    if (!id) return;
    await verificationService.reject(id, internalReason, publicNotes);
    setSuccessToast('تم تسجيل قرار رفض الطلب وتوثيق السبب الداخلي بنجاح.');
    await fetchDetails();
  };

  const handleClarification = async (
    publicNotes: string,
    internalReason: string | undefined,
    targetedFields: string[],
    targetedDocuments: ProfileDocumentType[]
  ) => {
    if (!id) return;
    await verificationService.requestClarification(id, publicNotes, internalReason, targetedFields, targetedDocuments);
    setSuccessToast('تم إرسال طلب الاستيضاح وفك قفل التعديل للمستخدم.');
    await fetchDetails();
  };

  const handleTransportUnitReview = async (
    unitType: TransportUnitType,
    action: 'approve' | 'reject' | 'request-clarification',
    decision: Parameters<typeof verificationService.decideTransportUnit>[3]
  ) => {
    if (!id) return;
    await verificationService.decideTransportUnit(id, unitType, action, decision);
    const unitLabel = unitType === 'Tractor' ? 'القاطرة' : unitType === 'Trailer' ? 'المقطورة' : 'المركبة';
    setSuccessToast(action === 'approve' ? `تم اعتماد ${unitLabel} مستقلاً.` : `تم تسجيل طلب التصحيح لـ ${unitLabel} فقط.`);
    await fetchDetails();
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-semibold text-slate-500">جاري قراءة ملف التحقق والوثائق المحمية...</p>
      </div>
    );
  }

  if (errorMessage || !details) {
    return (
      <div className="space-y-4 max-w-xl mx-auto my-12 text-center">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">تعذر عرض ملف التحقق</h2>
        <p className="text-xs text-slate-500 leading-relaxed">{errorMessage || 'الطلب غير موجود'}</p>
        <Button variant="outline" size="sm" onClick={() => navigate('/verifications')}>
          العودة لطابور التحقق
        </Button>
      </div>
    );
  }

  const snapshot = details.currentSubmission;
  const statusInfo = getVerificationStatusInfo(details.status);
  const applicantName = snapshot?.fullName || '—';
  const unitReviews = details.transportUnits ?? [];
  const requiresTrailer = /مقطورة|trailer/i.test(snapshot?.vehicleData?.vehicleType ?? '');
  const hasTrailer = requiresTrailer || Boolean(snapshot?.vehicleData?.trailer);
  const driverUnitCount = hasTrailer ? 2 : snapshot?.vehicleData?.unit ? 1 : 0;
  const driverUnitsApproved = snapshot?.profileType !== 'Driver' ||
    (driverUnitCount > 0 && unitReviews.length === driverUnitCount && unitReviews.every((unit) => unit.status === 'Approved'));
  const hasMissingUnitData = unitReviews.some((review) =>
    review.unitType === 'Trailer' ? !snapshot?.vehicleData?.trailer : !snapshot?.vehicleData?.unit
  );
  const nonTransportDocuments = snapshot?.profileType === 'Driver'
    ? snapshot.documents.filter((document) => !TRANSPORT_DOCUMENT_TYPES.has(document.type))
    : snapshot?.documents ?? [];
  const maxCapacityTons = snapshot?.vehicleData?.maximumCapacityKg == null
    ? null
    : (snapshot.vehicleData.maximumCapacityKg / 1000).toLocaleString('ar-SA', { maximumFractionDigits: 3 });

  return (
    <div className="space-y-8 pb-16">
      {/* Toast Notification */}
      {successToast && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-200 font-semibold animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{successToast}</span>
          </div>
          <button
            onClick={() => setSuccessToast(null)}
            className="text-emerald-600 hover:text-emerald-800 text-xs px-2"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Top Navigation & Status Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/verifications')}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 dark:text-white">
                مراجعة ملف: {applicantName}
              </h1>
              <Badge variant={statusInfo.variant} size="md" dot>
                {statusInfo.label}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
              رقم الحالة: {details.verificationId} • التقديم رقم #{snapshot?.submissionNumber || 1}
            </p>
          </div>
        </div>

        {/* Action Decision Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {details.status === 'Submitted' && (
            <Button
              variant="amber"
              size="sm"
              onClick={() => setIsApproveOpen(true)}
              disabled={!driverUnitsApproved}
              icon={<CheckCircle2 className="w-4 h-4" />}
            >
              اعتماد الحساب
            </Button>
          )}

          {details.status === 'Submitted' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsClarificationOpen(true)}
              icon={<HelpCircle className="w-4 h-4" />}
            >
              طلب استيضاح
            </Button>
          )}

          {details.status === 'Submitted' && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setIsRejectOpen(true)}
              icon={<XCircle className="w-4 h-4" />}
            >
              رفض الطلب
            </Button>
          )}

        </div>
      </div>

      {/* Profile Overview & Metadata Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Applicant Card */}
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black text-lg flex items-center justify-center shrink-0">
              {applicantName.slice(0, 2)}
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white leading-tight">
                {applicantName}
              </h3>
              <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 mt-1">
                {snapshot ? getProfileTypeLabel(snapshot.profileType) : '—'}
              </p>
              <p className="text-[11px] text-slate-400 font-mono mt-1">
                User ID: {details.userId.slice(0, 8)}...
              </p>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">حالة التوثيق:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">{statusInfo.label}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">رقم المحاولة:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">
                المحاولة #{snapshot?.submissionNumber || 1}
              </span>
            </div>
          </div>
        </div>

        {/* Specialized Data: Extracted Credentials */}
        <div className="md:col-span-2 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            {snapshot?.profileType === 'Driver' ? (
              <Truck className="w-4 h-4 text-amber-600" />
            ) : snapshot?.profileType === 'CommercialRequester' || snapshot?.profileType === 'TransportOffice' ? (
              <Building2 className="w-4 h-4 text-amber-600" />
            ) : (
              <IdCard className="w-4 h-4 text-amber-600" />
            )}
            بيانات الملف المستخرجة والمدخلة
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {/* Identity Data */}
            {snapshot?.identityData && (
              <>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">رقم البطاقة / الوثيقة الشخصية:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                    {snapshot.identityData.documentNumber || snapshot.identityData.nationalIdNumber || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">مكان الميلاد / المحافظة:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {snapshot.identityData.birthPlace || snapshot.identityData.city || '—'}
                  </span>
                </div>
              </>
            )}

            {/* Driver Data */}
            {snapshot?.driverLicenseData && (
              <>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">رقم رخصة القيادة:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                    {snapshot.driverLicenseData.licenseNumber || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">نوع الرخصة:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {snapshot.driverLicenseData.licenseType || snapshot.driverLicenseData.category || snapshot.driverLicenseData.licenseCategory || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">حالة الرخصة:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {snapshot.driverLicenseData.licenseStatus || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">جهة إصدار الرخصة:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {snapshot.driverLicenseData.issuingAuthority || '—'}
                  </span>
                </div>
              </>
            )}

            {/* Vehicle Data */}
            {snapshot?.vehicleData && (
              <>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">مجموعة النقل:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {snapshot.vehicleData.vehicleType || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">الحمولة القصوى:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {maxCapacityTons ? `${maxCapacityTons} طن` : '—'}
                  </span>
                </div>
                {snapshot.vehicleData.volumeM3 != null && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-slate-400 block text-[11px]">السعة الحجمية:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100">{snapshot.vehicleData.volumeM3} م³</span>
                  </div>
                )}
              </>
            )}

            {/* Commercial Registry Data */}
            {snapshot?.commercialRegistryData && (
              <>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">الاسم التجاري للمنشأة:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {snapshot.commercialRegistryData.businessName || snapshot.commercialRegistryData.companyName || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">رقم السجل التجاري:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                    {snapshot.commercialRegistryData.registrationNumber || snapshot.commercialRegistryData.commercialRegistrationNumber || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">الرقم الضريبي:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                    {snapshot.commercialRegistryData.taxNumber || snapshot.commercialRegistryData.taxIdentificationNumber || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">نوع النشاط التجاري:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {snapshot.commercialRegistryData.businessActivity || snapshot.commercialRegistryData.businessType || '—'}
                  </span>
                </div>
              </>
            )}

            {/* Transport Office Data */}
            {snapshot?.officeName && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-slate-400 block text-[11px]">اسم مكتب النقل:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{snapshot.officeName}</span>
              </div>
            )}
            {snapshot?.transportLicenseData && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-slate-400 block text-[11px]">ترخيص هيئة النقل والأسطول:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  ترخيص #{snapshot.transportLicenseData.licenseNumber || '—'} (
                  {snapshot.transportLicenseData.registeredFleetCount || 0} شاحنة)
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {snapshot?.profileType === 'Driver' && (
        <section className="space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">مراجعة المركبة ووحدات النقل</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">لكل قاطرة أو مقطورة حالة مستقلة؛ طلب التصحيح يفتح الجزء المحدد فقط.</p>
          </div>
          {unitReviews.length > 0 && snapshot.vehicleData ? (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {unitReviews.map((review) => {
                  const unitData = review.unitType === 'Trailer' ? snapshot.vehicleData?.trailer : snapshot.vehicleData?.unit;
                  if (!unitData) return null;
                  return (
                    <TransportUnitReviewCard
                      key={review.unitType}
                      review={review}
                      data={unitData}
                      documents={snapshot.documents}
                      canReview={details.status === 'Submitted' || details.status === 'ClarificationRequested'}
                      onPreview={setSelectedDoc}
                      onReview={handleTransportUnitReview}
                    />
                  );
                })}
              </div>
              {(hasMissingUnitData || unitReviews.length !== driverUnitCount) && (
                <p className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200">
                  بيانات أو حالة إحدى وحدات النقل ناقصة من استجابة الباك إند؛ تم تعطيل اعتماد الملف حتى تكتمل.
                </p>
              )}
            </>
          ) : (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-4 text-xs text-amber-900 dark:text-amber-200">
              لا تتوفر بيانات وحالات مستقلة لوحدات النقل في هذه اللقطة؛ لا يمكن اعتماد ملف السائق قبل استرجاعها من الباك إند.
            </div>
          )}
        </section>
      )}

      {/* Documents Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-amber-600" />
            المستندات والوثائق الرسمية المرفقة ({nonTransportDocuments.length})
          </h2>
          <span className="text-xs text-slate-500">
            انقر على أي وثيقة لعرضها بحجم كامل والتحقق من صحتها وأختامها
          </span>
        </div>

        {nonTransportDocuments.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-slate-400 text-xs">
            لم يتم إرفاق أي مستندات في هذا الملف.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {nonTransportDocuments.map((doc) => (
              <div
                key={doc.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-amber-500/60 transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 font-bold text-[11px]">
                      {getDocumentTypeLabel(doc.type)}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {formatBytes(doc.length)}
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                    نوع المحتوى: {doc.contentType}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    تاريخ الرفع: {formatDateTime(doc.uploadedAtUtc)}
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-center group-hover:bg-amber-50 dark:group-hover:bg-amber-950/30 group-hover:border-amber-500"
                    onClick={() => setSelectedDoc(doc)}
                    icon={<Eye className="w-4 h-4 text-amber-600" />}
                  >
                    معاينة الوثيقة وتكبيرها
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Verification History & Audit Trail */}
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <History className="w-4 h-4 text-amber-600" />
            سجل التدقيق والتاريخ الإداري للحالة (Audit Trail)
          </h3>
          <span className="text-xs text-slate-400">
            {details.history.length} أحداث مسجلة
          </span>
        </div>

        {details.history.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-4">لا توجد قرارات سابقة مسجلة.</p>
        ) : (
          <div className="space-y-4 relative before:absolute before:inset-y-0 before:right-4 before:w-0.5 before:bg-slate-100 dark:before:bg-slate-800">
            {details.history.map((ev, idx) => (
              <div key={idx} className="relative pr-9">
                <div className="absolute right-2.5 top-1.5 w-3.5 h-3.5 rounded-full bg-amber-500 border-2 border-white dark:border-slate-900" />
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {getVerificationHistoryEventLabel(ev.type, ev.unitType)} (التقديم #{ev.submissionNumber})
                    </span>
                    <span className="text-slate-400 text-[11px] font-mono">
                      {formatDateTime(ev.occurredAtUtc)}
                    </span>
                  </div>

                  {/* Internal Reason (Reviewer only) */}
                  {ev.internalReason && (
                    <div className="p-2.5 rounded-lg bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200/50 dark:border-rose-900/30 text-rose-800 dark:text-rose-300">
                      <div className="flex items-center gap-1 font-bold text-[11px] mb-1">
                        <Shield className="w-3 h-3 text-rose-600" />
                        السبب الداخلي للقرار (Audit / Reviewers):
                      </div>
                      <p className="text-xs leading-relaxed">{ev.internalReason}</p>
                    </div>
                  )}

                  {/* Public Notes (Shown to user) */}
                  {ev.publicNotes && (
                    <div className="p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-900/30 text-amber-900 dark:text-amber-200">
                      <div className="flex items-center gap-1 font-bold text-[11px] mb-1">
                        <User className="w-3 h-3 text-amber-600" />
                        الملاحظات العامة المرسلة للمستخدم:
                      </div>
                      <p className="text-xs leading-relaxed">{ev.publicNotes}</p>
                    </div>
                  )}

                  {((ev.targetedFields?.length ?? 0) > 0 || (ev.targetedDocuments?.length ?? 0) > 0) && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">نطاق التصحيح</p>
                      <div className="flex flex-wrap gap-1.5">
                        {ev.targetedFields?.map((field) => (
                          <span key={field} className="rounded-md bg-white dark:bg-slate-900 px-2 py-1 text-[10px] text-slate-600 dark:text-slate-300">{getVerificationTargetFieldLabel(field, ev.unitType)}</span>
                        ))}
                        {ev.targetedDocuments?.map((documentType) => (
                          <span key={documentType} className="rounded-md bg-white dark:bg-slate-900 px-2 py-1 text-[10px] text-slate-600 dark:text-slate-300">{getDocumentTypeLabel(documentType)}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      <DocumentLightboxModal
        document={selectedDoc}
        onClose={() => setSelectedDoc(null)}
      />

      {/* Decision Dialogs */}
      <ApproveModal
        isOpen={isApproveOpen}
        onClose={() => setIsApproveOpen(false)}
        onConfirm={handleApprove}
        applicantName={applicantName}
      />

      <RejectModal
        isOpen={isRejectOpen}
        onClose={() => setIsRejectOpen(false)}
        onConfirm={handleReject}
        applicantName={applicantName}
      />

      <ClarificationModal
        isOpen={isClarificationOpen}
        onClose={() => setIsClarificationOpen(false)}
        onConfirm={handleClarification}
        applicantName={applicantName}
        profileType={snapshot?.profileType ?? 'IndividualRequester'}
      />

    </div>
  );
};
