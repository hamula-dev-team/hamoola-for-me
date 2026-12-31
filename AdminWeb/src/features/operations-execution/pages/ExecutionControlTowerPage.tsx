import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { AdminTripQuickViewModal } from '../components/AdminTripQuickViewModal.tsx';
import { adminExecutionApi } from '../api/adminExecutionApi.ts';
import {
  exportExecutionTripsCsv,
  exportPostClosureClaimsCsv,
  exportTripRatingsCsv,
} from '../utils/exportExecutionCsv.ts';
import type {
  PostClosureClaimDto,
  TripAssignmentSummaryDto,
  TripRatingDto,
} from '../types/execution.types.ts';

const TRIP_FILTERS = [
  'All',
  'PendingAssignment',
  'Assigned',
  'InTransit',
  'ArrivedAtDropoff',
  'DeliveryProofPending',
  'Completed',
] as const;

function formatCleanUtc(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} • ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function ExecutionControlTowerPage() {
  const { t, i18n } = useTranslation(['execution', 'common']);
  const { currentStaff } = useAdminStore();
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const [tab, setTab] = useState<'trips' | 'claims' | 'ratings'>('trips');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [ratingStatusFilter, setRatingStatusFilter] = useState<string>('All');
  const [exceptionsOnly, setExceptionsOnly] = useState(false);
  const [search, setSearch] = useState('');

  const [trips, setTrips] = useState<TripAssignmentSummaryDto[]>([]);
  const [claims, setClaims] = useState<PostClosureClaimDto[]>([]);
  const [ratings, setRatings] = useState<TripRatingDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Rating Moderation Modal
  const [activeRating, setActiveRating] = useState<TripRatingDto | null>(null);
  const [modStatus, setModStatus] = useState<'Published' | 'HiddenByAdmin'>('Published');
  const [modReason, setModReason] = useState('');

  // Claim Adjudication Modal
  const [activeClaim, setActiveClaim] = useState<PostClosureClaimDto | null>(null);
  const [claimStep, setClaimStep] = useState<'investigate' | 'decide'>('investigate');
  const [quickViewTrip, setQuickViewTrip] = useState<TripAssignmentSummaryDto | null>(null);
  const [invNotes, setInvNotes] = useState('');
  const [liableParty, setLiableParty] = useState('Provider');
  const [outcomeStatus, setOutcomeStatus] = useState('SettledViaSecurityDeposit');
  const [settlementChannel, setSettlementChannel] = useState('SecurityDepositDeduction');
  const [approvedAmount, setApprovedAmount] = useState('');
  const [decisionNotes, setDecisionNotes] = useState('');

  const loadAll = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const [tRes, cRes, rRes] = await Promise.all([
          adminExecutionApi.listAssignments(
            { status: statusFilter, exceptionsOnly, search, page: 1, pageSize: 40 },
            signal,
          ),
          adminExecutionApi.listPostClosureClaims({ search, page: 1, pageSize: 40 }, signal),
          adminExecutionApi.listRatings(
            { moderationStatus: ratingStatusFilter, search, page: 1, pageSize: 40 },
            signal,
          ),
        ]);
        if (signal?.aborted) return;
        setTrips(tRes.items);
        setClaims(cRes.items);
        setRatings(rRes.items);
      } catch (err) {
        if ((err as Error).name === 'AbortError' || signal?.aborted) return;
        pushToast('error', err instanceof CatalogApiError ? err.message : t('common:errors.apiUnavailable'));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [exceptionsOnly, pushToast, ratingStatusFilter, search, statusFilter, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  const openClaimModal = (claim: PostClosureClaimDto) => {
    setActiveClaim(claim);
    setClaimStep(
      isSuperAdmin &&
        ['UnderInvestigation', 'LiabilityDetermined', 'CompensationApproved'].includes(claim.claimStatus)
        ? 'decide'
        : 'investigate',
    );
    setInvNotes(claim.investigationNotes ?? '');
    setLiableParty(claim.liableParty ?? 'Provider');
    setApprovedAmount(claim.approvedCompensationAmount != null ? String(claim.approvedCompensationAmount) : claim.claimedAmount != null ? String(claim.claimedAmount) : '');
    setDecisionNotes(claim.decisionNotes ?? '');
  };

  const handleInvestigate = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeClaim) return;
    setBusy(true);
    try {
      const updated = await adminExecutionApi.investigateClaim(activeClaim.claimId, {
        investigationNotes: invNotes.trim(),
        preliminaryLiableParty: liableParty,
      });
      setActiveClaim(updated);
      pushToast('success', t('execution:claims.investigatedSuccess'));
      await loadAll();
    } catch (err) {
      pushToast('error', err instanceof CatalogApiError ? err.message : t('common:errors.apiUnavailable'));
    } finally {
      setBusy(false);
    }
  };

  const handleDecide = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeClaim) return;
    setBusy(true);
    try {
      const amt = approvedAmount.trim() ? Number(approvedAmount) : null;
      const updated = await adminExecutionApi.decideClaim(activeClaim.claimId, {
        outcomeStatus,
        liableParty,
        approvedCompensationAmount: amt != null && Number.isFinite(amt) ? amt : null,
        settlementChannel,
        decisionNotes: decisionNotes.trim(),
      });
      setActiveClaim(updated);
      pushToast('success', t('execution:claims.decidedSuccess'));
      await loadAll();
    } catch (err) {
      pushToast('error', err instanceof CatalogApiError ? err.message : t('common:errors.apiUnavailable'));
    } finally {
      setBusy(false);
    }
  };

  const openRatingModal = (rating: TripRatingDto) => {
    setActiveRating(rating);
    setModStatus(rating.moderationStatus === 'Published' ? 'HiddenByAdmin' : 'Published');
    setModReason(rating.moderationReason ?? '');
  };

  const handleModerateRating = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRating) return;
    setBusy(true);
    try {
      await adminExecutionApi.moderateRating(activeRating.ratingId, {
        moderationStatus: modStatus,
        moderationReason: modReason.trim(),
      });
      setActiveRating(null);
      setModReason('');
      pushToast('success', t('execution:ratings.moderatedSuccess'));
      await loadAll();
    } catch (err) {
      pushToast('error', err instanceof CatalogApiError ? err.message : t('common:errors.apiUnavailable'));
    } finally {
      setBusy(false);
    }
  };

  const breadcrumb = t('execution:breadcrumb', { returnObjects: true }) as string[];
  const heldRatingsCount = ratings.filter((r) => r.moderationStatus === 'HeldForModeration').length;
  const isEn = i18n.language.toLowerCase().startsWith('en');
  const arrow = isEn ? '→' : '←';
  const pendingAssignCount = trips.filter((x) => x.executionStatus === 'PendingAssignment').length;
  const activeExceptionsCount = trips.filter((x) => x.hasActiveException).length;
  const openClaimsCount = claims.filter(
    (c) => !['SettledViaSecurityDeposit', 'SettledManually', 'RejectedClosed'].includes(c.claimStatus),
  ).length;
  const searchPlaceholder =
    tab === 'trips'
      ? (isEn ? 'Search load #, driver, or plate...' : 'ابحث برقم الحمولة أو السائق أو اللوحة...')
      : tab === 'claims'
        ? (isEn ? 'Search claim code or load #...' : 'ابحث برمز المطالبة أو رقم الحمولة...')
        : (isEn ? 'Search load # or carrier...' : 'ابحث برقم الحمولة أو اسم الناقل...');

  return (
    <AdminShell
      breadcrumb={breadcrumb}
      allowedRoles={['SuperAdmin', 'Admin', 'FinanceAdmin']}
    >
      <div className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="icon-chip icon-chip--primary mt-0.5">
              <AppIcon name="truck" size="md" />
            </span>
            <div>
              <h1 className="text-[22px] font-extrabold text-ink">{t('execution:pageTitle')}</h1>
              <p className="mt-1 text-[13.5px] text-ink-secondary">{t('execution:pageSubtitle')}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (tab === 'trips') exportExecutionTripsCsv(trips);
                else if (tab === 'claims') exportPostClosureClaimsCsv(claims);
                else exportTripRatingsCsv(ratings);
              }}
              disabled={
                (tab === 'trips' && trips.length === 0) ||
                (tab === 'claims' && claims.length === 0) ||
                (tab === 'ratings' && ratings.length === 0)
              }
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:border-primary disabled:opacity-50"
            >
              <AppIcon name="fileText" size="xs" />
              <span>{i18n.language.toLowerCase().startsWith('en') ? 'Export Data' : 'تصدير البيانات'}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:border-primary"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('execution:refresh')}</span>
            </button>
          </div>
        </header>

        {/* Compact Uniform-Border KPI Strip (clean RTL start alignment) */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="admin-surface-card flex flex-col items-start gap-1 p-3.5 text-start">
            <p className="text-[11.5px] font-semibold text-ink-muted">{t('execution:tabs.trips')}</p>
            <p dir="ltr" className="text-[22px] font-extrabold tabular-nums text-ink">{trips.length}</p>
          </div>
          <div className="admin-surface-card flex flex-col items-start gap-1 p-3.5 text-start">
            <p className="text-[11.5px] font-semibold text-ink-muted">{t('execution:filters.PendingAssignment')}</p>
            <p dir="ltr" className="text-[22px] font-extrabold tabular-nums text-warning-strong">{pendingAssignCount}</p>
          </div>
          <div className="admin-surface-card flex flex-col items-start gap-1 p-3.5 text-start">
            <p className="text-[11.5px] font-semibold text-ink-muted">{t('execution:activeExceptionBadge')}</p>
            <p dir="ltr" className={`text-[22px] font-extrabold tabular-nums ${activeExceptionsCount > 0 ? 'text-danger-strong' : 'text-ink'}`}>
              {activeExceptionsCount}
            </p>
          </div>
          <div className="admin-surface-card flex flex-col items-start gap-1 p-3.5 text-start">
            <p className="text-[11.5px] font-semibold text-ink-muted">{t('execution:tabs.claims')}</p>
            <p dir="ltr" className="text-[22px] font-extrabold tabular-nums text-ink">{openClaimsCount}</p>
          </div>
          <div className="admin-surface-card flex flex-col items-start gap-1 p-3.5 text-start">
            <p className="text-[11.5px] font-semibold text-ink-muted">{t('execution:ratings.statuses.HeldForModeration')}</p>
            <p dir="ltr" className="text-[22px] font-extrabold tabular-nums text-warning-strong">{heldRatingsCount}</p>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('trips')}
              className={`min-h-[40px] cursor-pointer rounded-[12px] px-4 text-[13.5px] font-bold ${
                tab === 'trips' ? 'bg-primary text-on-accent' : 'bg-surface text-ink-secondary hover:text-ink'
              }`}
            >
              {t('execution:tabs.trips')} (<span dir="ltr" className="tabular-nums">{trips.length}</span>)
            </button>
            <button
              type="button"
              onClick={() => setTab('claims')}
              className={`min-h-[40px] cursor-pointer rounded-[12px] px-4 text-[13.5px] font-bold ${
                tab === 'claims' ? 'bg-primary text-on-accent' : 'bg-surface text-ink-secondary hover:text-ink'
              }`}
            >
              {t('execution:tabs.claims')} (<span dir="ltr" className="tabular-nums">{claims.length}</span>)
            </button>
            <button
              type="button"
              onClick={() => setTab('ratings')}
              className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[12px] px-4 text-[13.5px] font-bold ${
                tab === 'ratings' ? 'bg-primary text-on-accent' : 'bg-surface text-ink-secondary hover:text-ink'
              }`}
            >
              <span>{t('execution:tabs.ratings')} (<span dir="ltr" className="tabular-nums">{ratings.length}</span>)</span>
              {heldRatingsCount > 0 && (
                <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-extrabold text-warning-strong">
                  <span dir="ltr" className="tabular-nums">{heldRatingsCount}</span>{' '}
                  {isEn ? 'held' : 'للمراجعة'}
                </span>
              )}
            </button>
          </div>

          <input
            id="admin-execution-search"
            name="adminExecutionSearch"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="min-h-[40px] w-full rounded-[12px] border border-line bg-surface px-3.5 text-[13px] text-ink sm:w-[340px]"
          />
        </div>

        {tab === 'trips' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {TRIP_FILTERS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`min-h-[34px] cursor-pointer rounded-full px-3 text-[12px] font-bold ${
                    statusFilter === key
                      ? 'bg-primary text-on-accent'
                      : 'border border-line-subtle bg-surface text-ink-secondary hover:border-primary'
                  }`}
                >
                  {t(`execution:filters.${key}`)}
                </button>
              ))}
              <label htmlFor="admin-exec-exceptions-only" className="ms-auto flex cursor-pointer items-center gap-2 text-[12.5px] font-bold text-danger-strong">
                <input
                  id="admin-exec-exceptions-only"
                  name="exceptionsOnly"
                  type="checkbox"
                  checked={exceptionsOnly}
                  onChange={(e) => setExceptionsOnly(e.target.checked)}
                  className="h-4 w-4 accent-danger"
                />
                <span>{t('execution:filters.exceptionsOnly')}</span>
              </label>
            </div>

            <div className="admin-table-shell overflow-x-auto">
              <table className="admin-data-table w-full">
                <thead>
                  <tr>
                    <th className="col-start">{t('execution:cols.load')}</th>
                    <th className="col-start">{t('execution:cols.parties')}</th>
                    <th className="col-start">{t('execution:cols.driverVehicle')}</th>
                    <th>{t('execution:cols.schedule', { defaultValue: 'موعد التحميل' })}</th>
                    <th>{t('execution:cols.status')}</th>
                    <th>{t('execution:cols.payout')}</th>
                    <th>{t('execution:cols.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={7} className="py-8 text-center text-ink-muted">...</td></tr>
                  ) : trips.length === 0 ? (
                    <tr><td colSpan={7} className="py-8 text-center text-ink-muted">{t('execution:emptyTrips')}</td></tr>
                  ) : (
                    trips.map((tr) => {
                      const origin = isEn ? tr.originDisplayEn : tr.originDisplayAr;
                      const dest = isEn ? tr.destinationDisplayEn : tr.destinationDisplayAr;
                      return (
                        <tr key={tr.assignmentId}>
                          <td className="col-start">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span dir="ltr" className="font-mono font-extrabold text-ink">{tr.publicLoadNumber}</span>
                              {tr.hasActiveException && (
                                <StatusBadge tone="danger" label={t('execution:activeExceptionBadge')} />
                              )}
                              {(tr.hasOpenDispute || tr.hasActiveReversal) && (
                                <StatusBadge tone="warning" label={isEn ? 'Payout Hold' : 'تعليق صرف'} />
                              )}
                            </div>
                            {(origin || dest) && (
                              <p className="mt-0.5 text-[12px] font-semibold text-ink-secondary">
                                {origin ?? '—'} {arrow} {dest ?? '—'}
                              </p>
                            )}
                            {tr.hasActiveException && tr.latestExceptionSummary && (
                              <p
                                title={tr.latestExceptionSummary}
                                className="mt-0.5 max-w-[240px] truncate text-[11.5px] font-medium text-danger-strong"
                              >
                                {tr.latestExceptionSummary}
                              </p>
                            )}
                          </td>
                          <td className="col-start text-[12.5px]">
                            <div className="font-bold text-ink">{tr.ownerDisplayName}</div>
                            <div className="text-ink-muted">{tr.providerDisplayName}</div>
                          </td>
                          <td className="col-start text-[12.5px]">
                            {tr.assignedDriverName ? (
                              <>
                                <div className="font-bold text-ink">{tr.assignedDriverName}</div>
                                <div dir="ltr" className="font-mono text-ink-muted">{tr.assignedVehiclePlate}</div>
                              </>
                            ) : '—'}
                          </td>
                          <td dir="ltr" className="whitespace-nowrap font-mono text-[12px] tabular-nums text-ink-secondary">
                            {formatCleanUtc(tr.pickupWindowStartUtc ?? tr.updatedAtUtc)}
                          </td>
                          <td>
                            <StatusBadge
                              tone={tr.executionStatus === 'Completed' ? 'success' : tr.executionStatus === 'PendingAssignment' ? 'warning' : 'info'}
                              label={t(`execution:statuses.${tr.executionStatus}`, { defaultValue: tr.executionStatus })}
                            />
                          </td>
                          <td dir="ltr" className="font-mono font-bold tabular-nums text-ink">
                            {tr.estimatedNetPayoutAmount.toLocaleString('en-US', {
                              minimumFractionDigits: tr.currencyCode === 'YER' ? 0 : 2,
                              maximumFractionDigits: 2,
                            })}{' '}
                            {tr.currencyCode}
                          </td>
                          <td>
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setQuickViewTrip(tr)}
                                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-[10px] border border-line bg-surface-subtle px-2.5 text-[12px] font-bold text-ink hover:border-primary hover:text-primary-text"
                              >
                                <AppIcon name="eye" size="xs" />
                                <span>{isEn ? 'Details' : 'عرض التفاصيل'}</span>
                              </button>
                              <Link
                                to={`/operations/loads-marketplace/${tr.loadId}?tab=execution`}
                                className="inline-flex min-h-[34px] items-center rounded-[10px] border border-primary-border bg-primary-soft px-2.5 text-[12px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
                              >
                                {t('execution:openLoad')}
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'claims' && (
          <div className="admin-table-shell overflow-x-auto">
            <table className="admin-data-table w-full">
              <thead>
                <tr>
                  <th>{t('execution:cols.claimCode')}</th>
                  <th>{t('execution:cols.loadOnly', { defaultValue: isEn ? 'Load #' : 'رقم الحمولة' })}</th>
                  <th className="col-start">{t('execution:cols.parties')}</th>
                  <th>{t('execution:cols.category')}</th>
                  <th>{t('execution:cols.submittedAt', { defaultValue: 'تاريخ التقديم' })}</th>
                  <th>{t('execution:cols.claimStatus')}</th>
                  <th>{t('execution:cols.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} className="py-8 text-center text-ink-muted">...</td></tr>
                ) : claims.length === 0 ? (
                  <tr><td colSpan={7} className="py-8 text-center text-ink-muted">{t('execution:emptyClaims')}</td></tr>
                ) : (
                  claims.map((cl) => (
                    <tr key={cl.claimId}>
                      <td dir="ltr" className="font-mono font-extrabold text-ink">{cl.claimCode}</td>
                      <td>
                        <Link
                          to={`/operations/loads-marketplace/${cl.loadId}?tab=execution`}
                          dir="ltr"
                          className="font-mono font-bold text-primary-text hover:underline"
                        >
                          {cl.publicLoadNumber}
                        </Link>
                      </td>
                      <td className="col-start text-[12.5px]">
                        <div className="font-bold text-ink">{cl.filedByDisplayName ?? '—'}</div>
                        <div className="text-ink-muted">{cl.againstDisplayName ?? '—'}</div>
                      </td>
                      <td>
                        <div>{t(`execution:claims.categories.${cl.claimCategory}`, { defaultValue: cl.claimCategory })}</div>
                        {cl.claimedAmount != null && (
                          <div dir="ltr" className="font-mono text-[12px] font-bold tabular-nums text-danger-strong">
                            {cl.claimedAmount.toLocaleString('en-US')} {cl.currencyCode}
                          </div>
                        )}
                      </td>
                      <td dir="ltr" className="font-mono text-[12px] tabular-nums text-ink-secondary">
                        {formatCleanUtc(cl.createdAtUtc)}
                      </td>
                      <td>
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          <StatusBadge
                            tone={cl.claimStatus === 'RejectedClosed' ? 'danger' : cl.claimStatus.startsWith('Settled') ? 'success' : 'warning'}
                            label={t(`execution:claims.statuses.${cl.claimStatus}`, { defaultValue: cl.claimStatus })}
                          />
                          {cl.legalHoldApplied && (
                            <StatusBadge tone="info" label={t('execution:claims.legalHoldBadge')} />
                          )}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => openClaimModal(cl)}
                          className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[10px] bg-primary px-3 text-[12px] font-bold text-on-accent"
                        >
                          {t('execution:claims.reviewCta')}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'ratings' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['All', 'HeldForModeration', 'Published', 'HiddenByAdmin'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setRatingStatusFilter(key)}
                  className={`min-h-[34px] cursor-pointer rounded-full px-3 text-[12px] font-bold ${
                    ratingStatusFilter === key
                      ? 'bg-primary text-on-accent'
                      : 'border border-line-subtle bg-surface text-ink-secondary hover:border-primary'
                  }`}
                >
                  {t(`execution:ratings.statuses.${key}`)}
                </button>
              ))}
            </div>

            <div className="admin-table-shell overflow-x-auto">
              <table className="admin-data-table w-full">
                <thead>
                  <tr>
                    <th>{t('execution:cols.loadOnly', { defaultValue: isEn ? 'Load #' : 'رقم الحمولة' })}</th>
                    <th>{t('execution:cols.parties')}</th>
                    <th>{t('execution:ratings.colScore')}</th>
                    <th>{t('execution:ratings.colStatus')}</th>
                    <th>{t('execution:ratings.colNote')}</th>
                    <th>{t('execution:cols.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} className="py-8 text-center text-ink-muted">...</td></tr>
                  ) : ratings.length === 0 ? (
                    <tr><td colSpan={6} className="py-8 text-center text-ink-muted">{t('execution:ratings.empty')}</td></tr>
                  ) : (
                    ratings.map((rt) => (
                      <tr key={rt.ratingId}>
                        <td>
                          <Link
                            to={`/operations/loads-marketplace/${rt.loadId}?tab=execution`}
                            dir="ltr"
                            className="font-mono font-extrabold text-primary-text hover:underline"
                          >
                            {rt.publicLoadNumber}
                          </Link>
                          <div dir="ltr" className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
                            {formatCleanUtc(rt.createdAtUtc)}
                          </div>
                        </td>
                        <td className="text-[12.5px]">
                          <div className="font-bold text-ink">{rt.raterDisplayName ?? '—'}</div>
                          <div className="text-ink-muted">{rt.providerDisplayName ?? '—'}</div>
                        </td>
                        <td>
                          <span dir="ltr" className="font-mono font-extrabold tabular-nums text-warning-strong">
                            ★ {rt.overallStars}/5
                          </span>
                        </td>
                        <td>
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge
                              tone={
                                rt.moderationStatus === 'Published'
                                  ? 'success'
                                  : rt.moderationStatus === 'HeldForModeration'
                                    ? 'warning'
                                    : 'danger'
                              }
                              label={t(`execution:ratings.statuses.${rt.moderationStatus}`, {
                                defaultValue: rt.moderationStatus,
                              })}
                            />
                            {rt.autoHeldReason && (
                              <span className="text-[11px] font-semibold text-warning-strong">
                                {t(`execution:ratings.holdReasons.${rt.autoHeldReason}`, {
                                  defaultValue: rt.autoHeldReason,
                                })}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="max-w-[280px] text-[12.5px] text-ink-secondary">
                          <p className="line-clamp-2">{rt.commentText || '—'}</p>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => openRatingModal(rt)}
                            className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[10px] border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
                          >
                            {t('execution:ratings.moderateCta')}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Rating Moderation Modal */}
      <CenteredModal
        open={Boolean(activeRating)}
        title={activeRating ? `${t('execution:ratings.modalTitle')} — ${activeRating.publicLoadNumber}` : ''}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setActiveRating(null)}
      >
        {activeRating && (
          <form onSubmit={(e) => void handleModerateRating(e)} className="space-y-4">
            <div className="space-y-1.5 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-ink">{activeRating.providerDisplayName ?? '—'}</strong>
                <span dir="ltr" className="font-mono font-extrabold tabular-nums text-warning-strong">
                  ★ {activeRating.overallStars} / 5
                </span>
              </div>
              {activeRating.commentText && (
                <p className="text-ink-secondary">{activeRating.commentText}</p>
              )}
              {activeRating.autoHeldReason && (
                <p className="text-[12px] font-bold text-warning-strong">
                  {t(`execution:ratings.holdReasons.${activeRating.autoHeldReason}`, {
                    defaultValue: activeRating.autoHeldReason,
                  })}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="rating-mod-decision" className="block text-[12.5px] font-bold text-ink-secondary">
                {t('execution:ratings.decisionLabel')}
              </label>
              <select
                id="rating-mod-decision"
                name="moderationStatus"
                value={modStatus}
                onChange={(e) => setModStatus(e.target.value as 'Published' | 'HiddenByAdmin')}
                className="min-h-[40px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink"
              >
                <option value="Published">{t('execution:ratings.statuses.Published')}</option>
                <option value="HiddenByAdmin">{t('execution:ratings.statuses.HiddenByAdmin')}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="rating-mod-reason" className="block text-[12.5px] font-bold text-ink-secondary">
                {t('execution:ratings.reasonLabel')}
              </label>
              <textarea
                id="rating-mod-reason"
                name="moderationReason"
                required
                minLength={10}
                rows={3}
                value={modReason}
                onChange={(e) => setModReason(e.target.value)}
                placeholder={t('execution:ratings.reasonPlaceholder')}
                className="w-full rounded-[10px] border border-line bg-canvas p-2.5 text-[13px] text-ink"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveRating(null)}
                className="min-h-[40px] cursor-pointer rounded-[10px] border border-line px-4 text-[13px] font-bold text-ink"
              >
                {t('common:actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={busy || modReason.trim().length < 10}
                className="min-h-[40px] cursor-pointer rounded-[10px] bg-primary px-5 text-[13px] font-extrabold text-on-accent disabled:opacity-50"
              >
                {t('execution:ratings.submitModeration')}
              </button>
            </div>
          </form>
        )}
      </CenteredModal>

      {/* Post-Closure Claim Investigation & SuperAdmin Adjudication Modal */}
      <CenteredModal
        open={Boolean(activeClaim)}
        title={activeClaim ? `${t('execution:claims.modalTitle')} — ${activeClaim.claimCode}` : ''}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setActiveClaim(null)}
      >
        {activeClaim && (
          <div className="space-y-5">
            <div className="space-y-2 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong dir="ltr" className="font-mono text-ink">{activeClaim.publicLoadNumber}</strong>
                <StatusBadge
                  tone="warning"
                  label={t(`execution:claims.statuses.${activeClaim.claimStatus}`, { defaultValue: activeClaim.claimStatus })}
                />
              </div>
              <p className="text-ink-secondary">{activeClaim.claimSummary}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px]">
                <span className="text-ink-muted">
                  <strong className="text-ink-secondary">{isEn ? 'Claimant:' : 'مقدم المطالبة:'}</strong>{' '}
                  {activeClaim.filedByDisplayName ?? '—'}{' '}
                  <span aria-hidden="true">•</span>{' '}
                  <strong className="text-ink-secondary">{isEn ? 'Against:' : 'الطرف المقابل:'}</strong>{' '}
                  {activeClaim.againstDisplayName ?? '—'}
                </span>
                <Link
                  to={`/operations/loads-marketplace/${activeClaim.loadId}?tab=execution`}
                  onClick={() => setActiveClaim(null)}
                  className="font-bold text-primary-text hover:underline"
                >
                  {isEn ? 'Inspect Trip Evidence & ePOD →' : 'معاينة ملف الرحلة وإثباتات التسليم ←'}
                </Link>
              </div>
            </div>

            {!['SettledViaSecurityDeposit', 'SettledManually', 'RejectedClosed'].includes(activeClaim.claimStatus) && (
              <div className="space-y-4">
                {isSuperAdmin && (
                  <div className="flex flex-wrap gap-2 border-b border-line-subtle pb-2">
                    <button
                      type="button"
                      onClick={() => setClaimStep('investigate')}
                      className={`min-h-[36px] cursor-pointer rounded-[10px] px-3.5 text-[12.5px] font-bold transition ${
                        claimStep === 'investigate'
                          ? 'bg-primary text-on-accent'
                          : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-primary'
                      }`}
                    >
                      {isEn ? '1. Investigation & Liability' : '1. التحقيق وتحديد المسؤولية'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setClaimStep('decide')}
                      className={`min-h-[36px] cursor-pointer rounded-[10px] px-3.5 text-[12.5px] font-bold transition ${
                        claimStep === 'decide'
                          ? 'bg-primary text-on-accent'
                          : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-primary'
                      }`}
                    >
                      {isEn ? '2. Final Ruling & Settlement' : '2. القرار النهائي والتسوية'}
                    </button>
                  </div>
                )}

                {(!isSuperAdmin || claimStep === 'investigate') && (
                  <form onSubmit={(e) => void handleInvestigate(e)} className="space-y-3">
                    <h3 className="text-[13.5px] font-extrabold text-ink">{t('execution:claims.investigateSection')}</h3>
                    <div className="space-y-1">
                      <label htmlFor="claim-inv-notes" className="block text-[12px] font-bold text-ink-secondary">
                        {t('execution:claims.investigationNotes')}
                      </label>
                      <textarea
                        id="claim-inv-notes"
                        name="investigationNotes"
                        required
                        minLength={5}
                        rows={3}
                        value={invNotes}
                        onChange={(e) => setInvNotes(e.target.value)}
                        placeholder={t('execution:claims.investigationNotes')}
                        className="w-full rounded-[10px] border border-line bg-canvas p-2.5 text-[13px] text-ink"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 sm:items-end">
                      <div className="space-y-1">
                        <label htmlFor="claim-liable-party" className="block text-[12px] font-bold text-ink-secondary">
                          {t('execution:claims.liableParty')}
                        </label>
                        <select
                          id="claim-liable-party"
                          name="liableParty"
                          value={liableParty}
                          onChange={(e) => setLiableParty(e.target.value)}
                          className="min-h-[40px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink"
                        >
                          {(['Provider', 'Owner', 'Shared', 'ForceMajeure', 'None'] as const).map((p) => (
                            <option key={p} value={p}>{t(`execution:claims.liableParties.${p}`)}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={busy}
                          className="min-h-[40px] cursor-pointer rounded-[10px] border border-primary bg-primary-soft px-4 text-[12.5px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
                        >
                          {t('execution:claims.saveInvestigation')}
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {isSuperAdmin && claimStep === 'decide' && (
                  <form onSubmit={(e) => void handleDecide(e)} className="space-y-3">
                    <h3 className="text-[13.5px] font-extrabold text-ink">{t('execution:claims.decideSection')}</h3>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <label htmlFor="claim-outcome-status" className="block text-[12px] font-bold text-ink-secondary">
                          {t('execution:claims.outcomeStatus')}
                        </label>
                        <select
                          id="claim-outcome-status"
                          name="outcomeStatus"
                          value={outcomeStatus}
                          onChange={(e) => setOutcomeStatus(e.target.value)}
                          className="min-h-[40px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink"
                        >
                          {(['SettledViaSecurityDeposit', 'SettledManually', 'RejectedClosed'] as const).map((s) => (
                            <option key={s} value={s}>{t(`execution:claims.statuses.${s}`)}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="claim-settlement-channel" className="block text-[12px] font-bold text-ink-secondary">
                          {t('execution:claims.settlementChannel')}
                        </label>
                        <select
                          id="claim-settlement-channel"
                          name="settlementChannel"
                          value={settlementChannel}
                          onChange={(e) => setSettlementChannel(e.target.value)}
                          className="min-h-[40px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink"
                        >
                          {(['SecurityDepositDeduction', 'ManualSettlement', 'NoCompensation'] as const).map((ch) => (
                            <option key={ch} value={ch}>{t(`execution:claims.channels.${ch}`)}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="claim-approved-amount" className="block text-[12px] font-bold text-ink-secondary">
                        {t('execution:claims.approvedAmount')} ({activeClaim.currencyCode})
                      </label>
                      <input
                        id="claim-approved-amount"
                        name="approvedCompensationAmount"
                        type="number"
                        min="0"
                        step="any"
                        dir="ltr"
                        value={approvedAmount}
                        onChange={(e) => setApprovedAmount(e.target.value)}
                        placeholder={`${t('execution:claims.approvedAmount')} (${activeClaim.currencyCode})`}
                        className="min-h-[40px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] tabular-nums text-ink"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="claim-decision-notes" className="block text-[12px] font-bold text-ink-secondary">
                        {t('execution:claims.decisionNotes')}
                      </label>
                      <textarea
                        id="claim-decision-notes"
                        name="decisionNotes"
                        required
                        minLength={10}
                        rows={2}
                        value={decisionNotes}
                        onChange={(e) => setDecisionNotes(e.target.value)}
                        placeholder={t('execution:claims.decisionNotes')}
                        className="w-full rounded-[10px] border border-line bg-canvas p-2.5 text-[13px] text-ink"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[40px] cursor-pointer rounded-[10px] bg-primary px-5 text-[13px] font-extrabold text-on-accent hover:bg-primary-hover"
                      >
                        {t('execution:claims.submitDecision')}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </CenteredModal>

      <AdminTripQuickViewModal
        trip={quickViewTrip}
        isEn={isEn}
        onClose={() => setQuickViewTrip(null)}
      />

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </AdminShell>
  );
}
