import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { getOrCreatePartnerDeviceId } from '../../../shared/api/httpClient.ts';
import {
  changePasswordApi,
  listMySessionsApi,
  requestAccountDeletionApi,
  revokeAllOtherSessionsApi,
  revokeMySessionApi,
  setPrimaryDeviceApi,
  type UserSessionItemPayload,
} from '../../../shared/api/identityAuthApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { useActiveWorkScope } from '../../../shared/session/sessionManager.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

export function AccountSecurityPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const { refreshSession } = usePartnerSession();
  const { showToast } = useToast();
  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const [tab, setTab] = useState<'sessions' | 'password' | 'deletion'>('sessions');
  const [sessions, setSessions] = useState<UserSessionItemPayload[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  const [promoteOpen, setPromoteOpen] = useState(false);
  const [promotePassword, setPromotePassword] = useState('');
  const [promoteSubmitting, setPromoteSubmitting] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  const [deletionReason, setDeletionReason] = useState('');
  const [deletionPassword, setDeletionPassword] = useState('');
  const [deletionSubmitting, setDeletionSubmitting] = useState(false);

  const hasUnsavedWork =
    promoteOpen ||
    Boolean(currentPassword || newPassword || confirmNewPassword || deletionPassword || deletionReason);
  useActiveWorkScope(hasUnsavedWork, 'partner-account-security');

  const { activeError, showError, showApiError, clearError, dismissFieldError } =
    useSequentialFormError<
      'currentPassword' | 'newPassword' | 'confirmNewPassword' | 'deletionPassword' | 'promotePassword'
    >();

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    const res = await listMySessionsApi(locale);
    if (res.ok && res.data) {
      setSessions(res.data);
    } else {
      showToast(
        res.message || (res.fallbackKey ? t(`common:${res.fallbackKey}`) : t('common:errors.unknown')),
        'error',
      );
    }
    setSessionsLoading(false);
  }, [locale, showToast, t]);

  useEffect(() => {
    let active = true;
    void listMySessionsApi(locale).then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setSessions(res.data);
      }
      setSessionsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [locale]);

  useEffect(() => {
    if (!promoteOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPromoteOpen(false);
        clearError();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [promoteOpen, clearError]);

  const handleRevokeSession = async (tokenFamilyId: string) => {
    const res = await revokeMySessionApi(tokenFamilyId, locale);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      await loadSessions();
    } else {
      showToast(
        res.message || (res.fallbackKey ? t(`common:${res.fallbackKey}`) : t('common:errors.unknown')),
        'error',
      );
    }
  };

  const handleRevokeOthers = async () => {
    const res = await revokeAllOtherSessionsApi(locale);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      await loadSessions();
    } else {
      showToast(
        res.message || (res.fallbackKey ? t(`common:${res.fallbackKey}`) : t('common:errors.unknown')),
        'error',
      );
    }
  };

  const handlePromotePrimary = async (e: FormEvent) => {
    e.preventDefault();
    if (!promotePassword.trim()) {
      showError('promotePassword', 'validation.password.required');
      return;
    }
    setPromoteSubmitting(true);
    const res = await setPrimaryDeviceApi(promotePassword, getOrCreatePartnerDeviceId(), locale);
    setPromoteSubmitting(false);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      setPromoteOpen(false);
      setPromotePassword('');
      await loadSessions();
    } else {
      showApiError('promotePassword', res.message, res.fallbackKey);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      showError('currentPassword', 'validation.password.required');
      return;
    }
    if (!newPassword) {
      showError('newPassword', 'validation.password.required');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showApiError(
        'confirmNewPassword',
        t('auth:screens.AccountSecurityPage.changePassword.mismatchError'),
      );
      return;
    }

    setPasswordSubmitting(true);
    const res = await changePasswordApi(currentPassword, newPassword, confirmNewPassword, locale);
    setPasswordSubmitting(false);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      await loadSessions();
    } else {
      showApiError('currentPassword', res.message, res.fallbackKey);
    }
  };

  const handleRequestDeletion = async (e: FormEvent) => {
    e.preventDefault();
    if (!deletionPassword) {
      showError('deletionPassword', 'validation.password.required');
      return;
    }
    setDeletionSubmitting(true);
    const res = await requestAccountDeletionApi(
      deletionPassword,
      deletionReason.trim() || null,
      locale,
    );
    setDeletionSubmitting(false);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      await refreshSession();
      navigate('/account/pending-deletion', { replace: true });
    } else {
      showApiError('deletionPassword', res.message, res.fallbackKey);
    }
  };

  const currentIsPrimary = sessions.some((s) => s.isCurrentSession && s.isPrimaryDevice);

  return (
    <PartnerShellLayout>
      <div className="space-y-6">
        <header>
          <h1 className="text-[22px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('auth:screens.AccountSecurityPage.title')}
          </h1>
          <p className="mt-1 text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('auth:screens.AccountSecurityPage.subtitle')}
          </p>
        </header>

        <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] dark:border-[#293548]">
          {(['sessions', 'password', 'deletion'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                clearError();
                setTab(key);
              }}
              className={`border-b-2 px-4 py-3 text-[14px] font-bold transition-colors ${
                tab === key
                  ? 'border-[#0F4C81] text-[#0F4C81] dark:border-[#38BDF8] dark:text-[#38BDF8]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8]'
              }`}
            >
              {t(`auth:screens.AccountSecurityPage.tabs.${key}`)}
            </button>
          ))}
        </div>

        {tab === 'sessions' && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('auth:screens.AccountSecurityPage.sessions.title')}
                </h2>
                <p className="mt-0.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('auth:screens.AccountSecurityPage.sessions.subtitle')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!currentIsPrimary && sessions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPromoteOpen(true)}
                    className="h-10 rounded-xl border border-[#0F4C81] px-3.5 text-[13px] font-bold text-[#0F4C81] hover:bg-[#EFF6FF] dark:border-[#38BDF8] dark:text-[#38BDF8]"
                  >
                    {t('auth:screens.AccountSecurityPage.sessions.promoteBtn')}
                  </button>
                )}
                {sessions.some((s) => !s.isPrimaryDevice && !s.isCurrentSession) && (
                  <button
                    type="button"
                    onClick={() => void handleRevokeOthers()}
                    className="h-10 rounded-xl bg-rose-600 px-3.5 text-[13px] font-bold text-white hover:bg-rose-700"
                  >
                    {t('auth:screens.AccountSecurityPage.sessions.revokeOthersBtn')}
                  </button>
                )}
              </div>
            </div>

            {sessionsLoading ? (
              <div className="p-6 text-center text-[14px] text-[#64748B]">
                {t('auth:screens.AccountSecurityPage.sessions.loading')}
              </div>
            ) : sessions.length === 0 ? (
              <p className="text-[14px] text-[#64748B]">
                {t('auth:screens.AccountSecurityPage.sessions.empty')}
              </p>
            ) : (
              <div className="space-y-3">
                {sessions.map((s) => (
                  <div
                    key={s.tokenFamilyId}
                    className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#293548] dark:bg-[#1E293B]"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <AppIcon
                          name={s.clientPlatform.toLowerCase().includes('mobile') ? 'smartphone' : 'laptop'}
                          size="sm"
                          className="text-[#0F4C81] dark:text-[#38BDF8]"
                        />
                        <span dir="ltr" className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                          {s.clientPlatform} • {s.deviceId ?? '—'}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            s.isPrimaryDevice
                              ? 'bg-[#0F4C81] text-white'
                              : 'bg-[#E2E8F0] text-[#334155] dark:bg-[#334155] dark:text-[#E2E8F0]'
                          }`}
                        >
                          {s.isPrimaryDevice
                            ? t('auth:screens.AccountSecurityPage.sessions.primaryBadge')
                            : t('auth:screens.AccountSecurityPage.sessions.secondaryBadge')}
                        </span>
                        {s.isCurrentSession && (
                          <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D]">
                            {t('auth:screens.AccountSecurityPage.sessions.currentBadge')}
                          </span>
                        )}
                      </div>
                      <div dir="ltr" className="text-[12px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                        IP: {s.clientIp ?? '—'} •{' '}
                        {new Date(s.createdAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                      </div>
                    </div>

                    {!s.isPrimaryDevice && (
                      <button
                        type="button"
                        onClick={() => void handleRevokeSession(s.tokenFamilyId)}
                        className="h-9 shrink-0 rounded-lg border border-rose-300 bg-rose-50 px-3 text-[12px] font-bold text-rose-700 hover:bg-rose-100"
                      >
                        {t('auth:screens.AccountSecurityPage.sessions.revokeBtn')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'password' && (
          <form
            onSubmit={(e) => void handleChangePassword(e)}
            className="max-w-lg space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs dark:border-[#293548] dark:bg-[#131C31]"
          >
            <div>
              <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('auth:screens.AccountSecurityPage.changePassword.title')}
              </h2>
              <p className="mt-0.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('auth:screens.AccountSecurityPage.changePassword.subtitle')}
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold">
                {t('auth:screens.AccountSecurityPage.changePassword.currentLabel')}
              </label>
              <input
                type="password"
                value={currentPassword}
                onFocus={() => dismissFieldError('currentPassword')}
                onChange={(e) => {
                  dismissFieldError('currentPassword');
                  setCurrentPassword(e.target.value);
                }}
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] outline-none focus:border-[#0F4C81] dark:border-[#334155] dark:bg-[#0B1120]"
              />
              {activeError?.field === 'currentPassword' && (
                <p className="mt-1 text-[12px] font-bold text-rose-600">{activeError.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold">
                {t('auth:screens.AccountSecurityPage.changePassword.newLabel')}
              </label>
              <input
                type="password"
                value={newPassword}
                onFocus={() => dismissFieldError('newPassword')}
                onChange={(e) => {
                  dismissFieldError('newPassword');
                  setNewPassword(e.target.value);
                }}
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] outline-none focus:border-[#0F4C81] dark:border-[#334155] dark:bg-[#0B1120]"
              />
              {activeError?.field === 'newPassword' && (
                <p className="mt-1 text-[12px] font-bold text-rose-600">{activeError.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold">
                {t('auth:screens.AccountSecurityPage.changePassword.confirmLabel')}
              </label>
              <input
                type="password"
                value={confirmNewPassword}
                onFocus={() => dismissFieldError('confirmNewPassword')}
                onChange={(e) => {
                  dismissFieldError('confirmNewPassword');
                  setConfirmNewPassword(e.target.value);
                }}
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] outline-none focus:border-[#0F4C81] dark:border-[#334155] dark:bg-[#0B1120]"
              />
              {activeError?.field === 'confirmNewPassword' && (
                <p className="mt-1 text-[12px] font-bold text-rose-600">{activeError.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={passwordSubmitting}
              className="h-11 rounded-xl bg-[#0F4C81] px-6 text-[14px] font-bold text-white hover:bg-[#0B3B64] disabled:opacity-60"
            >
              {t('auth:screens.AccountSecurityPage.changePassword.submitBtn')}
            </button>
          </form>
        )}

        {tab === 'deletion' && (
          <form
            onSubmit={(e) => void handleRequestDeletion(e)}
            className="max-w-lg space-y-4 rounded-2xl border border-rose-200 bg-white p-6 shadow-2xs dark:border-rose-900/50 dark:bg-[#131C31]"
          >
            <div>
              <h2 className="text-[16px] font-bold text-rose-700 dark:text-rose-400">
                {t('auth:screens.AccountSecurityPage.deletion.title')}
              </h2>
              <p className="mt-0.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('auth:screens.AccountSecurityPage.deletion.subtitle')}
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold">
                {t('auth:screens.AccountSecurityPage.deletion.reasonLabel')}
              </label>
              <textarea
                rows={3}
                value={deletionReason}
                placeholder={t('auth:screens.AccountSecurityPage.deletion.reasonPlaceholder')}
                onChange={(e) => setDeletionReason(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-white p-3 text-[13px] outline-none focus:border-[#0F4C81] dark:border-[#334155] dark:bg-[#0B1120]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold">
                {t('auth:screens.AccountSecurityPage.deletion.passwordLabel')}
              </label>
              <input
                type="password"
                value={deletionPassword}
                onFocus={() => dismissFieldError('deletionPassword')}
                onChange={(e) => {
                  dismissFieldError('deletionPassword');
                  setDeletionPassword(e.target.value);
                }}
                className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] outline-none focus:border-rose-500 dark:border-[#334155] dark:bg-[#0B1120]"
              />
              {activeError?.field === 'deletionPassword' && (
                <p className="mt-1 text-[12px] font-bold text-rose-600">{activeError.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={deletionSubmitting}
              className="h-11 rounded-xl bg-rose-600 px-6 text-[14px] font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {t('auth:screens.AccountSecurityPage.deletion.submitBtn')}
            </button>
          </form>
        )}
      </div>

      {promoteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl dark:border-[#293548] dark:bg-[#131C31]"
          >
            <h3 className="text-[17px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('auth:screens.AccountSecurityPage.sessions.promoteTitle')}
            </h3>
            <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              {t('auth:screens.AccountSecurityPage.sessions.promoteSubtitle')}
            </p>

            <form onSubmit={(e) => void handlePromotePrimary(e)} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-bold">
                  {t('auth:screens.AccountSecurityPage.sessions.promotePasswordLabel')}
                </label>
                <input
                  type="password"
                  value={promotePassword}
                  onFocus={() => dismissFieldError('promotePassword')}
                  onChange={(e) => {
                    dismissFieldError('promotePassword');
                    setPromotePassword(e.target.value);
                  }}
                  className="h-11 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[14px] outline-none focus:border-[#0F4C81] dark:border-[#334155] dark:bg-[#0B1120]"
                />
                {activeError?.field === 'promotePassword' && (
                  <p className="mt-1 text-[12px] font-bold text-rose-600">{activeError.message}</p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPromoteOpen(false);
                    clearError();
                  }}
                  className="h-10 rounded-xl border border-[#E2E8F0] px-4 text-[13px] font-bold dark:border-[#293548]"
                >
                  {t('common:actions.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={promoteSubmitting}
                  className="h-10 rounded-xl bg-[#0F4C81] px-5 text-[13px] font-bold text-white hover:bg-[#0B3B64] disabled:opacity-60"
                >
                  {t('common:actions.confirm')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PartnerShellLayout>
  );
}
