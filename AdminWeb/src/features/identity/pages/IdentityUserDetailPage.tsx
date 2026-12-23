import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { identityAdminApi } from '../api/identityAdminApi.ts';
import { ChangePhoneModal, ReasonConfirmModal } from '../components/IdentityActionModals.tsx';
import {
  AccountStatusBadge,
  GlobalStatusBadge,
  VerificationStatusBadge,
} from '../components/IdentityStatusBadges.tsx';
import { useIdentityUserDetail } from '../hooks/useIdentityQueries.ts';

type ConfirmModalKind =
  | { kind: 'lock' }
  | { kind: 'unlock' }
  | { kind: 'resetLockout' }
  | { kind: 'ban' }
  | { kind: 'unban' }
  | { kind: 'suspendPortal'; accountId: string }
  | { kind: 'unsuspendPortal'; accountId: string }
  | { kind: 'revokePortal'; accountId: string }
  | { kind: 'restorePortal'; accountId: string }
  | { kind: 'revokeSession'; tokenFamilyId: string }
  | { kind: 'revokeAllSessions' }
  | { kind: 'resetOtpRateLimit' };

export function IdentityUserDetailPage() {
  const { userId } = useParams<{ userId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, i18n } = useTranslation(['identity', 'common']);
  const navigate = useNavigate();
  const { currentStaff, hasPermission } = useAdminStore();
  const { showToast } = useToast();
  const locale = i18n.language.startsWith('en') ? 'en' : 'ar';
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');

  const {
    detail,
    loading,
    error,
    sessions,
    sessionsFilter,
    setSessionsFilter,
    sessionsLoading,
    otpLogs,
    otpLoading,
    termsAcceptances,
    termsLoading,
    reloadAll,
    loadSessions,
    loadOtpLogs,
  } = useIdentityUserDetail(locale, userId);

  const rawTab = searchParams.get('tab');
  const initialTab: 'overview' | 'sessions' | 'terms' =
    rawTab === 'sessions' || rawTab === 'terms' ? rawTab : 'overview';
  const [tab, setTabState] = useState<'overview' | 'sessions' | 'terms'>(initialTab);

  useEffect(() => {
    const next = searchParams.get('tab');
    if (next === 'overview' || next === 'sessions' || next === 'terms') {
      setTabState(next);
    }
  }, [searchParams]);

  const setTab = (next: 'overview' | 'sessions' | 'terms') => {
    setTabState(next);
    setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true });
  };

  const [confirmModal, setConfirmModal] = useState<ConfirmModalKind | null>(null);
  const [changePhoneOpen, setChangePhoneOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const canLock = isSuperAdmin || hasPermission('identity.users.lock');
  const canBan = isSuperAdmin || hasPermission('identity.users.ban');
  const canChangePhone = isSuperAdmin || hasPermission('identity.users.change_phone');
  const canSuspend = isSuperAdmin || hasPermission('identity.accounts.suspend');
  const canRevoke = isSuperAdmin || hasPermission('identity.accounts.revoke');
  const canSessions = isSuperAdmin || hasPermission('identity.sessions.manage');
  const canOtp = isSuperAdmin || hasPermission('identity.otp.support');
  const canDeletion = isSuperAdmin || hasPermission('identity.deletion.manage');

  const handleConfirmAction = async (payload: { reason: string; lockedUntil: string | null }) => {
    if (!confirmModal || !detail) return;
    setSubmitting(true);

    let res;
    switch (confirmModal.kind) {
      case 'lock':
        res = await identityAdminApi.lockUser(locale, detail.userId, {
          rowVersion: detail.rowVersion,
          lockedUntil: payload.lockedUntil,
          reason: payload.reason,
        });
        break;
      case 'unlock':
        res = await identityAdminApi.unlockUser(locale, detail.userId, {
          rowVersion: detail.rowVersion,
          reason: payload.reason,
        });
        break;
      case 'resetLockout':
        res = await identityAdminApi.resetLockout(locale, detail.userId, {
          rowVersion: detail.rowVersion,
          reason: payload.reason,
        });
        break;
      case 'ban':
        res = await identityAdminApi.banUser(locale, detail.userId, {
          rowVersion: detail.rowVersion,
          reason: payload.reason,
        });
        break;
      case 'unban':
        res = await identityAdminApi.unbanUser(locale, detail.userId, {
          rowVersion: detail.rowVersion,
          reason: payload.reason,
        });
        break;
      case 'suspendPortal': {
        const acc = detail.portalAccounts.find((a) => a.accountId === confirmModal.accountId);
        res = await identityAdminApi.suspendPortalAccount(locale, detail.userId, confirmModal.accountId, {
          rowVersion: acc?.rowVersion ?? detail.rowVersion,
          reason: payload.reason,
        });
        break;
      }
      case 'unsuspendPortal': {
        const acc = detail.portalAccounts.find((a) => a.accountId === confirmModal.accountId);
        res = await identityAdminApi.unsuspendPortalAccount(locale, detail.userId, confirmModal.accountId, {
          rowVersion: acc?.rowVersion ?? detail.rowVersion,
          reason: payload.reason,
        });
        break;
      }
      case 'revokePortal': {
        const acc = detail.portalAccounts.find((a) => a.accountId === confirmModal.accountId);
        res = await identityAdminApi.revokePortalAccount(locale, detail.userId, confirmModal.accountId, {
          rowVersion: acc?.rowVersion ?? detail.rowVersion,
          reason: payload.reason,
        });
        break;
      }
      case 'restorePortal': {
        const acc = detail.portalAccounts.find((a) => a.accountId === confirmModal.accountId);
        res = await identityAdminApi.restorePortalAccount(locale, detail.userId, confirmModal.accountId, {
          rowVersion: acc?.rowVersion ?? detail.rowVersion,
          reason: payload.reason,
        });
        break;
      }
      case 'revokeSession':
        res = await identityAdminApi.revokeSession(
          locale,
          detail.userId,
          confirmModal.tokenFamilyId,
          payload.reason || undefined,
        );
        break;
      case 'revokeAllSessions':
        res = await identityAdminApi.revokeAllSessions(
          locale,
          detail.userId,
          payload.reason || undefined,
        );
        break;
      case 'resetOtpRateLimit':
        res = await identityAdminApi.resetOtpRateLimit(
          locale,
          detail.userId,
          payload.reason || undefined,
        );
        break;
    }

    setSubmitting(false);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      setConfirmModal(null);
      if (confirmModal.kind === 'revokeSession' || confirmModal.kind === 'revokeAllSessions') {
        await loadSessions();
      } else if (confirmModal.kind === 'resetOtpRateLimit') {
        await loadOtpLogs();
      } else {
        await reloadAll();
      }
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
      if (res.status === 409) {
        setConfirmModal(null);
        await reloadAll();
      }
    }
  };

  const handleConfirmChangePhone = async (payload: {
    countryCode: string;
    phoneNumber: string;
    reason: string;
  }) => {
    if (!detail) return;
    setSubmitting(true);
    const res = await identityAdminApi.changePhone(locale, detail.userId, {
      rowVersion: detail.rowVersion,
      countryCode: payload.countryCode,
      phoneNumber: payload.phoneNumber,
      reason: payload.reason,
    });
    setSubmitting(false);

    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      setChangePhoneOpen(false);
      await reloadAll();
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
      if (res.status === 409) {
        setChangePhoneOpen(false);
        await reloadAll();
      }
    }
  };

  const handleSwitchLanguage = async (lang: 'ar' | 'en') => {
    if (!detail || detail.preferredLanguage === lang) return;
    const res = await identityAdminApi.updatePreferredLanguage(locale, detail.userId, {
      rowVersion: detail.rowVersion,
      preferredLanguage: lang,
    });
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      await reloadAll();
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
    }
  };

  if (loading) {
    return (
      <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-10 text-center text-[14px] font-semibold text-[#64748B]">
        {t('identity:screens.IdentityUserDetailScreen.loading')}
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate('/identity/users')}
          className="inline-flex h-[40px] items-center gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#14213D]"
        >
          <AppIcon name="arrowLeft" size="sm" className="rtl:rotate-180" />
          <span>{t('identity:screens.IdentityUserDetailScreen.backToDirectory')}</span>
        </button>
        <div className="rounded-[6px] border border-rose-200 bg-rose-50 p-6 text-[14px] font-semibold text-rose-700">
          {error || t('identity:screens.IdentityUserDetailScreen.notFound')}
        </div>
      </div>
    );
  }

  const isDeleted = detail.globalStatus === 'DELETED';
  const isPendingDeletion = detail.globalStatus === 'PENDING_DELETION';
  const isLocked = detail.globalStatus === 'LOCKED';
  const isBanned = detail.globalStatus === 'BANNED';
  const hasAutoLockout = detail.failedLoginAttempts > 0 || (detail.lockedUntil !== null && !isLocked);

  const modalTitle = confirmModal
    ? t(`identity:screens.IdentityModals.titles.${confirmModal.kind}`)
    : '';
  const modalDanger =
    confirmModal?.kind === 'ban' ||
    confirmModal?.kind === 'revokePortal' ||
    confirmModal?.kind === 'revokeAllSessions';
  const modalReasonOptional =
    confirmModal?.kind === 'revokeSession' ||
    confirmModal?.kind === 'revokeAllSessions' ||
    confirmModal?.kind === 'resetOtpRateLimit';

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      {/* Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#334155]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/identity/users')}
            className="inline-flex h-[40px] w-[40px] cursor-pointer items-center justify-center rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
            aria-label={t('identity:screens.IdentityUserDetailScreen.backToDirectory')}
          >
            <AppIcon name="arrowLeft" size="sm" className="rtl:rotate-180" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                {detail.fullName}
              </h1>
              <GlobalStatusBadge status={detail.globalStatus} />
            </div>
            <div
              dir="ltr"
              className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] font-semibold tabular-nums text-[#64748B] dark:text-[#94A3B8]"
            >
              <span className="rounded-[4px] bg-[#EAEEF4] px-2 py-0.5 text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]">
                {detail.customerCode}
              </span>
              <span>•</span>
              <span>
                {detail.countryCode} {detail.phoneNumber}
              </span>
            </div>
          </div>
        </div>
      </header>

      {isPendingDeletion && (
        <div className="flex flex-col gap-3 rounded-[6px] border border-[#FED7AA] bg-[#FFF7ED] p-4 dark:border-orange-500/30 dark:bg-orange-500/15 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-[13.5px] font-bold text-[#9A3412] dark:text-orange-300">
            {t('identity:screens.IdentityUserDetailScreen.pendingDeletionBannerTitle')}
          </div>
          {canDeletion && (
            <button
              type="button"
              onClick={() => navigate('/identity/deletion-requests')}
              className="h-[38px] shrink-0 cursor-pointer rounded-[6px] bg-[#EA580C] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#C2410C]"
            >
              {t('identity:screens.IdentityUserDetailScreen.pendingDeletionBannerAction')}
            </button>
          )}
        </div>
      )}

      {isDeleted && (
        <div className="rounded-[6px] border border-[#CBD5E1] bg-[#F8FAFC] p-4 text-[13.5px] font-bold text-[#1E293B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#E2E8F0]">
          {t('identity:screens.IdentityUserDetailScreen.deletedBannerTitle')}
        </div>
      )}

      {!isDeleted && hasAutoLockout && (
        <div className="flex flex-col gap-3 rounded-[6px] border border-amber-300 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/15 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[13.5px] font-bold text-amber-900 dark:text-amber-200">
              {t('identity:screens.IdentityUserDetailScreen.autoLockBannerTitle', {
                count: detail.failedLoginAttempts,
              })}
            </div>
            {detail.lockedUntil && (
              <div className="mt-0.5 text-[12px] font-semibold text-amber-800 dark:text-amber-300">
                {t('identity:screens.IdentityUserDetailScreen.autoLockUntil', {
                  date: new Date(detail.lockedUntil).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB'),
                })}
              </div>
            )}
          </div>
          {canLock && (
            <button
              type="button"
              onClick={() => setConfirmModal({ kind: 'resetLockout' })}
              className="h-[38px] shrink-0 cursor-pointer rounded-[6px] bg-amber-600 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-amber-700"
            >
              {t('identity:screens.IdentityUserDetailScreen.resetLockoutBtn')}
            </button>
          )}
        </div>
      )}

      {/* MonsterASP Section Tabs */}
      <div
        role="tablist"
        className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'overview'}
          onClick={() => setTab('overview')}
          className={[
            'inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
            tab === 'overview'
              ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
              : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
          ].join(' ')}
        >
          {t('identity:screens.IdentityUserDetailScreen.tabs.overview')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'sessions'}
          onClick={() => setTab('sessions')}
          className={[
            'inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
            tab === 'sessions'
              ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
              : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
          ].join(' ')}
        >
          {t('identity:screens.IdentityUserDetailScreen.tabs.sessionsAndOtp')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'terms'}
          onClick={() => setTab('terms')}
          className={[
            'inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
            tab === 'terms'
              ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
              : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
          ].join(' ')}
        >
          {t('identity:screens.IdentityUserDetailScreen.tabs.termsAcceptances')}
        </button>
      </div>

      {tab === 'overview' && (
        <div className="space-y-5">
          {/* Profile & Security Card */}
          <section className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="h-[3px] w-full bg-[#0054A6]" />
            <div className="p-5">
              <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-4 dark:border-[#334155] sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-[15.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {t('identity:screens.IdentityUserDetailScreen.profileCardTitle')}
                </h2>
                {!isDeleted && (
                  <div className="flex flex-wrap gap-2">
                    {canLock && !isLocked && !isBanned && (
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ kind: 'lock' })}
                        className="h-[36px] cursor-pointer rounded-[6px] border border-amber-300 bg-amber-50 px-3.5 text-[12.5px] font-semibold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                      >
                        {t('identity:screens.IdentityUserDetailScreen.actions.lockUser')}
                      </button>
                    )}
                    {canLock && isLocked && (
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ kind: 'unlock' })}
                        className="h-[36px] cursor-pointer rounded-[6px] border border-emerald-300 bg-emerald-50 px-3.5 text-[12.5px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                      >
                        {t('identity:screens.IdentityUserDetailScreen.actions.unlockUser')}
                      </button>
                    )}
                    {canBan && !isBanned && (
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ kind: 'ban' })}
                        className="h-[36px] cursor-pointer rounded-[6px] bg-rose-600 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-rose-700"
                      >
                        {t('identity:screens.IdentityUserDetailScreen.actions.banUser')}
                      </button>
                    )}
                    {isSuperAdmin && isBanned && (
                      <button
                        type="button"
                        onClick={() => setConfirmModal({ kind: 'unban' })}
                        className="h-[36px] cursor-pointer rounded-[6px] bg-[#14B8A6] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#0D9488]"
                      >
                        {t('identity:screens.IdentityUserDetailScreen.actions.unbanUser')}
                      </button>
                    )}
                    {canChangePhone && (
                      <button
                        type="button"
                        onClick={() => setChangePhoneOpen(true)}
                        className="h-[36px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[12.5px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                      >
                        {t('identity:screens.IdentityUserDetailScreen.actions.changePhone')}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Clean Boxed Info Tiles (4x2 with breathing room) */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.customerCode')}
                  </div>
                  <div dir="ltr" className="mt-1 text-[13.5px] font-bold tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                    {detail.customerCode}
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.phone')}
                  </div>
                  <div dir="ltr" className="mt-1 text-[13.5px] font-bold tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                    {detail.countryCode} {detail.phoneNumber}
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.primaryRole')}
                  </div>
                  <div className="mt-1 text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                    {t(`identity:statuses.role.${detail.primaryRole}`, { defaultValue: detail.primaryRole })}
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.primaryDevice')}
                  </div>
                  <div dir="ltr" className="mt-1 truncate text-[13px] font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                    {detail.primaryDeviceId ?? t('identity:screens.IdentityUserDetailScreen.fields.notProvided')}
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.email')}
                  </div>
                  <div dir="ltr" className="mt-1 truncate text-[13.5px] font-medium text-[#14213D] dark:text-[#F1F5F9]">
                    {detail.email ?? t('identity:screens.IdentityUserDetailScreen.fields.notProvided')}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.preferredLanguage')}
                  </div>
                  <div className="inline-flex rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] p-0.5 dark:border-[#334155] dark:bg-[#1E293B]">
                    <button
                      type="button"
                      disabled={isDeleted}
                      onClick={() => void handleSwitchLanguage('ar')}
                      className={`cursor-pointer rounded-[4px] px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                        detail.preferredLanguage === 'ar'
                          ? 'bg-[#14B8A6] text-white'
                          : 'text-[#64748B] hover:text-[#14213D] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                      }`}
                    >
                      {t('identity:screens.IdentityUserDetailScreen.actions.languageAr')}
                    </button>
                    <button
                      type="button"
                      disabled={isDeleted}
                      onClick={() => void handleSwitchLanguage('en')}
                      className={`cursor-pointer rounded-[4px] px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                        detail.preferredLanguage === 'en'
                          ? 'bg-[#14B8A6] text-white'
                          : 'text-[#64748B] hover:text-[#14213D] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                      }`}
                    >
                      {t('identity:screens.IdentityUserDetailScreen.actions.languageEn')}
                    </button>
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.lastLogin')}
                  </div>
                  <div dir="ltr" className="mt-1 text-[12.5px] font-medium tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                    {detail.lastLoginAt
                      ? new Date(detail.lastLoginAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')
                      : t('identity:screens.IdentityUserDetailScreen.fields.notProvided')}
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.createdAt')}
                  </div>
                  <div dir="ltr" className="mt-1 text-[12.5px] font-medium tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                    {new Date(detail.createdAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Transactional Portals Card */}
          <section className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="h-[3px] w-full bg-[#14B8A6]" />
            <div className="p-5">
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]">
                <h2 className="text-[15.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                  {t('identity:screens.IdentityUserDetailScreen.portalsCardTitle')}
                </h2>
                <span
                  dir="ltr"
                  className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]"
                >
                  {detail.portalAccounts.length}
                </span>
              </div>

              {detail.portalAccounts.length === 0 ? (
                <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('identity:screens.IdentityUserDetailScreen.portalsEmpty')}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {detail.portalAccounts.map((acc) => (
                    <div
                      key={acc.accountId}
                      className="flex flex-col justify-between rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] p-4 dark:border-[#334155] dark:bg-[#0F172A]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div dir="ltr" className="text-[14.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                            {acc.portalCode}
                          </div>
                          <div dir="ltr" className="mt-0.5 text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                            {acc.accountType}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <AccountStatusBadge status={acc.accountStatus} />
                          <VerificationStatusBadge status={acc.verificationStatus} />
                        </div>
                      </div>

                      {!isDeleted && (
                        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#334155]">
                          {canSuspend && acc.accountStatus === 'ACTIVE' && (
                            <button
                              type="button"
                              onClick={() => setConfirmModal({ kind: 'suspendPortal', accountId: acc.accountId })}
                              className="h-[34px] cursor-pointer rounded-[6px] border border-amber-300 bg-amber-50 px-3 text-[12px] font-semibold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                            >
                              {t('identity:screens.IdentityUserDetailScreen.portalActions.suspend')}
                            </button>
                          )}
                          {canSuspend && acc.accountStatus === 'SUSPENDED' && (
                            <button
                              type="button"
                              onClick={() => setConfirmModal({ kind: 'unsuspendPortal', accountId: acc.accountId })}
                              className="h-[34px] cursor-pointer rounded-[6px] border border-emerald-300 bg-emerald-50 px-3 text-[12px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                            >
                              {t('identity:screens.IdentityUserDetailScreen.portalActions.unsuspend')}
                            </button>
                          )}
                          {canRevoke && acc.accountStatus !== 'REVOKED' && (
                            <button
                              type="button"
                              onClick={() => setConfirmModal({ kind: 'revokePortal', accountId: acc.accountId })}
                              className="h-[34px] cursor-pointer rounded-[6px] bg-rose-600 px-3 text-[12px] font-semibold text-white transition-colors hover:bg-rose-700"
                            >
                              {t('identity:screens.IdentityUserDetailScreen.portalActions.revoke')}
                            </button>
                          )}
                          {isSuperAdmin && acc.accountStatus === 'REVOKED' && (
                            <button
                              type="button"
                              onClick={() => setConfirmModal({ kind: 'restorePortal', accountId: acc.accountId })}
                              className="h-[34px] cursor-pointer rounded-[6px] bg-[#14B8A6] px-3 text-[12px] font-semibold text-white transition-colors hover:bg-[#0D9488]"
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
          </section>
        </div>
      )}

      {tab === 'sessions' && (
        <div className="space-y-5">
          {/* Sessions Card */}
          <section className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="h-[3px] w-full bg-[#0054A6]" />
            <div className="p-5">
              <div className="mb-4 flex flex-col gap-3 border-b border-[#E2E8F0] pb-3 dark:border-[#334155] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[15.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                      {t('identity:screens.IdentityUserDetailScreen.sessionsCardTitle')}
                    </h2>
                    <span
                      dir="ltr"
                      className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]"
                    >
                      {sessions.length}
                    </span>
                  </div>
                  <div className="inline-flex rounded-[6px] border border-[#CBD5E1] bg-[#F6F8FB] p-0.5 dark:border-[#334155] dark:bg-[#0F172A]">
                    {(['active', 'all', 'revoked'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setSessionsFilter(f)}
                        className={`cursor-pointer rounded-[4px] px-3 py-1 text-[12px] font-semibold transition-colors ${
                          sessionsFilter === f
                            ? 'bg-[#14B8A6] text-white'
                            : 'text-[#64748B] hover:text-[#14213D] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]'
                        }`}
                      >
                        {t(`identity:screens.IdentityUserDetailScreen.sessionFilters.${f}`)}
                      </button>
                    ))}
                  </div>
                </div>
                {canSessions &&
                  !isDeleted &&
                  sessionsFilter !== 'revoked' &&
                  sessions.some((s) => s.revokedAt === null && new Date(s.expiresAt).getTime() > nowMs) && (
                    <button
                      type="button"
                      onClick={() => setConfirmModal({ kind: 'revokeAllSessions' })}
                      className="h-[36px] cursor-pointer rounded-[6px] bg-rose-600 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-rose-700"
                    >
                      {t('identity:screens.IdentityUserDetailScreen.revokeAllSessionsBtn')}
                    </button>
                  )}
              </div>

              {sessionsLoading ? (
                <div className="p-6 text-center text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('identity:screens.IdentityUserDetailScreen.loading')}
                </div>
              ) : sessions.length === 0 ? (
                <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('identity:screens.IdentityUserDetailScreen.sessionsEmpty')}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {sessions.map((s) => {
                    const isRevoked = s.revokedAt !== null;
                    const isExpired = !isRevoked && new Date(s.expiresAt).getTime() <= nowMs;
                    return (
                      <div
                        key={`${s.tokenFamilyId}-${s.createdAt}`}
                        className="flex flex-col justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] p-4 dark:border-[#334155] dark:bg-[#0F172A]"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span dir="ltr" className="truncate text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                              {s.clientPlatform} • {s.deviceId ?? '—'}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  s.isPrimaryDevice
                                    ? 'bg-[#14B8A6] text-white'
                                    : 'bg-[#E2E8F0] text-[#334155] dark:bg-[#334155] dark:text-[#CBD5E1]'
                                }`}
                              >
                                {s.isPrimaryDevice
                                  ? t('identity:screens.IdentityUserDetailScreen.primaryDeviceBadge')
                                  : t('identity:screens.IdentityUserDetailScreen.secondaryDeviceBadge')}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                  isRevoked
                                    ? 'bg-[#FFE4E6] text-[#BE123C] dark:bg-rose-500/15 dark:text-rose-300'
                                    : isExpired
                                      ? 'bg-[#E2E8F0] text-[#475569] dark:bg-[#334155] dark:text-[#94A3B8]'
                                      : 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300'
                                }`}
                              >
                                {isRevoked
                                  ? t('identity:screens.IdentityUserDetailScreen.sessionRevokedBadge')
                                  : isExpired
                                    ? t('identity:screens.IdentityUserDetailScreen.sessionExpiredBadge')
                                    : t('identity:screens.IdentityUserDetailScreen.sessionActiveBadge')}
                              </span>
                            </div>
                          </div>
                          <div dir="ltr" className="text-[12px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                            {s.portalCode} • IP: {s.clientIp ?? '—'} • {new Date(s.createdAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                          </div>
                        </div>
                        {canSessions && !isRevoked && !isExpired && (
                          <div className="flex justify-end border-t border-[#E2E8F0] pt-2.5 dark:border-[#334155]">
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmModal({ kind: 'revokeSession', tokenFamilyId: s.tokenFamilyId })
                              }
                              className="h-[34px] shrink-0 cursor-pointer rounded-[6px] border border-rose-300 bg-rose-50 px-3 text-[12px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                            >
                              {t('identity:screens.IdentityUserDetailScreen.revokeSessionBtn')}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* OTP Diagnostics Card */}
          <section className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="h-[3px] w-full bg-[#14B8A6]" />
            <div className="p-5">
              <div className="mb-4 flex flex-col gap-3 border-b border-[#E2E8F0] pb-3 dark:border-[#334155] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                    {t('identity:screens.IdentityUserDetailScreen.otpCardTitle')}
                  </h2>
                  <span
                    dir="ltr"
                    className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]"
                  >
                    {otpLogs.length}
                  </span>
                </div>
                {canOtp && !isDeleted && (
                  <button
                    type="button"
                    onClick={() => setConfirmModal({ kind: 'resetOtpRateLimit' })}
                    className="h-[36px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[12.5px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                  >
                    {t('identity:screens.IdentityUserDetailScreen.resetOtpRateLimitBtn')}
                  </button>
                )}
              </div>

              {otpLoading ? (
                <div className="p-6 text-center text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('identity:screens.IdentityUserDetailScreen.loading')}
                </div>
              ) : otpLogs.length === 0 ? (
                <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('identity:screens.IdentityUserDetailScreen.otpEmpty')}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-[#E2E8F0] text-start dark:divide-[#334155]">
                    <thead className="bg-[#F6F8FB] text-[12px] font-bold text-[#475569] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                      <tr>
                        <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.purpose')}</th>
                        <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.portal')}</th>
                        <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.phone')}</th>
                        <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.attempts')}</th>
                        <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.status')}</th>
                        <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.createdAt')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] text-[13px] dark:divide-[#334155]">
                      {otpLogs.map((log) => (
                        <tr key={log.otpId} className="hover:bg-[#F6F8FB] dark:hover:bg-[#0F172A]/60">
                          <td className="px-3 py-3 font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                            {t(`identity:statuses.otpPurpose.${log.purpose}`, { defaultValue: log.purpose })}
                          </td>
                          <td dir="ltr" className="px-3 py-3 text-[#475569] dark:text-[#CBD5E1]">{log.portalCode}</td>
                          <td dir="ltr" className="px-3 py-3 tabular-nums text-[#475569] dark:text-[#CBD5E1]">
                            {log.countryCode} {log.phoneNumber}
                          </td>
                          <td dir="ltr" className="px-3 py-3 tabular-nums text-[#14213D] dark:text-[#F1F5F9]">{log.attemptCount}</td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                                log.consumedAt || log.verifiedAt
                                  ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300'
                              }`}
                            >
                              {log.consumedAt
                                ? t('identity:screens.IdentityUserDetailScreen.otpStatus.consumed')
                                : log.verifiedAt
                                  ? t('identity:screens.IdentityUserDetailScreen.otpStatus.verified')
                                  : t('identity:screens.IdentityUserDetailScreen.otpStatus.pending')}
                            </span>
                          </td>
                          <td dir="ltr" className="px-3 py-3 tabular-nums text-[#475569] dark:text-[#94A3B8]">
                            {new Date(log.createdAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'terms' && (
        <section className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="h-[3px] w-full bg-[#0054A6]" />
          <div className="p-5">
            {termsLoading ? (
              <div className="p-6 text-center text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                {t('identity:screens.IdentityUserDetailScreen.loading')}
              </div>
            ) : termsAcceptances.length === 0 ? (
              <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                {t('identity:screens.IdentityUserDetailScreen.termsEmpty')}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[#E2E8F0] text-start dark:divide-[#334155]">
                  <thead className="bg-[#F6F8FB] text-[12px] font-bold text-[#475569] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                    <tr>
                      <th className="px-4 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.termsColumns.version')}</th>
                      <th className="px-4 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.termsColumns.title')}</th>
                      <th className="px-4 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.termsColumns.role')}</th>
                      <th className="px-4 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.termsColumns.acceptedAt')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-[13.5px] dark:divide-[#334155]">
                    {termsAcceptances.map((item) => (
                      <tr key={`${item.versionCode}-${item.acceptedAt}`} className="hover:bg-[#F6F8FB] dark:hover:bg-[#0F172A]/60">
                        <td className="px-4 py-3">
                          <span dir="ltr" className="font-bold text-[#14213D] dark:text-[#F1F5F9]">{item.versionCode}</span>
                          {item.isVersionActive && (
                            <span className="ms-2 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300">
                              {t('identity:screens.IdentityUserDetailScreen.termsActiveBadge')}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[#14213D] dark:text-[#F1F5F9]">
                          {locale === 'ar' ? item.titleAr : item.titleEn}
                        </td>
                        <td className="px-4 py-3 text-[#475569] dark:text-[#CBD5E1]">
                          {t(`identity:statuses.role.${item.targetRole}`, { defaultValue: item.targetRole })}
                        </td>
                        <td dir="ltr" className="px-4 py-3 tabular-nums text-[#475569] dark:text-[#94A3B8]">
                          {new Date(item.acceptedAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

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

      <ChangePhoneModal
        isOpen={changePhoneOpen}
        initialCountryCode={detail.countryCode}
        submitting={submitting}
        onClose={() => setChangePhoneOpen(false)}
        onConfirm={(payload) => void handleConfirmChangePhone(payload)}
      />
    </div>
  );
}
