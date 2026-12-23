import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { resolveQueueVisualPolicy } from '../../../shared/admin/queueVisualPolicy.ts';
import type { VerificationRequestItem } from '../../../shared/admin/types.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { formatShortPersonName } from '../../../shared/utils/personName.ts';
import { VerificationReviewDrawer } from '../components/VerificationReviewDrawer.tsx';
import {
  type ApplicantCase,
  formatRemainingCountdown,
  getModuleTabTitle,
  groupRequestsIntoApplicantCases,
} from '../domain/applicantCases.ts';

type QueueScopeTab = 'AVAILABLE' | 'IN_REVIEW' | 'REJECTED';

export function VerificationQueuePage() {
  const { t, i18n } = useTranslation('admin');
  const { showToast } = useToast();
  const { requestId } = useParams<{ requestId?: string }>();
  const navigate = useNavigate();
  const {
    requests,
    queueSummary,
    currentStaff,
    hasPermission,
    pickRequest,
    returnRequestToQueue,
    takeoverRequest,
    refreshVerificationData,
  } = useAdminStore();

  const isAr = !i18n.language.startsWith('en');
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const canManage = isSuperAdmin || hasPermission('verification.manage');
  const viewMode: 'OVERSIGHT' | 'OFFICER' | 'OBSERVER' = isSuperAdmin
    ? 'OVERSIGHT'
    : canManage
      ? 'OFFICER'
      : 'OBSERVER';

  const visualPolicy = useMemo(
    () => resolveQueueVisualPolicy(queueSummary?.visualPolicy),
    [queueSummary?.visualPolicy],
  );
  const indicatorsActive = visualPolicy.indicatorsEnabled;
  const availableIndicatorOn = indicatorsActive && visualPolicy.availableEnabled;
  const inReviewIndicatorOn = indicatorsActive && visualPolicy.inReviewEnabled;
  const rejectedIndicatorOn = indicatorsActive && visualPolicy.rejectedEnabled;

  const [scopeTab, setScopeTab] = useState<QueueScopeTab>('AVAILABLE');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const expiredSyncTriggeredRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    void refreshVerificationData();
  }, [refreshVerificationData]);

  useEffect(() => {
    const expiredIds = requests
      .filter(
        (r) =>
          r.status === 'SUBMITTED' &&
          Boolean(r.assignmentExpiresAt) &&
          new Date(r.assignmentExpiresAt!).getTime() <= nowMs,
      )
      .map((r) => `${r.id}:${r.assignmentVersion ?? 0}`);

    const newlyExpired = expiredIds.filter(
      (key) => !expiredSyncTriggeredRef.current.has(key),
    );
    if (newlyExpired.length > 0) {
      newlyExpired.forEach((key) => expiredSyncTriggeredRef.current.add(key));
      void refreshVerificationData();
    }
  }, [nowMs, refreshVerificationData, requests]);

  const hasActiveTimers = useMemo(
    () =>
      requests.some(
        (r) => r.status === 'SUBMITTED' && Boolean(r.assignmentExpiresAt),
      ),
    [requests],
  );

  useEffect(() => {
    if (!hasActiveTimers) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasActiveTimers]);

  const availableRequests = useMemo(
    () =>
      requests.filter(
        (r) =>
          r.status === 'SUBMITTED' &&
          !r.isAssignedToCaller &&
          !r.isAssignedToOther,
      ),
    [requests],
  );

  const inReviewRequests = useMemo(
    () =>
      requests.filter(
        (r) =>
          r.status === 'SUBMITTED' &&
          (r.isAssignedToCaller || r.isAssignedToOther),
      ),
    [requests],
  );

  const rejectedRequests = useMemo(
    () => requests.filter((r) => r.status === 'REJECTED'),
    [requests],
  );

  const activeTab: QueueScopeTab = scopeTab;

  const allCases = useMemo(
    () => groupRequestsIntoApplicantCases(requests, isAr),
    [isAr, requests],
  );

  const activeCase: ApplicantCase | undefined = requestId
    ? allCases.find(
        (c) =>
          c.userId === requestId || c.modules.some((m) => m.id === requestId),
      )
    : undefined;

  const handleStartOrResume = async (req: VerificationRequestItem) => {
    if (req.isAssignedToCaller) {
      navigate(`/verification-queue/${req.id}`);
      return;
    }

    setBusyRequestId(req.id);
    const res = await pickRequest(req.id);
    setBusyRequestId(null);
    if (!res.ok) {
      showToast(resolveApiErrorMessage(res, (k) => t(k)), 'error');
      return;
    }
    navigate(`/verification-queue/${req.id}`);
  };

  const handleTakeover = async (req: VerificationRequestItem) => {
    setBusyRequestId(req.id);
    const res = await takeoverRequest(req.id);
    setBusyRequestId(null);
    if (!res.ok) {
      showToast(resolveApiErrorMessage(res, (k) => t(k)), 'error');
      return;
    }
    navigate(`/verification-queue/${req.id}`);
  };

  const handleUnlock = async (req: VerificationRequestItem) => {
    setBusyRequestId(req.id);
    const res = await returnRequestToQueue(req.id, {
      assignmentVersion: req.assignmentVersion,
    });
    setBusyRequestId(null);
    if (!res.ok) {
      showToast(resolveApiErrorMessage(res, (k) => t(k)), 'error');
      return;
    }
    showToast(t('queue.actions.unlockSuccessToast'), 'success');
  };

  const renderStandardRows = (
    items: VerificationRequestItem[],
    emptyKey: string,
    mode: 'AVAILABLE' | 'MINE' | 'REJECTED',
  ) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-start text-[13.5px]">
        <thead>
          <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
            <th className="py-3 pe-4 text-start">
              {t('queue.applicantCol')}
            </th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {t('queue.typeDocCol')}
            </th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {mode === 'MINE' ? t('queue.oversightCols.remaining') : t('queue.dateCol')}
            </th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {t('queue.statusCol')}
            </th>
            <th className="whitespace-nowrap py-3 text-end">
              {t('queue.actionCol')}
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-[#F1F5F9]">
          {items.map((item) => {
            const initialChar = item.applicantName.trim().slice(0, 1) || '•';
            const docTitle = getModuleTabTitle(item, isAr);
            const countdown =
              mode === 'MINE'
                ? formatRemainingCountdown(item.assignmentExpiresAt, nowMs)
                : null;
            const isBusy = busyRequestId === item.id;

            return (
              <tr
                key={item.id}
                className="transition-colors hover:bg-[#F8FAFC]"
              >
                <td className="py-3.5 pe-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[13px] font-bold text-[#475569]">
                      {initialChar}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#14213D]">
                        {item.applicantName}
                      </div>
                      <div className="text-start text-[12px] text-[#64748B]">
                        <span dir="ltr" className="inline-block tabular-nums">
                          {item.applicantPhone}
                        </span>
                      </div>
                    </div>
                  </div>
                </td>

                <td className="whitespace-nowrap py-3.5 pe-4">
                  <div className="font-semibold text-[#14213D]">{docTitle}</div>
                </td>

                <td className="whitespace-nowrap py-3.5 pe-4">
                  {countdown ? (
                    <span
                      dir="ltr"
                      className={[
                        'inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1 text-[12.5px] font-bold tabular-nums',
                        countdown.isWarning
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : 'bg-[#EEF2FF] text-[#4338CA]',
                      ].join(' ')}
                    >
                      <AppIcon name="clock" size="xs" />
                      <span>{countdown.formatted}</span>
                    </span>
                  ) : (
                    <span className="inline-block w-full text-start text-[12.5px] font-medium text-[#475569]">
                      <span dir="ltr" className="inline-block tabular-nums">
                        {(item.reviewedAt ?? item.submittedAt).slice(0, 10)}
                      </span>
                    </span>
                  )}
                </td>

                <td className="whitespace-nowrap py-3.5 pe-4">
                  <span
                    className={[
                      'inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold',
                      item.status === 'REJECTED'
                        ? 'bg-[#FEE2E2] text-[#991B1B]'
                        : mode === 'MINE'
                          ? 'bg-[#EEF2FF] text-[#4338CA]'
                          : 'bg-[#FEF3C7] text-[#92400E]',
                    ].join(' ')}
                  >
                    {mode === 'MINE'
                      ? t('queue.badges.myActiveReview')
                      : t(`queue.statusLabels.${item.status}`)}
                  </span>
                </td>

                <td className="whitespace-nowrap py-3.5 text-end">
                  <div className="inline-flex items-center justify-end gap-2">
                    {viewMode === 'OBSERVER' || mode === 'REJECTED' ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/verification-queue/${item.id}`)}
                        className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-1.5 text-[12.5px] font-bold text-[#334155] transition-colors hover:bg-[#F8FAFC]"
                      >
                        <AppIcon name="eye" size="xs" />
                        <span>{t('queue.actions.inspectReadOnly')}</span>
                      </button>
                    ) : viewMode === 'OVERSIGHT' && mode === 'AVAILABLE' ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleTakeover(item)}
                        className="min-h-[38px] cursor-pointer whitespace-nowrap rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-4 py-1.5 text-[12.5px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#00468C] dark:hover:bg-[#7C3AED] disabled:opacity-50"
                      >
                        {t('queue.actions.takeoverReview')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStartOrResume(item)}
                        className="min-h-[38px] cursor-pointer whitespace-nowrap rounded-[6px] bg-[#0054A6] dark:bg-[#4F46E5] px-4 py-1.5 text-[12.5px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#00468C] dark:hover:bg-[#7C3AED] disabled:opacity-50"
                      >
                        {t('queue.actions.startReview')}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}

          {items.length === 0 && (
            <tr>
              <td
                colSpan={5}
                className="py-10 text-center text-[13px] font-medium text-[#94A3B8]"
              >
                {t(emptyKey)}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  const renderOversightActiveRows = (items: VerificationRequestItem[]) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-start text-[13.5px]">
        <thead>
          <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
            <th className="py-3 pe-4 text-start">
              {t('queue.applicantCol')}
            </th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {t('queue.typeDocCol')}
            </th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {t('queue.oversightCols.reviewer')}
            </th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {t('queue.oversightCols.remaining')}
            </th>
            <th className="whitespace-nowrap py-3 text-end">
              {t('queue.oversightCols.action')}
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-[#F1F5F9]">
          {items.map((item) => {
            const initialChar = item.applicantName.trim().slice(0, 1) || '•';
            const docTitle = getModuleTabTitle(item, isAr);
            const rawReviewerName = isAr
              ? item.assignedStaffNameAr
              : item.assignedStaffNameEn;
            const reviewerName = rawReviewerName
              ? formatShortPersonName(rawReviewerName)
              : item.assignedStaffEmployeeCode || '—';
            const countdown = formatRemainingCountdown(
              item.assignmentExpiresAt,
              nowMs,
            );
            const isBusy = busyRequestId === item.id;

            return (
              <tr
                key={item.id}
                onClick={() => navigate(`/verification-queue/${item.id}`)}
                className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
              >
                <td className="py-3.5 pe-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[13px] font-bold text-[#475569]">
                      {initialChar}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#14213D]">
                        {item.applicantName}
                      </div>
                      <div className="text-start text-[12px] text-[#64748B]">
                        <span dir="ltr" className="inline-block tabular-nums">
                          {item.applicantPhone}
                        </span>
                      </div>
                    </div>
                  </div>
                </td>

                <td className="py-3.5 pe-3">
                  <span className="inline-block rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[12px] font-semibold text-[#334155]">
                    {docTitle}
                  </span>
                </td>

                <td className="py-3.5 pe-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#0054A6] dark:bg-[#4F46E5]" />
                    <span className="truncate font-semibold text-[#14213D]">
                      {reviewerName}
                    </span>
                  </div>
                </td>

                <td className="py-3.5 pe-3">
                  {countdown ? (
                    <span
                      dir="ltr"
                      className={[
                        'inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1 text-[12.5px] font-bold tabular-nums',
                        countdown.isWarning
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : 'bg-[#F1F5F9] text-[#334155]',
                      ].join(' ')}
                    >
                      <AppIcon name="clock" size="xs" />
                      <span>{countdown.formatted}</span>
                    </span>
                  ) : (
                    '—'
                  )}
                </td>

                <td
                  className="whitespace-nowrap py-3.5 text-end"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="inline-flex items-center justify-end gap-2">
                    {item.isAssignedToCaller && canManage && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => navigate(`/verification-queue/${item.id}`)}
                        className="min-h-[36px] cursor-pointer whitespace-nowrap rounded-[6px] bg-[#0054A6] px-3.5 py-1.5 text-[12px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#00468C] disabled:opacity-50 dark:bg-[#4F46E5] dark:hover:bg-[#7C3AED]"
                      >
                        {t('queue.actions.resumeReview')}
                      </button>
                    )}
                    {isSuperAdmin && !item.isAssignedToCaller && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleUnlock(item)}
                          className="min-h-[36px] cursor-pointer whitespace-nowrap rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-1.5 text-[12px] font-bold text-[#00468C] transition-colors hover:bg-[#EAEEF4] disabled:opacity-50 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#B3CDEC] dark:hover:bg-[#334155]"
                        >
                          {t('queue.actions.releaseLock')}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleTakeover(item)}
                          className="min-h-[36px] cursor-pointer whitespace-nowrap rounded-[6px] bg-[#0054A6] px-3.5 py-1.5 text-[12px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#00468C] disabled:opacity-50 dark:bg-[#4F46E5] dark:hover:bg-[#7C3AED]"
                        >
                          {t('queue.actions.takeoverReview')}
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}

          {items.length === 0 && (
            <tr>
              <td
                colSpan={5}
                className="py-10 text-center text-[13px] font-medium text-[#94A3B8]"
              >
                {t('queue.emptyScopes.IN_REVIEW')}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  const pageTitle =
    viewMode === 'OVERSIGHT'
      ? t('queue.oversightTitle')
      : viewMode === 'OBSERVER'
        ? t('queue.observerTitle')
        : t('queue.title');

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="space-y-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
        <div>
          <h1 className="text-[22px] font-bold text-[#14213D] sm:text-[24px] dark:text-[#F1F5F9]">
            {pageTitle}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void refreshVerificationData()}
          className="inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
        >
          <AppIcon name="refreshCw" size="sm" />
          <span>{t('staff.refreshBtn')}</span>
        </button>
      </header>

      {/* Unified 3-Tab Queue Bar (Available / In Review / Rejected) across all 3 permission levels */}
      <nav
        aria-label={pageTitle}
        className="flex flex-wrap items-center gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-1.5 dark:border-[#334155] dark:bg-[#1E293B]"
      >
        {(
          [
            {
              key: 'AVAILABLE' as const,
              count: queueSummary?.availableCount ?? availableRequests.length,
              showPulse: availableIndicatorOn,
              pulseColor: visualPolicy.availableColor,
            },
            {
              key: 'IN_REVIEW' as const,
              count:
                queueSummary?.teamActiveCount ??
                inReviewRequests.length,
              showPulse: inReviewIndicatorOn,
              pulseColor: visualPolicy.inReviewColor,
            },
            {
              key: 'REJECTED' as const,
              count: queueSummary?.rejectedCount ?? rejectedRequests.length,
              showPulse: false,
              pulseColor: null,
            },
          ] as const
        ).map((tab) => {
          const isTabActive = activeTab === tab.key;
          const hasCount = tab.count > 0;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setScopeTab(tab.key);
              }}
              className={[
                'inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] px-4 text-[13px] font-semibold tabular-nums transition-colors',
                isTabActive
                  ? 'bg-[#0054A6] text-[#FFFFFF] dark:bg-[#4F46E5]'
                  : 'text-[#475569] hover:bg-[#F6F8FB] dark:text-[#94A3B8] dark:hover:bg-[#334155]',
              ].join(' ')}
            >
              {tab.showPulse && tab.pulseColor && hasCount && (
                <span className="relative flex h-2.5 w-2.5 items-center justify-center">
                  <span
                    className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75"
                    style={{ backgroundColor: tab.pulseColor }}
                  />
                  <span
                    className="relative inline-flex h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: tab.pulseColor }}
                  />
                </span>
              )}
              <span>
                {t(`queue.scopeTabLabels.${tab.key}`)}
                {hasCount &&
                  (tab.key === 'REJECTED' ? (
                    <>
                      {' '}
                      (
                      <span
                        style={
                          rejectedIndicatorOn
                            ? { color: isTabActive ? '#FFFFFF' : visualPolicy.rejectedColor }
                            : undefined
                        }
                      >
                        {tab.count}
                      </span>
                      )
                    </>
                  ) : (
                    ` (${tab.count})`
                  ))}
              </span>
            </button>
          );
        })}
      </nav>

      <section className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
        {activeTab === 'AVAILABLE' &&
          renderStandardRows(
            availableRequests,
            'queue.emptyScopes.AVAILABLE',
            'AVAILABLE',
          )}

        {activeTab === 'IN_REVIEW' &&
          renderOversightActiveRows(inReviewRequests)}

        {activeTab === 'REJECTED' &&
          renderStandardRows(
            rejectedRequests,
            'queue.emptyScopes.REJECTED',
            'REJECTED',
          )}
      </section>

      {activeCase && (
        <VerificationReviewDrawer
          applicantCase={activeCase}
          onClose={() => navigate('/verification-queue')}
        />
      )}
    </div>
  );
}
