import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';

export interface LightboxItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  label?: string;
  isImage: boolean;
  isPdf: boolean;
}

export interface AttachmentLightboxModalProps {
  items: LightboxItem[];
  activeIndex: number | null;
  blobUrl: string | null;
  loading: boolean;
  error: boolean;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${bytes} B`;
}

/**
 * In-screen lightbox & native PDF viewer (zero window.open popups).
 * Intentionally omits restrictive `sandbox` on the PDF iframe so browser PDF viewers render cleanly (MDN).
 */
export function AttachmentLightboxModal({
  items,
  activeIndex,
  blobUrl,
  loading,
  error,
  onChangeIndex,
  onClose,
}: AttachmentLightboxModalProps) {
  const { t } = useTranslation(['loads', 'common']);
  const [zoomState, setZoomState] = useState<{ index: number | null; level: 1 | 1.5 | 2 }>({
    index: null,
    level: 1,
  });
  const zoom: 1 | 1.5 | 2 = zoomState.index === activeIndex ? zoomState.level : 1;

  const open = activeIndex !== null && activeIndex >= 0 && activeIndex < items.length;
  const current = open ? items[activeIndex] : null;
  const canPrev = open && activeIndex > 0;
  const canNext = open && activeIndex < items.length - 1;

  useEffect(() => {
    if (!open || activeIndex === null) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        if (canNext) onChangeIndex(activeIndex + 1);
      } else if (event.key === 'ArrowLeft') {
        if (canPrev) onChangeIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeIndex, canNext, canPrev, onChangeIndex, open]);

  return (
    <CenteredModal
      open={open}
      title={current?.label || current?.fileName || t('loads:editor.attachments.previewTitle')}
      closeAriaLabel={t('common:actions.close')}
      size="xl"
      onClose={onClose}
    >
      {current && (
        <div className="space-y-4">
          {/* Viewer Stage */}
          <div className="relative flex min-h-[300px] items-center justify-center overflow-auto rounded-[14px] border border-line-subtle bg-canvas p-3">
            {loading ? (
              <div className="flex flex-col items-center gap-2 py-12 text-[13px] font-semibold text-ink-muted">
                <AppIcon name="refresh" size="md" className="animate-spin text-primary" />
                <span>{t('loads:editor.attachments.loadingPreview')}</span>
              </div>
            ) : error || !blobUrl ? (
              <div className="rounded-[12px] border border-danger-border bg-danger-subtle px-4 py-3 text-[13px] font-semibold text-danger-strong">
                {t('loads:editor.attachments.previewFailed')}
              </div>
            ) : current.isImage ? (
              <div className="flex w-full items-center justify-center overflow-auto">
                <img
                  src={blobUrl}
                  alt={current.fileName}
                  style={{
                    transform: zoom === 1 ? undefined : `scale(${zoom})`,
                    transformOrigin: 'center center',
                  }}
                  className="max-h-[66vh] max-w-full rounded-[10px] object-contain transition-transform duration-200"
                />
              </div>
            ) : current.isPdf ? (
              <iframe
                title={current.fileName}
                src={blobUrl}
                className="h-[68vh] w-full rounded-[10px] border border-line-subtle bg-surface"
              />
            ) : (
              <div className="py-10 text-center text-[13px] font-semibold text-ink-muted">
                {t('loads:editor.attachments.previewUnsupported')}
              </div>
            )}

            {/* Prev / Next Navigation Buttons */}
            {items.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() => activeIndex !== null && onChangeIndex(activeIndex - 1)}
                  aria-label={t('loads:editor.attachments.prevItem')}
                  className="shipper-btn-press absolute start-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-line bg-surface/95 text-ink shadow-md hover:border-primary hover:text-primary-text disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <AppIcon name="chevronRight" size="sm" className="rotate-180 rtl:rotate-0" />
                </button>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => activeIndex !== null && onChangeIndex(activeIndex + 1)}
                  aria-label={t('loads:editor.attachments.nextItem')}
                  className="shipper-btn-press absolute end-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-line bg-surface/95 text-ink shadow-md hover:border-primary hover:text-primary-text disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <AppIcon name="chevronRight" size="sm" className="rtl:rotate-180" />
                </button>
              </>
            )}
          </div>

          {/* Footer Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-3">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-ink-muted">
              <span dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                {(activeIndex ?? 0) + 1} / {items.length}
              </span>
              <span aria-hidden="true">•</span>
              <span dir="ltr" className="max-w-[260px] truncate font-semibold text-ink-secondary">
                {current.fileName}
              </span>
              <span aria-hidden="true">•</span>
              <span dir="ltr" className="tabular-nums">
                {formatBytes(current.sizeBytes)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {current.isImage && blobUrl && !loading && (
                <div
                  role="group"
                  aria-label={t('loads:editor.attachments.zoomLabel')}
                  className="inline-flex items-center rounded-[10px] border border-line-subtle bg-surface-subtle p-0.5"
                >
                  {([1, 1.5, 2] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setZoomState({ index: activeIndex, level })}
                      className={`cursor-pointer rounded-[8px] px-2.5 py-1 text-[11.5px] font-bold tabular-nums transition-colors ${
                        zoom === level
                          ? 'bg-primary text-on-accent'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {level}x
                    </button>
                  ))}
                </div>
              )}

              {blobUrl && !loading && (
                <>
                  <a
                    href={blobUrl}
                    download={current.fileName}
                    className="shipper-btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[12.5px] font-bold text-ink hover:border-primary hover:text-primary-text"
                  >
                    <AppIcon name="upload" size="xs" className="rotate-180" />
                    <span>{t('loads:editor.attachments.downloadBtn')}</span>
                  </a>
                  <a
                    href={blobUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shipper-btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
                  >
                    <AppIcon name="maximize" size="xs" />
                    <span>{t('loads:editor.attachments.openExternalBtn')}</span>
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </CenteredModal>
  );
}
