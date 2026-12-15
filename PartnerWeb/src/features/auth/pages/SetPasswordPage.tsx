import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { usePartnerSession } from '../../../shared/session/partnerSession.ts';
import { useSequentialFormError } from '../../../shared/validation/useSequentialFormError.ts';
import {
  validateConfirmPassword,
  validatePassword,
} from '../../../shared/validation/validators.ts';
import { AuthSplitShell } from '../components/AuthSplitShell.tsx';
import { AuthStepProgress } from '../components/AuthStepProgress.tsx';
import { PasswordSetupFields } from '../components/PasswordSetupFields.tsx';

type SetPasswordField = 'password' | 'confirmPassword';

export function SetPasswordPage() {
  const { t } = useTranslation(['partnerAuth', 'common']);
  const navigate = useNavigate();
  const { registrationDraft, completeRegistration } = usePartnerSession();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const { activeError, showError, clearError } =
    useSequentialFormError<SetPasswordField>();

  if (!registrationDraft.phoneNumber || !registrationDraft.otpVerified) {
    return (
      <Navigate
        to={registrationDraft.phoneNumber ? '/otp' : '/register'}
        replace
      />
    );
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    const passErr = validatePassword(password);
    if (passErr) {
      showError('password', passErr);
      return;
    }

    const confirmErr = validateConfirmPassword(password, confirmPassword);
    if (confirmErr) {
      showError('confirmPassword', confirmErr);
      return;
    }

    clearError();
    completeRegistration(password);
    // Spec: route directly to the Unified Carrier Verification Wizard (/verification)
    navigate('/verification', { replace: true });
  };

  return (
    <AuthSplitShell>
      <div className="space-y-5">
        <AuthStepProgress currentStep={3} />

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <header className="space-y-1.5 text-center">
            <h1 className="text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {t('screens.SetPasswordScreen.title')}
            </h1>
            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              {t('screens.SetPasswordScreen.subtitle')}
            </p>
          </header>

          <PasswordSetupFields
            password={password}
            confirmPassword={confirmPassword}
            passwordErrorText={
              activeError?.field === 'password'
                ? t(activeError.messageKey, { ns: 'common' })
                : null
            }
            confirmErrorText={
              activeError?.field === 'confirmPassword'
                ? t(activeError.messageKey, { ns: 'common' })
                : null
            }
            onChangePassword={setPassword}
            onChangeConfirmPassword={setConfirmPassword}
            onInteract={clearError}
          />

          <button
            type="submit"
            className="group mt-6 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#0D655E]"
          >
            <span>{t('screens.SetPasswordScreen.submitButton')}</span>
            <AppIcon
              name="arrowForward"
              size="sm"
              className="transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
            />
          </button>
        </form>

        <p className="text-center text-[13.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
          {t('screens.SetPasswordScreen.haveAccountPrefix')}{' '}
          <Link
            to="/login"
            className="font-semibold text-[#0F766E] hover:underline dark:text-[#2DD4BF]"
          >
            {t('screens.SetPasswordScreen.loginLink')}
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
}
