import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { type UploadedDocMeta } from '../../../shared/session/shipperSession.ts';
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
  const { t } = useTranslation(['common', 'verification']);
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const localPreviewUrl = value?.previewUrl;

  useEffect(() => {
    if (!isLightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLightboxOpen]);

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
      file,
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

      {value && value.file ? (
        <div
          className={[
            'flex flex-col justify-between gap-3 rounded-xl border bg-white p-3.5 transition-colors duration-150 dark:bg-[#1E293B]',
            errorText
              ? 'hamoola-shake border-[#DC2626] dark:border-[#F87171]'
              : 'border-[#CBD5E1] dark:border-[#334155]',
          ].join(' ')}
        >
          <div className="flex items-center gap-3">
            {localPreviewUrl ? (
              <img
                src={localPreviewUrl}
                alt={title}
                onClick={() => setIsLightboxOpen(true)}
                className="h-12 w-12 shrink-0 cursor-zoom-in rounded-lg border border-[#E2E8F0] object-cover dark:border-[#334155]"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#0F4C81] dark:bg-[#172554] dark:text-[#60A5FA]">
                <AppIcon name="upload" size="md" />
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="truncate text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {title}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <p
                  dir="ltr"
                  className="truncate text-[11.5px] text-[#64748B] tabular-nums dark:text-[#94A3B8]"
                >
                  {value.fileName}
                </p>
              </div>
            </div>
          </div>

          {(localPreviewUrl || !disabled) && (
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-2 dark:border-[#334155]">
              {localPreviewUrl && (
                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12px] font-bold text-[#0F172A] hover:bg-slate-50 dark:border-[#334155] dark:bg-[#131C31] dark:text-[#F1F5F9] dark:hover:bg-[#293548]"
                >
                  <AppIcon name="eye" size="xs" />
                  <span>{t('screens.ProfileDocumentsScreen.attachments.viewImage', { ns: 'verification' })}</span>
                </button>
              )}
              {!disabled && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onInteract();
                      fileInputRef.current?.click();
                    }}
                    className="cursor-pointer rounded-lg border border-[#0F4C81]/30 bg-[#EFF6FF] px-2.5 py-1 text-[12px] font-bold text-[#0F4C81] hover:bg-[#DBEAFE] dark:border-[#38BDF8]/40 dark:bg-[#0369A1]/25 dark:text-[#7DD3FC] dark:hover:bg-[#0284C7]/40"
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
                </>
              )}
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
            'group flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-white px-4 py-5 text-center transition-colors duration-150 focus:outline-none focus-visible:border-[#0F4C81] focus-visible:ring-2 focus-visible:ring-[#0F4C81]/20 dark:bg-[#1E293B]',
            errorText
              ? 'hamoola-shake border-[#DC2626] bg-[#FEF2F2]/40 dark:border-[#F87171] dark:bg-[#7F1D1D]/15'
              : 'border-[#CBD5E1] hover:border-[#0F4C81] hover:bg-[#EFF6FF]/40 dark:border-[#334155] dark:hover:border-[#60A5FA] dark:hover:bg-[#172554]/30',
            disabled ? 'cursor-not-allowed opacity-60' : '',
          ].join(' ')}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#0F4C81] transition-transform duration-150 group-hover:scale-105 dark:bg-[#172554] dark:text-[#60A5FA]">
            <AppIcon name="upload" size="md" />
          </span>
          <span className="text-[13px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {title}
          </span>
          <span className="text-[11.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
            {hint}
          </span>
          <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
            {t('screens.Dropzone.acceptedHint', { ns: 'verification' })}
          </span>
        </button>
      )}

      {errorText && (
        <p role="alert" className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]">
          {errorText}
        </p>
      )}

      {isLightboxOpen && localPreviewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-white dark:border-[#293548] dark:bg-[#131C31]"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3 dark:border-[#293548]">
              <h3 className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {title}
              </h3>
              <button
                type="button"
                aria-label={t('nav.closeMenu')}
                onClick={() => setIsLightboxOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] dark:text-[#94A3B8] dark:hover:bg-[#1E293B]"
              >
                <AppIcon name="close" size="sm" />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#0B1120] p-4">
              <img
                src={localPreviewUrl}
                alt={title}
                className="max-h-[75vh] max-w-full rounded-[10px] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
