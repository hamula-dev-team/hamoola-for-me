import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type {
  VerificationAttachment,
  VerificationRejectionReason,
  VerificationRequestItem,
  VerificationSectionType,
} from '../../../shared/admin/types.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import {
  fetchAdminApprovedDocumentBlobUrlApi,
  fetchAdminVerificationAttachmentStreamUrlApi,
  fetchAdminVerificationDocumentBlobUrlApi,
} from '../../../shared/api/verificationAdminApi.ts';
import { useActiveWorkScope } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { formatLocalDateTime } from '../../../shared/utils/dateFormat.ts';
import { formatRemainingCountdown } from '../domain/applicantCases.ts';
import {
  areRequiredDocumentsReadyForApproval,
  buildSectionDecisionsPayload,
  countDecidedSections,
  getReviewableSections,
  getVisibleDossierSections,
  isDossierReadyToSubmit,
  type SectionDecisionMap,
} from '../domain/dossierReviewState.ts';
import {
  formatHumanValue,
  getVerificationStageSteps,
  resolveDossierPathwayKind,
} from '../domain/verificationSchemas.ts';
import { RejectionReasonModal } from './RejectionReasonModal.tsx';
import { SectionReviewView } from './SectionReviewView.tsx';

interface VerificationReviewDrawerProps {
  item: VerificationRequestItem;
  onClose: () => void;
  onCompleted?: () => void;
}

export function VerificationReviewDrawer({
  item,
  onClose,
  onCompleted,
}: VerificationReviewDrawerProps) {
  const { t, i18n } = useTranslation(['admin', 'common']);
  const {
    accessToken,
    decideDossier,
    returnRequestToQueue,
    refreshVerificationData,
    pendingNotices,
  } = useAdminStore();
  const { showToast } = useToast();
  const isAr = !i18n.language.startsWith('en');

  useActiveWorkScope(true, 'verification-review-drawer');

  const [decisions, setDecisions] = useState<SectionDecisionMap>({});
  const [previewedDocumentIds, setPreviewedDocumentIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [activeSectionType, setActiveSectionType] =
    useState<VerificationSectionType | null>(null);
  const [activeSectionReadOnly, setActiveSectionReadOnly] = useState(false);
  const [rejectingSection, setRejectingSection] =
    useState<VerificationSectionType | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const expiredSyncRef = useRef<string | null>(null);

  const [sessionBlobUrls, setSessionBlobUrls] = useState<
    Record<string, string>
  >({});
  const allocatedUrlsRef = useRef<string[]>([]);
  const preloadedKeyRef = useRef<string | null>(null);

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
    if (!accessToken || item.documents.length === 0) return;
    const cacheKey = `${item.id}:${i18n.language}`;
    if (preloadedKeyRef.current === cacheKey) return;
    preloadedKeyRef.current = cacheKey;

    let active = true;
    const docsCopy: VerificationAttachment[] = item.documents;

    void Promise.all(
      docsCopy.map(async (doc) => {
        const url = doc.isApprovedArchive
          ? await fetchAdminApprovedDocumentBlobUrlApi(
              accessToken,
              doc.id,
              i18n.language,
            )
          : await fetchAdminVerificationAttachmentStreamUrlApi(
              accessToken,
              doc.id,
              i18n.language,
            ).then((streamUrl) =>
              streamUrl ??
              fetchAdminVerificationDocumentBlobUrlApi(
                accessToken,
                item.id,
                doc.documentType,
                i18n.language,
              ),
            );
        const cacheEntryKey = doc.id || doc.documentType;
        return [cacheEntryKey, url] as const;
      }),
    ).then((entries) => {
      const nextMap: Record<string, string> = {};
      for (const [docKey, url] of entries) {
        if (!url) continue;
        if (!active) {
          URL.revokeObjectURL(url);
        } else {
          allocatedUrlsRef.current.push(url);
          nextMap[docKey] = url;
        }
      }
      if (active && Object.keys(nextMap).length > 0) {
        setSessionBlobUrls((prev) => ({ ...prev, ...nextMap }));
      }
    });

    return () => {
      active = false;
    };
  }, [accessToken, i18n.language, item.documents, item.id]);

  const isOwnedActiveReview =
    item.status === 'SUBMITTED' && item.isAssignedToCaller;
  const pathwayKind = useMemo(() => resolveDossierPathwayKind(item), [item]);
  const countdown = formatRemainingCountdown(item.assignmentExpiresAt, nowMs);

  useEffect(() => {
    if (!item.assignmentExpiresAt || !isOwnedActiveReview) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOwnedActiveReview, item.assignmentExpiresAt]);

  useEffect(() => {
    if (
      isOwnedActiveReview &&
      countdown !== null &&
      countdown.remainingMs <= 0
    ) {
      const key = `${item.id}:${item.assignmentVersion ?? 0}`;
      if (expiredSyncRef.current !== key) {
        expiredSyncRef.current = key;
        void refreshVerificationData();
      }
    }
  }, [
    countdown,
    isOwnedActiveReview,
    item.assignmentVersion,
    item.id,
    refreshVerificationData,
  ]);

  useEffect(() => {
    if (pendingNotices.some((n) => n.requestId === item.id)) {
      onClose();
    }
  }, [item.id, onClose, pendingNotices]);

  const handleCloseAndRelease = useCallback(async () => {
    if (isSubmitting) return;
    setDecisions({});
    if (isOwnedActiveReview) {
      setIsSubmitting(true);
      const res = await returnRequestToQueue(item.id, {
        assignmentVersion: item.assignmentVersion,
        voluntaryClose: true,
      });
      setIsSubmitting(false);
      if (!res.ok) {
        setSubmitError(resolveApiErrorMessage(res, (k) => t(k)));
        return;
      }
      showToast(t('admin:queue.dossier.returnSuccessToast'), 'info');
      onCompleted?.();
    }
    onClose();
  }, [
    isOwnedActiveReview,
    isSubmitting,
    item.assignmentVersion,
    item.id,
    onClose,
    onCompleted,
    returnRequestToQueue,
    showToast,
    t,
  ]);

  useEscapeLayer({
    active: !rejectingSection && !activeSectionType,
    canDismiss: !isSubmitting,
    onDismiss: () => {
      void handleCloseAndRelease();
    },
  });

  useEscapeLayer({
    active: Boolean(activeSectionType) && !rejectingSection,
    canDismiss: !isSubmitting,
    onDismiss: () => {
      setActiveSectionType(null);
      setActiveSectionReadOnly(false);
    },
  });

  const stageSteps = useMemo(() => getVerificationStageSteps(item), [item]);
  const stepBySection = useMemo(() => {
    const map = new Map<VerificationSectionType, (typeof stageSteps)[number]>();
    for (const st of stageSteps) {
      if (st.sectionType) {
        map.set(st.sectionType, st);
      }
    }
    return map;
  }, [stageSteps]);

  const visibleSections = useMemo(
    () => getVisibleDossierSections(item),
    [item],
  );
  const reviewableSections = useMemo(
    () => getReviewableSections(item),
    [item],
  );
  const decidedCount = countDecidedSections(reviewableSections, decisions);
  const totalReviewable = reviewableSections.length;
  const readyToSubmit =
    isDossierReadyToSubmit(reviewableSections, decisions) &&
    reviewableSections.every((section) => {
      if (decisions[section.sectionType]?.decision !== 'APPROVE') return true;
      return areRequiredDocumentsReadyForApproval(
        section.sectionType,
        item.documents,
        previewedDocumentIds,
      );
    });

  const handleDocumentPreviewStatusChange = useCallback(
    (documentId: string, ready: boolean) => {
      setPreviewedDocumentIds((current) => {
        const next = new Set(current);
        if (ready) next.add(documentId);
        else next.delete(documentId);
        return next;
      });
    },
    [],
  );

  const activeStep = activeSectionType
    ? stepBySection.get(activeSectionType)
    : undefined;

  const handleConfirmRejectReason = (reason: VerificationRejectionReason) => {
    if (!rejectingSection) return;
    const label = isAr ? reason.titleAr : reason.titleEn;
    setDecisions((prev) => ({
      ...prev,
      [rejectingSection]: {
        sectionType: rejectingSection,
        decision: 'REJECT',
        rejectionCode: reason.code,
        rejectType: reason.defaultRejectType,
        rejectionReason: label,
      },
    }));
    setRejectingSection(null);
    setActiveSectionType(null);
    setActiveSectionReadOnly(false);
  };

  const handleSubmitFinalDecision = async () => {
    if (!readyToSubmit || isSubmitting) return;
    setSubmitError(null);
    setIsSubmitting(true);
    const payload = buildSectionDecisionsPayload(reviewableSections, decisions);
    const res = await decideDossier(
      item.id,
      payload,
      item.assignmentVersion,
    );
    setIsSubmitting(false);
    if (!res.ok) {
      setSubmitError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }
    showToast(t('admin:queue.dossier.submitSuccessToast'), 'success');
    onCompleted?.();
    onClose();
  };

  const rejectingStep = rejectingSection
    ? stepBySection.get(rejectingSection)
    : undefined;
  const rejectingSectionTitle = rejectingStep
    ? isAr
      ? rejectingStep.titleAr
      : rejectingStep.titleEn
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-2 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="flex h-[94vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-2xl dark:border-[#334155] dark:bg-[#1E293B]"
      >
        {activeSectionType && activeStep ? (
          <SectionReviewView
            item={item}
            step={activeStep}
            documents={item.documents}
            preloadedUrls={sessionBlobUrls}
            readOnlyPreview={activeSectionReadOnly || !isOwnedActiveReview}
            isDocumentUpdate={pathwayKind === 'DOCUMENT_UPDATE'}
            countdownFormatted={countdown?.formatted ?? null}
            countdownWarning={Boolean(countdown?.isWarning)}
            previewedDocumentIds={previewedDocumentIds}
            onDocumentPreviewStatusChange={handleDocumentPreviewStatusChange}
            onBack={() => {
              setActiveSectionType(null);
              setActiveSectionReadOnly(false);
            }}
            onApproveSection={() => {
              setDecisions((prev) => ({
                ...prev,
                [activeSectionType]: {
                  sectionType: activeSectionType,
                  decision: 'APPROVE',
                },
              }));
              setActiveSectionType(null);
              setActiveSectionReadOnly(false);
            }}
            onOpenRejectModal={() => setRejectingSection(activeSectionType)}
          />
        ) : (
          <>
            {/* Parent Header (Screens 1, 3, 5, 6, 7) */}
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4 dark:border-[#334155]">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-[18px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {t('admin:queue.dossier.title')}
                </h2>

                {isOwnedActiveReview && totalReviewable > 0 && (
                  <span
                    dir="ltr"
                    className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[12px] font-bold tabular-nums text-[#4338CA] dark:bg-[#312E81] dark:text-[#E0E7FF]"
                  >
                    {t('admin:queue.dossier.decidedCountBadge', {
                      decided: decidedCount,
                      total: totalReviewable,
                    })}
                  </span>
                )}

                <span
                  className={[
                    'rounded-full px-2.5 py-0.5 text-[11.5px] font-bold',
                    pathwayKind === 'DOCUMENT_UPDATE'
                      ? 'bg-[#FEF3C7] text-[#92400E]'
                      : pathwayKind === 'ACCOUNT_UPGRADE'
                        ? 'bg-[#D1FAE5] text-[#065F46]'
                        : 'bg-[#EFF6FF] text-[#1D4ED8]',
                  ].join(' ')}
                >
                  {t(`admin:queue.pathwayBadges.${pathwayKind}`)}
                </span>

                {(item.status === 'REJECTED' ||
                  item.status === 'PARTIALLY_REJECTED') && (
                  <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11.5px] font-bold text-[#991B1B]">
                    {t(`admin:queue.statusLabels.${item.status}`)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                {isOwnedActiveReview && countdown && (
                  <span
                    dir="ltr"
                    className={[
                      'inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1 text-[13px] font-bold tabular-nums',
                      countdown.isWarning
                        ? 'bg-[#FEF3C7] text-[#B45309]'
                        : 'bg-[#EEF2FF] text-[#4338CA]',
                    ].join(' ')}
                  >
                    <AppIcon name="clock" size="xs" />
                    <span>{countdown.formatted}</span>
                  </span>
                )}

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void handleCloseAndRelease()}
                  aria-label={t('admin:queue.actions.closeDrawer')}
                  className="cursor-pointer rounded-[6px] p-1.5 text-[#64748B] hover:bg-[#F1F5F9] dark:hover:bg-[#334155]"
                >
                  <AppIcon name="close" size="sm" />
                </button>
              </div>
            </header>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {/* Applicant Summary Card */}
              <section className="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 dark:border-[#334155] dark:bg-[#0F172A]/40">
                <h3 className="mb-3 text-[13px] font-bold text-[#475569] dark:text-[#94A3B8]">
                  {t('admin:queue.dossier.applicantSummaryTitle')}
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <div className="text-[11px] font-semibold text-[#64748B]">
                      {t('admin:queue.applicantCol')}
                    </div>
                    <div className="mt-0.5 text-[14px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                      {item.applicantName}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-[#64748B]">
                      {t('admin:queue.dossier.phoneLabel')}
                    </div>
                    <div className="mt-0.5 text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                      <span dir="ltr" className="inline-block tabular-nums">
                        {item.applicantPhone}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-[#64748B]">
                      {t('admin:queue.dossier.submittedAtLabel')}
                    </div>
                    <div className="mt-0.5 text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                      <span dir="ltr" className="inline-block tabular-nums">
                        {formatLocalDateTime(item.submittedAt)}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-[#64748B]">
                      {t('admin:queue.dossier.attemptLabel')}
                    </div>
                    <div className="mt-0.5 text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                      {t('admin:queue.dossier.attemptValue', {
                        count: item.attemptNumber,
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-semibold text-[#64748B]">
                      {t('admin:queue.dossier.roleLabel')}
                    </div>
                    <div className="mt-0.5 text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                      {formatHumanValue(item.subRoleLabel, isAr)}
                    </div>
                  </div>
                </div>
              </section>

              {/* Independent Section Cards */}
              <section className="space-y-3">
                <h3 className="text-[14px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {t('admin:queue.dossier.sectionsTitle')}
                </h3>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {visibleSections.map((sec, idx) => {
                    const step = stepBySection.get(sec.sectionType);
                    const secTitle = step
                      ? isAr
                        ? step.titleAr
                        : step.titleEn
                      : sec.sectionType;

                    const isReviewable =
                      isOwnedActiveReview && sec.status === 'SUBMITTED';
                    const tempDecision = decisions[sec.sectionType];

                    return (
                      <div
                        key={sec.sectionType}
                        className="flex flex-col justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 dark:border-[#334155] dark:bg-[#0F172A]/40"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[14.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                              {idx + 1}. {secTitle}
                            </div>

                            {isReviewable ? (
                              tempDecision ? (
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={[
                                      'rounded-full px-2.5 py-0.5 text-[11.5px] font-bold',
                                      tempDecision.decision === 'APPROVE'
                                        ? 'bg-[#D1FAE5] text-[#065F46]'
                                        : 'bg-[#FEE2E2] text-[#991B1B]',
                                    ].join(' ')}
                                  >
                                    {tempDecision.decision === 'APPROVE'
                                      ? t('admin:queue.dossier.sectionStatuses.approvedInState')
                                      : t('admin:queue.dossier.sectionStatuses.rejectedInState')}
                                  </span>

                                  {tempDecision.rejectType === 'FINAL' && (
                                    <span className="rounded-full bg-[#7F1D1D] px-2 py-0.5 text-[11px] font-bold text-[#FFFFFF]">
                                      {t('admin:queue.dossier.sectionStatuses.finalBan')}
                                    </span>
                                  )}

                                  {tempDecision.decision === 'REJECT' &&
                                    tempDecision.rejectionReason && (
                                      <span className="text-[12px] font-semibold text-[#B91C1C]">
                                        {tempDecision.rejectionReason}
                                      </span>
                                    )}
                                </div>
                              ) : (
                                <div className="mt-1.5">
                                  <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11.5px] font-bold text-[#92400E]">
                                    {t('admin:queue.dossier.sectionStatuses.pendingReview')}
                                  </span>
                                </div>
                              )
                            ) : sec.status === 'APPROVED' ? (
                              <div className="mt-1.5">
                                <span className="rounded-full bg-[#D1FAE5] px-2.5 py-0.5 text-[11.5px] font-bold text-[#065F46]">
                                  {item.status === 'SUBMITTED'
                                    ? t('admin:queue.dossier.sectionStatuses.previouslyApproved')
                                    : t('admin:queue.dossier.sectionStatuses.approved')}
                                </span>
                              </div>
                            ) : sec.status === 'REJECTED' ? (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11.5px] font-bold text-[#991B1B]">
                                  {t('admin:queue.dossier.sectionStatuses.rejected')}
                                </span>
                                {sec.rejectType === 'FINAL' && (
                                  <span className="rounded-full bg-[#7F1D1D] px-2 py-0.5 text-[11px] font-bold text-[#FFFFFF]">
                                    {t('admin:queue.dossier.sectionStatuses.finalBan')}
                                  </span>
                                )}
                                {sec.rejectionReason && (
                                  <span className="text-[12px] font-semibold text-[#B91C1C]">
                                    {sec.rejectionReason}
                                  </span>
                                )}
                              </div>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#F1F5F9] pt-3 dark:border-[#334155]">
                          {isReviewable ? (
                            tempDecision ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDecisions((prev) => {
                                      const next = { ...prev };
                                      delete next[sec.sectionType];
                                      return next;
                                    })
                                  }
                                  className="cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#475569] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#E2E8F0]"
                                >
                                  {t('admin:queue.actions.undoDecision')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveSectionReadOnly(false);
                                    setActiveSectionType(sec.sectionType);
                                  }}
                                  className="cursor-pointer rounded-[6px] bg-[#0054A6] px-3.5 py-1.5 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#00468C] dark:bg-[#4F46E5]"
                                >
                                  {t('admin:queue.actions.reopenSection')}
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveSectionReadOnly(false);
                                  setActiveSectionType(sec.sectionType);
                                }}
                                className="cursor-pointer rounded-[6px] bg-[#0054A6] px-4 py-1.5 text-[12.5px] font-bold text-[#FFFFFF] hover:bg-[#00468C] dark:bg-[#4F46E5]"
                              >
                                {t('admin:queue.actions.openAndReview')}
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveSectionReadOnly(true);
                                setActiveSectionType(sec.sectionType);
                              }}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-1.5 text-[12px] font-bold text-[#334155] hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#E2E8F0]"
                            >
                              <AppIcon name="eye" size="xs" />
                              <span>{t('admin:queue.actions.previewSection')}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {submitError && (
                <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-[13px] font-bold text-[#991B1B]">
                  {submitError}
                </div>
              )}
            </div>

            {/* Bottom Action Bar */}
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4 dark:border-[#334155] dark:bg-[#0F172A]/60">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void handleCloseAndRelease()}
                className="min-h-[40px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-5 py-2 text-[13px] font-bold text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-50 dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#E2E8F0]"
              >
                {t('admin:queue.actions.closeDrawer')}
              </button>

              {isOwnedActiveReview && (
                <button
                  type="button"
                  disabled={!readyToSubmit || isSubmitting}
                  onClick={() => void handleSubmitFinalDecision()}
                  className="min-h-[40px] cursor-pointer rounded-[6px] bg-[#0054A6] px-6 py-2 text-[13.5px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#00468C] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#4F46E5] dark:hover:bg-[#7C3AED]"
                >
                  {t('admin:queue.actions.submitFinalDecision', {
                    decided: decidedCount,
                    total: totalReviewable,
                  })}
                </button>
              )}
            </footer>
          </>
        )}
      </div>

      {rejectingSection && (
        <RejectionReasonModal
          sectionType={rejectingSection}
          sectionTitle={rejectingSectionTitle}
          initialSelectedCode={decisions[rejectingSection]?.rejectionCode}
          onConfirm={handleConfirmRejectReason}
          onCancel={() => setRejectingSection(null)}
        />
      )}
    </div>
  );
}
