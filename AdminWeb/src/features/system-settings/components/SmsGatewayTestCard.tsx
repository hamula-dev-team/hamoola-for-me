import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type TestSmsGatewayResultDto,
  testSmsGatewayApi,
} from '../../../shared/api/systemSettingsApi.ts';
import { notifyTerminalAdminUnauthorized } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';

interface SmsGatewayTestCardProps {
  accessToken: string;
  language: string;
}

const PHONE_PATTERN = /^\+?[0-9\s-]{7,20}$/;

export function SmsGatewayTestCard({
  accessToken,
  language,
}: SmsGatewayTestCardProps) {
  const { t } = useTranslation(['admin', 'common']);
  const { showToast } = useToast();

  const [phoneNumber, setPhoneNumber] = useState('');
  const [message, setMessage] = useState(() =>
    t('admin:systemSettings.smsTest.defaultMessage'),
  );
  const [phoneErrorKey, setPhoneErrorKey] = useState<string | null>(null);
  const [isTestingSms, setIsTestingSms] = useState(false);
  const [testResult, setTestResult] = useState<TestSmsGatewayResultDto | null>(
    null,
  );
  const [requestError, setRequestError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isTestingSms) return;

    const trimmedPhone = phoneNumber.trim();
    if (!trimmedPhone) {
      setPhoneErrorKey('admin:systemSettings.smsTest.validation.phoneRequired');
      return;
    }

    if (!PHONE_PATTERN.test(trimmedPhone)) {
      setPhoneErrorKey('admin:systemSettings.smsTest.validation.invalidPhone');
      return;
    }

    setPhoneErrorKey(null);
    setRequestError(null);
    setTestResult(null);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsTestingSms(true);
    const trimmedMessage = message.trim();

    const res = await testSmsGatewayApi(
      accessToken,
      {
        phoneNumber: trimmedPhone,
        ...(trimmedMessage ? { message: trimmedMessage } : {}),
      },
      language,
      controller.signal,
    );

    if (controller.signal.aborted) {
      return;
    }

    setIsTestingSms(false);

    if (res.status === 401) {
      notifyTerminalAdminUnauthorized();
      return;
    }

    if (res.ok && res.data) {
      setTestResult(res.data);
      if (res.data.delivered) {
        showToast(t('admin:systemSettings.smsTest.successToast'), 'success');
      } else {
        showToast(t('admin:systemSettings.smsTest.failedToast'), 'error');
      }
      return;
    }

    const msg =
      res.message ||
      (res.fallbackKey ? t(res.fallbackKey) : t('common:errors.unknown'));
    setRequestError(msg);
    showToast(msg, 'error');
  };

  return (
    <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
      <div className="h-[3px] w-full bg-[#0054A6]" />
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#EFF6FF] text-[#0054A6] dark:bg-[#0054A6]/20 dark:text-[#80ACE0]">
              <AppIcon name="messageSquare" size="sm" />
            </span>
            <div>
              <h3 className="text-[14.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                {t('admin:systemSettings.smsTest.title')}
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                {t('admin:systemSettings.smsTest.subtitle')}
              </p>
            </div>
          </div>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <div>
              <label
                htmlFor="sms-test-phone"
                className="mb-1.5 block text-[13px] font-bold text-[#14213D] dark:text-[#F1F5F9]"
              >
                {t('admin:systemSettings.smsTest.phoneLabel')}
              </label>
              <input
                id="sms-test-phone"
                type="tel"
                dir="ltr"
                value={phoneNumber}
                disabled={isTestingSms}
                placeholder={t('admin:systemSettings.smsTest.phonePlaceholder')}
                aria-invalid={Boolean(phoneErrorKey)}
                aria-describedby={phoneErrorKey ? 'sms-test-phone-error' : undefined}
                onFocus={() => {
                  setPhoneErrorKey(null);
                  setRequestError(null);
                }}
                onChange={(e) => {
                  setPhoneNumber(e.target.value);
                  setPhoneErrorKey(null);
                }}
                className={[
                  'admin-input min-h-[42px] px-3 font-mono text-[13.5px] font-semibold tabular-nums disabled:cursor-not-allowed disabled:opacity-60',
                  phoneErrorKey ? 'admin-input--error' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              />
              {phoneErrorKey && (
                <p
                  id="sms-test-phone-error"
                  role="alert"
                  className="mt-1.5 text-[12.5px] font-semibold text-[#DC2626] dark:text-[#FCA5A5]"
                >
                  {t(phoneErrorKey)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="sms-test-message"
                className="mb-1.5 block text-[13px] font-bold text-[#14213D] dark:text-[#F1F5F9]"
              >
                {t('admin:systemSettings.smsTest.messageLabel')}
              </label>
              <input
                id="sms-test-message"
                type="text"
                value={message}
                disabled={isTestingSms}
                placeholder={t('admin:systemSettings.smsTest.messagePlaceholder')}
                onFocus={() => setRequestError(null)}
                onChange={(e) => setMessage(e.target.value)}
                className="admin-input min-h-[42px] px-3 text-[13.5px] font-medium disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="submit"
              disabled={isTestingSms}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#0054A6] px-4 py-2 text-[13px] font-bold text-white transition-colors hover:bg-[#00468C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] disabled:cursor-not-allowed disabled:opacity-70 dark:bg-[#4F46E5] dark:hover:bg-[#7C3AED]"
            >
              <AppIcon
                name={isTestingSms ? 'refreshCw' : 'messageSquare'}
                size="sm"
                className={isTestingSms ? 'animate-spin' : undefined}
              />
              <span>
                {isTestingSms
                  ? t('admin:systemSettings.smsTest.sending')
                  : t('admin:systemSettings.smsTest.sendButton')}
              </span>
            </button>
          </div>
        </form>

        {requestError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#DC2626] dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300"
          >
            <AppIcon name="xCircle" size="sm" className="mt-0.5 shrink-0" />
            <span>{requestError}</span>
          </div>
        )}

        {testResult && (
          <div
            role="status"
            className={[
              'space-y-1.5 rounded-[6px] border px-3.5 py-3 text-[12.5px]',
              testResult.delivered
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534] dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300',
            ].join(' ')}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold">
                <AppIcon
                  name={testResult.delivered ? 'checkCircle' : 'xCircle'}
                  size="sm"
                />
                <span>
                  {testResult.delivered
                    ? t('admin:systemSettings.smsTest.resultDelivered')
                    : t('admin:systemSettings.smsTest.resultFailed')}
                </span>
              </div>
              {testResult.provider && (
                <span
                  dir="ltr"
                  className="rounded-full bg-white/70 px-2 py-0.5 font-mono text-[11px] font-bold dark:bg-black/20"
                >
                  {testResult.provider}
                </span>
              )}
            </div>

            {testResult.endpoint && (
              <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                <span className="font-bold">
                  {t('admin:systemSettings.smsTest.endpointLabel')}:
                </span>
                <span dir="ltr" className="font-mono break-all">
                  {testResult.endpoint}
                </span>
              </div>
            )}

            {testResult.detail && (
              <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                <span className="font-bold">
                  {t('admin:systemSettings.smsTest.detailLabel')}:
                </span>
                <span className="break-words">{testResult.detail}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
