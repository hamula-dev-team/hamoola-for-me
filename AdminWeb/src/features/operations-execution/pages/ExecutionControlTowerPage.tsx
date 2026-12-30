import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { useAdminSession } from '../../../shared/auth/adminSessionContext.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { adminExecutionApi } from '../api/adminExecutionApi.ts';
import type {
  PostClosureClaimDto,
  TripAssignmentSummaryDto,
} from '../types/execution.types.ts';

const TRIP_FILTERS = [
  'All',
  'PendingAssignment',
  'InTransit',
  'ArrivedAtDropoff',
  'DeliveryProofPending',
  'Completed',
] as const;

export function ExecutionControlTowerPage() {
  const { t, i18n } = useTranslation(['execution', 'common']);
  const { role } = useAdminSession();
  const isSuperAdmin = role === 'SuperAdmin';
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const [tab, setTab] = useState<'trips' | 'claims'>('trips');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [exceptionsOnly, setExceptionsOnly] = useState(false);
  const [search, setSearch] = useState('');

  const [trips, setTrips] = useState<TripAssignmentSummaryDto[]>([]);
  const [claims, setClaims] = useState<PostClosureClaimDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Claim Adjudication Modal
  const [activeClaim, setActiveClaim] = useState<PostClosureClaimDto | null>(null);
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
        const [tRes, cRes] = await Promise.all([
          adminExecutionApi.listAssignments(
            { status: statusFilter, exceptionsOnly, search, page: 1, pageSize: 40 },
            signal,
          ),
          adminExecutionApi.listPostClosureClaims({ search, page: 1, pageSize: 40 }, signal),
        ]);
        if (signal?.aborted) return;
        setTrips(tRes.items);
        setClaims(cRes.items);
      } catch (err) {
        if ((err as Error).name === 'AbortError' || signal?.aborted) return;
        pushToast('error', err instanceof CatalogApiError ? err.message : t('common:errors.apiUnavailable'));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [exceptionsOnly, pushToast, search, statusFilter, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  const openClaimModal = (claim: PostClosureClaimDto) => {
    setActiveClaim(claim);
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

  const breadcrumb = t('execution:breadcrumb', { returnObjects: true }) as string[];
  const lang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';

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

          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:border-primary"
          >
            <AppIcon name="refresh" size="xs" />
            <span>{t('execution:refresh')}</span>
          </button>
        </header>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('trips')}
              className={`min-h-[40px] cursor-pointer rounded-[12px] px-4 text-[13.5px] font-bold ${
                tab === 'trips' ? 'bg-primary text-on-accent' : 'bg-surface text-ink-secondary hover:text-ink'
              }`}
            >
              {t('execution:tabs.trips')} ({trips.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('claims')}
              className={`min-h-[40px] cursor-pointer rounded-[12px] px-4 text-[13.5px] font-bold ${
                tab === 'claims' ? 'bg-primary text-on-accent' : 'bg-surface text-ink-secondary hover:text-ink'
              }`}
            >
              {t('execution:tabs.claims')} ({claims.length})
            </button>
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('execution:searchPlaceholder')}
            className="min-h-[40px] w-full rounded-[12px] border border-line bg-surface px-3.5 text-[13px] text-ink sm:w-[280px]"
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
              <label className="ms-auto flex cursor-pointer items-center gap-2 text-[12.5px] font-bold text-danger-strong">
                <input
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
                    <th>{t('execution:cols.load')}</th>
                    <th>{t('execution:cols.parties')}</th>
                    <th>{t('execution:cols.driverVehicle')}</th>
                    <th>{t('execution:cols.status')}</th>
                    <th>{t('execution:cols.payout')}</th>
                    <th>{t('execution:cols.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} className="py-8 text-center text-ink-muted">...</td></tr>
                  ) : trips.length === 0 ? (
                    <tr><td colSpan={6} className="py-8 text-center text-ink-muted">{t('execution:emptyTrips')}</td></tr>
                  ) : (
                    trips.map((tr) => (
                      <tr key={tr.assignmentId}>
                        <td>
                          <div className="flex items-center gap-2">
                            <span dir="ltr" className="font-mono font-extrabold text-ink">{tr.publicLoadNumber}</span>
                            {tr.hasActiveException && (
                              <StatusBadge tone="danger" label={t('execution:filters.exceptionsOnly')} />
                            )}
                          </div>
                        </td>
                        <td className="text-[12.5px]">
                          <div className="font-bold text-ink">{tr.ownerDisplayName}</div>
                          <div className="text-ink-muted">{tr.providerDisplayName}</div>
                        </td>
                        <td className="text-[12.5px]">
                          {tr.assignedDriverName ? (
                            <>
                              <div className="font-bold text-ink">{tr.assignedDriverName}</div>
                              <div dir="ltr" className="font-mono text-ink-muted">{tr.assignedVehiclePlate}</div>
                            </>
                          ) : '—'}
                        </td>
                        <td>
                          <StatusBadge
                            tone={tr.executionStatus === 'Completed' ? 'success' : tr.hasActiveException ? 'danger' : 'info'}
                            label={t(`execution:statuses.${tr.executionStatus}`, { defaultValue: tr.executionStatus })}
                          />
                        </td>
                        <td dir="ltr" className="font-mono font-bold tabular-nums text-ink">
                          {tr.estimatedNetPayoutAmount.toLocaleString(lang === 'en' ? 'en-US' : 'ar-SA')} {tr.currencyCode}
                        </td>
                        <td>
                          <Link
                            to={`/operations/loads-marketplace/${tr.loadId}?tab=execution`}
                            className="inline-flex min-h-[34px] items-center rounded-[10px] border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
                          >
                            {t('execution:openLoad')}
                          </Link>
                        </td>
                      </tr>
                    ))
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
                  <th>{t('execution:cols.load')}</th>
                  <th>{t('execution:cols.category')}</th>
                  <th>{t('execution:cols.claimStatus')}</th>
                  <th>{t('execution:cols.legalHold')}</th>
                  <th>{t('execution:cols.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="py-8 text-center text-ink-muted">...</td></tr>
                ) : claims.length === 0 ? (
                  <tr><td colSpan={6} className="py-8 text-center text-ink-muted">{t('execution:emptyClaims')}</td></tr>
                ) : (
                  claims.map((cl) => (
                    <tr key={cl.claimId}>
                      <td dir="ltr" className="font-mono font-extrabold text-ink">{cl.claimCode}</td>
                      <td dir="ltr" className="font-mono text-ink-secondary">{cl.publicLoadNumber}</td>
                      <td>{t(`execution:claims.categories.${cl.claimCategory}`, { defaultValue: cl.claimCategory })}</td>
                      <td>
                        <StatusBadge
                          tone={cl.claimStatus === 'RejectedClosed' ? 'danger' : cl.claimStatus.startsWith('Settled') ? 'success' : 'warning'}
                          label={t(`execution:claims.statuses.${cl.claimStatus}`, { defaultValue: cl.claimStatus })}
                        />
                      </td>
                      <td>
                        {cl.legalHoldApplied && (
                          <StatusBadge tone="info" label={t('execution:claims.legalHoldBadge')} />
                        )}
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
      </div>

      {/* Post-Closure Claim Investigation & SuperAdmin Adjudication Modal */}
      <CenteredModal
        open={Boolean(activeClaim)}
        title={activeClaim ? `${t('execution:claims.modalTitle')} — ${activeClaim.claimCode}` : ''}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setActiveClaim(null)}
      >
        {activeClaim && (
          <div className="space-y-5">
            <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong dir="ltr" className="font-mono text-ink">{activeClaim.publicLoadNumber}</strong>
                <StatusBadge
                  tone="warning"
                  label={t(`execution:claims.statuses.${activeClaim.claimStatus}`, { defaultValue: activeClaim.claimStatus })}
                />
              </div>
              <p className="mt-1.5 text-ink-secondary">{activeClaim.claimSummary}</p>
            </div>

            {!['SettledViaSecurityDeposit', 'SettledManually', 'RejectedClosed'].includes(activeClaim.claimStatus) && (
              <>
                <form onSubmit={(e) => void handleInvestigate(e)} className="space-y-3 border-b border-line-subtle pb-4">
                  <h3 className="text-[13.5px] font-extrabold text-ink">{t('execution:claims.investigateSection')}</h3>
                  <textarea
                    required
                    minLength={5}
                    rows={2}
                    value={invNotes}
                    onChange={(e) => setInvNotes(e.target.value)}
                    placeholder={t('execution:claims.investigationNotes')}
                    className="w-full rounded-[10px] border border-line bg-canvas p-2.5 text-[13px] text-ink"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <select
                      value={liableParty}
                      onChange={(e) => setLiableParty(e.target.value)}
                      className="min-h-[38px] rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink"
                    >
                      {(['Provider', 'Owner', 'Shared', 'ForceMajeure', 'None'] as const).map((p) => (
                        <option key={p} value={p}>{t(`execution:claims.liableParties.${p}`)}</option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={busy}
                      className="min-h-[38px] cursor-pointer rounded-[10px] border border-primary bg-primary-soft px-4 text-[12.5px] font-bold text-primary-text"
                    >
                      {t('execution:claims.saveInvestigation')}
                    </button>
                  </div>
                </form>

                {isSuperAdmin && (
                  <form onSubmit={(e) => void handleDecide(e)} className="space-y-3">
                    <h3 className="text-[13.5px] font-extrabold text-ink">{t('execution:claims.decideSection')}</h3>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <select
                        value={outcomeStatus}
                        onChange={(e) => setOutcomeStatus(e.target.value)}
                        className="min-h-[38px] rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink"
                      >
                        {(['SettledViaSecurityDeposit', 'SettledManually', 'RejectedClosed'] as const).map((s) => (
                          <option key={s} value={s}>{t(`execution:claims.statuses.${s}`)}</option>
                        ))}
                      </select>
                      <select
                        value={settlementChannel}
                        onChange={(e) => setSettlementChannel(e.target.value)}
                        className="min-h-[38px] rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink"
                      >
                        {(['SecurityDepositDeduction', 'ManualSettlement', 'NoCompensation'] as const).map((ch) => (
                          <option key={ch} value={ch}>{t(`execution:claims.channels.${ch}`)}</option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      dir="ltr"
                      value={approvedAmount}
                      onChange={(e) => setApprovedAmount(e.target.value)}
                      placeholder={`${t('execution:claims.approvedAmount')} (${activeClaim.currencyCode})`}
                      className="min-h-[38px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] tabular-nums text-ink"
                    />
                    <textarea
                      required
                      minLength={10}
                      rows={2}
                      value={decisionNotes}
                      onChange={(e) => setDecisionNotes(e.target.value)}
                      placeholder={t('execution:claims.decisionNotes')}
                      className="w-full rounded-[10px] border border-line bg-canvas p-2.5 text-[13px] text-ink"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={busy}
                        className="min-h-[40px] cursor-pointer rounded-[10px] bg-primary px-5 text-[13px] font-extrabold text-on-accent"
                      >
                        {t('execution:claims.submitDecision')}
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </div>
        )}
      </CenteredModal>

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
