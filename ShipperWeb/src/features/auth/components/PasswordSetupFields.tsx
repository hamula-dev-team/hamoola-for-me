import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { evaluatePasswordRules } from '../../../shared/validation/validators.ts';

interface PasswordSetupFieldsProps {
  password: string;
  confirmPassword: string;
  minLength?: number;
  passwordErrorText: string | null;
  confirmErrorText: string | null;
  onChangePassword: (value: string) => void;
  onChangeConfirmPassword: (value: string) => void;
  onInteract: () => void;
}

export function PasswordSetupFields({
  password,
  confirmPassword,
  minLength = 8,
  passwordErrorText,
  confirmErrorText,
  onChangePassword,
  onChangeConfirmPassword,
  onInteract,
}: PasswordSetupFieldsProps) {
  const { t } = useTranslation('auth');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const effectiveMinLength = Math.max(6, minLength);
  const rules = evaluatePasswordRules(password, confirmPassword, effectiveMinLength);

  const strengthLabelKey = `screens.RegisterScreen.step3.strengthLevels.${rules.strength}`;
  const strengthTextColor =
    rules.strength === 'strong'
      ? 'text-[#15803D] dark:text-[#4ADE80]'
      : rules.strength === 'medium'
        ? 'text-[#B45309] dark:text-[#FBBF24]'
        : 'text-[#64748B] dark:text-[#94A3B8]';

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
      ? 'bg-[#15803D]'
      : rules.strength === 'medium'
        ? 'bg-[#F59E0B]'
        : 'bg-[#DC2626]';

  const ruleItems = [
    {
      passed: rules.hasMinLength,
      label: t('screens.RegisterScreen.step3.rules.minLengthDynamic', {
        min: effectiveMinLength,
      }),
    },
    {
      passed: rules.hasLettersAndNumbers,
      label: t('screens.RegisterScreen.step3.rules.lettersAndNumbers'),
    },
    {
      passed: rules.matchesConfirm,
      label: t('screens.RegisterScreen.step3.rules.match'),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Password Input */}
      <div data-field-id="password" className="space-y-1.5 text-start">
        <label
          htmlFor="password"
          className="block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
        >
          {t('screens.RegisterScreen.step3.passwordLabel')}
        </label>
        <div
          className={[
            'flex items-center rounded-xl border bg-white px-3 transition-colors dark:bg-[#1E293B]',
            passwordErrorText
              ? 'border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]'
              : 'border-[#CBD5E1] focus-within:border-[#0F4C81] focus-within:ring-2 focus-within:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus-within:border-[#60A5FA]',
          ].join(' ')}
        >
          <AppIcon
            name="lock"
            size="sm"
            className="shrink-0 text-[#64748B] dark:text-[#94A3B8]"
          />
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onFocus={onInteract}
            onChange={(e) => {
              onInteract();
              onChangePassword(e.target.value);
            }}
            placeholder={t('screens.RegisterScreen.step3.passwordPlaceholder')}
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
          <p
            role="alert"
            className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
          >
            {passwordErrorText}
          </p>
        )}
      </div>

      {/* Confirm Password Input */}
      <div data-field-id="confirmPassword" className="space-y-1.5 text-start">
        <label
          htmlFor="confirmPassword"
          className="block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
        >
          {t('screens.RegisterScreen.step3.confirmPasswordLabel')}
        </label>
        <div
          className={[
            'flex items-center rounded-xl border bg-white px-3 transition-colors dark:bg-[#1E293B]',
            confirmErrorText
              ? 'border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]'
              : 'border-[#CBD5E1] focus-within:border-[#0F4C81] focus-within:ring-2 focus-within:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus-within:border-[#60A5FA]',
          ].join(' ')}
        >
          <AppIcon
            name="lock"
            size="sm"
            className="shrink-0 text-[#64748B] dark:text-[#94A3B8]"
          />
          <input
            id="confirmPassword"
            type={showConfirm ? 'text' : 'password'}
            value={confirmPassword}
            onFocus={onInteract}
            onChange={(e) => {
              onInteract();
              onChangeConfirmPassword(e.target.value);
            }}
            placeholder={t(
              'screens.RegisterScreen.step3.confirmPasswordPlaceholder',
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
          <p
            role="alert"
            className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
          >
            {confirmErrorText}
          </p>
        )}
      </div>

      {/* Live Strength Indicator & Checklist */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-1 items-center gap-1.5">
            {[1, 2, 3].map((segment) => (
              <span
                key={segment}
                className={[
                  'h-1.5 flex-1 rounded-full transition-colors',
                  segment <= filledSegments
                    ? activeBarColor
                    : 'bg-[#E2E8F0] dark:bg-[#293548]',
                ].join(' ')}
              />
            ))}
          </div>
          <p className="text-[12px] font-bold text-[#475569] dark:text-[#CBD5E1]">
            {t('screens.RegisterScreen.step3.strengthPrefix')}{' '}
            <span className={strengthTextColor}>{t(strengthLabelKey)}</span>
          </p>
        </div>

        <ul className="space-y-1.5">
          {ruleItems.map((item) => (
            <li
              key={item.label}
              className={[
                'flex items-center gap-2 text-[12px] font-semibold transition-colors',
                item.passed
                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                  : 'text-[#64748B] dark:text-[#94A3B8]',
              ].join(' ')}
            >
              <AppIcon
                name="check"
                size="xs"
                className={
                  item.passed
                    ? 'text-[#15803D] dark:text-[#4ADE80]'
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
