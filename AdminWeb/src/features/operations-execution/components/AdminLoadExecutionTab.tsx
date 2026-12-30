import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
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
  const { currentStaff } = useAdminStore();
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const lang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const [detail, setDetail] = useState<TripExecutionDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [resolveNotes, setResolveNotes] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [overrideModalOpen, setOverrideModalOpen] = useState(false);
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
      setResolveModalOpen(false);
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
      setOverrideModalOpen(false);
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
      <section className="admin-surface-card space-y-4 p-4 sm:p-5">
        {/* Compact Operational Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="icon-chip icon-chip--primary shrink-0">
              <AppIcon name="truck" size="sm" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[14.5px] font-extrabold text-ink">
                  {detail.assignedDriverName || t('execution:detail.driverAndVehicle')}
                </h2>
                <StatusBadge
                  tone={detail.executionStatus === 'Completed' ? 'success' : 'info'}
                  label={t(`execution:statuses.${detail.executionStatus}`, {
                    defaultValue: detail.executionStatus,
                  })}
                />
                {detail.hasActiveException && (
                  <StatusBadge
                    tone="danger"
                    label={t('execution:activeExceptionBadge')}
                    showDot
                  />
                )}
              </div>
              {detail.assignedDriverName && (
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-ink-secondary">
                  {detail.assignedVehiclePlate && (
                    <span dir="ltr" className="inline-block font-mono font-semibold tabular-nums text-ink">
                      {detail.assignedVehiclePlate}
                    </span>
                  )}
                  {detail.assignedDriverPhone && (
                    <>
                      <span className="text-ink-faint">•</span>
                      <span dir="ltr" className="inline-block font-mono tabular-nums">
                        {detail.assignedDriverPhone}
                      </span>
                    </>
                  )}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setWaybillOpen(true)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
            >
              <AppIcon name="fileText" size="xs" />
              <span>{lang === 'en' ? 'Dispatch Waybill' : 'بوليصة الشحن'}</span>
            </button>
            {isSuperAdmin && detail.executionStatus !== 'Completed' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setOverrideReason('');
                  setOverrideModalOpen(true);
                }}
                className="btn-warning-soft inline-flex h-9 cursor-pointer items-center gap-1.5 px-3 text-[12px] disabled:opacity-50"
              >
                <AppIcon name="shieldCheck" size="xs" />
                <span>{t('execution:detail.overrideBtn')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Sleek 1-Line Active Exception Alert Strip */}
        {detail.hasActiveException && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2 text-[12.5px]">
              <AppIcon name="alertTriangle" size="xs" className="shrink-0 text-danger-strong" />
              <span className="truncate font-bold text-danger-strong">
                {detail.latestExceptionSummary}
              </span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setResolveNotes('');
                setResolveModalOpen(true);
              }}
              className="btn-danger h-8 shrink-0 cursor-pointer px-3 text-[12px] disabled:opacity-50"
            >
              {t('execution:detail.resolveExceptionBtn')}
            </button>
          </div>
        )}

        {/* Compact 3-Column Operational Metrics Strip */}
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3 text-[12.5px]">
            <p className="text-[11.5px] font-bold text-ink-muted">
              {t('execution:detail.otpAuditShort')}
            </p>
            <p className="mt-1 font-bold text-ink">
              {t(`execution:proofStatuses.${detail.deliveryProof.proofStatus}`, {
                defaultValue: detail.deliveryProof.proofStatus,
              })}
            </p>
            <p className="mt-0.5 text-[11.5px] text-ink-secondary tabular-nums">
              {t('execution:detail.otpAttempts', {
                used: detail.deliveryProof.otpAttemptCount,
                max: detail.deliveryProof.otpMaxAttempts,
              })}
            </p>
          </div>

          <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3 text-[12.5px]">
            <p className="text-[11.5px] font-bold text-ink-muted">
              {t('execution:detail.reliabilityShort')}
            </p>
            {detail.carrierReliability.isSampleSufficient ? (
              <div className="mt-1 space-y-0.5">
                <p className="font-semibold text-ink-secondary">
                  <span dir="ltr" className="inline-block font-bold tabular-nums text-success-strong">
                    {detail.carrierReliability.completionRatePercent ?? 0}%
                  </span>{' '}
                  {t('execution:detail.completionShort')} •{' '}
                  <span dir="ltr" className="inline-block font-bold tabular-nums text-primary-text">
                    {detail.carrierReliability.cleanEpodRatePercent ?? 0}%
                  </span>{' '}
                  {t('execution:detail.epodShort')}
                </p>
                {detail.carrierReliability.isRatingSampleSufficient &&
                  detail.carrierReliability.averageRating !== null &&
                  detail.carrierReliability.averageRating !== undefined && (
                    <p className="text-[12px] font-bold text-warning-strong">
                      <span dir="ltr" className="inline-block tabular-nums">
                        ★ {detail.carrierReliability.averageRating.toFixed(1)} ({detail.carrierReliability.publishedRatingsCount})
                      </span>
                    </p>
                  )}
              </div>
            ) : (
              <p className="mt-1 text-[12px] text-ink-muted">
                {t('execution:detail.reliabilityBuilding', {
                  count: detail.carrierReliability.resolvedTripsCount,
                  min: detail.carrierReliability.minimumTripsRequired,
                })}
              </p>
            )}
          </div>

          <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3 text-[12.5px]">
            <p className="text-[11.5px] font-bold text-ink-muted">
              {t('execution:detail.epodTitle')}
            </p>
            {detail.deliveryProof.evidenceFiles.length === 0 ? (
              <p className="mt-1 text-[12px] text-ink-muted">
                {t('execution:detail.epodEmpty')}
              </p>
            ) : (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {detail.deliveryProof.evidenceFiles.map((f) => {
                  const isPdf = /\.pdf$/i.test(f.fileName);
                  return (
                    <button
                      key={f.fileId}
                      type="button"
                      onClick={() => void handleDownloadEpod(f.fileId)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-line bg-surface px-2.5 text-[11.5px] font-bold text-ink hover:border-primary"
                    >
                      <AppIcon name={isPdf ? 'fileText' : 'eye'} size="xs" />
                      <span dir="ltr" className="max-w-[140px] truncate">{f.fileName}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Compact Vertical Dot-Rail Timeline */}
      <section className="admin-surface-card space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-extrabold text-ink">
            {t('execution:detail.timelineTitle')}
          </h3>
          <span dir="ltr" className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-bold text-ink-muted tabular-nums">
            {detail.timeline.length}
          </span>
        </div>
        <ol className="relative space-y-0 border-s-2 border-line-subtle ps-5">
          {detail.timeline.map((ev) => {
            const isAlert =
              ev.eventType.toLowerCase().includes('exception') ||
              ev.eventType.toLowerCase().includes('alert');
            const isDone =
              ev.toStatus === 'Completed' || ev.toStatus === 'Delivered';
            const dotClass = isAlert
              ? 'bg-danger'
              : isDone
                ? 'bg-success'
                : 'bg-primary';
            return (
              <li
                key={ev.eventId}
                className="relative border-b border-line-subtle/60 py-2 last:border-b-0"
              >
                <span
                  aria-hidden="true"
                  className={`absolute -start-[25px] top-3 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${dotClass}`}
                />
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-[12.5px]">
                  <span className="font-bold text-ink">
                    {ev.toStatus
                      ? t(`execution:statuses.${ev.toStatus}`, { defaultValue: ev.eventType })
                      : ev.eventType}
                  </span>
                  <span dir="ltr" className="text-[11.5px] font-medium tabular-nums text-ink-muted">
                    {fmtTime(ev.occurredAtUtc)}
                  </span>
                </div>
                {ev.eventNotes && (
                  <p className="mt-0.5 text-[12px] text-ink-secondary">
                    {ev.eventNotes.split(/(\b\d{1,3}-\d{3,6}\b)/g).map((part, idx) =>
                      /^\d{1,3}-\d{3,6}$/.test(part) ? (
                        <span key={idx} dir="ltr" className="inline-block font-mono tabular-nums">
                          {part}
                        </span>
                      ) : (
                        part
                      ),
                    )}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Active Exception Resolution Modal */}
      <CenteredModal
        open={resolveModalOpen}
        size="md"
        title={t('execution:detail.resolveExceptionModalTitle')}
        subtitle={detail.latestExceptionSummary ?? undefined}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setResolveModalOpen(false)}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setResolveModalOpen(false)}
              className="btn-secondary h-9 px-4 text-[12.5px]"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              disabled={busy || resolveNotes.trim().length < 5}
              onClick={() => void handleResolveException()}
              className="btn-danger h-9 px-4 text-[12.5px] disabled:opacity-50"
            >
              {t('execution:detail.resolveCta')}
            </button>
          </div>
        }
      >
        <div className="space-y-2">
          <label
            htmlFor="admin-resolve-exception-notes"
            className="block text-[12.5px] font-bold text-ink"
          >
            {t('execution:detail.resolveNotesPlaceholder')}
          </label>
          <textarea
            id="admin-resolve-exception-notes"
            name="resolveExceptionNotes"
            rows={3}
            value={resolveNotes}
            onChange={(e) => setResolveNotes(e.target.value)}
            placeholder={t('execution:detail.resolveNotesPlaceholder')}
            className="admin-input w-full resize-y py-2 text-[13px]"
          />
        </div>
      </CenteredModal>

      {/* SuperAdmin Delivery Override Modal */}
      <CenteredModal
        open={overrideModalOpen}
        size="md"
        title={t('execution:detail.overrideModalTitle')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setOverrideModalOpen(false)}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setOverrideModalOpen(false)}
              className="btn-secondary h-9 px-4 text-[12.5px]"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              disabled={busy || overrideReason.trim().length < 10}
              onClick={() => void handleOverride()}
              className="inline-flex h-9 cursor-pointer items-center rounded-[10px] bg-primary px-4 text-[12.5px] font-extrabold text-on-accent disabled:opacity-50"
            >
              {t('execution:detail.overrideCta')}
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="rounded-[10px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-warning-strong">
            {t('execution:detail.overrideHint')}
          </p>
          <div className="space-y-1.5">
            <label
              htmlFor="admin-override-delivery-reason"
              className="block text-[12.5px] font-bold text-ink"
            >
              {t('execution:detail.overrideReasonPlaceholder')}
            </label>
            <textarea
              id="admin-override-delivery-reason"
              name="overrideDeliveryReason"
              rows={3}
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder={t('execution:detail.overrideReasonPlaceholder')}
              className="admin-input w-full resize-y py-2 text-[13px]"
            />
          </div>
        </div>
      </CenteredModal>

      <AdminDispatchWaybillModal
        open={waybillOpen}
        onClose={() => setWaybillOpen(false)}
        detail={detail}
      />
    </div>
  );
}
