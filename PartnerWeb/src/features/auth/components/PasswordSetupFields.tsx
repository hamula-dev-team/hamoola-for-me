import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { evaluatePasswordRules } from '../../../shared/validation/validators.ts';

interface PasswordSetupFieldsProps {
  password: string;
  confirmPassword: string;
  passwordErrorText: string | null;
  confirmErrorText: string | null;
  onChangePassword: (value: string) => void;
  onChangeConfirmPassword: (value: string) => void;
  onInteract: () => void;
}

export function PasswordSetupFields({
  password,
  confirmPassword,
  passwordErrorText,
  confirmErrorText,
  onChangePassword,
  onChangeConfirmPassword,
  onInteract,
}: PasswordSetupFieldsProps) {
  const { t } = useTranslation('partnerAuth');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const rules = evaluatePasswordRules(password, confirmPassword);

  const strengthLabelKey = `screens.SetPasswordScreen.strengthLevels.${rules.strength}`;
  const strengthTextColor =
    rules.strength === 'strong'
      ? 'text-[#16A34A] dark:text-[#22C55E]'
      : rules.strength === 'medium'
        ? 'text-[#D97706] dark:text-[#F59E0B]'
        : 'text-[#DC2626] dark:text-[#EF4444]';

  const filledSegments =
    password.length === 0
      ? 0
      : rules.strength === 'strong'
        ? 3
        : rules.strength === 'medium'
          ? 2
          : 1;

  const activeBarColor =
    rules.strength === 'strong'
      ? 'bg-[#22C55E]'
      : rules.strength === 'medium'
        ? 'bg-[#F59E0B]'
        : 'bg-[#EF4444]';

  const ruleItems = [
    {
      passed: rules.hasMinLength,
      label: t('screens.SetPasswordScreen.rules.minLength'),
    },
    {
      passed: rules.hasLettersAndNumbers,
      label: t('screens.SetPasswordScreen.rules.lettersAndNumbers'),
    },
    {
      passed: rules.matchesConfirm,
      label: t('screens.SetPasswordScreen.rules.match'),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Password Input */}
      <div data-field-id="password" className="space-y-1.5 text-start">
        <label
          htmlFor="partner-password"
          className="block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
        >
          {t('screens.SetPasswordScreen.passwordLabel')}
        </label>
        <div
          className={[
            'flex items-center rounded-xl border bg-white px-3 transition-colors dark:bg-[#1E293B]',
            passwordErrorText
              ? 'border-[#EF4444] ring-2 ring-[#EF4444]/15'
              : 'border-[#CBD5E1] focus-within:border-[#0F766E] focus-within:ring-2 focus-within:ring-[#0F766E]/20 dark:border-[#293548] dark:focus-within:border-[#0F766E]',
          ].join(' ')}
        >
          <AppIcon
            name="lock"
            size="sm"
            className="shrink-0 text-[#64748B] dark:text-[#94A3B8]"
          />
          <input
            id="partner-password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onFocus={onInteract}
            onChange={(e) => {
              onInteract();
              onChangePassword(e.target.value);
            }}
            placeholder={t('screens.SetPasswordScreen.passwordPlaceholder')}
            className="h-12 w-full bg-transparent px-2.5 text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={t(
              showPassword
                ? 'screens.LoginScreen.hidePasswordAria'
                : 'screens.LoginScreen.showPasswordAria',
            )}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:bg-[#293548]"
          >
            <AppIcon name={showPassword ? 'eyeOff' : 'eye'} size="sm" />
          </button>
        </div>
        {passwordErrorText && (
          <p role="alert" className="text-[12px] font-semibold text-[#EF4444]">
            {passwordErrorText}
          </p>
        )}
      </div>

      {/* Confirm Password Input */}
      <div data-field-id="confirmPassword" className="space-y-1.5 text-start">
        <label
          htmlFor="partner-confirm-password"
          className="block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
        >
          {t('screens.SetPasswordScreen.confirmPasswordLabel')}
        </label>
        <div
          className={[
            'flex items-center rounded-xl border bg-white px-3 transition-colors dark:bg-[#1E293B]',
            confirmErrorText
              ? 'border-[#EF4444] ring-2 ring-[#EF4444]/15'
              : 'border-[#CBD5E1] focus-within:border-[#0F766E] focus-within:ring-2 focus-within:ring-[#0F766E]/20 dark:border-[#293548] dark:focus-within:border-[#0F766E]',
          ].join(' ')}
        >
          <AppIcon
            name="lock"
            size="sm"
            className="shrink-0 text-[#64748B] dark:text-[#94A3B8]"
          />
          <input
            id="partner-confirm-password"
            type={showConfirm ? 'text' : 'password'}
            value={confirmPassword}
            onFocus={onInteract}
            onChange={(e) => {
              onInteract();
              onChangeConfirmPassword(e.target.value);
            }}
            placeholder={t(
              'screens.SetPasswordScreen.confirmPasswordPlaceholder',
            )}
            className="h-12 w-full bg-transparent px-2.5 text-[14px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
          />
          <button
            type="button"
            onClick={() => setShowConfirm((prev) => !prev)}
            aria-label={t(
              showConfirm
                ? 'screens.LoginScreen.hidePasswordAria'
                : 'screens.LoginScreen.showPasswordAria',
            )}
            className="cursor-pointer rounded-lg p-1 text-[#64748B] hover:bg-slate-100 dark:text-[#94A3B8] dark:hover:bg-[#293548]"
          >
            <AppIcon name={showConfirm ? 'eyeOff' : 'eye'} size="sm" />
          </button>
        </div>
        {confirmErrorText && (
          <p role="alert" className="text-[12px] font-semibold text-[#EF4444]">
            {confirmErrorText}
          </p>
        )}
      </div>

      {/* Live Strength Bar & Checklist */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]">
            {t('screens.SetPasswordScreen.strengthPrefix')}{' '}
            <span className={strengthTextColor}>{t(strengthLabelKey)}</span>
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((segment) => (
            <span
              key={segment}
              className={[
                'h-1.5 rounded-full transition-colors',
                segment <= filledSegments
                  ? activeBarColor
                  : 'bg-[#E2E8F0] dark:bg-[#293548]',
              ].join(' ')}
            />
          ))}
        </div>

        <ul className="space-y-1.5 pt-1">
          {ruleItems.map((item) => (
            <li
              key={item.label}
              className={[
                'flex items-center gap-2 text-[12px] font-semibold transition-colors',
                item.passed
                  ? 'text-[#16A34A] dark:text-[#22C55E]'
                  : 'text-[#64748B] dark:text-[#94A3B8]',
              ].join(' ')}
            >
              <AppIcon
                name="check"
                size="xs"
                className={
                  item.passed
                    ? 'text-[#16A34A] dark:text-[#22C55E]'
                    : 'text-[#94A3B8] dark:text-[#64748B]'
                }
              />
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
