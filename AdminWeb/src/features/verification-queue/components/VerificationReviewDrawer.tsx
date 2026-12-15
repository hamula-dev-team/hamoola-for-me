import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Lock,
  Pencil,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type {
  PermissionCode,
  VerificationRequestItem,
} from '../../../shared/admin/types.ts';
import {
  type ApplicantCase,
  getModuleTabTitle,
} from '../domain/applicantCases.ts';
import {
  formatHumanValue,
  formatStatusLabel,
  getVerificationStageSteps,
  getVerifiedFieldSpecs,
  type VerifiedFieldSpec,
  validateVerifiedValues,
} from '../domain/verificationSchemas.ts';
import { DocumentViewerPane } from './DocumentViewerPane.tsx';

interface VerificationReviewDrawerProps {
  applicantCase: ApplicantCase;
  onClose: () => void;
}

const QUICK_REJECT_REASONS_AR = [
  'صورة غير واضحة',
  'وثيقة منتهية الصلاحية',
  'بيانات غير مطابقة',
];

const QUICK_REJECT_REASONS_EN = [
  'Unclear document image',
  'Expired document',
  'Data mismatch with document',
];

function getRequiredApprovePerm(item: VerificationRequestItem): PermissionCode {
  if (
    item.requestType === 'DRIVER' ||
    (item.requestType === 'PERSONAL_ID' && item.subRoleLabel === 'DRIVER')
  ) {
    return 'verification.drivers.approve';
  }
  if (item.requestType === 'VEHICLE') return 'verification.vehicles.approve';
  if (
    (item.requestType === 'COMPANY' &&
      item.subRoleLabel === 'TRANSPORT_PARTNER') ||
    (item.requestType === 'PERSONAL_ID' && item.subRoleLabel === 'PARTNER')
  ) {
    return 'verification.partners.approve';
  }
  return 'verification.shippers.approve';
}

function getModuleShortActionName(
  item: VerificationRequestItem,
  isAr: boolean,
): string {
  if (item.requestType === 'PERSONAL_ID') {
    return isAr ? 'الهوية' : 'Identity';
  }
  if (item.requestType === 'DRIVER') {
    return isAr ? 'الرخصة' : 'License';
  }
  if (item.requestType === 'COMPANY') {
    return isAr ? 'المنشأة' : 'Company';
  }
  return isAr ? 'المركبة' : 'Vehicle';
}

function buildInitialCaseValues(
  applicantCase: ApplicantCase,
): Record<string, Record<string, string>> {
  const map: Record<string, Record<string, string>> = {};
  for (const mod of applicantCase.modules) {
    const specs = getVerifiedFieldSpecs(mod);
    const modVals: Record<string, string> = {};
    if (mod.status === 'APPROVED' && mod.verifiedProfile) {
      Object.assign(modVals, mod.verifiedProfile);
    } else {
      for (const f of specs) {
        modVals[f.key] = mod.submittedDraft[f.key] ?? '';
      }
    }
    map[mod.id] = modVals;
  }
  return map;
}

function CaseStageContent({
  applicantCase,
  onClose,
}: VerificationReviewDrawerProps) {
  const { t, i18n } = useTranslation('admin');
  const navigate = useNavigate();
  const {
    hasPermission,
    approveRequest,
    rejectRequest,
    shippers,
    drivers,
    partners,
    vehicles,
  } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  const resolveApprovedProfileRoute = (): string | null => {
    if (applicantCase.overallStatus !== 'APPROVED') return null;
    if (applicantCase.primaryFilterType === 'VEHICLE') {
      const veh = vehicles.find((v) => v.ownerUserId === applicantCase.userId);
      return veh ? `/vehicles/${veh.id}` : '/vehicles';
    }
    if (applicantCase.primaryFilterType === 'DRIVER') {
      const drv = drivers.find((d) => d.userId === applicantCase.userId);
      return drv ? `/drivers/${drv.id}` : '/drivers';
    }
    if (applicantCase.primaryFilterType === 'COMPANY') {
      const prt = partners.find((p) => p.userId === applicantCase.userId);
      if (prt) return `/partners/${prt.id}`;
      const shp = shippers.find((s) => s.userId === applicantCase.userId);
      return shp ? `/shippers/${shp.id}` : '/partners';
    }
    const shp = shippers.find((s) => s.userId === applicantCase.userId);
    return shp ? `/shippers/${shp.id}` : '/shippers';
  };
  const approvedProfileRoute = resolveApprovedProfileRoute();

  const initialModIdx = applicantCase.modules.findIndex(
    (m) => m.status === 'SUBMITTED',
  );
  const [moduleIdx, setModuleIdx] = useState(
    initialModIdx >= 0 ? initialModIdx : 0,
  );
  const [subStepIdx, setSubStepIdx] = useState(0);
  const [valuesByModule, setValuesByModule] = useState<
    Record<string, Record<string, string>>
  >(() => buildInitialCaseValues(applicantCase));

  const [formError, setFormError] = useState<string | null>(null);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  const safeModIdx = Math.min(
    moduleIdx,
    Math.max(0, applicantCase.modules.length - 1),
  );
  const activeModule = applicantCase.modules[safeModIdx];
  const moduleSteps = getVerificationStageSteps(activeModule);
  const safeSubIdx = Math.min(subStepIdx, Math.max(0, moduleSteps.length - 1));
  const activeStep = moduleSteps[safeSubIdx];

  const activeSpecs = getVerifiedFieldSpecs(activeModule);
  const activeSpecMap = new Map(activeSpecs.map((s) => [s.key, s]));
  const activeValues = valuesByModule[activeModule.id] ?? {};

  const stepFields = activeStep.fieldKeys
    .map((key) => activeSpecMap.get(key))
    .filter((f): f is VerifiedFieldSpec => Boolean(f));

  const personalIdModuleIdx = applicantCase.modules.findIndex(
    (m) => m.requestType === 'PERSONAL_ID',
  );
  const personalIdModule =
    personalIdModuleIdx >= 0
      ? applicantCase.modules[personalIdModuleIdx]
      : undefined;

  const needsPersonalIdApproval =
    (activeModule.requestType === 'DRIVER' ||
      activeModule.requestType === 'COMPANY') &&
    personalIdModule !== undefined &&
    personalIdModule.status !== 'APPROVED';

  const canApproveModule = hasPermission(getRequiredApprovePerm(activeModule));
  const canRejectModule =
    hasPermission('verification.requests.review') || canApproveModule;

  const isModuleReadOnly = activeModule.status !== 'SUBMITTED';
  const shortModuleName = getModuleShortActionName(activeModule, isAr);

  const editedCountInModule = activeSpecs.filter((f) => {
    if (f.locked) return false;
    const curr = (activeValues[f.key] ?? '').trim();
    const sub = (activeModule.submittedDraft[f.key] ?? '').trim();
    return curr.length > 0 && curr !== sub;
  }).length;

  const setFieldValue = (moduleId: string, key: string, val: string) => {
    setValuesByModule((prev) => ({
      ...prev,
      [moduleId]: {
        ...(prev[moduleId] ?? {}),
        [key]: val,
      },
    }));
    setFormError(null);
  };

  const selectModule = (idx: number) => {
    setModuleIdx(idx);
    setSubStepIdx(0);
    setFormError(null);
    setShowRejectBox(false);
    setRejectError(null);
  };

  const handleApproveActiveModule = () => {
    setFormError(null);
    if (activeModule.status !== 'SUBMITTED') return;

    if (needsPersonalIdApproval) {
      setFormError(t('queue.personalIdGuardError'));
      return;
    }

    const validationErr = validateVerifiedValues(
      activeModule,
      activeSpecs,
      activeValues,
      isAr,
    );
    if (validationErr) {
      // Jump directly to whichever sub-step contains the missing/invalid field
      for (let i = 0; i < moduleSteps.length; i += 1) {
        const missingInStep = moduleSteps[i].fieldKeys.some(
          (k) => !(activeValues[k] ?? '').trim(),
        );
        if (missingInStep) {
          setSubStepIdx(i);
          break;
        }
      }
      setFormError(validationErr);
      return;
    }

    const res = approveRequest(activeModule.id, activeValues);
    if (!res.ok) {
      setFormError(
        res.error === 'personalIdRequiredFirst'
          ? t('queue.personalIdGuardError')
          : res.error ?? 'Error',
      );
      return;
    }

    // Automatically move to next pending module if one exists (e.g. PERSONAL_ID -> DRIVER)
    const nextPendingIdx = applicantCase.modules.findIndex(
      (m, idx) => idx !== safeModIdx && m.status === 'SUBMITTED',
    );
    if (nextPendingIdx >= 0) {
      setModuleIdx(nextPendingIdx);
      setSubStepIdx(0);
    }
  };

  const handleConfirmRejectModule = (reasonOverride?: string) => {
    const clean = (reasonOverride ?? rejectReason).trim();
    if (!clean) {
      setRejectError(t('queue.rejectPlaceholder'));
      return;
    }

    rejectRequest(activeModule.id, clean);
    setShowRejectBox(false);
    setRejectReason('');
    setRejectError(null);
  };

  const statusTone =
    applicantCase.overallStatus === 'APPROVED'
      ? 'bg-[#DCFCE7] text-[#15803D]'
      : applicantCase.overallStatus === 'REJECTED'
        ? 'bg-[#FEE2E2] text-[#B91C1C]'
        : 'bg-[#FEF3C7] text-[#B45309]';

  const quickReasons = isAr ? QUICK_REJECT_REASONS_AR : QUICK_REJECT_REASONS_EN;

  return (
    <div className="flex h-full max-h-[93vh] w-full max-w-[1280px] flex-col overflow-hidden rounded-[20px] border border-[#E2E8F0] bg-[#F4F6FA] shadow-2xl">
      {/* Header: Single User Name + Independent Module Tabs */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#FFFFFF] px-5 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-[16px] font-bold text-[#0F172A]">
            {applicantCase.displayName}
          </h2>
          <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4338CA]">
            {isAr ? applicantCase.roleSummaryAr : applicantCase.roleSummaryEn}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${statusTone}`}
          >
            {formatStatusLabel(applicantCase.overallStatus, isAr)}
          </span>
        </div>

        {/* Independent Module Tabs (Explicit decision per section) */}
        <nav
          aria-label={isAr ? 'أقسام الملف' : 'Profile Sections'}
          className="flex flex-wrap items-center gap-2"
        >
          {applicantCase.modules.map((mod, mIdx) => {
            const isActiveMod = mod.id === activeModule.id;
            const isApprovedMod = mod.status === 'APPROVED';
            const isRejectedMod = mod.status === 'REJECTED';
            const isNewUpdate = mod.status === 'SUBMITTED' && mod.attemptNumber > 1;

            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => selectModule(mIdx)}
                className={[
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-[12.5px] font-bold transition-colors',
                  isActiveMod
                    ? 'border-[#4338CA] bg-[#4338CA] text-[#FFFFFF] shadow-xs'
                    : isApprovedMod
                      ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                      : isRejectedMod
                        ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9]',
                ].join(' ')}
              >
                {isApprovedMod && <Check className="h-3.5 w-3.5" />}
                {isRejectedMod && <X className="h-3.5 w-3.5" />}
                <span>{getModuleTabTitle(mod, isAr)}</span>
                {isNewUpdate && (
                  <span
                    className={[
                      'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                      isActiveMod
                        ? 'bg-[#FFFFFF]/20 text-[#FFFFFF]'
                        : 'bg-[#EEF2FF] text-[#4338CA]',
                    ].join(' ')}
                  >
                    {isAr ? 'تحديث' : 'Updated'}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-1.5 text-[12.5px] font-bold text-[#475569] transition-colors hover:bg-[#F8FAFC]"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          {isAr ? 'عودة للطلبات' : 'Back to Queue'}
        </button>
      </header>

      {/* Main Stage: 65% Document Stage + 35% Active Module Card */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-hidden p-4 sm:p-5 lg:grid-cols-12">
        <div className="min-h-0 lg:col-span-8">
          <DocumentViewerPane
            key={`${activeModule.id}-${activeStep.id}`}
            item={activeModule}
            stepDocTypes={activeStep.docTypes}
            isAr={isAr}
          />
        </div>

        <aside className="flex min-h-0 flex-col justify-between overflow-y-auto rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs lg:col-span-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-[15px] font-bold text-[#0F172A]">
                  {isAr ? activeStep.cardTitleAr : activeStep.cardTitleEn}
                </h3>
                {activeModule.status === 'SUBMITTED' &&
                  activeModule.attemptNumber > 1 && (
                    <span className="rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10.5px] font-bold text-[#4338CA]">
                      {isAr ? 'تحديث جديد' : 'New Update'}
                    </span>
                  )}
              </div>

              {moduleSteps.length > 1 && (
                <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-bold text-[#475569]">
                  {safeSubIdx + 1} / {moduleSteps.length}
                </span>
              )}
            </div>

            {activeModule.status === 'APPROVED' && (
              <div className="rounded-[10px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2.5 text-[12px] font-semibold text-[#166534]">
                {isAr
                  ? `تم اعتماد ${shortModuleName} بتاريخ ${activeModule.reviewedAt ?? '—'}`
                  : `Approved on ${activeModule.reviewedAt ?? '—'}`}
              </div>
            )}

            {activeModule.status === 'REJECTED' && (
              <div className="rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[12px] text-[#991B1B]">
                <span className="font-bold">
                  {isAr ? `تم رفض ${shortModuleName}: ` : 'Rejection reason: '}
                </span>
                {activeModule.rejectionReason}
              </div>
            )}

            {activeModule.status === 'SUBMITTED' && needsPersonalIdApproval && (
              <div className="space-y-2 rounded-[10px] border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2.5 text-[12px] text-[#92400E]">
                <p className="font-semibold">
                  {personalIdModule?.status === 'REJECTED'
                    ? isAr
                      ? 'الهوية الشخصية مرفوضة — يمكنك معاينة هذا القسم أو رفضه أيضاً، ولا يُتاح الاعتماد إلا بعد اعتماد الهوية.'
                      : 'Personal ID is rejected — you may inspect or also reject this section, while approval requires Personal ID first.'
                    : isAr
                      ? 'يجب اعتماد الهوية الشخصية أولاً قبل اعتماد هذا القسم.'
                      : 'Personal ID must be approved first before approving this section.'}
                </p>
                {personalIdModuleIdx >= 0 && (
                  <button
                    type="button"
                    onClick={() => selectModule(personalIdModuleIdx)}
                    className="cursor-pointer rounded-[8px] bg-[#D97706] px-2.5 py-1 text-[11.5px] font-bold text-[#FFFFFF] hover:bg-[#B45309]"
                  >
                    {isAr
                      ? 'الانتقال إلى قسم الهوية الشخصية'
                      : 'Go to Personal ID'}
                  </button>
                )}
              </div>
            )}

            {activeStep.visualCheckHintAr && (
              <div className="rounded-[12px] border border-[#E0E7FF] bg-[#EEF2FF]/60 p-3.5 text-[12.5px] font-medium leading-relaxed text-[#312E81]">
                {isAr
                  ? activeStep.visualCheckHintAr
                  : activeStep.visualCheckHintEn}
              </div>
            )}

            <div className="space-y-3.5">
              {stepFields.map((field) => {
                const submittedRaw = activeModule.submittedDraft[field.key] ?? '';
                const currentValue = activeValues[field.key] ?? '';
                const isEdited =
                  activeModule.status === 'APPROVED'
                    ? Boolean(activeModule.officerEdits[field.key])
                    : !field.locked &&
                      currentValue.trim().length > 0 &&
                      currentValue.trim() !== submittedRaw.trim();

                return (
                  <div key={field.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`stage-${activeModule.id}-${field.key}`}
                        className="text-[12px] font-semibold text-[#64748B]"
                      >
                        {isAr ? field.labelAr : field.labelEn}
                      </label>
                      {isEdited && (
                        <span className="rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[10.5px] font-bold text-[#B45309]">
                          {isAr ? 'مُعدّل' : 'Edited'}
                        </span>
                      )}
                    </div>

                    {field.locked || isModuleReadOnly ? (
                      <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[13.5px] font-bold text-[#0F172A]">
                        <span dir={field.dir}>
                          {formatHumanValue(currentValue, isAr)}
                        </span>
                      </div>
                    ) : field.kind === 'select' && field.options ? (
                      <select
                        id={`stage-${activeModule.id}-${field.key}`}
                        value={currentValue}
                        onChange={(e) =>
                          setFieldValue(activeModule.id, field.key, e.target.value)
                        }
                        className={[
                          'w-full rounded-[10px] border px-3 py-2 text-[13.5px] font-bold outline-none transition-colors',
                          isEdited
                            ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#0F172A]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] focus:border-[#4338CA] focus:bg-[#FFFFFF]',
                        ].join(' ')}
                      >
                        {field.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {isAr ? opt.labelAr : opt.labelEn}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="relative">
                        <input
                          id={`stage-${activeModule.id}-${field.key}`}
                          type={field.kind === 'number' ? 'number' : field.kind}
                          step={field.kind === 'number' ? '0.01' : undefined}
                          dir={field.dir}
                          value={currentValue}
                          onChange={(e) =>
                            setFieldValue(activeModule.id, field.key, e.target.value)
                          }
                          className={[
                            'w-full rounded-[10px] border py-2 pe-3 ps-9 text-[13.5px] font-bold outline-none transition-colors',
                            isEdited
                              ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#0F172A]'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] focus:border-[#4338CA] focus:bg-[#FFFFFF]',
                          ].join(' ')}
                        />
                        <Pencil className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {!isModuleReadOnly && stepFields.length > 0 && (
            <p className="mt-4 border-t border-[#F1F5F9] pt-3 text-[11.5px] leading-relaxed text-[#64748B]">
              {isAr
                ? 'انقر على أي حقل لتصحيح الأخطاء المطبعية فقط من واقع الوثيقة.'
                : 'Click any field only to fix typos against the document.'}
            </p>
          )}
        </aside>
      </div>

      {/* Inline Reject Reasons / Error Strip */}
      {(formError || showRejectBox) && (
        <div className="shrink-0 border-t border-[#E2E8F0] bg-[#FFFFFF] px-6 py-3">
          {formError && (
            <div className="rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-[12.5px] font-bold text-[#991B1B]">
              {formError}
            </div>
          )}

          {showRejectBox && (
            <div className="space-y-2.5 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-[#991B1B]">
                  {isAr
                    ? `رفض قسم ${shortModuleName} — اختر السبب أو اكتبه:`
                    : `Reject ${shortModuleName} — pick or write a reason:`}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickReasons.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      onClick={() => handleConfirmRejectModule(qr)}
                      className="cursor-pointer rounded-full border border-[#FCA5A5] bg-[#FFFFFF] px-3 py-1 text-[11.5px] font-bold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2]"
                    >
                      {qr}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="reject-reason-input"
                  type="text"
                  value={rejectReason}
                  onChange={(e) => {
                    setRejectReason(e.target.value);
                    setRejectError(null);
                  }}
                  placeholder={t('queue.rejectPlaceholder')}
                  className="min-w-[220px] flex-1 rounded-[10px] border border-[#FCA5A5] bg-[#FFFFFF] px-3 py-2 text-[13px] outline-none focus:border-[#DC2626]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setShowRejectBox(false);
                    setRejectError(null);
                  }}
                  className="cursor-pointer rounded-[9px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2 text-[12.5px] font-bold text-[#475569]"
                >
                  {t('queue.cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmRejectModule()}
                  className="cursor-pointer rounded-[9px] bg-[#DC2626] px-4 py-2 text-[12.5px] font-bold text-[#FFFFFF] hover:bg-[#B91C1C]"
                >
                  {t('queue.confirmReject')}
                </button>
              </div>
              {rejectError && (
                <p className="text-[12px] font-bold text-[#B91C1C]">
                  {rejectError}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Footer: Scoped Sub-step Navigation + Explicit Decision on Active Module */}
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#FFFFFF] px-6 py-3.5">
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-[#64748B]">
          <span>
            {getModuleTabTitle(activeModule, isAr)} —{' '}
            {isAr ? activeStep.titleAr : activeStep.titleEn}
          </span>
          {moduleSteps.length > 1 && (
            <div className="ms-2 inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeSubIdx === 0}
                onClick={() => {
                  setFormError(null);
                  setSubStepIdx((i) => Math.max(0, i - 1));
                }}
                className="cursor-pointer rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[12px] font-bold text-[#475569] hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isAr ? 'السابق' : 'Prev'}
              </button>
              <button
                type="button"
                disabled={safeSubIdx >= moduleSteps.length - 1}
                onClick={() => {
                  setFormError(null);
                  setSubStepIdx((i) =>
                    Math.min(moduleSteps.length - 1, i + 1),
                  );
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>{isAr ? 'الوثيقة التالية' : 'Next'}</span>
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {editedCountInModule > 0 && activeModule.status === 'SUBMITTED' && (
            <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11.5px] font-bold text-[#B45309]">
              {isAr
                ? `${editedCountInModule} حقول معدّلة`
                : `${editedCountInModule} edited`}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activeModule.status === 'SUBMITTED' && !showRejectBox ? (
            <>
              {canRejectModule && (
                <button
                  type="button"
                  onClick={() => setShowRejectBox(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#FCA5A5] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#B91C1C] transition-colors hover:bg-[#FEF2F2]"
                >
                  <XCircle className="h-4 w-4" />
                  {isAr ? `رفض ${shortModuleName}` : `Reject ${shortModuleName}`}
                </button>
              )}

              {canApproveModule ? (
                <button
                  type="button"
                  disabled={needsPersonalIdApproval}
                  onClick={handleApproveActiveModule}
                  className={[
                    'inline-flex items-center gap-2 rounded-[10px] px-5 py-2 text-[13px] font-bold shadow-xs transition-colors',
                    needsPersonalIdApproval
                      ? 'cursor-not-allowed bg-[#E2E8F0] text-[#64748B]'
                      : 'cursor-pointer bg-[#16A34A] text-[#FFFFFF] hover:bg-[#15803D]',
                  ].join(' ')}
                >
                  {needsPersonalIdApproval ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span>
                    {needsPersonalIdApproval
                      ? isAr
                        ? 'اعتماد الهوية أولاً'
                        : 'Approve ID First'
                      : isAr
                        ? `اعتماد ${shortModuleName}`
                        : `Approve ${shortModuleName}`}
                  </span>
                </button>
              ) : (
                <span className="rounded-[10px] bg-[#E2E8F0] px-3 py-2 text-[12px] font-semibold text-[#64748B]">
                  {t('queue.noApprovePerm')}
                </span>
              )}
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {approvedProfileRoute && (
                <button
                  type="button"
                  onClick={() => navigate(approvedProfileRoute)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#16A34A] px-4 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#15803D]"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>
                    {isAr ? 'فتح الملف المعتمد 360°' : 'Open 360° Profile'}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-[10px] bg-[#4338CA] px-5 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#3730A3]"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}

export function VerificationReviewDrawer({
  applicantCase,
  onClose,
}: VerificationReviewDrawerProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-2 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
    >
      <CaseStageContent
        key={applicantCase.userId}
        applicantCase={applicantCase}
        onClose={onClose}
      />
    </div>
  );
}
