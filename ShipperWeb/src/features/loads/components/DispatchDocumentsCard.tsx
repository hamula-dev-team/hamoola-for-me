import { type ChangeEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchShipperBlob } from '../../../shared/api/httpClient.ts';
import { useShipperSession } from '../../../shared/auth/shipperSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import type {
  LoadDispatchDocumentItemDto,
  LoadDispatchDocumentsDto,
} from '../types/loads.types.ts';

export interface DispatchDocumentsCardProps {
  loadId: string;
  dispatchDocs: LoadDispatchDocumentsDto;
  lang: 'ar' | 'en';
  onRefresh: () => Promise<void>;
  onNotify: (tone: 'success' | 'error', message: string) => void;
}

export function DispatchDocumentsCard({
  loadId,
  dispatchDocs,
  lang,
  onRefresh,
  onNotify,
}: DispatchDocumentsCardProps) {
  const { t } = useTranslation(['loads', 'common']);
  const { actorUserId, ownerAccountId } = useShipperSession();
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState<{ url: string; title: string; isImage: boolean } | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const activeTargetRef = useRef<{ mode: 'upload' | 'replace'; item: LoadDispatchDocumentItemDto } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (dispatchDocs.items.length === 0) {
    return null;
  }

  const missingCount = dispatchDocs.items.filter(
    (i) => i.requirementStage === 'RequiredBeforeDispatch' && i.status !== 'Satisfied',
  ).length;

  const isLegacy = dispatchDocs.evaluationSource === 'LegacyNoSnapshot';

  const triggerFilePicker = (mode: 'upload' | 'replace', item: LoadDispatchDocumentItemDto) => {
    setInlineError(null);
    activeTargetRef.current = { mode, item };
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = activeTargetRef.current;
    if (!file || !target) return;

    setBusyDocId(target.item.documentTypeId);
    setInlineError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      if (target.mode === 'upload') {
        form.append('attachmentCategory', 'SupportingDocument');
        form.append('documentTypeId', target.item.documentTypeId);
        await shipperLoadsApi.uploadAttachment(loadId, form, { actorUserId, ownerAccountId });
        onNotify('success', t('loads:dispatchDocs.uploadSuccess'));
      } else if (target.item.attachmentId) {
        form.append('expectedLoadRowVersion', dispatchDocs.loadRowVersion);
        await shipperLoadsApi.replaceAttachment(
          loadId,
          target.item.attachmentId,
          form,
          { actorUserId, ownerAccountId },
        );
        onNotify('success', t('loads:dispatchDocs.replaceSuccess'));
      }
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('common:errors.unknown');
      setInlineError(msg);
      onNotify('error', msg);
    } finally {
      setBusyDocId(null);
      activeTargetRef.current = null;
    }
  };

  const handlePreview = async (item: LoadDispatchDocumentItemDto) => {
    if (!item.attachmentId || item.status === 'Quarantined' || item.status === 'PendingScan') return;
    setInlineError(null);
    try {
      const blob = await fetchShipperBlob(
        `/api/v1/transport-requests/loads/${loadId}/attachments/${item.attachmentId}/content`,
        { actorUserId, ownerAccountId },
      );
      if (previewState?.url) URL.revokeObjectURL(previewState.url);
      const url = URL.createObjectURL(blob);
      setPreviewState({
        url,
        title: lang === 'en' ? item.documentTypeNameEn : item.documentTypeNameAr,
        isImage: blob.type.startsWith('image/'),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('common:errors.unknown');
      setInlineError(msg);
    }
  };

  const closePreview = () => {
    if (previewState?.url) URL.revokeObjectURL(previewState.url);
    setPreviewState(null);
  };

  const statusTone = (status: LoadDispatchDocumentItemDto['status']) =>
    status === 'Satisfied'
      ? 'success'
      : status === 'Quarantined'
        ? 'danger'
        : status === 'PendingScan'
          ? 'warning'
          : 'warning';

  const stageTone = (stage: LoadDispatchDocumentItemDto['requirementStage']) =>
    stage === 'RequiredBeforePublish'
      ? 'danger'
      : stage === 'RequiredBeforeDispatch'
        ? 'warning'
        : 'info';

  return (
    <section className="shipper-surface-card space-y-4 rounded-[16px] border border-line-card bg-surface p-5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        className="hidden"
        onChange={(e) => void handleFileChange(e)}
      />

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-subtle pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[16px] font-extrabold text-ink">
              {t('loads:dispatchDocs.title')}
            </h2>
            {missingCount > 0 && !isLegacy ? (
              <StatusBadge
                tone="warning"
                label={t('loads:dispatchDocs.missingBadge', { count: missingCount })}
              />
            ) : (
              <StatusBadge
                tone="success"
                label={t('loads:dispatchDocs.readyBadge')}
              />
            )}
          </div>
          <p className="text-[12.5px] text-ink-muted">
            {isLegacy
              ? t('loads:dispatchDocs.legacyHint')
              : t('loads:dispatchDocs.subtitle')}
          </p>
        </div>
        {dispatchDocs.snapshotCycleNumber && (
          <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-[11.5px] font-bold text-ink-secondary">
            {t('loads:dispatchDocs.snapshotBadge', { cycle: dispatchDocs.snapshotCycleNumber })}
          </span>
        )}
      </div>

      {inlineError && (
        <div
          role="alert"
          className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-bold text-danger-strong"
        >
          {inlineError}
        </div>
      )}

      <ul className="space-y-2.5">
        {dispatchDocs.items.map((item) => {
          const title = lang === 'en' ? item.documentTypeNameEn : item.documentTypeNameAr;
          const note = lang === 'en' ? item.notesEn : item.notesAr;
          const isBusy = busyDocId === item.documentTypeId;
          const canPreview =
            Boolean(item.attachmentId) && item.status === 'Satisfied';

          return (
            <li
              key={item.documentTypeId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14px] font-extrabold text-ink">{title}</span>
                  <StatusBadge
                    tone={stageTone(item.requirementStage)}
                    label={t(`loads:dispatchDocs.stages.${item.requirementStage}`)}
                  />
                  <StatusBadge
                    tone={statusTone(item.status)}
                    label={t(`loads:dispatchDocs.statuses.${item.status}`)}
                  />
                  {item.legalHoldActive && (
                    <StatusBadge
                      tone="danger"
                      label={t('loads:dispatchDocs.legalHoldBadge')}
                    />
                  )}
                </div>

                <p className="text-[12px] text-ink-muted">
                  {t('loads:dispatchDocs.responsibleLabel')}:{' '}
                  <span className="font-bold text-ink-secondary">
                    {t('loads:dispatchDocs.responsibleOwner')}
                  </span>
                  {' • '}
                  {t(`loads:dispatchDocs.triggers.${item.triggerKind}`, { defaultValue: item.triggerKind })}
                </p>

                {note && <p className="text-[12px] text-ink-secondary">{note}</p>}

                {item.originalFileName && (
                  <p dir="ltr" className="truncate text-[11.5px] text-ink-muted">
                    {item.customDocumentTypeName ? `${item.customDocumentTypeName} — ` : ''}
                    {item.originalFileName}
                  </p>
                )}

                {item.status === 'Quarantined' && (
                  <p className="text-[12px] font-semibold text-danger-strong">
                    {item.quarantinedReason || t('loads:dispatchDocs.quarantinedHint')}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canPreview && (
                  <button
                    type="button"
                    onClick={() => void handlePreview(item)}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink hover:border-primary"
                  >
                    <AppIcon name="eye" size="xs" />
                    <span>{t('loads:dispatchDocs.previewBtn')}</span>
                  </button>
                )}

                {item.canUpload && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => triggerFilePicker('upload', item)}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                  >
                    <AppIcon name="upload" size="xs" />
                    <span>
                      {isBusy ? t('loads:dispatchDocs.uploading') : t('loads:dispatchDocs.uploadBtn')}
                    </span>
                  </button>
                )}

                {item.canReplace && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => triggerFilePicker('replace', item)}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[12.5px] font-bold text-primary-text hover:bg-primary hover:text-on-accent disabled:opacity-50"
                  >
                    <AppIcon name="refresh" size="xs" />
                    <span>
                      {isBusy ? t('loads:dispatchDocs.uploading') : t('loads:dispatchDocs.replaceBtn')}
                    </span>
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {previewState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewState.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={closePreview}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-[16px] bg-surface shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line-subtle px-4 py-3">
              <h3 className="text-[14px] font-bold text-ink">{previewState.title}</h3>
              <button
                type="button"
                onClick={closePreview}
                className="cursor-pointer rounded-[8px] border border-line px-3 py-1 text-[12px] font-bold text-ink"
              >
                {t('common:actions.close')}
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-canvas p-3">
              {previewState.isImage ? (
                <img
                  src={previewState.url}
                  alt={previewState.title}
                  className="max-h-[70vh] max-w-full rounded-[8px] object-contain"
                />
              ) : (
                <iframe
                  src={previewState.url}
                  title={previewState.title}
                  className="h-[70vh] w-full rounded-[8px] border border-line-subtle bg-surface"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
