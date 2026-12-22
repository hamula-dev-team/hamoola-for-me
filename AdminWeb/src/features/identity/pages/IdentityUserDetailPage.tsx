import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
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

  const [tab, setTab] = useState<'overview' | 'sessions' | 'terms'>('overview');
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
      <div className="rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-10 text-center text-[14px] font-semibold text-[#64748B]">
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
          className="inline-flex h-[40px] items-center gap-2 rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-semibold text-[#0F172A]"
        >
          <AppIcon name="arrowLeft" size="sm" className="rtl:rotate-180" />
          <span>{t('identity:screens.IdentityUserDetailScreen.backToDirectory')}</span>
        </button>
        <div className="rounded-[14px] border border-rose-200 bg-rose-50 p-6 text-[14px] font-semibold text-rose-700">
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
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/identity/users')}
            className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F8FAFC]"
            aria-label={t('identity:screens.IdentityUserDetailScreen.backToDirectory')}
          >
            <AppIcon name="arrowLeft" size="sm" className="rtl:rotate-180" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] font-extrabold text-[#0F172A]">{detail.fullName}</h1>
              <GlobalStatusBadge status={detail.globalStatus} />
            </div>
            <div dir="ltr" className="mt-0.5 text-[13px] font-semibold tabular-nums text-[#64748B]">
              {detail.customerCode} • {detail.countryCode} {detail.phoneNumber}
            </div>
          </div>
        </div>
      </div>

      {isPendingDeletion && (
        <div className="flex flex-col gap-3 rounded-[12px] border border-[#FED7AA] bg-[#FFF7ED] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-[14px] font-bold text-[#9A3412]">
            {t('identity:screens.IdentityUserDetailScreen.pendingDeletionBannerTitle')}
          </div>
          {canDeletion && (
            <button
              type="button"
              onClick={() => navigate('/identity/deletion-requests')}
              className="h-[40px] shrink-0 rounded-[10px] bg-[#EA580C] px-4 text-[13px] font-bold text-white hover:bg-[#C2410C]"
            >
              {t('identity:screens.IdentityUserDetailScreen.pendingDeletionBannerAction')}
            </button>
          )}
        </div>
      )}

      {isDeleted && (
        <div className="rounded-[12px] border border-[#CBD5E1] bg-[#F8FAFC] p-4 text-[14px] font-bold text-[#1E293B]">
          {t('identity:screens.IdentityUserDetailScreen.deletedBannerTitle')}
        </div>
      )}

      {!isDeleted && hasAutoLockout && (
        <div className="flex flex-col gap-3 rounded-[12px] border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-[14px] font-bold text-amber-900">
              {t('identity:screens.IdentityUserDetailScreen.autoLockBannerTitle', {
                count: detail.failedLoginAttempts,
              })}
            </div>
            {detail.lockedUntil && (
              <div className="mt-0.5 text-[12px] font-semibold text-amber-800">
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
              className="h-[40px] shrink-0 rounded-[10px] bg-amber-600 px-4 text-[13px] font-bold text-white hover:bg-amber-700"
            >
              {t('identity:screens.IdentityUserDetailScreen.resetLockoutBtn')}
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0]">
        <button
          type="button"
          onClick={() => setTab('overview')}
          className={`border-b-2 px-4 py-3 text-[14px] font-bold ${
            tab === 'overview' ? 'border-[#0B1E3D] text-[#0B1E3D]' : 'border-transparent text-[#64748B]'
          }`}
        >
          {t('identity:screens.IdentityUserDetailScreen.tabs.overview')}
        </button>
        <button
          type="button"
          onClick={() => setTab('sessions')}
          className={`border-b-2 px-4 py-3 text-[14px] font-bold ${
            tab === 'sessions' ? 'border-[#0B1E3D] text-[#0B1E3D]' : 'border-transparent text-[#64748B]'
          }`}
        >
          {t('identity:screens.IdentityUserDetailScreen.tabs.sessionsAndOtp')}
        </button>
        <button
          type="button"
          onClick={() => setTab('terms')}
          className={`border-b-2 px-4 py-3 text-[14px] font-bold ${
            tab === 'terms' ? 'border-[#0B1E3D] text-[#0B1E3D]' : 'border-transparent text-[#64748B]'
          }`}
        >
          {t('identity:screens.IdentityUserDetailScreen.tabs.termsAcceptances')}
        </button>
      </div>

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <div className="flex flex-col gap-3 border-b border-[#F1F5F9] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-[16px] font-bold text-[#0F172A]">
                {t('identity:screens.IdentityUserDetailScreen.profileCardTitle')}
              </h2>
              {!isDeleted && (
                <div className="flex flex-wrap gap-2">
                  {canLock && !isLocked && !isBanned && (
                    <button
                      type="button"
                      onClick={() => setConfirmModal({ kind: 'lock' })}
                      className="h-[40px] rounded-[10px] border border-amber-300 bg-amber-50 px-3.5 text-[13px] font-bold text-amber-800 hover:bg-amber-100"
                    >
                      {t('identity:screens.IdentityUserDetailScreen.actions.lockUser')}
                    </button>
                  )}
                  {canLock && isLocked && (
                    <button
                      type="button"
                      onClick={() => setConfirmModal({ kind: 'unlock' })}
                      className="h-[40px] rounded-[10px] border border-emerald-300 bg-emerald-50 px-3.5 text-[13px] font-bold text-emerald-800 hover:bg-emerald-100"
                    >
                      {t('identity:screens.IdentityUserDetailScreen.actions.unlockUser')}
                    </button>
                  )}
                  {canBan && !isBanned && (
                    <button
                      type="button"
                      onClick={() => setConfirmModal({ kind: 'ban' })}
                      className="h-[40px] rounded-[10px] bg-rose-600 px-3.5 text-[13px] font-bold text-white hover:bg-rose-700"
                    >
                      {t('identity:screens.IdentityUserDetailScreen.actions.banUser')}
                    </button>
                  )}
                  {isSuperAdmin && isBanned && (
                    <button
                      type="button"
                      onClick={() => setConfirmModal({ kind: 'unban' })}
                      className="h-[40px] rounded-[10px] bg-[#0B1E3D] px-3.5 text-[13px] font-bold text-white hover:bg-[#142F5C]"
                    >
                      {t('identity:screens.IdentityUserDetailScreen.actions.unbanUser')}
                    </button>
                  )}
                  {canChangePhone && (
                    <button
                      type="button"
                      onClick={() => setChangePhoneOpen(true)}
                      className="h-[40px] rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 text-[13px] font-bold text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      {t('identity:screens.IdentityUserDetailScreen.actions.changePhone')}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <div className="text-[12px] font-semibold text-[#64748B]">
                  {t('identity:screens.IdentityUserDetailScreen.fields.customerCode')}
                </div>
                <div dir="ltr" className="mt-1 text-[14px] font-bold tabular-nums text-[#0F172A]">
                  {detail.customerCode}
                </div>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#64748B]">
                  {t('identity:screens.IdentityUserDetailScreen.fields.phone')}
                </div>
                <div dir="ltr" className="mt-1 text-[14px] font-bold tabular-nums text-[#0F172A]">
                  {detail.countryCode} {detail.phoneNumber}
                </div>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#64748B]">
                  {t('identity:screens.IdentityUserDetailScreen.fields.primaryRole')}
                </div>
                <div className="mt-1 text-[14px] font-bold text-[#0F172A]">
                  {t(`identity:statuses.role.${detail.primaryRole}`, { defaultValue: detail.primaryRole })}
                </div>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#64748B]">
                  {t('identity:screens.IdentityUserDetailScreen.fields.primaryDevice')}
                </div>
                <div dir="ltr" className="mt-1 text-[13px] font-semibold text-[#0F172A]">
                  {detail.primaryDeviceId ?? t('identity:screens.IdentityUserDetailScreen.fields.notProvided')}
                </div>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#64748B]">
                  {t('identity:screens.IdentityUserDetailScreen.fields.email')}
                </div>
                <div dir="ltr" className="mt-1 text-[14px] font-medium text-[#0F172A]">
                  {detail.email ?? t('identity:screens.IdentityUserDetailScreen.fields.notProvided')}
                </div>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#64748B]">
                  {t('identity:screens.IdentityUserDetailScreen.fields.preferredLanguage')}
                </div>
                <div className="mt-1 inline-flex rounded-[8px] border border-[#CBD5E1] p-0.5">
                  <button
                    type="button"
                    disabled={isDeleted}
                    onClick={() => void handleSwitchLanguage('ar')}
                    className={`rounded-[6px] px-2.5 py-1 text-[12px] font-bold ${
                      detail.preferredLanguage === 'ar'
                        ? 'bg-[#0B1E3D] text-white'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {t('identity:screens.IdentityUserDetailScreen.actions.languageAr')}
                  </button>
                  <button
                    type="button"
                    disabled={isDeleted}
                    onClick={() => void handleSwitchLanguage('en')}
                    className={`rounded-[6px] px-2.5 py-1 text-[12px] font-bold ${
                      detail.preferredLanguage === 'en'
                        ? 'bg-[#0B1E3D] text-white'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {t('identity:screens.IdentityUserDetailScreen.actions.languageEn')}
                  </button>
                </div>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#64748B]">
                  {t('identity:screens.IdentityUserDetailScreen.fields.lastLogin')}
                </div>
                <div dir="ltr" className="mt-1 text-[13px] tabular-nums text-[#0F172A]">
                  {detail.lastLoginAt
                    ? new Date(detail.lastLoginAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')
                    : t('identity:screens.IdentityUserDetailScreen.fields.notProvided')}
                </div>
              </div>
              <div>
                <div className="text-[12px] font-semibold text-[#64748B]">
                  {t('identity:screens.IdentityUserDetailScreen.fields.createdAt')}
                </div>
                <div dir="ltr" className="mt-1 text-[13px] tabular-nums text-[#0F172A]">
                  {new Date(detail.createdAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <h2 className="mb-4 text-[16px] font-bold text-[#0F172A]">
              {t('identity:screens.IdentityUserDetailScreen.portalsCardTitle')}
            </h2>
            {detail.portalAccounts.length === 0 ? (
              <p className="text-[14px] text-[#64748B]">
                {t('identity:screens.IdentityUserDetailScreen.portalsEmpty')}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {detail.portalAccounts.map((acc) => (
                  <div
                    key={acc.accountId}
                    className="flex flex-col justify-between rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div dir="ltr" className="text-[15px] font-extrabold text-[#0F172A]">
                            {acc.portalCode}
                          </div>
                          <div dir="ltr" className="text-[12px] font-medium text-[#64748B]">
                            {acc.accountType}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <AccountStatusBadge status={acc.accountStatus} />
                          <VerificationStatusBadge status={acc.verificationStatus} />
                        </div>
                      </div>
                    </div>

                    {!isDeleted && (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-3">
                        {canSuspend && acc.accountStatus === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ kind: 'suspendPortal', accountId: acc.accountId })}
                            className="h-[36px] rounded-[8px] border border-amber-300 bg-amber-50 px-3 text-[12px] font-bold text-amber-800 hover:bg-amber-100"
                          >
                            {t('identity:screens.IdentityUserDetailScreen.portalActions.suspend')}
                          </button>
                        )}
                        {canSuspend && acc.accountStatus === 'SUSPENDED' && (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ kind: 'unsuspendPortal', accountId: acc.accountId })}
                            className="h-[36px] rounded-[8px] border border-emerald-300 bg-emerald-50 px-3 text-[12px] font-bold text-emerald-800 hover:bg-emerald-100"
                          >
                            {t('identity:screens.IdentityUserDetailScreen.portalActions.unsuspend')}
                          </button>
                        )}
                        {canRevoke && acc.accountStatus !== 'REVOKED' && (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ kind: 'revokePortal', accountId: acc.accountId })}
                            className="h-[36px] rounded-[8px] bg-rose-600 px-3 text-[12px] font-bold text-white hover:bg-rose-700"
                          >
                            {t('identity:screens.IdentityUserDetailScreen.portalActions.revoke')}
                          </button>
                        )}
                        {isSuperAdmin && acc.accountStatus === 'REVOKED' && (
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ kind: 'restorePortal', accountId: acc.accountId })}
                            className="h-[36px] rounded-[8px] bg-[#0B1E3D] px-3 text-[12px] font-bold text-white hover:bg-[#142F5C]"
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
      )}

      {tab === 'sessions' && (
        <div className="space-y-5">
          <div className="rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-[16px] font-bold text-[#0F172A]">
                  {t('identity:screens.IdentityUserDetailScreen.sessionsCardTitle')}
                </h2>
                <div className="inline-flex rounded-[10px] border border-[#CBD5E1] p-0.5">
                  {(['active', 'all', 'revoked'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSessionsFilter(f)}
                      className={`rounded-[8px] px-3 py-1.5 text-[12px] font-bold ${
                        sessionsFilter === f ? 'bg-[#0B1E3D] text-white' : 'text-[#64748B]'
                      }`}
                    >
                      {t(`identity:screens.IdentityUserDetailScreen.sessionFilters.${f}`)}
                    </button>
                  ))}
                </div>
              </div>
              {canSessions && !isDeleted && (
                <button
                  type="button"
                  onClick={() => setConfirmModal({ kind: 'revokeAllSessions' })}
                  className="h-[40px] rounded-[10px] bg-rose-600 px-4 text-[13px] font-bold text-white hover:bg-rose-700"
                >
                  {t('identity:screens.IdentityUserDetailScreen.revokeAllSessionsBtn')}
                </button>
              )}
            </div>

            {sessionsLoading ? (
              <div className="p-6 text-center text-[14px] text-[#64748B]">
                {t('identity:screens.IdentityUserDetailScreen.loading')}
              </div>
            ) : sessions.length === 0 ? (
              <p className="text-[14px] text-[#64748B]">
                {t('identity:screens.IdentityUserDetailScreen.sessionsEmpty')}
              </p>
            ) : (
              <div className="space-y-3">
                {sessions.map((s) => {
                  const isRevoked = s.revokedAt !== null;
                  const isExpired = !isRevoked && new Date(s.expiresAt).getTime() <= nowMs;
                  return (
                    <div
                      key={`${s.tokenFamilyId}-${s.createdAt}`}
                      className="flex flex-col gap-3 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span dir="ltr" className="text-[14px] font-bold text-[#0F172A]">
                            {s.clientPlatform} • {s.deviceId ?? '—'}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              s.isPrimaryDevice ? 'bg-[#0B1E3D] text-white' : 'bg-[#E2E8F0] text-[#334155]'
                            }`}
                          >
                            {s.isPrimaryDevice
                              ? t('identity:screens.IdentityUserDetailScreen.primaryDeviceBadge')
                              : t('identity:screens.IdentityUserDetailScreen.secondaryDeviceBadge')}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              isRevoked
                                ? 'bg-[#FFE4E6] text-[#BE123C]'
                                : isExpired
                                  ? 'bg-[#E2E8F0] text-[#475569]'
                                  : 'bg-[#DCFCE7] text-[#15803D]'
                            }`}
                          >
                            {isRevoked
                              ? t('identity:screens.IdentityUserDetailScreen.sessionRevokedBadge')
                              : isExpired
                                ? t('identity:screens.IdentityUserDetailScreen.sessionExpiredBadge')
                                : t('identity:screens.IdentityUserDetailScreen.sessionActiveBadge')}
                          </span>
                        </div>
                        <div dir="ltr" className="text-[12px] tabular-nums text-[#64748B]">
                          {s.portalCode} • IP: {s.clientIp ?? '—'} • {new Date(s.createdAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                        </div>
                      </div>
                      {canSessions && !isRevoked && !isExpired && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmModal({ kind: 'revokeSession', tokenFamilyId: s.tokenFamilyId })
                          }
                          className="h-[36px] shrink-0 rounded-[8px] border border-rose-300 bg-rose-50 px-3 text-[12px] font-bold text-rose-700 hover:bg-rose-100"
                        >
                          {t('identity:screens.IdentityUserDetailScreen.revokeSessionBtn')}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-[16px] font-bold text-[#0F172A]">
                {t('identity:screens.IdentityUserDetailScreen.otpCardTitle')}
              </h2>
              {canOtp && !isDeleted && (
                <button
                  type="button"
                  onClick={() => setConfirmModal({ kind: 'resetOtpRateLimit' })}
                  className="h-[40px] rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-4 text-[13px] font-bold text-[#0B1E3D] hover:bg-[#F8FAFC]"
                >
                  {t('identity:screens.IdentityUserDetailScreen.resetOtpRateLimitBtn')}
                </button>
              )}
            </div>

            {otpLoading ? (
              <div className="p-6 text-center text-[14px] text-[#64748B]">
                {t('identity:screens.IdentityUserDetailScreen.loading')}
              </div>
            ) : otpLogs.length === 0 ? (
              <p className="text-[14px] text-[#64748B]">
                {t('identity:screens.IdentityUserDetailScreen.otpEmpty')}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[#E2E8F0] text-start">
                  <thead className="bg-[#F8FAFC] text-[12px] font-bold text-[#475569]">
                    <tr>
                      <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.purpose')}</th>
                      <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.portal')}</th>
                      <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.phone')}</th>
                      <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.attempts')}</th>
                      <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.status')}</th>
                      <th className="px-3 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.otpColumns.createdAt')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-[13px]">
                    {otpLogs.map((log) => (
                      <tr key={log.otpId}>
                        <td className="px-3 py-3 font-semibold text-[#0F172A]">
                          {t(`identity:statuses.otpPurpose.${log.purpose}`, { defaultValue: log.purpose })}
                        </td>
                        <td dir="ltr" className="px-3 py-3 text-[#475569]">{log.portalCode}</td>
                        <td dir="ltr" className="px-3 py-3 tabular-nums text-[#475569]">
                          {log.countryCode} {log.phoneNumber}
                        </td>
                        <td dir="ltr" className="px-3 py-3 tabular-nums text-[#0F172A]">{log.attemptCount}</td>
                        <td className="px-3 py-3">
                          {log.consumedAt
                            ? t('identity:screens.IdentityUserDetailScreen.otpStatus.consumed')
                            : log.verifiedAt
                              ? t('identity:screens.IdentityUserDetailScreen.otpStatus.verified')
                              : t('identity:screens.IdentityUserDetailScreen.otpStatus.pending')}
                        </td>
                        <td dir="ltr" className="px-3 py-3 tabular-nums text-[#475569]">
                          {new Date(log.createdAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'terms' && (
        <div className="rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
          {termsLoading ? (
            <div className="p-6 text-center text-[14px] text-[#64748B]">
              {t('identity:screens.IdentityUserDetailScreen.loading')}
            </div>
          ) : termsAcceptances.length === 0 ? (
            <p className="text-[14px] text-[#64748B]">
              {t('identity:screens.IdentityUserDetailScreen.termsEmpty')}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#E2E8F0] text-start">
                <thead className="bg-[#F8FAFC] text-[12px] font-bold text-[#475569]">
                  <tr>
                    <th className="px-4 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.termsColumns.version')}</th>
                    <th className="px-4 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.termsColumns.title')}</th>
                    <th className="px-4 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.termsColumns.role')}</th>
                    <th className="px-4 py-3 text-start">{t('identity:screens.IdentityUserDetailScreen.termsColumns.acceptedAt')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-[14px]">
                  {termsAcceptances.map((item) => (
                    <tr key={`${item.versionCode}-${item.acceptedAt}`}>
                      <td className="px-4 py-3">
                        <span dir="ltr" className="font-bold text-[#0F172A]">{item.versionCode}</span>
                        {item.isVersionActive && (
                          <span className="ms-2 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                            {t('identity:screens.IdentityUserDetailScreen.termsActiveBadge')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[#0F172A]">
                        {locale === 'ar' ? item.titleAr : item.titleEn}
                      </td>
                      <td className="px-4 py-3 text-[#475569]">
                        {t(`identity:statuses.role.${item.targetRole}`, { defaultValue: item.targetRole })}
                      </td>
                      <td dir="ltr" className="px-4 py-3 tabular-nums text-[#475569]">
                        {new Date(item.acceptedAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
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
