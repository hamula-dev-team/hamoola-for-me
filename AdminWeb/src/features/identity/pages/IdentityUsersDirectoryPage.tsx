import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  AccountStatusBadge,
  GlobalStatusBadge,
  VerificationStatusBadge,
} from '../components/IdentityStatusBadges.tsx';
import { useIdentityUsersDirectory } from '../hooks/useIdentityQueries.ts';

export function IdentityUsersDirectoryPage() {
  const { t, i18n } = useTranslation('identity');
  const navigate = useNavigate();
  const locale = i18n.language.startsWith('en') ? 'en' : 'ar';

  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [globalStatus, setGlobalStatus] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const { items, totalCount, loading, error, reload } = useIdentityUsersDirectory(locale, {
    search,
    role,
    globalStatus,
    page,
    pageSize,
  });

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-extrabold text-[#0F172A]">
            {t('screens.IdentityUsersDirectoryScreen.title')}
          </h1>
          <p className="mt-1 text-[14px] text-[#64748B]">
            {t('screens.IdentityUsersDirectoryScreen.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void reload()}
          className="inline-flex h-[44px] items-center gap-2 self-start rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
        >
          <AppIcon name="refreshCw" size="sm" />
          <span>{t('screens.IdentityUsersDirectoryScreen.refresh')}</span>
        </button>
      </div>

      <div className="rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-2">
            <span className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-[#94A3B8]">
              <AppIcon name="search" size="sm" />
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t('screens.IdentityUsersDirectoryScreen.searchPlaceholder')}
              className="h-[44px] w-full rounded-[10px] border border-[#CBD5E1] ps-10 pe-3 text-[14px] text-[#0F172A] focus:border-[#0B1E3D] focus:outline-none"
            />
          </div>

          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            className="h-[44px] rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[14px] text-[#0F172A] focus:border-[#0B1E3D] focus:outline-none"
          >
            <option value="">{t('screens.IdentityUsersDirectoryScreen.allRoles')}</option>
            <option value="SHIPPER">{t('statuses.role.SHIPPER')}</option>
            <option value="DRIVER">{t('statuses.role.DRIVER')}</option>
            <option value="PARTNER">{t('statuses.role.PARTNER')}</option>
          </select>

          <select
            value={globalStatus}
            onChange={(e) => {
              setGlobalStatus(e.target.value);
              setPage(1);
            }}
            className="h-[44px] rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[14px] text-[#0F172A] focus:border-[#0B1E3D] focus:outline-none"
          >
            <option value="">{t('screens.IdentityUsersDirectoryScreen.allStatuses')}</option>
            <option value="ACTIVE">{t('statuses.global.ACTIVE')}</option>
            <option value="LOCKED">{t('statuses.global.LOCKED')}</option>
            <option value="BANNED">{t('statuses.global.BANNED')}</option>
            <option value="PENDING_DELETION">{t('statuses.global.PENDING_DELETION')}</option>
            <option value="DELETED">{t('statuses.global.DELETED')}</option>
          </select>
        </div>

        <div className="mt-3 flex items-center justify-between text-[13px] font-medium text-[#64748B]">
          <span>{t('screens.IdentityUsersDirectoryScreen.totalCount', { count: totalCount })}</span>
        </div>
      </div>

      {error && (
        <div className="rounded-[12px] border border-rose-200 bg-rose-50 px-4 py-3 text-[14px] font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-[14px] font-semibold text-[#64748B]">
            {t('screens.IdentityUsersDirectoryScreen.loading')}
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F5F9] text-[#64748B]">
              <AppIcon name="users" size="lg" />
            </div>
            <h3 className="text-[16px] font-bold text-[#0F172A]">
              {t('screens.IdentityUsersDirectoryScreen.emptyTitle')}
            </h3>
            <p className="mt-1 text-[13px] text-[#64748B]">
              {t('screens.IdentityUsersDirectoryScreen.emptySubtitle')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#E2E8F0] text-start">
              <thead className="bg-[#F8FAFC] text-[12px] font-bold text-[#475569]">
                <tr>
                  <th className="px-4 py-3.5 text-start">{t('screens.IdentityUsersDirectoryScreen.columns.user')}</th>
                  <th className="px-4 py-3.5 text-start">{t('screens.IdentityUsersDirectoryScreen.columns.phone')}</th>
                  <th className="px-4 py-3.5 text-start">{t('screens.IdentityUsersDirectoryScreen.columns.roleAndPortal')}</th>
                  <th className="px-4 py-3.5 text-start">{t('screens.IdentityUsersDirectoryScreen.columns.globalStatus')}</th>
                  <th className="px-4 py-3.5 text-start">{t('screens.IdentityUsersDirectoryScreen.columns.accountAndVerification')}</th>
                  <th className="px-4 py-3.5 text-start">{t('screens.IdentityUsersDirectoryScreen.columns.lastLogin')}</th>
                  <th className="px-4 py-3.5 text-end">{t('screens.IdentityUsersDirectoryScreen.columns.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[14px]">
                {items.map((item) => (
                  <tr key={item.userId} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[#0F172A]">{item.fullName}</div>
                      <div dir="ltr" className="text-[12px] font-medium tabular-nums text-[#64748B]">
                        {item.customerCode}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span dir="ltr" className="font-semibold tabular-nums text-[#0F172A]">
                        {item.countryCode} {item.phoneNumber}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[#0F172A]">
                        {t(`statuses.role.${item.primaryRole}`, { defaultValue: item.primaryRole })}
                      </div>
                      {item.portalCode && (
                        <div dir="ltr" className="text-[12px] text-[#64748B]">
                          {item.portalCode}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <GlobalStatusBadge status={item.globalStatus} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {item.accountStatus && <AccountStatusBadge status={item.accountStatus} />}
                        {item.verificationStatus && <VerificationStatusBadge status={item.verificationStatus} />}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-[#475569]">
                      {item.lastLoginAt ? (
                        <span dir="ltr" className="tabular-nums">
                          {new Date(item.lastLoginAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                        </span>
                      ) : (
                        <span className="text-[#94A3B8]">
                          {t('screens.IdentityUsersDirectoryScreen.neverLoggedIn')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-end">
                      <button
                        type="button"
                        onClick={() => navigate(`/identity/users/${item.userId}`)}
                        className="inline-flex h-[38px] items-center rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-bold text-[#0B1E3D] hover:bg-[#F1F5F9]"
                      >
                        {t('screens.IdentityUsersDirectoryScreen.viewDetail')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
            <span className="text-[13px] font-semibold text-[#475569]">
              {t('screens.IdentityUsersDirectoryScreen.pageInfo', { page, totalPages })}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-[38px] rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#0F172A] disabled:opacity-50"
              >
                {t('screens.IdentityUsersDirectoryScreen.prevPage')}
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-[38px] rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#0F172A] disabled:opacity-50"
              >
                {t('screens.IdentityUsersDirectoryScreen.nextPage')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
