import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon, type AppIconName } from '../../../shared/components/icons/AppIcon.tsx';
import { type UploadedDocMeta } from '../../../shared/session/shipperSession.ts';
import { validateAttachmentFile } from '../../../shared/validation/validators.ts';

interface IdentityAttachmentCardProps {
  docType: 'ID_FRONT' | 'ID_BACK' | 'SELFIE_WITH_ID';
  label: string;
  placeholderIcon: Extract<
    AppIconName,
    'idFrontPlaceholder' | 'idBackPlaceholder' | 'selfieWithIdPlaceholder'
  >;
  value: UploadedDocMeta | null;
  readOnly?: boolean;
  errorText: string | null;
  onSelectFile: (doc: UploadedDocMeta) => void;
  onFileValidationError: (errorKey: string) => void;
  onInteract: () => void;
}

/**
 * Privacy-preserving ID attachment card:
 * - Never fetches, restores, or exposes saved server images/status to the applicant.
 * - Renders cleanly as a fresh empty upload card until a local file is selected in this session.
 * - Newly selected local files show thumbnail + full-size lightbox ("عرض الصورة") + replace button.
 */
export function IdentityAttachmentCard({
  docType,
  label,
  placeholderIcon,
  value,
  readOnly = false,
  errorText,
  onSelectFile,
  onFileValidationError,
  onInteract,
}: IdentityAttachmentCardProps) {
  const { t } = useTranslation(['verification', 'common']);
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const localPreviewUrl = value?.previewUrl;

  useEffect(() => {
    if (!isLightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen]);

  const openPicker = () => {
    if (readOnly) return;
    onInteract();
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || readOnly) return;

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
    <div data-field-id={docType} className="space-y-2 text-start">
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        disabled={readOnly}
        accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={handleFileChange}
        className="sr-only"
      />

      <div
        className={[
          'flex w-full flex-col overflow-hidden rounded-[12px] border bg-[#F8FAFC] transition-colors duration-150 dark:bg-[#0B1120]',
          errorText
            ? 'border-[#DC2626] dark:border-[#F87171]'
            : 'border-[#CBD5E1] dark:border-[#293548]',
          readOnly ? 'opacity-85' : '',
        ].join(' ')}
      >
        {/* Top Visual Area */}
        <div
          onClick={!localPreviewUrl && !readOnly ? openPicker : undefined}
          className={[
            'relative flex h-[142px] w-full items-center justify-center overflow-hidden bg-[#F8FAFC] p-3 dark:bg-[#0B1120]',
            !localPreviewUrl && !readOnly ? 'cursor-pointer' : '',
          ].join(' ')}
        >
          {localPreviewUrl ? (
            <img
              src={localPreviewUrl}
              alt={label}
              onClick={() => setIsLightboxOpen(true)}
              className="h-full w-full cursor-zoom-in rounded-[8px] object-cover"
            />
          ) : (
            <AppIcon
              name={placeholderIcon}
              customSize={106}
              className="text-[#64748B]/75 transition-colors duration-150 hover:text-[#0F4C81] dark:text-[#94A3B8]/85 dark:hover:text-[#F1F5F9]"
            />
          )}
        </div>

        {/* Title Footer */}
        <div
          onClick={!localPreviewUrl && !readOnly ? openPicker : undefined}
          className={[
            'flex min-h-[42px] w-full items-center justify-center gap-2 border-t border-[#E2E8F0] bg-white px-3 py-2 text-[13px] font-semibold text-[#0F172A] dark:border-[#293548] dark:bg-[#131C31] dark:text-[#F1F5F9]',
            !localPreviewUrl && !readOnly ? 'cursor-pointer' : '',
          ].join(' ')}
        >
          <AppIcon
            name="camera"
            size="sm"
            strokeWidth={1.5}
            className="shrink-0 text-[#64748B] dark:text-[#94A3B8]"
          />
          <span className="truncate">{label}</span>
        </div>

        {/* Action Row shown ONLY when a new local image was picked in this session */}
        {localPreviewUrl && (
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 dark:border-[#293548] dark:bg-[#0B1120]">
            <button
              type="button"
              onClick={() => setIsLightboxOpen(true)}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#CBD5E1] bg-white px-3 py-1 text-[12px] font-bold text-[#0F172A] transition-colors hover:bg-[#F1F5F9] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155] dark:focus-visible:ring-[#38BDF8]"
            >
              <AppIcon name="eye" size="xs" strokeWidth={1.6} />
              <span>{t('screens.ProfileDocumentsScreen.attachments.viewImage')}</span>
            </button>

            {!readOnly && (
              <button
                type="button"
                onClick={openPicker}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#0F4C81]/30 bg-[#EFF6FF] px-3 py-1 text-[12px] font-bold text-[#0F4C81] transition-colors hover:bg-[#DBEAFE] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F4C81] dark:border-[#38BDF8]/40 dark:bg-[#0369A1]/25 dark:text-[#7DD3FC] dark:hover:bg-[#0284C7]/40 dark:focus-visible:ring-[#38BDF8]"
              >
                <AppIcon name="upload" size="xs" strokeWidth={1.6} />
                <span>{t('screens.ProfileDocumentsScreen.attachments.replace')}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {errorText && (
        <p role="alert" className="text-[12px] font-semibold text-[#DC2626] dark:text-[#F87171]">
          {errorText}
        </p>
      )}

      {/* Full-Size Local Image Lightbox Modal */}
      {isLightboxOpen && localPreviewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={label}
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[16px] border border-[#E2E8F0] bg-white dark:border-[#293548] dark:bg-[#131C31]"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3 dark:border-[#293548]">
              <h3 className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {label}
              </h3>
              <button
                type="button"
                aria-label={t('nav.closeMenu', { ns: 'common' })}
                onClick={() => setIsLightboxOpen(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-[#F1F5F9]"
              >
                <AppIcon name="close" size="sm" />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#0B1120] p-4">
              <img
                src={localPreviewUrl}
                alt={label}
                className="max-h-[75vh] max-w-full rounded-[10px] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
