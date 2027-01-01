import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PartnerActorHeadersContext } from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import type { DocumentTypeDto } from '../../marketplace/types/catalogs.types.ts';
import { fetchOutboundAttachmentBlob } from '../api/outboundLoadsApi.ts';
import type { OutboundAttachmentDto } from '../types/outboundLoads.types.ts';

export interface OutboundStepAttachmentsProps {
  lang: 'ar' | 'en';
  loadId: string | null;
  actor: PartnerActorHeadersContext;
  documentTypes: DocumentTypeDto[];
  attachments: OutboundAttachmentDto[];
  uploading: boolean;
  limits?: {
    maxPhotos: number;
    maxDocs: number;
    maxPhotoSizeMb?: number;
    maxDocSizeMb?: number;
  };
  onUpload: (
    file: File,
    category: 'CargoPhoto' | 'SupportingDocument',
    documentTypeId: string | null,
    customDocumentTypeName?: string | null,
  ) => Promise<void>;
  onDelete: (attachmentId: string) => Promise<void>;
}

function AttachmentThumb({
  loadId,
  item,
  actor,
}: {
  loadId: string;
  item: OutboundAttachmentDto;
  actor: PartnerActorHeadersContext;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const isImage = item.mimeType.startsWith('image/');

  useEffect(() => {
    if (!isImage || item.scanStatus === 'Quarantined' || item.scanStatus === 'Pending') return;
    const ctrl = new AbortController();
    let objectUrl: string | null = null;
    void fetchOutboundAttachmentBlob(loadId, item.attachmentId, actor, ctrl.signal)
      .then((blob) => {
        if (ctrl.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => undefined);
    return () => {
      ctrl.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [actor, isImage, item.attachmentId, item.scanStatus, loadId]);

  if (isImage && url) {
    return (
      <img
        src={url}
        alt={item.originalFileName}
        className="h-32 w-full rounded-[10px] object-cover"
      />
    );
  }

  return (
    <div className="flex h-32 w-full flex-col items-center justify-center rounded-[10px] bg-surface-subtle text-ink-muted">
      <AppIcon name="file-text" size="lg" />
      <span className="mt-1 text-[11px] font-bold uppercase">{item.fileExtension || 'DOC'}</span>
    </div>
  );
}

export function OutboundStepAttachments({
  lang,
  loadId,
  actor,
  documentTypes,
  attachments,
  uploading,
  limits,
  onUpload,
  onDelete,
}: OutboundStepAttachmentsProps) {
  const { t } = useTranslation('outboundLoads');
  const maxPhotos = limits?.maxPhotos ?? 6;
  const maxDocs = limits?.maxDocs ?? 5;
  const [selectedDocType, setSelectedDocType] = useState<string>(
    documentTypes[0]?.documentTypeId ?? '',
  );
  const [customDocName, setCustomDocName] = useState('');
  const [customDocError, setCustomDocError] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<OutboundAttachmentDto | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);

  const activeDocType = documentTypes.find((dt) => dt.documentTypeId === selectedDocType) as
    | (DocumentTypeDto & { requiresCustomDescription?: boolean })
    | undefined;
  const requiresCustomDocName = Boolean(activeDocType?.requiresCustomDescription);

  useEffect(() => {
    if (!previewItem || !loadId) {
      setPreviewUrl(null);
      setPreviewError(false);
      return;
    }
    if (previewItem.scanStatus === 'Quarantined' || previewItem.scanStatus === 'Pending') {
      setPreviewUrl(null);
      setPreviewError(true);
      return;
    }
    const ctrl = new AbortController();
    let objectUrl: string | null = null;
    setPreviewError(false);
    void fetchOutboundAttachmentBlob(loadId, previewItem.attachmentId, actor, ctrl.signal)
      .then((blob) => {
        if (ctrl.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setPreviewError(true);
      });
    return () => {
      ctrl.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [actor, loadId, previewItem]);

  if (!loadId) {
    return (
      <section className="partner-surface-card rounded-[16px] p-8 text-center">
        <span className="icon-chip icon-chip--primary mx-auto mb-3">
          <AppIcon name="file-text" size="md" />
        </span>
        <p className="text-[14px] font-bold text-ink">{t('editor.attachmentsNeedSave')}</p>
      </section>
    );
  }

  const photos = attachments.filter((a) => a.attachmentCategory === 'CargoPhoto');
  const docs = attachments.filter((a) => a.attachmentCategory === 'SupportingDocument');

  return (
    <div className="space-y-5">
      {/* Cargo Photos Visual Grid */}
      <section className="partner-surface-card space-y-4 rounded-[16px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-extrabold text-ink">
            {t('editor.photosTitle')} ({photos.length}/{maxPhotos})
          </h3>
          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover">
            <AppIcon name="plus" size="xs" />
            <span>{t('editor.uploadPhoto')}</span>
            <input
              id="outbound-upload-photo"
              name="cargoPhoto"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading || photos.length >= maxPhotos}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void onUpload(file, 'CargoPhoto', null);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {photos.length === 0 ? (
          <p className="rounded-[12px] border border-dashed border-line p-6 text-center text-[13px] text-ink-muted">
            {t('editor.noPhotos')}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {photos.map((photo) => (
              <div
                key={photo.attachmentId}
                className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-2.5"
              >
                <AttachmentThumb loadId={loadId} item={photo} actor={actor} />
                <p className="truncate text-[12px] font-bold text-ink">{photo.originalFileName}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {photo.scanStatus === 'Quarantined' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-subtle px-2 py-0.5 text-[10.5px] font-bold text-danger-strong">
                      <AppIcon name="alertTriangle" size="xs" />
                      <span>{t('editor.quarantinedBadge')}</span>
                    </span>
                  )}
                  {photo.legalHoldActive && (
                    <span
                      title={photo.legalHoldReason ?? undefined}
                      className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-soft px-2 py-0.5 text-[10.5px] font-bold text-warning-strong"
                    >
                      <AppIcon name="lock" size="xs" />
                      <span>{t('editor.legalHoldBadge')}</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  {photo.scanStatus !== 'Quarantined' && photo.scanStatus !== 'Pending' ? (
                    <button
                      type="button"
                      onClick={() => setPreviewItem(photo)}
                      className="cursor-pointer text-[12px] font-bold text-primary-text hover:underline"
                    >
                      {t('editor.previewFile')}
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-ink-muted">
                      {t('editor.previewUnavailable')}
                    </span>
                  )}
                  {!photo.legalHoldActive && (
                    <button
                      type="button"
                      onClick={() => void onDelete(photo.attachmentId)}
                      className="cursor-pointer text-[12px] font-bold text-danger-strong hover:underline"
                    >
                      {t('editor.deleteFile')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Supporting Documents Grid */}
      <section className="partner-surface-card space-y-4 rounded-[16px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[14.5px] font-extrabold text-ink">
            {t('editor.docsTitle')} ({docs.length}/{maxDocs})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {documentTypes.length > 0 && (
              <select
                id="outbound-doc-type"
                name="documentTypeId"
                aria-label={t('editor.docType')}
                value={selectedDocType}
                onChange={(e) => {
                  setSelectedDocType(e.target.value);
                  setCustomDocError(null);
                }}
                className="min-h-[38px] rounded-[10px] border border-line bg-canvas px-3 text-[12.5px] text-ink outline-none focus:border-primary"
              >
                {documentTypes.map((dt) => (
                  <option key={dt.documentTypeId} value={dt.documentTypeId}>
                    {lang === 'en' ? dt.nameEn : dt.nameAr}
                  </option>
                ))}
              </select>
            )}
            {requiresCustomDocName && (
              <input
                id="outbound-custom-doc-name"
                name="customDocumentTypeName"
                type="text"
                aria-label={t('editor.customDocTypeName')}
                placeholder={t('editor.customDocTypePlaceholder')}
                value={customDocName}
                onChange={(e) => {
                  setCustomDocName(e.target.value);
                  setCustomDocError(null);
                }}
                className="min-h-[38px] rounded-[10px] border border-line bg-canvas px-3 text-[12.5px] text-ink outline-none focus:border-primary"
              />
            )}
            <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[12.5px] font-bold text-primary-text hover:bg-primary hover:text-on-accent">
              <AppIcon name="plus" size="xs" />
              <span>{t('editor.uploadDoc')}</span>
              <input
                id="outbound-upload-doc"
                name="supportingDocument"
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                disabled={uploading || docs.length >= maxDocs}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  if (requiresCustomDocName && !customDocName.trim()) {
                    setCustomDocError(t('editor.customDocTypeRequired'));
                    return;
                  }
                  void onUpload(
                    file,
                    'SupportingDocument',
                    selectedDocType || null,
                    requiresCustomDocName ? customDocName.trim() : null,
                  );
                  if (requiresCustomDocName) setCustomDocName('');
                }}
              />
            </label>
          </div>
        </div>
        {customDocError && (
          <p role="alert" className="text-[12px] font-bold text-danger-strong">
            {customDocError}
          </p>
        )}

        {docs.length === 0 ? (
          <p className="rounded-[12px] border border-dashed border-line p-6 text-center text-[13px] text-ink-muted">
            {t('editor.noDocs')}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {docs.map((doc) => (
              <div
                key={doc.attachmentId}
                className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-2.5"
              >
                <AttachmentThumb loadId={loadId} item={doc} actor={actor} />
                <p className="truncate text-[12px] font-bold text-ink">{doc.originalFileName}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {doc.scanStatus === 'Quarantined' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-subtle px-2 py-0.5 text-[10.5px] font-bold text-danger-strong">
                      <AppIcon name="alertTriangle" size="xs" />
                      <span>{t('editor.quarantinedBadge')}</span>
                    </span>
                  )}
                  {doc.legalHoldActive && (
                    <span
                      title={doc.legalHoldReason ?? undefined}
                      className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-soft px-2 py-0.5 text-[10.5px] font-bold text-warning-strong"
                    >
                      <AppIcon name="lock" size="xs" />
                      <span>{t('editor.legalHoldBadge')}</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  {doc.scanStatus !== 'Quarantined' && doc.scanStatus !== 'Pending' ? (
                    <button
                      type="button"
                      onClick={() => setPreviewItem(doc)}
                      className="cursor-pointer text-[12px] font-bold text-primary-text hover:underline"
                    >
                      {t('editor.previewFile')}
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-ink-muted">
                      {t('editor.previewUnavailable')}
                    </span>
                  )}
                  {!doc.legalHoldActive && (
                    <button
                      type="button"
                      onClick={() => void onDelete(doc.attachmentId)}
                      className="cursor-pointer text-[12px] font-bold text-danger-strong hover:underline"
                    >
                      {t('editor.deleteFile')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* In-Page Fullscreen Lightbox Viewer */}
      <CenteredModal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.originalFileName ?? t('editor.previewFile')}
        size="lg"
        closeAriaLabel={lang === 'ar' ? 'إغلاق' : 'Close'}
      >
        {previewError ? (
          <div role="alert" className="rounded-[12px] border border-danger-border bg-danger-subtle p-6 text-center text-[13px] font-bold text-danger-strong">
            {t('editor.previewError')}
          </div>
        ) : previewUrl && previewItem ? (
          previewItem.mimeType === 'application/pdf' ? (
            <iframe
              src={previewUrl}
              title={previewItem.originalFileName}
              className="h-[70vh] w-full rounded-[10px] border border-line"
            />
          ) : (
            <img
              src={previewUrl}
              alt={previewItem.originalFileName}
              className="mx-auto max-h-[70vh] rounded-[10px] object-contain"
            />
          )
        ) : (
          <div className="h-48 animate-pulse rounded-[10px] bg-surface-subtle" />
        )}
      </CenteredModal>
    </div>
  );
}
