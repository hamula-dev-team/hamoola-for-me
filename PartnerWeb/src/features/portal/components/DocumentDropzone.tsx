import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { UploadedDocMeta } from '../../../shared/session/partnerSession.ts';
import { validateAttachmentFile } from '../../../shared/validation/validators.ts';

interface DocumentDropzoneProps {
  docType: string;
  title: string;
  hint?: string;
  value: UploadedDocMeta | null;
  errorText: string | null;
  disabled?: boolean;
  orangeHighlight?: boolean;
  compact?: boolean;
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
  orangeHighlight = false,
  compact = false,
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
            'flex flex-col justify-between gap-2 rounded-xl border bg-white p-3 transition-colors dark:bg-[#1E293B]',
            errorText
              ? 'border-[#EF4444]'
              : orangeHighlight
                ? 'border-[#EA580C]'
                : 'border-[#CBD5E1] dark:border-[#293548]',
          ].join(' ')}
        >
          <div className="flex items-center gap-2.5">
            {value.previewUrl ? (
              <img
                src={value.previewUrl}
                alt={title}
                className="h-10 w-10 shrink-0 rounded-lg border border-[#E2E8F0] object-cover dark:border-[#293548]"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0F766E]/10 text-[#0F766E] dark:bg-[#0F766E]/25 dark:text-[#2DD4BF]">
                <AppIcon name="fileText" size="sm" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {title}
              </p>
              <p className="truncate text-[11px] text-[#64748B] tabular-nums dark:text-[#94A3B8]">
                {value.fileName}
              </p>
            </div>
          </div>

          {!disabled && (
            <div className="flex items-center justify-end gap-1.5 border-t border-slate-100 pt-2 dark:border-[#293548]">
              <button
                type="button"
                onClick={() => {
                  onInteract();
                  fileInputRef.current?.click();
                }}
                className="cursor-pointer rounded-md border border-[#CBD5E1] bg-white px-2 py-0.5 text-[11px] font-bold text-[#0F766E] hover:bg-slate-50 dark:border-[#293548] dark:bg-[#131C31] dark:text-[#2DD4BF]"
              >
                {t('actions.replace')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onInteract();
                  onRemoveFile();
                }}
                className="cursor-pointer rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-bold text-[#DC2626] dark:border-[#EF4444]/35 dark:bg-[#7F1D1D]/30 dark:text-[#FCA5A5]"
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
            'flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60',
            compact ? 'min-h-[78px] px-2.5 py-2.5' : 'min-h-[112px] p-5',
            errorText
              ? 'border-[#EF4444] bg-[#FEF2F2] dark:bg-[#7F1D1D]/25'
              : orangeHighlight
                ? 'border-[#EA580C]/70 bg-[#FFF7ED] hover:border-[#EA580C] dark:border-[#EA580C]/60 dark:bg-[#EA580C]/10'
                : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#0F766E] hover:bg-[#0F766E]/5 dark:border-[#293548] dark:bg-[#1E293B]/40 dark:hover:border-[#0F766E]',
          ].join(' ')}
        >
          <span
            className={[
              'flex items-center justify-center rounded-full',
              compact ? 'h-7 w-7' : 'h-9 w-9',
              orangeHighlight
                ? 'bg-[#EA580C]/15 text-[#EA580C]'
                : 'text-[#64748B] dark:text-[#94A3B8]',
            ].join(' ')}
          >
            <AppIcon name="upload" size={compact ? 'xs' : 'md'} />
          </span>
          <span
            className={[
              'font-bold text-[#0F172A] dark:text-[#F1F5F9]',
              compact ? 'text-[12px]' : 'text-[13.5px]',
            ].join(' ')}
          >
            {title}
          </span>
          {hint ? (
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {hint}
            </span>
          ) : null}
        </button>
      )}

      {errorText && (
        <p role="alert" className="text-[11.5px] font-semibold text-[#EF4444]">
          {errorText}
        </p>
      )}
    </div>
  );
}
