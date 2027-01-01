import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  changePasswordApi,
  listTrustedDevicesApi,
  logoutOtherDevicesApi,
  promotePrimaryDeviceApi,
  removeTrustedDeviceApi,
  requestAccountDeletionApi,
  type UserTrustedDeviceDto,
} from '../../../shared/api/identityAuthApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import { subscribePartnerSystemEvents } from '../../../shared/realtime/realtimeBus.ts';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { useActiveWorkScope } from '../../../shared/session/sessionManager.ts';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import { PartnerShellLayout } from '../components/PartnerShellLayout.tsx';

type DevicePasswordModalState =
  | { mode: 'promote'; device: UserTrustedDeviceDto }
  | { mode: 'remove'; device: UserTrustedDeviceDto }
  | null;

export function AccountSecurityPage() {
  const { t, i18n } = useTranslation(['auth', 'common']);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshSession } = usePartnerSession();
  const { showToast } = useToast();
  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const initialTabParam = searchParams.get('tab');
  const [tab, setTab] = useState<'sessions' | 'password' | 'deletion'>(
    initialTabParam === 'password' || initialTabParam === 'deletion'
      ? initialTabParam
      : 'sessions',
  );
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showDeletionPassword, setShowDeletionPassword] = useState(false);
  const [devices, setDevices] = useState<UserTrustedDeviceDto[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [openMenuDeviceId, setOpenMenuDeviceId] = useState<string | null>(null);
  const [logoutOthersSubmitting, setLogoutOthersSubmitting] = useState(false);

  const [deviceModal, setDeviceModal] = useState<DevicePasswordModalState>(null);
  const [deviceModalPassword, setDeviceModalPassword] = useState('');
  const [deviceModalSubmitting, setDeviceModalSubmitting] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  const [deletionReason, setDeletionReason] = useState('');
  const [deletionPassword, setDeletionPassword] = useState('');
  const [deletionSubmitting, setDeletionSubmitting] = useState(false);

  const hasUnsavedWork =
    Boolean(deviceModal) ||
    Boolean(
      currentPassword ||
        newPassword ||
        confirmNewPassword ||
        deletionPassword ||
        deletionReason,
    );
  useActiveWorkScope(hasUnsavedWork, 'partner-account-security');

  const { activeError, showError, showApiError, clearError, dismissFieldError } =
    useSequentialFormError<
      | 'currentPassword'
      | 'newPassword'
      | 'confirmNewPassword'
      | 'deletionPassword'
      | 'deviceModalPassword'
    >();

  useEscapeLayer({
    active: Boolean(deviceModal),
    canDismiss: !deviceModalSubmitting,
    onDismiss: () => {
      setDeviceModal(null);
      setDeviceModalPassword('');
      clearError();
    },
  });

  useEscapeLayer({
    active: Boolean(openMenuDeviceId) && !deviceModal,
    canDismiss: true,
    onDismiss: () => setOpenMenuDeviceId(null),
  });

  const loadDevices = useCallback(
    async (silent = false) => {
      if (!silent) {
        setDevicesLoading(true);
      }
      const res = await listTrustedDevicesApi(locale);
      if (res.ok && res.data) {
        setDevices(res.data);
      } else if (!silent) {
        showToast(
          res.message ||
            (res.fallbackKey
              ? t(`common:${res.fallbackKey}`)
              : t('common:errors.unknown')),
          'error',
        );
      }
      if (!silent) {
        setDevicesLoading(false);
      }
    },
    [locale, showToast, t],
  );

  useEffect(() => {
    let active = true;
    void listTrustedDevicesApi(locale).then((res) => {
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
    const unsubscribe = subscribePartnerSystemEvents((envelope) => {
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
    if (!openMenuDeviceId) return;
    const handleOutsideClick = () => setOpenMenuDeviceId(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, [openMenuDeviceId]);

  const handleLogoutOthers = async () => {
    setLogoutOthersSubmitting(true);
    const res = await logoutOtherDevicesApi(locale);
    setLogoutOthersSubmitting(false);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      await loadDevices(true);
    } else {
      showToast(
        res.message ||
          (res.fallbackKey
            ? t(`common:${res.fallbackKey}`)
            : t('common:errors.unknown')),
        'error',
      );
    }
  };

  const handleDeviceModalSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!deviceModal) return;
    if (!deviceModalPassword.trim()) {
      showError('deviceModalPassword', 'validation.password.required');
      return;
    }

    setDeviceModalSubmitting(true);
    const res =
      deviceModal.mode === 'promote'
        ? await promotePrimaryDeviceApi(
            deviceModal.device.deviceRecordId,
            deviceModalPassword,
            locale,
          )
        : await removeTrustedDeviceApi(
            deviceModal.device.deviceRecordId,
            deviceModalPassword,
            locale,
          );
    setDeviceModalSubmitting(false);

    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      setDeviceModal(null);
      setDeviceModalPassword('');
      clearError();
      await loadDevices(true);
    } else {
      showApiError('deviceModalPassword', res.message, res.fallbackKey);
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
    const res = await changePasswordApi(
      currentPassword,
      newPassword,
      confirmNewPassword,
      locale,
    );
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

  const hasOtherActiveSessions = devices.some(
    (d) => !d.isCurrentDevice && d.hasActiveSession,
  );

  return (
    <PartnerShellLayout>
      <div className="space-y-6">
        <header>
          <h1 className="text-[22px] font-extrabold text-ink">
            {t('auth:screens.AccountSecurityPage.title')}
          </h1>
          <p className="mt-1 text-[14px] text-ink-muted">
            {t('auth:screens.AccountSecurityPage.subtitle')}
          </p>
        </header>

        <div className="flex flex-wrap gap-2 border-b border-line-subtle">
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
                  ? 'border-primary text-primary-text'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {t(`auth:screens.AccountSecurityPage.tabs.${key}`)}
            </button>
          ))}
        </div>

        {tab === 'sessions' && (
          <div className="rounded-2xl border border-line-subtle bg-surface p-5 shadow-2xs">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-[16px] font-bold text-ink">
                  {t('auth:screens.AccountSecurityPage.sessions.title')}
                </h2>
                <p className="mt-0.5 text-[13px] text-ink-muted">
                  {t('auth:screens.AccountSecurityPage.sessions.subtitle')}
                </p>
              </div>
              {hasOtherActiveSessions && (
                <button
                  type="button"
                  disabled={logoutOthersSubmitting}
                  onClick={() => void handleLogoutOthers()}
                  className="h-10 shrink-0 rounded-xl bg-danger px-3.5 text-[13px] font-bold text-white hover:bg-danger-hover disabled:opacity-60"
                >
                  {t('auth:screens.AccountSecurityPage.sessions.logoutOthersBtn')}
                </button>
              )}
            </div>

            {devicesLoading ? (
              <div className="p-6 text-center text-[14px] text-ink-muted">
                {t('auth:screens.AccountSecurityPage.sessions.loading')}
              </div>
            ) : devices.length === 0 ? (
              <p className="text-[14px] text-ink-muted">
                {t('auth:screens.AccountSecurityPage.sessions.empty')}
              </p>
            ) : (
              <div className="space-y-3">
                {devices.map((device) => {
                  const isMobile =
                    device.clientPlatform.toLowerCase().includes('android') ||
                    device.clientPlatform.toLowerCase().includes('ios') ||
                    device.clientPlatform.toLowerCase().includes('mobile');
                  const metaLine = [device.deviceModel, device.osName]
                    .filter(Boolean)
                    .join(' • ');

                  return (
                    <div
                      key={device.deviceRecordId}
                      className="flex items-start justify-between gap-3 rounded-xl border border-line-subtle bg-surface-subtle p-4"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <AppIcon
                            name={isMobile ? 'smartphone' : 'laptop'}
                            size="sm"
                            className="text-primary-text"
                          />
                          <span className="text-[14px] font-bold text-ink">
                            {device.deviceName}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              device.isPrimary
                                ? 'bg-primary text-on-accent'
                                : 'bg-surface-muted text-ink-secondary'
                            }`}
                          >
                            {device.isPrimary
                              ? t('auth:screens.AccountSecurityPage.sessions.primaryBadge')
                              : t('auth:screens.AccountSecurityPage.sessions.secondaryBadge')}
                          </span>
                          {device.isCurrentDevice && (
                            <span className="rounded-full border border-primary-border bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary-text">
                              {t('auth:screens.AccountSecurityPage.sessions.currentBadge')}
                            </span>
                          )}
                          {device.hasActiveSession && (
                            <span className="rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-[11px] font-bold text-success-strong">
                              {t('auth:screens.AccountSecurityPage.sessions.activeSessionBadge')}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-muted">
                          {metaLine && <span>{metaLine}</span>}
                          <span className="tabular-nums">
                            {t('auth:screens.AccountSecurityPage.sessions.lastLoginLabel')}{' '}
                            {new Date(device.lastLoginAt).toLocaleString(
                              locale === 'ar' ? 'ar-YE' : 'en-GB',
                            )}
                          </span>
                        </div>
                      </div>

                      {!device.isPrimary && (
                        <div
                          className="relative shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            aria-label={t(
                              'auth:screens.AccountSecurityPage.sessions.menuAriaLabel',
                            )}
                            aria-expanded={openMenuDeviceId === device.deviceRecordId}
                            onClick={() =>
                              setOpenMenuDeviceId((prev) =>
                                prev === device.deviceRecordId
                                  ? null
                                  : device.deviceRecordId,
                              )
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-line-subtle bg-surface text-ink-secondary hover:bg-surface-hover hover:text-ink"
                          >
                            <AppIcon name="more-vertical" size="sm" />
                          </button>

                          {openMenuDeviceId === device.deviceRecordId && (
                            <div
                              role="menu"
                              className="absolute end-0 top-10 z-20 min-w-[200px] rounded-xl border border-line-subtle bg-surface p-1.5 shadow-xl"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuDeviceId(null);
                                  clearError();
                                  setDeviceModalPassword('');
                                  setDeviceModal({ mode: 'promote', device });
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-[13px] font-bold text-ink hover:bg-surface-hover"
                              >
                                <AppIcon
                                  name="shield-check"
                                  size="sm"
                                  className="text-primary-text"
                                />
                                <span>
                                  {t(
                                    'auth:screens.AccountSecurityPage.sessions.promoteAction',
                                  )}
                                </span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuDeviceId(null);
                                  clearError();
                                  setDeviceModalPassword('');
                                  setDeviceModal({ mode: 'remove', device });
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-[13px] font-bold text-danger-strong hover:bg-danger-subtle"
                              >
                                <AppIcon name="alert-triangle" size="sm" />
                                <span>
                                  {t(
                                    'auth:screens.AccountSecurityPage.sessions.removeAction',
                                  )}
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
            onSubmit={(e) => void handleChangePassword(e)}
            className="max-w-lg space-y-4 rounded-2xl border border-line-subtle bg-surface p-6 shadow-2xs"
          >
            <div>
              <h2 className="text-[16px] font-bold text-ink">
                {t('auth:screens.AccountSecurityPage.changePassword.title')}
              </h2>
              <p className="mt-0.5 text-[13px] text-ink-muted">
                {t('auth:screens.AccountSecurityPage.changePassword.subtitle')}
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-ink">
                {t('auth:screens.AccountSecurityPage.changePassword.currentLabel')}
              </label>
              <div className="relative">
                <input
                  dir="ltr"
                  type={showCurrentPassword ? 'text' : 'password'}
                  value={currentPassword}
                  onFocus={() => dismissFieldError('currentPassword')}
                  onChange={(e) => {
                    dismissFieldError('currentPassword');
                    setCurrentPassword(e.target.value);
                  }}
                  className="hamoola-ltr-input h-11 w-full rounded-xl border border-line bg-surface pe-11 ps-3.5 text-[14px] text-ink outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword((p) => !p)}
                  aria-label={t('auth:screens.LoginScreen.showPassword')}
                  className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-ink-muted"
                >
                  <AppIcon name={showCurrentPassword ? 'eye-off' : 'eye'} size="sm" />
                </button>
              </div>
              {activeError?.field === 'currentPassword' && (
                <p className="mt-1 text-[12px] font-bold text-danger">
                  {activeError.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-ink">
                {t('auth:screens.AccountSecurityPage.changePassword.newLabel')}
              </label>
              <div className="relative">
                <input
                  dir="ltr"
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onFocus={() => dismissFieldError('newPassword')}
                  onChange={(e) => {
                    dismissFieldError('newPassword');
                    setNewPassword(e.target.value);
                  }}
                  className="hamoola-ltr-input h-11 w-full rounded-xl border border-line bg-surface pe-11 ps-3.5 text-[14px] text-ink outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((p) => !p)}
                  aria-label={t('auth:screens.LoginScreen.showPassword')}
                  className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-ink-muted"
                >
                  <AppIcon name={showNewPassword ? 'eye-off' : 'eye'} size="sm" />
                </button>
              </div>
              {activeError?.field === 'newPassword' && (
                <p className="mt-1 text-[12px] font-bold text-danger">
                  {activeError.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-ink">
                {t('auth:screens.AccountSecurityPage.changePassword.confirmLabel')}
              </label>
              <div className="relative">
                <input
                  dir="ltr"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmNewPassword}
                  onFocus={() => dismissFieldError('confirmNewPassword')}
                  onChange={(e) => {
                    dismissFieldError('confirmNewPassword');
                    setConfirmNewPassword(e.target.value);
                  }}
                  className="hamoola-ltr-input h-11 w-full rounded-xl border border-line bg-surface pe-11 ps-3.5 text-[14px] text-ink outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((p) => !p)}
                  aria-label={t('auth:screens.LoginScreen.showPassword')}
                  className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-ink-muted"
                >
                  <AppIcon name={showConfirmPassword ? 'eye-off' : 'eye'} size="sm" />
                </button>
              </div>
              {activeError?.field === 'confirmNewPassword' && (
                <p className="mt-1 text-[12px] font-bold text-danger">
                  {activeError.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={passwordSubmitting}
              className="h-11 rounded-xl bg-primary px-6 text-[14px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
            >
              {t('auth:screens.AccountSecurityPage.changePassword.submitBtn')}
            </button>
          </form>
        )}

        {tab === 'deletion' && (
          <form
            onSubmit={(e) => void handleRequestDeletion(e)}
            className="max-w-lg space-y-4 rounded-2xl border border-danger-border bg-surface p-6 shadow-2xs"
          >
            <div>
              <h2 className="text-[16px] font-bold text-danger-strong">
                {t('auth:screens.AccountSecurityPage.deletion.title')}
              </h2>
              <p className="mt-0.5 text-[13px] text-ink-muted">
                {t('auth:screens.AccountSecurityPage.deletion.subtitle')}
              </p>
            </div>

            <div className="rounded-xl border border-danger-border bg-danger-subtle p-3.5 text-[12.5px]">
              <p className="font-bold text-danger-strong">
                {t('auth:screens.AccountSecurityPage.deletion.warningTitle')}
              </p>
              <p className="mt-0.5 text-ink-secondary">
                {t('auth:screens.AccountSecurityPage.deletion.warningBody')}
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-ink">
                {t('auth:screens.AccountSecurityPage.deletion.reasonLabel')}
              </label>
              <textarea
                rows={3}
                value={deletionReason}
                placeholder={t(
                  'auth:screens.AccountSecurityPage.deletion.reasonPlaceholder',
                )}
                onChange={(e) => setDeletionReason(e.target.value)}
                className="w-full rounded-xl border border-line bg-surface p-3 text-[13px] text-ink outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-ink">
                {t('auth:screens.AccountSecurityPage.deletion.passwordLabel')}
              </label>
              <div className="relative">
                <input
                  dir="ltr"
                  type={showDeletionPassword ? 'text' : 'password'}
                  value={deletionPassword}
                  onFocus={() => dismissFieldError('deletionPassword')}
                  onChange={(e) => {
                    dismissFieldError('deletionPassword');
                    setDeletionPassword(e.target.value);
                  }}
                  className="hamoola-ltr-input h-11 w-full rounded-xl border border-line bg-surface pe-11 ps-3.5 text-[14px] text-ink outline-none focus:border-danger"
                />
                <button
                  type="button"
                  onClick={() => setShowDeletionPassword((p) => !p)}
                  aria-label={t('auth:screens.LoginScreen.showPassword')}
                  className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-ink-muted"
                >
                  <AppIcon name={showDeletionPassword ? 'eye-off' : 'eye'} size="sm" />
                </button>
              </div>
              {activeError?.field === 'deletionPassword' && (
                <p className="mt-1 text-[12px] font-bold text-danger">
                  {activeError.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={deletionSubmitting}
              className="h-11 rounded-xl bg-danger px-6 text-[14px] font-bold text-white hover:bg-danger-hover disabled:opacity-60"
            >
              {t('auth:screens.AccountSecurityPage.deletion.submitBtn')}
            </button>
          </form>
        )}
      </div>

      {deviceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-line-subtle bg-surface p-6 shadow-2xl"
          >
            <h3 className="text-[17px] font-extrabold text-ink">
              {deviceModal.mode === 'promote'
                ? t('auth:screens.AccountSecurityPage.sessions.promoteTitle')
                : t('auth:screens.AccountSecurityPage.sessions.removeTitle')}
            </h3>
            <p className="mt-1 text-[13px] text-ink-muted">
              {deviceModal.mode === 'promote'
                ? t('auth:screens.AccountSecurityPage.sessions.promoteSubtitle')
                : t('auth:screens.AccountSecurityPage.sessions.removeSubtitle')}
            </p>
            <p className="mt-2 text-[13px] font-bold text-ink">
              {deviceModal.device.deviceName}
            </p>

            <form
              onSubmit={(e) => void handleDeviceModalSubmit(e)}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-ink">
                  {deviceModal.mode === 'promote'
                    ? t(
                        'auth:screens.AccountSecurityPage.sessions.promotePasswordLabel',
                      )
                    : t(
                        'auth:screens.AccountSecurityPage.sessions.removePasswordLabel',
                      )}
                </label>
                <input
                  type="password"
                  autoFocus
                  value={deviceModalPassword}
                  onFocus={() => dismissFieldError('deviceModalPassword')}
                  onChange={(e) => {
                    dismissFieldError('deviceModalPassword');
                    setDeviceModalPassword(e.target.value);
                  }}
                  className="h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[14px] text-ink outline-none focus:border-primary"
                />
                {activeError?.field === 'deviceModalPassword' && (
                  <p className="mt-1 text-[12px] font-bold text-danger">
                    {activeError.message}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={deviceModalSubmitting}
                  onClick={() => {
                    setDeviceModal(null);
                    setDeviceModalPassword('');
                    clearError();
                  }}
                  className="h-10 rounded-xl border border-line-subtle px-4 text-[13px] font-bold text-ink-secondary hover:bg-surface-hover"
                >
                  {t('common:actions.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={deviceModalSubmitting}
                  className={`h-10 rounded-xl px-5 text-[13px] font-bold disabled:opacity-60 ${
                    deviceModal.mode === 'promote'
                      ? 'bg-primary text-on-accent hover:bg-primary-hover'
                      : 'bg-danger text-white hover:bg-danger-hover'
                  }`}
                >
                  {deviceModal.mode === 'promote'
                    ? t('common:actions.confirm')
                    : t(
                        'auth:screens.AccountSecurityPage.sessions.removeConfirmBtn',
                      )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PartnerShellLayout>
  );
}
