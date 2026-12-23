import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  GlobalStatusBadge,
  VerificationStatusBadge,
} from '../components/IdentityStatusBadges.tsx';
import { useIdentityUsersDirectory } from '../hooks/useIdentityQueries.ts';
import type { AdminIdentityUserListItem } from '../types/identityAdmin.types.ts';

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

function classifySegment(item: AdminIdentityUserListItem): DirectorySegmentTab {
  if (item.globalStatus === 'DELETED') {
    return 'deleted';
  }
  if (item.globalStatus === 'PENDING_DELETION') {
    return 'pendingDeletion';
  }
  if (item.globalStatus === 'LOCKED' || item.globalStatus === 'BANNED') {
    return 'restricted';
  }
  if (item.verificationStatus === 'VERIFIED') {
    return 'verified';
  }
  return 'new';
}

function getAccentBarClass(item: AdminIdentityUserListItem): string {
  if (item.globalStatus === 'DELETED') {
    return 'bg-[#64748B]';
  }
  if (item.globalStatus === 'PENDING_DELETION') {
    return 'bg-[#F59E0B]';
  }
  if (item.globalStatus === 'LOCKED' || item.globalStatus === 'BANNED') {
    return 'bg-[#EF4444]';
  }
  if (item.verificationStatus === 'VERIFIED') {
    return 'bg-[#10B981]';
  }
  return 'bg-[#0054A6] dark:bg-[#1F6BC2]';
}

function getAvatarInitial(fullName: string): string {
  const trimmed = fullName.trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
}

export function IdentityUsersDirectoryPage() {
  const { t, i18n } = useTranslation('identity');
  const navigate = useNavigate();
  const locale = i18n.language.startsWith('en') ? 'en' : 'ar';

  const [activeTab, setActiveTab] = useState<DirectorySegmentTab>('new');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const cardsPerPage = 12;

  const { items, loading, error, reload } = useIdentityUsersDirectory(locale, {
    search,
    role,
    globalStatus: '',
    page: 1,
    pageSize: 100,
  });

  const segmentedItems = useMemo(() => {
    const buckets: Record<DirectorySegmentTab, AdminIdentityUserListItem[]> = {
      new: [],
      verified: [],
      pendingDeletion: [],
      restricted: [],
      deleted: [],
    };
    for (const item of items) {
      buckets[classifySegment(item)].push(item);
    }
    return buckets;
  }, [items]);

  const activeItems = segmentedItems[activeTab];
  const totalPages = Math.max(1, Math.ceil(activeItems.length / cardsPerPage));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * cardsPerPage;
    return activeItems.slice(start, start + cardsPerPage);
  }, [activeItems, safePage]);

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
          const count = segmentedItems[tabKey].length;
          return (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setActiveTab(tabKey);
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
                className={[
                  'rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
                  isSelected
                    ? 'bg-[#0054A6] text-[#FFFFFF] dark:bg-[#0054A6] dark:text-[#FFFFFF]'
                    : 'bg-[#EAEEF4] text-[#334155] dark:bg-[#334155] dark:text-[#E2E8F0]',
                ].join(' ')}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-3 dark:border-[#334155] dark:bg-[#1E293B]">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div className="relative md:col-span-3">
            <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-[#64748B] dark:text-[#94A3B8]">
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {pagedItems.map((item) => (
              <article
                key={item.userId}
                className="flex flex-col overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] transition-colors hover:border-[#93C5FD] dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#80ACE0]"
              >
                <div className={`h-[3px] w-full ${getAccentBarClass(item)}`} />

                <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0054A6] text-[15px] font-bold text-[#FFFFFF]">
                        {getAvatarInitial(item.fullName)}
                      </div>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <GlobalStatusBadge status={item.globalStatus} />
                        {item.verificationStatus && (
                          <VerificationStatusBadge status={item.verificationStatus} />
                        )}
                      </div>
                    </div>

                    <div className="min-w-0">
                      <h2 className="truncate text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                        {item.fullName}
                      </h2>
                      <p className="mt-0.5 truncate text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                        <span>
                          {t(`statuses.role.${item.primaryRole}`, {
                            defaultValue: item.primaryRole,
                          })}
                        </span>
                        {item.portalCode && (
                          <>
                            <span className="mx-1.5">·</span>
                            <span dir="ltr">{item.portalCode}</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3 py-2 dark:border-[#334155] dark:bg-[#0F172A]">
                      <span
                        dir="ltr"
                        className="text-[12px] font-semibold tabular-nums text-[#64748B] dark:text-[#94A3B8]"
                      >
                        {item.customerCode}
                      </span>
                      <span
                        dir="ltr"
                        className="text-[12.5px] font-semibold tabular-nums text-[#14213D] dark:text-[#F1F5F9]"
                      >
                        {item.countryCode} {item.phoneNumber}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/identity/users/${item.userId}`)}
                    className="inline-flex h-[36px] w-full items-center justify-center rounded-[6px] bg-[#14B8A6] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
                  >
                    {t('screens.IdentityUsersDirectoryScreen.viewDetail')}
                  </button>
                </div>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2.5 dark:border-white/10 dark:bg-[#181828]">
              <span className="text-[13px] font-semibold text-[#64748B] dark:text-[#A1A1AA]">
                {t('screens.IdentityUsersDirectoryScreen.pageInfo', {
                  page: safePage,
                  totalPages,
                })}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-[34px] rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:opacity-50 dark:border-white/15 dark:bg-[#181828] dark:text-[#E4E4E7] dark:hover:bg-[#1F1F33]"
                >
                  {t('screens.IdentityUsersDirectoryScreen.prevPage')}
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-[34px] rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[13px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:opacity-50 dark:border-white/15 dark:bg-[#181828] dark:text-[#E4E4E7] dark:hover:bg-[#1F1F33]"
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
