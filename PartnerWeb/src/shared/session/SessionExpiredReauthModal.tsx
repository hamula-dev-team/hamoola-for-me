import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OtpBoxesInput } from '../../features/auth/components/OtpBoxesInput.tsx';
import {
  fetchPublicAuthPolicyApi,
  loginPartnerApi,
  resendPartnerOtpApi,
  verifyDeviceOtpApi,
} from '../api/identityAuthApi.ts';
import { AppIcon } from '../components/icons/AppIcon.tsx';
import { useSequentialFormError } from '../validation/useSequentialFormError.ts';
import { usePartnerSession } from './partnerSession.ts';
import {
  handlePartnerSecurityBlock,
  type SecurityBlockReason,
} from './sessionManager.ts';

const BLOCK_REASON_MAP: Record<string, SecurityBlockReason> = {
  'Identity.Auth.Login.AccountLocked': 'locked',
  'Identity.Auth.Login.AccountBanned': 'banned',
  'Identity.Auth.Login.AccountSuspended': 'suspended',
  'Identity.Auth.Login.AccountRevoked': 'revoked',
  'Identity.Auth.Login.AccountDeleted': 'deleted',
};

function readDeviceOtpChallenge(meta: unknown) {
  const payload = meta && typeof meta === 'object' ? meta as Record<string, unknown> : {};
  const positiveInteger = (value: unknown) =>
    typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
  const preview = payload.devPreviewCode;
  return {
    otpLength: positiveInteger(payload.otpLength),
    otpExpiresInSeconds: positiveInteger(payload.otpExpiresInSeconds),
    resendCooldownSeconds: positiveInteger(payload.resendCooldownSeconds),
    devPreviewCode: typeof preview === 'string' && preview.trim() ? preview.trim() : null,
  };
}

export function SessionExpiredReauthModal() {
  const { user, reauthRequired } = usePartnerSession();
  if (!reauthRequired || !user) return null;
  return <SessionExpiredReauthDialog />;
}

function SessionExpiredReauthDialog() {
  const { t, i18n } = useTranslation(['common', 'auth']);
  const {
    user,
    reauthRequiresDeviceOtp,
    applySession,
    signOut,
  } = usePartnerSession();

  const [step, setStep] = useState<'password' | 'otp'>('password');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpLength, setOtpLength] = useState(6);
  const [otpCode, setOtpCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [otpExpiresInSeconds, setOtpExpiresInSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const { activeError, showError, showApiError, clearError, dismissFieldError } =
    useSequentialFormError<'password' | 'otp'>();

  const locale = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  // Non-dismissible: block Escape in capture phase so underlying modals/drawers stay open
  useEffect(() => {
    const blockEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', blockEscape, true);
    return () => window.removeEventListener('keydown', blockEscape, true);
  }, []);

  useEffect(() => {
    if (step !== 'otp') return;
    void fetchPublicAuthPolicyApi(locale).then((res) => {
      if (res.ok && res.data?.otpLength) {
        setOtpLength(res.data.otpLength);
      }
    });
  }, [step, locale]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  useEffect(() => {
    if (step !== 'otp' || otpExpiresInSeconds <= 0) return;
    const id = window.setTimeout(() => {
      setOtpCode('');
      setDevPreviewCode(null);
      setOtpExpiresInSeconds(0);
    }, otpExpiresInSeconds * 1000);
    return () => window.clearTimeout(id);
  }, [otpExpiresInSeconds, step]);

  if (!user) return null;

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!password) {
      showError('password', 'validation.password.required');
      return;
    }

    setSubmitting(true);
    const res = await loginPartnerApi(user.countryCode, user.phoneNumber, password, locale);
    setSubmitting(false);

    if (res.ok && res.data) {
      setPassword('');
      clearError();
      applySession(res.data);
      return;
    }

    if (res.code === 'Identity.Auth.Login.DeviceOtpRequired') {
      clearError();
      const challenge = readDeviceOtpChallenge(res.meta);
      const nextPreviewCode = import.meta.env.DEV ? challenge.devPreviewCode : null;
      const nextOtpLength = challenge.otpLength ?? otpLength;
      setOtpLength(nextOtpLength);
      setOtpCode(nextPreviewCode?.slice(0, nextOtpLength) ?? '');
      setDevPreviewCode(nextPreviewCode);
      setOtpExpiresInSeconds(challenge.otpExpiresInSeconds ?? 0);
      setCooldown(challenge.resendCooldownSeconds ?? 60);
      setStep('otp');
      return;
    }

    const blockReason = res.code ? BLOCK_REASON_MAP[res.code] : undefined;
    if (blockReason) {
      handlePartnerSecurityBlock(blockReason);
      return;
    }

    showApiError('password', res.message, res.fallbackKey);
  };

  const handleOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (otpCode.length < otpLength) {
      showError('otp', 'validation.otp.required');
      return;
    }

    setSubmitting(true);
    const res = await verifyDeviceOtpApi(user.countryCode, user.phoneNumber, otpCode, locale);
    setSubmitting(false);

    if (res.ok && res.data) {
      setPassword('');
      setOtpCode('');
      setDevPreviewCode(null);
      setOtpExpiresInSeconds(0);
      clearError();
      applySession(res.data);
      return;
    }

    showApiError('otp', res.message, res.fallbackKey);
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || submitting) return;
    const res = await resendPartnerOtpApi(
      user.countryCode,
      user.phoneNumber,
      'DEVICE_VERIFICATION',
      locale,
    );
    if (res.ok && res.data) {
      const nextPreviewCode = import.meta.env.DEV ? res.data.devPreviewCode : null;
      setOtpLength(res.data.otpLength);
      setOtpCode(nextPreviewCode?.slice(0, res.data.otpLength) ?? '');
      setCooldown(res.data.resendCooldownSeconds || 60);
      setOtpExpiresInSeconds(res.data.otpExpiresInSeconds ?? 0);
      setDevPreviewCode(nextPreviewCode);
    } else {
      showApiError('otp', res.message, res.fallbackKey);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-scrim p-4 backdrop-blur-xs"
      onClick={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="partner-reauth-title"
        className="w-full max-w-md rounded-2xl border border-line-subtle bg-surface p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-border bg-primary-soft text-primary-text">
            <AppIcon
              name={step === 'otp' || reauthRequiresDeviceOtp ? 'shield-alert' : 'lock'}
              size="md"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="partner-reauth-title"
              className="text-[17px] font-extrabold text-ink"
            >
              {step === 'otp'
                ? t('common:session.reauthDeviceOtpTitle')
                : reauthRequiresDeviceOtp
                  ? t('common:session.reauthDeviceUntrustedTitle')
                  : t('common:session.reauthTitle')}
            </h2>
            <p className="text-[13px] text-ink-muted">
              {step === 'otp'
                ? t('common:session.reauthDeviceOtpSubtitle', {
                    count: otpLength,
                    phone: `${user.countryCode} ${user.phoneNumber}`,
                  })
                : reauthRequiresDeviceOtp
                  ? t('common:session.reauthDeviceUntrustedSubtitle')
                  : t('common:session.reauthSubtitle')}
            </p>
          </div>
        </div>

        {step === 'password' ? (
          <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-[12px] font-bold text-ink-muted">
                {t('common:session.reauthPhoneLabel')}
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-line-subtle bg-surface-subtle px-3.5 py-2.5 text-[13px] font-semibold text-ink-body">
                <AppIcon name="phone" size="sm" className="shrink-0 text-ink-faint" />
                <span dir="ltr" className="tabular-nums">
                  {user.countryCode} {user.phoneNumber}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="partner-reauth-password"
                className="mb-1.5 block text-[13px] font-bold text-ink"
              >
                {t('common:session.reauthPasswordLabel')}
              </label>
              <div className="relative flex items-center">
                <input
                  id="partner-reauth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  autoFocus
                  onFocus={() => dismissFieldError('password')}
                  onChange={(e) => {
                    dismissFieldError('password');
                    setPassword(e.target.value);
                  }}
                  className="h-11 w-full rounded-xl border border-line bg-surface ps-3.5 pe-11 text-[14px] text-ink outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute end-2 flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-hover hover:text-ink"
                  aria-label={t('common:actions.open')}
                >
                  <AppIcon name={showPassword ? 'eye-off' : 'eye'} size="sm" />
                </button>
              </div>
              {activeError?.field === 'password' && (
                <p className="mt-1.5 text-[12px] font-bold text-danger">
                  {activeError.message}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={signOut}
                disabled={submitting}
                className="h-10 rounded-xl border border-line-subtle px-4 text-[13px] font-bold text-ink-secondary hover:bg-surface-hover disabled:opacity-60"
              >
                {t('common:session.reauthSignOutBtn')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 rounded-xl bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
              >
                {t('common:session.reauthSubmitBtn')}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={(e) => void handleOtpSubmit(e)} className="space-y-4">
            <OtpBoxesInput
              length={otpLength}
              value={otpCode}
              errorMessage={
                activeError?.field === 'otp' ? activeError.message : undefined
              }
              onChange={setOtpCode}
              onFocusField={() => dismissFieldError('otp')}
            />

            {import.meta.env.DEV && devPreviewCode && (
              <p
                role="status"
                className="rounded-xl border border-info-border bg-info-soft px-3 py-2 text-[12px] font-bold text-info-strong"
              >
                {t('auth:screens.LoginScreen.devPreviewAutoFilled')}
              </p>
            )}

            <div className="flex items-center justify-between text-[12.5px]">
              <button
                type="button"
                onClick={() => void handleResendOtp()}
                disabled={cooldown > 0 || submitting}
                className="font-bold text-primary-text hover:underline disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cooldown > 0
                  ? t('auth:screens.LoginScreen.resendOtpCountdown', {
                      seconds: cooldown,
                    })
                  : t('auth:screens.LoginScreen.resendOtpBtn')}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={signOut}
                disabled={submitting}
                className="h-10 rounded-xl border border-line-subtle px-4 text-[13px] font-bold text-ink-secondary hover:bg-surface-hover disabled:opacity-60"
              >
                {t('common:session.reauthSignOutBtn')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-10 rounded-xl bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
              >
                {t('common:session.reauthVerifyOtpBtn')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
