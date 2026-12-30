import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { formatLocalDateTime } from '../../../shared/utils/dateFormat.ts';
import { identityAdminApi } from '../api/identityAdminApi.ts';
import { DeletionActionModal } from '../components/IdentityActionModals.tsx';
import { DeletionStatusBadge } from '../components/IdentityStatusBadges.tsx';
import { useDeletionRequests } from '../hooks/useIdentityQueries.ts';
import type { AdminDeletionRequestItem } from '../types/identityAdmin.types.ts';

type HistoryStatusFilter = 'HISTORY' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export function AccountDeletionRequestsPage() {
  const { t, i18n } = useTranslation(['identity', 'common']);
  const { showToast } = useToast();
  const locale = i18n.language.startsWith('en') ? 'en' : 'ar';

  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [historyStatus, setHistoryStatus] = useState<HistoryStatusFilter>('HISTORY');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const statusFilter = tab === 'pending' ? 'PENDING' : historyStatus;

  useEffect(() => {
    const next = searchInput.trim();
    if (next === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(next);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const { items, totalCount, pendingCount, historyCount, loading, error, reload } = useDeletionRequests(
    locale,
    statusFilter,
    page,
    pageSize,
    debouncedSearch || undefined,
  );
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    if (!loading && totalPages > 0 && page > totalPages) {
      setPage(totalPages);
    }
  }, [loading, page, totalPages]);

  const [activeModal, setActiveModal] = useState<{
    mode: 'approve' | 'reject';
    item: AdminDeletionRequestItem;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async (noteOrReason: string) => {
    if (!activeModal) return;
    setSubmitting(true);
    const { mode, item } = activeModal;
    const res =
      mode === 'approve'
        ? await identityAdminApi.approveDeletionRequest(locale, item.requestId, {
            rowVersion: item.rowVersion,
            reasonOrNote: noteOrReason || null,
          })
        : await identityAdminApi.rejectDeletionRequest(locale, item.requestId, {
            rowVersion: item.rowVersion,
            reasonOrNote: noteOrReason,
          });
    setSubmitting(false);

    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      setActiveModal(null);
      await reload();
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
      if (res.status === 409) {
        setActiveModal(null);
        await reload();
      }
    }
  };

  const activeModalSummary = activeModal
    ? `${
        activeModal.item.fullName === 'DELETED'
          ? t('identity:screens.AccountDeletionRequestsScreen.deletedAccount')
          : activeModal.item.fullName
      } · ${activeModal.item.customerCode}`
    : undefined;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[20px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
          {t('identity:screens.AccountDeletionRequestsScreen.title')}
        </h1>
        <p className="mt-0.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
          {t('identity:screens.AccountDeletionRequestsScreen.subtitle')}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]">
        <button
          type="button"
          onClick={() => {
            setTab('pending');
            setHistoryStatus('HISTORY');
            setPage(1);
          }}
          className={`inline-flex h-[36px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors ${
            tab === 'pending'
              ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
              : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]'
          }`}
        >
          <span>{t('identity:screens.AccountDeletionRequestsScreen.tabs.pending')}</span>
          <span
            dir="ltr"
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
              tab === 'pending'
                ? 'bg-[#0054A6] text-[#FFFFFF]'
                : 'bg-[#EAEEF4] text-[#475569] dark:bg-[#334155] dark:text-[#CBD5E1]'
            }`}
          >
            {pendingCount}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('history');
            setHistoryStatus('HISTORY');
            setPage(1);
          }}
          className={`inline-flex h-[36px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors ${
            tab === 'history'
              ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
              : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]'
          }`}
        >
          <span>{t('identity:screens.AccountDeletionRequestsScreen.tabs.history')}</span>
          <span
            dir="ltr"
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
              tab === 'history'
                ? 'bg-[#0054A6] text-[#FFFFFF]'
                : 'bg-[#EAEEF4] text-[#475569] dark:bg-[#334155] dark:text-[#CBD5E1]'
            }`}
          >
            {historyCount}
          </span>
        </button>
      </div>

      <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-3 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className={tab === 'history' ? 'relative md:col-span-2' : 'relative md:col-span-3'}>
            <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-[#64748B] dark:text-[#94A3B8]">
              <AppIcon name="search" size="sm" />
            </span>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('identity:screens.AccountDeletionRequestsScreen.searchPlaceholder')}
              className="h-[38px] w-full rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] ps-9 pe-3 text-[13px] text-[#14213D] placeholder:text-[#94A3B8] focus:border-[#0054A6] focus:bg-[#FFFFFF] focus:outline-none dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:focus:border-[#80ACE0] dark:focus:bg-[#0F172A]"
            />
          </div>

          {tab === 'history' && (
            <select
              value={historyStatus}
              onChange={(e) => {
                setHistoryStatus(e.target.value as HistoryStatusFilter);
                setPage(1);
              }}
              aria-label={t('identity:screens.AccountDeletionRequestsScreen.allHistoryStatuses')}
              className="h-[38px] rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] text-[#14213D] focus:border-[#0054A6] focus:outline-none dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#80ACE0]"
            >
              <option value="HISTORY">
                {t('identity:screens.AccountDeletionRequestsScreen.allHistoryStatuses')}
              </option>
              <option value="APPROVED">{t('identity:statuses.deletion.APPROVED')}</option>
              <option value="REJECTED">{t('identity:statuses.deletion.REJECTED')}</option>
              <option value="CANCELLED">{t('identity:statuses.deletion.CANCELLED')}</option>
            </select>
          )}
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-semibold text-[#DC2626] dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void reload()}
            className="inline-flex h-[32px] cursor-pointer items-center rounded-[6px] border border-[#FECACA] bg-[#FFFFFF] px-3 text-[12px] font-semibold text-[#DC2626] hover:bg-[#FEF2F2] dark:border-rose-500/40 dark:bg-[#1E293B] dark:text-rose-300 dark:hover:bg-rose-500/10"
          >
            {t('identity:screens.AccountDeletionRequestsScreen.retry')}
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-10 text-center text-[13px] font-semibold text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
          {t('identity:screens.AccountDeletionRequestsScreen.loading')}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-10 text-center text-[13px] font-semibold text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
          {tab === 'pending'
            ? t('identity:screens.AccountDeletionRequestsScreen.emptyPending')
            : t('identity:screens.AccountDeletionRequestsScreen.emptyHistory')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const accentBarClass =
              item.status === 'PENDING'
                ? 'bg-[#F59E0B]'
                : item.status === 'APPROVED'
                  ? 'bg-[#10B981]'
                  : item.status === 'REJECTED'
                    ? 'bg-[#EF4444]'
                    : 'bg-[#64748B]';

            const displayName =
              item.fullName === 'DELETED'
                ? t('identity:screens.AccountDeletionRequestsScreen.deletedAccount')
                : item.fullName;

            const portalLabel = item.portalCode
              ? t(`identity:statuses.portalCode.${item.portalCode}`, {
                  defaultValue: item.portalCode,
                })
              : null;

            const hasReviewDetails = Boolean(item.reviewedAtUtc || item.adminReason);

            return (
              <article
                key={item.requestId}
                className="flex flex-col overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] transition-colors hover:border-[#93C5FD] dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#80ACE0]"
              >
                <div className={`h-[3px] w-full ${accentBarClass}`} />

                <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="truncate text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                          {displayName}
                        </h2>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                          <span dir="ltr" className="tabular-nums">
                            {item.customerCode}
                          </span>
                          {portalLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{portalLabel}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <DeletionStatusBadge status={item.status} />
                    </div>

                    <dl className="space-y-2 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] p-3 text-[12.5px] dark:border-[#334155] dark:bg-[#0F172A]">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                          {t('identity:screens.AccountDeletionRequestsScreen.columns.phone')}
                        </dt>
                        <dd dir="ltr" className="font-semibold tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                          {item.countryCode} {item.phoneNumber}
                        </dd>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                          {t('identity:screens.AccountDeletionRequestsScreen.columns.requestedAt')}
                        </dt>
                        <dd dir="ltr" className="tabular-nums text-[#475569] dark:text-[#CBD5E1]">
                          {formatLocalDateTime(item.requestedAtUtc)}
                        </dd>
                      </div>

                      <div className="border-t border-[#E2E8F0] pt-2 dark:border-[#334155]">
                        <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                          {t('identity:screens.AccountDeletionRequestsScreen.columns.userReason')}
                        </dt>
                        <dd className="mt-0.5 break-words text-[#475569] dark:text-[#CBD5E1]">
                          {item.userReason ?? '—'}
                        </dd>
                      </div>

                      {hasReviewDetails && (
                        <>
                          <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2 dark:border-[#334155]">
                            <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                              {t('identity:screens.AccountDeletionRequestsScreen.columns.reviewedAt')}
                            </dt>
                            <dd dir="ltr" className="tabular-nums text-[#475569] dark:text-[#CBD5E1]">
                              {formatLocalDateTime(item.reviewedAtUtc)}
                            </dd>
                          </div>

                          <div>
                            <dt className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                              {t('identity:screens.AccountDeletionRequestsScreen.columns.adminReason')}
                            </dt>
                            <dd className="mt-0.5 break-words text-[#475569] dark:text-[#CBD5E1]">
                              {item.adminReason ?? '—'}
                            </dd>
                          </div>
                        </>
                      )}
                    </dl>
                  </div>

                  {tab === 'pending' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveModal({ mode: 'reject', item })}
                        className="h-[36px] flex-1 cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                      >
                        {t('identity:screens.AccountDeletionRequestsScreen.rejectBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveModal({ mode: 'approve', item })}
                        className="h-[36px] flex-1 cursor-pointer rounded-[6px] bg-rose-600 px-3 text-[12.5px] font-semibold text-[#FFFFFF] transition-colors hover:bg-rose-700"
                      >
                        {t('identity:screens.AccountDeletionRequestsScreen.approveBtn')}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!error && totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2.5 dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            <span>
              {t('identity:screens.AccountDeletionRequestsScreen.totalCount', {
                count: totalCount,
              })}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {t('identity:screens.AccountDeletionRequestsScreen.pageInfo', {
                page: safePage,
                totalPages,
              })}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-[34px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
            >
              {t('identity:screens.AccountDeletionRequestsScreen.prevPage')}
            </button>
            <button
              type="button"
              disabled={loading || safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-[34px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
            >
              {t('identity:screens.AccountDeletionRequestsScreen.nextPage')}
            </button>
          </div>
        </div>
      )}

      <DeletionActionModal
        isOpen={Boolean(activeModal)}
        mode={activeModal?.mode ?? 'approve'}
        targetSummary={activeModalSummary}
        submitting={submitting}
        onClose={() => setActiveModal(null)}
        onConfirm={(noteOrReason) => void handleConfirm(noteOrReason)}
      />
    </div>
  );
}
