import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { PartnerApiError } from '../../../shared/api/httpClient.ts';
import { usePartnerSession as usePartnerActor } from '../../../shared/auth/partnerSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PartnerShell } from '../../../shared/components/layout/PartnerShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { DispatchOrderWaybillModal } from '../components/DispatchOrderWaybillModal.tsx';
import { DispatchDocumentsPanel } from '../../outbound-loads/components/DispatchDocumentsPanel.tsx';
import { TripTimelineSection } from '../components/TripTimelineSection.tsx';
import {
  advanceTripMilestone,
  assignDriverAndVehicle,
  downloadEpodFileBlob,
  getExecutionTripDetail,
  reportTripException,
  submitDeliveryProof,
  uploadEpodFile,
} from '../api/executionApi.ts';
import type { TripExecutionDetailDto } from '../types/execution.types.ts';
import {
  formatMoneyAmount,
  formatUtcTimestamp,
  type UiLang,
} from '../../marketplace/utils/marketplaceFormatting.ts';

const STEPPER_STEPS = [
  'PendingAssignment',
  'Assigned',
  'EnRouteToPickup',
  'ArrivedAtPickup',
  'LoadingStarted',
  'InTransit',
  'ArrivedAtDropoff',
  'DeliveryProofPending',
  'Completed',
] as const;

const EXCEPTION_CODES = [
  'MechanicalBreakdown',
  'RouteCheckpointDelay',
  'WeatherOrRoadClosure',
  'ReceiverUnavailable',
  'LoadingBayDelay',
  'CargoOrDocumentIssue',
  'OtherOperationalDelay',
] as const;

export function TripExecutionRoomPage() {
  const { loadId } = useParams<{ loadId: string }>();
  const { t, i18n } = useTranslation(['execution', 'common']);
  const { actorUserId, partnerAccountId, accountType, actorRole } = usePartnerActor();
  const actor = useMemo(
    () => ({ actorUserId, partnerAccountId, accountType, actorRole }),
    [actorUserId, partnerAccountId, accountType, actorRole],
  );
  const { showToast } = useToast();
  const lang: UiLang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

  const [detail, setDetail] = useState<TripExecutionDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // PH06 Assignment Form
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [assignNotes, setAssignNotes] = useState('');
  const [assignError, setAssignError] = useState<string | null>(null);
  const [checks, setChecks] = useState({
    roadworthy: false,
    cargoMatch: false,
    pickupContact: false,
    routeDocs: false,
    driverFit: false,
  });

  // PH07 Milestone & Exception
  const [milestoneNotes, setMilestoneNotes] = useState('');
  const [exceptionOpen, setExceptionOpen] = useState(false);
  const [waybillOpen, setWaybillOpen] = useState(false);
  const [exceptionCode, setExceptionCode] = useState<string>('RouteCheckpointDelay');
  const [exceptionSummary, setExceptionSummary] = useState('');

  // PH08 ePOD + OTP
  const [uploadingFile, setUploadingFile] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [fallbackMode, setFallbackMode] = useState(false);
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const idempotencyKeyRef = useRef<string | null>(null);

  const hydrateFromDetail = useCallback((d: TripExecutionDetailDto) => {
    setDetail(d);
    setDriverName(d.assignedDriverName ?? '');
    setDriverPhone(d.assignedDriverPhone ?? '');
    setVehiclePlate(d.assignedVehiclePlate ?? '');
    setAssignNotes(d.assignmentNotes ?? '');
    if (d.readinessChecklist) {
      setChecks({
        roadworthy: d.readinessChecklist.vehicleRoadworthyConfirmed,
        cargoMatch: d.readinessChecklist.cargoSpecMatchedConfirmed,
        pickupContact: d.readinessChecklist.pickupContactVerified,
        routeDocs: d.readinessChecklist.routeDocumentsReady,
        driverFit: d.readinessChecklist.driverFitForDutyConfirmed,
      });
    }
    setReceiverName(d.deliveryProof.receiverName ?? '');
    setReceiverPhone(d.deliveryProof.receiverPhone ?? '');
  }, []);

  const fetchDetail = useCallback(
    async (signal?: AbortSignal) => {
      if (!loadId) return;
      setLoading(true);
      setError(null);
      try {
        const res = await getExecutionTripDetail(loadId, actor, signal);
        if (!signal?.aborted) hydrateFromDetail(res);
      } catch (err) {
        if ((err as Error).name === 'AbortError' || signal?.aborted) return;
        setError(
          err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'),
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [actor, hydrateFromDetail, loadId, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchDetail(controller.signal);
    return () => controller.abort();
  }, [fetchDetail]);

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!loadId || !detail) return;
    setBusy(true);
    setAssignError(null);
    try {
      const updated = await assignDriverAndVehicle(
        loadId,
        {
          driverName,
          driverPhone,
          vehiclePlate,
          notes: assignNotes || null,
          vehicleRoadworthyConfirmed: checks.roadworthy,
          cargoSpecMatchedConfirmed: checks.cargoMatch,
          pickupContactVerified: checks.pickupContact,
          routeDocumentsReady: checks.routeDocs,
          driverFitForDutyConfirmed: checks.driverFit,
          expectedVersion: detail.concurrencyVersion,
        },
        actor,
      );
      hydrateFromDetail(updated);
      showToast(t('execution:assignment.assignedSuccess'), 'success');
    } catch (err) {
      if (err instanceof PartnerApiError && err.code?.startsWith('Execution.Capacity.')) {
        setAssignError(err.message);
      } else {
        showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAdvanceMilestone = async () => {
    if (!loadId || !detail?.nextAllowedMilestone) return;
    setBusy(true);
    try {
      const updated = await advanceTripMilestone(
        loadId,
        {
          targetStatus: detail.nextAllowedMilestone,
          notes: milestoneNotes.trim() || null,
          expectedVersion: detail.concurrencyVersion,
        },
        actor,
      );
      setMilestoneNotes('');
      hydrateFromDetail(updated);
      showToast(t('execution:milestones.advancedSuccess'), 'success');
    } catch (err) {
      showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReportException = async (e: FormEvent) => {
    e.preventDefault();
    if (!loadId) return;
    setBusy(true);
    try {
      const updated = await reportTripException(
        loadId,
        { exceptionCode, summary: exceptionSummary },
        actor,
      );
      hydrateFromDetail(updated);
      setExceptionSummary('');
      setExceptionOpen(false);
      showToast(t('execution:exceptions.reportedSuccess'), 'success');
    } catch (err) {
      showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadEpod = async (file: File | undefined) => {
    if (!loadId || !file) return;
    setUploadingFile(true);
    try {
      await uploadEpodFile(loadId, file, actor);
      showToast(t('execution:epod.uploadSuccess'), 'success');
      await fetchDetail();
    } catch (err) {
      showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleOpenEvidence = async (fileId: string) => {
    if (!loadId) return;
    try {
      const blob = await downloadEpodFileBlob(loadId, fileId, actor);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
    }
  };

  const handleSubmitEpod = async (e: FormEvent) => {
    e.preventDefault();
    if (!loadId || !detail) return;
    setBusy(true);
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `partner-epod-${detail.assignmentId}-${Date.now()}`;
    }
    try {
      const updated = await submitDeliveryProof(
        loadId,
        {
          otpCode: fallbackMode ? null : otpCode.trim() || null,
          submitWithoutOtpFallback: fallbackMode,
          receiverName: receiverName.trim() || null,
          receiverPhone: receiverPhone.trim() || null,
          deliveryNotes: deliveryNotes.trim() || null,
          idempotencyKey: idempotencyKeyRef.current,
        },
        actor,
      );
      idempotencyKeyRef.current = null;
      setOtpCode('');
      hydrateFromDetail(updated);
      showToast(t('execution:epod.submittedSuccess'), 'success');
    } catch (err) {
      if (err instanceof PartnerApiError && (err.httpStatus === 400 || err.httpStatus === 422 || err.httpStatus === 409)) {
        idempotencyKeyRef.current = null;
      }
      showToast(err instanceof PartnerApiError ? err.message : t('common:errors.apiUnavailable'), 'error');
      await fetchDetail();
    } finally {
      setBusy(false);
    }
  };

  const baseBreadcrumb = t('execution:breadcrumbList', { returnObjects: true }) as string[];
  const breadcrumb = detail?.publicLoadNumber
    ? [...baseBreadcrumb, detail.publicLoadNumber]
    : (t('execution:breadcrumbDetail', { returnObjects: true }) as string[]);
  const canAssignOrReassign =
    detail &&
    ['PendingAssignment', 'Assigned', 'EnRouteToPickup', 'ArrivedAtPickup'].includes(
      detail.executionStatus,
    );
  const canSubmitEpod =
    detail && ['ArrivedAtDropoff', 'DeliveryProofPending'].includes(detail.executionStatus);

  const activeStepIdx = detail
    ? Math.max(
        0,
        STEPPER_STEPS.indexOf(
          (detail.executionStatus === 'Delivered'
            ? 'DeliveryProofPending'
            : detail.executionStatus) as (typeof STEPPER_STEPS)[number],
        ),
      )
    : 0;

  const checkedCount = Object.values(checks).filter(Boolean).length;
  const assignReady =
    Boolean(driverName.trim()) &&
    Boolean(driverPhone.trim()) &&
    Boolean(vehiclePlate.trim()) &&
    checkedCount === 5;
  const arrow = lang === 'en' ? '→' : '←';
  const originLabel = detail
    ? (lang === 'en' ? detail.originDisplayEn : detail.originDisplayAr)
    : null;
  const destLabel = detail
    ? (lang === 'en' ? detail.destinationDisplayEn : detail.destinationDisplayAr)
    : null;
  const cargoLabel = detail
    ? (lang === 'en' ? detail.cargoCategoryEn : detail.cargoCategoryAr)
    : null;
  const truckLabel = detail
    ? (lang === 'en' ? detail.truckSpecEn : detail.truckSpecAr)
    : null;

  return (
    <PartnerShell breadcrumb={breadcrumb}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/execution"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-bold text-ink hover:border-primary"
          >
            <AppIcon name="arrow-back" size="xs" flipInRtl />
            <span>{t('execution:backToTrips')}</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {detail && (
              <button
                type="button"
                onClick={() => setWaybillOpen(true)}
                className="partner-btn-press inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[12.5px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
              >
                <AppIcon name="file-text" size="xs" />
                <span>{lang === 'en' ? 'Dispatch Waybill' : 'بوليصة الشحن'}</span>
              </button>
            )}
            {detail && detail.executionStatus !== 'Completed' && (
              <button
                type="button"
                onClick={() => setExceptionOpen(true)}
                className="partner-btn-press inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 text-[12.5px] font-bold text-danger-strong hover:bg-danger hover:text-on-accent"
              >
                <AppIcon name="alertTriangle" size="xs" />
                <span>{t('execution:milestones.reportException')}</span>
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="partner-surface-card h-[280px] animate-pulse rounded-[18px]" />
        ) : error || !detail ? (
          <div role="alert" className="rounded-[16px] border border-danger-border bg-danger-soft p-5 text-[14px] font-bold text-danger-strong">
            {error ?? t('common:errors.notFound')}
          </div>
        ) : (
          <>
            {/* Hero Summary + Complete Operational Specs + 9-Step Progress */}
            <section className="partner-surface-card space-y-4 rounded-[18px] p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 dir="ltr" className="font-mono text-[20px] font-extrabold text-ink">
                      {detail.publicLoadNumber}
                    </h1>
                    <StatusBadge
                      tone={
                        detail.executionStatus === 'Completed'
                          ? 'success'
                          : detail.executionStatus === 'PendingAssignment' || detail.executionStatus === 'DeliveryProofPending'
                            ? 'warning'
                            : 'info'
                      }
                      label={t(`execution:statuses.${detail.executionStatus}`, { defaultValue: detail.executionStatus })}
                    />
                    {detail.hasActiveException && (
                      <StatusBadge tone="danger" label={t('execution:milestones.activeExceptionBadge')} />
                    )}
                    {(detail.hasOpenDispute || detail.hasActiveReversal) && (
                      <StatusBadge
                        tone="warning"
                        label={t('execution:filters.FinancialHold', { defaultValue: 'تعليق صرف مالي' })}
                      />
                    )}
                  </div>
                  {(originLabel || destLabel) && (
                    <p className="mt-1 text-[14.5px] font-bold text-ink">
                      {originLabel ?? '—'} {arrow} {destLabel ?? '—'}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-secondary">
                    <span>
                      <strong className="font-bold text-ink-muted">{t('execution:labels.shipper')}: </strong>
                      {detail.ownerDisplayName}
                    </span>
                    <span aria-hidden="true" className="text-ink-muted">•</span>
                    {detail.assignedDriverName ? (
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <strong className="font-bold text-ink-muted">{t('execution:labels.driver')}: </strong>
                        <span>{detail.assignedDriverName}</span>
                        {detail.assignedVehiclePlate && (
                          <bdi dir="ltr" className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-[12px] font-bold text-ink">
                            {detail.assignedVehiclePlate}
                          </bdi>
                        )}
                        {detail.assignedDriverPhone && (
                          <bdi dir="ltr" className="font-mono text-[12px] tabular-nums text-ink-secondary">
                            {detail.assignedDriverPhone}
                          </bdi>
                        )}
                      </span>
                    ) : (
                      <span className="font-semibold text-warning-strong">
                        {t('execution:unassignedCrew', { defaultValue: 'لم يُعيَّن سائق أو شاحنة بعد' })}
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-end">
                  <p className="text-[11.5px] font-semibold text-ink-muted">
                    {detail.executionStatus === 'Completed'
                      ? t('execution:epod.netPayout')
                      : t('execution:estimatedNetLabel', { defaultValue: 'صافي مستحق تقديري' })}
                  </p>
                  <p dir="ltr" className="text-[19px] font-extrabold tabular-nums text-primary-text">
                    {formatMoneyAmount(detail.estimatedNetPayoutAmount, detail.currencyCode, lang)}
                  </p>
                  {(detail.providerCommissionAmount > 0 || detail.agreedFreightAmount !== detail.estimatedNetPayoutAmount) && (
                    <p className="mt-0.5 text-[11.5px] text-ink-muted">
                      {t('execution:agreedFreightLabel', { defaultValue: 'إجمالي الأجرة' })}:{' '}
                      <bdi dir="ltr" className="font-semibold tabular-nums">
                        {formatMoneyAmount(detail.agreedFreightAmount, detail.currencyCode, lang)}
                      </bdi>
                      {detail.providerCommissionAmount > 0 && (
                        <>
                          {' • '}
                          {t('execution:epod.platformFee')}:{' '}
                          <bdi dir="ltr" className="tabular-nums">
                            {formatMoneyAmount(detail.providerCommissionAmount, detail.currencyCode, lang)}
                          </bdi>
                        </>
                      )}
                    </p>
                  )}
                </div>
              </div>

              {/* Operational Context Strip (Visible before Readiness Confirmation!) */}
              <div className="grid gap-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5 text-[12.5px] sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-[11px] font-bold text-ink-muted">
                    {lang === 'en' ? 'Cargo & Weight' : 'البضاعة والوزن'}
                  </p>
                  <p className="mt-0.5 font-bold text-ink">
                    {cargoLabel ?? (lang === 'en' ? 'General Cargo' : 'بضاعة موثّقة')}
                    {detail.estimatedTotalWeightKg != null && detail.estimatedTotalWeightKg > 0
                      ? ` • ${(detail.estimatedTotalWeightKg / 1000).toFixed(1)} ${lang === 'en' ? 'T' : 'طن'}`
                      : ''}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-ink-muted">
                    {lang === 'en' ? 'Required Truck' : 'الشاحنة المطلوبة'}
                  </p>
                  <p className="mt-0.5 font-bold text-ink">{truckLabel ?? '—'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-ink-muted">
                    {lang === 'en' ? 'Pickup Window' : 'موعد التحميل'}
                  </p>
                  <p className="mt-0.5 font-bold text-ink">
                    <span dir="ltr" className="tabular-nums">
                      {formatUtcTimestamp(detail.pickupWindowStartUtc, lang)}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-ink-muted">
                    {lang === 'en' ? 'Target Delivery' : 'الموعد المستهدف للتسليم'}
                  </p>
                  <p className="mt-0.5 font-bold text-ink">
                    <span dir="ltr" className="tabular-nums">
                      {formatUtcTimestamp(detail.deliveryDeadlineUtc, lang)}
                    </span>
                  </p>
                </div>
              </div>

              {detail.hasActiveException && detail.latestExceptionSummary && (
                <div className="flex items-start gap-2.5 rounded-[12px] border border-danger-border bg-danger-soft p-3.5 text-[13px] font-semibold text-danger-strong">
                  <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-extrabold">
                      {t(`execution:exceptions.codes.${detail.latestExceptionCode ?? 'OtherOperationalDelay'}`)}
                    </p>
                    <p className="mt-0.5">{detail.latestExceptionSummary}</p>
                  </div>
                </div>
              )}

              {/* Visual Milestone Stepper (9 stages including DeliveryProofPending) */}
              <ol className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
                {STEPPER_STEPS.map((step, idx) => {
                  const done = idx < activeStepIdx || detail.executionStatus === 'Completed';
                  const current = idx === activeStepIdx && detail.executionStatus !== 'Completed';
                  return (
                    <li
                      key={step}
                      className={`rounded-[10px] border px-2 py-2 text-center text-[11px] font-bold ${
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

              {/* Single Primary Milestone CTA */}
              {detail.nextAllowedMilestone && (
                <div className="space-y-3 border-t border-line-subtle pt-4">
                  {detail.nextAllowedMilestone === 'InTransit'
                    && detail.dispatchDocuments
                    && !detail.dispatchDocuments.isReadyForDispatch && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-[12px] border border-warning-border bg-warning-bg p-3 text-[12.5px] font-bold text-warning-strong"
                      >
                        <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
                        <span>
                          {t('execution:milestones.dispatchDocsBlockedHint', {
                            docs: detail.dispatchDocuments.items
                              .filter((i) => i.requirementStage === 'RequiredBeforeDispatch' && i.status !== 'Satisfied')
                              .map((i) => (lang === 'en' ? i.documentTypeNameEn : i.documentTypeNameAr))
                              .join('، '),
                          })}
                        </span>
                      </div>
                    )}
                  <div className="flex flex-wrap items-center gap-3">
                    <label htmlFor="execution-milestone-notes" className="sr-only">
                      {t('execution:milestones.notesPlaceholder')}
                    </label>
                    <input
                      id="execution-milestone-notes"
                      name="milestoneNotes"
                      type="text"
                      value={milestoneNotes}
                      onChange={(e) => setMilestoneNotes(e.target.value)}
                      placeholder={t('execution:milestones.notesPlaceholder')}
                      className="min-h-[42px] flex-1 rounded-[12px] border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleAdvanceMilestone()}
                      className="partner-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-5 text-[13.5px] font-extrabold text-on-accent hover:bg-primary-hover disabled:opacity-60"
                    >
                      <AppIcon name="check-circle" size="sm" />
                      <span>
                        {t('execution:milestones.advanceLabel', {
                          next: t(`execution:statuses.${detail.nextAllowedMilestone}`),
                        })}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Server-Verified Pre-Dispatch Documents (Strictly Read-Only for Executing Carrier) */}
            {detail.dispatchDocuments && detail.dispatchDocuments.items.length > 0 && (
              <DispatchDocumentsPanel
                loadId={detail.loadId}
                dispatchDocs={detail.dispatchDocuments}
                lang={lang}
                allowMutations={false}
              />
            )}

            {/* PH06 Driver & Vehicle Assignment + 5-Point Readiness */}
            {canAssignOrReassign && (
              <form onSubmit={(e) => void handleAssignSubmit(e)} className="partner-surface-card space-y-4 rounded-[18px] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[16px] font-extrabold text-ink">
                    {detail.assignedAtUtc ? t('execution:assignment.reassignTitle') : t('execution:assignment.title')}
                  </h2>
                  <span dir="ltr" className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-[11.5px] font-bold tabular-nums text-ink-secondary">
                    {checkedCount}/5
                  </span>
                </div>

                {assignError && (
                  <div
                    role="alert"
                    className="rounded-[12px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-bold text-danger"
                  >
                    {assignError}
                  </div>
                )}

                <div className="grid gap-3 md:grid-cols-3">
                  <div className="space-y-1">
                    <label htmlFor="assign-driver-name" className="block text-[12.5px] font-bold text-ink-secondary">
                      {t('execution:assignment.driverName')} *
                    </label>
                    <input
                      id="assign-driver-name"
                      name="driverName"
                      required
                      value={driverName}
                      onChange={(e) => setDriverName(e.target.value)}
                      placeholder={lang === 'en' ? 'e.g. Ali Ahmed' : 'مثال: علي أحمد الحبيشي'}
                      className="min-h-[42px] w-full rounded-[12px] border border-line bg-canvas px-3 text-[13.5px] text-ink outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="assign-driver-phone" className="block text-[12.5px] font-bold text-ink-secondary">
                      {t('execution:assignment.driverPhone')} *
                    </label>
                    <input
                      id="assign-driver-phone"
                      name="driverPhone"
                      required
                      dir="ltr"
                      type="tel"
                      value={driverPhone}
                      onChange={(e) => {
                        setDriverPhone(e.target.value);
                        if (assignError) setAssignError(null);
                      }}
                      placeholder="+96777xxxxxxx"
                      className="min-h-[42px] w-full rounded-[12px] border border-line bg-canvas px-3 text-[13.5px] tabular-nums text-ink outline-none focus:border-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="assign-vehicle-plate" className="block text-[12.5px] font-bold text-ink-secondary">
                      {t('execution:assignment.vehiclePlate')} *
                    </label>
                    <input
                      id="assign-vehicle-plate"
                      name="vehiclePlate"
                      required
                      dir="ltr"
                      value={vehiclePlate}
                      onChange={(e) => {
                        setVehiclePlate(e.target.value);
                        if (assignError) setAssignError(null);
                      }}
                      placeholder="14-40218"
                      className="min-h-[42px] w-full rounded-[12px] border border-line bg-canvas px-3 text-[13.5px] tabular-nums text-ink outline-none focus:border-primary"
                    />
                  </div>
                </div>

                <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
                  <p className="mb-2.5 text-[13px] font-extrabold text-ink">
                    {t('execution:assignment.readinessTitle')}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        ['roadworthy', 'execution:assignment.checks.roadworthy'],
                        ['cargoMatch', 'execution:assignment.checks.cargoMatch'],
                        ['pickupContact', 'execution:assignment.checks.pickupContact'],
                        ['routeDocs', 'execution:assignment.checks.routeDocs'],
                        ['driverFit', 'execution:assignment.checks.driverFit'],
                      ] as const
                    ).map(([key, labelKey]) => (
                      <label
                        key={key}
                        htmlFor={`assign-check-${key}`}
                        className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink"
                      >
                        <input
                          id={`assign-check-${key}`}
                          name={`readiness_${key}`}
                          type="checkbox"
                          checked={checks[key]}
                          onChange={(e) => setChecks((prev) => ({ ...prev, [key]: e.target.checked }))}
                          className="h-4 w-4 accent-primary"
                        />
                        <span>{t(labelKey)}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <label htmlFor="assign-notes" className="block text-[12px] font-bold text-ink-secondary">
                      {t('execution:assignment.notes')}
                    </label>
                    <input
                      id="assign-notes"
                      name="assignmentNotes"
                      value={assignNotes}
                      onChange={(e) => setAssignNotes(e.target.value)}
                      placeholder={t('execution:assignment.notes')}
                      className="min-h-[42px] w-full rounded-[12px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !assignReady}
                    className="partner-btn-press inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-primary px-5 text-[13.5px] font-extrabold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    <AppIcon name="check" size="xs" />
                    <span>
                      {detail.assignedAtUtc ? t('execution:assignment.submitReassign') : t('execution:assignment.submitAssign')}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {/* PH08 ePOD + OTP Submission / Settled Payout Receipt */}
            {(canSubmitEpod || detail.executionStatus === 'Completed') && (
              <section className="partner-surface-card space-y-4 rounded-[18px] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[16px] font-extrabold text-ink">{t('execution:epod.title')}</h2>
                  <StatusBadge
                    tone={detail.executionStatus === 'Completed' ? 'success' : 'warning'}
                    label={t(`execution:proofStatuses.${detail.deliveryProof.proofStatus}`, {
                      defaultValue: detail.deliveryProof.proofStatus,
                    })}
                  />
                </div>

                {/* Settled Financial Receipt */}
                {detail.deliveryProof.escrowReleaseCommitId && (
                  <div className="rounded-[14px] border border-success-border bg-success-soft p-4">
                    <p className="text-[14px] font-extrabold text-success-strong">
                      {t('execution:epod.settledTitle')}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-6 text-[13px]">
                      <div>
                        <span className="text-ink-muted">{t('execution:epod.netPayout')}: </span>
                        <strong dir="ltr" className="tabular-nums text-success-strong">
                          {formatMoneyAmount(
                            detail.deliveryProof.releasedNetPayoutAmount ?? detail.estimatedNetPayoutAmount,
                            detail.deliveryProof.releasedCurrencyCode ?? detail.currencyCode,
                            lang,
                          )}
                        </strong>
                      </div>
                      <div>
                        <span className="text-ink-muted">{t('execution:epod.platformFee')}: </span>
                        <strong dir="ltr" className="tabular-nums text-ink">
                          {formatMoneyAmount(
                            detail.deliveryProof.releasedPlatformFeeAmount ?? 0,
                            detail.deliveryProof.releasedCurrencyCode ?? detail.currencyCode,
                            lang,
                          )}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}

                {/* Shipper Confirmation SLA Deadline Notice */}
                {detail.executionStatus === 'DeliveryProofPending' && detail.deliveryProof.shipperConfirmationDeadlineUtc && (
                  <div className="rounded-[12px] border border-warning-border bg-warning-bg px-4 py-3 text-[13px] font-semibold text-warning-strong">
                    {lang === 'en'
                      ? 'Delivery proof submitted — awaiting shipper confirmation before automatic release at: '
                      : 'تم رفع إثبات التسليم — بانتظار تأكيد الشاحن قبل الاعتماد التلقائي في: '}
                    <span dir="ltr" className="font-mono font-extrabold tabular-nums">
                      {formatUtcTimestamp(detail.deliveryProof.shipperConfirmationDeadlineUtc, lang)}
                    </span>
                  </div>
                )}

                {/* Uploaded ePOD Evidence Files */}
                <div className="space-y-2">
                  {canSubmitEpod && (
                    <label htmlFor="epod-evidence-upload" className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[12px] border border-dashed border-primary bg-primary-soft px-4 text-[13px] font-bold text-primary-text">
                      <AppIcon name="upload" size="xs" />
                      <span>{uploadingFile ? t('execution:epod.uploading') : t('execution:epod.uploadLabel')}</span>
                      <input
                        id="epod-evidence-upload"
                        name="epodEvidenceFile"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="hidden"
                        disabled={uploadingFile}
                        onChange={(e) => {
                          void handleUploadEpod(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  )}

                  {detail.deliveryProof.evidenceFiles.length === 0 ? (
                    <p className="text-[12.5px] text-ink-muted">{t('execution:epod.filesEmpty')}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {detail.deliveryProof.evidenceFiles.map((file) => (
                        <button
                          key={file.fileId}
                          type="button"
                          onClick={() => void handleOpenEvidence(file.fileId)}
                          className="inline-flex min-h-[38px] max-w-full cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface-subtle px-3 py-1.5 text-[12.5px] font-bold text-ink hover:border-primary"
                        >
                          <AppIcon name="eye" size="xs" className="shrink-0" />
                          <bdi dir="ltr" className="max-w-[260px] truncate">{file.fileName}</bdi>
                          {file.legalHoldActive && (
                            <span className="shrink-0 rounded-full bg-warning-soft px-2 py-0.5 text-[10.5px] text-warning-strong">
                              {t('execution:epod.legalHoldBadge')}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* OTP + Submit Form */}
                {canSubmitEpod && (
                  <form onSubmit={(e) => void handleSubmitEpod(e)} className="space-y-3 border-t border-line-subtle pt-4">
                    {detail.deliveryProof.isOtpLocked && (
                      <div className="rounded-[12px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-bold text-danger-strong">
                        {t('execution:epod.otpLocked')}
                      </div>
                    )}

                    <div className="grid gap-3 md:grid-cols-3">
                      <div className="space-y-1">
                        <label htmlFor="epod-otp-input" className="block text-[12.5px] font-bold text-ink-secondary">
                          {t('execution:epod.otpLabel')}
                        </label>
                        <input
                          id="epod-otp-input"
                          name="deliveryOtpCode"
                          dir="ltr"
                          maxLength={6}
                          disabled={fallbackMode || detail.deliveryProof.isOtpLocked}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                          placeholder={t('execution:epod.otpPlaceholder')}
                          className="min-h-[42px] w-full rounded-[12px] border border-line bg-canvas px-3 text-[16px] font-extrabold tracking-widest tabular-nums text-ink disabled:opacity-50"
                        />
                        <span className="block text-[11.5px] font-normal text-ink-muted">
                          {t('execution:epod.attemptsRemaining', {
                            remaining: Math.max(0, detail.deliveryProof.otpMaxAttempts - detail.deliveryProof.otpAttemptCount),
                            max: detail.deliveryProof.otpMaxAttempts,
                          })}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="epod-receiver-name" className="block text-[12.5px] font-bold text-ink-secondary">
                          {t('execution:epod.receiverName')}
                        </label>
                        <input
                          id="epod-receiver-name"
                          name="receiverName"
                          value={receiverName}
                          onChange={(e) => setReceiverName(e.target.value)}
                          className="min-h-[42px] w-full rounded-[12px] border border-line bg-canvas px-3 text-[13.5px] text-ink"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="epod-receiver-phone" className="block text-[12.5px] font-bold text-ink-secondary">
                          {t('execution:epod.receiverPhone')}
                        </label>
                        <input
                          id="epod-receiver-phone"
                          name="receiverPhone"
                          dir="ltr"
                          type="tel"
                          value={receiverPhone}
                          onChange={(e) => setReceiverPhone(e.target.value)}
                          className="min-h-[42px] w-full rounded-[12px] border border-line bg-canvas px-3 text-[13.5px] tabular-nums text-ink"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="epod-delivery-notes" className="block text-[12px] font-bold text-ink-secondary">
                        {t('execution:epod.deliveryNotes')}
                      </label>
                      <textarea
                        id="epod-delivery-notes"
                        name="deliveryNotes"
                        rows={2}
                        value={deliveryNotes}
                        onChange={(e) => setDeliveryNotes(e.target.value)}
                        placeholder={t('execution:epod.deliveryNotes')}
                        className="w-full rounded-[12px] border border-line bg-canvas p-3 text-[13px] text-ink"
                      />
                    </div>

                    <label htmlFor="epod-fallback-toggle" className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold text-ink-secondary">
                      <input
                        id="epod-fallback-toggle"
                        name="submitWithoutOtpFallback"
                        type="checkbox"
                        checked={fallbackMode}
                        onChange={(e) => setFallbackMode(e.target.checked)}
                        className="h-4 w-4 accent-primary"
                      />
                      <span>{t('execution:epod.fallbackToggle')}</span>
                    </label>

                    <button
                      type="submit"
                      disabled={busy || detail.deliveryProof.evidenceFiles.length === 0}
                      className="partner-btn-press inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[12px] bg-success px-5 text-[13.5px] font-extrabold text-on-accent hover:opacity-95 disabled:opacity-50"
                    >
                      <AppIcon name="shield-check" size="sm" />
                      <span>
                        {fallbackMode ? t('execution:epod.submitFallback') : t('execution:epod.submitWithOtp')}
                      </span>
                    </button>
                  </form>
                )}
              </section>
            )}

            {/* Append-Only Operational Timeline (sanitized & modular) */}
            <TripTimelineSection events={detail.timeline} lang={lang} />
          </>
        )}
      </div>

      {/* Report Exception Modal */}
      <CenteredModal
        open={exceptionOpen}
        title={t('execution:exceptions.modalTitle')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setExceptionOpen(false)}
      >
        <form onSubmit={(e) => void handleReportException(e)} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="exception-code-select" className="block text-[13px] font-bold text-ink-secondary">
              {t('execution:exceptions.category')}
            </label>
            <select
              id="exception-code-select"
              name="exceptionCode"
              value={exceptionCode}
              onChange={(e) => setExceptionCode(e.target.value)}
              className="min-h-[42px] w-full rounded-[12px] border border-line bg-canvas px-3 text-[13.5px] text-ink"
            >
              {EXCEPTION_CODES.map((code) => (
                <option key={code} value={code}>
                  {t(`execution:exceptions.codes.${code}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="exception-summary-input" className="block text-[13px] font-bold text-ink-secondary">
              {t('execution:exceptions.summary')}
            </label>
            <textarea
              id="exception-summary-input"
              name="exceptionSummary"
              required
              minLength={5}
              rows={3}
              value={exceptionSummary}
              onChange={(e) => setExceptionSummary(e.target.value)}
              placeholder={t('execution:exceptions.summaryPlaceholder')}
              className="w-full rounded-[12px] border border-line bg-canvas p-3 text-[13px] text-ink"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setExceptionOpen(false)}
              className="min-h-[40px] cursor-pointer rounded-[10px] border border-line px-4 text-[13px] font-bold text-ink"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] cursor-pointer rounded-[10px] bg-danger px-4 text-[13px] font-bold text-on-accent disabled:opacity-60"
            >
              {t('execution:exceptions.submit')}
            </button>
          </div>
        </form>
      </CenteredModal>

      {detail && (
        <DispatchOrderWaybillModal
          open={waybillOpen}
          onClose={() => setWaybillOpen(false)}
          data={{
            publicLoadNumber: detail.publicLoadNumber,
            statusLabel: t(`execution:statuses.${detail.executionStatus}`, {
              defaultValue: detail.executionStatus,
            }),
            issuerName: detail.ownerDisplayName,
            carrierName: detail.providerDisplayName,
            driverName: detail.assignedDriverName,
            driverPhone: detail.assignedDriverPhone,
            vehiclePlate: detail.assignedVehiclePlate,
            originSummary: originLabel ?? (lang === 'en' ? 'Origin' : 'نقطة التحميل'),
            destinationSummary: destLabel ?? (lang === 'en' ? 'Destination' : 'نقطة التفريغ'),
            cargoSummary: cargoLabel,
            weightKg: detail.estimatedTotalWeightKg ?? null,
            pickupWindowUtc: detail.pickupWindowStartUtc,
            deliveryDeadlineUtc: detail.deliveryDeadlineUtc,
            agreedFreightAmount: detail.agreedFreightAmount,
            netPayoutAmount: detail.estimatedNetPayoutAmount,
            currencyCode: detail.currencyCode,
            epodStatusLabel: t(`execution:proofStatuses.${detail.deliveryProof.proofStatus}`, {
              defaultValue: detail.deliveryProof.proofStatus,
            }),
            receiverName: detail.deliveryProof.receiverName,
            receiverPhone: detail.deliveryProof.receiverPhone,
            escrowReference: detail.escrowOperationId,
          }}
        />
      )}
    </PartnerShell>
  );
}
