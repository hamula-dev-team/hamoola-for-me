import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { formatLocalDateTime } from '../../../shared/utils/dateFormat.ts';
import { identityAdminApi } from '../api/identityAdminApi.ts';
import { ChangePhoneModal, ReasonConfirmModal } from '../components/IdentityActionModals.tsx';
import {
  AccountStatusBadge,
  GlobalStatusBadge,
  VerificationStatusBadge,
} from '../components/IdentityStatusBadges.tsx';
import { useIdentityUserDetail } from '../hooks/useIdentityQueries.ts';

function detectUserAgentOs(ua: string): string | null {
  if (/Windows NT/i.test(ua)) return 'Windows';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod|iOS/i.test(ua)) return 'iOS';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return null;
}

function formatUserAgentSummary(ua: string, locale: 'ar' | 'en'): string {
  const trimmed = ua.trim();
  if (trimmed.startsWith('Dart/')) {
    const dartToken = trimmed.split(/\s+/)[0] ?? 'Dart';
    return locale === 'ar' ? `تطبيق Flutter (${dartToken})` : `Flutter App (${dartToken})`;
  }

  let browser: string | null = null;
  if (trimmed.includes('Edg/') || trimmed.includes('EdgA/') || trimmed.includes('EdgiOS/')) {
    browser = 'Microsoft Edge';
  } else if (trimmed.includes('Chrome/') || trimmed.includes('CriOS/')) {
    browser = 'Google Chrome';
  } else if (trimmed.includes('Firefox/') || trimmed.includes('FxiOS/')) {
    browser = 'Mozilla Firefox';
  } else if (trimmed.includes('Safari/') && !trimmed.includes('Chrome/')) {
    browser = 'Safari';
  }

  if (browser) {
    const os = detectUserAgentOs(trimmed);
    return os ? `${browser} (${os})` : browser;
  }

  return trimmed.length > 48 ? `${trimmed.slice(0, 45)}...` : trimmed;
}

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
  | { kind: 'revokeTrustedDevice'; deviceRecordId: string }
  | { kind: 'resetPrimaryDevice' }
  | { kind: 'revokeAllTrustedDevices' }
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

  const canLock = isSuperAdmin || hasPermission('identity.users.lock');
  const canBan = isSuperAdmin || hasPermission('identity.users.ban');
  const canChangePhone = isSuperAdmin || hasPermission('identity.users.change_phone');
  const canSuspend = isSuperAdmin || hasPermission('identity.accounts.suspend');
  const canRevoke = isSuperAdmin || hasPermission('identity.accounts.revoke');
  const canSessions = isSuperAdmin || hasPermission('identity.sessions.manage');
  const canOtp = isSuperAdmin || hasPermission('identity.otp.support');
  const canDeletion = isSuperAdmin || hasPermission('identity.deletion.manage');
  const canViewSessionsTab = canSessions || canOtp;

  const rawTab = searchParams.get('tab');
  const initialTab: 'overview' | 'sessions' | 'terms' =
    rawTab === 'sessions' && canViewSessionsTab
      ? 'sessions'
      : rawTab === 'terms'
        ? 'terms'
        : 'overview';
  const [tab, setTabState] = useState<'overview' | 'sessions' | 'terms'>(initialTab);

  useEffect(() => {
    const next = searchParams.get('tab');
    if (next === 'sessions' && !canViewSessionsTab) {
      setTabState('overview');
      setSearchParams({}, { replace: true });
      return;
    }
    if (next === 'overview' || next === 'sessions' || next === 'terms') {
      setTabState(next);
    }
  }, [searchParams, canViewSessionsTab, setSearchParams]);

  const setTab = (next: 'overview' | 'sessions' | 'terms') => {
    if (next === 'sessions' && !canViewSessionsTab) {
      setTabState('overview');
      setSearchParams({}, { replace: true });
      return;
    }
    setTabState(next);
    setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true });
  };

  const effectiveTab: 'overview' | 'sessions' | 'terms' =
    tab === 'sessions' && !canViewSessionsTab ? 'overview' : tab;

  const {
    detail,
    loading,
    error,
    sessions,
    sessionsTotal,
    sessionsPage,
    setSessionsPage,
    sessionsPageSize,
    sessionsFilter,
    setSessionsFilter,
    sessionsLoading,
    sessionsError,
    otpLogs,
    otpTotal,
    otpPurpose,
    setOtpPurpose,
    otpPage,
    setOtpPage,
    otpPageSize,
    otpLoading,
    otpError,
    termsAcceptances,
    termsTotal,
    termsPage,
    setTermsPage,
    termsPageSize,
    termsLoading,
    termsError,
    reloadAll,
    loadSessions,
    loadOtpLogs,
  } = useIdentityUserDetail(locale, userId, effectiveTab, { canSessions, canOtp });

  const [confirmModal, setConfirmModal] = useState<ConfirmModalKind | null>(null);
  const [changePhoneOpen, setChangePhoneOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const refreshAll = async () => {
    setNowMs(Date.now());
    await reloadAll();
  };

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
          payload.reason,
        );
        break;
      case 'revokeAllSessions':
        res = await identityAdminApi.revokeAllSessions(
          locale,
          detail.userId,
          payload.reason,
        );
        break;
      case 'revokeTrustedDevice':
        res = await identityAdminApi.revokeUserTrustedDevice(
          locale,
          detail.userId,
          confirmModal.deviceRecordId,
          { reason: payload.reason },
        );
        break;
      case 'resetPrimaryDevice':
        res = await identityAdminApi.resetUserPrimaryDevice(locale, detail.userId, {
          reason: payload.reason,
        });
        break;
      case 'revokeAllTrustedDevices':
        res = await identityAdminApi.revokeAllUserTrustedDevices(locale, detail.userId, {
          reason: payload.reason,
        });
        break;
      case 'resetOtpRateLimit':
        res = await identityAdminApi.resetOtpRateLimit(
          locale,
          detail.userId,
          payload.reason,
        );
        break;
    }

    setSubmitting(false);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      setConfirmModal(null);
      if (confirmModal.kind === 'revokeSession' || confirmModal.kind === 'revokeAllSessions') {
        setNowMs(Date.now());
        await loadSessions();
      } else if (confirmModal.kind === 'resetOtpRateLimit') {
        await loadOtpLogs();
      } else {
        await refreshAll();
      }
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
      if (res.status === 409) {
        setConfirmModal(null);
        await refreshAll();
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
      await refreshAll();
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
      if (res.status === 409) {
        setChangePhoneOpen(false);
        await refreshAll();
      }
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
  const hasActiveLockoutUntil =
    detail.lockedUntil !== null &&
    !isLocked &&
    Date.parse(detail.lockedUntil) > nowMs;
  const hasAutoLockout = detail.failedLoginAttempts > 0 || hasActiveLockoutUntil;

  const sessionsTotalPages = Math.max(1, Math.ceil(sessionsTotal / sessionsPageSize));
  const otpTotalPages = Math.max(1, Math.ceil(otpTotal / otpPageSize));
  const termsTotalPages = Math.max(1, Math.ceil(termsTotal / termsPageSize));

  const modalTitle = confirmModal
    ? t(`identity:screens.IdentityModals.titles.${confirmModal.kind}`)
    : '';
  const modalDanger =
    confirmModal?.kind === 'ban' ||
    confirmModal?.kind === 'revokePortal' ||
    confirmModal?.kind === 'revokeAllSessions' ||
    confirmModal?.kind === 'revokeTrustedDevice' ||
    confirmModal?.kind === 'revokeAllTrustedDevices';
  const modalReasonOptional = false;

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
                {detail.globalStatus === 'DELETED' || detail.fullName === 'DELETED'
                  ? t('identity:screens.IdentityUserDetailScreen.deletedAccount')
                  : detail.fullName}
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
                  date: formatLocalDateTime(detail.lockedUntil),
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
          aria-selected={effectiveTab === 'overview'}
          onClick={() => setTab('overview')}
          className={[
            'inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
            effectiveTab === 'overview'
              ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
              : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
          ].join(' ')}
        >
          {t('identity:screens.IdentityUserDetailScreen.tabs.overview')}
        </button>
        {canViewSessionsTab && (
          <button
            type="button"
            role="tab"
            aria-selected={effectiveTab === 'sessions'}
            onClick={() => setTab('sessions')}
            className={[
              'inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
              effectiveTab === 'sessions'
                ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
            ].join(' ')}
          >
            {t('identity:screens.IdentityUserDetailScreen.tabs.sessionsAndOtp')}
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={effectiveTab === 'terms'}
          onClick={() => setTab('terms')}
          className={[
            'inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors',
            effectiveTab === 'terms'
              ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
              : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]',
          ].join(' ')}
        >
          {t('identity:screens.IdentityUserDetailScreen.tabs.termsAcceptances')}
        </button>
      </div>

      {effectiveTab === 'overview' && (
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
                    {canLock && !isLocked && !isBanned && !isPendingDeletion && (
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
                    {canBan && !isBanned && !isPendingDeletion && (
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
                    {canChangePhone && !isLocked && !isBanned && !isPendingDeletion && (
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
                  <div
                    dir={detail.primaryDeviceName ? 'ltr' : undefined}
                    className="mt-1 truncate text-[13px] font-semibold text-[#14213D] dark:text-[#F1F5F9]"
                  >
                    {detail.primaryDeviceName ?? t('identity:screens.IdentityUserDetailScreen.fields.notProvided')}
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.email')}
                  </div>
                  <div
                    dir={detail.email ? 'ltr' : undefined}
                    className="mt-1 truncate text-[13.5px] font-medium text-[#14213D] dark:text-[#F1F5F9]"
                  >
                    {detail.email ?? t('identity:screens.IdentityUserDetailScreen.fields.notProvided')}
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.preferredLanguage')}
                  </div>
                  <div className="mt-1 text-[13px] font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                    {detail.preferredLanguage === 'ar'
                      ? t('identity:screens.IdentityUserDetailScreen.actions.languageAr')
                      : detail.preferredLanguage === 'en'
                        ? t('identity:screens.IdentityUserDetailScreen.actions.languageEn')
                        : detail.preferredLanguage}
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.lastLogin')}
                  </div>
                  <div
                    dir={detail.lastLoginAt ? 'ltr' : undefined}
                    className="mt-1 text-[12.5px] font-medium tabular-nums text-[#14213D] dark:text-[#F1F5F9]"
                  >
                    {detail.lastLoginAt
                      ? formatLocalDateTime(detail.lastLoginAt)
                      : t('identity:screens.IdentityUserDetailScreen.fields.notProvided')}
                  </div>
                </div>

                <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3.5 py-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
                  <div className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.fields.createdAt')}
                  </div>
                  <div dir="ltr" className="mt-1 text-[12.5px] font-medium tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                    {formatLocalDateTime(detail.createdAt)}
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
                          <div className="text-[14.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                            {t(`identity:statuses.portalCode.${acc.portalCode}`, {
                              defaultValue: acc.portalCode,
                            })}
                          </div>
                          <div className="mt-0.5 text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                            {t(`identity:statuses.accountType.${acc.accountType}`, {
                              defaultValue: acc.accountType,
                            })}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <AccountStatusBadge status={acc.accountStatus} />
                          <VerificationStatusBadge status={acc.verificationStatus} />
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                        <span>
                          {t('identity:screens.IdentityUserDetailScreen.fields.createdAt')}:{' '}
                          <span dir="ltr" className="font-medium tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                            {formatLocalDateTime(acc.createdAt)}
                          </span>
                        </span>
                        {acc.verifiedAt && (
                          <span>
                            {t('identity:screens.IdentityUserDetailScreen.fields.verifiedAt')}:{' '}
                            <span dir="ltr" className="font-medium tabular-nums text-[#14213D] dark:text-[#F1F5F9]">
                              {formatLocalDateTime(acc.verifiedAt)}
                            </span>
                          </span>
                        )}
                      </div>

                      {!isDeleted && !isPendingDeletion && (
                        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#334155]">
                          {canSuspend && acc.accountStatus === 'ACTIVE' && !isBanned && (
                            <button
                              type="button"
                              onClick={() => setConfirmModal({ kind: 'suspendPortal', accountId: acc.accountId })}
                              className="h-[34px] cursor-pointer rounded-[6px] border border-amber-300 bg-amber-50 px-3 text-[12px] font-semibold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                            >
                              {t('identity:screens.IdentityUserDetailScreen.portalActions.suspend')}
                            </button>
                          )}
                          {canSuspend && acc.accountStatus === 'SUSPENDED' && !isBanned && (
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
                          {isSuperAdmin && acc.accountStatus === 'REVOKED' && !isBanned && (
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

      {effectiveTab === 'sessions' && canViewSessionsTab && (
        <div className="space-y-5">
          {/* Trusted Devices Card */}
          {canSessions && (
            <section className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
              <div className="h-[3px] w-full bg-[#14B8A6]" />
              <div className="p-5">
                <div className="mb-4 flex flex-col gap-3 border-b border-[#E2E8F0] pb-3 dark:border-[#334155] sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[15.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                      {t('identity:screens.IdentityUserDetailScreen.trustedDevicesCardTitle')}
                    </h2>
                    <span
                      dir="ltr"
                      className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]"
                    >
                      {detail.trustedDevices.length}
                    </span>
                  </div>
                  {!isDeleted && !isBanned && (
                    <div className="flex flex-wrap gap-2">
                      {detail.trustedDevices.some((d) => d.isPrimary && d.revokedAt === null) && (
                        <button
                          type="button"
                          onClick={() => setConfirmModal({ kind: 'resetPrimaryDevice' })}
                          className="h-[36px] cursor-pointer rounded-[6px] border border-amber-300 bg-amber-50 px-3.5 text-[12.5px] font-semibold text-amber-800 transition-colors hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
                        >
                          {t('identity:screens.IdentityUserDetailScreen.resetPrimaryDeviceBtn')}
                        </button>
                      )}
                      {detail.trustedDevices.some((d) => d.revokedAt === null) && (
                        <button
                          type="button"
                          onClick={() => setConfirmModal({ kind: 'revokeAllTrustedDevices' })}
                          className="h-[36px] cursor-pointer rounded-[6px] bg-rose-600 px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-rose-700"
                        >
                          {t('identity:screens.IdentityUserDetailScreen.revokeAllDevicesBtn')}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {detail.trustedDevices.length === 0 ? (
                  <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.trustedDevicesEmpty')}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {detail.trustedDevices.map((d) => {
                      const isDeviceRevoked = d.revokedAt !== null;
                      const modelAndOs = [d.deviceModel, d.osName].filter(Boolean).join(' • ');
                      return (
                        <div
                          key={d.deviceRecordId}
                          className="flex flex-col justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] p-4 dark:border-[#334155] dark:bg-[#0F172A]"
                        >
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div
                                  dir="ltr"
                                  className="truncate text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]"
                                >
                                  {d.deviceName}
                                </div>
                                <div className="mt-0.5 text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                                  {t(`identity:statuses.clientPlatform.${d.clientPlatform}`, {
                                    defaultValue: d.clientPlatform,
                                  })}
                                  {modelAndOs ? (
                                    <span dir="ltr" className="ms-1.5 text-[#475569] dark:text-[#CBD5E1]">
                                      • {modelAndOs}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    d.isPrimary
                                      ? 'bg-[#14B8A6] text-white'
                                      : 'bg-[#E2E8F0] text-[#334155] dark:bg-[#334155] dark:text-[#CBD5E1]'
                                  }`}
                                >
                                  {d.isPrimary
                                    ? t('identity:screens.IdentityUserDetailScreen.primaryDeviceBadge')
                                    : t('identity:screens.IdentityUserDetailScreen.secondaryDeviceBadge')}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    isDeviceRevoked
                                      ? 'bg-[#FFE4E6] text-[#BE123C] dark:bg-rose-500/15 dark:text-rose-300'
                                      : d.hasActiveSession
                                        ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300'
                                        : 'bg-[#E0F2FE] text-[#0369A1] dark:bg-sky-500/15 dark:text-sky-300'
                                  }`}
                                >
                                  {isDeviceRevoked
                                    ? t('identity:screens.IdentityUserDetailScreen.deviceRevokedBadge')
                                    : d.hasActiveSession
                                      ? t('identity:screens.IdentityUserDetailScreen.deviceActiveSessionBadge')
                                      : t('identity:screens.IdentityUserDetailScreen.deviceTrustedBadge')}
                                </span>
                              </div>
                            </div>

                            <dl className="divide-y divide-[#E2E8F0] rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:divide-[#334155] dark:border-[#334155] dark:bg-[#1E293B]">
                              <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                                <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                  {t('identity:screens.IdentityUserDetailScreen.deviceFields.trustSource')}
                                </dt>
                                <dd className="min-w-0 text-end font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                                  {t(`identity:statuses.trustSource.${d.trustSource}`, {
                                    defaultValue: d.trustSource,
                                  })}
                                </dd>
                              </div>

                              <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                                <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                  {t('identity:screens.IdentityUserDetailScreen.deviceFields.trustExpiresAt')}
                                </dt>
                                <dd className="min-w-0 text-end font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                                  {d.trustExpiresAt ? (
                                    <span dir="ltr" className="inline-block tabular-nums">
                                      {formatLocalDateTime(d.trustExpiresAt)}
                                    </span>
                                  ) : (
                                    t('identity:screens.IdentityUserDetailScreen.devicePermanentTrust')
                                  )}
                                </dd>
                              </div>

                              <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                                <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                  {t('identity:screens.IdentityUserDetailScreen.deviceFields.lastLoginAt')}
                                </dt>
                                <dd className="min-w-0 text-end font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                                  <span dir="ltr" className="inline-block tabular-nums">
                                    {formatLocalDateTime(d.lastLoginAt)}
                                  </span>
                                </dd>
                              </div>

                              <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                                <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                  {t('identity:screens.IdentityUserDetailScreen.deviceFields.lastSeenIp')}
                                </dt>
                                <dd className="min-w-0 text-end font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                                  <span dir="ltr" className="inline-block font-mono text-[11.5px] tabular-nums">
                                    {d.lastSeenIp ?? '—'}
                                  </span>
                                </dd>
                              </div>

                              {d.revokedAt && (
                                <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                                  <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                    {t('identity:screens.IdentityUserDetailScreen.deviceFields.revokedAt')}
                                  </dt>
                                  <dd className="min-w-0 text-end font-semibold text-[#BE123C] dark:text-rose-300">
                                    <span dir="ltr" className="inline-block tabular-nums">
                                      {formatLocalDateTime(d.revokedAt)}
                                    </span>
                                  </dd>
                                </div>
                              )}

                              {d.revokeReason && (
                                <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                                  <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                    {t('identity:screens.IdentityUserDetailScreen.deviceFields.revokeReason')}
                                  </dt>
                                  <dd className="min-w-0 text-end font-semibold text-[#BE123C] dark:text-rose-300">
                                    {t(`identity:statuses.deviceRevokeReason.${d.revokeReason}`, {
                                      defaultValue: d.revokeReason,
                                    })}
                                  </dd>
                                </div>
                              )}
                            </dl>
                          </div>

                          {!isDeleted && !isBanned && !isDeviceRevoked && !d.isPrimary && (
                            <div className="flex justify-end border-t border-[#E2E8F0] pt-2.5 dark:border-[#334155]">
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmModal({
                                    kind: 'revokeTrustedDevice',
                                    deviceRecordId: d.deviceRecordId,
                                  })
                                }
                                className="h-[34px] shrink-0 cursor-pointer rounded-[6px] border border-rose-300 bg-rose-50 px-3 text-[12px] font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
                              >
                                {t('identity:screens.IdentityUserDetailScreen.revokeDeviceTrustBtn')}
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
          )}

          {/* Sessions Card */}
          {canSessions && (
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
                      {sessionsTotal}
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
                  !isBanned &&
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
              ) : sessionsError ? (
                <div className="rounded-[6px] border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                  {sessionsError}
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
                    const isDartUa = s.userAgent?.trim().startsWith('Dart/') ?? false;
                    return (
                      <div
                        key={`${s.tokenFamilyId}-${s.createdAt}`}
                        className="flex flex-col justify-between gap-3 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] p-4 dark:border-[#334155] dark:bg-[#0F172A]"
                      >
                        <div className="space-y-3">
                          {/* Card Header: Platform + Portal & Status Badges */}
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                                {t(`identity:statuses.clientPlatform.${s.clientPlatform}`, {
                                  defaultValue: s.clientPlatform,
                                })}
                              </div>
                              <div className="text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                                {t(`identity:statuses.portalCode.${s.portalCode}`, {
                                  defaultValue: s.portalCode,
                                })}
                              </div>
                            </div>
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

                          {/* Structured Key-Value Details */}
                          <dl className="divide-y divide-[#E2E8F0] rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:divide-[#334155] dark:border-[#334155] dark:bg-[#1E293B]">
                            <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                              <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                {t('identity:screens.IdentityUserDetailScreen.sessionDeviceName')}
                              </dt>
                              <dd className="min-w-0 text-end font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                                <span
                                  dir={s.deviceName ? 'ltr' : undefined}
                                  title={s.deviceName ?? undefined}
                                  className="block max-w-[220px] truncate"
                                >
                                  {s.deviceName ??
                                    t('identity:screens.IdentityUserDetailScreen.fields.notProvided')}
                                </span>
                              </dd>
                            </div>

                            {s.deviceId && (
                              <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                                <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                  {t('identity:screens.IdentityUserDetailScreen.sessionDeviceId')}
                                </dt>
                                <dd className="min-w-0 text-end font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                                  <span
                                    dir="ltr"
                                    title={s.deviceId}
                                    className="block max-w-[200px] truncate font-mono text-[11.5px] tabular-nums"
                                  >
                                    {s.deviceId}
                                  </span>
                                </dd>
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                              <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                {t('identity:screens.IdentityUserDetailScreen.sessionClientIp')}
                              </dt>
                              <dd className="min-w-0 text-end font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                                <span dir="ltr" className="inline-block font-mono text-[11.5px] tabular-nums">
                                  {s.clientIp ?? '—'}
                                </span>
                              </dd>
                            </div>

                            <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                              <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                {t('identity:screens.IdentityUserDetailScreen.sessionStartedAt')}
                              </dt>
                              <dd className="min-w-0 text-end font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                                <span dir="ltr" className="inline-block tabular-nums">
                                  {formatLocalDateTime(s.createdAt)}
                                </span>
                              </dd>
                            </div>

                            <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                              <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                {t('identity:screens.IdentityUserDetailScreen.sessionExpiresAt')}
                              </dt>
                              <dd className="min-w-0 text-end font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                                <span dir="ltr" className="inline-block tabular-nums">
                                  {formatLocalDateTime(s.expiresAt)}
                                </span>
                              </dd>
                            </div>

                            {s.revokedAt && (
                              <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                                <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                  {t('identity:screens.IdentityUserDetailScreen.sessionRevokedAt')}
                                </dt>
                                <dd className="min-w-0 text-end font-semibold text-[#BE123C] dark:text-rose-300">
                                  <span dir="ltr" className="inline-block tabular-nums">
                                    {formatLocalDateTime(s.revokedAt)}
                                  </span>
                                </dd>
                              </div>
                            )}

                            {s.revokeReason && (
                              <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                                <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                  {t('identity:screens.IdentityUserDetailScreen.sessionRevokeReasonLabel')}
                                </dt>
                                <dd className="min-w-0 text-end font-semibold text-[#BE123C] dark:text-rose-300">
                                  <span>
                                    {t(`identity:statuses.sessionRevokeReason.${s.revokeReason}`, {
                                      defaultValue: s.revokeReason,
                                    })}
                                  </span>
                                </dd>
                              </div>
                            )}

                            {s.userAgent && (
                              <div className="flex items-center justify-between gap-3 px-3 py-2 text-[12px]">
                                <dt className="shrink-0 font-medium text-[#64748B] dark:text-[#94A3B8]">
                                  {t('identity:screens.IdentityUserDetailScreen.sessionUserAgent')}
                                </dt>
                                <dd className="min-w-0 text-end font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                                  <span
                                    dir={locale === 'ar' && isDartUa ? undefined : 'ltr'}
                                    title={s.userAgent}
                                    className="block max-w-[220px] truncate"
                                  >
                                    {formatUserAgentSummary(s.userAgent, locale)}
                                  </span>
                                </dd>
                              </div>
                            )}
                          </dl>
                        </div>

                        {canSessions && !isDeleted && !isBanned && !isRevoked && !isExpired && (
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

              {sessionsTotalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3 dark:border-[#334155]">
                  <span className="text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.pageInfo', {
                      page: sessionsPage,
                      totalPages: sessionsTotalPages,
                    })}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={sessionsPage <= 1}
                      onClick={() => setSessionsPage((p) => Math.max(1, p - 1))}
                      className="h-[32px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:opacity-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                    >
                      {t('identity:screens.IdentityUserDetailScreen.prevPage')}
                    </button>
                    <button
                      type="button"
                      disabled={sessionsPage >= sessionsTotalPages}
                      onClick={() => setSessionsPage((p) => Math.min(sessionsTotalPages, p + 1))}
                      className="h-[32px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:opacity-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                    >
                      {t('identity:screens.IdentityUserDetailScreen.nextPage')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
          )}

          {/* OTP Diagnostics Card */}
          {canOtp && (
          <section className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
            <div className="h-[3px] w-full bg-[#14B8A6]" />
            <div className="p-5">
              <div className="mb-4 flex flex-col gap-3 border-b border-[#E2E8F0] pb-3 dark:border-[#334155] sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[15.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                      {t('identity:screens.IdentityUserDetailScreen.otpCardTitle')}
                    </h2>
                    <span
                      dir="ltr"
                      className="rounded-full bg-[#EAEEF4] px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-[#00468C] dark:bg-[#334155] dark:text-[#B3CDEC]"
                    >
                      {otpTotal}
                    </span>
                  </div>
                  <select
                    value={otpPurpose}
                    onChange={(e) => setOtpPurpose(e.target.value)}
                    aria-label={t('identity:screens.IdentityUserDetailScreen.otpColumns.purpose')}
                    className="h-[34px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 text-[12.5px] font-semibold text-[#14213D] focus:border-[#0054A6] focus:outline-none dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#7C3AED]"
                  >
                    <option value="ALL">{t('identity:screens.IdentityUserDetailScreen.otpPurposeAll')}</option>
                    <option value="REGISTRATION">{t('identity:statuses.otpPurpose.REGISTRATION')}</option>
                    <option value="PASSWORD_RESET">{t('identity:statuses.otpPurpose.PASSWORD_RESET')}</option>
                    <option value="DEVICE_VERIFICATION">{t('identity:statuses.otpPurpose.DEVICE_VERIFICATION')}</option>
                    <option value="PHONE_CHANGE">{t('identity:statuses.otpPurpose.PHONE_CHANGE')}</option>
                  </select>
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
              ) : otpError ? (
                <div className="rounded-[6px] border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                  {otpError}
                </div>
              ) : otpLogs.length === 0 ? (
                <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('identity:screens.IdentityUserDetailScreen.otpEmpty')}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-[6px] border border-[#E2E8F0] dark:border-[#334155]">
                  <table className="min-w-full divide-y divide-[#E2E8F0] text-start dark:divide-[#334155]">
                    <thead className="bg-[#F6F8FB] text-[12px] font-bold text-[#475569] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                      <tr className="divide-x divide-[#E2E8F0] dark:divide-[#334155]">
                        <th className="px-3.5 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.purpose')}</th>
                        <th className="px-3.5 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.portal')}</th>
                        <th className="px-3.5 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.phone')}</th>
                        <th className="px-3.5 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.attempts')}</th>
                        <th className="px-3.5 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.status')}</th>
                        <th className="px-3.5 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.createdAt')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] text-[13px] dark:divide-[#334155]">
                      {otpLogs.map((log) => {
                        const isConsumed = Boolean(log.consumedAt);
                        const isVerified = !isConsumed && Boolean(log.verifiedAt);
                        const isExhausted =
                          !isConsumed && !isVerified && log.attemptCount >= (log.maxAttempts ?? 5);
                        const isExpired =
                          !isConsumed && !isVerified && !isExhausted && Date.parse(log.expiresAt) <= nowMs;

                        const badgeClass = isConsumed
                          ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300'
                          : isVerified
                            ? 'bg-[#DBEAFE] text-[#1D4ED8] dark:bg-blue-500/15 dark:text-blue-300'
                            : isExhausted
                              ? 'bg-[#FFE4E6] text-[#BE123C] dark:bg-rose-500/15 dark:text-rose-300'
                              : isExpired
                                ? 'bg-[#E2E8F0] text-[#475569] dark:bg-[#334155] dark:text-[#94A3B8]'
                                : 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-300';

                        const statusKey = isConsumed
                          ? 'consumed'
                          : isVerified
                            ? 'verified'
                            : isExhausted
                              ? 'exhausted'
                              : isExpired
                                ? 'expired'
                                : 'pending';

                        return (
                          <tr key={log.otpId} className="divide-x divide-[#E2E8F0] hover:bg-[#F6F8FB] dark:divide-[#334155] dark:hover:bg-[#0F172A]/60">
                            <td className="px-3.5 py-3 text-start font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                              {t(`identity:statuses.otpPurpose.${log.purpose}`, { defaultValue: log.purpose })}
                            </td>
                            <td className="px-3.5 py-3 text-start text-[#475569] dark:text-[#CBD5E1]">
                              {t(`identity:statuses.portalCode.${log.portalCode}`, { defaultValue: log.portalCode })}
                            </td>
                            <td className="px-3.5 py-3 text-start text-[#475569] dark:text-[#CBD5E1]">
                              <span dir="ltr" className="inline-block tabular-nums">
                                {log.countryCode} {log.phoneNumber}
                              </span>
                            </td>
                            <td className="px-3.5 py-3 text-start text-[#14213D] dark:text-[#F1F5F9]">
                              <span dir="ltr" className="inline-block tabular-nums">
                                {log.attemptCount}
                              </span>
                            </td>
                            <td className="px-3.5 py-3 text-start">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${badgeClass}`}
                              >
                                {t(`identity:screens.IdentityUserDetailScreen.otpStatus.${statusKey}`)}
                              </span>
                            </td>
                            <td className="px-3.5 py-3 text-start text-[#475569] dark:text-[#94A3B8]">
                              <span dir="ltr" className="inline-block tabular-nums">
                                {formatLocalDateTime(log.createdAt)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {otpTotalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3 dark:border-[#334155]">
                  <span className="text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                    {t('identity:screens.IdentityUserDetailScreen.pageInfo', {
                      page: otpPage,
                      totalPages: otpTotalPages,
                    })}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={otpPage <= 1}
                      onClick={() => setOtpPage((p) => Math.max(1, p - 1))}
                      className="h-[32px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:opacity-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                    >
                      {t('identity:screens.IdentityUserDetailScreen.prevPage')}
                    </button>
                    <button
                      type="button"
                      disabled={otpPage >= otpTotalPages}
                      onClick={() => setOtpPage((p) => Math.min(otpTotalPages, p + 1))}
                      className="h-[32px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:opacity-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                    >
                      {t('identity:screens.IdentityUserDetailScreen.nextPage')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
          )}
        </div>
      )}

      {effectiveTab === 'terms' && (
        <section className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="h-[3px] w-full bg-[#0054A6]" />
          <div className="p-5">
            {termsLoading ? (
              <div className="p-6 text-center text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                {t('identity:screens.IdentityUserDetailScreen.loading')}
              </div>
            ) : termsError ? (
              <div className="rounded-[6px] border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                {termsError}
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
                          {formatLocalDateTime(item.acceptedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {termsTotalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3 dark:border-[#334155]">
                <span className="text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  {t('identity:screens.IdentityUserDetailScreen.pageInfo', {
                    page: termsPage,
                    totalPages: termsTotalPages,
                  })}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={termsPage <= 1}
                    onClick={() => setTermsPage((p) => Math.max(1, p - 1))}
                    className="h-[32px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:opacity-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                  >
                    {t('identity:screens.IdentityUserDetailScreen.prevPage')}
                  </button>
                  <button
                    type="button"
                    disabled={termsPage >= termsTotalPages}
                    onClick={() => setTermsPage((p) => Math.min(termsTotalPages, p + 1))}
                    className="h-[32px] cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] hover:bg-[#F6F8FB] disabled:opacity-50 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                  >
                    {t('identity:screens.IdentityUserDetailScreen.nextPage')}
                  </button>
                </div>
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
