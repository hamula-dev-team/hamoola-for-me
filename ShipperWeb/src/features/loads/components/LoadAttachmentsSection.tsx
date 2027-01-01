import { type ChangeEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchShipperBlob } from '../../../shared/api/httpClient.ts';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import type { DocumentTypeItem, LoadAttachmentDto } from '../types/loads.types.ts';
import type { EvaluatedDocumentSuggestion } from '../utils/documentRulesEvaluator.ts';
import {
  AttachmentLightboxModal,
  type LightboxItem,
} from './AttachmentLightboxModal.tsx';

export interface LoadAttachmentsSectionProps {
  attachments: LoadAttachmentDto[];
  documentTypes: DocumentTypeItem[];
  lang: 'ar' | 'en';
  isEditing: boolean;
  uploading: boolean;
  cargoPhotoRequired: boolean;
  isEscrowFunded?: boolean;
  suggestedDocs?: EvaluatedDocumentSuggestion[];
  advisoryNotes?: string[];
  limits: {
    maxPhotos: number;
    maxDocs: number;
    maxPhotoSizeMb: number;
    maxDocSizeMb: number;
  };
  onUpload?: (
    category: 'CargoPhoto' | 'SupportingDocument',
    file: File,
    documentTypeId?: string | null,
    customDocumentTypeName?: string | null,
  ) => Promise<boolean | void>;
  onUpdateCustomDocName?: (
    attachmentId: string,
    customDocumentTypeName: string,
  ) => Promise<void>;
  onDelete?: (attachmentId: string) => Promise<void>;
  onPreview?: (attachment: LoadAttachmentDto) => Promise<void>;
}

interface ThumbState {
  url: string | null;
  loading: boolean;
  error: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${bytes} B`;
}

function isImageAttachment(att: LoadAttachmentDto): boolean {
  if (att.attachmentCategory === 'CargoPhoto') return true;
  if (att.mimeType?.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp)$/i.test(att.originalFileName);
}

function isPdfAttachment(att: LoadAttachmentDto): boolean {
  if (att.mimeType === 'application/pdf') return true;
  return /\.pdf$/i.test(att.originalFileName);
}

function isAttachmentPreviewBlocked(att: LoadAttachmentDto): boolean {
  return att.scanStatus === 'Quarantined' || att.scanStatus === 'Pending';
}

export function LoadAttachmentsSection({
  attachments,
  documentTypes,
  lang,
  isEditing,
  uploading,
  cargoPhotoRequired,
  isEscrowFunded = false,
  suggestedDocs = [],
  advisoryNotes = [],
  limits,
  onUpload,
  onUpdateCustomDocName,
  onDelete,
}: LoadAttachmentsSectionProps) {
  const { t } = useTranslation(['loads', 'common']);
  const { actorUserId, ownerAccountId, profileType } = useShipperSession();
  const uid = useId();
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedDocTypeId, setSelectedDocTypeId] = useState<string>('');
  const [quickUploadDocTypeId, setQuickUploadDocTypeId] = useState<string | null>(null);
  const [customDocName, setCustomDocName] = useState<string>('');
  const quickDocInputRef = useRef<HTMLInputElement | null>(null);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editingDocName, setEditingDocName] = useState<string>('');
  const [thumbs, setThumbs] = useState<Record<string, ThumbState>>({});

  // In-screen Lightbox State (keyed by attachmentId to stay immune to filtering/status flips)
  const [lightboxState, setLightboxState] = useState<{
    group: 'photos' | 'docs';
    attachmentId: string;
  } | null>(null);
  const [previewBlob, setPreviewBlob] = useState<{
    id: string;
    url: string | null;
    loading: boolean;
    error: boolean;
    isTransient: boolean;
  } | null>(null);

  const photos = useMemo(
    () => attachments.filter((a) => a.attachmentCategory === 'CargoPhoto'),
    [attachments],
  );
  const docs = useMemo(
    () => attachments.filter((a) => a.attachmentCategory === 'SupportingDocument'),
    [attachments],
  );
  const previewablePhotos = useMemo(
    () => photos.filter((a) => !isAttachmentPreviewBlocked(a)),
    [photos],
  );
  const previewableDocs = useMemo(
    () => docs.filter((a) => !isAttachmentPreviewBlocked(a)),
    [docs],
  );

  const photoKey = photos.map((p) => `${p.attachmentId}:${p.scanStatus}`).join('|');
  const docImageKey = docs
    .filter((d) => isImageAttachment(d))
    .map((d) => `${d.attachmentId}:${d.scanStatus}`)
    .join('|');

  // Auto-load authenticated Blob thumbnails for clean images only & revoke safely on unmount.
  useEffect(() => {
    const imageTargets = [...photos, ...docs.filter((d) => isImageAttachment(d))]
      .filter((att) => !isAttachmentPreviewBlocked(att));
    if (imageTargets.length === 0) return;

    let cancelled = false;
    const createdUrls: string[] = [];

    const run = async () => {
      const initial: Record<string, ThumbState> = {};
      for (const att of imageTargets) {
        initial[att.attachmentId] = { url: null, loading: true, error: false };
      }
      if (!cancelled) setThumbs(initial);

      await Promise.allSettled(
        imageTargets.map(async (att) => {
          try {
            const blob = await fetchShipperBlob(att.contentUrl, {
              actorUserId,
              ownerAccountId,
              profileType,
            });
            if (cancelled) return;
            const objUrl = URL.createObjectURL(blob);
            createdUrls.push(objUrl);
            setThumbs((prev) => ({
              ...prev,
              [att.attachmentId]: { url: objUrl, loading: false, error: false },
            }));
          } catch {
            if (cancelled) return;
            setThumbs((prev) => ({
              ...prev,
              [att.attachmentId]: { url: null, loading: false, error: true },
            }));
          }
        }),
      );
    };

    void run();

    return () => {
      cancelled = true;
      for (const u of createdUrls) URL.revokeObjectURL(u);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actorUserId, ownerAccountId, profileType, photoKey, docImageKey]);

  const resolveDocLabel = (att: LoadAttachmentDto) => {
    const dt = documentTypes.find((d) => d.documentTypeId === att.documentTypeId);
    const base = dt ? (lang === 'en' ? dt.nameEn : dt.nameAr) : t('loads:editor.attachments.docFallbackLabel');
    return att.customDocumentTypeName ? `${base} — ${att.customDocumentTypeName}` : base;
  };

  const activePreviewableList = useMemo(() => {
    if (!lightboxState) return [];
    return lightboxState.group === 'photos' ? previewablePhotos : previewableDocs;
  }, [lightboxState, previewableDocs, previewablePhotos]);

  const activeLightboxIndex = useMemo(() => {
    if (!lightboxState) return null;
    const idx = activePreviewableList.findIndex((a) => a.attachmentId === lightboxState.attachmentId);
    return idx >= 0 ? idx : null;
  }, [activePreviewableList, lightboxState]);

  const activeAttachment =
    activeLightboxIndex !== null ? activePreviewableList[activeLightboxIndex] ?? null : null;

  const lightboxItems: LightboxItem[] = useMemo(() => {
    if (!lightboxState) return [];
    return activePreviewableList.map((att) => ({
      id: att.attachmentId,
      fileName: att.originalFileName,
      mimeType: att.mimeType,
      sizeBytes: att.fileSizeBytes,
      label:
        att.attachmentCategory === 'SupportingDocument'
          ? resolveDocLabel(att)
          : `#${att.displayOrder} · ${att.originalFileName}`,
      isImage: isImageAttachment(att),
      isPdf: isPdfAttachment(att),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePreviewableList, lightboxState, documentTypes, lang]);

  const closeLightbox = () => {
    setPreviewBlob((prev) => {
      if (prev?.isTransient && prev.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setLightboxState(null);
  };

  // Close lightbox immediately if the active item disappears or becomes blocked (Quarantined/Pending).
  useEffect(() => {
    if (lightboxState !== null && !activeAttachment) {
      setPreviewBlob((prev) => {
        if (prev?.isTransient && prev.url) URL.revokeObjectURL(prev.url);
        return null;
      });
      setLightboxState(null);
    }
  }, [activeAttachment, lightboxState]);

  // Fetch active lightbox item blob (reuses cached thumbnail URL when available).
  useEffect(() => {
    if (!activeAttachment || isAttachmentPreviewBlocked(activeAttachment)) return;

    const cached = thumbs[activeAttachment.attachmentId];
    if (cached?.url && isImageAttachment(activeAttachment)) {
      return;
    }

    let cancelled = false;
    fetchShipperBlob(activeAttachment.contentUrl, { actorUserId, ownerAccountId, profileType })
      .then((blob) => {
        if (cancelled) return;
        const objUrl = URL.createObjectURL(blob);
        setPreviewBlob({
          id: activeAttachment.attachmentId,
          url: objUrl,
          loading: false,
          error: false,
          isTransient: true,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setPreviewBlob({
          id: activeAttachment.attachmentId,
          url: null,
          loading: false,
          error: true,
          isTransient: false,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [activeAttachment, actorUserId, ownerAccountId, profileType, thumbs]);

  const activeCachedThumb = activeAttachment ? thumbs[activeAttachment.attachmentId] : null;
  const effectiveLightboxUrl =
    activeAttachment && activeCachedThumb?.url && isImageAttachment(activeAttachment)
      ? activeCachedThumb.url
      : previewBlob?.id === activeAttachment?.attachmentId
        ? previewBlob?.url ?? null
        : null;
  const effectiveLightboxError =
    Boolean(activeAttachment && previewBlob?.id === activeAttachment.attachmentId && previewBlob?.error);
  const effectiveLightboxLoading = Boolean(
    activeAttachment && !effectiveLightboxUrl && !effectiveLightboxError,
  );

  useEffect(() => {
    return () => {
      if (previewBlob?.isTransient && previewBlob.url) {
        URL.revokeObjectURL(previewBlob.url);
      }
    };
  }, [previewBlob]);

  const effectiveDocTypeId =
    selectedDocTypeId || documentTypes[0]?.documentTypeId || '';
  const selectedDocType = documentTypes.find(
    (d) => d.documentTypeId === effectiveDocTypeId,
  );
  const requiresCustomDocName = selectedDocType?.requiresCustomDescription ?? false;

  const handlePhotoSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpload) return;
    await onUpload('CargoPhoto', file);
  };

  const handleDocSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !effectiveDocTypeId || !onUpload) return;
    const ok = await onUpload(
      'SupportingDocument',
      file,
      effectiveDocTypeId,
      requiresCustomDocName ? customDocName.trim() : null,
    );
    if (ok === true && requiresCustomDocName) setCustomDocName('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-2 rounded-[12px] border border-info-border bg-info-soft p-3 text-[12.5px] font-semibold text-info-strong">
        <AppIcon name="shieldCheck" size="sm" className="mt-0.5 shrink-0" />
        <span>{t('loads:editor.attachments.photosPrivacyNotice')}</span>
      </div>

      {/* Cargo Photos Grid */}
      <div data-validation-field="cargoPhotos">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-primary-soft text-primary-text">
              <AppIcon name="photoGallery" size="sm" />
            </span>
            <h3 className="text-[14.5px] font-extrabold text-ink">
              {t('loads:editor.attachments.photosTitle')}
            </h3>
            <span
              dir="ltr"
              className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[12px] font-bold text-ink-muted tabular-nums"
            >
              {photos.length} / {limits.maxPhotos}
            </span>
            {cargoPhotoRequired && (
              <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-[11.5px] font-bold text-warning-strong">
                {t('loads:editor.attachments.photoRequiredBadge')}
              </span>
            )}
          </div>

          {isEditing && onUpload && photos.length < limits.maxPhotos && (
            <>
              <input
                ref={photoInputRef}
                id={`${uid}-photo-file`}
                name="cargoPhotoFile"
                aria-label={t('loads:editor.attachments.addPhotoBtn')}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handlePhotoSelected(e)}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => photoInputRef.current?.click()}
                className="shipper-btn-press inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary bg-primary-soft px-3.5 text-[13px] font-bold text-primary-text hover:bg-primary/15 disabled:opacity-50"
              >
                <AppIcon name="plus" size="xs" />
                <span>
                  {uploading
                    ? t('loads:editor.attachments.uploadingBtn')
                    : t('loads:editor.attachments.addPhotoBtn')}
                </span>
              </button>
            </>
          )}
        </div>

        <p className="mb-3 text-[12px] font-medium text-ink-muted">
          {t('loads:editor.attachments.photosHint', { maxMb: limits.maxPhotoSizeMb })}
        </p>

        {photos.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-line bg-surface-subtle p-4 text-[13px] font-semibold text-ink-muted">
            {cargoPhotoRequired
              ? t('loads:editor.attachments.photosEmptyRequired')
              : t('loads:editor.attachments.photosEmptyOptional')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {photos.map((photo) => {
              const entry = thumbs[photo.attachmentId];
              const isGhs = /ghs|label|pictogram/i.test(photo.originalFileName);
              const isPreviewBlocked = isAttachmentPreviewBlocked(photo);
              const blockedStatusLabel =
                photo.scanStatus === 'Quarantined'
                  ? t('loads:editor.attachments.quarantinedBadge')
                  : t('loads:editor.attachments.pendingScanBadge');
              return (
                <article
                  key={photo.attachmentId}
                  className="overflow-hidden rounded-[14px] border border-line-subtle bg-surface-subtle transition hover:border-primary-border"
                >
                  {isPreviewBlocked ? (
                    <div
                      className="relative flex aspect-[16/10] w-full flex-col items-center justify-center gap-1.5 bg-canvas text-ink-muted"
                      aria-label={blockedStatusLabel}
                    >
                      <AppIcon
                        name={photo.scanStatus === 'Quarantined' ? 'alertTriangle' : 'clock'}
                        size="md"
                        className={photo.scanStatus === 'Quarantined' ? 'text-danger-strong' : 'text-warning-strong'}
                      />
                      <span className="text-[11px] font-bold">{blockedStatusLabel}</span>
                      <span
                        dir="ltr"
                        className="absolute start-2 top-2 rounded-full border border-line bg-surface/92 px-2 py-0.5 text-[10.5px] font-extrabold text-ink shadow-xs tabular-nums"
                      >
                        #{photo.displayOrder}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setLightboxState({ group: 'photos', attachmentId: photo.attachmentId })}
                      className="group relative flex aspect-[16/10] w-full cursor-pointer items-center justify-center overflow-hidden bg-canvas"
                      aria-label={`${t('loads:editor.attachments.previewBtn')}: ${photo.originalFileName}`}
                    >
                      {entry?.url ? (
                        <>
                          <img
                            src={entry.url}
                            alt={photo.originalFileName}
                            className={`h-full w-full transition duration-200 group-hover:scale-[1.03] ${
                              isGhs ? 'bg-surface object-contain p-2.5' : 'object-cover'
                            }`}
                          />
                          <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-scrim text-[12px] font-bold text-white opacity-0 transition group-hover:opacity-100">
                            <AppIcon name="maximize" size="xs" />
                            {t('loads:editor.attachments.clickToEnlarge')}
                          </span>
                        </>
                      ) : entry?.error ? (
                        <AppIcon name="alertTriangle" size="md" className="text-danger-strong" />
                      ) : (
                        <AppIcon name="refresh" size="md" className="animate-spin text-ink-faint" />
                      )}
                      <span
                        dir="ltr"
                        className="absolute start-2 top-2 rounded-full border border-line bg-surface/92 px-2 py-0.5 text-[10.5px] font-extrabold text-ink shadow-xs tabular-nums"
                      >
                        #{photo.displayOrder}
                      </span>
                    </button>
                  )}

                  <div className="space-y-2 p-3">
                    <div className="min-w-0">
                      <p
                        dir="ltr"
                        className="truncate text-[12.5px] font-bold text-ink"
                        title={photo.originalFileName}
                      >
                        {photo.originalFileName}
                      </p>
                      <p dir="ltr" className="mt-0.5 text-[11px] text-ink-muted tabular-nums">
                        {formatFileSize(photo.fileSizeBytes)} · {photo.mimeType}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-2">
                      {!isPreviewBlocked ? (
                        <button
                          type="button"
                          onClick={() => setLightboxState({ group: 'photos', attachmentId: photo.attachmentId })}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-line bg-surface px-2.5 py-1 text-[11.5px] font-bold text-ink-secondary hover:border-primary hover:text-primary-text"
                        >
                          <AppIcon name="eye" size="xs" />
                          <span>{t('loads:editor.attachments.previewBtn')}</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-ink-muted">
                          {t('loads:editor.attachments.previewUnavailable')}
                        </span>
                      )}
                      {photo.scanStatus === 'Quarantined' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-subtle px-2 py-0.5 text-[10.5px] font-bold text-danger-strong">
                          <AppIcon name="alertTriangle" size="xs" />
                          <span>{t('loads:editor.attachments.quarantinedBadge')}</span>
                        </span>
                      )}
                      {photo.scanStatus === 'Pending' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-notice-soft px-2 py-0.5 text-[10.5px] font-bold text-warning-strong">
                          <AppIcon name="clock" size="xs" />
                          <span>{t('loads:editor.attachments.pendingScanBadge')}</span>
                        </span>
                      )}
                      {photo.legalHoldActive && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-notice-soft px-2 py-0.5 text-[10.5px] font-bold text-warning-strong">
                          <AppIcon name="lock" size="xs" />
                          <span>{t('loads:editor.attachments.legalHoldBadge')}</span>
                        </span>
                      )}
                      {isEditing && onDelete && !photo.legalHoldActive && (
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
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Supporting Documents Grid */}
      <div className="border-t border-line-subtle pt-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-copper-soft text-copper-accent">
              <AppIcon name="fileText" size="sm" />
            </span>
            <h3 className="text-[14.5px] font-extrabold text-ink">
              {t('loads:editor.attachments.docsTitle')}
            </h3>
            <span
              dir="ltr"
              className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[12px] font-bold text-ink-muted tabular-nums"
            >
              {docs.length} / {limits.maxDocs}
            </span>
          </div>
        </div>

        <div
          className={`mb-3 flex items-start gap-2 rounded-[12px] border p-3 text-[12.5px] font-semibold ${
            isEscrowFunded
              ? 'border-success-border bg-success-soft/50 text-success-strong'
              : 'border-info-border bg-info-soft text-info-strong'
          }`}
        >
          <AppIcon name={isEscrowFunded ? 'check' : 'lock'} size="sm" className="mt-0.5 shrink-0" />
          <span>
            {t(
              isEscrowFunded
                ? 'loads:editor.attachments.docsReleasedNotice'
                : 'loads:editor.attachments.docsPrivacyNotice',
            )}
          </span>
        </div>

        {suggestedDocs.length > 0 && (
          <div className="mb-4 space-y-2.5 rounded-[14px] border border-primary-border bg-primary-soft/30 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-extrabold text-ink">
                {lang === 'en'
                  ? 'Recommended & required for this shipment'
                  : 'الوثائق المطلوبة والمقترحة لهذه الشحنة'}
              </p>
            </div>
            <div className="space-y-2">
              {suggestedDocs.map((s) => {
                const badgeClass = s.isAttached
                  ? 'bg-success-soft text-success-strong'
                  : s.requirementStage === 'RequiredBeforePublish'
                    ? 'bg-danger-soft text-danger-strong'
                    : s.requirementStage === 'RequiredBeforeDispatch'
                      ? 'bg-warning-soft text-warning-strong'
                      : 'bg-info-soft text-info-strong';
                const badgeText = s.isAttached
                  ? lang === 'en'
                    ? 'Attached'
                    : 'مُرفقة'
                  : s.requirementStage === 'RequiredBeforePublish'
                    ? lang === 'en'
                      ? 'Required to publish'
                      : 'إلزامية قبل النشر'
                    : s.requirementStage === 'RequiredBeforeDispatch'
                      ? lang === 'en'
                        ? 'Before dispatch'
                        : 'مطلوبة قبل الانطلاق'
                      : lang === 'en'
                        ? 'Recommended'
                        : 'موصى بها';
                return (
                  <div
                    key={s.ruleId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line-subtle bg-surface px-3 py-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-bold text-ink">
                          {lang === 'en' ? s.nameEn : s.nameAr}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${badgeClass}`}>
                          {badgeText}
                        </span>
                      </div>
                      {(lang === 'en' ? s.notesEn : s.notesAr) && (
                        <p className="text-[11.5px] text-ink-muted">
                          {lang === 'en' ? s.notesEn : s.notesAr}
                        </p>
                      )}
                    </div>
                    {isEditing && onUpload && !s.isAttached && docs.length < limits.maxDocs && (
                      s.isCommercialOnlyBlocked ? (
                        <span className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-[8px] border border-warning-border bg-notice-soft px-3 text-[11.5px] font-bold text-warning-strong">
                          <AppIcon name="lock" size="xs" />
                          <span>
                            {lang === 'en'
                              ? 'Commercial account required'
                              : 'مقصور على الشاحن التجاري الموثق'}
                          </span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => {
                            setQuickUploadDocTypeId(s.documentTypeId);
                            window.setTimeout(() => quickDocInputRef.current?.click(), 0);
                          }}
                          className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-[8px] border border-primary bg-primary-soft px-3 text-[12px] font-bold text-primary-text hover:bg-primary hover:text-on-accent disabled:opacity-50"
                        >
                          <AppIcon name="plus" size="xs" />
                          <span>{lang === 'en' ? 'Upload now' : 'رفع الآن'}</span>
                        </button>
                      )
                    )}
                  </div>
                );
              })}
            </div>
            <input
              ref={quickDocInputRef}
              id={`${uid}-quick-doc-file`}
              name="quickSupportingDocumentFile"
              aria-label={lang === 'en' ? 'Upload suggested document' : 'رفع الوثيقة المقترحة'}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                const targetDocId = quickUploadDocTypeId;
                setQuickUploadDocTypeId(null);
                if (!file || !targetDocId || !onUpload) return;
                void onUpload('SupportingDocument', file, targetDocId, null);
              }}
            />
          </div>
        )}

        {advisoryNotes.length > 0 && (
          <div className="mb-4 rounded-[12px] border border-warning-border bg-warning-soft/45 px-3.5 py-2.5 text-[12px] font-semibold text-warning-strong">
            <ul className="list-disc space-y-1 ps-4">
              {advisoryNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        )}

        {isEditing && onUpload && docs.length < limits.maxDocs && (
          <details open={suggestedDocs.length === 0} className="mb-4 rounded-[12px] border border-line-subtle bg-surface-subtle p-3">
            <summary className="cursor-pointer text-[12.5px] font-bold text-ink-secondary">
              {suggestedDocs.length === 0
                ? lang === 'en'
                  ? 'Add a supporting document (optional)'
                  : 'إضافة وثيقة داعمة (اختياري)'
                : lang === 'en'
                  ? 'Add another document (optional)'
                  : 'إضافة وثيقة أخرى (اختياري)'}
            </summary>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label
                htmlFor={`${uid}-doc-type`}
                className="mb-1 block text-[12px] font-bold text-ink-secondary"
              >
                {t('loads:editor.attachments.docTypeLabel')}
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
                  {t('loads:editor.attachments.customDocNameLabel')}
                </label>
                <input
                  id={`${uid}-custom-doc`}
                  type="text"
                  value={customDocName}
                  onChange={(e) => setCustomDocName(e.target.value)}
                  placeholder={t('loads:editor.attachments.customDocPlaceholder')}
                  className="shipper-input px-3 text-[13px]"
                />
              </div>
            )}

            <div className="flex items-end sm:col-span-3">
              <input
                ref={docInputRef}
                id={`${uid}-doc-file`}
                name="supportingDocumentFile"
                aria-label={t('loads:editor.attachments.addDocBtn')}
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
                className="shipper-btn-press inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-primary bg-primary-soft px-3 text-[13px] font-bold text-primary-text hover:bg-primary/15 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <AppIcon name="plus" size="xs" />
                <span>{t('loads:editor.attachments.addDocBtn')}</span>
              </button>
            </div>
          </div>
          </details>
        )}

        {docs.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-line bg-surface-subtle p-4 text-[13px] font-semibold text-ink-muted">
            {t('loads:editor.attachments.docsEmptyOptional')}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {docs.map((doc) => {
              const isPdf = isPdfAttachment(doc);
              const entry = thumbs[doc.attachmentId];
              const isPreviewBlocked = isAttachmentPreviewBlocked(doc);
              const blockedStatusLabel =
                doc.scanStatus === 'Quarantined'
                  ? t('loads:editor.attachments.quarantinedBadge')
                  : t('loads:editor.attachments.pendingScanBadge');
              return (
                <article
                  key={doc.attachmentId}
                  className="flex flex-col justify-between gap-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5 transition hover:border-primary-border"
                >
                  <div className="flex items-start gap-3">
                    {isPreviewBlocked ? (
                      <div
                        aria-label={blockedStatusLabel}
                        className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-line-subtle bg-surface"
                      >
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-[10px] ${
                            doc.scanStatus === 'Quarantined'
                              ? 'bg-danger-subtle text-danger-strong'
                              : 'bg-notice-soft text-warning-strong'
                          }`}
                        >
                          <AppIcon
                            name={doc.scanStatus === 'Quarantined' ? 'alertTriangle' : 'clock'}
                            size="sm"
                          />
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setLightboxState({ group: 'docs', attachmentId: doc.attachmentId })}
                        className="flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[12px] border border-line-subtle bg-surface"
                        aria-label={`${t('loads:editor.attachments.previewBtn')}: ${doc.originalFileName}`}
                      >
                        {entry?.url ? (
                          <img
                            src={entry.url}
                            alt={doc.originalFileName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span
                            className={`inline-flex h-10 w-10 items-center justify-center rounded-[10px] ${
                              isPdf
                                ? 'bg-danger-subtle text-danger-strong'
                                : 'bg-primary-soft text-primary-text'
                            }`}
                          >
                            <AppIcon name="fileText" size="sm" />
                          </span>
                        )}
                      </button>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate text-[13px] font-bold text-ink">
                        {resolveDocLabel(doc)}
                      </p>
                      <p
                        dir="ltr"
                        className="truncate text-[11.5px] font-medium text-ink-secondary"
                        title={doc.originalFileName}
                      >
                        {doc.originalFileName}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-ink-muted">
                        <span dir="ltr" className="tabular-nums">
                          {formatFileSize(doc.fileSizeBytes)} · {isPdf ? 'PDF' : doc.mimeType}
                        </span>
                        {doc.scanStatus === 'Quarantined' && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-subtle px-2 py-0.5 text-[10.5px] font-bold text-danger-strong">
                            <AppIcon name="alertTriangle" size="xs" />
                            {t('loads:editor.attachments.quarantinedBadge')}
                          </span>
                        )}
                        {doc.scanStatus === 'Pending' && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-notice-soft px-2 py-0.5 text-[10.5px] font-bold text-warning-strong">
                            <AppIcon name="clock" size="xs" />
                            {t('loads:editor.attachments.pendingScanBadge')}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[10.5px] font-bold ${
                            isEscrowFunded ? 'text-success-strong' : 'text-info-strong'
                          }`}
                        >
                          <AppIcon name={isEscrowFunded ? 'check' : 'lock'} size="xs" />
                          {t(
                            isEscrowFunded
                              ? 'loads:editor.attachments.releasedToWinnerBadge'
                              : 'loads:editor.attachments.hiddenUntilEscrowBadge',
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {editingDocId === doc.attachmentId && onUpdateCustomDocName && (
                    <div className="flex items-center gap-2 border-t border-line-subtle pt-2.5">
                      <input
                        type="text"
                        value={editingDocName}
                        onChange={(e) => setEditingDocName(e.target.value)}
                        className="shipper-input h-[36px] px-2.5 text-[12.5px]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await onUpdateCustomDocName(doc.attachmentId, editingDocName);
                          setEditingDocId(null);
                        }}
                        className="cursor-pointer rounded-[8px] bg-primary px-3 py-1.5 text-[12px] font-bold text-on-accent"
                      >
                        {t('common:actions.save')}
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-2">
                    {!isPreviewBlocked ? (
                      <button
                        type="button"
                        onClick={() => setLightboxState({ group: 'docs', attachmentId: doc.attachmentId })}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-line bg-surface px-3 py-1.5 text-[12px] font-bold text-ink hover:border-primary hover:text-primary-text"
                      >
                        <AppIcon name="eye" size="xs" />
                        <span>{t('loads:editor.attachments.previewInlineBtn')}</span>
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-ink-muted">
                        {t('loads:editor.attachments.previewUnavailable')}
                      </span>
                    )}
                    <div className="flex items-center gap-1">
                      {isEditing && onUpdateCustomDocName && doc.customDocumentTypeName !== null && (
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
                      {doc.legalHoldActive && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-warning-border bg-notice-soft px-2 py-0.5 text-[10.5px] font-bold text-warning-strong">
                          <AppIcon name="lock" size="xs" />
                          <span>{t('loads:editor.attachments.legalHoldBadge')}</span>
                        </span>
                      )}
                      {isEditing && onDelete && !doc.legalHoldActive && (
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
                </article>
              );
            })}
          </div>
        )}
      </div>

      <AttachmentLightboxModal
        items={lightboxItems}
        activeIndex={activeLightboxIndex}
        blobUrl={effectiveLightboxUrl}
        loading={effectiveLightboxLoading}
        error={effectiveLightboxError}
        onChangeIndex={(nextIndex) => {
          const target = activePreviewableList[nextIndex];
          if (!target) return;
          setLightboxState((prev) => (prev ? { ...prev, attachmentId: target.attachmentId } : null));
        }}
        onClose={closeLightbox}
      />
    </div>
  );
}
