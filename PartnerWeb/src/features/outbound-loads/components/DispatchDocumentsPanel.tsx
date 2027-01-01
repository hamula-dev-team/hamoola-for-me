import { type ChangeEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePartnerSession as usePartnerActor } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  fetchOutboundAttachmentBlob,
  replaceOutboundAttachment,
  uploadOutboundAttachment,
} from '../api/outboundLoadsApi.ts';
import type {
  OutboundDispatchDocumentItemDto,
  OutboundDispatchDocumentsDto,
} from '../types/outboundLoads.types.ts';

export interface DispatchDocumentsPanelProps {
  loadId: string;
  dispatchDocs: OutboundDispatchDocumentsDto;
  lang: 'ar' | 'en';
  /** Strictly false for executing carriers (read-only); true only for load owner in eligible statuses. */
  allowMutations: boolean;
  onRefresh?: () => Promise<void>;
  onNotify?: (tone: 'success' | 'error', message: string) => void;
}

export function DispatchDocumentsPanel({
  loadId,
  dispatchDocs,
  lang,
  allowMutations,
  onRefresh,
  onNotify,
}: DispatchDocumentsPanelProps) {
  const { t } = useTranslation(['outboundLoads', 'common']);
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerActor();
  const actor = { actorUserId, partnerAccountId, accountType, actorRole };

  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState<{ url: string; title: string; isImage: boolean } | null>(null);
  const activeTargetRef = useRef<{ mode: 'upload' | 'replace'; item: OutboundDispatchDocumentItemDto } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (dispatchDocs.items.length === 0) {
    return null;
  }

  const missingCount = dispatchDocs.items.filter(
    (i) => i.requirementStage === 'RequiredBeforeDispatch' && i.status !== 'Satisfied',
  ).length;
  const isLegacy = dispatchDocs.evaluationSource === 'LegacyNoSnapshot';

  const triggerFilePicker = (mode: 'upload' | 'replace', item: OutboundDispatchDocumentItemDto) => {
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
      if (target.mode === 'upload') {
        await uploadOutboundAttachment(
          loadId,
          file,
          'SupportingDocument',
          target.item.documentTypeId,
          actor,
        );
        onNotify?.('success', t('outboundLoads:dispatchDocs.uploadSuccess'));
      } else if (target.item.attachmentId) {
        await replaceOutboundAttachment(
          loadId,
          target.item.attachmentId,
          file,
          dispatchDocs.loadRowVersion,
          actor,
        );
        onNotify?.('success', t('outboundLoads:dispatchDocs.replaceSuccess'));
      }
      if (onRefresh) await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('common:errors.apiUnavailable');
      setInlineError(msg);
      onNotify?.('error', msg);
    } finally {
      setBusyDocId(null);
      activeTargetRef.current = null;
    }
  };

  const handlePreview = async (item: OutboundDispatchDocumentItemDto) => {
    if (!item.attachmentId || item.status !== 'Satisfied') return;
    setInlineError(null);
    try {
      const blob = await fetchOutboundAttachmentBlob(loadId, item.attachmentId, actor);
      if (previewState?.url) URL.revokeObjectURL(previewState.url);
      setPreviewState({
        url: URL.createObjectURL(blob),
        title: lang === 'en' ? item.documentTypeNameEn : item.documentTypeNameAr,
        isImage: blob.type.startsWith('image/'),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('common:errors.apiUnavailable');
      setInlineError(msg);
    }
  };

  const closePreview = () => {
    if (previewState?.url) URL.revokeObjectURL(previewState.url);
    setPreviewState(null);
  };

  const statusTone = (status: OutboundDispatchDocumentItemDto['status']) =>
    status === 'Satisfied'
      ? 'success'
      : status === 'Quarantined'
        ? 'danger'
        : 'warning';

  const stageTone = (stage: OutboundDispatchDocumentItemDto['requirementStage']) =>
    stage === 'RequiredBeforePublish'
      ? 'danger'
      : stage === 'RequiredBeforeDispatch'
        ? 'warning'
        : 'info';

  return (
    <section className="partner-surface-card space-y-4 rounded-[18px] p-5">
      {allowMutations && (
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          className="hidden"
          onChange={(e) => void handleFileChange(e)}
        />
      )}

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-subtle pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[16px] font-extrabold text-ink">
              {t('outboundLoads:dispatchDocs.title')}
            </h2>
            {missingCount > 0 && !isLegacy ? (
              <StatusBadge
                tone="warning"
                label={t('outboundLoads:dispatchDocs.missingBadge', { count: missingCount })}
              />
            ) : (
              <StatusBadge tone="success" label={t('outboundLoads:dispatchDocs.readyBadge')} />
            )}
          </div>
          <p className="text-[12.5px] text-ink-muted">
            {isLegacy
              ? t('outboundLoads:dispatchDocs.legacyHint')
              : allowMutations
                ? t('outboundLoads:dispatchDocs.ownerSubtitle')
                : t('outboundLoads:dispatchDocs.carrierReadOnlyHint')}
          </p>
        </div>
        {dispatchDocs.snapshotCycleNumber && (
          <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-[11.5px] font-bold text-ink-secondary">
            {t('outboundLoads:dispatchDocs.snapshotBadge', { cycle: dispatchDocs.snapshotCycleNumber })}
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
          const canPreview = Boolean(item.attachmentId) && item.status === 'Satisfied';
          const canUpload = allowMutations && Boolean(item.canUpload);
          const canReplace = allowMutations && Boolean(item.canReplace);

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
                    label={t(`outboundLoads:dispatchDocs.stages.${item.requirementStage}`)}
                  />
                  <StatusBadge
                    tone={statusTone(item.status)}
                    label={t(`outboundLoads:dispatchDocs.statuses.${item.status}`)}
                  />
                  {item.legalHoldActive && (
                    <StatusBadge
                      tone="danger"
                      label={t('outboundLoads:dispatchDocs.legalHoldBadge')}
                    />
                  )}
                </div>
                <p className="text-[12px] text-ink-muted">
                  {t('outboundLoads:dispatchDocs.responsibleLabel')}:{' '}
                  <span className="font-bold text-ink-secondary">
                    {t('outboundLoads:dispatchDocs.responsibleOwner')}
                  </span>
                  {' • '}
                  {t(`outboundLoads:dispatchDocs.triggers.${item.triggerKind}`, { defaultValue: item.triggerKind })}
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
                    {item.quarantinedReason || t('outboundLoads:dispatchDocs.quarantinedHint')}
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
                    <span>{t('outboundLoads:dispatchDocs.previewBtn')}</span>
                  </button>
                )}
                {canUpload && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => triggerFilePicker('upload', item)}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                  >
                    <AppIcon name="upload" size="xs" />
                    <span>
                      {isBusy ? t('outboundLoads:dispatchDocs.uploading') : t('outboundLoads:dispatchDocs.uploadBtn')}
                    </span>
                  </button>
                )}
                {canReplace && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => triggerFilePicker('replace', item)}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[12.5px] font-bold text-primary-text hover:bg-primary hover:text-on-accent disabled:opacity-50"
                  >
                    <AppIcon name="refresh" size="xs" />
                    <span>
                      {isBusy ? t('outboundLoads:dispatchDocs.uploading') : t('outboundLoads:dispatchDocs.replaceBtn')}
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
