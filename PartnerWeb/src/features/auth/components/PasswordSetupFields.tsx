import { useState } from 'react';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

interface PasswordSetupFieldsProps {
  passwordLabel: string;
  confirmLabel: string;
  password: string;
  confirmPassword: string;
  passwordError?: string;
  confirmError?: string;
  onPasswordChange: (val: string) => void;
  onConfirmChange: (val: string) => void;
  onFocusPassword: () => void;
  onFocusConfirm: () => void;
}

export function PasswordSetupFields({
  passwordLabel,
  confirmLabel,
  password,
  confirmPassword,
  passwordError,
  confirmError,
  onPasswordChange,
  onConfirmChange,
  onFocusPassword,
  onFocusConfirm,
}: PasswordSetupFieldsProps) {
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-1.5 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          {passwordLabel}
        </label>
        <div className="relative">
          <input
            dir="ltr"
            type={showPwd ? 'text' : 'password'}
            value={password}
            onFocus={onFocusPassword}
            onChange={(e) => {
              onFocusPassword();
              onPasswordChange(e.target.value);
            }}
            className={`hamoola-ltr-input h-11 w-full rounded-xl border bg-white pe-11 ps-3.5 text-[14px] text-[#0F172A] outline-none focus:border-[#0F4C81] dark:bg-[#0B1120] dark:text-[#F1F5F9] ${
              passwordError ? 'border-rose-500' : 'border-[#CBD5E1] dark:border-[#334155]'
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPwd((v) => !v)}
            className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-[#64748B]"
          >
            <AppIcon name={showPwd ? 'eye-off' : 'eye'} size="sm" />
          </button>
        </div>
        {passwordError && (
          <p className="mt-1.5 text-[12px] font-bold text-rose-600 dark:text-rose-400">
            {passwordError}
          </p>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          {confirmLabel}
        </label>
        <div className="relative">
          <input
            dir="ltr"
            type={showConfirm ? 'text' : 'password'}
            value={confirmPassword}
            onFocus={onFocusConfirm}
            onChange={(e) => {
              onFocusConfirm();
              onConfirmChange(e.target.value);
            }}
            className={`hamoola-ltr-input h-11 w-full rounded-xl border bg-white pe-11 ps-3.5 text-[14px] text-[#0F172A] outline-none focus:border-[#0F4C81] dark:bg-[#0B1120] dark:text-[#F1F5F9] ${
              confirmError ? 'border-rose-500' : 'border-[#CBD5E1] dark:border-[#334155]'
            }`}
          />
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-[#64748B]"
          >
            <AppIcon name={showConfirm ? 'eye-off' : 'eye'} size="sm" />
          </button>
        </div>
        {confirmError && (
          <p className="mt-1.5 text-[12px] font-bold text-rose-600 dark:text-rose-400">
            {confirmError}
          </p>
        )}
      </div>
    </div>
  );
}
