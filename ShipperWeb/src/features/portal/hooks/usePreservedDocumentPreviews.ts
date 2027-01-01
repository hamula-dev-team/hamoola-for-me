import { useEffect, useState } from 'react';
import { fetchVerificationDocumentBlobUrlApi } from '../../../shared/api/verificationApi.ts';
import type { UploadedDocMeta } from '../../../shared/session/shipperSession.ts';

/**
 * Loads authenticated blob preview URLs for preserved backend verification documents
 * and revokes created object URLs on cleanup.
 */
export function usePreservedDocumentPreviews(
  documents: UploadedDocMeta[] | undefined,
  enabled: boolean,
): Record<string, UploadedDocMeta> {
  const [previews, setPreviews] = useState<Record<string, UploadedDocMeta>>({});

  useEffect(() => {
    if (!enabled || !documents || documents.length === 0) {
      setPreviews({});
      return;
    }

    const controller = new AbortController();
    const createdUrls: string[] = [];

    void (async () => {
      const next: Record<string, UploadedDocMeta> = {};
      await Promise.all(
        documents.map(async (doc) => {
          if (!doc.id) return;
          const objectUrl = await fetchVerificationDocumentBlobUrlApi(
            doc.id,
            doc.downloadUrl,
            controller.signal,
          );
          if (controller.signal.aborted) {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
            return;
          }
          if (objectUrl) {
            createdUrls.push(objectUrl);
            next[doc.docType] = {
              ...doc,
              previewUrl: objectUrl,
              isPreserved: true,
            };
          } else {
            next[doc.docType] = {
              ...doc,
              isPreserved: true,
            };
          }
        }),
      );

      if (!controller.signal.aborted) {
        setPreviews(next);
      }
    })();

    return () => {
      controller.abort();
      for (const url of createdUrls) {
        URL.revokeObjectURL(url);
      }
    };
  }, [documents, enabled]);

  return previews;
}
