import React, { useState, useEffect } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Download,
  FileText,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { verificationService } from '../services/verificationService';
import { getDocumentTypeLabel } from './verificationUtils';
import type { DocumentAuditItem } from '../types';
import { formatBytes } from '../../../shared/utils/dateUtils';

interface DocumentLightboxModalProps {
  caseId: string;
  claimId: string | null;
  document: DocumentAuditItem | null;
  onClose: () => void;
}

export const DocumentLightboxModal: React.FC<DocumentLightboxModalProps> = ({
  caseId,
  claimId,
  document,
  onClose,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [contentType, setContentType] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    if (!document) {
      setObjectUrl(null);
      return;
    }

    if (!claimId) {
      setError('يجب استلام الحالة (X-Claim-Id) لمعاينة المستندات.');
      setObjectUrl(null);
      return;
    }

    let active = true;
    let createdUrl: string | null = null;
    setIsLoading(true);
    setError(null);
    setZoom(1);
    setRotation(0);

    verificationService
      .fetchDocumentBlob(caseId, document.documentId, claimId)
      .then((res) => {
        createdUrl = res.objectUrl;
        if (active) {
          setObjectUrl(res.objectUrl);
          setContentType(res.contentType);
        } else {
          URL.revokeObjectURL(res.objectUrl);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'فشل في تحميل المستند');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [caseId, claimId, document]);

  if (!document) return null;

  const isPdf =
    contentType.includes('pdf') ||
    document.mimeType.includes('pdf');

  const isImage =
    contentType.includes('image') ||
    document.mimeType.includes('image') ||
    ['image/jpeg', 'image/png', 'image/webp'].includes(document.mimeType);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-5xl h-[88vh] bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center justify-between px-6 py-3.5 bg-slate-950/60 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">
                {getDocumentTypeLabel(document.documentType)}
              </h4>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                {document.fileName} • {document.mimeType} • {formatBytes(document.fileSizeBytes)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Viewer Controls for Images */}
            {isImage && (
              <div className="flex items-center bg-slate-800/80 rounded-xl p-1 border border-slate-700/50 mr-2">
                <button
                  type="button"
                  title="تكبير"
                  onClick={() => setZoom((z) => Math.min(z + 0.25, 3))}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="تصغير"
                  onClick={() => setZoom((z) => Math.max(z - 0.25, 0.5))}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="تدوير 90°"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 transition-colors"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Direct Download */}
            {objectUrl && (
              <a
                href={objectUrl}
                download={document.fileName || `document-${document.documentId}.${isPdf ? 'pdf' : 'jpg'}`}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل</span>
              </a>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المعاينة"
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Viewport content */}
        <div className="flex-1 bg-slate-950/40 relative flex items-center justify-center overflow-auto p-6">
          {isLoading ? (
            <div className="flex flex-col items-center gap-3 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
              <p className="text-xs font-medium">جاري فك تشفير وتحميل المستند...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-2 text-rose-400 text-center max-w-md">
              <AlertCircle className="w-10 h-10" />
              <p className="text-sm font-semibold">تعذر تحميل المعاينة</p>
              <p className="text-xs text-slate-400">{error}</p>
            </div>
          ) : objectUrl ? (
            isPdf ? (
              <iframe
                src={objectUrl}
                title={document.fileName || 'PDF Preview'}
                className="w-full h-full rounded-xl border border-slate-800 bg-white"
              />
            ) : isImage ? (
              <img
                src={objectUrl}
                alt={getDocumentTypeLabel(document.documentType)}
                className="max-w-full max-h-full object-contain transition-transform duration-200 shadow-lg rounded-lg"
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                }}
              />
            ) : (
              <div className="text-center text-slate-300 space-y-2">
                <FileText className="w-12 h-12 mx-auto text-slate-500" />
                <p className="text-sm">نوع ملف غير مدعوم للعرض المباشر ({document.mimeType})</p>
              </div>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
};
