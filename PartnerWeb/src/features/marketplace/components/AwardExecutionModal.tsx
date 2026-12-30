import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  PartnerApiError,
  type PartnerActorHeadersContext,
} from '../../../shared/api/httpClient.ts';
import { getApiBaseUrl } from '../../../shared/config/portalConfig.ts';
import { getActivePartnerToken } from '../../../shared/session/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  getAwardOperationalLocations,
  listLoadAttachments,
  respondToAwardReversal,
} from '../api/marketplaceApi.ts';
import type {
  LoadAttachmentDto,
  LoadAwardDto,
  OperationalLocationRevealDto,
} from '../types/marketplace.types.ts';
import {
  formatMoneyAmount,
  formatNumeric,
  formatUtcTimestamp,
  type UiLang,
} from '../utils/marketplaceFormatting.ts';
import {
  AttachmentLightboxModal,
  type PartnerLightboxItem,
} from './AttachmentLightboxModal.tsx';

export interface AwardExecutionModalProps {
  award: LoadAwardDto | null;
  lang: UiLang;
  actor: PartnerActorHeadersContext;
  onClose: () => void;
  onActionSuccess: (message: string) => void;
  onActionError: (message: string) => void;
  onRequestReversal: (award: LoadAwardDto) => void;
  onOpenDispute: (award: LoadAwardDto) => void;
}

export function AwardExecutionModal({
  award,
  lang,
  actor,
  onClose,
  onActionSuccess,
  onActionError,
  onRequestReversal,
  onOpenDispute,
}: AwardExecutionModalProps) {
  const { t } = useTranslation(['marketplace', 'common']);
  const [locations, setLocations] = useState<OperationalLocationRevealDto | null>(null);
  const [locationsLoading, setLocationsLoading] = useState(false);
  const [locationsError, setLocationsError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<LoadAttachmentDto[]>([]);
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  const [reversalNotes, setReversalNotes] = useState('');
  const [responding, setResponding] = useState(false);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxBlobUrl, setLightboxBlobUrl] = useState<string | null>(null);
  const [lightboxLoading, setLightboxLoading] = useState(false);
  const [lightboxError, setLightboxError] = useState(false);
  const blobUrlRef = useRef<string | null>(null);

  const open = Boolean(award);
  const arrow = lang === 'en' ? '→' : '←';

  useEffect(() => {
    if (!award) {
      setLocations(null);
      setLocationsError(null);
      setAttachments([]);
      setReversalNotes('');
      setLightboxIndex(null);
      return;
    }

    const controller = new AbortController();
    setLocationsLoading(true);
    setLocationsError(null);
    setAttachmentsLoading(true);

    const locPromise =
      award.awardStatus === 'ActiveEscrowFunded'
        ? getAwardOperationalLocations(award.awardId, actor, controller.signal)
            .then((res) => {
              if (!controller.signal.aborted) setLocations(res);
            })
            .catch((err) => {
              if ((err as Error).name === 'AbortError' || controller.signal.aborted) return;
              setLocationsError(
                err instanceof PartnerApiError
                  ? err.message || t(`common:errors.${err.kind}`)
                  : t('common:errors.apiUnavailable'),
              );
            })
            .finally(() => {
              if (!controller.signal.aborted) setLocationsLoading(false);
            })
        : Promise.resolve().then(() => {
            if (!controller.signal.aborted) setLocationsLoading(false);
          });

    const attPromise = listLoadAttachments(award.loadId, actor, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setAttachments(res);
      })
      .catch(() => {
        if (!controller.signal.aborted) setAttachments([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setAttachmentsLoading(false);
      });

    void Promise.all([locPromise, attPromise]);

    return () => {
      controller.abort();
    };
  }, [actor, award, t]);

  const lightboxItems = useMemo<PartnerLightboxItem[]>(
    () =>
      attachments.map((att) => ({
        id: att.attachmentId,
        fileName: att.originalFileName,
        mimeType: att.mimeType,
        sizeBytes: att.fileSizeBytes,
        label: att.customDocumentTypeName || att.originalFileName,
        isImage: att.mimeType.startsWith('image/'),
        isPdf: att.mimeType === 'application/pdf',
      })),
    [attachments],
  );

  const revokeBlob = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    setLightboxBlobUrl(null);
  }, []);

  useEffect(() => {
    if (lightboxIndex === null || !attachments[lightboxIndex]) {
      revokeBlob();
      return;
    }
    const target = attachments[lightboxIndex];
    const controller = new AbortController();
    setLightboxLoading(true);
    setLightboxError(false);

    const token = getActivePartnerToken();
    const url = target.contentUrl.startsWith('http')
      ? target.contentUrl
      : `${getApiBaseUrl()}${target.contentUrl}`;

    fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('preview_failed');
        const blob = await res.blob();
        if (controller.signal.aborted) return;
        revokeBlob();
        const objectUrl = URL.createObjectURL(blob);
        blobUrlRef.current = objectUrl;
        setLightboxBlobUrl(objectUrl);
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError' || controller.signal.aborted) return;
        setLightboxError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLightboxLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [attachments, lightboxIndex, revokeBlob]);

  useEffect(() => revokeBlob, [revokeBlob]);

  const canRespondToReversal =
    Boolean(award?.activeReversalRequestId) &&
    award?.activeReversalStatus === 'PendingCounterpartyResponse' &&
    award?.activeReversalRequestedByRole === 'LoadOwner';

  const handleRespondReversal = async (approve: boolean) => {
    if (!award?.activeReversalRequestId) return;
    setResponding(true);
    try {
      await respondToAwardReversal(
        award.activeReversalRequestId,
        {
          expectedVersion: award.activeReversalVersion ?? 1,
          approve,
          notes: reversalNotes.trim() || null,
        },
        actor,
      );
      onActionSuccess(
        t(
          approve
            ? 'marketplace:awards.reversalApproveSuccess'
            : 'marketplace:awards.reversalRejectSuccess',
        ),
      );
      onClose();
    } catch (err) {
      onActionError(
        err instanceof PartnerApiError
          ? err.message || t(`common:errors.${err.kind}`)
          : t('common:errors.apiUnavailable'),
      );
    } finally {
      setResponding(false);
    }
  };

  const supportingDocs = useMemo(
    () => attachments.filter((a) => a.attachmentCategory === 'SupportingDocument'),
    [attachments],
  );
  const cargoPhotos = useMemo(
    () => attachments.filter((a) => a.attachmentCategory === 'CargoPhoto'),
    [attachments],
  );

  const originLabel =
    (lang === 'en' ? award?.originDisplayEn : award?.originDisplayAr) || '—';
  const destLabel =
    (lang === 'en' ? award?.destinationDisplayEn : award?.destinationDisplayAr) || '—';
  const cargoLabel =
    (lang === 'en' ? award?.cargoCategoryEn : award?.cargoCategoryAr) || null;

  return (
    <>
      <CenteredModal
        open={open}
        title={
          award?.publicLoadNumber
            ? `${award.publicLoadNumber} — ${t('marketplace:awards.executionModalTitle')}`
            : t('marketplace:awards.executionModalTitle')
        }
        closeAriaLabel={t('common:actions.close')}
        size="xl"
        onClose={onClose}
      >
        {award && (
          <div className="space-y-4">
            {/* Route & Financial Summary */}
            <section className="rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[15px] font-extrabold text-ink">
                    {originLabel} <span className="mx-1 text-primary-text">{arrow}</span> {destLabel}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-ink-muted">
                    {cargoLabel && <span>{cargoLabel}</span>}
                    {typeof award.estimatedTotalWeightKg === 'number' && (
                      <>
                        {cargoLabel && <span aria-hidden="true">•</span>}
                        <span dir="ltr" className="tabular-nums">
                          {formatNumeric(award.estimatedTotalWeightKg / 1000, lang, 1)}{' '}
                          {t('marketplace:search.mapFirst.tonUnit')}
                        </span>
                      </>
                    )}
                    {award.ownerDisplayName && (
                      <>
                        <span aria-hidden="true">•</span>
                        <span>
                          {t('marketplace:awards.shipperLabel')}: {award.ownerDisplayName}
                        </span>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={t(`marketplace:awards.statuses.${award.awardStatus}`, {
                      defaultValue: award.awardStatus,
                    })}
                    tone={
                      award.awardStatus === 'ActiveEscrowFunded'
                        ? 'success'
                        : award.awardStatus === 'Disputed'
                          ? 'danger'
                          : 'warning'
                    }
                    showDot
                  />
                  {award.activeDisputeCode && (
                    <StatusBadge
                      label={`${t('marketplace:awards.activeDisputeBadge')}: ${award.activeDisputeCode}`}
                      tone="danger"
                      showDot
                    />
                  )}
                </div>
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <div className="rounded-[10px] border border-line-subtle bg-surface p-2.5">
                  <p className="text-[11.5px] font-semibold text-ink-muted">
                    {t('marketplace:awards.agreedFreight')}
                  </p>
                  <p dir="ltr" className="mt-0.5 text-[14px] font-bold tabular-nums text-ink">
                    {formatMoneyAmount(award.agreedFreightAmount, award.loadCurrency, lang)}
                  </p>
                </div>
                <div className="rounded-[10px] border border-line-subtle bg-surface p-2.5">
                  <p className="text-[11.5px] font-semibold text-ink-muted">
                    {t('marketplace:awards.estimatedCommission')}
                  </p>
                  <p dir="ltr" className="mt-0.5 text-[14px] font-bold tabular-nums text-ink">
                    {formatMoneyAmount(
                      award.estimatedProviderCommissionAmount,
                      award.loadCurrency,
                      lang,
                    )}
                  </p>
                </div>
                <div className="rounded-[10px] border border-primary/25 bg-primary-soft/40 p-2.5">
                  <p className="text-[11.5px] font-semibold text-primary-text">
                    {t('marketplace:awards.estimatedNetPayout')}
                  </p>
                  <p dir="ltr" className="mt-0.5 text-[14.5px] font-extrabold tabular-nums text-primary-text">
                    {formatMoneyAmount(award.estimatedNetPayoutAmount, award.loadCurrency, lang)}
                  </p>
                </div>
              </div>
            </section>

            {/* Active Reversal Request + Counterparty Response */}
            {award.activeReversalRequestId && (
              <section className="space-y-3 rounded-[14px] border border-warning-border bg-warning-soft/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-warning-strong">
                    <AppIcon name="alertTriangle" size="sm" />
                    <h3 className="text-[14px] font-bold">
                      {canRespondToReversal
                        ? t('marketplace:awards.reversalPendingYourResponse')
                        : t('marketplace:awards.reversalActiveHeading')}
                    </h3>
                  </div>
                  <StatusBadge
                    label={t(
                      `marketplace:awards.reversalStatuses.${award.activeReversalStatus ?? ''}`,
                      { defaultValue: award.activeReversalStatus ?? '' },
                    )}
                    tone="warning"
                  />
                </div>
                {award.activeReversalReasonDetails && (
                  <p className="text-[13px] font-medium text-ink">
                    {award.activeReversalReasonDetails}
                  </p>
                )}
                {award.activeReversalResponseDeadlineUtc && (
                  <p className="text-[12px] text-ink-muted">
                    {t('marketplace:awards.responseDeadline')}:{' '}
                    <span dir="ltr" className="font-mono font-semibold text-ink">
                      {formatUtcTimestamp(award.activeReversalResponseDeadlineUtc, lang)}
                    </span>
                  </p>
                )}
                {canRespondToReversal && (
                  <div className="space-y-2.5 border-t border-warning-border/60 pt-3">
                    <label
                      htmlFor="partner-reversal-response-notes"
                      className="block text-[12px] font-bold text-ink-secondary"
                    >
                      {t('marketplace:awards.reversalResponseNotes')}
                    </label>
                    <input
                      id="partner-reversal-response-notes"
                      type="text"
                      maxLength={300}
                      disabled={responding}
                      value={reversalNotes}
                      onChange={(e) => setReversalNotes(e.target.value)}
                      placeholder={t('marketplace:awards.reversalResponseNotesPlaceholder')}
                      className="partner-input px-3 text-[13px]"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={responding}
                        onClick={() => void handleRespondReversal(true)}
                        className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                      >
                        <AppIcon name="check" size="xs" />
                        <span>{t('marketplace:awards.approveReversalBtn')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={responding}
                        onClick={() => void handleRespondReversal(false)}
                        className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-danger-border bg-danger-soft px-4 text-[13px] font-bold text-danger-strong hover:bg-danger hover:text-on-accent disabled:opacity-50"
                      >
                        <AppIcon name="close" size="xs" />
                        <span>{t('marketplace:awards.rejectReversalBtn')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Revealed Operational Locations & Contacts */}
            <section className="space-y-3 rounded-[14px] border border-success-border/70 bg-success-soft/25 p-4">
              <div className="flex items-center gap-2 text-success-strong">
                <AppIcon name="pinUnlocked" size="sm" />
                <h3 className="text-[14.5px] font-bold">
                  {t('marketplace:details.reveal.title')}
                </h3>
              </div>

              {locationsLoading ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="h-28 animate-pulse rounded-[12px] bg-surface" />
                  <div className="h-28 animate-pulse rounded-[12px] bg-surface" />
                </div>
              ) : locationsError ? (
                <p className="text-[13px] font-semibold text-danger-strong">
                  {locationsError}
                </p>
              ) : locations && locations.stops.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {locations.stops.map((stop) => {
                    const hasCoords =
                      typeof stop.latitude === 'number' &&
                      typeof stop.longitude === 'number';
                    const stopLabelKey =
                      stop.locationType === 'Pickup' && stop.sequenceOrder === 1
                        ? 'Origin'
                        : stop.locationType;
                    return (
                      <div
                        key={`${stop.sequenceOrder}-${stop.locationType}`}
                        className="space-y-1.5 rounded-[12px] border border-line-subtle bg-surface p-3.5 text-[13px]"
                      >
                        <p className="font-bold text-ink">
                          #{stop.sequenceOrder} ·{' '}
                          {t(`marketplace:details.stopTypes.${stopLabelKey}`, {
                            defaultValue: stop.locationType,
                          })}
                        </p>
                        {stop.facilityName && (
                          <p className="font-semibold text-ink-secondary">
                            {stop.facilityName}
                          </p>
                        )}
                        {stop.addressLine && (
                          <p className="text-ink-muted">{stop.addressLine}</p>
                        )}
                        {stop.locationLandmarkNotes && (
                          <p className="text-[12px] text-ink-muted">
                            {stop.locationLandmarkNotes}
                          </p>
                        )}
                        {(stop.contactName || stop.contactPhone) && (
                          <p className="text-[12.5px] font-semibold text-ink">
                            {stop.contactName}{' '}
                            {stop.contactPhone && (
                              <a
                                href={`tel:${stop.contactPhone}`}
                                dir="ltr"
                                className="ms-1 font-mono text-primary-text hover:underline"
                              >
                                {stop.contactPhone}
                              </a>
                            )}
                          </p>
                        )}
                        {hasCoords && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-2">
                            <span
                              dir="ltr"
                              className="font-mono text-[11.5px] text-ink-muted tabular-nums"
                            >
                              {stop.latitude!.toFixed(5)}, {stop.longitude!.toFixed(5)}
                            </span>
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${stop.latitude},${stop.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-[8px] bg-primary px-2.5 py-1 text-[11.5px] font-bold text-on-accent hover:bg-primary-hover"
                            >
                              <AppIcon name="mapPin" size="xs" />
                              {t('marketplace:details.reveal.openNavigation')}
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[13px] text-ink-muted">
                  {t('marketplace:awards.locationsUnavailable')}
                </p>
              )}
            </section>

            {/* Revealed Supporting Documents & Cargo Photos */}
            <section className="space-y-3 rounded-[14px] border border-line-subtle bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14.5px] font-bold text-ink">
                  {t('marketplace:details.attachments.sectionTitle')}
                </h3>
                <span className="text-[12px] font-semibold text-ink-muted tabular-nums">
                  {attachments.length}
                </span>
              </div>

              {attachmentsLoading ? (
                <div className="h-16 animate-pulse rounded-[10px] bg-surface-subtle" />
              ) : attachments.length === 0 ? (
                <p className="text-[13px] text-ink-muted">
                  {t('marketplace:awards.noAttachments')}
                </p>
              ) : (
                <div className="space-y-3">
                  {supportingDocs.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[12.5px] font-bold text-success-strong">
                        {t('marketplace:details.attachments.unlockedDocsHeading')}
                      </p>
                      <ul className="space-y-1.5">
                        {supportingDocs.map((att) => {
                          const idx = attachments.findIndex(
                            (x) => x.attachmentId === att.attachmentId,
                          );
                          return (
                            <li
                              key={att.attachmentId}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12.5px]"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-bold text-ink">
                                  {att.customDocumentTypeName || att.originalFileName}
                                </p>
                                <p dir="ltr" className="truncate text-[11.5px] text-ink-muted">
                                  {att.originalFileName}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setLightboxIndex(idx)}
                                className="partner-btn-press inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[8px] border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
                              >
                                <AppIcon name="eye" size="xs" />
                                <span>{t('marketplace:details.attachments.previewBtn')}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {cargoPhotos.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[12.5px] font-bold text-ink-secondary">
                        {t('marketplace:details.photosLabel')} ({cargoPhotos.length})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {cargoPhotos.map((att) => {
                          const idx = attachments.findIndex(
                            (x) => x.attachmentId === att.attachmentId,
                          );
                          return (
                            <button
                              key={att.attachmentId}
                              type="button"
                              onClick={() => setLightboxIndex(idx)}
                              className="partner-btn-press inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line-subtle bg-surface-subtle px-3 text-[12px] font-bold text-ink hover:border-primary hover:text-primary-text"
                            >
                              <AppIcon name="eye" size="xs" />
                              <span dir="ltr" className="max-w-[180px] truncate">
                                {att.originalFileName}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Footer Actions */}
            <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/execution/${award.loadId}`}
                  onClick={onClose}
                  className="partner-btn-press inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover"
                >
                  <AppIcon name="truck" size="xs" />
                  <span>{t('execution:openRoom', { defaultValue: 'فتح غرفة التنفيذ' })}</span>
                </Link>
                {award.awardStatus === 'ActiveEscrowFunded' && !award.activeReversalRequestId && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRequestReversal(award);
                    }}
                    className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center rounded-[10px] border border-warning-border bg-warning-soft px-3.5 text-[12.5px] font-bold text-warning-strong hover:bg-warning hover:text-on-accent"
                  >
                    {t('marketplace:awards.requestReversal')}
                  </button>
                )}
                {award.awardStatus === 'ActiveEscrowFunded' && !award.activeDisputeId && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDispute(award);
                    }}
                    className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center rounded-[10px] border border-danger-border bg-danger-soft px-3.5 text-[12.5px] font-bold text-danger-strong hover:bg-danger hover:text-on-accent"
                  >
                    {t('marketplace:awards.openDispute')}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="partner-btn-press inline-flex min-h-[40px] cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:border-primary"
              >
                {t('common:actions.close')}
              </button>
            </footer>
          </div>
        )}
      </CenteredModal>

      <AttachmentLightboxModal
        items={lightboxItems}
        activeIndex={lightboxIndex}
        blobUrl={lightboxBlobUrl}
        loading={lightboxLoading}
        error={lightboxError}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />
    </>
  );
}
