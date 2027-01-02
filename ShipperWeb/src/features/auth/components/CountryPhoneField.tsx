import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CountryFlagIcon } from '../../../shared/components/icons/CountryFlagIcon.tsx';
import {
  type CountryOption,
  normalizePhoneDigits,
} from '../../../shared/validation/validators.ts';
import { useCountriesCatalog } from '../hooks/useCountriesCatalog.ts';

interface CountryPhoneFieldProps {
  id: string;
  label: string;
  selectedCountry: CountryOption;
  phoneValue: string;
  errorText: string | null;
  onSelectCountry: (country: CountryOption) => void;
  onChangePhone: (digits: string) => void;
  onFocusPhone: () => void;
  autoComplete?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

export function CountryPhoneField({
  id,
  label,
  selectedCountry,
  phoneValue,
  errorText,
  onSelectCountry,
  onChangePhone,
  onFocusPhone,
  autoComplete = 'tel',
  inputRef,
}: CountryPhoneFieldProps) {
  const { i18n } = useTranslation('common');
  const countries = useCountriesCatalog(i18n.language);
  const isEn = i18n.language.toLowerCase().startsWith('en');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleDigitsChange = (raw: string) => {
    const clean = normalizePhoneDigits(raw).slice(0, selectedCountry.maxLength);
    onChangePhone(clean);
  };

  return (
    <div ref={wrapperRef} className="space-y-1.5 text-start">
      <label
        htmlFor={id}
        className="block text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
      >
        {label}
      </label>

      <div
        dir="ltr"
        className={[
          'relative flex items-center rounded-xl border bg-white transition-colors dark:bg-[#1E293B]',
          errorText
            ? 'border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]'
            : 'border-[#CBD5E1] focus-within:border-[#0F4C81] focus-within:ring-2 focus-within:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus-within:border-[#60A5FA]',
        ].join(' ')}
      >
        {/* Country Selector */}
        <div className="relative shrink-0 border-e border-[#E2E8F0] dark:border-[#334155]">
          <button
            type="button"
            onClick={() => {
              onFocusPhone();
              setDropdownOpen((prev) => !prev);
            }}
            className="flex h-12 cursor-pointer items-center gap-2 px-3 text-[13px] font-bold text-[#0F172A] hover:bg-slate-50 dark:text-[#F1F5F9] dark:hover:bg-[#293548]"
          >
            <CountryFlagIcon isoCode={selectedCountry.isoCode} size={22} />
            <span className="tabular-nums">{selectedCountry.dialCode}</span>
            <AppIcon
              name="chevronDown"
              size="xs"
              className="text-[#64748B] dark:text-[#94A3B8]"
            />
          </button>

          {dropdownOpen && (
            <div className="absolute start-0 top-full z-30 mt-1.5 max-h-64 w-56 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-lg dark:border-[#334155] dark:bg-[#131C31]">
              {countries.map((country) => (
                <button
                  key={country.isoCode}
                  type="button"
                  onClick={() => {
                    onSelectCountry(country);
                    setDropdownOpen(false);
                  }}
                  className={[
                    'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] font-semibold transition-colors',
                    country.isoCode === selectedCountry.isoCode
                      ? 'bg-[#EFF6FF] text-[#0F4C81] dark:bg-[#1E3A8A]/40 dark:text-[#60A5FA]'
                      : 'text-[#0F172A] hover:bg-slate-50 dark:text-[#F1F5F9] dark:hover:bg-[#1E293B]',
                  ].join(' ')}
                >
                  <span className="flex items-center gap-2">
                    <CountryFlagIcon isoCode={country.isoCode} size={20} />
                    <span>
                      {isEn ? country.countryNameEn : country.countryNameAr}
                    </span>
                  </span>
                  <span className="text-[12px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                    {country.dialCode}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Numeric Phone Input (LTR digits, reading-direction aligned) */}
        <input
          ref={inputRef}
          id={id}
          type="tel"
          autoComplete={autoComplete}
          inputMode="numeric"
          dir="ltr"
          value={phoneValue}
          onFocus={onFocusPhone}
          onChange={(e) => handleDigitsChange(e.target.value)}
          placeholder={selectedCountry.placeholder}
          className="hamoola-ltr-input h-12 w-full bg-transparent px-3 text-[14.5px] font-semibold text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none tabular-nums dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
        />
      </div>

      {errorText && (
        <p
          role="alert"
          className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]"
        >
          {errorText}
        </p>
      )}
    </div>
  );
}
