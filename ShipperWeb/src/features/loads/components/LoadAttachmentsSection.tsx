import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { type ChangeEvent, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { DocumentTypeItem, LoadAttachmentDto } from '../types/loads.types.ts';

export interface LoadAttachmentsSectionProps {
  attachments: LoadAttachmentDto[];
  documentTypes: DocumentTypeItem[];
  lang: 'ar' | 'en';
  isEditing: boolean;
  uploading: boolean;
  cargoPhotoRequired: boolean;
  limits: {
    maxPhotos: number;
    maxDocs: number;
    maxPhotoSizeMb: number;
    maxDocSizeMb: number;
  };
  onUpload: (
    category: 'CargoPhoto' | 'SupportingDocument',
    file: File,
    documentTypeId?: string | null,
    customDocumentTypeName?: string | null,
  ) => Promise<void>;
  onUpdateCustomDocName: (
    attachmentId: string,
    customDocumentTypeName: string,
  ) => Promise<void>;
  onDelete: (attachmentId: string) => Promise<void>;
  onPreview: (attachment: LoadAttachmentDto) => Promise<void>;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function LoadAttachmentsSection({
  attachments,
  documentTypes,
  lang,
  isEditing,
  uploading,
  cargoPhotoRequired,
  limits,
  onUpload,
  onUpdateCustomDocName,
  onDelete,
  onPreview,
}: LoadAttachmentsSectionProps) {
  const { t } = useTranslation('loads');
  const uid = useId();
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedDocTypeId, setSelectedDocTypeId] = useState<string>('');
  const [customDocName, setCustomDocName] = useState<string>('');
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editingDocName, setEditingDocName] = useState<string>('');

  const photos = attachments.filter((a) => a.attachmentCategory === 'CargoPhoto');
  const docs = attachments.filter(
    (a) => a.attachmentCategory === 'SupportingDocument',
  );

  const effectiveDocTypeId =
    selectedDocTypeId || documentTypes[0]?.documentTypeId || '';
  const selectedDocType = documentTypes.find(
    (d) => d.documentTypeId === effectiveDocTypeId,
  );
  const requiresCustomDocName = selectedDocType?.requiresCustomDescription ?? false;

  const handlePhotoSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await onUpload('CargoPhoto', file);
  };

  const handleDocSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !effectiveDocTypeId) return;
    await onUpload(
      'SupportingDocument',
      file,
      effectiveDocTypeId,
      requiresCustomDocName ? customDocName.trim() : null,
    );
    if (requiresCustomDocName) setCustomDocName('');
  };

  const resolveDocLabel = (att: LoadAttachmentDto) => {
    const dt = documentTypes.find((d) => d.documentTypeId === att.documentTypeId);
    const base = dt ? (lang === 'en' ? dt.nameEn : dt.nameAr) : '—';
    return att.customDocumentTypeName
      ? `${base} — ${att.customDocumentTypeName}`
      : base;
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2 rounded-[12px] border border-info-border bg-info-soft p-3 text-[12.5px] font-semibold text-info-strong">
        <AppIcon name="shieldCheck" size="sm" className="mt-0.5 shrink-0" />
        <span>{t('editor.attachments.photosPrivacyNotice')}</span>
      </div>

      {/* Cargo Photos */}
      <div data-validation-field="cargoPhotos">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <AppIcon name="eye" size="sm" className="text-primary" />
            <h3 className="text-[14.5px] font-extrabold text-ink">
              {t('editor.attachments.photosTitle')}
            </h3>
            <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[12px] font-bold text-ink-muted tabular-nums">
              {photos.length} / {limits.maxPhotos}
            </span>
            {cargoPhotoRequired && (
              <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-[11.5px] font-bold text-warning-strong">
                {t('editor.attachments.photoRequiredBadge')}
              </span>
            )}
          </div>

          {isEditing && photos.length < limits.maxPhotos && (
            <>
              <input
                ref={photoInputRef}
                id={`${uid}-photo-file`}
                name="cargoPhotoFile"
                aria-label={t('editor.attachments.addPhotoBtn')}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handlePhotoSelected(e)}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => photoInputRef.current?.click()}
                className="shipper-btn-press inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary bg-primary-soft px-3 text-[13px] font-bold text-primary-text hover:bg-primary/15 disabled:opacity-50"
              >
                <AppIcon name="plus" size="xs" />
                <span>
                  {uploading
                    ? t('editor.attachments.uploadingBtn')
                    : t('editor.attachments.addPhotoBtn')}
                </span>
              </button>
            </>
          )}
        </div>

        <p className="mb-3 text-[12px] font-medium text-ink-muted">
          {t('editor.attachments.photosHint', { maxMb: limits.maxPhotoSizeMb })}
        </p>

        {photos.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-line bg-surface-subtle p-3.5 text-[13px] font-semibold text-ink-muted">
            {cargoPhotoRequired
              ? t('editor.attachments.photosEmptyRequired')
              : t('editor.attachments.photosEmptyOptional')}
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {photos.map((photo) => (
              <div
                key={photo.attachmentId}
                className="flex items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-ink">
                    #{photo.displayOrder} · {photo.originalFileName}
                  </p>
                  <p className="text-[11.5px] text-ink-muted tabular-nums">
                    {formatFileSize(photo.fileSizeBytes)} · {photo.mimeType}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void onPreview(photo)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 py-1 text-[12px] font-bold text-ink-secondary hover:text-ink"
                  >
                    <AppIcon name="eye" size="xs" />
                    <span>{t('editor.attachments.previewBtn')}</span>
                  </button>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => void onDelete(photo.attachmentId)}
                      className="inline-flex cursor-pointer items-center rounded-[8px] p-1.5 text-danger-strong hover:bg-danger-subtle"
                      aria-label={t('common:actions.delete')}
                    >
                      <AppIcon name="close" size="xs" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Supporting Documents */}
      <div className="border-t border-line-subtle pt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AppIcon name="fileText" size="sm" className="text-primary" />
            <h3 className="text-[14.5px] font-extrabold text-ink">
              {t('editor.attachments.docsTitle')}
            </h3>
            <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[12px] font-bold text-ink-muted tabular-nums">
              {docs.length} / {limits.maxDocs}
            </span>
          </div>
        </div>

        <div className="mb-3 flex items-start gap-2 rounded-[12px] border border-info-border bg-info-soft p-3 text-[12.5px] font-semibold text-info-strong">
          <AppIcon name="shieldCheck" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('editor.attachments.docsPrivacyNotice')}</span>
        </div>

        {isEditing && docs.length < limits.maxDocs && (
          <div className="mb-3 grid gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label
                htmlFor={`${uid}-doc-type`}
                className="mb-1 block text-[12px] font-bold text-ink-secondary"
              >
                {t('editor.attachments.docTypeLabel')}
              </label>
              <SearchableSelect
                id={`${uid}-doc-type`}
                value={effectiveDocTypeId}
                onValueChange={(selectedValue) => setSelectedDocTypeId(selectedValue)}
                className="shipper-input px-3 text-[13px]"
              >
                {documentTypes.map((d) => (
                  <option key={d.documentTypeId} value={d.documentTypeId}>
                    {lang === 'en' ? d.nameEn : d.nameAr}
                  </option>
                ))}
              </SearchableSelect>
            </div>

            {requiresCustomDocName && (
              <div className="sm:col-span-4">
                <label
                  htmlFor={`${uid}-custom-doc`}
                  className="mb-1 block text-[12px] font-bold text-ink-secondary"
                >
                  {t('editor.attachments.customDocNameLabel')}
                </label>
                <input
                  id={`${uid}-custom-doc`}
                  type="text"
                  value={customDocName}
                  onChange={(e) => setCustomDocName(e.target.value)}
                  placeholder={t('editor.attachments.customDocPlaceholder')}
                  className="shipper-input px-3 text-[13px]"
                />
              </div>
            )}

            <div className="flex items-end sm:col-span-3">
              <input
                ref={docInputRef}
                id={`${uid}-doc-file`}
                name="supportingDocumentFile"
                aria-label={t('editor.attachments.addDocBtn')}
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                className="hidden"
                onChange={(e) => void handleDocSelected(e)}
              />
              <button
                type="button"
                disabled={
                  uploading ||
                  !effectiveDocTypeId ||
                  (requiresCustomDocName && !customDocName.trim())
                }
                onClick={() => docInputRef.current?.click()}
                className="shipper-btn-press inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-primary bg-primary-soft px-3 text-[13px] font-bold text-primary-text hover:bg-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <AppIcon name="plus" size="xs" />
                <span>{t('editor.attachments.addDocBtn')}</span>
              </button>
            </div>
          </div>
        )}

        {docs.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-line bg-surface-subtle p-3.5 text-[13px] font-semibold text-ink-muted">
            {t('editor.attachments.docsEmptyOptional')}
          </div>
        ) : (
          <div className="space-y-2">
            {docs.map((doc) => (
              <div
                key={doc.attachmentId}
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-ink">
                    {resolveDocLabel(doc)} · {doc.originalFileName}
                  </p>
                  <p className="text-[11.5px] text-ink-muted tabular-nums">
                    {formatFileSize(doc.fileSizeBytes)} · {doc.mimeType}
                  </p>
                  {editingDocId === doc.attachmentId && (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="text"
                        value={editingDocName}
                        onChange={(e) => setEditingDocName(e.target.value)}
                        className="shipper-input h-[34px] px-2.5 text-[12.5px]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await onUpdateCustomDocName(
                            doc.attachmentId,
                            editingDocName,
                          );
                          setEditingDocId(null);
                        }}
                        className="rounded-[8px] bg-primary px-2.5 py-1 text-[12px] font-bold text-on-accent"
                      >
                        {t('common:actions.save')}
                      </button>
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void onPreview(doc)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 py-1 text-[12px] font-bold text-ink-secondary hover:text-ink"
                  >
                    <AppIcon name="eye" size="xs" />
                    <span>{t('editor.attachments.previewBtn')}</span>
                  </button>
                  {isEditing && doc.customDocumentTypeName !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDocId(doc.attachmentId);
                        setEditingDocName(doc.customDocumentTypeName ?? '');
                      }}
                      className="inline-flex cursor-pointer items-center rounded-[8px] p-1.5 text-ink-secondary hover:bg-surface"
                      aria-label={t('common:actions.edit')}
                    >
                      <AppIcon name="edit" size="xs" />
                    </button>
                  )}
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => void onDelete(doc.attachmentId)}
                      className="inline-flex cursor-pointer items-center rounded-[8px] p-1.5 text-danger-strong hover:bg-danger-subtle"
                      aria-label={t('common:actions.delete')}
                    >
                      <AppIcon name="close" size="xs" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
