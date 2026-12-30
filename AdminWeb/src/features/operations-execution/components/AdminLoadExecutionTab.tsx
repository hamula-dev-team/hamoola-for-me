import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { useAdminSession } from '../../../shared/auth/adminSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { adminExecutionApi } from '../api/adminExecutionApi.ts';
import { AdminDispatchWaybillModal } from './AdminDispatchWaybillModal.tsx';
import type { TripExecutionDetailDto } from '../types/execution.types.ts';

export interface AdminLoadExecutionTabProps {
  loadId: string;
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (msg: string) => void;
  onMutated?: () => void;
}

export function AdminLoadExecutionTab({
  loadId,
  onNotifySuccess,
  onNotifyError,
  onMutated,
}: AdminLoadExecutionTabProps) {
  const { t, i18n } = useTranslation(['execution', 'common']);
  const { role } = useAdminSession();
  const isSuperAdmin = role === 'SuperAdmin';
  const lang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const [detail, setDetail] = useState<TripExecutionDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [resolveNotes, setResolveNotes] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [waybillOpen, setWaybillOpen] = useState(false);

  const loadDetail = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const res = await adminExecutionApi.getExecutionByLoad(loadId, signal);
        if (!signal?.aborted) setDetail(res);
      } catch (err) {
        if ((err as Error).name === 'AbortError' || signal?.aborted) return;
        setDetail(null);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [loadId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDetail(controller.signal);
    return () => controller.abort();
  }, [loadDetail]);

  if (loading) {
    return <div className="admin-surface-card h-[220px] animate-pulse p-5" />;
  }

  if (!detail) {
    return (
      <section className="admin-surface-card p-6 text-center text-[13.5px] font-semibold text-ink-secondary">
        {t('execution:detail.notInitialized')}
      </section>
    );
  }

  const fmtTime = (iso: string | null | undefined) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} • ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const handleResolveException = async () => {
    setBusy(true);
    try {
      const updated = await adminExecutionApi.resolveException(loadId, resolveNotes.trim());
      setDetail(updated);
      setResolveNotes('');
      onNotifySuccess(t('execution:detail.resolvedSuccess'));
      onMutated?.();
    } catch (err) {
      onNotifyError(err instanceof CatalogApiError ? err.message : t('common:errors.apiUnavailable'));
    } finally {
      setBusy(false);
    }
  };

  const handleOverride = async () => {
    setBusy(true);
    try {
      const updated = await adminExecutionApi.overrideDelivery(
        loadId,
        overrideReason.trim(),
        `admin-override-${detail.assignmentId}-${Date.now()}`,
      );
      setDetail(updated);
      setOverrideReason('');
      onNotifySuccess(t('execution:detail.overrideSuccess'));
      onMutated?.();
    } catch (err) {
      onNotifyError(err instanceof CatalogApiError ? err.message : t('common:errors.apiUnavailable'));
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadEpod = async (fileId: string) => {
    try {
      const blob = await adminExecutionApi.downloadEpodBlob(loadId, fileId, lang);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      onNotifyError((err as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <section className="admin-surface-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="icon-chip icon-chip--primary">
              <AppIcon name="truck" size="sm" />
            </span>
            <div>
              <h2 className="text-[15.5px] font-extrabold text-ink">
                {t('execution:detail.driverAndVehicle')}
              </h2>
              <p className="text-[13px] text-ink-secondary">
                {detail.assignedDriverName
                  ? `${detail.assignedDriverName} (${detail.assignedVehiclePlate}) • ${detail.assignedDriverPhone}`
                  : '—'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setWaybillOpen(true)}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
            >
              <AppIcon name="fileText" size="xs" />
              <span>{lang === 'en' ? 'Dispatch Waybill' : 'بوليصة الشحن'}</span>
            </button>
            <StatusBadge
              tone={detail.executionStatus === 'Completed' ? 'success' : detail.hasActiveException ? 'danger' : 'info'}
              label={t(`execution:statuses.${detail.executionStatus}`, { defaultValue: detail.executionStatus })}
            />
          </div>
        </div>

        {/* OTP Audit (No Plaintext!) + Carrier Operational Reliability */}
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 text-[12.5px]">
            <p className="font-extrabold text-ink">{t('execution:detail.otpAudit')}</p>
            <p className="mt-1 text-ink-secondary">
              {t('execution:detail.otpAttempts', {
                used: detail.deliveryProof.otpAttemptCount,
                max: detail.deliveryProof.otpMaxAttempts,
              })}
              {' • '}
              {t(`execution:proofStatuses.${detail.deliveryProof.proofStatus}`, {
                defaultValue: detail.deliveryProof.proofStatus,
              })}
            </p>
          </div>

          <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 text-[12.5px]">
            <p className="font-extrabold text-ink">{t('execution:detail.reliabilityLabel')}</p>
            {detail.carrierReliability.isSampleSufficient ? (
              <p className="mt-1 font-semibold text-ink-secondary">
                <span dir="ltr" className="tabular-nums font-bold text-success-strong">
                  {detail.carrierReliability.completionRatePercent ?? 0}%
                </span>{' '}
                {t('execution:detail.completionShort')} •{' '}
                <span dir="ltr" className="tabular-nums font-bold text-primary-text">
                  {detail.carrierReliability.cleanEpodRatePercent ?? 0}%
                </span>{' '}
                {t('execution:detail.epodShort')}
                {detail.carrierReliability.isRatingSampleSufficient &&
                  detail.carrierReliability.averageRating !== null &&
                  detail.carrierReliability.averageRating !== undefined && (
                    <span dir="ltr" className="ms-2 font-bold tabular-nums text-warning-strong">
                      ★ {detail.carrierReliability.averageRating.toFixed(1)} ({detail.carrierReliability.publishedRatingsCount})
                    </span>
                  )}
              </p>
            ) : (
              <p className="mt-1 text-ink-muted">
                {t('execution:detail.reliabilityBuilding', {
                  count: detail.carrierReliability.resolvedTripsCount,
                  min: detail.carrierReliability.minimumTripsRequired,
                })}
              </p>
            )}
          </div>
        </div>

        {/* ePOD Files */}
        <div className="space-y-2">
          <p className="text-[13px] font-extrabold text-ink">{t('execution:detail.epodTitle')}</p>
          {detail.deliveryProof.evidenceFiles.length === 0 ? (
            <p className="text-[12.5px] text-ink-muted">—</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {detail.deliveryProof.evidenceFiles.map((f) => (
                <button
                  key={f.fileId}
                  type="button"
                  onClick={() => void handleDownloadEpod(f.fileId)}
                  className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-bold text-ink hover:border-primary"
                >
                  <AppIcon name="eye" size="xs" />
                  <span dir="ltr" className="max-w-[200px] truncate">{f.fileName}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Active Exception Resolution */}
        {detail.hasActiveException && (
          <div className="space-y-2.5 rounded-[12px] border border-danger-border bg-danger-soft p-4">
            <p className="text-[13px] font-extrabold text-danger-strong">
              {t('execution:detail.resolveExceptionTitle')}: {detail.latestExceptionSummary}
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                id="admin-resolve-exception-notes"
                name="resolveExceptionNotes"
                aria-label={t('execution:detail.resolveNotesPlaceholder')}
                value={resolveNotes}
                onChange={(e) => setResolveNotes(e.target.value)}
                placeholder={t('execution:detail.resolveNotesPlaceholder')}
                className="min-h-[40px] flex-1 rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink"
              />
              <button
                type="button"
                disabled={busy || resolveNotes.trim().length < 5}
                onClick={() => void handleResolveException()}
                className="btn-warning-soft h-10 px-4 text-[12.5px] disabled:opacity-50"
              >
                {t('execution:detail.resolveCta')}
              </button>
            </div>
          </div>
        )}

        {/* SuperAdmin Delivery Override */}
        {isSuperAdmin && detail.executionStatus !== 'Completed' && (
          <div className="space-y-2.5 rounded-[12px] border border-warning-border bg-warning-soft p-4">
            <p className="text-[13.5px] font-extrabold text-warning-strong">
              {t('execution:detail.overrideTitle')}
            </p>
            <p className="text-[12px] text-ink-secondary">{t('execution:detail.overrideHint')}</p>
            <div className="flex flex-wrap gap-2">
              <input
                id="admin-override-delivery-reason"
                name="overrideDeliveryReason"
                aria-label={t('execution:detail.overrideReasonPlaceholder')}
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder={t('execution:detail.overrideReasonPlaceholder')}
                className="min-h-[40px] flex-1 rounded-[10px] border border-line bg-surface px-3 text-[13px] text-ink"
              />
              <button
                type="button"
                disabled={busy || overrideReason.trim().length < 10}
                onClick={() => void handleOverride()}
                className="inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-primary px-4 text-[12.5px] font-extrabold text-on-accent disabled:opacity-50"
              >
                {t('execution:detail.overrideCta')}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Immutable Execution Timeline */}
      <section className="admin-surface-card space-y-3 p-5">
        <h3 className="text-[14.5px] font-extrabold text-ink">{t('execution:detail.timelineTitle')}</h3>
        <ol className="space-y-2 border-s-2 border-line-subtle ps-4">
          {detail.timeline.map((ev) => (
            <li key={ev.eventId} className="rounded-[10px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5 text-[12.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-ink">
                <span>{ev.toStatus ? t(`execution:statuses.${ev.toStatus}`, { defaultValue: ev.eventType }) : ev.eventType}</span>
                <span dir="ltr" className="tabular-nums text-ink-muted">{fmtTime(ev.occurredAtUtc)}</span>
              </div>
              {ev.eventNotes && <p className="mt-0.5 text-ink-secondary">{ev.eventNotes}</p>}
            </li>
          ))}
        </ol>
      </section>

      <AdminDispatchWaybillModal
        open={waybillOpen}
        onClose={() => setWaybillOpen(false)}
        detail={detail}
      />
    </div>
  );
}
