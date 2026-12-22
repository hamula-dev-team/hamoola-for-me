interface OtpBoxesInputProps {
  length: number;
  value: string;
  errorMessage?: string;
  onChange: (nextCode: string) => void;
  onFocusField: () => void;
}

export function OtpBoxesInput({
  length,
  value,
  errorMessage,
  onChange,
  onFocusField,
}: OtpBoxesInputProps) {
  return (
    <div>
      <input
        type="text"
        dir="ltr"
        inputMode="numeric"
        maxLength={length}
        value={value}
        onFocus={onFocusField}
        onChange={(e) => {
          onFocusField();
          onChange(e.target.value.replace(/\D/g, '').slice(0, length));
        }}
        placeholder={'•'.repeat(length)}
        className={`h-12 w-full rounded-xl border bg-white px-4 text-center text-[20px] font-extrabold tracking-[0.4em] text-[#0F172A] outline-none focus:border-[#0F4C81] dark:bg-[#0B1120] dark:text-[#F1F5F9] ${
          errorMessage
            ? 'border-rose-500'
            : 'border-[#CBD5E1] dark:border-[#334155]'
        }`}
      />
      {errorMessage && (
        <p className="mt-1.5 text-[12px] font-bold text-rose-600 dark:text-rose-400">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
