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
import { validateDisputeDecisionForm } from '../schemas/loadsMarketplaceValidation.ts';
import {
  formatDateTimeShort,
  formatMoney,
  type DisputeOutcomeType,
  type LoadDisputeDto,
  type MarketplaceFieldError,
} from '../types/loadsMarketplace.types.ts';

const OUTCOME_OPTIONS: readonly DisputeOutcomeType[] = [
  'NoFinancialImpact',
  'FullRefundToOwner',
  'FullReleaseToProvider',
  'SplitSettlement',
] as const;

/** Standalone full-width page for Dispute Cases (`/operations/loads-marketplace/disputes/:disputeId`). */
export function DisputeDetailPage() {
  const { disputeId = '' } = useParams<{ disputeId: string }>();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['loadsMarketplace', 'common']);
  const { currentStaff } = useAdminStore();
  const role = deriveAdminPortalRole(
    currentStaff.roles,
    currentStaff.departmentCode,
  );

  const [dispute, setDispute] = useState<LoadDisputeDto | null>(null);
  const [decimalsMap, setDecimalsMap] = useState<Record<string, number>>({
    YER: 0,
    SAR: 2,
    USD: 2,
  });
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const [recommendedOutcome, setRecommendedOutcome] =
    useState<DisputeOutcomeType>('SplitSettlement');
  const [recOwnerAmount, setRecOwnerAmount] = useState('');
  const [recProviderAmount, setRecProviderAmount] = useState('');
  const [investigationNotes, setInvestigationNotes] = useState('');

  const [finalOutcome, setFinalOutcome] = useState<DisputeOutcomeType>('FullRefundToOwner');
  const [finalOwnerAmount, setFinalOwnerAmount] = useState('');
  const [finalProviderAmount, setFinalProviderAmount] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');

  const [fieldError, setFieldError] = useState<MarketplaceFieldError | null>(null);
  const [confirmApproveSettlement, setConfirmApproveSettlement] = useState<boolean | null>(null);

  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const isSuperAdmin = role === 'SuperAdmin';
  const canInvestigate = role === 'Admin' || role === 'SuperAdmin';

  const loadDispute = async () => {
    if (!disputeId) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [rowsRes, curRes] = await Promise.allSettled([
        loadsMarketplaceApi.listDisputes(),
        currenciesApi.listPublicActiveCurrencies(),
      ]);
      if (curRes.status === 'fulfilled') {
        const next: Record<string, number> = { YER: 0, SAR: 2, USD: 2 };
        for (const c of curRes.value) next[c.currencyCode] = c.decimalPlaces;
        setDecimalsMap(next);
      }
      if (rowsRes.status === 'fulfilled') {
        const found = rowsRes.value.find((d) => d.disputeId === disputeId) ?? null;
        setDispute(found);
        if (found) {
          setRecommendedOutcome(found.recommendedOutcome ?? 'SplitSettlement');
          setRecOwnerAmount(found.recommendedOwnerAmount?.toString() ?? '');
          setRecProviderAmount(found.recommendedProviderAmount?.toString() ?? '');
          setInvestigationNotes(found.adminInvestigationNotes ?? '');
          setFinalOutcome(found.recommendedOutcome ?? 'FullRefundToOwner');
          setFinalOwnerAmount(found.recommendedOwnerAmount?.toString() ?? '');
          setFinalProviderAmount(found.recommendedProviderAmount?.toString() ?? '');
        }
        setNotFound(!found);
      } else {
        setDispute(null);
        setNotFound(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    if (!disputeId) {
      queueMicrotask(() => {
        if (controller.signal.aborted) return;
        setNotFound(true);
        setLoading(false);
      });
      return () => controller.abort();
    }

    Promise.allSettled([
      loadsMarketplaceApi.listDisputes(controller.signal),
      currenciesApi.listPublicActiveCurrencies(),
    ]).then(([rowsRes, curRes]) => {
      if (controller.signal.aborted) return;
      if (curRes.status === 'fulfilled') {
        const next: Record<string, number> = { YER: 0, SAR: 2, USD: 2 };
        for (const c of curRes.value) next[c.currencyCode] = c.decimalPlaces;
        setDecimalsMap(next);
      }
      if (rowsRes.status === 'fulfilled') {
        const found = rowsRes.value.find((d) => d.disputeId === disputeId) ?? null;
        setDispute(found);
        if (found) {
          setRecommendedOutcome(found.recommendedOutcome ?? 'SplitSettlement');
          setRecOwnerAmount(found.recommendedOwnerAmount?.toString() ?? '');
          setRecProviderAmount(found.recommendedProviderAmount?.toString() ?? '');
          setInvestigationNotes(found.adminInvestigationNotes ?? '');
          setFinalOutcome(found.recommendedOutcome ?? 'FullRefundToOwner');
          setFinalOwnerAmount(found.recommendedOwnerAmount?.toString() ?? '');
          setFinalProviderAmount(found.recommendedProviderAmount?.toString() ?? '');
        }
        setNotFound(!found);
      } else {
        setDispute(null);
        setNotFound(true);
      }
      setLoading(false);
    });

    return () => controller.abort();
  }, [disputeId]);

  const handleMutationError = (err: unknown) => {
    if (err instanceof CatalogApiError) {
      if (err.kind === 'conflict') {
        pushToast('error', t('loadsMarketplace:toasts.conflictReloaded'));
        void loadDispute();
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

  const handleRecommend = async () => {
    if (!dispute) return;
    const err = validateDisputeDecisionForm({
      outcome: recommendedOutcome,
      ownerAmount: recOwnerAmount,
      providerAmount: recProviderAmount,
      maxEscrowAmount: dispute.escrowTotalAmount,
      notes: investigationNotes,
      minNotesLength: 5,
    });
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    setBusy(true);
    setServerError(null);
    try {
      const updated = await loadsMarketplaceApi.recommendDisputeOutcome(dispute.disputeId, {
        concurrencyVersion: dispute.concurrencyVersion,
        investigationNotes,
        recommendedOutcome,
        recommendedOwnerAmount:
          recommendedOutcome === 'SplitSettlement' && recOwnerAmount.trim()
            ? Number(recOwnerAmount.trim())
            : undefined,
        recommendedProviderAmount:
          recommendedOutcome === 'SplitSettlement' && recProviderAmount.trim()
            ? Number(recProviderAmount.trim())
            : undefined,
      });
      setDispute(updated);
      pushToast('success', t('loadsMarketplace:toasts.recommendationSubmitted'));
    } catch (e) {
      handleMutationError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleRequestResolve = (approveSettlement: boolean) => {
    if (!dispute) return;
    const err = validateDisputeDecisionForm({
      outcome: approveSettlement ? finalOutcome : 'NoFinancialImpact',
      ownerAmount: finalOwnerAmount,
      providerAmount: finalProviderAmount,
      maxEscrowAmount: dispute.escrowTotalAmount,
      notes: resolutionNotes,
      minNotesLength: 10,
    });
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    setConfirmApproveSettlement(approveSettlement);
  };

  const executeResolution = async () => {
    if (!dispute || confirmApproveSettlement === null) return;
    const approveSettlement = confirmApproveSettlement;
    setConfirmApproveSettlement(null);
    setBusy(true);
    setServerError(null);
    try {
      const updated = await loadsMarketplaceApi.resolveDispute(dispute.disputeId, {
        concurrencyVersion: dispute.concurrencyVersion,
        approveSettlement,
        finalOutcome: approveSettlement ? finalOutcome : 'NoFinancialImpact',
        ownerRefundAmount:
          approveSettlement && finalOutcome === 'SplitSettlement' && finalOwnerAmount.trim()
            ? Number(finalOwnerAmount.trim())
            : undefined,
        providerReleaseAmount:
          approveSettlement && finalOutcome === 'SplitSettlement' && finalProviderAmount.trim()
            ? Number(finalProviderAmount.trim())
            : undefined,
        resolutionNotes,
      });
      setDispute(updated);
      setResolutionNotes('');
      pushToast(
        approveSettlement ? 'success' : 'info',
        t(
          approveSettlement
            ? 'loadsMarketplace:toasts.disputeSettled'
            : 'loadsMarketplace:toasts.disputeRejected',
        ),
      );
    } catch (e) {
      handleMutationError(e);
    } finally {
      setBusy(false);
    }
  };

  const isOpen = Boolean(
    dispute &&
      dispute.disputeStatus !== 'ResolvedWithSettlement' &&
      dispute.disputeStatus !== 'RejectedClosed',
  );

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.marketplace'),
        t('loadsMarketplace:tabs.disputes'),
        dispute ? dispute.disputeCode : t('loadsMarketplace:detail.disputePageBreadcrumb'),
      ]}
      allowedRoles={['SuperAdmin', 'Admin', 'FinanceAdmin']}
      syncVersionLabel={t('loadsMarketplace:syncLabel')}
    >
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/operations/loads-marketplace?tab=disputes')}
              className="btn-secondary inline-flex h-10 items-center gap-2 px-3.5 text-[13px]"
            >
              <AppIcon name="chevronRight" size="xs" className="ltr:rotate-180" />
              <span>{t('loadsMarketplace:detail.backToDisputes')}</span>
            </button>

            {dispute && (
              <>
                <h1 dir="ltr" className="font-mono text-[21px] font-bold text-ink">
                  {dispute.disputeCode}
                </h1>
                <StatusBadge
                  label={t(`loadsMarketplace:disputeStatuses.${dispute.disputeStatus}`)}
                  tone={
                    dispute.disputeStatus === 'ResolvedWithSettlement'
                      ? 'success'
                      : dispute.disputeStatus === 'OpenPendingAdminReview'
                        ? 'danger'
                        : 'warning'
                  }
                  showDot
                  pulseDot={dispute.disputeStatus === 'OpenPendingAdminReview'}
                />
                <StatusBadge
                  label={t(`loadsMarketplace:disputeCategories.${dispute.disputeCategory}`)}
                  tone="neutral"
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
            {dispute && (
              <Link
                to={`/operations/loads-marketplace/${encodeURIComponent(dispute.loadId)}`}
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

        {!loading && (notFound || !dispute) && (
          <EmptyState
            icon="alertTriangle"
            title={t('loadsMarketplace:detail.disputeNotFoundTitle')}
            description={t('loadsMarketplace:detail.disputeNotFoundDesc')}
            actionLabel={t('loadsMarketplace:detail.backToDisputes')}
            onAction={() => navigate('/operations/loads-marketplace?tab=disputes')}
          />
        )}

        {!loading && dispute && (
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

              {/* Claim & Evidence Summary */}
              <section className="admin-surface-card space-y-4 p-5">
                <div className="flex items-center gap-3">
                  <span className="icon-chip icon-chip--danger">
                    <AppIcon name="alertTriangle" size="sm" />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-bold text-ink">
                      {t('loadsMarketplace:detail.evidenceAndClaimTitle')}
                    </h2>
                    <p className="text-[12.5px] text-ink-muted">
                      <span dir="ltr" className="font-mono font-semibold">
                        {dispute.publicLoadNumber}
                      </span>{' '}
                      • {dispute.routeLabel}
                    </p>
                  </div>
                </div>

                <p className="rounded-[12px] border border-line-subtle bg-surface-subtle p-4 text-[13.5px] leading-relaxed text-ink-body">
                  {dispute.claimSummary}
                </p>

                {dispute.recommendedOutcome && (
                  <div className="rounded-[12px] border border-warning-border bg-warning-soft/50 p-4 space-y-1.5">
                    <p className="text-[12.5px] font-bold text-warning-strong">
                      {t('loadsMarketplace:detail.recommendationSummary')}:{' '}
                      {t(`loadsMarketplace:disputeOutcomes.${dispute.recommendedOutcome}`)}
                    </p>
                    {dispute.adminInvestigationNotes && (
                      <p className="text-[13px] text-ink-body">{dispute.adminInvestigationNotes}</p>
                    )}
                    {dispute.recommendedOutcome === 'SplitSettlement' && (
                      <p className="text-[12.5px] font-semibold text-ink-secondary">
                        {t('loadsMarketplace:actorRoles.ShipperOwner')}:{' '}
                        <span dir="ltr" className="inline-block tabular-nums">
                          {formatMoney(dispute.recommendedOwnerAmount ?? 0, decimalsMap, dispute.currencyCode)}
                        </span>{' '}
                        • {t('loadsMarketplace:actorRoles.TransportPartner')}:{' '}
                        <span dir="ltr" className="inline-block tabular-nums">
                          {formatMoney(dispute.recommendedProviderAmount ?? 0, decimalsMap, dispute.currencyCode)}
                        </span>
                      </p>
                    )}
                  </div>
                )}

                {dispute.resolutionNotes && (
                  <div className="rounded-[12px] border border-success-border bg-success-soft/45 p-4 space-y-1">
                    <p className="text-[12.5px] font-bold text-success-strong">
                      {t('loadsMarketplace:detail.finalDecisionSummary')}
                    </p>
                    <p className="text-[13px] text-ink-body">{dispute.resolutionNotes}</p>
                  </div>
                )}
              </section>

              {/* Admin Investigation & Recommendation */}
              {canInvestigate && isOpen && (
                <section className="admin-surface-card space-y-4 p-5">
                  <h2 className="text-[15px] font-bold text-ink">
                    {t('loadsMarketplace:drawer.adminRecommendationTitle')}
                  </h2>

                  <div>
                    <label
                      htmlFor="dispute-page-rec-outcome"
                      className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                    >
                      {t('loadsMarketplace:drawer.recommendedOutcomeLabel')}
                    </label>
                    <SearchableSelect
                      id="dispute-page-rec-outcome"
                      value={recommendedOutcome}
                      onValueChange={(value) => setRecommendedOutcome(value as DisputeOutcomeType)}
                      className="admin-input h-10 text-[13px]"
                    >
                      {OUTCOME_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {t(`loadsMarketplace:disputeOutcomes.${opt}`)}
                        </option>
                      ))}
                    </SearchableSelect>
                  </div>

                  {recommendedOutcome === 'SplitSettlement' && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="dispute-page-rec-owner"
                          className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                        >
                          {t('loadsMarketplace:drawer.ownerAmountLabel', {
                            currency: dispute.currencyCode,
                          })}
                        </label>
                        <input
                          id="dispute-page-rec-owner"
                          type="number"
                          min="0"
                          step="any"
                          value={recOwnerAmount}
                          onChange={(e) => {
                            setFieldError(null);
                            setRecOwnerAmount(e.target.value);
                          }}
                          className="admin-input h-10 text-[13px] tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="dispute-page-rec-provider"
                          className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                        >
                          {t('loadsMarketplace:drawer.providerAmountLabel', {
                            currency: dispute.currencyCode,
                          })}
                        </label>
                        <input
                          id="dispute-page-rec-provider"
                          type="number"
                          min="0"
                          step="any"
                          value={recProviderAmount}
                          onChange={(e) => {
                            setFieldError(null);
                            setRecProviderAmount(e.target.value);
                          }}
                          className="admin-input h-10 text-[13px] tabular-nums"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="dispute-page-inv-notes"
                      className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                    >
                      {t('loadsMarketplace:drawer.investigationNotesLabel')}
                    </label>
                    <textarea
                      id="dispute-page-inv-notes"
                      rows={3}
                      value={investigationNotes}
                      onChange={(e) => {
                        setFieldError(null);
                        setInvestigationNotes(e.target.value);
                      }}
                      className="admin-input py-2.5 text-[13px]"
                    />
                  </div>

                  {fieldError && !isSuperAdmin && (
                    <p className="text-[12px] font-semibold text-danger">
                      {t(fieldError.messageKey)}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRecommend()}
                    className="btn-secondary inline-flex h-10 items-center px-5 text-[13px]"
                  >
                    {t('loadsMarketplace:actions.submitRecommendation')}
                  </button>
                </section>
              )}

              {/* Self-execution Guard */}
              {isSuperAdmin && isOpen && dispute.isSelfOwnedDispute && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-warning-border bg-warning-soft p-4 text-[13px] font-semibold text-warning-strong"
                >
                  {t('loadsMarketplace:drawer.selfExecutionBlocked')}
                </div>
              )}

              {/* Sovereign Settlement (SuperAdmin ONLY) */}
              {isSuperAdmin && isOpen && !dispute.isSelfOwnedDispute && (
                <section className="admin-surface-card space-y-4 p-5">
                  <div className="flex items-center gap-2 text-[14px] font-bold text-copper-text">
                    <AppIcon name="shieldCheck" size="sm" />
                    <span>{t('loadsMarketplace:drawer.sovereignSettlementTitle')}</span>
                  </div>

                  <div>
                    <label
                      htmlFor="dispute-page-final-outcome"
                      className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                    >
                      {t('loadsMarketplace:drawer.finalOutcomeLabel')}
                    </label>
                    <SearchableSelect
                      id="dispute-page-final-outcome"
                      value={finalOutcome}
                      onValueChange={(value) => setFinalOutcome(value as DisputeOutcomeType)}
                      className="admin-input h-10 text-[13px]"
                    >
                      {OUTCOME_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {t(`loadsMarketplace:disputeOutcomes.${opt}`)}
                        </option>
                      ))}
                    </SearchableSelect>
                  </div>

                  {finalOutcome === 'SplitSettlement' && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="dispute-page-final-owner"
                          className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                        >
                          {t('loadsMarketplace:drawer.ownerAmountLabel', {
                            currency: dispute.currencyCode,
                          })}
                        </label>
                        <input
                          id="dispute-page-final-owner"
                          type="number"
                          min="0"
                          step="any"
                          value={finalOwnerAmount}
                          onChange={(e) => {
                            setFieldError(null);
                            setFinalOwnerAmount(e.target.value);
                          }}
                          className="admin-input h-10 text-[13px] tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="dispute-page-final-provider"
                          className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                        >
                          {t('loadsMarketplace:drawer.providerAmountLabel', {
                            currency: dispute.currencyCode,
                          })}
                        </label>
                        <input
                          id="dispute-page-final-provider"
                          type="number"
                          min="0"
                          step="any"
                          value={finalProviderAmount}
                          onChange={(e) => {
                            setFieldError(null);
                            setFinalProviderAmount(e.target.value);
                          }}
                          className="admin-input h-10 text-[13px] tabular-nums"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="dispute-page-resolution-notes"
                      className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                    >
                      {t('loadsMarketplace:drawer.resolutionNotesLabel')}
                    </label>
                    <textarea
                      id="dispute-page-resolution-notes"
                      rows={3}
                      value={resolutionNotes}
                      onChange={(e) => {
                        setFieldError(null);
                        setResolutionNotes(e.target.value);
                      }}
                      className="admin-input py-2.5 text-[13px]"
                    />
                  </div>

                  {fieldError && (
                    <p className="text-[12px] font-semibold text-danger">
                      {t(fieldError.messageKey)}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRequestResolve(true)}
                      className="btn-primary inline-flex h-11 items-center px-6 text-[13px]"
                    >
                      {t('loadsMarketplace:actions.executeSettlement')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRequestResolve(false)}
                      className="btn-danger-soft inline-flex h-11 items-center px-6 text-[13px]"
                    >
                      {t('loadsMarketplace:actions.rejectDispute')}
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
                <p dir="ltr" className="text-[24px] font-extrabold text-danger-strong tabular-nums">
                  {formatMoney(dispute.escrowTotalAmount, decimalsMap, dispute.currencyCode)}
                </p>
                <p className="text-[12px] text-ink-muted">
                  {t('loadsMarketplace:detail.escrowProtectedNote')}
                </p>
              </section>

              <section className="admin-surface-card space-y-3 p-5">
                <h2 className="text-[14.5px] font-bold text-ink">
                  {t('loadsMarketplace:detail.disputePartiesTitle')}
                </h2>
                <div className="space-y-2.5 text-[13px]">
                  <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
                    <span className="block text-[11.5px] font-semibold text-ink-muted">
                      {t('loadsMarketplace:detail.raisedBy')}
                    </span>
                    <span className="font-bold text-ink">
                      {dispute.raisedByDisplayName ||
                        t(`loadsMarketplace:actorRoles.${dispute.raisedByRole}`, {
                          defaultValue: dispute.raisedByRole,
                        })}
                    </span>
                  </div>
                  <div className="rounded-[10px] border border-line-subtle bg-surface-subtle p-3">
                    <span className="block text-[11.5px] font-semibold text-ink-muted">
                      {t('loadsMarketplace:detail.againstParty')}
                    </span>
                    <span className="font-bold text-ink">
                      {dispute.againstDisplayName ||
                        t(
                          dispute.raisedByRole === 'LoadOwner'
                            ? 'loadsMarketplace:actorRoles.WinningProvider'
                            : 'loadsMarketplace:actorRoles.LoadOwner',
                        )}
                    </span>
                  </div>
                </div>

                <Link
                  to={`/operations/loads-marketplace/${encodeURIComponent(dispute.loadId)}?tab=media`}
                  className="btn-secondary flex h-10 w-full items-center justify-center gap-2 text-[12.5px]"
                >
                  <AppIcon name="eye" size="xs" />
                  <span>{t('loadsMarketplace:detail.tabs.media')}</span>
                </Link>

                <div className="space-y-1.5 border-t border-line-subtle pt-3 text-[12px] text-ink-muted">
                  <div className="flex justify-between gap-2">
                    <span>{t('loadsMarketplace:detail.createdAt')}</span>
                    <span dir="ltr" className="tabular-nums">
                      {formatDateTimeShort(dispute.createdAtUtc, i18n.language)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>{t('loadsMarketplace:detail.updatedAt')}</span>
                    <span dir="ltr" className="tabular-nums">
                      {formatDateTimeShort(dispute.updatedAtUtc, i18n.language)}
                    </span>
                  </div>
                </div>
              </section>
            </aside>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmApproveSettlement !== null}
        tone={confirmApproveSettlement ? 'warning' : 'danger'}
        title={t('loadsMarketplace:actions.confirmSettlementTitle')}
        description={t('loadsMarketplace:actions.confirmSettlementDesc')}
        confirmLabel={t('loadsMarketplace:actions.confirmExecute')}
        cancelLabel={t('loadsMarketplace:actions.cancel')}
        busy={busy}
        onConfirm={() => void executeResolution()}
        onCancel={() => setConfirmApproveSettlement(null)}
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
