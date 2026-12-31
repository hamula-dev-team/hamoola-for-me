import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type RequestActorContext,
  ShipperApiError,
} from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  confirmShipperDelivery,
  downloadShipperEpodBlob,
  filePostClosureClaim,
  getShipperExecutionByLoad,
  regenerateDeliveryOtp,
  submitTripRating,
} from '../api/executionApi.ts';
import type { TripExecutionDetailDto } from '../types/execution.types.ts';

const STEPPER_STEPS = [
  'PendingAssignment',
  'Assigned',
  'EnRouteToPickup',
  'ArrivedAtPickup',
  'LoadingStarted',
  'InTransit',
  'ArrivedAtDropoff',
  'Completed',
] as const;

const CLAIM_CATEGORIES = [
  'CargoDamage',
  'CargoShortage',
  'LateDeliveryPenalty',
  'DocumentDiscrepancy',
  'OtherOperationalClaim',
] as const;

const RATING_TAGS = [
  'punctual',
  'cargo_safe',
  'clear_communication',
  'clean_epod',
  'delayed',
  'handling_issue',
  'communication_gap',
  'docs_issue',
] as const;

export interface ShipperExecutionPanelProps {
  loadId: string;
  actor: RequestActorContext;
  lang: 'ar' | 'en';
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (msg: string) => void;
  onLifecycleMutated?: () => void;
}

export function ShipperExecutionPanel({
  loadId,
  actor,
  lang,
  onNotifySuccess,
  onNotifyError,
  onLifecycleMutated,
}: ShipperExecutionPanelProps) {
  const { t } = useTranslation(['execution', 'common']);
  const [detail, setDetail] = useState<TripExecutionDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmNotes, setConfirmNotes] = useState('');
  const [claimModalOpen, setClaimModalOpen] = useState(false);
  const [claimCategory, setClaimCategory] = useState<string>('CargoDamage');
  const [claimSummary, setClaimSummary] = useState('');
  const [claimedAmount, setClaimedAmount] = useState('');
  const [ratingStars, setRatingStars] = useState<number>(5);
  const [ratingTags, setRatingTags] = useState<string[]>(['punctual', 'cargo_safe']);
  const [ratingComment, setRatingComment] = useState('');
  const confirmIdemRef = useRef<string | null>(null);

  const loadExecution = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const res = await getShipperExecutionByLoad(loadId, actor, signal);
        if (!signal?.aborted) setDetail(res);
      } catch (err) {
        if ((err as Error).name === 'AbortError' || signal?.aborted) return;
        // 404 is expected if load is not yet awarded/initialized
        if (!(err instanceof ShipperApiError && err.httpStatus === 404)) {
          onNotifyError(
            err instanceof ShipperApiError ? err.message : t('common:errors.apiUnavailable'),
          );
        }
        setDetail(null);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [actor, loadId, onNotifyError, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadExecution(controller.signal);
    return () => controller.abort();
  }, [loadExecution]);

  if (loading) {
    return <section className="shipper-surface-card h-[180px] animate-pulse rounded-[16px]" />;
  }

  if (!detail) return null;

  const activeStepIdx = Math.max(
    0,
    STEPPER_STEPS.indexOf(
      (detail.executionStatus === 'DeliveryProofPending' || detail.executionStatus === 'Delivered'
        ? 'ArrivedAtDropoff'
        : detail.executionStatus) as (typeof STEPPER_STEPS)[number],
    ),
  );

  const handleCopyOtp = async () => {
    if (!detail.deliveryProof.ownerDeliveryOtpCode) return;
    try {
      await navigator.clipboard.writeText(detail.deliveryProof.ownerDeliveryOtpCode);
      onNotifySuccess(t('execution:otpCard.copied'));
    } catch {
      onNotifySuccess(detail.deliveryProof.ownerDeliveryOtpCode);
    }
  };

  const handleRegenerateOtp = async () => {
    setBusy(true);
    try {
      const updated = await regenerateDeliveryOtp(loadId, actor);
      setDetail(updated);
      onNotifySuccess(t('execution:otpCard.regenerated'));
    } catch (err) {
      onNotifyError(err instanceof ShipperApiError ? err.message : t('common:errors.apiUnavailable'));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelivery = async () => {
    setBusy(true);
    if (!confirmIdemRef.current) {
      confirmIdemRef.current = `shipper-confirm-${detail.assignmentId}-${Date.now()}`;
    }
    try {
      const updated = await confirmShipperDelivery(
        loadId,
        { confirmationNotes: confirmNotes.trim() || null, idempotencyKey: confirmIdemRef.current },
        actor,
      );
      confirmIdemRef.current = null;
      setConfirmNotes('');
      setDetail(updated);
      onNotifySuccess(t('execution:epod.confirmedSuccess'));
      onLifecycleMutated?.();
    } catch (err) {
      if (err instanceof ShipperApiError && (err.httpStatus === 400 || err.httpStatus === 409)) {
        confirmIdemRef.current = null;
      }
      onNotifyError(err instanceof ShipperApiError ? err.message : t('common:errors.apiUnavailable'));
    } finally {
      setBusy(false);
    }
  };

  const handleViewEvidence = async (fileId: string) => {
    try {
      const blob = await downloadShipperEpodBlob(loadId, fileId, actor);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      onNotifyError(err instanceof ShipperApiError ? err.message : t('common:errors.apiUnavailable'));
    }
  };

  const handleFileClaim = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const amt = claimedAmount.trim() ? Number(claimedAmount) : null;
      await filePostClosureClaim(
        loadId,
        {
          claimCategory,
          claimSummary: claimSummary.trim(),
          claimedAmount: amt && Number.isFinite(amt) && amt > 0 ? amt : null,
        },
        actor,
      );
      setClaimModalOpen(false);
      setClaimSummary('');
      setClaimedAmount('');
      onNotifySuccess(t('execution:claims.filedSuccess'));
      await loadExecution();
      onLifecycleMutated?.();
    } catch (err) {
      onNotifyError(err instanceof ShipperApiError ? err.message : t('common:errors.apiUnavailable'));
    } finally {
      setBusy(false);
    }
  };

  const toggleRatingTag = (tag: string) => {
    setRatingTags((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag],
    );
  };

  const handleSubmitRating = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await submitTripRating(
        loadId,
        {
          overallStars: ratingStars,
          operationalTags: ratingTags,
          commentText: ratingComment.trim() || null,
        },
        actor,
      );
      setRatingComment('');
      onNotifySuccess(
        created.moderationStatus === 'HeldForModeration'
          ? t('execution:rating.submittedHeld')
          : t('execution:rating.submittedSuccess'),
      );
      await loadExecution();
    } catch (err) {
      onNotifyError(err instanceof ShipperApiError ? err.message : t('common:errors.apiUnavailable'));
    } finally {
      setBusy(false);
    }
  };

  const fmtTime = (iso: string) => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '—';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${dt.getFullYear()}/${pad(dt.getMonth() + 1)}/${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
  };

  const resolveEventTitle = (ev: { eventType: string; toStatus?: string | null }) => {
    if (ev.toStatus) {
      const statusLabel = t(`execution:statuses.${ev.toStatus}`, { defaultValue: '' });
      if (statusLabel) return statusLabel;
    }
    return t(`execution:timelineEvents.${ev.eventType}`, {
      defaultValue: t('execution:timelineEvents.GenericEvent'),
    });
  };

  const sanitizeNotes = (notes: string | null | undefined) => {
    if (!notes?.trim()) return null;
    if (lang === 'en') {
      return notes.trim().replaceAll('LegalHold', 'legal evidence hold');
    }
    return notes
      .trim()
      .replaceAll('LegalHold', 'حفظ قانوني للأدلة')
      .replace(/\bOTP\b/g, 'رمز التسليم');
  };

  const showOtpSection =
    (detail.executionStatus === 'ArrivedAtDropoff' || detail.executionStatus === 'DeliveryProofPending') &&
    detail.deliveryProof.hasOtpIssued &&
    !detail.deliveryProof.isOtpVerified;

  return (
    <section
      data-testid="shipper-execution-panel"
      className="shipper-surface-card space-y-5 rounded-[16px] border border-line-subtle bg-surface p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-subtle pb-3">
        <div className="flex items-start gap-2.5">
          <span className="icon-chip icon-chip--primary">
            <AppIcon name="truck" size="sm" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[16.5px] font-extrabold text-ink">
                {t('execution:sectionTitle')}
              </h2>
              <StatusBadge
                tone={
                  detail.executionStatus === 'Completed'
                    ? 'success'
                    : detail.executionStatus === 'PendingAssignment' ||
                        detail.executionStatus === 'DeliveryProofPending'
                      ? 'warning'
                      : 'info'
                }
                label={t(`execution:statuses.${detail.executionStatus}`, { defaultValue: detail.executionStatus })}
              />
              {detail.hasActiveException && (
                <StatusBadge
                  tone="danger"
                  label={lang === 'en' ? 'Active Exception' : 'طارئ نشط'}
                />
              )}
            </div>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">{t('execution:sectionSubtitle')}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadExecution()}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] font-bold text-ink hover:border-primary"
        >
          <AppIcon name="refresh" size="xs" />
          <span>{t('execution:refresh')}</span>
        </button>
      </div>

      {/* Live Milestone Stepper */}
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {STEPPER_STEPS.map((step, idx) => {
          const done = idx < activeStepIdx || detail.executionStatus === 'Completed';
          const current = idx === activeStepIdx && detail.executionStatus !== 'Completed';
          return (
            <li
              key={step}
              className={`rounded-[10px] border px-2 py-2 text-center text-[11.5px] font-bold ${
                done
                  ? 'border-success-border bg-success-soft text-success-strong'
                  : current
                    ? 'border-primary bg-primary-soft text-primary-text'
                    : 'border-line-subtle bg-surface-subtle text-ink-muted'
              }`}
            >
              {t(`execution:statuses.${step}`)}
            </li>
          );
        })}
      </ol>

      {/* Assigned Driver + Reliability Strip */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
          <p className="text-[12px] font-bold text-ink-muted">{t('execution:driverInfo')}</p>
          {detail.assignedDriverName ? (
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[13.5px] font-extrabold text-ink">
              <span>{detail.assignedDriverName}</span>
              {detail.assignedVehiclePlate && (
                <bdi dir="ltr" className="rounded bg-surface px-1.5 py-0.5 font-mono text-[12px] font-bold text-ink-secondary">
                  {detail.assignedVehiclePlate}
                </bdi>
              )}
              {detail.assignedDriverPhone && (
                <>
                  <span aria-hidden="true" className="text-ink-muted">•</span>
                  <bdi dir="ltr" className="font-mono text-[12.5px] font-semibold tabular-nums text-ink-secondary">
                    {detail.assignedDriverPhone}
                  </bdi>
                </>
              )}
            </p>
          ) : (
            <p className="mt-1 text-[12.5px] text-ink-secondary">{t('execution:unassignedYet')}</p>
          )}
        </div>

        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
          <p className="text-[12px] font-bold text-ink-muted">{t('execution:reliability.label')}</p>
          {detail.carrierReliability.isSampleSufficient ? (
            <p className="mt-1 text-[13px] font-bold text-success-strong">
              {t('execution:reliability.summary', {
                completion: detail.carrierReliability.completionRatePercent ?? 0,
                epod: detail.carrierReliability.cleanEpodRatePercent ?? 0,
                count: detail.carrierReliability.resolvedTripsCount,
              })}
            </p>
          ) : (
            <p className="mt-1 text-[12.5px] text-ink-secondary">
              {t('execution:reliability.insufficient', {
                min: detail.carrierReliability.minimumTripsRequired,
              })}
            </p>
          )}
        </div>
      </div>

      {/* Active Carrier Exception Alert */}
      {detail.hasActiveException && detail.latestExceptionSummary && (
        <div className="flex items-start gap-2.5 rounded-[12px] border border-danger-border bg-danger-soft p-3.5 text-[13px] text-danger-strong">
          <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
          <div>
            <p className="font-extrabold">{t('execution:activeExceptionTitle')}</p>
            <p className="mt-0.5 font-semibold">{detail.latestExceptionSummary}</p>
          </div>
        </div>
      )}

      {/* Exclusive Shipper-Only 6-Digit Delivery OTP Card */}
      {showOtpSection && (
        <div className="rounded-[14px] border-2 border-primary bg-primary-soft p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[13.5px] font-extrabold text-primary-text">
                {t('execution:otpCard.title')}
              </p>
              <p className="mt-1 max-w-2xl text-[12.5px] text-ink-secondary">
                {t('execution:otpCard.warning')}
              </p>
            </div>

            {detail.deliveryProof.ownerDeliveryOtpCode ? (
              <div className="flex items-center gap-2">
                <span
                  data-testid="shipper-delivery-otp-code"
                  dir="ltr"
                  className="rounded-[12px] border border-primary bg-surface px-4 py-2 font-mono text-[24px] font-extrabold tracking-[0.25em] tabular-nums text-ink shadow-xs"
                >
                  {detail.deliveryProof.ownerDeliveryOtpCode}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyOtp()}
                  className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent"
                >
                  <AppIcon name="copy" size="xs" />
                  <span>{t('execution:otpCard.copy')}</span>
                </button>
              </div>
            ) : (
              <p className="text-[12.5px] font-bold text-danger-strong">
                {t('execution:otpCard.lockedNotice')}
              </p>
            )}
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRegenerateOtp()}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12px] font-bold text-ink hover:border-primary disabled:opacity-60"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('execution:otpCard.regenerate')}</span>
            </button>
          </div>
        </div>
      )}

      {/* ePOD Evidence & Manual Shipper Confirmation */}
      <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
        <h3 className="text-[14px] font-extrabold text-ink">{t('execution:epod.title')}</h3>

        {detail.deliveryProof.escrowReleaseCommitId && (
          <div className="rounded-[10px] border border-success-border bg-success-soft px-3.5 py-2.5 text-[13px] font-bold text-success-strong">
            {t('execution:epod.settledBanner')}
          </div>
        )}

        {detail.deliveryProof.evidenceFiles.length === 0 ? (
          <p className="text-[12.5px] text-ink-muted">{t('execution:epod.empty')}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {detail.deliveryProof.evidenceFiles.map((f) => (
              <button
                key={f.fileId}
                type="button"
                onClick={() => void handleViewEvidence(f.fileId)}
                className="inline-flex min-h-[38px] max-w-full cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-3 py-1.5 text-[12.5px] font-bold text-ink hover:border-primary"
              >
                <AppIcon name="eye" size="xs" className="shrink-0" />
                <bdi dir="ltr" className="max-w-[280px] truncate">{f.fileName}</bdi>
                {f.legalHoldActive && (
                  <span className="shrink-0 rounded-full bg-warning-soft px-2 py-0.5 text-[10.5px] text-warning-strong">
                    {t('execution:epod.legalHoldBadge')}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {detail.executionStatus === 'DeliveryProofPending' && !detail.hasOpenDispute && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line-subtle pt-3">
            <input
              type="text"
              value={confirmNotes}
              onChange={(e) => setConfirmNotes(e.target.value)}
              placeholder={t('execution:epod.confirmNotes')}
              className="min-h-[40px] flex-1 rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleConfirmDelivery()}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-success px-4 text-[13px] font-extrabold text-on-accent disabled:opacity-60"
            >
              <AppIcon name="checkCircle" size="xs" />
              <span>{t('execution:epod.confirmCta')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Wave 3A: One-Tap Verified Post-Delivery Rating Card */}
      {detail.executionStatus === 'Completed' && (detail.canSubmitRating || detail.existingRating) && (
        <div
          data-testid="shipper-rating-card"
          className="space-y-3 rounded-[14px] border border-primary-border bg-primary-soft/50 p-4"
        >
          {detail.existingRating ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[14px] font-extrabold text-ink">
                  {t('execution:rating.alreadyRatedTitle')}
                </h3>
                <div className="flex items-center gap-2">
                  <span
                    dir="ltr"
                    aria-label={`${detail.existingRating.overallStars} / 5`}
                    className="inline-flex items-center gap-0.5 text-[15px] font-extrabold tabular-nums"
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <span
                        key={star}
                        className={
                          star <= detail.existingRating!.overallStars
                            ? 'text-warning-strong'
                            : 'text-ink-muted/45'
                        }
                      >
                        ★
                      </span>
                    ))}
                    <span className="ms-1 text-[13px] text-ink">
                      ({detail.existingRating.overallStars}/5)
                    </span>
                  </span>
                  <StatusBadge
                    tone={detail.existingRating.moderationStatus === 'Published' ? 'success' : 'warning'}
                    label={
                      detail.existingRating.moderationStatus === 'Published'
                        ? t('execution:rating.publishedBadge')
                        : t('execution:rating.heldBadge')
                    }
                  />
                </div>
              </div>
              {detail.existingRating.operationalTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {detail.existingRating.operationalTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11.5px] font-bold text-ink-secondary"
                    >
                      {t(`execution:rating.tags.${tag}`, { defaultValue: tag })}
                    </span>
                  ))}
                </div>
              )}
              {detail.existingRating.commentText && (
                <p className="text-[12.5px] text-ink-secondary">{detail.existingRating.commentText}</p>
              )}
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitRating(e)} className="space-y-3">
              <div>
                <h3 className="text-[14.5px] font-extrabold text-ink">
                  {t('execution:rating.title')}
                </h3>
                <p className="mt-0.5 text-[12px] text-ink-secondary">
                  {t('execution:rating.subtitle')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] font-bold text-ink-secondary">
                  {t('execution:rating.starsLabel')}:
                </span>
                <div className="flex items-center gap-1" role="radiogroup" aria-label={t('execution:rating.starsLabel')}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`${star} / 5`}
                      onClick={() => setRatingStars(star)}
                      className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border text-[18px] transition ${
                        star <= ratingStars
                          ? 'border-warning-border bg-warning-soft text-warning-strong'
                          : 'border-line bg-surface text-ink-muted hover:border-warning-border'
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[12px] font-bold text-ink-secondary">
                  {t('execution:rating.tagsLabel')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {RATING_TAGS.map((tag) => {
                    const active = ratingTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleRatingTag(tag)}
                        className={`min-h-[32px] cursor-pointer rounded-full border px-3 text-[11.5px] font-bold transition ${
                          active
                            ? 'border-primary bg-primary text-on-accent'
                            : 'border-line bg-surface text-ink-secondary hover:border-primary'
                        }`}
                      >
                        {t(`execution:rating.tags.${tag}`)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  maxLength={300}
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder={t('execution:rating.commentPlaceholder')}
                  className="min-h-[40px] flex-1 rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="shipper-btn-press inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-extrabold text-on-accent hover:bg-primary-hover disabled:opacity-60"
                >
                  <span>{t('execution:rating.submit')}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* PH09 Independent Post-Closure Claims */}
      {detail.executionStatus === 'Completed' && (
        <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-extrabold text-ink">{t('execution:claims.title')}</h3>
              <p className="text-[12px] text-ink-muted">{t('execution:claims.note')}</p>
            </div>
            {detail.canFilePostClosureClaim && (
              <button
                type="button"
                onClick={() => setClaimModalOpen(true)}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-warning-border bg-warning-soft px-3.5 text-[12.5px] font-bold text-warning-strong hover:bg-warning hover:text-on-accent"
              >
                <AppIcon name="shieldWarning" size="xs" />
                <span>{t('execution:claims.openWizard')}</span>
              </button>
            )}
          </div>

          {detail.postClosureClaims.length > 0 && (
            <div className="space-y-2">
              {detail.postClosureClaims.map((claim) => (
                <div key={claim.claimId} className="rounded-[12px] border border-line bg-surface p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span dir="ltr" className="font-mono text-[13px] font-extrabold text-ink">
                        {claim.claimCode}
                      </span>
                      <StatusBadge
                        tone={claim.claimStatus === 'RejectedClosed' ? 'danger' : claim.claimStatus.startsWith('Settled') ? 'success' : 'warning'}
                        label={t(`execution:claims.statuses.${claim.claimStatus}`, { defaultValue: claim.claimStatus })}
                      />
                      {claim.legalHoldApplied && (
                        <StatusBadge tone="info" label={t('execution:claims.legalHoldActive')} />
                      )}
                    </div>
                    <span className="text-[12px] font-semibold text-ink-secondary">
                      {t(`execution:claims.categories.${claim.claimCategory}`, { defaultValue: claim.claimCategory })}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12.5px] text-ink-secondary">{claim.claimSummary}</p>
                  {claim.decisionNotes && (
                    <p className="mt-1.5 rounded-[8px] bg-surface-subtle px-2.5 py-1.5 text-[12px] font-semibold text-ink">
                      {claim.decisionNotes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Compact Timeline */}
      {detail.timeline.length > 0 && (
        <details className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
          <summary className="cursor-pointer text-[13px] font-extrabold text-ink">
            {t('execution:timelineTitle')} ({detail.timeline.length})
          </summary>
          <ol className="mt-3 space-y-2 border-s-2 border-line ps-3.5">
            {detail.timeline.map((ev) => {
              const notes = sanitizeNotes(ev.eventNotes);
              return (
                <li key={ev.eventId} className="text-[12.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-ink">{resolveEventTitle(ev)}</strong>
                    <bdi dir="ltr" className="tabular-nums text-ink-muted">{fmtTime(ev.occurredAtUtc)}</bdi>
                  </div>
                  {notes && <p className="mt-0.5 text-ink-secondary">{notes}</p>}
                </li>
              );
            })}
          </ol>
        </details>
      )}

      {/* PH09 Post-Closure Claim Modal */}
      <CenteredModal
        open={claimModalOpen}
        title={t('execution:claims.modalTitle')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setClaimModalOpen(false)}
      >
        <form onSubmit={(e) => void handleFileClaim(e)} className="space-y-4">
          <label className="block space-y-1 text-[13px] font-bold text-ink-secondary">
            <span>{t('execution:claims.category')}</span>
            <select
              value={claimCategory}
              onChange={(e) => setClaimCategory(e.target.value)}
              className="min-h-[42px] w-full rounded-[12px] border border-line bg-canvas px-3 text-[13.5px] text-ink"
            >
              {CLAIM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`execution:claims.categories.${cat}`)}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-[13px] font-bold text-ink-secondary">
            <span>{t('execution:claims.claimedAmount')} ({detail.currencyCode})</span>
            <input
              type="number"
              min="0"
              step="any"
              dir="ltr"
              value={claimedAmount}
              onChange={(e) => setClaimedAmount(e.target.value)}
              className="min-h-[42px] w-full rounded-[12px] border border-line bg-canvas px-3 text-[13.5px] tabular-nums text-ink"
            />
          </label>

          <label className="block space-y-1 text-[13px] font-bold text-ink-secondary">
            <span>{t('execution:claims.summary')}</span>
            <textarea
              required
              minLength={10}
              rows={3}
              value={claimSummary}
              onChange={(e) => setClaimSummary(e.target.value)}
              placeholder={t('execution:claims.summaryPlaceholder')}
              className="w-full rounded-[12px] border border-line bg-canvas p-3 text-[13px] text-ink"
            />
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setClaimModalOpen(false)}
              className="min-h-[40px] cursor-pointer rounded-[10px] border border-line px-4 text-[13px] font-bold text-ink"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] cursor-pointer rounded-[10px] bg-warning px-4 text-[13px] font-extrabold text-on-accent disabled:opacity-60"
            >
              {t('execution:claims.submit')}
            </button>
          </div>
        </form>
      </CenteredModal>
    </section>
  );
}
