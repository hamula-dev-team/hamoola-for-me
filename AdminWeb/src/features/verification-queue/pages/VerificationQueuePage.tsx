import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { mapServerRequestToItem } from '../../../shared/admin/adminMappers.ts';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { resolveQueueVisualPolicy } from '../../../shared/admin/queueVisualPolicy.ts';
import type {
  VerificationPaginationMeta,
  VerificationQueueScope,
  VerificationRequestItem,
} from '../../../shared/admin/types.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import {
  fetchAdminVerificationRequestDetailApi,
  fetchAdminVerificationRequestsApi,
} from '../../../shared/api/verificationAdminApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { formatLocalDate } from '../../../shared/utils/dateFormat.ts';
import { formatShortPersonName } from '../../../shared/utils/personName.ts';
import { QueueActionModal } from '../components/QueueActionModal.tsx';
import { RejectionReasonsCatalogModal } from '../components/RejectionReasonsCatalogModal.tsx';
import { VerificationReviewDrawer } from '../components/VerificationReviewDrawer.tsx';
import {
  formatRemainingCountdown,
  resolveCanonicalRoleKey,
} from '../domain/applicantCases.ts';
import {
  type DossierPathwayKind,
  resolveDossierPathwayKind,
} from '../domain/verificationSchemas.ts';

type QueueScopeTab = 'AVAILABLE' | 'IN_REVIEW' | 'REJECTED';
type RoleFilter =
  | 'ALL'
  | 'INDIVIDUAL_SHIPPER'
  | 'BUSINESS_SHIPPER'
  | 'TRANSPORT_PARTNER'
  | 'INDEPENDENT_DRIVER'
  | 'FLEET_DRIVER';
type PathwayFilter = 'ALL' | DossierPathwayKind;

const TAB_TO_API_SCOPE: Record<QueueScopeTab, VerificationQueueScope> = {
  AVAILABLE: 'AVAILABLE',
  IN_REVIEW: 'TEAM',
  REJECTED: 'REJECTED',
};

export function VerificationQueuePage() {
  const { t, i18n } = useTranslation('admin');
  const { showToast } = useToast();
  const { requestId } = useParams<{ requestId?: string }>();
  const navigate = useNavigate();
  const {
    accessToken,
    queueSummary,
    pendingNotices,
    verificationRevision,
    currentStaff,
    hasPermission,
    pickRequest,
    returnRequestToQueue,
    takeoverRequest,
    closeRequest,
    acknowledgeQueueNotice,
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
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [pathwayFilter, setPathwayFilter] = useState<PathwayFilter>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [pagedItems, setPagedItems] = useState<VerificationRequestItem[]>([]);
  const [pagination, setPagination] = useState<VerificationPaginationMeta>({
    page: 1,
    pageSize: 20,
    totalCount: 0,
    hasNextPage: false,
  });
  const [isLoadingList, setIsLoadingList] = useState(false);

  const [activeDetailItem, setActiveDetailItem] =
    useState<VerificationRequestItem | null>(null);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [closeTarget, setCloseTarget] =
    useState<VerificationRequestItem | null>(null);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [detailLoadError, setDetailLoadError] = useState<string | null>(null);
  const expiredSyncTriggeredRef = useRef<Set<string>>(new Set());
  const listAbortRef = useRef<AbortController | null>(null);

  const loadPagedScope = useCallback(async () => {
    if (!accessToken) return;
    listAbortRef.current?.abort();
    const controller = new AbortController();
    listAbortRef.current = controller;
    setIsLoadingList(true);
    try {
      const res = await fetchAdminVerificationRequestsApi(
        accessToken,
        i18n.language,
        {
          scope: TAB_TO_API_SCOPE[scopeTab],
          requestType: roleFilter === 'ALL' ? undefined : roleFilter,
          pathway: pathwayFilter === 'ALL' ? undefined : pathwayFilter,
          page,
          pageSize,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setIsLoadingList(false);
      if (res.ok && res.data) {
        setPagedItems(res.data.items.map(mapServerRequestToItem));
        setPagination(res.data.pagination);
      }
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof DOMException && err.name === 'AbortError')
      ) {
        return;
      }
      setIsLoadingList(false);
    }
  }, [accessToken, i18n.language, page, pageSize, pathwayFilter, roleFilter, scopeTab]);

  useEffect(() => {
    if (!accessToken) return;
    void loadPagedScope();
    return () => {
      listAbortRef.current?.abort();
    };
  }, [accessToken, loadPagedScope, verificationRevision]);

  useEffect(() => {
    if (!requestId) {
      setDetailLoadError(null);
      return;
    }
    if (!accessToken) {
      return;
    }
    const controller = new AbortController();
    setDetailLoadError(null);
    void fetchAdminVerificationRequestDetailApi(
      accessToken,
      requestId,
      i18n.language,
      controller.signal,
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        if (!res.ok || !res.data) {
          const message = resolveApiErrorMessage(res, (k) => t(k));
          setDetailLoadError(message);
          showToast(message, 'error');
          return;
        }
        setDetailLoadError(null);
        setActiveDetailItem(mapServerRequestToItem(res.data));
      })
      .catch((err) => {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
        const message = t('common:errors.unknown');
        setDetailLoadError(message);
        showToast(message, 'error');
      });
    return () => {
      controller.abort();
    };
  }, [accessToken, i18n.language, requestId, showToast, t]);

  const resolvedDetailItem = useMemo(() => {
    if (!requestId) return null;
    if (activeDetailItem && activeDetailItem.id === requestId) {
      return activeDetailItem;
    }
    return pagedItems.find((item) => item.id === requestId) ?? null;
  }, [activeDetailItem, pagedItems, requestId]);

  useEffect(() => {
    const expiredIds = pagedItems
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
  }, [nowMs, pagedItems, refreshVerificationData]);

  const hasActiveTimers = useMemo(
    () =>
      pagedItems.some(
        (r) => r.status === 'SUBMITTED' && Boolean(r.assignmentExpiresAt),
      ),
    [pagedItems],
  );

  useEffect(() => {
    if (!hasActiveTimers) return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasActiveTimers]);

  const handlePickOrResume = async (req: VerificationRequestItem) => {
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
    if (res.item) {
      setActiveDetailItem(res.item);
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
    if (res.item) {
      setActiveDetailItem(res.item);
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

  const handleConfirmClose = async (reason: string | null) => {
    if (!closeTarget) return;
    setCloseError(null);
    setBusyRequestId(closeTarget.id);
    const res = await closeRequest(
      closeTarget.id,
      reason,
      closeTarget.assignmentVersion,
    );
    setBusyRequestId(null);
    if (!res.ok) {
      setCloseError(resolveApiErrorMessage(res, (k) => t(k)));
      return;
    }
    setCloseTarget(null);
    showToast(t('queue.actions.closeSuccessToast'), 'success');
  };

  const renderNoticeReasonText = (
    reasonCode: 'UNLOCKED_BY_ADMIN' | 'TAKEN_OVER_BY_ADMIN' | 'EXPIRED',
  ) => {
    if (reasonCode === 'UNLOCKED_BY_ADMIN') return t('queue.notices.unlockedByAdmin');
    if (reasonCode === 'TAKEN_OVER_BY_ADMIN') return t('queue.notices.takenOverByAdmin');
    return t('queue.notices.expired');
  };

  const renderStandardRows = (
    items: VerificationRequestItem[],
    emptyKey: string,
    mode: 'AVAILABLE' | 'REJECTED',
  ) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-start text-[13.5px]">
        <thead>
          <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B] dark:border-[#334155]">
            <th className="py-3 pe-4 text-start">{t('queue.applicantCol')}</th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {t('queue.accountTypeCol')}
            </th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {t('queue.verificationTypeCol')}
            </th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {t('queue.dateCol')}
            </th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {t('queue.statusCol')}
            </th>
            <th className="whitespace-nowrap py-3 text-end">
              {t('queue.actionCol')}
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#334155]">
          {items.map((item) => {
            const initialChar = item.applicantName.trim().slice(0, 1) || '•';
            const docTitle = t(`queue.canonicalRoles.${resolveCanonicalRoleKey(item)}`);
            const pathway = resolveDossierPathwayKind(item);
            const isBusy = busyRequestId === item.id;

            return (
              <tr
                key={item.id}
                className="transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#334155]/30"
              >
                <td className="py-3.5 pe-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[13px] font-bold text-[#475569] dark:bg-[#334155] dark:text-[#E2E8F0]">
                      {initialChar}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#14213D] dark:text-[#F1F5F9]">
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
                  <div className="font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                    {docTitle}
                  </div>
                </td>

                <td className="whitespace-nowrap py-3.5 pe-4">
                  <span className="inline-block rounded bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#1D4ED8] dark:bg-[#1E3A8A]/40 dark:text-[#BFDBFE]">
                    {t(`queue.pathwayBadges.${pathway}`)}
                  </span>
                </td>

                <td className="whitespace-nowrap py-3.5 pe-4">
                  <span className="inline-block w-full text-start text-[12.5px] font-medium text-[#475569] dark:text-[#CBD5E1]">
                    <span dir="ltr" className="inline-block tabular-nums">
                      {formatLocalDate(item.reviewedAt ?? item.submittedAt)}
                    </span>
                  </span>
                </td>

                <td className="whitespace-nowrap py-3.5 pe-4">
                  <span
                    className={[
                      'inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-bold',
                      item.status === 'REJECTED' ||
                      item.status === 'PARTIALLY_REJECTED'
                        ? 'bg-[#FEE2E2] text-[#991B1B]'
                        : 'bg-[#FEF3C7] text-[#92400E]',
                    ].join(' ')}
                  >
                    {t(`queue.statusLabels.${item.status}`)}
                  </span>
                </td>

                <td className="whitespace-nowrap py-3.5 text-end">
                  <div className="inline-flex items-center justify-end gap-2">
                    {viewMode === 'OBSERVER' || mode === 'REJECTED' ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/verification-queue/${item.id}`)}
                        className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 py-1.5 text-[12.5px] font-bold text-[#334155] transition-colors hover:bg-[#F8FAFC] dark:border-[#475569] dark:bg-[#1E293B] dark:text-[#E2E8F0]"
                      >
                        <AppIcon name="eye" size="xs" />
                        <span>{t('queue.actions.inspectReadOnly')}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handlePickOrResume(item)}
                        className="min-h-[38px] cursor-pointer whitespace-nowrap rounded-[6px] bg-[#0054A6] px-4 py-1.5 text-[12.5px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#00468C] disabled:opacity-50 dark:bg-[#4F46E5] dark:hover:bg-[#7C3AED]"
                      >
                        {t('queue.actions.pickForReview')}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}

          {!isLoadingList && items.length === 0 && (
            <tr>
              <td
                colSpan={6}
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

  const renderInReviewRows = (items: VerificationRequestItem[]) => (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-start text-[13.5px]">
        <thead>
          <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B] dark:border-[#334155]">
            <th className="py-3 pe-4 text-start">{t('queue.applicantCol')}</th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {t('queue.accountTypeCol')}
            </th>
            <th className="whitespace-nowrap py-3 pe-4 text-start">
              {t('queue.verificationTypeCol')}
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

        <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#334155]">
          {items.map((item) => {
            const initialChar = item.applicantName.trim().slice(0, 1) || '•';
            const docTitle = t(`queue.canonicalRoles.${resolveCanonicalRoleKey(item)}`);
            const pathway = resolveDossierPathwayKind(item);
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
                className="transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#334155]/30"
              >
                <td className="py-3.5 pe-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F1F5F9] text-[13px] font-bold text-[#475569] dark:bg-[#334155] dark:text-[#E2E8F0]">
                      {initialChar}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-bold text-[#14213D] dark:text-[#F1F5F9]">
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
                  <span className="inline-block rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[12px] font-semibold text-[#334155] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#E2E8F0]">
                    {docTitle}
                  </span>
                </td>

                <td className="whitespace-nowrap py-3.5 pe-4">
                  <span className="inline-block rounded bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-bold text-[#1D4ED8] dark:bg-[#1E3A8A]/40 dark:text-[#BFDBFE]">
                    {t(`queue.pathwayBadges.${pathway}`)}
                  </span>
                </td>

                <td className="py-3.5 pe-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#0054A6] dark:bg-[#4F46E5]" />
                    <span className="truncate font-semibold text-[#14213D] dark:text-[#F1F5F9]">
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

                <td className="whitespace-nowrap py-3.5 text-end">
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
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setCloseError(null);
                            setCloseTarget(item);
                          }}
                          className="min-h-[36px] cursor-pointer whitespace-nowrap rounded-[6px] border border-[#FCA5A5] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:opacity-50 dark:border-[#7F1D1D] dark:bg-[#1E293B] dark:text-[#FCA5A5] dark:hover:bg-[#450A0A]"
                        >
                          {t('queue.actions.closeRequest')}
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}

          {!isLoadingList && items.length === 0 && (
            <tr>
              <td
                colSpan={6}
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

  const fromIdx =
    pagination.totalCount === 0
      ? 0
      : (pagination.page - 1) * pagination.pageSize + 1;
  const toIdx = Math.min(
    pagination.totalCount,
    pagination.page * pagination.pageSize,
  );

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
        <div>
          <h1 className="text-[22px] font-bold text-[#14213D] sm:text-[24px] dark:text-[#F1F5F9]">
            {pageTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setShowCatalogModal(true)}
              className="inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
            >
              <AppIcon name="sliders" size="sm" />
              <span>{t('queue.actions.manageRejectionReasons')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              void refreshVerificationData();
              void loadPagedScope();
            }}
            className="inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
          >
            <AppIcon name="refreshCw" size="sm" />
            <span>{t('staff.refreshBtn')}</span>
          </button>
        </div>
      </header>

      {/* Direct Request Detail Load Error Banner */}
      {detailLoadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-semibold text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#450A0A]/40 dark:text-[#FCA5A5]"
        >
          <div className="flex items-center gap-2.5">
            <AppIcon name="alertTriangle" size="sm" className="shrink-0" />
            <span>{detailLoadError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setDetailLoadError(null);
              if (requestId) {
                navigate('/verification-queue');
              }
            }}
            className="cursor-pointer rounded-[6px] border border-[#FCA5A5] bg-[#FFFFFF] px-3 py-1 text-[12px] font-bold text-[#991B1B] hover:bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#1E293B] dark:text-[#FCA5A5]"
          >
            {t('queue.actions.closeDrawer')}
          </button>
        </div>
      )}

      {/* Pending Queue Notices Banner */}
      {pendingNotices.length > 0 && (
        <div className="space-y-2">
          {pendingNotices.map((notice) => (
            <div
              key={notice.requestId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-[13px] text-[#92400E] dark:border-[#78350F] dark:bg-[#451A03]/40 dark:text-[#FDE68A]"
            >
              <div className="flex items-start gap-2.5">
                <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
                <div>
                  <div className="font-bold">{t('queue.notices.title')}</div>
                  <div className="mt-0.5">
                    {renderNoticeReasonText(notice.reasonCode)}
                    {queueSummary?.cooldownMinutes
                      ? ` — ${t('queue.notices.cooldownHint', {
                          minutes: queueSummary.cooldownMinutes,
                        })}`
                      : ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void acknowledgeQueueNotice(notice.requestId)}
                className="cursor-pointer rounded-[6px] bg-[#92400E] px-3.5 py-1.5 text-[12px] font-bold text-[#FFFFFF] hover:bg-[#78350F]"
              >
                {t('queue.notices.acknowledgeBtn')}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Unified 3-Tab Queue Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav
          aria-label={pageTitle}
          className="flex flex-wrap items-center gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-1.5 dark:border-[#334155] dark:bg-[#1E293B]"
        >
          {(
            [
              {
                key: 'AVAILABLE' as const,
                count: queueSummary?.availableCount ?? 0,
                showPulse: availableIndicatorOn,
                pulseColor: visualPolicy.availableColor,
              },
              {
                key: 'IN_REVIEW' as const,
                count: queueSummary?.teamActiveCount ?? 0,
                showPulse: inReviewIndicatorOn,
                pulseColor: visualPolicy.inReviewColor,
              },
              {
                key: 'REJECTED' as const,
                count: queueSummary?.rejectedCount ?? 0,
                showPulse: false,
                pulseColor: null,
              },
            ] as const
          ).map((tab) => {
            const isTabActive = scopeTab === tab.key;
            const hasCount = tab.count > 0;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setScopeTab(tab.key);
                  setPage(1);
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
                              ? {
                                  color: isTabActive
                                    ? '#FFFFFF'
                                    : visualPolicy.rejectedColor,
                                }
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

        {/* Role & Pathway Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="verification-role-filter"
              className="text-[12.5px] font-semibold text-[#64748B]"
            >
              {t('queue.filters.roleLabel')}
            </label>
            <select
              id="verification-role-filter"
              value={roleFilter}
              onChange={(e) => {
                const nextRole = e.target.value as RoleFilter;
                setRoleFilter(nextRole);
                if (
                  nextRole !== 'ALL' &&
                  nextRole !== 'BUSINESS_SHIPPER' &&
                  pathwayFilter === 'ACCOUNT_UPGRADE'
                ) {
                  setPathwayFilter('ALL');
                }
                setPage(1);
              }}
              className="h-[38px] rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] font-semibold text-[#14213D] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
            >
              <option value="ALL">{t('queue.filters.allRoles')}</option>
              <option value="INDIVIDUAL_SHIPPER">
                {t('queue.canonicalRoles.individualShipper')}
              </option>
              <option value="BUSINESS_SHIPPER">
                {t('queue.canonicalRoles.businessShipper')}
              </option>
              <option value="TRANSPORT_PARTNER">
                {t('queue.canonicalRoles.transportPartner')}
              </option>
              <option value="INDEPENDENT_DRIVER">
                {t('queue.canonicalRoles.independentDriver')}
              </option>
              <option value="FLEET_DRIVER">
                {t('queue.canonicalRoles.fleetDriver')}
              </option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="verification-pathway-filter"
              className="text-[12.5px] font-semibold text-[#64748B]"
            >
              {t('queue.filters.pathwayLabel')}
            </label>
            <select
              id="verification-pathway-filter"
              value={pathwayFilter}
              onChange={(e) => {
                setPathwayFilter(e.target.value as PathwayFilter);
                setPage(1);
              }}
              className="h-[38px] rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] font-semibold text-[#14213D] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
            >
              <option value="ALL">{t('queue.filters.allPathways')}</option>
              <option value="INITIAL_VERIFICATION">
                {t('queue.pathwayBadges.INITIAL_VERIFICATION')}
              </option>
              {(roleFilter === 'ALL' || roleFilter === 'BUSINESS_SHIPPER') && (
                <option value="ACCOUNT_UPGRADE">
                  {t('queue.pathwayBadges.ACCOUNT_UPGRADE')}
                </option>
              )}
              <option value="DOCUMENT_UPDATE">
                {t('queue.pathwayBadges.DOCUMENT_UPDATE')}
              </option>
            </select>
          </div>
        </div>
      </div>

      <section className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#334155] dark:bg-[#1E293B]">
        {scopeTab === 'AVAILABLE' &&
          renderStandardRows(
            pagedItems,
            'queue.emptyScopes.AVAILABLE',
            'AVAILABLE',
          )}

        {scopeTab === 'IN_REVIEW' && renderInReviewRows(pagedItems)}

        {scopeTab === 'REJECTED' &&
          renderStandardRows(
            pagedItems,
            'queue.emptyScopes.REJECTED',
            'REJECTED',
          )}

        {/* Server-Side Pagination Footer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4 text-[12.5px] text-[#64748B] dark:border-[#334155]">
          <div className="tabular-nums">
            {t('queue.pagination.showing', {
              from: fromIdx,
              to: toIdx,
              total: pagination.totalCount,
            })}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span>{t('queue.pagination.pageSizeLabel')}</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number.parseInt(e.target.value, 10));
                  setPage(1);
                }}
                className="rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1 text-[12px] font-bold text-[#14213D] dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1 || isLoadingList}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1 text-[12px] font-bold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#E2E8F0]"
              >
                {t('queue.pagination.previous')}
              </button>
              <span dir="ltr" className="px-2 font-bold tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                {pagination.page}
              </span>
              <button
                type="button"
                disabled={!pagination.hasNextPage || isLoadingList}
                onClick={() => setPage((p) => p + 1)}
                className="cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1 text-[12px] font-bold text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#E2E8F0]"
              >
                {t('queue.pagination.next')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {resolvedDetailItem && (
        <VerificationReviewDrawer
          item={resolvedDetailItem}
          onClose={() => {
            setActiveDetailItem(null);
            navigate('/verification-queue');
          }}
          onCompleted={() => {
            void loadPagedScope();
          }}
        />
      )}

      {showCatalogModal && isSuperAdmin && (
        <RejectionReasonsCatalogModal
          onClose={() => setShowCatalogModal(false)}
        />
      )}

      {closeTarget && (
        <QueueActionModal
          mode="close"
          applicantName={closeTarget.applicantName}
          docTitle={t(`queue.canonicalRoles.${resolveCanonicalRoleKey(closeTarget)}`)}
          isSubmitting={busyRequestId === closeTarget.id}
          errorMessage={closeError}
          onConfirm={handleConfirmClose}
          onCancel={() => {
            setCloseTarget(null);
            setCloseError(null);
          }}
        />
      )}
    </div>
  );
}
