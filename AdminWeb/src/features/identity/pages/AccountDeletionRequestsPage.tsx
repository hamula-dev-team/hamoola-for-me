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
    <div className="space-y-5">
      <div>
        <h1 className="text-[22px] font-extrabold text-[#0F172A]">
          {t('identity:screens.AccountDeletionRequestsScreen.title')}
        </h1>
        <p className="mt-1 text-[14px] text-[#64748B]">
          {t('identity:screens.AccountDeletionRequestsScreen.subtitle')}
        </p>
      </div>

      <div className="flex items-center gap-2 border-b border-[#E2E8F0]">
        <button
          type="button"
          onClick={() => {
            setTab('pending');
            setPage(1);
          }}
          className={`border-b-2 px-4 py-3 text-[14px] font-bold transition-colors ${
            tab === 'pending'
              ? 'border-[#0B1E3D] text-[#0B1E3D]'
              : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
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
          className={`border-b-2 px-4 py-3 text-[14px] font-bold transition-colors ${
            tab === 'history'
              ? 'border-[#0B1E3D] text-[#0B1E3D]'
              : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          {t('identity:screens.AccountDeletionRequestsScreen.tabs.history')}
        </button>
      </div>

      {error && (
        <div className="rounded-[12px] border border-rose-200 bg-rose-50 px-4 py-3 text-[14px] font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-[14px] font-semibold text-[#64748B]">
            {t('identity:screens.AccountDeletionRequestsScreen.loading')}
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-[14px] font-semibold text-[#64748B]">
            {tab === 'pending'
              ? t('identity:screens.AccountDeletionRequestsScreen.emptyPending')
              : t('identity:screens.AccountDeletionRequestsScreen.emptyHistory')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-start">
              <thead className="bg-[#F8FAFC] text-[12px] font-bold text-[#475569]">
                <tr>
                  <th className="px-4 py-3.5 text-start">{t('identity:screens.AccountDeletionRequestsScreen.columns.user')}</th>
                  <th className="px-4 py-3.5 text-start">{t('identity:screens.AccountDeletionRequestsScreen.columns.phone')}</th>
                  <th className="px-4 py-3.5 text-start">{t('identity:screens.AccountDeletionRequestsScreen.columns.portal')}</th>
                  <th className="px-4 py-3.5 text-start">{t('identity:screens.AccountDeletionRequestsScreen.columns.userReason')}</th>
                  <th className="px-4 py-3.5 text-start">{t('identity:screens.AccountDeletionRequestsScreen.columns.status')}</th>
                  <th className="px-4 py-3.5 text-start">{t('identity:screens.AccountDeletionRequestsScreen.columns.requestedAt')}</th>
                  {tab === 'history' ? (
                    <>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.AccountDeletionRequestsScreen.columns.reviewedAt')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.AccountDeletionRequestsScreen.columns.adminReason')}</th>
                    </>
                  ) : (
                    <th className="px-4 py-3.5 text-end">{t('identity:screens.AccountDeletionRequestsScreen.columns.actions')}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[14px]">
                {items.map((item) => (
                  <tr key={item.requestId} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[#0F172A]">{item.fullName}</div>
                      <div dir="ltr" className="text-[12px] tabular-nums text-[#64748B]">
                        {item.customerCode}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span dir="ltr" className="font-semibold tabular-nums text-[#0F172A]">
                        {item.countryCode} {item.phoneNumber}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-[#475569]">
                      <span dir="ltr">{item.portalCode ?? '—'}</span>
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-[#475569]">
                      {item.userReason ?? '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <DeletionStatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-[#475569]">
                      <span dir="ltr" className="tabular-nums">
                        {new Date(item.requestedAtUtc).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                      </span>
                    </td>
                    {tab === 'history' ? (
                      <>
                        <td className="px-4 py-3.5 text-[13px] text-[#475569]">
                          {item.reviewedAtUtc ? (
                            <span dir="ltr" className="tabular-nums">
                              {new Date(item.reviewedAtUtc).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-[13px] text-[#475569]">
                          {item.adminReason ?? '—'}
                        </td>
                      </>
                    ) : (
                      <td className="px-4 py-3.5 text-end">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveModal({ mode: 'reject', item })}
                            className="h-[38px] rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
                          >
                            {t('identity:screens.AccountDeletionRequestsScreen.rejectBtn')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveModal({ mode: 'approve', item })}
                            className="h-[38px] rounded-[10px] bg-rose-600 px-3 text-[13px] font-bold text-white hover:bg-rose-700"
                          >
                            {t('identity:screens.AccountDeletionRequestsScreen.approveBtn')}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
