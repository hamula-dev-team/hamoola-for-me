import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type { VerificationAttachment } from '../../../shared/admin/types.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { fetchAdminVerificationDocumentBlobUrlApi } from '../../../shared/api/verificationAdminApi.ts';
import { useActiveWorkScope } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  formatRemainingCountdown,
  type ApplicantCase,
  getModuleTabTitle,
} from '../domain/applicantCases.ts';
import {
  formatHumanValue,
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
        modVals[f.key] =
          mod.reviewDraftData?.[f.key] ?? mod.submittedDraft[f.key] ?? '';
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
  const { t, i18n } = useTranslation(['admin', 'common']);
  const navigate = useNavigate();
  const {
    accessToken,
    currentStaff,
    hasPermission,
    approveRequest,
    rejectRequest,
    pickRequest,
    releaseVerificationRequestInBackground,
    takeoverRequest,
    refreshVerificationData,
    pendingNotices,
    shippers,
    drivers,
    partners,
  } = useAdminStore();

  useActiveWorkScope(true, 'verification-review-drawer');
  const isAr = !i18n.language.startsWith('en');
  const canManageQueue = currentStaff.roles.includes('SUPER_ADMIN');

  const canViewVerifiedProfiles =
    hasPermission('profiles.view') || hasPermission('profiles.manage');

  const resolveApprovedProfileRoute = (): string | null => {
    if (!canViewVerifiedProfiles || applicantCase.overallStatus !== 'APPROVED') return null;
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
  const [valuesByModule, setValuesByModule] = useState<
    Record<string, Record<string, string>>
  >(() => buildInitialCaseValues(applicantCase));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showApproveConfirm, setShowApproveConfirm] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const expiredSyncRef = useRef<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  // Retain loaded attachments in memory strictly while this drawer tab remains open,
  // even after Approve / Reject / Close clears DB attachments, and revoke on drawer close.
  const [sessionSnapshotDocs, setSessionSnapshotDocs] = useState<
    Record<string, VerificationAttachment[]>
  >(() => {
    const initial: Record<string, VerificationAttachment[]> = {};
    for (const mod of applicantCase.modules) {
      if (mod.documents.length > 0) {
        initial[mod.id] = mod.documents;
      }
    }
    return initial;
  });
  const [sessionBlobUrls, setSessionBlobUrls] = useState<
    Record<string, Record<string, string>>
  >({});
  const preloadedKeysRef = useRef<Set<string>>(new Set());
  const allocatedUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urlsRef = allocatedUrlsRef;
    return () => {
      for (const url of urlsRef.current) {
        URL.revokeObjectURL(url);
      }
      urlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;

    for (const mod of applicantCase.modules) {
      if (mod.documents.length === 0) continue;
      const cacheKey = `${mod.id}:${i18n.language}`;
      if (preloadedKeysRef.current.has(cacheKey)) continue;
      preloadedKeysRef.current.add(cacheKey);

      const docsCopy = mod.documents;
      void Promise.all(
        docsCopy.map(async (doc) => {
          const url = await fetchAdminVerificationDocumentBlobUrlApi(
            accessToken,
            mod.id,
            doc.documentType,
            i18n.language,
          );
          return [doc.documentType, url] as const;
        }),
      ).then((entries) => {
        const urlsMap: Record<string, string> = {};
        for (const [docType, url] of entries) {
          if (url) {
            if (!active) {
              URL.revokeObjectURL(url);
            } else {
              allocatedUrlsRef.current.push(url);
              urlsMap[docType] = url;
            }
          }
        }
        if (!active) return;

        setSessionSnapshotDocs((prev) =>
          prev[mod.id] ? prev : { ...prev, [mod.id]: docsCopy },
        );
        if (Object.keys(urlsMap).length > 0) {
          setSessionBlobUrls((prev) => ({
            ...prev,
            [mod.id]: { ...(prev[mod.id] ?? {}), ...urlsMap },
          }));
        }
      });
    }

    return () => {
      active = false;
    };
  }, [accessToken, applicantCase.modules, i18n.language]);

  const safeModIdx = Math.min(
    moduleIdx,
    Math.max(0, applicantCase.modules.length - 1),
  );
  const activeModule = applicantCase.modules[safeModIdx];
  const moduleSteps = getVerificationStageSteps(activeModule);
  const activeStep = moduleSteps[0];
  const effectiveDocuments =
    activeModule.documents.length > 0
      ? activeModule.documents
      : (sessionSnapshotDocs[activeModule.id] ?? []);
  const showDocumentPane = effectiveDocuments.length > 0;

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

  const canApproveModule = hasPermission('verification.manage');
  const canRejectModule = canApproveModule;

  const isOwnedActiveReview =
    activeModule.status === 'SUBMITTED' && activeModule.isAssignedToCaller;
  const isModuleReadOnly = !isOwnedActiveReview;
  const activeCountdown = formatRemainingCountdown(
    activeModule.assignmentExpiresAt,
    nowMs,
  );
  const shortModuleName = t(
    `admin:queue.drawer.moduleNames.${activeModule.requestType}`,
  );

  useEffect(() => {
    if (!activeModule.assignmentExpiresAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeModule.assignmentExpiresAt]);

  useEffect(() => {
    if (
      activeModule.status === 'SUBMITTED' &&
      activeModule.isAssignedToCaller &&
      activeCountdown !== null &&
      activeCountdown.remainingMs <= 0
    ) {
      const key = `${activeModule.id}:${activeModule.assignmentVersion ?? 0}`;
      if (expiredSyncRef.current !== key) {
        expiredSyncRef.current = key;
        void refreshVerificationData();
      }
    }
  }, [
    activeCountdown,
    activeModule.assignmentVersion,
    activeModule.id,
    activeModule.isAssignedToCaller,
    activeModule.status,
    refreshVerificationData,
  ]);

  useEffect(() => {
    if (pendingNotices.some((n) => n.requestId === activeModule.id)) {
      onClose();
    }
  }, [activeModule.id, onClose, pendingNotices]);

  const handleVoluntaryClose = useCallback(() => {
    if (activeModule.status === 'SUBMITTED' && activeModule.isAssignedToCaller) {
      releaseVerificationRequestInBackground(activeModule.id, {
        assignmentVersion: activeModule.assignmentVersion,
        voluntaryClose: true,
      });
    }
    onClose();
  }, [
    activeModule.assignmentVersion,
    activeModule.id,
    activeModule.isAssignedToCaller,
    activeModule.status,
    onClose,
    releaseVerificationRequestInBackground,
  ]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showApproveConfirm) {
          setShowApproveConfirm(false);
          return;
        }
        handleVoluntaryClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleVoluntaryClose, showApproveConfirm]);

  const handleReturnToQueue = () => {
    if (activeModule.status === 'SUBMITTED') {
      releaseVerificationRequestInBackground(activeModule.id, {
        assignmentVersion: activeModule.assignmentVersion,
      });
    }
    onClose();
  };

  const handlePickOrTakeoverInDrawer = async (isTakeover: boolean) => {
    if (isSubmitting) return;
    setFormError(null);
    setIsSubmitting(true);
    const res = isTakeover
      ? await takeoverRequest(activeModule.id)
      : await pickRequest(activeModule.id);
    setIsSubmitting(false);
    if (!res.ok || !res.item) {
      setFormError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    const updatedItem = res.item;
    setValuesByModule((prev) => {
      const nextModVals: Record<string, string> = {};
      for (const f of activeSpecs) {
        nextModVals[f.key] =
          updatedItem.reviewDraftData?.[f.key] ??
          updatedItem.submittedDraft[f.key] ??
          '';
      }
      return { ...prev, [updatedItem.id]: nextModVals };
    });
  };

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
    setFormError(null);
    setShowRejectBox(false);
    setRejectError(null);
  };

  const handleRequestApproveConfirm = () => {
    setFormError(null);
    if (activeModule.status !== 'SUBMITTED' || isSubmitting) return;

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
      setFormError(validationErr);
      return;
    }

    setShowApproveConfirm(true);
  };

  const handleApproveActiveModule = async () => {
    setShowApproveConfirm(false);
    setFormError(null);
    if (activeModule.status !== 'SUBMITTED' || isSubmitting) return;

    setIsSubmitting(true);
    const res = await approveRequest(
      activeModule.id,
      activeValues,
      activeModule.assignmentVersion,
    );
    setIsSubmitting(false);
    if (!res.ok) {
      setFormError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    // Automatically move to next pending module if one exists (e.g. PERSONAL_ID -> DRIVER)
    const nextPendingIdx = applicantCase.modules.findIndex(
      (m, idx) => idx !== safeModIdx && m.status === 'SUBMITTED',
    );
    if (nextPendingIdx >= 0) {
      setModuleIdx(nextPendingIdx);
    }
  };

  const handleConfirmRejectModule = async (reasonOverride?: string) => {
    if (isSubmitting) return;
    const clean = (reasonOverride ?? rejectReason).trim();
    if (!clean) {
      setRejectError(t('queue.rejectPlaceholder'));
      return;
    }

    setIsSubmitting(true);
    const res = await rejectRequest(
      activeModule.id,
      clean,
      activeModule.assignmentVersion,
    );
    setIsSubmitting(false);
    if (!res.ok) {
      setRejectError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }

    setShowRejectBox(false);
    setRejectReason('');
    setRejectError(null);
  };

  const quickReasonsRaw = t('admin:queue.drawer.quickRejectReasons', {
    returnObjects: true,
  });
  const quickReasons = Array.isArray(quickReasonsRaw)
    ? quickReasonsRaw.map(String)
    : [];

  return (
    <div className="flex h-[100dvh] max-h-[calc(100dvh-12px)] w-full max-w-[1280px] flex-col overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#F4F6FA] shadow-2xl sm:h-full sm:max-h-[93vh] sm:rounded-[6px]">
      {/* Header: Single User Name + Independent Module Tabs */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-2.5">
          <h2 className="min-w-0 break-words text-[15px] font-bold text-[#14213D] sm:text-[16px]">
            {applicantCase.displayName}
          </h2>
          <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4338CA]">
            {isAr ? applicantCase.roleSummaryAr : applicantCase.roleSummaryEn}
          </span>
          {activeCountdown && (
            <span
              dir="ltr"
              className={[
                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums',
                activeCountdown.isWarning
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-[#F1F5F9] text-[#334155]',
              ].join(' ')}
            >
              <AppIcon name="clock" size="xs" />
              <span>
                {t('queue.badges.remainingTime', {
                  time: activeCountdown.formatted,
                })}
              </span>
            </span>
          )}
        </div>

        {/* Independent Module Tabs (Explicit decision per section) */}
        <nav
          aria-label={t('admin:queue.drawer.sectionsAria')}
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
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-[12.5px] font-bold transition-colors',
                  isActiveMod
                    ? 'border-[#0054A6] dark:border-[#7C3AED] bg-[#0054A6] dark:bg-[#4F46E5] text-[#FFFFFF]'
                    : isApprovedMod
                      ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                      : isRejectedMod
                        ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:bg-[#F1F5F9]',
                ].join(' ')}
              >
                {isApprovedMod && <AppIcon name="check" size="xs" />}
                {isRejectedMod && <AppIcon name="x" size="xs" />}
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
                    {t('admin:queue.drawer.updatedBadge')}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Stage: 65% Document Stage + 35% Active Module Card (or centered data-only stage when attachments are hidden) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-3 overflow-y-auto p-2.5 sm:gap-4 sm:p-5 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:content-stretch lg:overflow-hidden">
        {showDocumentPane && (
          <div className="min-w-0 lg:col-span-8 lg:min-h-0 lg:h-full">
            <DocumentViewerPane
              key={`${activeModule.id}-${activeStep.id}`}
              item={
                activeModule.documents.length > 0
                  ? activeModule
                  : {
                      ...activeModule,
                      documents: effectiveDocuments,
                    }
              }
              stepDocTypes={activeStep.docTypes}
              preloadedUrls={sessionBlobUrls[activeModule.id]}
            />
          </div>
        )}

        <aside
          className={
            showDocumentPane
              ? 'flex min-w-0 flex-col justify-between rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5 lg:col-span-4 lg:min-h-0 lg:overflow-y-auto'
              : 'mx-auto flex min-w-0 w-full max-w-[820px] flex-col justify-between rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5 lg:col-span-12 lg:min-h-0 lg:overflow-y-auto'
          }
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {isAr ? activeStep.cardTitleAr : activeStep.cardTitleEn}
                </h3>
                {activeModule.status === 'SUBMITTED' && (() => {
                  const referenceProfile =
                    activeModule.verifiedProfile ??
                    applicantCase.modules.find(
                      (m) =>
                        m.id !== activeModule.id &&
                        m.requestType === activeModule.requestType &&
                        m.verifiedProfile,
                    )?.verifiedProfile ??
                    null;
                  return (
                    <span
                      className={[
                        'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                        referenceProfile
                          ? 'bg-[#EAEEF4] text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]'
                          : 'bg-[#F1F5F9] text-[#475569] dark:bg-[#0F172A] dark:text-[#94A3B8]',
                      ].join(' ')}
                    >
                      {referenceProfile
                        ? t('admin:queue.drawer.postApprovalUpdateBadge')
                        : t('admin:queue.drawer.firstTimeBadge')}
                    </span>
                  );
                })()}
              </div>
            </div>

            {activeModule.status === 'SUBMITTED' && (() => {
              const referenceProfile =
                activeModule.verifiedProfile ??
                applicantCase.modules.find(
                  (m) =>
                    m.id !== activeModule.id &&
                    m.requestType === activeModule.requestType &&
                    m.verifiedProfile,
                )?.verifiedProfile ??
                null;
              if (!referenceProfile) return null;
              return (
                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] p-3 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="mb-2 text-[11.5px] font-bold text-[#00468C] dark:text-[#B3CDEC]">
                    {t('admin:queue.drawer.currentVerifiedReference')}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    {stepFields
                      .filter((f) => Boolean(referenceProfile[f.key]))
                      .slice(0, 4)
                      .map((f) => (
                        <div key={`ref-${f.key}`} className="min-w-0">
                          <span className="block truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                            {isAr ? f.labelAr : f.labelEn}
                          </span>
                          <span
                            dir={f.dir}
                            className="block truncate font-semibold text-[#14213D] dark:text-[#F1F5F9]"
                          >
                            {formatHumanValue(
                              referenceProfile[f.key] ?? '',
                              isAr,
                            )}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              );
            })()}

            {activeModule.status === 'APPROVED' && (
              <div className="rounded-[6px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2.5 text-[12px] font-semibold text-[#166534]">
                {t('admin:queue.drawer.approvedBanner', {
                  module: shortModuleName,
                  date: activeModule.reviewedAt ?? '—',
                })}
              </div>
            )}

            {activeModule.status === 'REJECTED' && (
              <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-[12px] text-[#991B1B]">
                <span className="font-bold">
                  {t('admin:queue.drawer.rejectedPrefix', {
                    module: shortModuleName,
                  })}
                </span>
                {activeModule.rejectionReason}
              </div>
            )}

            {activeModule.status === 'SUBMITTED' &&
              !isOwnedActiveReview &&
              activeModule.isAssignedToOther && (
                <div className="space-y-2 rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 text-[12px] text-[#334155]">
                  <p className="font-semibold">
                    {t('queue.banners.readOnlyTeamNotice', {
                      reviewer: isAr
                        ? activeModule.assignedStaffNameAr ||
                          activeModule.assignedStaffEmployeeCode ||
                          '—'
                        : activeModule.assignedStaffNameEn ||
                          activeModule.assignedStaffEmployeeCode ||
                          '—',
                    })}
                  </p>
                  {canManageQueue && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handleReturnToQueue()}
                        className="cursor-pointer rounded-[8px] border border-[#C7D2FE] bg-[#EEF2FF] px-3 py-1.5 text-[11.5px] font-bold text-[#4338CA] hover:bg-[#E0E7FF]"
                      >
                        {t('queue.actions.releaseLock')}
                      </button>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handlePickOrTakeoverInDrawer(true)}
                        className="cursor-pointer rounded-[8px] bg-[#0054A6] dark:bg-[#4F46E5] px-3 py-1.5 text-[11.5px] font-bold text-[#FFFFFF] hover:bg-[#00468C] dark:hover:bg-[#7C3AED]"
                      >
                        {t('queue.actions.takeoverReview')}
                      </button>
                    </div>
                  )}
                </div>
              )}

            {activeModule.status === 'SUBMITTED' &&
              !isOwnedActiveReview &&
              !activeModule.isAssignedToOther &&
              (canManageQueue || canApproveModule) && (
                <div className="space-y-2 rounded-[6px] border border-[#E0E7FF] bg-[#EEF2FF]/60 px-3.5 py-3 text-[12px] text-[#312E81]">
                  <p className="font-semibold">
                    {t('queue.banners.claimRequiredNotice')}
                  </p>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handlePickOrTakeoverInDrawer(canManageQueue)}
                    className="cursor-pointer rounded-[8px] bg-[#0054A6] dark:bg-[#4F46E5] px-3.5 py-1.5 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#00468C] dark:hover:bg-[#7C3AED]"
                  >
                    {canManageQueue
                      ? t('queue.actions.takeoverReview')
                      : t('queue.actions.startReview')}
                  </button>
                </div>
              )}

            {activeModule.status === 'SUBMITTED' && needsPersonalIdApproval && (
              <div className="space-y-2 rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2.5 text-[12px] text-[#92400E]">
                <p className="font-semibold">
                  {personalIdModule?.status === 'REJECTED'
                    ? t('admin:queue.drawer.personalIdRejectedHint')
                    : t('admin:queue.drawer.personalIdRequiredHint')}
                </p>
                {personalIdModuleIdx >= 0 && (
                  <button
                    type="button"
                    onClick={() => selectModule(personalIdModuleIdx)}
                    className="cursor-pointer rounded-[8px] bg-[#D97706] px-2.5 py-1 text-[11.5px] font-bold text-[#FFFFFF] hover:bg-[#B45309]"
                  >
                    {t('admin:queue.drawer.goToPersonalId')}
                  </button>
                )}
              </div>
            )}

            {activeStep.visualCheckHintAr && (
              <div className="rounded-[6px] border border-[#C7D2FE] bg-[#EEF2FF] p-3.5 text-[12.5px] font-medium leading-relaxed text-[#312E81]">
                {isAr
                  ? activeStep.visualCheckHintAr
                  : activeStep.visualCheckHintEn}
              </div>
            )}

            <div
              className={
                showDocumentPane
                  ? 'space-y-3.5'
                  : 'grid grid-cols-1 gap-3.5 sm:grid-cols-2'
              }
            >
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
                          {t('admin:queue.drawer.editedFieldBadge')}
                        </span>
                      )}
                    </div>

                    {field.locked || isModuleReadOnly ? (
                      <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[13.5px] font-bold text-[#14213D]">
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
                          'w-full rounded-[6px] border px-3 py-2 text-[13.5px] font-bold outline-none transition-colors',
                          isEdited
                            ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#14213D]'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#14213D] focus:border-[#0054A6] dark:border-[#7C3AED] focus:bg-[#FFFFFF]',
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
                            'w-full rounded-[6px] border py-2 pe-3 ps-9 text-[13.5px] font-bold outline-none transition-colors',
                            isEdited
                              ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#14213D]'
                              : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#14213D] focus:border-[#0054A6] dark:border-[#7C3AED] focus:bg-[#FFFFFF]',
                          ].join(' ')}
                        />
                        <AppIcon
                          name="pencil"
                          size="xs"
                          className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[#94A3B8]"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {!isModuleReadOnly && stepFields.length > 0 && (
            <p className="mt-4 border-t border-[#F1F5F9] pt-3 text-[11.5px] leading-relaxed text-[#64748B]">
              {t('admin:queue.drawer.typoHint')}
            </p>
          )}
        </aside>
      </div>

      {/* Inline Reject Reasons / Error Strip */}
      {(formError || showRejectBox) && (
        <div className="shrink-0 border-t border-[#E2E8F0] bg-[#FFFFFF] px-6 py-3">
          {formError && (
            <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-[12.5px] font-bold text-[#991B1B]">
              {formError}
            </div>
          )}

          {showRejectBox && (
            <div className="space-y-2.5 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-[#991B1B]">
                  {t('admin:queue.drawer.rejectTitle', { module: shortModuleName })}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickReasons.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleConfirmRejectModule(qr)}
                      className="cursor-pointer rounded-full border border-[#FCA5A5] bg-[#FFFFFF] px-3 py-1 text-[11.5px] font-bold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2] disabled:opacity-50"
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
                  onFocus={() => setRejectError(null)}
                  onChange={(e) => {
                    setRejectReason(e.target.value);
                    setRejectError(null);
                  }}
                  placeholder={t('queue.rejectPlaceholder')}
                  className="w-full min-w-0 rounded-[6px] border border-[#FCA5A5] bg-[#FFFFFF] px-3 py-2 text-[13px] outline-none focus:border-[#DC2626] sm:w-auto sm:min-w-[220px] sm:flex-1"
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
                  disabled={isSubmitting}
                  onClick={() => void handleConfirmRejectModule()}
                  className="cursor-pointer rounded-[9px] bg-[#DC2626] px-4 py-2 text-[12.5px] font-bold text-[#FFFFFF] hover:bg-[#B91C1C] disabled:opacity-50"
                >
                  {t('queue.confirmReject')}
                </button>
              </div>
              {rejectError && (
                <p role="alert" className="text-[12px] font-bold text-[#B91C1C]">
                  {rejectError}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Footer: Explicit Decision on Active Module */}
      <footer className="flex shrink-0 flex-col gap-2 border-t border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2.5 sm:px-6 sm:py-3.5">
        {editedCountInModule > 0 && activeModule.status === 'SUBMITTED' && (
          <div className="flex items-center">
            <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11.5px] font-bold text-[#B45309]">
              {t('admin:queue.drawer.editedFieldsCount', {
                count: editedCountInModule,
              })}
            </span>
          </div>
        )}

        <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:gap-3">
          {isOwnedActiveReview && !showRejectBox ? (
            <>
              <button
                type="button"
                onClick={handleVoluntaryClose}
                className="cursor-pointer rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-5 py-2 text-[13px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#00468C] dark:hover:bg-[#7C3AED]"
              >
                {t('queue.actions.closeDrawer')}
              </button>

              {canRejectModule && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowRejectBox(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#FCA5A5] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:opacity-50"
                >
                  <AppIcon name="xCircle" size="sm" />
                  <span>{t('queue.actions.reject')}</span>
                </button>
              )}

              {canApproveModule ? (
                <button
                  type="button"
                  disabled={needsPersonalIdApproval || isSubmitting}
                  onClick={handleRequestApproveConfirm}
                  className={[
                    'inline-flex items-center gap-2 rounded-[6px] px-5 py-2 text-[13px] font-bold transition-colors',
                    needsPersonalIdApproval || isSubmitting
                      ? 'cursor-not-allowed bg-[#E2E8F0] text-[#64748B]'
                      : 'cursor-pointer bg-[#16A34A] text-[#FFFFFF] hover:bg-[#15803D]',
                  ].join(' ')}
                >
                  <AppIcon
                    name={needsPersonalIdApproval ? 'lock' : 'checkCircle'}
                    size="sm"
                  />
                  <span>
                    {needsPersonalIdApproval
                      ? t('admin:queue.drawer.approveIdFirst')
                      : t('queue.actions.approve')}
                  </span>
                </button>
              ) : (
                <span className="rounded-[6px] bg-[#E2E8F0] px-3 py-2 text-[12px] font-semibold text-[#64748B]">
                  {t('queue.noApprovePerm')}
                </span>
              )}
            </>
          ) : !showRejectBox ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-5 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#00468C] dark:hover:bg-[#7C3AED]"
              >
                {t('queue.actions.closeDrawer')}
              </button>
              {approvedProfileRoute && (
                <button
                  type="button"
                  onClick={() => navigate(approvedProfileRoute)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] bg-[#16A34A] px-4 py-2 text-[13px] font-bold text-[#FFFFFF] hover:bg-[#15803D]"
                >
                  <AppIcon name="externalLink" size="sm" />
                  <span>{t('admin:queue.drawer.openProfile360')}</span>
                </button>
              )}
            </>
          ) : null}
        </div>
      </footer>

      {showApproveConfirm && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="approve-confirm-title"
        >
          <div className="w-full max-w-md rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-2xl">
            <h3
              id="approve-confirm-title"
              className="text-[17px] font-bold text-[#14213D]"
            >
              {t('queue.confirmApprove.title')}
            </h3>
            <p className="mt-2 text-[13.5px] leading-relaxed font-medium text-[#475569]">
              {t('queue.confirmApprove.message')}
            </p>
            <div className="mt-5 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowApproveConfirm(false)}
                className="min-h-[40px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2 text-[13px] font-bold text-[#334155] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50"
              >
                {t('queue.confirmApprove.cancelBtn')}
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleApproveActiveModule()}
                className="min-h-[40px] cursor-pointer rounded-[6px] bg-[#16A34A] px-5 py-2 text-[13px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#15803D] disabled:opacity-50"
              >
                {t('queue.confirmApprove.confirmBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function VerificationReviewDrawer({
  applicantCase,
  onClose,
}: VerificationReviewDrawerProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-1.5 backdrop-blur-[2px] sm:p-5"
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
