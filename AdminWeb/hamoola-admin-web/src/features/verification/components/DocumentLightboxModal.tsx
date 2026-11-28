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
import type { ProfileDocumentView } from '../types';
import { formatBytes } from '../../../shared/utils/dateUtils';

interface DocumentLightboxModalProps {
  document: ProfileDocumentView | null;
  onClose: () => void;
}

export const DocumentLightboxModal: React.FC<DocumentLightboxModalProps> = ({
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

    let active = true;
    setIsLoading(true);
    setError(null);
    setZoom(1);
    setRotation(0);

    verificationService
      .fetchDocumentBlob(document.id)
      .then((res) => {
        if (active) {
          setObjectUrl(res.objectUrl);
          setContentType(res.contentType);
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
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [document]);

  if (!document) return null;

  const isPdf =
    contentType.includes('pdf') ||
    document.contentType.includes('pdf');

  const isImage =
    contentType.includes('image') ||
    document.contentType.includes('image') ||
    ['image/jpeg', 'image/png', 'image/webp'].includes(document.contentType);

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
                {getDocumentTypeLabel(document.type)}
              </h4>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                {document.contentType} • {formatBytes(document.length)}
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
                download={`document-${document.id}.${isPdf ? 'pdf' : 'jpg'}`}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل</span>
              </a>
            )}

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Viewer */}
        <div className="flex-1 bg-slate-950 flex items-center justify-center overflow-auto p-4 relative">
          {isLoading ? (
            <div className="flex flex-col items-center gap-3 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
              <p className="text-xs">جاري تحميل المستند بأمان من الخادم...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-2 text-rose-400 max-w-sm text-center">
              <AlertCircle className="w-8 h-8" />
              <p className="text-sm font-semibold">{error}</p>
            </div>
          ) : objectUrl ? (
            isPdf ? (
              <iframe
                src={objectUrl}
                title="معاينة المستند"
                className="w-full h-full rounded-lg border border-slate-800 bg-white"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center overflow-auto">
                <img
                  src={objectUrl}
                  alt="مستند التحقق"
                  style={{
                    transform: `scale(${zoom}) rotate(${rotation}deg)`,
                    transition: 'transform 0.15s ease-out',
                  }}
                  className="max-h-full max-w-full object-contain rounded shadow-lg select-none"
                />
              </div>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
};
