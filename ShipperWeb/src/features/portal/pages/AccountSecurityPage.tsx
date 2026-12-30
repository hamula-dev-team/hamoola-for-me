import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  changePasswordApi,
  listMyDevicesApi,
  logoutOtherDevicesApi,
  promotePrimaryDeviceApi,
  removeTrustedDeviceApi,
  requestAccountDeletionApi,
  type UserTrustedDeviceDto,
} from '../../../shared/api/identityAuthApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer, useFocusRestore } from '../../../shared/keyboard/useEscapeLayer.ts';
import { shipperRealtimeBus } from '../../../shared/realtime/realtimeBus.ts';
import { useActiveWorkScope } from '../../../shared/session/sessionManager.ts';
import { useShipperSession } from '../../../shared/session/shipperSession.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import { ShipperShellLayout } from '../components/ShipperShellLayout.tsx';

type DeviceConfirmAction =
  | { kind: 'promote'; device: UserTrustedDeviceDto }
  | { kind: 'remove'; device: UserTrustedDeviceDto };

export function AccountSecurityPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const { refreshSession } = useShipperSession();
  const { showToast } = useToast();
  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const [tab, setTab] = useState<'sessions' | 'password' | 'deletion'>('sessions');

  // Trusted Devices state
  const [devices, setDevices] = useState<UserTrustedDeviceDto[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<DeviceConfirmAction | null>(null);
  const [actionPassword, setActionPassword] = useState('');
  const [actionSubmitting, setActionSubmitting] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  // Account deletion state
  const [deletionReason, setDeletionReason] = useState('');
  const [deletionPassword, setDeletionPassword] = useState('');
  const [deletionSubmitting, setDeletionSubmitting] = useState(false);

  const hasDirtyForm = Boolean(
    currentPassword || newPassword || confirmNewPassword || deletionPassword || deletionReason,
  );
  const hasUnsavedWork = Boolean(confirmAction) || hasDirtyForm;
  useActiveWorkScope(hasUnsavedWork, 'shipper-account-security', {
    warnOnUnload: hasDirtyForm,
  });

  const {
    activeError,
    showError,
    showApiError,
    clearError,
  } = useSequentialFormError<
    'currentPassword' | 'newPassword' | 'confirmNewPassword' | 'deletionPassword' | 'actionPassword'
  >();

  const loadDevices = useCallback(async (silent = false) => {
    if (!silent) {
      setDevicesLoading(true);
    }
    const res = await listMyDevicesApi(locale);
    if (res.ok && res.data) {
      setDevices(res.data);
    } else if (!silent) {
      showToast(
        res.message || (res.fallbackKey ? t(`common:${res.fallbackKey}`) : t('common:errors.unknown')),
        'error',
      );
    }
    if (!silent) {
      setDevicesLoading(false);
    }
  }, [locale, showToast, t]);

  useEffect(() => {
    let active = true;
    void listMyDevicesApi(locale).then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setDevices(res.data);
      }
      setDevicesLoading(false);
    });
    return () => {
      active = false;
    };
  }, [locale]);

  // Silent refresh on SignalR device events
  useEffect(() => {
    const unsubscribe = shipperRealtimeBus.subscribe((envelope) => {
      if (
        envelope.eventType === 'PrimaryDeviceChanged' ||
        envelope.eventType === 'DeviceUntrusted' ||
        envelope.eventType === 'SessionRevoked'
      ) {
        void loadDevices(true);
      }
    });
    return unsubscribe;
  }, [loadDevices]);

  // Close 3-dots menu on outside click
  useEffect(() => {
    if (!openMenuId) return;
    const closeMenu = () => setOpenMenuId(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, [openMenuId]);

  useEscapeLayer({
    active: Boolean(confirmAction),
    canDismiss: !actionSubmitting,
    onDismiss: () => {
      setConfirmAction(null);
      setActionPassword('');
      clearError();
    },
  });
  useFocusRestore(Boolean(confirmAction));

  const handleLogoutOtherDevices = async () => {
    const res = await logoutOtherDevicesApi(locale);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      await loadDevices(true);
    } else {
      showToast(
        res.message || (res.fallbackKey ? t(`common:${res.fallbackKey}`) : t('common:errors.unknown')),
        'error',
      );
    }
  };

  const handleConfirmDeviceAction = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirmAction || actionSubmitting) return;
    if (!actionPassword.trim()) {
      showError('actionPassword', 'validation.password.required');
      return;
    }

    setActionSubmitting(true);
    const res =
      confirmAction.kind === 'promote'
        ? await promotePrimaryDeviceApi(
            confirmAction.device.deviceRecordId,
            actionPassword,
            locale,
          )
        : await removeTrustedDeviceApi(
            confirmAction.device.deviceRecordId,
            actionPassword,
            locale,
          );
    setActionSubmitting(false);

    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      setConfirmAction(null);
      setActionPassword('');
      clearError();
      await loadDevices(true);
    } else {
      showApiError('actionPassword', res.message, res.fallbackKey);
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
        t('auth:screens.AccountSecurityScreen.changePassword.mismatchError'),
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
      await loadDevices(true);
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

  const hasOtherActiveDevices = devices.some(
    (d) => !d.isCurrentDevice && d.hasActiveSession,
  );

  return (
    <ShipperShellLayout>
      <div className="space-y-6">
        <header>
          <h1 className="text-[22px] font-extrabold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('auth:screens.AccountSecurityScreen.title')}
          </h1>
          <p className="mt-1 text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            {t('auth:screens.AccountSecurityScreen.subtitle')}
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
              className={`cursor-pointer border-b-2 px-4 py-3 text-[14px] font-bold transition-colors ${
                tab === key
                  ? 'border-[#0F4C81] text-[#0F4C81] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8]'
              }`}
            >
              {t(`auth:screens.AccountSecurityScreen.tabs.${key}`)}
            </button>
          ))}
        </div>

        {tab === 'sessions' && (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs dark:border-[#293548] dark:bg-[#131C31]">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('auth:screens.AccountSecurityScreen.sessions.title')}
                </h2>
                <p className="mt-0.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                  {t('auth:screens.AccountSecurityScreen.sessions.subtitle')}
                </p>
              </div>
              {hasOtherActiveDevices && (
                <button
                  type="button"
                  onClick={() => void handleLogoutOtherDevices()}
                  className="h-10 cursor-pointer rounded-xl bg-rose-600 px-3.5 text-[13px] font-bold text-white transition-colors hover:bg-rose-700"
                >
                  {t('auth:screens.AccountSecurityScreen.sessions.revokeOthersBtn')}
                </button>
              )}
            </div>

            {devicesLoading ? (
              <div className="p-6 text-center text-[14px] text-[#64748B]">
                {t('auth:screens.AccountSecurityScreen.sessions.loading')}
              </div>
            ) : devices.length === 0 ? (
              <p className="text-[14px] text-[#64748B]">
                {t('auth:screens.AccountSecurityScreen.sessions.empty')}
              </p>
            ) : (
              <div className="space-y-3">
                {devices.map((device) => {
                  const metaParts = [device.osName, device.deviceModel, device.clientPlatform]
                    .filter((part): part is string => Boolean(part && part.trim()))
                    .filter((part, idx, arr) => arr.indexOf(part) === idx);
                  const menuOpen = openMenuId === device.deviceRecordId;

                  return (
                    <div
                      key={device.deviceRecordId}
                      className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#293548] dark:bg-[#1E293B]"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                            {device.deviceName}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              device.isPrimary
                                ? 'bg-[#0F4C81] text-white'
                                : 'bg-[#E2E8F0] text-[#334155] dark:bg-[#334155] dark:text-[#E2E8F0]'
                            }`}
                          >
                            {device.isPrimary
                              ? t('auth:screens.AccountSecurityScreen.sessions.primaryBadge')
                              : t('auth:screens.AccountSecurityScreen.sessions.secondaryBadge')}
                          </span>
                          {device.isCurrentDevice && (
                            <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D] dark:bg-[#14532D]/50 dark:text-[#4ADE80]">
                              {t('auth:screens.AccountSecurityScreen.sessions.currentBadge')}
                            </span>
                          )}
                          {device.hasActiveSession && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-[11px] font-bold text-[#0369A1] dark:bg-[#0C4A6E]/50 dark:text-[#38BDF8]">
                              <span className="h-1.5 w-1.5 rounded-full bg-current" />
                              {t('auth:screens.AccountSecurityScreen.sessions.activeSessionBadge')}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                          {metaParts.length > 0 && (
                            <span>{metaParts.join(' • ')}</span>
                          )}
                          <span dir="ltr" className="tabular-nums">
                            {t('auth:screens.AccountSecurityScreen.sessions.lastLoginLabel')}{' '}
                            {new Date(device.lastLoginAt).toLocaleString(
                              locale === 'ar' ? 'ar-YE' : 'en-GB',
                            )}
                          </span>
                        </div>
                      </div>

                      {!device.isPrimary && (
                        <div
                          className="relative self-end sm:self-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            aria-haspopup="menu"
                            aria-expanded={menuOpen}
                            aria-label={t('auth:screens.AccountSecurityScreen.sessions.actionsMenuAria')}
                            onClick={() =>
                              setOpenMenuId(menuOpen ? null : device.deviceRecordId)
                            }
                            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#334155]"
                          >
                            <AppIcon name="moreDots" size="sm" />
                          </button>

                          {menuOpen && (
                            <div
                              role="menu"
                              className="absolute end-0 top-10 z-20 min-w-[190px] rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg dark:border-[#293548] dark:bg-[#131C31]"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  clearError();
                                  setActionPassword('');
                                  setConfirmAction({ kind: 'promote', device });
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-start text-[13px] font-semibold text-[#0F172A] hover:bg-[#F1F5F9] dark:text-[#F1F5F9] dark:hover:bg-[#1E293B]"
                              >
                                <AppIcon name="shieldCheck" size="xs" className="text-[#0F4C81] dark:text-[#60A5FA]" />
                                <span>
                                  {t('auth:screens.AccountSecurityScreen.sessions.promoteAction')}
                                </span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  clearError();
                                  setActionPassword('');
                                  setConfirmAction({ kind: 'remove', device });
                                }}
                                className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-start text-[13px] font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                              >
                                <AppIcon name="close" size="xs" />
                                <span>
                                  {t('auth:screens.AccountSecurityScreen.sessions.removeAction')}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'password' && (
          <form
            onSubmit={handleChangePassword}
            noValidate
            className="max-w-lg space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs dark:border-[#293548] dark:bg-[#131C31]"
          >
            <div>
              <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('auth:screens.AccountSecurityScreen.changePassword.title')}
              </h2>
              <p className="mt-0.5 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {t('auth:screens.AccountSecurityScreen.changePassword.subtitle')}
              </p>
            </div>

            <div data-field-id="currentPassword">
              <label className="mb-1.5 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('auth:screens.AccountSecurityScreen.changePassword.currentPasswordLabel')}
              </label>
              <input
                type="password"
                value={currentPassword}
                onFocus={clearError}
                onChange={(e) => {
                  clearError();
                  setCurrentPassword(e.target.value);
                }}
                className={`h-11 w-full rounded-xl border px-3 text-[14px] focus:outline-none dark:bg-[#1E293B] dark:text-[#F1F5F9] ${
                  activeError?.field === 'currentPassword'
                    ? 'border-rose-600'
                    : 'border-[#CBD5E1] focus:border-[#0F4C81] dark:border-[#334155]'
                }`}
              />
            </div>

            <div data-field-id="newPassword">
              <label className="mb-1.5 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('auth:screens.AccountSecurityScreen.changePassword.newPasswordLabel')}
              </label>
              <input
                type="password"
                value={newPassword}
                onFocus={clearError}
                onChange={(e) => {
                  clearError();
                  setNewPassword(e.target.value);
                }}
                className={`h-11 w-full rounded-xl border px-3 text-[14px] focus:outline-none dark:bg-[#1E293B] dark:text-[#F1F5F9] ${
                  activeError?.field === 'newPassword'
                    ? 'border-rose-600'
                    : 'border-[#CBD5E1] focus:border-[#0F4C81] dark:border-[#334155]'
                }`}
              />
            </div>

            <div data-field-id="confirmNewPassword">
              <label className="mb-1.5 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('auth:screens.AccountSecurityScreen.changePassword.confirmPasswordLabel')}
              </label>
              <input
                type="password"
                value={confirmNewPassword}
                onFocus={clearError}
                onChange={(e) => {
                  clearError();
                  setConfirmNewPassword(e.target.value);
                }}
                className={`h-11 w-full rounded-xl border px-3 text-[14px] focus:outline-none dark:bg-[#1E293B] dark:text-[#F1F5F9] ${
                  activeError?.field === 'confirmNewPassword'
                    ? 'border-rose-600'
                    : 'border-[#CBD5E1] focus:border-[#0F4C81] dark:border-[#334155]'
                }`}
              />
            </div>

            <button
              type="submit"
              disabled={passwordSubmitting}
              className="h-11 cursor-pointer rounded-xl bg-[#0F4C81] px-5 text-[14px] font-bold text-white hover:bg-[#0D3F6B] disabled:opacity-60"
            >
              {passwordSubmitting
                ? t('auth:screens.AccountSecurityScreen.changePassword.submittingBtn')
                : t('auth:screens.AccountSecurityScreen.changePassword.submitBtn')}
            </button>
          </form>
        )}

        {tab === 'deletion' && (
          <form
            onSubmit={handleRequestDeletion}
            noValidate
            className="max-w-lg space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs dark:border-[#293548] dark:bg-[#131C31]"
          >
            <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('auth:screens.AccountSecurityScreen.deletion.title')}
            </h2>
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-300">
              {t('auth:screens.AccountSecurityScreen.deletion.warning')}
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('auth:screens.AccountSecurityScreen.deletion.reasonLabel')}
              </label>
              <textarea
                rows={3}
                value={deletionReason}
                onChange={(e) => setDeletionReason(e.target.value)}
                placeholder={t('auth:screens.AccountSecurityScreen.deletion.reasonPlaceholder')}
                className="w-full rounded-xl border border-[#CBD5E1] p-3 text-[14px] focus:border-[#0F4C81] focus:outline-none dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
              />
            </div>

            <div data-field-id="deletionPassword">
              <label className="mb-1.5 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('auth:screens.AccountSecurityScreen.deletion.passwordLabel')}
              </label>
              <input
                type="password"
                value={deletionPassword}
                onFocus={clearError}
                onChange={(e) => {
                  clearError();
                  setDeletionPassword(e.target.value);
                }}
                className={`h-11 w-full rounded-xl border px-3 text-[14px] focus:outline-none dark:bg-[#1E293B] dark:text-[#F1F5F9] ${
                  activeError?.field === 'deletionPassword'
                    ? 'border-rose-600'
                    : 'border-[#CBD5E1] focus:border-[#0F4C81] dark:border-[#334155]'
                }`}
              />
            </div>

            <button
              type="submit"
              disabled={deletionSubmitting}
              className="h-11 cursor-pointer rounded-xl bg-rose-600 px-5 text-[14px] font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {deletionSubmitting
                ? t('auth:screens.AccountSecurityScreen.deletion.submittingBtn')
                : t('auth:screens.AccountSecurityScreen.deletion.submitBtn')}
            </button>
          </form>
        )}
      </div>

      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <form
            onSubmit={handleConfirmDeviceAction}
            noValidate
            className="w-full max-w-md space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl dark:border-[#293548] dark:bg-[#131C31]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {confirmAction.kind === 'promote'
                  ? t('auth:screens.AccountSecurityScreen.sessions.promoteModalTitle')
                  : t('auth:screens.AccountSecurityScreen.sessions.removeModalTitle')}
              </h3>
              <button
                type="button"
                disabled={actionSubmitting}
                onClick={() => {
                  setConfirmAction(null);
                  setActionPassword('');
                  clearError();
                }}
                className="cursor-pointer rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9]"
                aria-label={t('common:actions.close')}
              >
                <AppIcon name="close" size="sm" />
              </button>
            </div>
            <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
              {confirmAction.kind === 'promote'
                ? t('auth:screens.AccountSecurityScreen.sessions.promoteModalSubtitle', {
                    deviceName: confirmAction.device.deviceName,
                  })
                : t('auth:screens.AccountSecurityScreen.sessions.removeModalSubtitle', {
                    deviceName: confirmAction.device.deviceName,
                  })}
            </p>
            <div data-field-id="actionPassword">
              <label className="mb-1.5 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('auth:screens.AccountSecurityScreen.sessions.currentPasswordLabel')}
              </label>
              <input
                type="password"
                autoFocus
                value={actionPassword}
                onFocus={clearError}
                onChange={(e) => {
                  clearError();
                  setActionPassword(e.target.value);
                }}
                className={`h-11 w-full rounded-xl border px-3 text-[14px] focus:outline-none dark:bg-[#1E293B] dark:text-[#F1F5F9] ${
                  activeError?.field === 'actionPassword'
                    ? 'border-rose-600'
                    : 'border-[#CBD5E1] focus:border-[#0F4C81] dark:border-[#334155]'
                }`}
              />
              {activeError?.field === 'actionPassword' && (
                <p role="alert" className="mt-1.5 text-[12px] font-semibold text-rose-600">
                  {activeError.directMessage ||
                    (activeError.messageKey ? t(`common:${activeError.messageKey}`) : '')}
                </p>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={actionSubmitting}
                onClick={() => {
                  setConfirmAction(null);
                  setActionPassword('');
                  clearError();
                }}
                className="h-10 cursor-pointer rounded-xl border border-[#CBD5E1] px-4 text-[13px] font-bold text-[#475569] disabled:opacity-50"
              >
                {t('auth:screens.AccountSecurityScreen.sessions.cancelBtn')}
              </button>
              <button
                type="submit"
                disabled={actionSubmitting}
                className={`h-10 cursor-pointer rounded-xl px-4 text-[13px] font-bold text-white disabled:opacity-60 ${
                  confirmAction.kind === 'remove'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-[#0F4C81] hover:bg-[#0D3F6B]'
                }`}
              >
                {confirmAction.kind === 'remove'
                  ? t('auth:screens.AccountSecurityScreen.sessions.removeConfirmBtn')
                  : t('auth:screens.AccountSecurityScreen.sessions.confirmBtn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </ShipperShellLayout>
  );
}
