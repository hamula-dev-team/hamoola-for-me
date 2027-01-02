import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type { VerificationRequestItem } from '../../../shared/admin/types.ts';
import {
  fetchAdminApprovedDocumentBlobUrlApi,
  fetchAdminVerificationAttachmentStreamUrlApi,
  fetchAdminVerificationDocumentBlobUrlApi,
} from '../../../shared/api/verificationAdminApi.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';

interface DocumentViewerPaneProps {
  item: VerificationRequestItem;
  stepDocTypes: string[];
  preloadedUrls?: Record<string, string>;
  onDocumentPreviewStatusChange?: (documentId: string, ready: boolean) => void;
}

export function DocumentViewerPane({
  item,
  stepDocTypes,
  preloadedUrls,
  onDocumentPreviewStatusChange,
}: DocumentViewerPaneProps) {
  const { t, i18n } = useTranslation('admin');
  const { accessToken } = useAdminStore();

  const stepDocs = item.documents.filter((d) =>
    stepDocTypes.includes(d.documentType),
  );
  const docsToShow = stepDocs.length > 0 ? stepDocs : item.documents;

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [loadedDoc, setLoadedDoc] = useState<{
    key: string;
    url: string | null;
    status: 'loaded' | 'error';
  } | null>(null);

  const safeIdx = Math.min(selectedIdx, Math.max(0, docsToShow.length - 1));
  const currentDoc = docsToShow[safeIdx];
  const currentDocType = currentDoc?.documentType ?? null;
  const currentDocId = currentDoc?.id ?? null;
  const isApprovedArchive = Boolean(currentDoc?.isApprovedArchive);
  const preloadedUrl = currentDocId
    ? (preloadedUrls?.[currentDocId] ??
      (currentDocType ? preloadedUrls?.[currentDocType] : undefined))
    : currentDocType
      ? preloadedUrls?.[currentDocType]
      : undefined;
  const docKey =
    !preloadedUrl && accessToken && currentDocType
      ? `${item.id}:${currentDocId ?? currentDocType}:${isApprovedArchive ? 'archive' : 'active'}:${i18n.language}`
      : null;

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (preloadedUrl || !docKey || !accessToken || !currentDocType) {
      return;
    }

    const fetchPromise =
      isApprovedArchive && currentDocId
        ? fetchAdminApprovedDocumentBlobUrlApi(
            accessToken,
            currentDocId,
            i18n.language,
          )
        : currentDocId
          ? fetchAdminVerificationAttachmentStreamUrlApi(
              accessToken,
              currentDocId,
              i18n.language,
            ).then((streamUrl) =>
              streamUrl ??
              fetchAdminVerificationDocumentBlobUrlApi(
                accessToken,
                item.id,
                currentDocType,
                i18n.language,
              ),
            )
          : fetchAdminVerificationDocumentBlobUrlApi(
              accessToken,
              item.id,
              currentDocType,
              i18n.language,
            );

    void fetchPromise
      .then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        if (url) {
          createdUrl = url;
          setLoadedDoc({ key: docKey, url, status: 'loaded' });
        } else {
          setLoadedDoc({ key: docKey, url: null, status: 'error' });
        }
      })
      .catch(() => {
        if (active) setLoadedDoc({ key: docKey, url: null, status: 'error' });
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [
    accessToken,
    currentDocId,
    currentDocType,
    docKey,
    i18n.language,
    isApprovedArchive,
    item.id,
    preloadedUrl,
  ]);

  const activeUrl =
    preloadedUrl ??
    (docKey && loadedDoc?.key === docKey && loadedDoc.status === 'loaded'
      ? loadedDoc.url
      : null);

  useEffect(() => {
    if (!currentDocId) return;
    if (!activeUrl) {
      onDocumentPreviewStatusChange?.(currentDocId, false);
    }
  }, [activeUrl, currentDocId, onDocumentPreviewStatusChange]);

  if (!currentDoc) {
    return (
      <div className="flex h-full items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-6 text-[13px] font-semibold text-[#64748B]">
        {t('queue.viewer.empty')}
      </div>
    );
  }

  const currentDocLabel = t(`profiles.docTypes.${currentDoc.documentType}`, {
    defaultValue: currentDoc.documentType,
  });
  const isLoading =
    !preloadedUrl && Boolean(docKey && (!loadedDoc || loadedDoc.key !== docKey));

  return (
    <div className="flex min-w-0 flex-col rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-3 sm:p-5 lg:h-full">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
        <h3 className="min-w-0 break-words text-[13px] font-bold text-[#14213D] sm:text-[14px]">
          {t('queue.viewer.currentTitlePrefix')}
          <span className="text-[#4338CA]">{currentDocLabel}</span>
        </h3>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11.5px] font-semibold text-[#475569] hover:bg-[#F1F5F9]"
          >
            <AppIcon name="rotateCw" size="xs" />
            <span>{t('queue.viewer.rotate')}</span>
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(80, z - 15))}
            aria-label={t('queue.viewer.zoomOutAria')}
            className="cursor-pointer rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] p-1.5 text-[#475569] hover:bg-[#F1F5F9]"
          >
            <AppIcon name="zoomOut" size="xs" />
          </button>
          <span dir="ltr" className="min-w-[40px] text-center text-[11.5px] font-bold tabular-nums text-[#475569]">
            {zoom}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(150, z + 15))}
            aria-label={t('queue.viewer.zoomInAria')}
            className="cursor-pointer rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] p-1.5 text-[#475569] hover:bg-[#F1F5F9]"
          >
            <AppIcon name="zoomIn" size="xs" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(100);
              setRotation(0);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11.5px] font-semibold text-[#475569] hover:bg-[#F1F5F9]"
          >
            <AppIcon name="maximize" size="xs" />
            <span>{t('queue.viewer.reset')}</span>
          </button>
        </div>
      </div>

      <div className="mt-3 flex min-h-[220px] w-full items-center justify-center overflow-auto rounded-[6px] bg-[#F8FAFC] p-2.5 sm:min-h-[340px] sm:p-4 lg:min-h-0 lg:flex-1">
        {isLoading ? (
          <div className="text-center text-[13px] font-semibold text-[#64748B]">
            {t('queue.viewer.loading')}
          </div>
        ) : activeUrl && currentDoc.mimeType === 'application/pdf' ? (
          <iframe
            src={activeUrl}
            title={currentDocLabel}
            className="h-[340px] w-full rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] sm:h-[440px] lg:h-[520px]"
            onLoad={() => currentDocId && onDocumentPreviewStatusChange?.(currentDocId, true)}
            onError={() => currentDocId && onDocumentPreviewStatusChange?.(currentDocId, false)}
          />
        ) : activeUrl ? (
          <div className="flex max-h-full w-full items-center justify-center overflow-auto p-1">
            <img
              src={activeUrl}
              alt={currentDocLabel}
              onLoad={(event) =>
                currentDocId &&
                onDocumentPreviewStatusChange?.(
                  currentDocId,
                  event.currentTarget.naturalWidth > 0,
                )
              }
              onError={() => currentDocId && onDocumentPreviewStatusChange?.(currentDocId, false)}
              style={{
                transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
              }}
              className="max-h-[260px] w-auto max-w-full origin-center rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] object-contain transition-transform duration-200 sm:max-h-[380px] lg:max-h-[500px]"
            />
          </div>
        ) : (
          <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 text-center text-[13px] font-semibold text-[#B91C1C]">
            {t('queue.viewer.loadError')}
          </div>
        )}
      </div>

      {docsToShow.length > 1 && (
        <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:gap-2">
          {docsToShow.map((doc, idx) => {
            const active = idx === safeIdx;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  setSelectedIdx(idx);
                  setRotation(0);
                }}
                className={[
                  'max-w-full cursor-pointer rounded-[9px] border px-2.5 py-1.5 text-center text-[11.5px] font-semibold transition-colors sm:px-3 sm:text-[12px]',
                  active
                    ? 'border-[#0054A6] dark:border-[#7C3AED] bg-[#EEF2FF] text-[#312E81]'
                    : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC]',
                ].join(' ')}
              >
                {t(`profiles.docTypes.${doc.documentType}`, {
                  defaultValue: doc.documentType,
                })}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
