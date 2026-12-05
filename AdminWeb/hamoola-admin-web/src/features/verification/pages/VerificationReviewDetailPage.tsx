import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  FileText,
  Eye,
  AlertCircle,
  Truck,
  Building2,
  IdCard,
  Lock,
  RefreshCw,
  Unlock,
  Clock,
  Check,
  FileCheck2,
} from 'lucide-react';
import { ApiError } from '../../../core/api/apiClient';
import { verificationService } from '../services/verificationService';
import type {
  DocumentAuditItem,
  ReviewDocumentRequest,
  RejectVerificationCaseRequest,
  VerificationCaseDetail,
  VerificationDecisionResult,
  VerificationQueueItem,
} from '../types';
import {
  getAccountTypeLabel,
  getCaseStatusInfo,
  getDecisionTypeLabel,
  getDocumentAuditStatusInfo,
  getDocumentTypeLabel,
  getDraftSubjectTypeLabel,
  getProcessingStatusLabel,
  parseSnapshotPayload,
} from '../components/verificationUtils';
import { formatDateTime, formatBytes } from '../../../shared/utils/dateUtils';
import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';
import { DocumentLightboxModal } from '../components/DocumentLightboxModal';
import {
  ApproveModal,
  DocumentReviewModal,
  RejectModal,
} from '../components/DecisionModals';

const CLAIM_STORAGE_PREFIX = 'hamoola_verification_claim_';

function getStoredClaimId(caseId: string): string | null {
  try {
    return sessionStorage.getItem(`${CLAIM_STORAGE_PREFIX}${caseId}`);
  } catch {
    return null;
  }
}

function setStoredClaimId(caseId: string, claimId: string | null): void {
  try {
    if (claimId) {
      sessionStorage.setItem(`${CLAIM_STORAGE_PREFIX}${caseId}`, claimId);
    } else {
      sessionStorage.removeItem(`${CLAIM_STORAGE_PREFIX}${caseId}`);
    }
  } catch {
    // Ignore storage errors
  }
}

export const VerificationReviewDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queueItem = (location.state as { queueItem?: VerificationQueueItem } | null)?.queueItem;

  const [claimId, setClaimId] = useState<string | null>(() =>
    id ? getStoredClaimId(id) : null
  );
  const [claimExpiresAtUtc, setClaimExpiresAtUtc] = useState<string | null>(null);
  const [details, setDetails] = useState<VerificationCaseDetail | null>(null);
  const [decisionResult, setDecisionResult] = useState<VerificationDecisionResult | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isClaiming, setIsClaiming] = useState(false);
  const [isRenewing, setIsRenewing] = useState(false);
  const [isReleasing, setIsReleasing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorStatusCode, setErrorStatusCode] = useState<number | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Modals
  const [selectedDoc, setSelectedDoc] = useState<DocumentAuditItem | null>(null);
  const [reviewingDoc, setReviewingDoc] = useState<DocumentAuditItem | null>(null);
  const [isApproveOpen, setIsApproveOpen] = useState(false);
  const [isRejectOpen, setIsRejectOpen] = useState(false);

  const loadWithClaim = useCallback(
    async (caseId: string, activeClaimId: string) => {
      const data = await verificationService.getCaseDetails(caseId, activeClaimId);
      setDetails(data);
      setClaimExpiresAtUtc(data.claimExpiresAtUtc ?? null);
      setErrorMessage(null);
      setErrorStatusCode(null);
      return data;
    },
    []
  );

  const claimAndLoad = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setIsClaiming(true);
    setErrorMessage(null);
    setErrorStatusCode(null);

    try {
      const existingClaimId = getStoredClaimId(id);
      if (existingClaimId) {
        try {
          await loadWithClaim(id, existingClaimId);
          setClaimId(existingClaimId);
          return;
        } catch (err: unknown) {
          if (err instanceof ApiError && [400, 403, 409].includes(err.statusCode)) {
            setStoredClaimId(id, null);
            setClaimId(null);
          } else {
            throw err;
          }
        }
      }

      const claim = await verificationService.claimCase(id);
      setStoredClaimId(id, claim.claimId);
      setClaimId(claim.claimId);
      setClaimExpiresAtUtc(claim.expiresAtUtc);
      await loadWithClaim(id, claim.claimId);
    } catch (err: unknown) {
      const status = err instanceof ApiError ? err.statusCode : null;
      setErrorStatusCode(status);
      setErrorMessage(
        err instanceof Error ? err.message : 'تعذر استلام وتحميل تفاصيل حالة التحقق.'
      );
    } finally {
      setIsLoading(false);
      setIsClaiming(false);
    }
  }, [id, loadWithClaim]);

  useEffect(() => {
    claimAndLoad();
  }, [claimAndLoad]);

  const handleClaimError = (err: unknown, fallback: string) => {
    if (err instanceof ApiError && (err.statusCode === 409 || err.statusCode === 403 || err.statusCode === 400)) {
      if (id) {
        setStoredClaimId(id, null);
      }
      setClaimId(null);
      setErrorStatusCode(err.statusCode);
      setErrorMessage(err.message);
      return;
    }
    setErrorMessage(err instanceof Error ? err.message : fallback);
  };

  const handleRenewClaim = async () => {
    if (!id || !claimId) return;
    setIsRenewing(true);
    try {
      const res = await verificationService.renewClaim(id, claimId);
      setClaimExpiresAtUtc(res.expiresAtUtc);
      setSuccessToast('تم تمديد مهلة استلام الحالة بنجاح.');
    } catch (err: unknown) {
      handleClaimError(err, 'تعذر تمديد مهلة الاستلام.');
    } finally {
      setIsRenewing(false);
    }
  };

  const handleReleaseClaim = async () => {
    if (!id || !claimId) return;
    setIsReleasing(true);
    try {
      await verificationService.releaseClaim(id, claimId, 'Released by reviewer');
      setStoredClaimId(id, null);
      setClaimId(null);
      navigate('/verifications');
    } catch (err: unknown) {
      handleClaimError(err, 'تعذر تحرير الحالة.');
    } finally {
      setIsReleasing(false);
    }
  };

  const handleDocumentReview = async (
    documentId: string,
    request: ReviewDocumentRequest
  ) => {
    if (!id || !claimId) return;
    try {
      await verificationService.reviewDocument(id, documentId, claimId, request);
      setSuccessToast('تم حفظ تقييم المستند بنجاح.');
      await loadWithClaim(id, claimId);
    } catch (err: unknown) {
      handleClaimError(err, 'تعذر حفظ تقييم المستند.');
      throw err;
    }
  };

  const handleApprove = async (notes?: string) => {
    if (!id || !claimId) return;
    try {
      const result = await verificationService.approveCase(id, claimId, { notes });
      setDecisionResult(result);
      setStoredClaimId(id, null);
      setClaimId(null);
      setSuccessToast('تم اعتماد حالة التحقق بنجاح وتحديث حالة الحساب.');
      setDetails((prev) =>
        prev
          ? {
              ...prev,
              status: 'Completed',
              activeClaimId: null,
              isClaimActive: false,
            }
          : prev
      );
    } catch (err: unknown) {
      handleClaimError(err, 'فشل اعتماد حالة التحقق.');
      throw err;
    }
  };

  const handleReject = async (request: RejectVerificationCaseRequest) => {
    if (!id || !claimId) return;
    try {
      const result = await verificationService.rejectCase(id, claimId, request);
      setDecisionResult(result);
      setStoredClaimId(id, null);
      setClaimId(null);
      setSuccessToast('تم رفض الحالة وإعادة فتح المسودة للمستخدم مع أسباب الرفض.');
      setDetails((prev) =>
        prev
          ? {
              ...prev,
              status: 'RejectedWaitingAction',
              activeClaimId: null,
              isClaimActive: false,
            }
          : prev
      );
    } catch (err: unknown) {
      handleClaimError(err, 'فشل رفض حالة التحقق.');
      throw err;
    }
  };

  const parsedPayload = useMemo(
    () => parseSnapshotPayload(details?.snapshot?.snapshotDataPayload),
    [details?.snapshot?.snapshotDataPayload]
  );

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-semibold text-slate-500">
          {isClaiming
            ? 'جاري استلام الحالة (Claim) وقراءة تفاصيل التحقق...'
            : 'جاري تحميل تفاصيل الحالة والوثائق...'}
        </p>
      </div>
    );
  }

  if (errorMessage && !details) {
    return (
      <div className="space-y-4 max-w-xl mx-auto my-12 text-center p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {errorStatusCode === 409
            ? 'تعذر استلام الحالة (تعارض أو حالة مغلقة)'
            : errorStatusCode === 403
              ? 'غير مصرح لك بالوصول لهذه الحالة'
              : 'تعذر عرض حالة التحقق'}
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {errorMessage}
        </p>
        {queueItem && (
          <div className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3">
            صاحب الطلب: <strong className="text-slate-800 dark:text-slate-200">{queueItem.fullName}</strong> •{' '}
            {getAccountTypeLabel(queueItem.accountType)}
          </div>
        )}
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button variant="amber" size="sm" onClick={claimAndLoad} icon={<RefreshCw className="w-4 h-4" />}>
            إعادة محاولة الاستلام (Claim)
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('/verifications')}>
            العودة لطابور التحقق
          </Button>
        </div>
      </div>
    );
  }

  if (!details) return null;

  const statusInfo = getCaseStatusInfo(details.status);
  const subjectLabel = getDraftSubjectTypeLabel(details.draftSubjectType);
  const applicantName = details.fullName || parsedPayload.fullName || '—';
  const canDecide = details.status === 'Claimed' && Boolean(claimId);
  const maxCapacityTons =
    parsedPayload.vehicleData?.maximumCapacityKg == null
      ? null
      : (parsedPayload.vehicleData.maximumCapacityKg / 1000).toLocaleString('ar-SA', {
          maximumFractionDigits: 3,
        });

  return (
    <div className="space-y-6 pb-16">
      {/* Success Toast */}
      {successToast && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-200 font-semibold">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{successToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessToast(null)}
            className="text-emerald-600 hover:text-emerald-800 text-xs px-2"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Error / Claim Expiration Banner */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={claimAndLoad}
            icon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            إعادة استلام الحالة (Claim)
          </Button>
        </div>
      )}

      {/* Decision Result Banner */}
      {decisionResult && (
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border-2 border-amber-400/60 shadow-xs space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
              <CheckCircle2 className="w-5 h-5 text-amber-500" />
              <span>{getDecisionTypeLabel(decisionResult.decisionType)}</span>
            </div>
            <Badge variant="info" size="sm">
              {getProcessingStatusLabel(decisionResult.processingStatus)}
            </Badge>
          </div>
          <p className="text-slate-500 font-mono">
            Decision ID: {decisionResult.decisionId} • {formatDateTime(decisionResult.decidedAtUtc)}
          </p>
          {decisionResult.reviewNotes && (
            <p className="text-slate-700 dark:text-slate-300">
              الملاحظات: {decisionResult.reviewNotes}
            </p>
          )}
          {decisionResult.rejectionReasons.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
              <span className="font-bold text-rose-600">أسباب الرفض المسجلة:</span>
              <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300">
                {decisionResult.rejectionReasons.map((r, i) => (
                  <li key={i}>
                    <span className="font-mono text-[11px]">{r.reasonCode}</span> — {r.description}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Top Navigation & Decision Buttons */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/verifications')}
            aria-label="العودة لطابور التحقق"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 dark:text-white">
                مراجعة حالة: {applicantName}
              </h1>
              <Badge variant={statusInfo.variant} size="md" dot>
                {statusInfo.label}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
              Case: {details.caseId} • التقديم رقم #{details.submissionNumber}
              {details.reopenCount > 0 ? ` • مرات إعادة الفتح: ${details.reopenCount}` : ''}
            </p>
          </div>
        </div>

        {/* Decision Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {canDecide && (
            <>
              <Button
                variant="amber"
                size="sm"
                onClick={() => setIsApproveOpen(true)}
                icon={<CheckCircle2 className="w-4 h-4" />}
              >
                اعتماد الحالة
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setIsRejectOpen(true)}
                icon={<XCircle className="w-4 h-4" />}
              >
                رفض الحالة
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Active Claim Status Bar */}
      {claimId && details.status === 'Claimed' && (
        <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-200">
            <Lock className="w-4 h-4 text-amber-600 shrink-0" />
            <div>
              <span className="font-bold">الحالة مستلمة بواسطتك</span>
              {details.activeReviewerName && (
                <span className="mr-2">({details.activeReviewerName})</span>
              )}
              {claimExpiresAtUtc && (
                <span className="flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300 mt-0.5 font-mono">
                  <Clock className="w-3 h-3" />
                  تنتهي المهلة: {formatDateTime(claimExpiresAtUtc)}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRenewClaim}
              isLoading={isRenewing}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              تمديد المهلة
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReleaseClaim}
              isLoading={isReleasing}
              icon={<Unlock className="w-3.5 h-3.5" />}
            >
              تحرير الحالة
            </Button>
          </div>
        </div>
      )}

      {/* Profile Overview & Extracted Snapshot Data */}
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
                {getAccountTypeLabel(details.accountType)}
                {subjectLabel ? ` — ${subjectLabel}` : ''}
              </p>
              {details.phoneNumber && (
                <p className="text-xs text-slate-600 dark:text-slate-300 font-mono mt-1" dir="ltr">
                  {details.phoneNumber}
                </p>
              )}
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
                المحاولة #{details.submissionNumber}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">تاريخ التقديم:</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {formatDateTime(details.submittedAtUtc)}
              </span>
            </div>
          </div>
        </div>

        {/* Snapshot Data */}
        <div className="md:col-span-2 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            {details.accountType === 'Driver' ? (
              <Truck className="w-4 h-4 text-amber-600" />
            ) : details.accountType === 'IndividualMerchant' ||
              details.accountType === 'CompanyMerchant' ||
              details.accountType === 'TransportOffice' ||
              details.accountType === 'TransportCompany' ? (
              <Building2 className="w-4 h-4 text-amber-600" />
            ) : (
              <IdCard className="w-4 h-4 text-amber-600" />
            )}
            بيانات اللقطة المستخرجة والمدخلة
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {parsedPayload.identityData && (
              <>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">رقم البطاقة / الوثيقة الشخصية:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                    {parsedPayload.identityData.documentNumber ||
                      parsedPayload.identityData.nationalIdNumber ||
                      '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">مكان الميلاد / المحافظة:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {parsedPayload.identityData.birthPlace ||
                      parsedPayload.identityData.city ||
                      '—'}
                  </span>
                </div>
              </>
            )}

            {parsedPayload.driverLicenseData && (
              <>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">رقم رخصة القيادة:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                    {parsedPayload.driverLicenseData.licenseNumber || '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">نوع الرخصة:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {parsedPayload.driverLicenseData.licenseType ||
                      parsedPayload.driverLicenseData.category ||
                      parsedPayload.driverLicenseData.licenseCategory ||
                      '—'}
                  </span>
                </div>
              </>
            )}

            {parsedPayload.vehicleData && (() => {
              const v = parsedPayload.vehicleData;
              const u = v.unit ?? v;
              const tr = v.trailer;
              const manufacturer = u.manufacturer || v.make || v.manufacturer;
              const model = u.model || v.model;
              const year = u.year || v.manufactureYear || v.year || v.modelYear;
              const plateNumber = u.plateNumber || v.plateNumber;
              const chassisNumber = u.chassisNumber || v.chassisNumber;
              const color = u.color || v.color;
              const bodyType = u.bodyType || v.bodyType;
              const trailerType = tr?.trailerType || u.trailerType || v.trailerType;
              const regCard = u.registrationCardNumber || v.registrationCardNumber;
              const regIssue = u.registrationIssueDate || v.registrationIssueDate;
              const regExpiry = u.registrationExpiryDate || v.registrationExpiryDate;
              const regAuth = u.registrationIssuingAuthority || v.registrationIssuingAuthority;

              return (
                <>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-slate-400 block text-[11px]">نوع المركبة:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {v.vehicleType || '—'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-slate-400 block text-[11px]">الحمولة القصوى:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {maxCapacityTons
                        ? `${maxCapacityTons} طن`
                        : v.maxPayload
                          ? `${v.maxPayload} ${v.payloadUnit || ''}`.trim()
                          : '—'}
                    </span>
                  </div>
                  {manufacturer && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">الشركة المصنعة:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">{manufacturer}</span>
                    </div>
                  )}
                  {model && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">الموديل:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">{model}</span>
                    </div>
                  )}
                  {year && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">سنة الصنع:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">{year}</span>
                    </div>
                  )}
                  {plateNumber && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">لوحة المركبة / القاطرة:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">{plateNumber}</span>
                    </div>
                  )}
                  {chassisNumber && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">رقم الهيكل (الشاسيه):</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">{chassisNumber}</span>
                    </div>
                  )}
                  {color && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">اللون:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">{color}</span>
                    </div>
                  )}
                  {bodyType && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">نوع الهيكل / الصندوق:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">{bodyType}</span>
                    </div>
                  )}
                  {trailerType && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">نوع المقطورة:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">{trailerType}</span>
                    </div>
                  )}
                  {tr?.plateNumber && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">لوحة المقطورة:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">{tr.plateNumber}</span>
                    </div>
                  )}
                  {regCard && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">رقم بطاقة التسجيل:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">{regCard}</span>
                    </div>
                  )}
                  {regAuth && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">جهة إصدار التسجيل:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">{regAuth}</span>
                    </div>
                  )}
                  {regIssue && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">تاريخ إصدار التسجيل:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">{regIssue}</span>
                    </div>
                  )}
                  {regExpiry && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                      <span className="text-slate-400 block text-[11px]">تاريخ انتهاء التسجيل:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">{regExpiry}</span>
                    </div>
                  )}
                </>
              );
            })()}

            {parsedPayload.representativeData && (
              <>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">اسم المفوض / الممثل:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {parsedPayload.representativeData.fullName ||
                      parsedPayload.representativeData.authorizedRepresentativeName ||
                      '—'}
                  </span>
                </div>
                {parsedPayload.representativeData.representativeRole && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-slate-400 block text-[11px]">صفة المفوض:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {parsedPayload.representativeData.representativeRole}
                    </span>
                  </div>
                )}
                {(parsedPayload.representativeData.identityDocumentNumber ||
                  parsedPayload.representativeData.nationalIdNumber) && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-slate-400 block text-[11px]">رقم هوية المفوض:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                      {parsedPayload.representativeData.identityDocumentNumber ||
                        parsedPayload.representativeData.nationalIdNumber}
                    </span>
                  </div>
                )}
              </>
            )}

            {parsedPayload.commercialRegistryData && (
              <>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">الاسم التجاري للمنشأة:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    {parsedPayload.commercialRegistryData.businessName ||
                      parsedPayload.commercialRegistryData.companyName ||
                      '—'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <span className="text-slate-400 block text-[11px]">رقم السجل التجاري:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                    {parsedPayload.commercialRegistryData.registrationNumber ||
                      parsedPayload.commercialRegistryData.commercialRegistrationNumber ||
                      '—'}
                  </span>
                </div>
              </>
            )}

            {(parsedPayload.officeName || parsedPayload.companyName) && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-slate-400 block text-[11px]">اسم المنشأة / المكتب:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  {parsedPayload.officeName || parsedPayload.companyName}
                </span>
              </div>
            )}

            {parsedPayload.transportLicenseData && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                <span className="text-slate-400 block text-[11px]">ترخيص هيئة النقل:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  ترخيص #{parsedPayload.transportLicenseData.licenseNumber || '—'}
                </span>
              </div>
            )}

            {!parsedPayload.identityData &&
              !parsedPayload.driverLicenseData &&
              !parsedPayload.vehicleData &&
              !parsedPayload.commercialRegistryData &&
              !parsedPayload.officeName &&
              !parsedPayload.companyName &&
              !parsedPayload.transportLicenseData && (
                <div className="sm:col-span-2 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-slate-500">
                  بيانات الهوية الأساسية معروضة أعلاه؛ لا توجد حقول إضافية مهيكلة في هذه اللقطة.
                </div>
              )}
          </div>
        </div>
      </div>

      {/* Documents & Audit Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-amber-600" />
            المستندات والوثائق الرسمية المرفقة ({details.documentAudits.length})
          </h2>
          <span className="text-xs text-slate-500">
            يمكنك معاينة كل وثيقة وتوثيق نتيجة فحصها قبل اتخاذ القرار النهائي
          </span>
        </div>

        {details.documentAudits.length === 0 ? (
          <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-slate-400 text-xs">
            لم يتم إرفاق أي مستندات في هذا الملف.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {details.documentAudits.map((doc) => {
              const auditInfo = getDocumentAuditStatusInfo(doc.auditStatus);
              return (
                <div
                  key={doc.documentId}
                  className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-amber-500/60 transition-all flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 font-bold text-[11px]">
                        {getDocumentTypeLabel(doc.documentType)}
                      </span>
                      <Badge variant={auditInfo.variant} size="sm">
                        {auditInfo.label}
                      </Badge>
                    </div>

                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {doc.fileName}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400">
                      {doc.mimeType} • {formatBytes(doc.fileSizeBytes)}
                    </p>
                    {doc.expiryDate && (
                      <p className="text-[11px] text-slate-500">
                        تاريخ الانتهاء: <span className="font-mono">{doc.expiryDate}</span>
                      </p>
                    )}
                    {doc.reasonCode && (
                      <p className="text-[11px] text-rose-600 font-mono">
                        Reason: {doc.reasonCode}
                      </p>
                    )}
                    {doc.reviewerNotes && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg">
                        {doc.reviewerNotes}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-center"
                      onClick={() => setSelectedDoc(doc)}
                      icon={<Eye className="w-4 h-4 text-amber-600" />}
                    >
                      معاينة الوثيقة
                    </Button>

                    {canDecide && (
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleDocumentReview(doc.documentId, { status: 'Accepted' })
                          }
                          icon={<Check className="w-3.5 h-3.5 text-emerald-600" />}
                        >
                          قبول
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setReviewingDoc(doc)}
                          icon={<FileCheck2 className="w-3.5 h-3.5 text-amber-600" />}
                        >
                          تقييم / رفض
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      <DocumentLightboxModal
        caseId={details.caseId}
        claimId={claimId}
        document={selectedDoc}
        onClose={() => setSelectedDoc(null)}
      />

      {/* Document Review Modal */}
      <DocumentReviewModal
        document={reviewingDoc}
        onClose={() => setReviewingDoc(null)}
        onConfirm={handleDocumentReview}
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
        documents={details.documentAudits}
      />
    </div>
  );
};
