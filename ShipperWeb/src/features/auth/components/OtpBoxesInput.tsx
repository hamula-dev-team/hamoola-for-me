import { useRef } from 'react';

interface OtpBoxesInputProps {
  digits: string[];
  length?: number;
  hasError: boolean;
  onChangeDigits: (next: string[]) => void;
  onInteract: () => void;
}

export function OtpBoxesInput({
  digits,
  length = 6,
  hasError,
  onChangeDigits,
  onInteract,
}: OtpBoxesInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const lastIndex = Math.max(0, length - 1);

  const handleChange = (index: number, raw: string) => {
    onInteract();
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      onChangeDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, length).split('');
      const next = Array.from({ length }, (_, i) => pasted[i] ?? '');
      onChangeDigits(next);
      const focusIdx = Math.min(pasted.length, lastIndex);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    onChangeDigits(next);
    if (index < lastIndex) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      onInteract();
      const next = [...digits];
      next[index - 1] = '';
      onChangeDigits(next);
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < lastIndex) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData('text').replace(/\D/g, '');
    if (!text) return;
    event.preventDefault();
    onInteract();
    const chars = text.slice(0, length).split('');
    const next = Array.from({ length }, (_, i) => chars[i] ?? '');
    onChangeDigits(next);
    inputRefs.current[Math.min(chars.length, lastIndex)]?.focus();
  };

  return (
    <div dir="ltr" className="flex items-center justify-center gap-2 sm:gap-2.5">
      {digits.map((digit, index) => (
        <input
          key={index}
          id={`otp-digit-${index + 1}`}
          name={`otpDigit${index + 1}`}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={length}
          value={digit}
          onFocus={onInteract}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          aria-label={String(index + 1)}
          className={[
            'h-13 w-11 rounded-xl border bg-white text-center text-[20px] font-bold text-[#0F172A] transition-all focus:outline-none tabular-nums dark:bg-[#1E293B] dark:text-[#F1F5F9] sm:h-14 sm:w-12',
            hasError
              ? 'border-2 border-[#DC2626] ring-2 ring-[#DC2626]/15 dark:border-[#F87171]'
              : 'border-[#CBD5E1] focus:border-2 focus:border-[#0F4C81] focus:ring-2 focus:ring-[#0F4C81]/15 dark:border-[#334155] dark:focus:border-[#60A5FA]',
          ].join(' ')}
        />
      ))}
    </div>
  );
}
