import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { identityAdminApi } from '../api/identityAdminApi.ts';
import { DeletionActionModal } from '../components/IdentityActionModals.tsx';
import { DeletionStatusBadge } from '../components/IdentityStatusBadges.tsx';
import { useDeletionRequests } from '../hooks/useIdentityQueries.ts';
import type { AdminDeletionRequestItem } from '../types/identityAdmin.types.ts';

export function AccountDeletionRequestsPage() {
  const { t, i18n } = useTranslation(['identity', 'common']);
  const { showToast } = useToast();
  const locale = i18n.language.startsWith('en') ? 'en' : 'ar';

  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [page, setPage] = useState(1);
  const statusFilter = tab === 'pending' ? 'PENDING' : 'HISTORY';

  const { items, loading, error, reload } = useDeletionRequests(locale, statusFilter, page);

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
            setPage(1);
          }}
          className={`inline-flex h-[36px] cursor-pointer items-center rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors ${
            tab === 'pending'
              ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
              : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]'
          }`}
        >
          {t('identity:screens.AccountDeletionRequestsScreen.tabs.pending')}
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('history');
            setPage(1);
          }}
          className={`inline-flex h-[36px] cursor-pointer items-center rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors ${
            tab === 'history'
              ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
              : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]'
          }`}
        >
          {t('identity:screens.AccountDeletionRequestsScreen.tabs.history')}
        </button>
      </div>

      {error && (
        <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-semibold text-[#DC2626] dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          {error}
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
                          {item.fullName}
                        </h2>
                        <p dir="ltr" className="mt-0.5 text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                          {item.customerCode} {item.portalCode ? `· ${item.portalCode}` : ''}
                        </p>
                      </div>
                      <DeletionStatusBadge status={item.status} />
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3 py-2 dark:border-[#334155] dark:bg-[#0F172A]">
                      <span dir="ltr" className="text-[12px] font-semibold tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                        {item.countryCode} {item.phoneNumber}
                      </span>
                      <span dir="ltr" className="text-[11.5px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                        {new Date(item.requestedAtUtc).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                      </span>
                    </div>

                    <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3 py-2 text-[12.5px] text-[#475569] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                      <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                        {t('identity:screens.AccountDeletionRequestsScreen.columns.userReason')}:{' '}
                      </span>
                      <span>{item.userReason ?? '—'}</span>
                    </div>

                    {tab === 'history' && (
                      <div className="space-y-1 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3 py-2 text-[12px] text-[#475569] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                        {item.reviewedAtUtc && (
                          <div>
                            <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                              {t('identity:screens.AccountDeletionRequestsScreen.columns.reviewedAt')}:{' '}
                            </span>
                            <span dir="ltr" className="tabular-nums">
                              {new Date(item.reviewedAtUtc).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                            </span>
                          </div>
                        )}
                        <div>
                          <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                            {t('identity:screens.AccountDeletionRequestsScreen.columns.adminReason')}:{' '}
                          </span>
                          <span>{item.adminReason ?? '—'}</span>
                        </div>
                      </div>
                    )}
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

      <DeletionActionModal
        isOpen={Boolean(activeModal)}
        mode={activeModal?.mode ?? 'approve'}
        submitting={submitting}
        onClose={() => setActiveModal(null)}
        onConfirm={(noteOrReason) => void handleConfirm(noteOrReason)}
      />
    </div>
  );
}
