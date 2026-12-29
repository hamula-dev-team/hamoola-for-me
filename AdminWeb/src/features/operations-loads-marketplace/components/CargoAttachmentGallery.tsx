import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { loadsMarketplaceApi } from '../api/loadsMarketplaceApi.ts';
import { validateAdminReason } from '../schemas/loadsMarketplaceValidation.ts';
import type {
  LoadAttachmentModerationDto,
  MarketplaceFieldError,
} from '../types/loadsMarketplace.types.ts';

export interface CargoAttachmentGalleryProps {
  loadId: string;
  attachments: LoadAttachmentModerationDto[];
  canManageOperational: boolean;
  busy: boolean;
  onRequestQuarantine: (attachmentId: string, reason: string) => void;
}

interface ThumbEntry {
  url: string | null;
  loading: boolean;
  error: boolean;
}

function isImageAttachment(att: LoadAttachmentModerationDto): boolean {
  if (att.attachmentCategory === 'CargoPhoto') return true;
  return /\.(jpe?g|png|webp)$/i.test(att.originalFileName);
}

function isPdfAttachment(att: LoadAttachmentModerationDto): boolean {
  return /\.pdf$/i.test(att.originalFileName);
}

/**
 * Displays real CargoPhoto thumbnails in a responsive gallery grid and
 * SupportingDocuments in a clean document grid with CenteredModal lightbox / PDF preview.
 * Safely fetches authorized Blob URLs and revokes them on unmount.
 */
export function CargoAttachmentGallery({
  loadId,
  attachments,
  canManageOperational,
  busy,
  onRequestQuarantine,
}: CargoAttachmentGalleryProps) {
  const { t, i18n } = useTranslation(['loadsMarketplace', 'common']);

  const [thumbs, setThumbs] = useState<Record<string, ThumbEntry>>({});
  const [selectedAttId, setSelectedAttId] = useState<string | null>(null);
  const [attReason, setAttReason] = useState('');
  const [fieldError, setFieldError] = useState<MarketplaceFieldError | null>(null);

  const [previewState, setPreviewState] = useState<{
    att: LoadAttachmentModerationDto;
    url: string | null;
    mime: string;
    loading: boolean;
    error: boolean;
    isTransientUrl: boolean;
  } | null>(null);

  const photos = attachments.filter((a) => isImageAttachment(a));
  const documents = attachments.filter((a) => !isImageAttachment(a));

  const photoIdsKey = photos.map((p) => p.attachmentId).join('|');

  useEffect(() => {
    if (!canManageOperational || photos.length === 0) return;

    let cancelled = false;
    const createdUrls: string[] = [];

    const loadAllThumbnails = async () => {
      const initial: Record<string, ThumbEntry> = {};
      for (const p of photos) {
        initial[p.attachmentId] = { url: null, loading: true, error: false };
      }
      if (!cancelled) setThumbs(initial);

      await Promise.allSettled(
        photos.map(async (p) => {
          try {
            const blob = await loadsMarketplaceApi.fetchAttachmentBlob(
              loadId,
              p.attachmentId,
              i18n.language,
            );
            if (cancelled) return;
            if (!blob) {
              setThumbs((prev) => ({
                ...prev,
                [p.attachmentId]: { url: null, loading: false, error: true },
              }));
              return;
            }
            const objectUrl = URL.createObjectURL(blob);
            createdUrls.push(objectUrl);
            setThumbs((prev) => ({
              ...prev,
              [p.attachmentId]: { url: objectUrl, loading: false, error: false },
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

    void loadAllThumbnails();

    return () => {
      cancelled = true;
      for (const u of createdUrls) {
        URL.revokeObjectURL(u);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadId, canManageOperational, i18n.language, photoIdsKey]);

  useEffect(() => {
    return () => {
      if (previewState?.isTransientUrl && previewState.url) {
        URL.revokeObjectURL(previewState.url);
      }
    };
  }, [previewState]);

  const handleOpenPreview = async (att: LoadAttachmentModerationDto) => {
    if (previewState?.isTransientUrl && previewState.url) {
      URL.revokeObjectURL(previewState.url);
    }

    const cachedThumb = thumbs[att.attachmentId];
    if (cachedThumb?.url && isImageAttachment(att)) {
      setPreviewState({
        att,
        url: cachedThumb.url,
        mime: 'image/*',
        loading: false,
        error: false,
        isTransientUrl: false,
      });
      return;
    }

    setPreviewState({
      att,
      url: null,
      mime: '',
      loading: true,
      error: false,
      isTransientUrl: false,
    });
    try {
      const blob = await loadsMarketplaceApi.fetchAttachmentBlob(
        loadId,
        att.attachmentId,
        i18n.language,
      );
      if (!blob) {
        setPreviewState({
          att,
          url: null,
          mime: '',
          loading: false,
          error: true,
          isTransientUrl: false,
        });
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      setPreviewState({
        att,
        url: objectUrl,
        mime: blob.type || '',
        loading: false,
        error: false,
        isTransientUrl: true,
      });
    } catch {
      setPreviewState({
        att,
        url: null,
        mime: '',
        loading: false,
        error: true,
        isTransientUrl: false,
      });
    }
  };

  const closePreview = () => {
    if (previewState?.isTransientUrl && previewState.url) {
      URL.revokeObjectURL(previewState.url);
    }
    setPreviewState(null);
  };

  const renderQuarantineControls = (att: LoadAttachmentModerationDto) => {
    if (!canManageOperational || att.scanStatus === 'Quarantined') return null;

    if (selectedAttId === att.attachmentId) {
      return (
        <div className="space-y-2 border-t border-line-subtle pt-2.5">
          <input
            type="text"
            value={attReason}
            onChange={(e) => {
              setFieldError(null);
              setAttReason(e.target.value);
            }}
            placeholder={t('loadsMarketplace:drawer.quarantineReasonLabel')}
            className="admin-input h-9 w-full text-[12.5px]"
          />
          {fieldError?.field === 'attachmentReason' && (
            <p className="text-[11.5px] font-semibold text-danger">
              {t(fieldError.messageKey)}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const err = validateAdminReason('attachmentReason', attReason, 5);
                if (err) {
                  setFieldError(err);
                  return;
                }
                onRequestQuarantine(att.attachmentId, attReason);
                setSelectedAttId(null);
                setAttReason('');
              }}
              className="btn-danger h-8 px-3 text-[12px]"
            >
              {t('loadsMarketplace:actions.quarantineAttachment')}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedAttId(null);
                setFieldError(null);
              }}
              className="btn-ghost h-8 px-2.5 text-[12px]"
            >
              {t('loadsMarketplace:actions.cancel')}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="border-t border-line-subtle pt-2">
        <button
          type="button"
          onClick={() => {
            setSelectedAttId(att.attachmentId);
            setAttReason('');
            setFieldError(null);
          }}
          className="cursor-pointer text-[12px] font-bold text-danger hover:underline"
        >
          {t('loadsMarketplace:actions.quarantineAttachment')}
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {!canManageOperational && (
        <div className="rounded-[12px] border border-info-border bg-info-soft px-4 py-3 text-[12.5px] font-semibold text-info-strong">
          {t('loadsMarketplace:detail.previewHiddenFinance')}
        </div>
      )}

      {/* Photo Gallery Grid */}
      <section className="admin-surface-card space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="icon-chip icon-chip--primary">
              <AppIcon name="eye" size="sm" />
            </span>
            <h2 className="text-[15px] font-bold text-ink">
              {t('loadsMarketplace:detail.cargoPhotosGallery')}
            </h2>
          </div>
          <span
            dir="ltr"
            className="rounded-full bg-canvas px-2.5 py-0.5 text-[12px] font-bold text-ink-muted tabular-nums"
          >
            {photos.length}
          </span>
        </div>

        {photos.length === 0 ? (
          <p className="text-[13px] text-ink-muted">{t('loadsMarketplace:detail.noPhotos')}</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((att) => {
              const entry = thumbs[att.attachmentId];
              return (
                <article
                  key={att.attachmentId}
                  className="overflow-hidden rounded-[16px] border border-line-subtle bg-surface-subtle transition hover:border-primary-border"
                >
                  <button
                    type="button"
                    disabled={!canManageOperational}
                    onClick={() => void handleOpenPreview(att)}
                    className="group relative flex aspect-[16/10] w-full cursor-pointer items-center justify-center overflow-hidden bg-canvas disabled:cursor-default"
                  >
                    {canManageOperational && entry?.url ? (
                      <>
                        <img
                          src={entry.url}
                          alt={att.originalFileName}
                          className={`h-full w-full transition duration-200 group-hover:scale-[1.03] ${
                            /ghs|label|pictogram/i.test(att.originalFileName)
                              ? 'bg-surface object-contain p-3'
                              : 'object-cover'
                          }`}
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-obsidian/45 text-[12px] font-bold text-white opacity-0 transition group-hover:opacity-100">
                          {t('loadsMarketplace:detail.clickToEnlarge')}
                        </span>
                      </>
                    ) : canManageOperational && entry?.loading ? (
                      <span className="text-[12px] font-medium text-ink-muted">
                        {t('loadsMarketplace:detail.loadingThumbnail')}
                      </span>
                    ) : (
                      <AppIcon name="packageBox" size="lg" className="text-ink-faint" />
                    )}
                  </button>

                  <div className="space-y-2.5 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p
                          dir="ltr"
                          className="truncate text-[12.5px] font-bold text-ink"
                          title={att.originalFileName}
                        >
                          {att.originalFileName}
                        </p>
                        <p className="text-[11.5px] text-ink-muted tabular-nums">
                          {Math.max(1, Math.round(att.fileSizeBytes / 1024))} KB
                        </p>
                      </div>
                      <StatusBadge
                        label={t(`loadsMarketplace:scanStatuses.${att.scanStatus}`)}
                        tone={
                          att.scanStatus === 'Clean'
                            ? 'success'
                            : att.scanStatus === 'Quarantined'
                              ? 'danger'
                              : 'warning'
                        }
                      />
                    </div>

                    {att.quarantinedReason && (
                      <p className="rounded-[8px] bg-danger-soft px-2.5 py-1.5 text-[11.5px] font-semibold text-danger-strong">
                        {att.quarantinedReason}
                      </p>
                    )}

                    {renderQuarantineControls(att)}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Supporting Documents Grid */}
      <section className="admin-surface-card space-y-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="icon-chip icon-chip--obsidian">
              <AppIcon name="fileText" size="sm" />
            </span>
            <h2 className="text-[15px] font-bold text-ink">
              {t('loadsMarketplace:detail.supportingDocsTitle')}
            </h2>
          </div>
          <span
            dir="ltr"
            className="rounded-full bg-canvas px-2.5 py-0.5 text-[12px] font-bold text-ink-muted tabular-nums"
          >
            {documents.length}
          </span>
        </div>

        {documents.length === 0 ? (
          <p className="text-[13px] text-ink-muted">{t('loadsMarketplace:detail.noDocs')}</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {documents.map((att) => (
              <article
                key={att.attachmentId}
                className="flex flex-col justify-between gap-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="icon-chip icon-chip--danger shrink-0">
                    <AppIcon name="fileText" size="sm" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p
                      dir="ltr"
                      className="truncate text-[13px] font-bold text-ink"
                      title={att.originalFileName}
                    >
                      {att.originalFileName}
                    </p>
                    <p className="text-[12px] text-ink-muted">
                      {att.documentTypeName || t('loadsMarketplace:detail.pdfDocumentLabel')} •{' '}
                      <span dir="ltr" className="tabular-nums">
                        {Math.max(1, Math.round(att.fileSizeBytes / 1024))} KB
                      </span>
                    </p>
                    <div className="pt-0.5">
                      <StatusBadge
                        label={t(`loadsMarketplace:scanStatuses.${att.scanStatus}`)}
                        tone={
                          att.scanStatus === 'Clean'
                            ? 'success'
                            : att.scanStatus === 'Quarantined'
                              ? 'danger'
                              : 'warning'
                        }
                      />
                    </div>
                  </div>
                  {canManageOperational && (
                    <button
                      type="button"
                      onClick={() => void handleOpenPreview(att)}
                      className="btn-obsidian-soft h-9 shrink-0 px-3 text-[12px]"
                    >
                      <AppIcon name="eye" size="xs" />
                      <span>{t('loadsMarketplace:actions.previewAttachment')}</span>
                    </button>
                  )}
                </div>

                {att.quarantinedReason && (
                  <p className="rounded-[8px] bg-danger-soft px-2.5 py-1.5 text-[12px] font-semibold text-danger-strong">
                    {att.quarantinedReason}
                  </p>
                )}

                {renderQuarantineControls(att)}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Rounded CenteredModal Lightbox & PDF Viewer */}
      <CenteredModal
        open={Boolean(previewState)}
        title={previewState?.att.originalFileName ?? t('loadsMarketplace:detail.previewTitle')}
        closeAriaLabel={t('common:actions.close')}
        size="xl"
        onClose={closePreview}
      >
        {previewState?.loading && (
          <div className="flex h-64 items-center justify-center text-[13px] font-semibold text-ink-muted">
            {t('loadsMarketplace:detail.loadingThumbnail')}
          </div>
        )}
        {previewState?.error && (
          <p className="rounded-[10px] border border-danger-border bg-danger-soft p-3 text-[13px] font-semibold text-danger-strong">
            {t('loadsMarketplace:detail.previewFailed')}
          </p>
        )}
        {previewState?.url && !previewState.loading && (
          <div className="space-y-4">
            {previewState.mime.startsWith('image/') || isImageAttachment(previewState.att) ? (
              <div className="overflow-hidden rounded-[14px] border border-line-subtle bg-canvas p-2">
                <img
                  src={previewState.url}
                  alt={previewState.att.originalFileName}
                  className="mx-auto max-h-[70vh] w-full rounded-[10px] object-contain"
                />
              </div>
            ) : isPdfAttachment(previewState.att) || previewState.mime === 'application/pdf' ? (
              <iframe
                title={previewState.att.originalFileName}
                src={previewState.url}
                className="h-[68vh] w-full rounded-[14px] border border-line-subtle bg-surface"
              />
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-3">
              <span className="text-[12px] text-ink-muted tabular-nums">
                {previewState.att.documentTypeName ? `${previewState.att.documentTypeName} • ` : ''}
                {Math.max(1, Math.round(previewState.att.fileSizeBytes / 1024))} KB
              </span>
              <a
                href={previewState.url}
                target="_blank"
                rel="noreferrer"
                className="btn-primary inline-flex h-10 items-center gap-2 px-5 text-[13px]"
              >
                <AppIcon name="maximize" size="xs" />
                <span>{t('loadsMarketplace:detail.downloadOrOpen')}</span>
              </a>
            </div>
          </div>
        )}
      </CenteredModal>
    </div>
  );
}
