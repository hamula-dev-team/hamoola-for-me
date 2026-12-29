import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import {
  AccountStatusBadge,
  type AdminIdentityUserDetail,
  type AdminIdentityUserListItem,
  ChangePhoneModal,
  GlobalStatusBadge,
  ReasonConfirmModal,
  VerificationStatusBadge,
  identityAdminApi,
} from '../../identity/index.ts';

type LookupFilter = 'ALL' | 'LOCKED' | 'PENDING_DELETION';

type HubConfirmKind =
  | { kind: 'lock' }
  | { kind: 'unlock' }
  | { kind: 'resetLockout' }
  | { kind: 'ban' }
  | { kind: 'unban' }
  | { kind: 'suspendPortal'; accountId: string }
  | { kind: 'unsuspendPortal'; accountId: string }
  | { kind: 'revokePortal'; accountId: string }
  | { kind: 'restorePortal'; accountId: string }
  | { kind: 'revokeAllSessions' }
  | { kind: 'resetOtpRateLimit' };

export function DashboardIdentityCommandHub() {
  const { t, i18n } = useTranslation(['admin', 'identity', 'common']);
  const { currentStaff, hasPermission } = useAdminStore();
  const { showToast } = useToast();
  const locale = i18n.language.startsWith('en') ? 'en' : 'ar';
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');

  const canViewUsers = isSuperAdmin || hasPermission('identity.users.view');
  const canLock = isSuperAdmin || hasPermission('identity.users.lock');
  const canBan = isSuperAdmin || hasPermission('identity.users.ban');
  const canChangePhone = isSuperAdmin || hasPermission('identity.users.change_phone');
  const canSuspend = isSuperAdmin || hasPermission('identity.accounts.suspend');
  const canRevoke = isSuperAdmin || hasPermission('identity.accounts.revoke');
  const canSessions = isSuperAdmin || hasPermission('identity.sessions.manage');
  const canOtp = isSuperAdmin || hasPermission('identity.otp.support');
  const canDeletion = isSuperAdmin || hasPermission('identity.deletion.manage');

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LookupFilter>('ALL');
  const [users, setUsers] = useState<AdminIdentityUserListItem[]>([]);
  const [listLoading, setListLoading] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<AdminIdentityUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [confirmModal, setConfirmModal] = useState<HubConfirmKind | null>(null);
  const [changePhoneOpen, setChangePhoneOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const listGen = useRef(0);
  const detailGen = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadUsers = useCallback(
    async (signal?: AbortSignal) => {
      if (!canViewUsers) return;
      const gen = ++listGen.current;
      setListLoading(true);
      const res = await identityAdminApi.listUsers(
        locale,
        {
          search: debouncedSearch || undefined,
          globalStatus: statusFilter === 'ALL' ? undefined : statusFilter,
          page: 1,
          pageSize: 5,
        },
        signal,
      );
      if (signal?.aborted || gen !== listGen.current) return;
      if (res.ok && res.data) {
        setUsers(res.data.items);
        if (
          res.data.items.length > 0 &&
          (!selectedUserId || !res.data.items.some((u) => u.userId === selectedUserId))
        ) {
          setSelectedUserId(res.data.items[0].userId);
        }
      }
      setListLoading(false);
    },
    [canViewUsers, debouncedSearch, locale, selectedUserId, statusFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadUsers(controller.signal);
    return () => controller.abort();
  }, [loadUsers]);

  const loadDetail = useCallback(
    async (userId: string, signal?: AbortSignal) => {
      const gen = ++detailGen.current;
      setDetailLoading(true);
      const res = await identityAdminApi.getUserDetail(locale, userId, signal);
      if (signal?.aborted || gen !== detailGen.current) return;
      if (res.ok && res.data) {
        setSelectedDetail(res.data);
      } else {
        setSelectedDetail(null);
      }
      setDetailLoading(false);
    },
    [locale],
  );

  useEffect(() => {
    if (!canViewUsers || !selectedUserId) {
      setSelectedDetail(null);
      return;
    }
    const controller = new AbortController();
    void loadDetail(selectedUserId, controller.signal);
    return () => controller.abort();
  }, [canViewUsers, loadDetail, selectedUserId]);

  if (!canViewUsers) {
    return null;
  }

  const handleConfirmAction = async (payload: { reason: string; lockedUntil: string | null }) => {
    if (!confirmModal || !selectedDetail) return;
    setSubmitting(true);

    let res;
    switch (confirmModal.kind) {
      case 'lock':
        res = await identityAdminApi.lockUser(locale, selectedDetail.userId, {
          rowVersion: selectedDetail.rowVersion,
          lockedUntil: payload.lockedUntil,
          reason: payload.reason,
        });
        break;
      case 'unlock':
        res = await identityAdminApi.unlockUser(locale, selectedDetail.userId, {
          rowVersion: selectedDetail.rowVersion,
          reason: payload.reason,
        });
        break;
      case 'resetLockout':
        res = await identityAdminApi.resetLockout(locale, selectedDetail.userId, {
          rowVersion: selectedDetail.rowVersion,
          reason: payload.reason,
        });
        break;
      case 'ban':
        res = await identityAdminApi.banUser(locale, selectedDetail.userId, {
          rowVersion: selectedDetail.rowVersion,
          reason: payload.reason,
        });
        break;
      case 'unban':
        res = await identityAdminApi.unbanUser(locale, selectedDetail.userId, {
          rowVersion: selectedDetail.rowVersion,
          reason: payload.reason,
        });
        break;
      case 'suspendPortal': {
        const acc = selectedDetail.portalAccounts.find((a) => a.accountId === confirmModal.accountId);
        res = await identityAdminApi.suspendPortalAccount(
          locale,
          selectedDetail.userId,
          confirmModal.accountId,
          { rowVersion: acc?.rowVersion ?? selectedDetail.rowVersion, reason: payload.reason },
        );
        break;
      }
      case 'unsuspendPortal': {
        const acc = selectedDetail.portalAccounts.find((a) => a.accountId === confirmModal.accountId);
        res = await identityAdminApi.unsuspendPortalAccount(
          locale,
          selectedDetail.userId,
          confirmModal.accountId,
          { rowVersion: acc?.rowVersion ?? selectedDetail.rowVersion, reason: payload.reason },
        );
        break;
      }
      case 'revokePortal': {
        const acc = selectedDetail.portalAccounts.find((a) => a.accountId === confirmModal.accountId);
        res = await identityAdminApi.revokePortalAccount(
          locale,
          selectedDetail.userId,
          confirmModal.accountId,
          { rowVersion: acc?.rowVersion ?? selectedDetail.rowVersion, reason: payload.reason },
        );
        break;
      }
      case 'restorePortal': {
        const acc = selectedDetail.portalAccounts.find((a) => a.accountId === confirmModal.accountId);
        res = await identityAdminApi.restorePortalAccount(
          locale,
          selectedDetail.userId,
          confirmModal.accountId,
          { rowVersion: acc?.rowVersion ?? selectedDetail.rowVersion, reason: payload.reason },
        );
        break;
      }
      case 'revokeAllSessions':
        res = await identityAdminApi.revokeAllSessions(
          locale,
          selectedDetail.userId,
          payload.reason || undefined,
        );
        break;
      case 'resetOtpRateLimit':
        res = await identityAdminApi.resetOtpRateLimit(
          locale,
          selectedDetail.userId,
          payload.reason || undefined,
        );
        break;
    }

    setSubmitting(false);
    if (res.ok) {
      showToast(t('identity:screens.IdentityUserDetailScreen.toasts.actionSuccess'), 'success');
      setConfirmModal(null);
      await Promise.all([loadDetail(selectedDetail.userId), loadUsers()]);
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
      if (res.status === 409) {
        setConfirmModal(null);
        await Promise.all([loadDetail(selectedDetail.userId), loadUsers()]);
      }
    }
  };

  const handleConfirmChangePhone = async (payload: {
    countryCode: string;
    phoneNumber: string;
    reason: string;
  }) => {
    if (!selectedDetail) return;
    setSubmitting(true);
    const res = await identityAdminApi.changePhone(locale, selectedDetail.userId, {
      rowVersion: selectedDetail.rowVersion,
      countryCode: payload.countryCode,
      phoneNumber: payload.phoneNumber,
      reason: payload.reason,
    });
    setSubmitting(false);
    if (res.ok) {
      showToast(t('identity:screens.IdentityUserDetailScreen.toasts.phoneChanged'), 'success');
      setChangePhoneOpen(false);
      await Promise.all([loadDetail(selectedDetail.userId), loadUsers()]);
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
      if (res.status === 409) {
        setChangePhoneOpen(false);
        await Promise.all([loadDetail(selectedDetail.userId), loadUsers()]);
      }
    }
  };

  const isDeleted = selectedDetail?.globalStatus === 'DELETED';
  const isLocked = selectedDetail?.globalStatus === 'LOCKED';
  const isBanned = selectedDetail?.globalStatus === 'BANNED';
  const isPendingDeletion = selectedDetail?.globalStatus === 'PENDING_DELETION';
  const hasAutoLockout =
    Boolean(selectedDetail) &&
    ((selectedDetail?.failedLoginAttempts ?? 0) > 0 ||
      (selectedDetail?.lockedUntil !== null && !isLocked));

  const modalTitle = confirmModal
    ? t(`identity:screens.IdentityModals.titles.${confirmModal.kind}`)
    : '';
  const modalDanger =
    confirmModal?.kind === 'ban' ||
    confirmModal?.kind === 'revokePortal' ||
    confirmModal?.kind === 'revokeAllSessions';
  const modalReasonOptional = false;

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Card 1: Quick User Lookup */}
      <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B] lg:col-span-5">
        <div className="h-[3px] w-full bg-[#0054A6]" />
        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
              {t('admin:dashboard.identityHub.lookupCardTitle')}
            </h2>
            <Link
              to="/identity/users"
              className="text-[12px] font-semibold text-[#0054A6] hover:underline dark:text-[#80ACE0]"
            >
              {t('admin:nav.identityUsers')}
            </Link>
          </div>

          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-[#64748B] dark:text-[#94A3B8]">
              <AppIcon name="search" size="sm" />
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('admin:dashboard.identityHub.searchPlaceholder')}
              className="admin-input min-h-[38px] bg-[#F6F8FB] ps-9 pe-3 text-[13px] dark:bg-[#0F172A]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="tablist">
            {(['ALL', 'LOCKED', 'PENDING_DELETION'] as const).map((filterKey) => {
              const active = statusFilter === filterKey;
              return (
                <button
                  key={filterKey}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(filterKey)}
                  className={[
                    'h-[32px] cursor-pointer rounded-[6px] border px-2.5 text-[12px] font-semibold transition-colors',
                    active
                      ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                      : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
                  ].join(' ')}
                >
                  {t(`admin:dashboard.identityHub.filters.${filterKey}`)}
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            {listLoading ? (
              <div className="rounded-[6px] bg-[#F6F8FB] p-4 text-center text-[13px] text-[#64748B] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                {t('identity:screens.IdentityUsersDirectoryScreen.loading')}
              </div>
            ) : users.length === 0 ? (
              <div className="rounded-[6px] bg-[#F6F8FB] p-4 text-center text-[13px] text-[#64748B] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                {t('admin:dashboard.identityHub.emptyList')}
              </div>
            ) : (
              users.map((user) => {
                const isSelected = user.userId === selectedUserId;
                return (
                  <button
                    key={user.userId}
                    type="button"
                    onClick={() => setSelectedUserId(user.userId)}
                    className={[
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] border px-3 py-2.5 text-start transition-colors',
                      isSelected
                        ? 'border-[#0054A6] bg-[#EAEEF4]/80 dark:border-[#80ACE0] dark:bg-[#334155]'
                        : 'border-[#E2E8F0] bg-[#F6F8FB] hover:border-[#93C5FD] dark:border-[#334155] dark:bg-[#0F172A] dark:hover:border-[#80ACE0]',
                    ].join(' ')}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                        {user.fullName}
                      </div>
                      <div
                        dir="ltr"
                        className="mt-0.5 truncate text-[11.5px] font-semibold tabular-nums text-[#64748B] dark:text-[#94A3B8]"
                      >
                        {user.customerCode} • {user.countryCode} {user.phoneNumber}
                      </div>
                    </div>
                    <GlobalStatusBadge status={user.globalStatus} />
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Separated Function Cards */}
      <div className="space-y-4 lg:col-span-7">
        {detailLoading ? (
          <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[13.5px] text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
            {t('identity:screens.IdentityUserDetailScreen.loading')}
          </div>
        ) : !selectedDetail ? (
          <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[13.5px] font-semibold text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
            {t('admin:dashboard.identityHub.selectUserHint')}
          </div>
        ) : (
          <>
            {/* Card 2: Selected User Summary & Direct Page Links */}
            <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="h-[3px] w-full bg-[#0054A6]" />
              <div className="space-y-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[16px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                        {selectedDetail.fullName}
                      </span>
                      <GlobalStatusBadge status={selectedDetail.globalStatus} />
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1 flex flex-wrap items-center gap-2 text-[12px] font-semibold tabular-nums text-[#64748B] dark:text-[#94A3B8]"
                    >
                      <span className="rounded-[4px] bg-[#EAEEF4] px-2 py-0.5 text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]">
                        {selectedDetail.customerCode}
                      </span>
                      <span>
                        {selectedDetail.countryCode} {selectedDetail.phoneNumber}
                      </span>
                    </div>
                  </div>
                  {isPendingDeletion && canDeletion && (
                    <Link
                      to="/identity/deletion-requests"
                      className="inline-flex h-[34px] items-center rounded-[6px] bg-[#EA580C] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#C2410C]"
                    >
                      {t('admin:dashboard.identityHub.openDeletionQueue')}
                    </Link>
                  )}
                </div>

                {/* 3 Equal Navigation Tiles */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <Link
                    to={`/identity/users/${selectedDetail.userId}`}
                    className="flex h-[40px] items-center justify-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] px-3 text-[12.5px] font-semibold text-[#14213D] transition-colors hover:border-[#0054A6] hover:bg-[#EAEEF4] hover:text-[#00468C] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:border-[#80ACE0]"
                  >
                    <AppIcon name="userCheck" size="xs" />
                    <span>{t('admin:dashboard.identityHub.openOverview')}</span>
                  </Link>
                  <Link
                    to={`/identity/users/${selectedDetail.userId}?tab=sessions`}
                    className="flex h-[40px] items-center justify-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] px-3 text-[12.5px] font-semibold text-[#14213D] transition-colors hover:border-[#0054A6] hover:bg-[#EAEEF4] hover:text-[#00468C] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:border-[#80ACE0]"
                  >
                    <AppIcon name="shield" size="xs" />
                    <span>{t('admin:dashboard.identityHub.openSessions')}</span>
                  </Link>
                  <Link
                    to={`/identity/users/${selectedDetail.userId}?tab=terms`}
                    className="flex h-[40px] items-center justify-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] px-3 text-[12.5px] font-semibold text-[#14213D] transition-colors hover:border-[#0054A6] hover:bg-[#EAEEF4] hover:text-[#00468C] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:border-[#80ACE0]"
                  >
                    <AppIcon name="fileSearch" size="xs" />
                    <span>{t('admin:dashboard.identityHub.openTerms')}</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Separated Action Cards by Function */}
            {!isDeleted && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Card 3A: Account Safety */}
                {(canLock || canBan || isSuperAdmin) && (
                  <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
                    <div className="h-[3px] w-full bg-[#E11D48]" />
                    <div className="space-y-3 p-4">
                      <h3 className="border-b border-[#E2E8F0] pb-2 text-[14px] font-bold text-[#14213D] dark:border-[#334155] dark:text-[#F1F5F9]">
                        {t('admin:dashboard.identityHub.accountSafetyTitle')}
                      </h3>
                      <div className="space-y-2">
                        {canLock && hasAutoLockout && (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ kind: 'resetLockout' })}
                            className="flex h-[38px] w-full cursor-pointer items-center justify-between rounded-[6px] bg-amber-600 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-amber-700"
                          >
                            <span>{t('identity:screens.IdentityUserDetailScreen.resetLockoutBtn')}</span>
                            <AppIcon name="arrowLeft" size="xs" className="ltr:rotate-180" />
                          </button>
                        )}
                        {canLock && !isLocked && !isBanned && (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ kind: 'lock' })}
                            className="flex h-[38px] w-full cursor-pointer items-center justify-between rounded-[6px] border border-amber-300 bg-amber-50 px-3.5 text-[12.5px] font-semibold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                          >
                            <span>{t('identity:screens.IdentityUserDetailScreen.actions.lockUser')}</span>
                            <AppIcon name="arrowLeft" size="xs" className="ltr:rotate-180" />
                          </button>
                        )}
                        {canLock && isLocked && (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ kind: 'unlock' })}
                            className="flex h-[38px] w-full cursor-pointer items-center justify-between rounded-[6px] border border-emerald-300 bg-emerald-50 px-3.5 text-[12.5px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                          >
                            <span>{t('identity:screens.IdentityUserDetailScreen.actions.unlockUser')}</span>
                            <AppIcon name="arrowLeft" size="xs" className="ltr:rotate-180" />
                          </button>
                        )}
                        {canBan && !isBanned && (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ kind: 'ban' })}
                            className="flex h-[38px] w-full cursor-pointer items-center justify-between rounded-[6px] bg-rose-600 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-rose-700"
                          >
                            <span>{t('identity:screens.IdentityUserDetailScreen.actions.banUser')}</span>
                            <AppIcon name="arrowLeft" size="xs" className="ltr:rotate-180" />
                          </button>
                        )}
                        {isSuperAdmin && isBanned && (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ kind: 'unban' })}
                            className="flex h-[38px] w-full cursor-pointer items-center justify-between rounded-[6px] bg-[#14B8A6] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#0D9488]"
                          >
                            <span>{t('identity:screens.IdentityUserDetailScreen.actions.unbanUser')}</span>
                            <AppIcon name="arrowLeft" size="xs" className="ltr:rotate-180" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Card 3B: Phone & Sessions */}
                {(canChangePhone || canSessions || canOtp) && (
                  <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
                    <div className="h-[3px] w-full bg-[#0054A6]" />
                    <div className="space-y-3 p-4">
                      <h3 className="border-b border-[#E2E8F0] pb-2 text-[14px] font-bold text-[#14213D] dark:border-[#334155] dark:text-[#F1F5F9]">
                        {t('admin:dashboard.identityHub.accessSessionsTitle')}
                      </h3>
                      <div className="space-y-2">
                        {canChangePhone && (
                          <button
                            type="button"
                            onClick={() => setChangePhoneOpen(true)}
                            className="flex h-[38px] w-full cursor-pointer items-center justify-between rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] px-3.5 text-[12.5px] font-semibold text-[#14213D] transition-colors hover:bg-[#EAEEF4] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                          >
                            <span>{t('identity:screens.IdentityUserDetailScreen.actions.changePhone')}</span>
                            <AppIcon name="arrowLeft" size="xs" className="ltr:rotate-180" />
                          </button>
                        )}
                        {canSessions && (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ kind: 'revokeAllSessions' })}
                            className="flex h-[38px] w-full cursor-pointer items-center justify-between rounded-[6px] border border-rose-300 bg-rose-50 px-3.5 text-[12.5px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
                          >
                            <span>{t('identity:screens.IdentityUserDetailScreen.revokeAllSessionsBtn')}</span>
                            <AppIcon name="arrowLeft" size="xs" className="ltr:rotate-180" />
                          </button>
                        )}
                        {canOtp && (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ kind: 'resetOtpRateLimit' })}
                            className="flex h-[38px] w-full cursor-pointer items-center justify-between rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] px-3.5 text-[12.5px] font-semibold text-[#14213D] transition-colors hover:bg-[#EAEEF4] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                          >
                            <span>{t('identity:screens.IdentityUserDetailScreen.resetOtpRateLimitBtn')}</span>
                            <AppIcon name="arrowLeft" size="xs" className="ltr:rotate-180" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Card 4: Transactional Portals */}
            <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="h-[3px] w-full bg-[#14B8A6]" />
              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5 dark:border-[#334155]">
                  <h3 className="text-[14.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                    {t('admin:dashboard.identityHub.portalsCardTitle')}
                  </h3>
                  <span
                    dir="ltr"
                    className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]"
                  >
                    {selectedDetail.portalAccounts.length}
                  </span>
                </div>

                {selectedDetail.portalAccounts.length === 0 ? (
                  <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.portalsEmpty')}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {selectedDetail.portalAccounts.map((acc) => (
                      <div
                        key={acc.accountId}
                        className="flex flex-col justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] p-3.5 dark:border-[#334155] dark:bg-[#0F172A]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div dir="ltr" className="text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                              {acc.portalCode}
                            </div>
                            <div dir="ltr" className="text-[11.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                              {acc.accountType}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            <AccountStatusBadge status={acc.accountStatus} />
                            <VerificationStatusBadge status={acc.verificationStatus} />
                          </div>
                        </div>

                        {!isDeleted && (
                          <div className="flex flex-wrap gap-1.5 border-t border-[#E2E8F0] pt-2.5 dark:border-[#334155]">
                            {canSuspend && acc.accountStatus === 'ACTIVE' && (
                              <button
                                type="button"
                                onClick={() => setConfirmModal({ kind: 'suspendPortal', accountId: acc.accountId })}
                                className="h-[32px] cursor-pointer rounded-[6px] border border-amber-300 bg-amber-50 px-2.5 text-[11.5px] font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300"
                              >
                                {t('identity:screens.IdentityUserDetailScreen.portalActions.suspend')}
                              </button>
                            )}
                            {canSuspend && acc.accountStatus === 'SUSPENDED' && (
                              <button
                                type="button"
                                onClick={() => setConfirmModal({ kind: 'unsuspendPortal', accountId: acc.accountId })}
                                className="h-[32px] cursor-pointer rounded-[6px] border border-emerald-300 bg-emerald-50 px-2.5 text-[11.5px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                              >
                                {t('identity:screens.IdentityUserDetailScreen.portalActions.unsuspend')}
                              </button>
                            )}
                            {canRevoke && acc.accountStatus !== 'REVOKED' && (
                              <button
                                type="button"
                                onClick={() => setConfirmModal({ kind: 'revokePortal', accountId: acc.accountId })}
                                className="h-[32px] cursor-pointer rounded-[6px] bg-rose-600 px-2.5 text-[11.5px] font-semibold text-white hover:bg-rose-700"
                              >
                                {t('identity:screens.IdentityUserDetailScreen.portalActions.revoke')}
                              </button>
                            )}
                            {isSuperAdmin && acc.accountStatus === 'REVOKED' && (
                              <button
                                type="button"
                                onClick={() => setConfirmModal({ kind: 'restorePortal', accountId: acc.accountId })}
                                className="h-[32px] cursor-pointer rounded-[6px] bg-[#14B8A6] px-2.5 text-[11.5px] font-semibold text-white hover:bg-[#0D9488]"
                              >
                                {t('identity:screens.IdentityUserDetailScreen.portalActions.restore')}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <ReasonConfirmModal
        isOpen={Boolean(confirmModal)}
        title={modalTitle}
        showLockedUntil={confirmModal?.kind === 'lock'}
        danger={modalDanger}
        reasonOptional={modalReasonOptional}
        submitting={submitting}
        onClose={() => setConfirmModal(null)}
        onConfirm={(payload) => void handleConfirmAction(payload)}
      />

      {selectedDetail && (
        <ChangePhoneModal
          isOpen={changePhoneOpen}
          initialCountryCode={selectedDetail.countryCode}
          submitting={submitting}
          onClose={() => setChangePhoneOpen(false)}
          onConfirm={(payload) => void handleConfirmChangePhone(payload)}
        />
      )}
    </section>
  );
}
