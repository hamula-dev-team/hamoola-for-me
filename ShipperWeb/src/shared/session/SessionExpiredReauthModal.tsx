import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OtpBoxesInput } from '../../features/auth/components/OtpBoxesInput.tsx';
import {
  type AuthSessionPayload,
  resendDeviceOtpApi,
  verifyDeviceOtpApi,
} from '../api/identityAuthApi.ts';
import { AppIcon } from '../components/icons/AppIcon.tsx';
import { useEscapeLayer, useFocusRestore } from '../keyboard/useEscapeLayer.ts';
import type { LoginActionResult } from './shipperSession.ts';

interface SessionExpiredReauthModalProps {
  isOpen: boolean;
  requiresDeviceOtp?: boolean;
  countryCode: string;
  phoneNumber: string;
  phoneDisplay: string;
  onReauthenticate: (password: string) => Promise<LoginActionResult>;
  onEstablishSession: (payload: AuthSessionPayload) => void;
  onSignOut: () => void;
}

function SessionExpiredReauthModalBody({
  requiresDeviceOtp = false,
  countryCode,
  phoneNumber,
  phoneDisplay,
  onReauthenticate,
  onEstablishSession,
  onSignOut,
}: Omit<SessionExpiredReauthModalProps, 'isOpen'>) {
  const { t, i18n } = useTranslation('common');
  const [step, setStep] = useState<'password' | 'deviceOtp'>(
    requiresDeviceOtp ? 'deviceOtp' : 'password',
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpHasError, setOtpHasError] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(requiresDeviceOtp ? 60 : 0);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const autoSentOtpRef = useRef(false);

  const sendDeviceOtp = useCallback(async () => {
    if (!countryCode || !phoneNumber) return;
    const res = await resendDeviceOtpApi(countryCode, phoneNumber, i18n.language);
    if (res.ok && res.data) {
      setResendSeconds(res.data.resendCooldownSeconds || 60);
    } else if (!res.ok) {
      setResendSeconds(60);
      setErrorText(
        res.message || (res.fallbackKey ? t(res.fallbackKey) : t('errors.unknown')),
      );
    }
  }, [countryCode, i18n.language, phoneNumber, t]);

  useEffect(() => {
    if (requiresDeviceOtp && !autoSentOtpRef.current) {
      autoSentOtpRef.current = true;
      void sendDeviceOtp();
    }
  }, [requiresDeviceOtp, sendDeviceOtp]);

  useEffect(() => {
    if (step !== 'deviceOtp' || resendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds, step]);

  const isAr = !i18n.language.toLowerCase().startsWith('en');

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!password) {
      setErrorText(t('validation.password.required'));
      return;
    }

    setErrorText(null);
    setIsSubmitting(true);
    try {
      const res = await onReauthenticate(password);
      if (res.ok) {
        setPassword('');
        setErrorText(null);
        return;
      }
      if (res.errorCode === 'Identity.Auth.Login.DeviceOtpRequired') {
        setPassword('');
        setErrorText(null);
        setOtpDigits(['', '', '', '', '', '']);
        setOtpHasError(false);
        setResendSeconds(60);
        setStep('deviceOtp');
        return;
      }
      setErrorText(
        res.errorMessage || (res.errorKey ? t(res.errorKey) : t('errors.unknown')),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOtpSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const code = otpDigits.join('');
    if (code.length < 6) {
      setOtpHasError(true);
      setErrorText(t('validation.otp.incomplete'));
      return;
    }

    setErrorText(null);
    setOtpHasError(false);
    setIsSubmitting(true);
    try {
      const res = await verifyDeviceOtpApi(
        countryCode,
        phoneNumber,
        code,
        i18n.language,
      );
      if (res.ok && res.data) {
        setOtpDigits(['', '', '', '', '', '']);
        onEstablishSession(res.data);
        return;
      }
      setOtpHasError(true);
      setErrorText(
        res.message || (res.fallbackKey ? t(res.fallbackKey) : t('errors.unknown')),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shipper-reauth-title"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-[3px]"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-xl dark:border-[#293548] dark:bg-[#131C31]"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-[#BAE6FD] bg-[#F0F9FF] text-[#0284C7] dark:border-[#38BDF8]/30 dark:bg-[#0B1120] dark:text-[#38BDF8]">
            <AppIcon name={step === 'deviceOtp' ? 'shieldCheck' : 'lock'} size="md" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="shipper-reauth-title"
              className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
            >
              {step === 'deviceOtp'
                ? t('session.reauth.deviceOtpTitle')
                : t('session.reauth.title')}
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
              {step === 'deviceOtp'
                ? t('session.reauth.deviceOtpSubtitle')
                : t('session.reauth.subtitle')}
            </p>
          </div>
        </div>

        {step === 'password' ? (
          <form onSubmit={(e) => void handlePasswordSubmit(e)} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-[12px] font-bold text-[#475569] dark:text-[#94A3B8]">
                {t('session.reauth.phoneLabel')}
              </label>
              <div className="flex items-center gap-2.5 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-[13.5px] font-semibold text-[#334155] dark:border-[#293548] dark:bg-[#0B1120] dark:text-[#CBD5E1]">
                <AppIcon name="phone" size="sm" className="shrink-0 text-[#94A3B8]" />
                <span dir="ltr" className="tabular-nums truncate">
                  {phoneDisplay}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="shipper-reauth-password"
                className="mb-1.5 block text-[12px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
              >
                {t('session.reauth.passwordLabel')}
              </label>
              <div className="relative flex items-center">
                <input
                  id="shipper-reauth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  autoFocus
                  onFocus={() => setErrorText(null)}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('session.reauth.passwordPlaceholder')}
                  className="w-full rounded-[12px] border border-[#CBD5E1] bg-[#FFFFFF] py-2.5 ps-3.5 pe-11 text-[14px] text-[#0F172A] outline-none transition-colors focus:border-[#0284C7] dark:border-[#293548] dark:bg-[#0B1120] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? t('session.reauth.hidePasswordAria')
                      : t('session.reauth.showPasswordAria')
                  }
                  className="absolute end-2.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B]"
                >
                  <AppIcon name={showPassword ? 'eyeOff' : 'eye'} size="sm" />
                </button>
              </div>
            </div>

            {errorText && (
              <div className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#DC2626] dark:border-[#F87171]/35 dark:bg-[#7F1D1D]/25 dark:text-[#FCA5A5]">
                {errorText}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
              <button
                type="button"
                onClick={onSignOut}
                disabled={isSubmitting}
                className="cursor-pointer rounded-[12px] border border-[#CBD5E1] px-4 py-2.5 text-[13px] font-bold text-[#475569] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50 dark:border-[#293548] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
              >
                {t('session.reauth.signOutButton')}
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-[#0284C7] px-5 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-[#0369A1] disabled:opacity-60"
              >
                {t('session.reauth.confirmButton')}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={(e) => void handleOtpSubmit(e)} className="mt-5 space-y-4">
            <OtpBoxesInput
              digits={otpDigits}
              hasError={otpHasError}
              onChangeDigits={setOtpDigits}
              onInteract={() => {
                setOtpHasError(false);
                setErrorText(null);
              }}
            />

            <div className="flex items-center justify-between text-[12.5px]">
              <span dir="ltr" className="font-semibold text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                {phoneDisplay}
              </span>
              <button
                type="button"
                disabled={resendSeconds > 0 || isSubmitting}
                onClick={() => void sendDeviceOtp()}
                className="cursor-pointer font-bold text-[#0284C7] hover:underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#38BDF8]"
              >
                {resendSeconds > 0
                  ? t('session.reauth.deviceOtpResendWait', { seconds: resendSeconds })
                  : t('session.reauth.deviceOtpResend')}
              </button>
            </div>

            {errorText && (
              <div className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#DC2626] dark:border-[#F87171]/35 dark:bg-[#7F1D1D]/25 dark:text-[#FCA5A5]">
                {errorText}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2">
              <button
                type="button"
                onClick={onSignOut}
                disabled={isSubmitting}
                className="cursor-pointer rounded-[12px] border border-[#CBD5E1] px-4 py-2.5 text-[13px] font-bold text-[#475569] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50 dark:border-[#293548] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
              >
                {t('session.reauth.signOutButton')}
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-[#0284C7] px-5 py-2.5 text-[13.5px] font-bold text-white transition-colors hover:bg-[#0369A1] disabled:opacity-60"
              >
                {t('session.reauth.deviceOtpConfirm')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/**
 * Context-preserving quick re-authentication dialog for ShipperWeb so users inside active
 * forms do not lose fields or selected files on token expiry or device revocation.
 */
export function SessionExpiredReauthModal({
  isOpen,
  requiresDeviceOtp = false,
  ...rest
}: SessionExpiredReauthModalProps) {
  // Block Escape key from dismissing this modal or underlying modals/drawers.
  useEscapeLayer({
    active: isOpen,
    canDismiss: false,
    onDismiss: () => {},
  });
  useFocusRestore(isOpen);

  if (!isOpen) {
    return null;
  }

  return (
    <SessionExpiredReauthModalBody
      key={requiresDeviceOtp ? 'device-otp' : 'password'}
      requiresDeviceOtp={requiresDeviceOtp}
      {...rest}
    />
  );
}
