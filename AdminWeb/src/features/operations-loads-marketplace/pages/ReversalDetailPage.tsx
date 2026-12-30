import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import {
  deriveAdminPortalRole,
  useAdminStore,
} from '../../../shared/admin/adminStore.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { currenciesApi } from '../../currencies-pricing/index.ts';
import { loadsMarketplaceApi } from '../api/loadsMarketplaceApi.ts';
import {
  validateAdminReason,
  validateReversalDecisionForm,
} from '../schemas/loadsMarketplaceValidation.ts';
import {
  formatDateTimeShort,
  formatMoney,
  type LoadReversalRequestDto,
  type MarketplaceFieldError,
  type PostReversalLoadOutcome,
  type ReversalFinancialDecisionType,
} from '../types/loadsMarketplace.types.ts';

const FINANCIAL_DECISION_OPTIONS: readonly ReversalFinancialDecisionType[] = [
  'NoFinancialImpact',
  'FullRefundToOwner',
  'PartialCompensationToProvider',
  'PenaltyAppliedToRequester',
  'CommissionProtectionApplied',
] as const;

/** Standalone full-width page for Award Reversal Requests (`/operations/loads-marketplace/reversals/:reversalId`). */
export function ReversalDetailPage() {
  const { reversalId = '' } = useParams<{ reversalId: string }>();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['loadsMarketplace', 'common']);
  const { currentStaff } = useAdminStore();
  const role = deriveAdminPortalRole(
    currentStaff.roles,
    currentStaff.departmentCode,
  );

  const [request, setRequest] = useState<LoadReversalRequestDto | null>(null);
  const [decimalsMap, setDecimalsMap] = useState<Record<string, number>>({
    YER: 0,
    SAR: 2,
    USD: 2,
  });
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [triageNotes, setTriageNotes] = useState('');
  const [financialDecisionType, setFinancialDecisionType] =
    useState<ReversalFinancialDecisionType>('FullRefundToOwner');
  const [compensationAmount, setCompensationAmount] = useState('');
  const [cancellationFeeAmount, setCancellationFeeAmount] = useState('');
  const [postOutcome, setPostOutcome] = useState<PostReversalLoadOutcome | ''>(
    'EligibleForRepublish',
  );
  const [decisionNotes, setDecisionNotes] = useState('');
  const [fieldError, setFieldError] = useState<MarketplaceFieldError | null>(null);
  const [confirmApprove, setConfirmApprove] = useState<boolean | null>(null);

  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const isSuperAdmin = role === 'SuperAdmin';
  const canTriage = role === 'Admin' || role === 'SuperAdmin';

  const loadReversal = async () => {
    if (!reversalId) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [rowsRes, curRes] = await Promise.allSettled([
        loadsMarketplaceApi.listReversalRequests(),
        currenciesApi.listPublicActiveCurrencies(),
      ]);
      if (curRes.status === 'fulfilled') {
        const next: Record<string, number> = { YER: 0, SAR: 2, USD: 2 };
        for (const c of curRes.value) next[c.currencyCode] = c.decimalPlaces;
        setDecimalsMap(next);
      }
      if (rowsRes.status === 'fulfilled') {
        const found = rowsRes.value.find((r) => r.reversalRequestId === reversalId) ?? null;
        setRequest(found);
        setTriageNotes(found?.adminTriageNotes ?? '');
        setNotFound(!found);
      } else {
        setRequest(null);
        setNotFound(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    if (!reversalId) {
      queueMicrotask(() => {
        if (controller.signal.aborted) return;
        setNotFound(true);
        setLoading(false);
      });
      return () => controller.abort();
    }

    Promise.allSettled([
      loadsMarketplaceApi.listReversalRequests(controller.signal),
      currenciesApi.listPublicActiveCurrencies(),
    ]).then(([rowsRes, curRes]) => {
      if (controller.signal.aborted) return;
      if (curRes.status === 'fulfilled') {
        const next: Record<string, number> = { YER: 0, SAR: 2, USD: 2 };
        for (const c of curRes.value) next[c.currencyCode] = c.decimalPlaces;
        setDecimalsMap(next);
      }
      if (rowsRes.status === 'fulfilled') {
        const found = rowsRes.value.find((r) => r.reversalRequestId === reversalId) ?? null;
        setRequest(found);
        setTriageNotes(found?.adminTriageNotes ?? '');
        setNotFound(!found);
      } else {
        setRequest(null);
        setNotFound(true);
      }
      setLoading(false);
    });

    return () => controller.abort();
  }, [reversalId]);

  const handleMutationError = (err: unknown) => {
    if (err instanceof CatalogApiError) {
      if (err.kind === 'conflict') {
        pushToast('error', t('loadsMarketplace:toasts.conflictReloaded'));
        void loadReversal();
        return;
      }
      if (err.kind === 'forbidden') {
        setServerError(t('common:errors.http.forbidden'));
        return;
      }
      if (err.kind === 'validation' && err.message) {
        setServerError(err.message);
        return;
      }
    }
    setServerError(t('common:errors.unknown'));
  };

  const handleSaveTriage = async () => {
    if (!request) return;
    const err = validateAdminReason('triageNotes', triageNotes, 5);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    setBusy(true);
    setServerError(null);
    try {
      const updated = await loadsMarketplaceApi.triageReversalRequest(
        request.reversalRequestId,
        { requestVersion: request.requestVersion, triageNotes },
      );
      setRequest(updated);
      pushToast('success', t('loadsMarketplace:toasts.triageSaved'));
    } catch (e) {
      handleMutationError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleRequestDecision = (approve: boolean) => {
    if (!request) return;
    const err = validateReversalDecisionForm({
      approve,
      financialDecisionType,
      compensationAmount,
      cancellationFeeAmount,
      postReversalLoadOutcome: postOutcome,
      decisionNotes,
      maxEscrowAmount: request.escrowTotalAmount,
    });
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    setConfirmApprove(approve);
  };

  const handleConfirmDecision = async () => {
    if (!request || confirmApprove === null) return;
    const approve = confirmApprove;
    setConfirmApprove(null);
    setBusy(true);
    setServerError(null);
    try {
      const comp = compensationAmount.trim() ? Number(compensationAmount.trim()) : undefined;
      const fee = cancellationFeeAmount.trim() ? Number(cancellationFeeAmount.trim()) : undefined;
      const updated = await loadsMarketplaceApi.decideReversalRequest(
        request.reversalRequestId,
        {
          requestVersion: request.requestVersion,
          approve,
          decisionNotes,
          ...(approve
            ? {
                financialDecisionType,
                compensationAmount: comp,
                cancellationFeeAmount: fee,
                postReversalLoadOutcome: postOutcome || 'CancelledPermanently',
              }
            : {}),
        },
      );
      setRequest(updated);
      setDecisionNotes('');
      pushToast(
        approve ? 'info' : 'success',
        t(approve ? 'loadsMarketplace:toasts.reversalApproved' : 'loadsMarketplace:toasts.reversalRejected'),
      );
    } catch (e) {
      handleMutationError(e);
    } finally {
      setBusy(false);
    }
  };

  const isOpenRequest = Boolean(
    request &&
      request.requestStatus !== 'ApprovedCancelledBySuperAdmin' &&
      request.requestStatus !== 'RejectedBySuperAdmin',
  );

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.marketplace'),
        t('loadsMarketplace:tabs.reversals'),
        request ? request.publicLoadNumber : t('loadsMarketplace:detail.reversalPageBreadcrumb'),
      ]}
      allowedRoles={['SuperAdmin', 'Admin', 'FinanceAdmin']}
      syncVersionLabel={t('loadsMarketplace:syncLabel')}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/operations/loads-marketplace?tab=reversals')}
              className="btn-secondary inline-flex h-10 items-center gap-2 px-3.5 text-[13px]"
            >
              <AppIcon name="chevronRight" size="xs" className="ltr:rotate-180" />
              <span>{t('loadsMarketplace:detail.backToReversals')}</span>
            </button>

            {request && (
              <>
                <h1 className="text-[20px] font-bold text-ink">
                  {t('loadsMarketplace:drawer.reversalTitle')} —{' '}
                  <span dir="ltr" className="font-mono">
                    {request.publicLoadNumber}
                  </span>
                </h1>
                <StatusBadge
                  label={t(`loadsMarketplace:reversalStatuses.${request.requestStatus}`)}
                  tone={
                    request.requestStatus === 'ApprovedCancelledBySuperAdmin'
                      ? 'success'
                      : request.requestStatus === 'DisputedToAdmin'
                        ? 'danger'
                        : 'warning'
                  }
                  showDot
                  pulseDot={isOpenRequest}
                />
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-border bg-gold-soft px-3 py-1 text-[11.5px] font-bold text-gold-strong">
                <AppIcon name="shieldCheck" size="xs" />
                <span>{t('loadsMarketplace:badges.sovereignControl')}</span>
              </span>
            )}
            {request && (
              <Link
                to={`/operations/loads-marketplace/${encodeURIComponent(request.loadId)}`}
                className="btn-obsidian-soft inline-flex h-10 items-center gap-2 px-4 text-[13px]"
              >
                <AppIcon name="maximize" size="xs" />
                <span>{t('loadsMarketplace:actions.openFullFile')}</span>
              </Link>
            )}
          </div>
        </div>

        {loading && (
          <div className="admin-surface-card space-y-4 p-6">
            <div className="h-12 w-full animate-pulse rounded-[12px] bg-canvas" />
            <div className="h-64 w-full animate-pulse rounded-[12px] bg-canvas" />
          </div>
        )}

        {!loading && (notFound || !request) && (
          <EmptyState
            icon="refresh"
            title={t('loadsMarketplace:detail.reversalNotFoundTitle')}
            description={t('loadsMarketplace:detail.reversalNotFoundDesc')}
            actionLabel={t('loadsMarketplace:detail.backToReversals')}
            onAction={() => navigate('/operations/loads-marketplace?tab=reversals')}
          />
        )}

        {!loading && request && (
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="space-y-6 xl:col-span-8">
              {serverError && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-danger-border bg-danger-soft px-4 py-3 text-[13px] font-semibold text-danger-strong"
                >
                  {serverError}
                </div>
              )}

              {/* Claim & Reason */}
              <section className="admin-surface-card space-y-4 p-5">
                <div className="flex items-center gap-3">
                  <span className="icon-chip icon-chip--warning">
                    <AppIcon name="refresh" size="sm" />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-bold text-ink">
                      {t('loadsMarketplace:detail.evidenceAndClaimTitle')}
                    </h2>
                    <p className="text-[12.5px] text-ink-muted">{request.routeLabel}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <StatusBadge
                    label={
                      request.isWithinFreeReversalWindow
                        ? t('loadsMarketplace:badges.withinFreeWindow')
                        : t('loadsMarketplace:badges.afterFreeWindow', {
                            rate: Math.round((request.suggestedCompensationRateSnapshot ?? 0) * 100),
                          })
                    }
                    tone={request.isWithinFreeReversalWindow ? 'success' : 'warning'}
                  />
                  {request.reasonCode && (
                    <span className="rounded-full border border-line-subtle bg-canvas px-2.5 py-0.5 text-[11.5px] font-semibold text-ink-secondary">
                      {t(`loadsMarketplace:reasonCodes.${request.reasonCode}`, {
                        defaultValue: request.reasonCode,
                      })}
                    </span>
                  )}
                </div>

                <p className="rounded-[12px] border border-line-subtle bg-surface-subtle p-4 text-[13.5px] leading-relaxed text-ink-body">
                  {request.reasonDetails}
                </p>

                {request.counterpartyResponseNotes && (
                  <div className="rounded-[12px] border border-info-border bg-info-soft/45 p-4 space-y-1">
                    <p className="text-[12px] font-bold text-info-strong">
                      {t('loadsMarketplace:detail.counterpartyResponse')}
                    </p>
                    <p className="text-[13px] text-ink-body">{request.counterpartyResponseNotes}</p>
                  </div>
                )}

                {request.adminTriageNotes && !isOpenRequest && (
                  <div className="rounded-[12px] border border-line-subtle bg-canvas p-4 space-y-1">
                    <p className="text-[12px] font-bold text-ink-secondary">
                      {t('loadsMarketplace:detail.triageSummary')}
                    </p>
                    <p className="text-[13px] text-ink-body">{request.adminTriageNotes}</p>
                  </div>
                )}

                {request.adminDecisionNotes && (
                  <div className="rounded-[12px] border border-success-border bg-success-soft/45 p-4 space-y-1">
                    <p className="text-[12px] font-bold text-success-strong">
                      {t('loadsMarketplace:detail.finalDecisionSummary')}
                    </p>
                    <p className="text-[13px] text-ink-body">{request.adminDecisionNotes}</p>
                  </div>
                )}
              </section>

              {/* Admin Triage Section */}
              {canTriage && isOpenRequest && (
                <section className="admin-surface-card space-y-3 p-5">
                  <h2 className="text-[15px] font-bold text-ink">
                    {t('loadsMarketplace:drawer.triageSectionTitle')}
                  </h2>
                  <label
                    htmlFor="reversal-page-triage"
                    className="block text-[12.5px] font-semibold text-ink-secondary"
                  >
                    {t('loadsMarketplace:drawer.triageNotesLabel')}
                  </label>
                  <textarea
                    id="reversal-page-triage"
                    rows={3}
                    value={triageNotes}
                    onChange={(e) => {
                      setFieldError(null);
                      setTriageNotes(e.target.value);
                    }}
                    className="admin-input py-2.5 text-[13px]"
                  />
                  {fieldError?.field === 'triageNotes' && (
                    <p className="text-[12px] font-semibold text-danger">
                      {t(fieldError.messageKey)}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSaveTriage()}
                    className="btn-secondary inline-flex h-10 items-center px-5 text-[13px]"
                  >
                    {t('loadsMarketplace:actions.saveTriage')}
                  </button>
                </section>
              )}

              {/* Self-execution Guard */}
              {isSuperAdmin && isOpenRequest && request.isSelfOwnedRequest && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-warning-border bg-warning-soft p-4 text-[13px] font-semibold text-warning-strong"
                >
                  {t('loadsMarketplace:drawer.selfExecutionBlocked')}
                </div>
              )}

              {/* Sovereign Decision Panel (SuperAdmin ONLY) */}
              {isSuperAdmin && isOpenRequest && !request.isSelfOwnedRequest && (
                <section className="admin-surface-card space-y-4 p-5">
                  <div className="flex items-center gap-2 text-[14px] font-bold text-copper-text">
                    <AppIcon name="shieldCheck" size="sm" />
                    <span>{t('loadsMarketplace:drawer.sovereignReversalTitle')}</span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label
                        htmlFor="reversal-page-fin-decision"
                        className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                      >
                        {t('loadsMarketplace:drawer.financialDecisionLabel')}
                      </label>
                      <SearchableSelect
                        id="reversal-page-fin-decision"
                        value={financialDecisionType}
                        onValueChange={(value) => {
                          const next = value as ReversalFinancialDecisionType;
                          setFinancialDecisionType(next);
                          if (next === 'FullRefundToOwner') {
                            setCompensationAmount('');
                            setCancellationFeeAmount('');
                          }
                        }}
                        className="admin-input h-10 text-[13px]"
                      >
                        {FINANCIAL_DECISION_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {t(`loadsMarketplace:financialDecisions.${opt}`)}
                          </option>
                        ))}
                      </SearchableSelect>
                    </div>

                    <div>
                      <label
                        htmlFor="reversal-page-post-outcome"
                        className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                      >
                        {t('loadsMarketplace:drawer.postOutcomeLabel')}
                      </label>
                      <SearchableSelect
                        id="reversal-page-post-outcome"
                        value={postOutcome}
                        onValueChange={(value) =>
                          setPostOutcome(value as PostReversalLoadOutcome | '')
                        }
                        className="admin-input h-10 text-[13px]"
                      >
                        <option value="EligibleForRepublish">
                          {t('loadsMarketplace:postOutcomes.EligibleForRepublish')}
                        </option>
                        <option value="CancelledPermanently">
                          {t('loadsMarketplace:postOutcomes.CancelledPermanently')}
                        </option>
                      </SearchableSelect>
                    </div>

                    <div>
                      <label
                        htmlFor="reversal-page-comp-amount"
                        className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                      >
                        {t('loadsMarketplace:drawer.compensationLabel', {
                          currency: request.currencyCode,
                        })}
                      </label>
                      <input
                        id="reversal-page-comp-amount"
                        type="number"
                        min="0"
                        max={request.escrowTotalAmount}
                        step="any"
                        disabled={financialDecisionType === 'FullRefundToOwner'}
                        value={compensationAmount}
                        onChange={(e) => {
                          setFieldError(null);
                          setCompensationAmount(e.target.value);
                        }}
                        className="admin-input h-10 text-[13px] tabular-nums disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reversal-page-fee-amount"
                        className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                      >
                        {t('loadsMarketplace:drawer.cancellationFeeLabel', {
                          currency: request.currencyCode,
                        })}
                      </label>
                      <input
                        id="reversal-page-fee-amount"
                        type="number"
                        min="0"
                        max={request.escrowTotalAmount}
                        step="any"
                        disabled={financialDecisionType === 'FullRefundToOwner'}
                        value={cancellationFeeAmount}
                        onChange={(e) => {
                          setFieldError(null);
                          setCancellationFeeAmount(e.target.value);
                        }}
                        className="admin-input h-10 text-[13px] tabular-nums disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reversal-page-decision-notes"
                      className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                    >
                      {t('loadsMarketplace:drawer.decisionNotesLabel')}
                    </label>
                    <textarea
                      id="reversal-page-decision-notes"
                      rows={3}
                      value={decisionNotes}
                      onChange={(e) => {
                        setFieldError(null);
                        setDecisionNotes(e.target.value);
                      }}
                      className="admin-input py-2.5 text-[13px]"
                    />
                  </div>

                  {fieldError && fieldError.field !== 'triageNotes' && (
                    <p className="text-[12px] font-semibold text-danger">
                      {t(fieldError.messageKey)}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRequestDecision(true)}
                      className="btn-primary inline-flex h-11 items-center px-6 text-[13px]"
                    >
                      {t('loadsMarketplace:actions.approveReversal')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRequestDecision(false)}
                      className="btn-danger-soft inline-flex h-11 items-center px-6 text-[13px]"
                    >
                      {t('loadsMarketplace:actions.rejectReversal')}
                    </button>
                  </div>
                </section>
              )}
            </div>

            {/* Sticky Side Summary */}
            <aside className="space-y-6 xl:col-span-4">
              <section className="admin-surface-card space-y-3 p-5">
                <span className="text-[12px] font-bold text-ink-muted">
                  {t('loadsMarketplace:drawer.escrowProtected')}
                </span>
                <p dir="ltr" className="text-[24px] font-extrabold text-success-strong tabular-nums">
                  {formatMoney(request.escrowTotalAmount, decimalsMap, request.currencyCode)}
                </p>
                <p className="text-[12px] text-ink-muted">
                  {t('loadsMarketplace:detail.escrowProtectedNote')}
                </p>
                <div className="flex justify-between border-t border-line-subtle pt-3 text-[12.5px]">
                  <span className="text-ink-muted">{t('loadsMarketplace:detail.agreedFreight')}</span>
                  <span dir="ltr" className="font-bold text-ink tabular-nums">
                    {formatMoney(request.agreedFreightAmount, decimalsMap, request.currencyCode)}
                  </span>
                </div>
              </section>

              <section className="admin-surface-card space-y-3 p-5">
                <h2 className="text-[14.5px] font-bold text-ink">
                  {t('loadsMarketplace:detail.reversalPartiesTitle')}
                </h2>
                <div className="space-y-2.5 text-[13px]">
                  <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
                    <span className="block text-[11.5px] font-semibold text-ink-muted">
                      {t('loadsMarketplace:drawer.requesterSide')}
                    </span>
                    <span className="font-bold text-ink">
                      {request.requestedByDisplayName ||
                        t(`loadsMarketplace:actorRoles.${request.requestedByRole}`, {
                          defaultValue: request.requestedByRole,
                        })}
                    </span>
                  </div>
                  <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
                    <span className="block text-[11.5px] font-semibold text-ink-muted">
                      {t('loadsMarketplace:drawer.counterpartySide')}
                    </span>
                    <span className="font-bold text-ink">
                      {request.counterpartyDisplayName ||
                        t(
                          request.requestedByRole === 'LoadOwner'
                            ? 'loadsMarketplace:actorRoles.WinningProvider'
                            : 'loadsMarketplace:actorRoles.LoadOwner',
                        )}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 border-t border-line-subtle pt-3 text-[12px] text-ink-muted">
                  <div className="flex justify-between gap-2">
                    <span>{t('loadsMarketplace:detail.responseDeadline')}</span>
                    <span dir="ltr" className="tabular-nums">
                      {formatDateTimeShort(request.responseDeadlineUtc, i18n.language)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>{t('loadsMarketplace:detail.createdAt')}</span>
                    <span dir="ltr" className="tabular-nums">
                      {formatDateTimeShort(request.createdAtUtc, i18n.language)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>{t('loadsMarketplace:detail.updatedAt')}</span>
                    <span dir="ltr" className="tabular-nums">
                      {formatDateTimeShort(request.updatedAtUtc, i18n.language)}
                    </span>
                  </div>
                </div>
              </section>
            </aside>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmApprove !== null}
        tone={confirmApprove ? 'warning' : 'danger'}
        title={t('loadsMarketplace:actions.confirmReversalTitle')}
        description={t('loadsMarketplace:actions.confirmReversalDesc')}
        confirmLabel={t('loadsMarketplace:actions.confirmExecute')}
        cancelLabel={t('loadsMarketplace:actions.cancel')}
        busy={busy}
        onConfirm={() => void handleConfirmDecision()}
        onCancel={() => setConfirmApprove(null)}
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
