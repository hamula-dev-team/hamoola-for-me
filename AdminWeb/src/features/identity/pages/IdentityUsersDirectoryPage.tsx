import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { formatLocalDateTime } from '../../../shared/utils/dateFormat.ts';
import {
  GlobalStatusBadge,
  VerificationStatusBadge,
} from '../components/IdentityStatusBadges.tsx';
import { useIdentityUsersDirectory } from '../hooks/useIdentityQueries.ts';
import type {
  AdminIdentitySegmentCounts,
} from '../types/identityAdmin.types.ts';

type DirectorySegmentTab =
  | 'new'
  | 'verified'
  | 'pendingDeletion'
  | 'restricted'
  | 'deleted';

const SEGMENT_TABS: readonly DirectorySegmentTab[] = [
  'new',
  'verified',
  'pendingDeletion',
  'restricted',
  'deleted',
];

const SEGMENT_COUNT_KEY: Record<DirectorySegmentTab, keyof AdminIdentitySegmentCounts> = {
  new: 'new',
  verified: 'verified',
  pendingDeletion: 'pendingDeletion',
  restricted: 'lockedBanned',
  deleted: 'archived',
};

export function IdentityUsersDirectoryPage() {
  const { t, i18n } = useTranslation('identity');
  const navigate = useNavigate();
  const locale = i18n.language.startsWith('en') ? 'en' : 'ar';

  const [activeTab, setActiveTab] = useState<DirectorySegmentTab>('new');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [role, setRole] = useState('');
  const [verificationStatus, setVerificationStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  useEffect(() => {
    const next = searchInput.trim();
    if (next === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(next);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const { items, totalCount, segmentCounts, loading, error, reload } = useIdentityUsersDirectory(locale, {
    search: debouncedSearch,
    role,
    globalStatus: '',
    verificationStatus,
    segment: activeTab,
    page,
    pageSize,
  });

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const rangeFrom = totalCount === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const rangeTo = Math.min(totalCount, safePage * pageSize);

  useEffect(() => {
    if (!loading && totalPages > 0 && page > totalPages) {
      setPage(totalPages);
    }
  }, [loading, page, totalPages]);

  const pagedItems = items;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[20px] font-bold text-[#14213D] dark:text-[#FFFFFF]">
            {t('screens.IdentityUsersDirectoryScreen.title')}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#64748B] dark:text-[#A1A1AA]">
            {t('screens.IdentityUsersDirectoryScreen.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void reload()}
          className="inline-flex h-[38px] items-center gap-2 self-start rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
        >
          <AppIcon name="refreshCw" size="sm" />
          <span>{t('screens.IdentityUsersDirectoryScreen.refresh')}</span>
        </button>
      </div>

      <div
        role="tablist"
        aria-label={t('screens.IdentityUsersDirectoryScreen.title')}
        className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 dark:border-white/10"
      >
        {SEGMENT_TABS.map((tabKey) => {
          const isSelected = activeTab === tabKey;
          return (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setActiveTab(tabKey);
                setVerificationStatus('ALL');
                setPage(1);
              }}
              className={[
                'inline-flex h-[36px] items-center gap-2 rounded-[6px] border px-3 text-[13px] font-semibold transition-colors',
                isSelected
                  ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                  : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
              ].join(' ')}
            >
              <span>{t(`screens.IdentityUsersDirectoryScreen.tabs.${tabKey}`)}</span>
              <span
                dir="ltr"
                className={[
                  'rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
                  isSelected
                    ? 'bg-[#0054A6] text-[#FFFFFF]'
                    : 'bg-[#EAEEF4] text-[#475569] dark:bg-[#334155] dark:text-[#CBD5E1]',
                ].join(' ')}
              >
                {segmentCounts[SEGMENT_COUNT_KEY[tabKey]]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-3 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className={activeTab === 'verified' || activeTab === 'deleted' ? 'relative md:col-span-3' : 'relative md:col-span-2'}>
            <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-[#64748B] dark:text-[#94A3B8]">
              <AppIcon name="search" size="sm" />
            </span>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('screens.IdentityUsersDirectoryScreen.searchPlaceholder')}
              className="h-[38px] w-full rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] ps-9 pe-3 text-[13px] text-[#14213D] placeholder:text-[#94A3B8] focus:border-[#0054A6] focus:bg-[#FFFFFF] focus:outline-none dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:focus:border-[#80ACE0] dark:focus:bg-[#0F172A]"
            />
          </div>

          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            className="h-[38px] rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] text-[#14213D] focus:border-[#0054A6] focus:outline-none dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#80ACE0]"
          >
            <option value="">{t('screens.IdentityUsersDirectoryScreen.allRoles')}</option>
            <option value="SHIPPER">{t('statuses.role.SHIPPER')}</option>
            <option value="DRIVER">{t('statuses.role.DRIVER')}</option>
            <option value="PARTNER">{t('statuses.role.PARTNER')}</option>
          </select>

          {activeTab !== 'verified' && activeTab !== 'deleted' && (
            <select
              value={verificationStatus}
              onChange={(e) => {
                setVerificationStatus(e.target.value);
                setPage(1);
              }}
              aria-label={t('screens.IdentityUsersDirectoryScreen.allVerificationStatuses')}
              className="h-[38px] rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] text-[#14213D] focus:border-[#0054A6] focus:outline-none dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#80ACE0]"
            >
              <option value="ALL">{t('screens.IdentityUsersDirectoryScreen.allVerificationStatuses')}</option>
              <option value="UNVERIFIED">{t('statuses.verification.UNVERIFIED')}</option>
              <option value="UNDER_REVIEW">{t('statuses.verification.UNDER_REVIEW')}</option>
              <option value="REJECTED">{t('statuses.verification.REJECTED')}</option>
              {activeTab !== 'new' && (
                <option value="VERIFIED">{t('statuses.verification.VERIFIED')}</option>
              )}
            </select>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] font-semibold text-[#DC2626] dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-10 text-center text-[13px] font-semibold text-[#64748B] dark:border-white/10 dark:bg-[#181828] dark:text-[#A1A1AA]">
          {t('screens.IdentityUsersDirectoryScreen.loading')}
        </div>
      ) : pagedItems.length === 0 ? (
        <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-12 text-center dark:border-white/10 dark:bg-[#181828]">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#EAEEF4] text-[#0054A6] dark:bg-[#1F1F33] dark:text-[#A855F7]">
            <AppIcon name="users" size="md" />
          </div>
          <h3 className="text-[15px] font-bold text-[#14213D] dark:text-[#FFFFFF]">
            {t('screens.IdentityUsersDirectoryScreen.emptyTitle')}
          </h3>
          <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#A1A1AA]">
            {t('screens.IdentityUsersDirectoryScreen.emptySubtitle')}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-start">
                <thead>
                  <tr className="divide-x divide-[#E2E8F0] border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] font-bold text-[#475569] dark:divide-[#334155] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('screens.IdentityUsersDirectoryScreen.columns.customerCode')}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('screens.IdentityUsersDirectoryScreen.columns.user')}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('screens.IdentityUsersDirectoryScreen.columns.phone')}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('screens.IdentityUsersDirectoryScreen.columns.roleAndPortal')}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('screens.IdentityUsersDirectoryScreen.columns.status')}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('screens.IdentityUsersDirectoryScreen.columns.lastLogin')}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-start">
                      {t('screens.IdentityUsersDirectoryScreen.columns.actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                  {pagedItems.map((item) => {
                    const isDeletedAccount =
                      item.globalStatus === 'DELETED' || item.fullName === 'DELETED';
                    const displayName = isDeletedAccount
                      ? t('screens.IdentityUsersDirectoryScreen.deletedAccount')
                      : item.fullName;
                    const localizedPortal = item.portalCode
                      ? t(`statuses.portalCode.${item.portalCode}`, {
                          defaultValue: item.portalCode,
                        })
                      : null;

                    return (
                      <tr
                        key={item.userId}
                        className="divide-x divide-[#E2E8F0] transition-colors hover:bg-[#F8FAFC] dark:divide-[#334155] dark:hover:bg-[#0F172A]/60"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                          <span
                            dir="ltr"
                            className="inline-block font-mono text-[12.5px] font-semibold tabular-nums text-[#475569] dark:text-[#CBD5E1]"
                          >
                            {item.customerCode}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 align-middle">
                          <div className="font-bold text-[13.5px] text-[#14213D] dark:text-[#F1F5F9]">
                            {displayName}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                          <span
                            dir="ltr"
                            className="inline-block text-[13px] font-medium tabular-nums text-[#334155] dark:text-[#CBD5E1]"
                          >
                            {item.countryCode} {item.phoneNumber}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 align-middle text-[13px] font-medium text-[#334155] dark:text-[#CBD5E1]">
                          <span>
                            {t(`statuses.role.${item.primaryRole}`, {
                              defaultValue: item.primaryRole,
                            })}
                          </span>
                          {localizedPortal && (
                            <>
                              <span className="mx-1.5 text-[#94A3B8] dark:text-[#64748B]">·</span>
                              <span>{localizedPortal}</span>
                            </>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                          {activeTab === 'new' || activeTab === 'verified' ? (
                            <VerificationStatusBadge status={item.verificationStatus ?? 'UNVERIFIED'} />
                          ) : (
                            <GlobalStatusBadge status={item.globalStatus} />
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                          <span
                            dir={item.lastLoginAt ? 'ltr' : undefined}
                            className="inline-block text-[12.5px] font-medium tabular-nums text-[#475569] dark:text-[#CBD5E1]"
                          >
                            {item.lastLoginAt
                              ? formatLocalDateTime(item.lastLoginAt)
                              : t('screens.IdentityUsersDirectoryScreen.neverLoggedIn')}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 align-middle">
                          <button
                            type="button"
                            onClick={() => navigate(`/identity/users/${item.userId}`)}
                            className="inline-flex h-[34px] cursor-pointer items-center justify-center rounded-[6px] bg-[#14B8A6] px-3.5 text-[12.5px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
                          >
                            {t('screens.IdentityUsersDirectoryScreen.viewDetail')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {totalCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2.5 text-[12.5px] dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  {t('screens.IdentityUsersDirectoryScreen.showing', {
                    from: rangeFrom,
                    to: rangeTo,
                    total: totalCount,
                  })}
                </span>
                <label className="inline-flex items-center gap-1.5 font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  <span>{t('screens.IdentityUsersDirectoryScreen.pageSizeLabel')}</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="h-[30px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-2 text-[12px] font-bold text-[#14213D] focus:border-[#0054A6] focus:outline-none dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#F1F5F9]"
                  >
                    <option value={10}>10</option>
                    <option value={12}>12</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-[32px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#E4E4E7] dark:hover:bg-[#334155]"
                >
                  {t('screens.IdentityUsersDirectoryScreen.prevPage')}
                </button>
                <span className="px-2 text-[12.5px] font-bold tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                  {t('screens.IdentityUsersDirectoryScreen.pageInfo', {
                    page: safePage,
                    totalPages,
                  })}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-[32px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#475569] dark:bg-[#0F172A] dark:text-[#E4E4E7] dark:hover:bg-[#334155]"
                >
                  {t('screens.IdentityUsersDirectoryScreen.nextPage')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
