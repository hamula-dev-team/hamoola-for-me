import { useEffect, useRef, useState } from 'react';
import type { CountryCatalogItem } from '../../../shared/api/identityAuthApi.ts';
import { CountryFlagIcon } from '../../../shared/components/icons/CountryFlagIcon.tsx';

interface CountryPhoneFieldProps {
  label: string;
  placeholder: string;
  countries: readonly CountryCatalogItem[];
  countryCode: string;
  phoneNumber: string;
  language: string;
  errorMessage?: string;
  onCountryChange: (dialCode: string) => void;
  onPhoneChange: (digits: string) => void;
  onFocusField: () => void;
  autoComplete?: string;
}

export function CountryPhoneField({
  label,
  placeholder,
  countries,
  countryCode,
  phoneNumber,
  language,
  errorMessage,
  onCountryChange,
  onPhoneChange,
  onFocusField,
  autoComplete = 'tel',
}: CountryPhoneFieldProps) {
  const isEn = language.toLowerCase().startsWith('en');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const selected = countries.find((c) => c.dialCode === countryCode) ?? countries[0];
  const selectedIso = selected?.code ?? 'YE';
  const maxLength = selected?.phoneMaxLength ?? 15;

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div ref={wrapperRef}>
      <label className="mb-1.5 block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
        {label}
      </label>

      <div
        dir="ltr"
        className={`relative flex items-center rounded-xl border bg-white transition-colors dark:bg-[#0B1120] ${
          errorMessage
            ? 'border-rose-500 ring-2 ring-rose-500/15'
            : 'border-[#CBD5E1] focus-within:border-[#0F4C81] dark:border-[#334155]'
        }`}
      >
        <div className="relative shrink-0 border-e border-[#E2E8F0] dark:border-[#334155]">
          <button
            type="button"
            disabled={countries.length === 0}
            onClick={() => {
              onFocusField();
              setDropdownOpen((prev) => !prev);
            }}
            className="flex h-11 cursor-pointer items-center gap-2 px-3 text-[13px] font-bold text-[#0F172A] hover:bg-slate-50 disabled:opacity-60 dark:text-[#F1F5F9] dark:hover:bg-[#1E293B]"
          >
            <CountryFlagIcon isoCode={selectedIso} size={22} />
            <span className="tabular-nums">{countryCode}</span>
          </button>

          {dropdownOpen && countries.length > 0 && (
            <div className="absolute start-0 top-full z-30 mt-1.5 max-h-64 w-60 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-lg dark:border-[#334155] dark:bg-[#131C31]">
              {countries.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    onCountryChange(c.dialCode);
                    setDropdownOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] font-semibold transition-colors ${
                    c.dialCode === countryCode
                      ? 'bg-[#EFF6FF] text-[#0F4C81] dark:bg-[#1E3A8A]/40 dark:text-[#38BDF8]'
                      : 'text-[#0F172A] hover:bg-slate-50 dark:text-[#F1F5F9] dark:hover:bg-[#1E293B]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <CountryFlagIcon isoCode={c.code} size={20} />
                    <span>{isEn ? c.countryNameEn : c.countryNameAr}</span>
                  </span>
                  <span className="text-[12px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                    {c.dialCode}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <input
          type="tel"
          autoComplete={autoComplete}
          dir="ltr"
          inputMode="numeric"
          maxLength={maxLength}
          placeholder={placeholder}
          value={phoneNumber}
          onFocus={onFocusField}
          onChange={(e) => {
            onFocusField();
            onPhoneChange(e.target.value.replace(/\D/g, '').slice(0, maxLength));
          }}
          className="hamoola-ltr-input h-11 min-w-0 flex-1 bg-transparent px-3 text-[14px] font-semibold text-[#0F172A] outline-none tabular-nums dark:text-[#F1F5F9]"
        />
      </div>

      {errorMessage && (
        <p className="mt-1.5 text-[12px] font-bold text-rose-600 dark:text-rose-400">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
