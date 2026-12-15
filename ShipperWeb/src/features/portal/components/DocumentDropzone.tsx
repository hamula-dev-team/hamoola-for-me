import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { UploadedDocMeta } from '../../../shared/session/shipperSession.ts';
import { validateAttachmentFile } from '../../../shared/validation/validators.ts';

interface DocumentDropzoneProps {
  docType: string;
  title: string;
  hint: string;
  value: UploadedDocMeta | null;
  errorText: string | null;
  disabled?: boolean;
  onSelectFile: (doc: UploadedDocMeta) => void;
  onRemoveFile: () => void;
  onFileValidationError: (errorKey: string) => void;
  onInteract: () => void;
}

export function DocumentDropzone({
  docType,
  title,
  hint,
  value,
  errorText,
  disabled = false,
  onSelectFile,
  onRemoveFile,
  onFileValidationError,
  onInteract,
}: DocumentDropzoneProps) {
  const { t } = useTranslation('common');
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    onInteract();
    const validationErr = validateAttachmentFile(file);
    if (validationErr) {
      onFileValidationError(validationErr);
      return;
    }

    const previewUrl = file.type.startsWith('image/')
      ? URL.createObjectURL(file)
      : undefined;

    onSelectFile({
      docType,
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      previewUrl,
    });
  };

  return (
    <div data-field-id={docType} className="space-y-1.5 text-start">
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        disabled={disabled}
        accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={handleFileChange}
        className="sr-only"
      />

      {value ? (
        <div
          className={[
            'flex flex-col justify-between gap-3 rounded-xl border bg-white p-3.5 transition-colors dark:bg-[#1E293B]',
            errorText
              ? 'border-[#DC2626] dark:border-[#F87171]'
              : 'border-[#CBD5E1] dark:border-[#334155]',
          ].join(' ')}
        >
          <div className="flex items-center gap-3">
            {value.previewUrl ? (
              <img
                src={value.previewUrl}
                alt={title}
                className="h-12 w-12 shrink-0 rounded-lg border border-[#E2E8F0] object-cover dark:border-[#334155]"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0F4C81] dark:bg-[#172554] dark:text-[#60A5FA]">
                <AppIcon name="fileText" size="md" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {title}
              </p>
              <p className="truncate text-[12px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                {value.fileName}
              </p>
            </div>
          </div>

          {!disabled && (
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2 dark:border-[#334155]">
              <button
                type="button"
                onClick={() => {
                  onInteract();
                  fileInputRef.current?.click();
                }}
                className="cursor-pointer rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12px] font-bold text-[#0F4C81] hover:bg-slate-50 dark:border-[#334155] dark:bg-[#131C31] dark:text-[#60A5FA] dark:hover:bg-[#293548]"
              >
                {t('actions.replace')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onInteract();
                  onRemoveFile();
                }}
                className="cursor-pointer rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[12px] font-bold text-[#DC2626] hover:bg-[#FEE2E2] dark:border-[#EF4444]/35 dark:bg-[#7F1D1D]/30 dark:text-[#FCA5A5] dark:hover:bg-[#7F1D1D]/50"
              >
                {t('actions.remove')}
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            onInteract();
            fileInputRef.current?.click();
          }}
          className={[
            'flex min-h-[118px] w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-4 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60',
            errorText
              ? 'border-[#DC2626] bg-[#FEF2F2] dark:border-[#F87171] dark:bg-[#7F1D1D]/25'
              : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#0F4C81] hover:bg-[#EFF6FF]/60 dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#60A5FA] dark:hover:bg-[#172554]/40',
          ].join(' ')}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#0F4C81] shadow-xs dark:bg-[#131C31] dark:text-[#60A5FA]">
            <AppIcon name="upload" size="sm" />
          </span>
          <span className="text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {title}
          </span>
          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            {hint}
          </span>
        </button>
      )}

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
