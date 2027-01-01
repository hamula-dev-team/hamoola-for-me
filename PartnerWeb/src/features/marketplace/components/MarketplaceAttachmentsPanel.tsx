import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  fetchPartnerBlob,
  type PartnerActorHeadersContext,
} from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { listLoadAttachments } from '../api/marketplaceApi.ts';
import type { LoadAttachmentDto } from '../types/marketplace.types.ts';
import {
  AttachmentLightboxModal,
  type PartnerLightboxItem,
} from './AttachmentLightboxModal.tsx';

interface MarketplaceAttachmentsPanelProps {
  loadId: string;
  actor: PartnerActorHeadersContext;
  hasFundedAward: boolean;
  onPhotoCountLoaded?: (photoCount: number) => void;
}

interface ThumbEntry {
  url: string | null;
  loading: boolean;
  error: boolean;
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

function formatSize(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function MarketplaceAttachmentsPanel({
  loadId,
  actor,
  hasFundedAward,
  onPhotoCountLoaded,
}: MarketplaceAttachmentsPanelProps) {
  const { t } = useTranslation('marketplace');
  const [attachments, setAttachments] = useState<LoadAttachmentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [thumbs, setThumbs] = useState<Record<string, ThumbEntry>>({});
  const [lightboxState, setLightboxState] = useState<{
    group: 'photos' | 'docs';
    attachmentId: string;
  } | null>(null);
  const [previewBlob, setPreviewBlob] = useState<{
    id: string;
    url: string | null;
    error: boolean;
    isTransient: boolean;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listLoadAttachments(loadId, actor, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) {
          setAttachments(rows);
          const photoCount = rows.filter((a) => a.attachmentCategory === 'CargoPhoto').length;
          onPhotoCountLoaded?.(photoCount);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setAttachments([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [actor, hasFundedAward, loadId]);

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

  const photoIdsKey = photos.map((p) => `${p.attachmentId}:${p.scanStatus}`).join('|');

  useEffect(() => {
    const cleanPhotos = photos.filter((p) => !isAttachmentPreviewBlocked(p));
    if (cleanPhotos.length === 0) return;
    let cancelled = false;
    const createdUrls: string[] = [];

    const loadAll = async () => {
      const init: Record<string, ThumbEntry> = {};
      for (const p of cleanPhotos) init[p.attachmentId] = { url: null, loading: true, error: false };
      if (!cancelled) setThumbs(init);

      await Promise.allSettled(
        cleanPhotos.map(async (p) => {
          try {
            const blob = await fetchPartnerBlob(p.contentUrl, actor);
            if (cancelled) return;
            const objUrl = URL.createObjectURL(blob);
            createdUrls.push(objUrl);
            setThumbs((prev) => ({
              ...prev,
              [p.attachmentId]: { url: objUrl, loading: false, error: false },
            }));
          } catch {
            if (cancelled) return;
            setThumbs((prev) => ({
              ...prev,
              [p.attachmentId]: { url: null, loading: false, error: true },
            }));
          }
        }),
      );
    };
    void loadAll();

    return () => {
      cancelled = true;
      for (const u of createdUrls) URL.revokeObjectURL(u);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actor, photoIdsKey]);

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

  const lightboxItems: PartnerLightboxItem[] = useMemo(() => {
    if (!lightboxState) return [];
    return activePreviewableList.map((att) => ({
      id: att.attachmentId,
      fileName: att.originalFileName,
      mimeType: att.mimeType,
      sizeBytes: att.fileSizeBytes,
      label: att.customDocumentTypeName?.trim() || att.originalFileName,
      isImage: isImageAttachment(att),
      isPdf: isPdfAttachment(att),
    }));
  }, [activePreviewableList, lightboxState]);

  const closeLightbox = () => {
    setPreviewBlob((prev) => {
      if (prev?.isTransient && prev.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setLightboxState(null);
  };

  useEffect(() => {
    if (lightboxState !== null && !activeAttachment) {
      setPreviewBlob((prev) => {
        if (prev?.isTransient && prev.url) URL.revokeObjectURL(prev.url);
        return null;
      });
      setLightboxState(null);
    }
  }, [activeAttachment, lightboxState]);

  useEffect(() => {
    if (!activeAttachment || isAttachmentPreviewBlocked(activeAttachment)) return;

    const cached = thumbs[activeAttachment.attachmentId];
    if (cached?.url && isImageAttachment(activeAttachment)) return;

    let cancelled = false;
    fetchPartnerBlob(activeAttachment.contentUrl, actor)
      .then((blob) => {
        if (cancelled) return;
        const objUrl = URL.createObjectURL(blob);
        setPreviewBlob({ id: activeAttachment.attachmentId, url: objUrl, error: false, isTransient: true });
      })
      .catch(() => {
        if (cancelled) return;
        setPreviewBlob({ id: activeAttachment.attachmentId, url: null, error: true, isTransient: false });
      });

    return () => {
      cancelled = true;
    };
  }, [activeAttachment, actor, thumbs]);

  const activeCachedThumb = activeAttachment ? thumbs[activeAttachment.attachmentId] : null;
  const effectiveLightboxUrl =
    activeAttachment && activeCachedThumb?.url && isImageAttachment(activeAttachment)
      ? activeCachedThumb.url
      : previewBlob?.id === activeAttachment?.attachmentId
        ? previewBlob?.url ?? null
        : null;
  const effectiveLightboxError = Boolean(
    activeAttachment && previewBlob?.id === activeAttachment.attachmentId && previewBlob?.error,
  );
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

  if (loading) {
    return (
      <section className="partner-surface-card rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5">
        <div className="h-28 animate-pulse rounded-[12px] bg-surface-subtle" />
      </section>
    );
  }

  if (photos.length === 0 && docs.length === 0) {
    return null;
  }

  return (
    <section className="partner-surface-card space-y-4 rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold text-ink">
          {t('details.attachments.sectionTitle')}
        </h2>
        <span dir="ltr" className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11.5px] font-bold text-ink-muted tabular-nums">
          {photos.length + docs.length}
        </span>
      </div>

      {photos.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((photo) => {
            const entry = thumbs[photo.attachmentId];
            const isGhs = /ghs|label|pictogram/i.test(photo.originalFileName);
            const blocked = isAttachmentPreviewBlocked(photo);
            if (blocked) {
              const isQuarantined = photo.scanStatus === 'Quarantined';
              const statusLabel = isQuarantined
                ? t('details.attachments.quarantinedBadge')
                : t('details.attachments.pendingScanBadge');
              return (
                <div
                  key={photo.attachmentId}
                  aria-label={statusLabel}
                  className="overflow-hidden rounded-[12px] border border-line-subtle bg-surface-subtle text-start"
                >
                  <div className="relative flex aspect-[16/10] w-full flex-col items-center justify-center gap-1 bg-canvas text-ink-muted">
                    <AppIcon
                      name={isQuarantined ? 'alertTriangle' : 'clock'}
                      size="sm"
                      className={isQuarantined ? 'text-danger-strong' : 'text-warning-strong'}
                    />
                    <span className="text-[10.5px] font-bold">{statusLabel}</span>
                  </div>
                  <div className="space-y-1 px-2.5 py-2">
                    <p dir="ltr" className="truncate text-[11px] font-bold text-ink">
                      {photo.originalFileName}
                    </p>
                    <p className="text-[10.5px] font-semibold text-ink-muted">
                      {t('details.attachments.previewUnavailable')}
                    </p>
                  </div>
                </div>
              );
            }
            return (
              <button
                key={photo.attachmentId}
                type="button"
                aria-label={`${t('details.attachments.previewBtn')}: ${photo.originalFileName}`}
                onClick={() => setLightboxState({ group: 'photos', attachmentId: photo.attachmentId })}
                className="group overflow-hidden rounded-[12px] border border-line-subtle bg-surface-subtle text-start transition hover:border-primary"
              >
                <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-canvas">
                  {entry?.url ? (
                    <img
                      src={entry.url}
                      alt={photo.originalFileName}
                      className={`h-full w-full transition duration-200 group-hover:scale-[1.03] ${
                        isGhs ? 'bg-surface object-contain p-2' : 'object-cover'
                      }`}
                    />
                  ) : entry?.error ? (
                    <AppIcon name="alertTriangle" size="sm" className="text-danger-strong" />
                  ) : (
                    <AppIcon name="refresh" size="sm" className="animate-spin text-ink-faint" />
                  )}
                </div>
                <p dir="ltr" className="truncate px-2.5 py-2 text-[11px] font-bold text-ink">
                  {photo.originalFileName}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {docs.length > 0 && (
        <div className="space-y-2 border-t border-line-subtle pt-3">
          <p className="text-[12.5px] font-bold text-success-strong">
            {t('details.attachments.unlockedDocsHeading')}
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {docs.map((doc) => {
              const primaryLabel = doc.customDocumentTypeName?.trim() || doc.originalFileName;
              const showSecondary = primaryLabel !== doc.originalFileName;
              const blocked = isAttachmentPreviewBlocked(doc);
              if (blocked) {
                const isQuarantined = doc.scanStatus === 'Quarantined';
                const statusLabel = isQuarantined
                  ? t('details.attachments.quarantinedBadge')
                  : t('details.attachments.pendingScanBadge');
                return (
                  <div
                    key={doc.attachmentId}
                    aria-label={statusLabel}
                    className="flex items-center justify-between gap-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3 text-start"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-bold text-ink">{primaryLabel}</p>
                      {showSecondary && (
                        <p dir="ltr" className="truncate text-[11px] text-ink-muted">
                          {doc.originalFileName}
                        </p>
                      )}
                      <p dir="ltr" className="text-[11px] text-ink-muted tabular-nums">
                        {formatSize(doc.fileSizeBytes)} · {isPdfAttachment(doc) ? 'PDF' : doc.mimeType}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${
                        isQuarantined
                          ? 'border-danger-border bg-danger-subtle text-danger-strong'
                          : 'border-warning-border bg-warning-soft text-warning-strong'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                );
              }
              return (
                <button
                  key={doc.attachmentId}
                  type="button"
                  aria-label={`${t('details.attachments.previewBtn')}: ${primaryLabel}`}
                  onClick={() => setLightboxState({ group: 'docs', attachmentId: doc.attachmentId })}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-[12px] border border-success-border bg-success-soft/40 p-3 text-start hover:border-primary"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-bold text-ink">{primaryLabel}</p>
                    {showSecondary && (
                      <p dir="ltr" className="truncate text-[11px] text-ink-muted">
                        {doc.originalFileName}
                      </p>
                    )}
                    <p dir="ltr" className="text-[11px] text-ink-muted tabular-nums">
                      {formatSize(doc.fileSizeBytes)} · {isPdfAttachment(doc) ? 'PDF' : doc.mimeType}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-[8px] bg-surface px-2.5 py-1 text-[11.5px] font-bold text-primary-text">
                    {t('details.attachments.previewBtn')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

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
    </section>
  );
}
