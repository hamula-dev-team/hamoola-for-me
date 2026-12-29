import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { validateDisputeDecisionForm } from '../schemas/loadsMarketplaceValidation.ts';
import {
  formatMoney,
  type DisputeOutcomeType,
  type LoadDisputeDto,
  type MarketplaceFieldError,
} from '../types/loadsMarketplace.types.ts';

export interface DisputeInspectDrawerProps {
  dispute: LoadDisputeDto | null;
  role: 'SuperAdmin' | 'Admin' | 'FinanceAdmin';
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onSubmitRecommendation: (
    dispute: LoadDisputeDto,
    payload: {
      investigationNotes: string;
      recommendedOutcome: DisputeOutcomeType;
      recommendedOwnerAmount?: number;
      recommendedProviderAmount?: number;
    },
  ) => void;
  onResolveDispute: (
    dispute: LoadDisputeDto,
    payload: {
      approveSettlement: boolean;
      finalOutcome: DisputeOutcomeType;
      ownerRefundAmount?: number;
      providerReleaseAmount?: number;
      resolutionNotes: string;
    },
  ) => void;
  onClose: () => void;
}

const OUTCOME_OPTIONS: readonly DisputeOutcomeType[] = [
  'NoFinancialImpact',
  'FullRefundToOwner',
  'FullReleaseToProvider',
  'SplitSettlement',
] as const;

export function DisputeInspectDrawer({
  dispute,
  role,
  decimalsMap,
  busy,
  serverError,
  onSubmitRecommendation,
  onResolveDispute,
  onClose,
}: DisputeInspectDrawerProps) {
  const { t } = useTranslation(['loadsMarketplace', 'common']);

  const [recommendedOutcome, setRecommendedOutcome] =
    useState<DisputeOutcomeType>(
      dispute?.recommendedOutcome ?? 'SplitSettlement',
    );
  const [recOwnerAmount, setRecOwnerAmount] = useState(
    dispute?.recommendedOwnerAmount?.toString() ?? '',
  );
  const [recProviderAmount, setRecProviderAmount] = useState(
    dispute?.recommendedProviderAmount?.toString() ?? '',
  );
  const [investigationNotes, setInvestigationNotes] = useState(
    dispute?.adminInvestigationNotes ?? '',
  );

  const [finalOutcome, setFinalOutcome] = useState<DisputeOutcomeType>(
    dispute?.recommendedOutcome ?? 'FullRefundToOwner',
  );
  const [finalOwnerAmount, setFinalOwnerAmount] = useState(
    dispute?.recommendedOwnerAmount?.toString() ?? '',
  );
  const [finalProviderAmount, setFinalProviderAmount] = useState(
    dispute?.recommendedProviderAmount?.toString() ?? '',
  );
  const [resolutionNotes, setResolutionNotes] = useState('');

  const [fieldError, setFieldError] = useState<MarketplaceFieldError | null>(
    null,
  );
  const [confirmApproveSettlement, setConfirmApproveSettlement] = useState<
    boolean | null
  >(null);

  const isSuperAdmin = role === 'SuperAdmin';
  const canInvestigate = role === 'Admin' || role === 'SuperAdmin';
  const isOpen = Boolean(
    dispute &&
      dispute.disputeStatus !== 'ResolvedWithSettlement' &&
      dispute.disputeStatus !== 'RejectedClosed',
  );

  const handleRecommend = () => {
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
    onSubmitRecommendation(dispute, {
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

  const executeResolution = () => {
    if (!dispute || confirmApproveSettlement === null) return;
    onResolveDispute(dispute, {
      approveSettlement: confirmApproveSettlement,
      finalOutcome: confirmApproveSettlement
        ? finalOutcome
        : 'NoFinancialImpact',
      ownerRefundAmount:
        confirmApproveSettlement &&
        finalOutcome === 'SplitSettlement' &&
        finalOwnerAmount.trim()
          ? Number(finalOwnerAmount.trim())
          : undefined,
      providerReleaseAmount:
        confirmApproveSettlement &&
        finalOutcome === 'SplitSettlement' &&
        finalProviderAmount.trim()
          ? Number(finalProviderAmount.trim())
          : undefined,
      resolutionNotes,
    });
    setConfirmApproveSettlement(null);
  };

  return (
    <>
      <SlideOverDrawer
        open={Boolean(dispute)}
        title={
          dispute
            ? t('loadsMarketplace:drawer.disputeTitle', {
                code: dispute.disputeCode,
              })
            : ''
        }
        subtitle={
          dispute
            ? `\u2066${dispute.publicLoadNumber}\u2069 • ${dispute.routeLabel}`
            : ''
        }
        closeAriaLabel={t('loadsMarketplace:drawer.closeAria')}
        onClose={onClose}
        footer={
          dispute ? (
            <Link
              to={`/operations/loads-marketplace/${encodeURIComponent(dispute.loadId)}`}
              onClick={onClose}
              className="btn-secondary flex h-10 w-full items-center justify-center gap-2 text-[13px]"
            >
              <AppIcon name="maximize" size="xs" />
              <span>{t('loadsMarketplace:actions.openFullFile')}</span>
            </Link>
          ) : undefined
        }
      >
        {dispute && (
          <div className="space-y-4">
            {serverError && (
              <div
                role="alert"
                className="rounded-[12px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
              >
                {serverError}
              </div>
            )}

            {/* Case Summary */}
            <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge
                  label={t(
                    `loadsMarketplace:disputeStatuses.${dispute.disputeStatus}`,
                  )}
                  tone={
                    dispute.disputeStatus === 'ResolvedWithSettlement'
                      ? 'success'
                      : dispute.disputeStatus === 'OpenPendingAdminReview'
                        ? 'danger'
                        : 'warning'
                  }
                  showDot
                />
                <span dir="ltr" className="font-bold text-ink tabular-nums">
                  {formatMoney(
                    dispute.escrowTotalAmount,
                    decimalsMap,
                    dispute.currencyCode,
                  )}
                </span>
              </div>
              <div className="text-[12.5px] font-semibold text-ink-secondary">
                {t(
                  `loadsMarketplace:disputeCategories.${dispute.disputeCategory}`,
                )}{' '}
                •{' '}
                {dispute.raisedByDisplayName ||
                  t(`loadsMarketplace:actorRoles.${dispute.raisedByRole}`, {
                    defaultValue: dispute.raisedByRole,
                  })}
              </div>
              <p className="rounded-[10px] border border-line-subtle bg-surface p-2.5 text-[12.5px] text-ink-body">
                {dispute.claimSummary}
              </p>
            </div>

            {/* Admin Investigation & Non-Binding Recommendation (Admin & SuperAdmin) */}
            {canInvestigate && isOpen && (
              <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface p-4">
                <h3 className="text-[13.5px] font-bold text-ink">
                  {t('loadsMarketplace:drawer.adminRecommendationTitle')}
                </h3>

                <div>
                  <label
                    htmlFor="dispute-rec-outcome"
                    className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                  >
                    {t('loadsMarketplace:drawer.recommendedOutcomeLabel')}
                  </label>
                  <SearchableSelect
                    id="dispute-rec-outcome"
                    value={recommendedOutcome}
                    onValueChange={(value) =>
                      setRecommendedOutcome(
                        value as DisputeOutcomeType,
                      )
                    }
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
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="dispute-rec-owner"
                        className="mb-1 block text-[12px] font-semibold text-ink-secondary"
                      >
                        {t('loadsMarketplace:drawer.ownerAmountLabel', {
                          currency: dispute.currencyCode,
                        })}
                      </label>
                      <input
                        id="dispute-rec-owner"
                        type="number"
                        min="0"
                        step="any"
                        value={recOwnerAmount}
                        onChange={(e) => {
                          setFieldError(null);
                          setRecOwnerAmount(e.target.value);
                        }}
                        className="admin-input h-9 text-[13px] tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="dispute-rec-provider"
                        className="mb-1 block text-[12px] font-semibold text-ink-secondary"
                      >
                        {t('loadsMarketplace:drawer.providerAmountLabel', {
                          currency: dispute.currencyCode,
                        })}
                      </label>
                      <input
                        id="dispute-rec-provider"
                        type="number"
                        min="0"
                        step="any"
                        value={recProviderAmount}
                        onChange={(e) => {
                          setFieldError(null);
                          setRecProviderAmount(e.target.value);
                        }}
                        className="admin-input h-9 text-[13px] tabular-nums"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="dispute-investigation-notes"
                    className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                  >
                    {t('loadsMarketplace:drawer.investigationNotesLabel')}
                  </label>
                  <textarea
                    id="dispute-investigation-notes"
                    rows={2}
                    value={investigationNotes}
                    onChange={(e) => {
                      setFieldError(null);
                      setInvestigationNotes(e.target.value);
                    }}
                    className="admin-input py-2 text-[13px]"
                  />
                </div>
                {fieldError &&
                  (fieldError.field === 'notes' ||
                    fieldError.field === 'ownerAmount' ||
                    fieldError.field === 'providerAmount') &&
                  !isSuperAdmin && (
                    <p className="text-[12px] font-semibold text-danger">
                      {t(fieldError.messageKey)}
                    </p>
                  )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRecommend}
                  className="admin-btn-press inline-flex h-9 cursor-pointer items-center rounded-[9px] border border-line bg-surface px-3.5 text-[12.5px] font-bold text-ink hover:bg-surface-subtle disabled:opacity-50"
                >
                  {t('loadsMarketplace:actions.submitRecommendation')}
                </button>
              </div>
            )}

            {/* Self-Decision Block */}
            {isSuperAdmin && isOpen && dispute.isSelfOwnedDispute && (
              <div
                role="alert"
                className="rounded-[12px] border border-warning-border bg-warning-soft p-3 text-[12.5px] font-semibold text-warning-strong"
              >
                {t('loadsMarketplace:drawer.selfExecutionBlocked')}
              </div>
            )}

            {/* Strictly Isolated Sovereign Settlement (SuperAdmin ONLY -> EscrowDispositionOperations) */}
            {isSuperAdmin && isOpen && !dispute.isSelfOwnedDispute && (
              <div className="space-y-3 rounded-[14px] border border-copper-border bg-copper-soft/35 p-4">
                <div className="flex items-center gap-2 text-[13px] font-bold text-copper-text">
                  <AppIcon name="shieldCheck" size="xs" />
                  <span>{t('loadsMarketplace:badges.sovereignControl')}</span>
                </div>

                <div>
                  <label
                    htmlFor="dispute-final-outcome"
                    className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                  >
                    {t('loadsMarketplace:drawer.finalOutcomeLabel')}
                  </label>
                  <SearchableSelect
                    id="dispute-final-outcome"
                    value={finalOutcome}
                    onValueChange={(value) =>
                      setFinalOutcome(value as DisputeOutcomeType)
                    }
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
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="dispute-final-owner"
                        className="mb-1 block text-[12px] font-semibold text-ink-secondary"
                      >
                        {t('loadsMarketplace:drawer.ownerAmountLabel', {
                          currency: dispute.currencyCode,
                        })}
                      </label>
                      <input
                        id="dispute-final-owner"
                        type="number"
                        min="0"
                        step="any"
                        value={finalOwnerAmount}
                        onChange={(e) => {
                          setFieldError(null);
                          setFinalOwnerAmount(e.target.value);
                        }}
                        className="admin-input h-9 text-[13px] tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="dispute-final-provider"
                        className="mb-1 block text-[12px] font-semibold text-ink-secondary"
                      >
                        {t('loadsMarketplace:drawer.providerAmountLabel', {
                          currency: dispute.currencyCode,
                        })}
                      </label>
                      <input
                        id="dispute-final-provider"
                        type="number"
                        min="0"
                        step="any"
                        value={finalProviderAmount}
                        onChange={(e) => {
                          setFieldError(null);
                          setFinalProviderAmount(e.target.value);
                        }}
                        className="admin-input h-9 text-[13px] tabular-nums"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="dispute-resolution-notes"
                    className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                  >
                    {t('loadsMarketplace:drawer.resolutionNotesLabel')}
                  </label>
                  <textarea
                    id="dispute-resolution-notes"
                    rows={3}
                    value={resolutionNotes}
                    onChange={(e) => {
                      setFieldError(null);
                      setResolutionNotes(e.target.value);
                    }}
                    className="admin-input py-2 text-[13px]"
                  />
                </div>
                {fieldError && (
                  <p className="text-[12px] font-semibold text-danger">
                    {t(fieldError.messageKey)}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRequestResolve(true)}
                    className="admin-btn-press inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] bg-primary px-3 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                  >
                    {t('loadsMarketplace:actions.executeSettlement')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRequestResolve(false)}
                    className="admin-btn-press inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-danger-border bg-surface px-3 text-[12.5px] font-bold text-danger hover:bg-danger-soft disabled:opacity-50"
                  >
                    {t('loadsMarketplace:actions.rejectDispute')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>

      <ConfirmDialog
        open={confirmApproveSettlement !== null}
        tone={confirmApproveSettlement ? 'warning' : 'danger'}
        title={t('loadsMarketplace:actions.confirmSettlementTitle')}
        description={t('loadsMarketplace:actions.confirmSettlementDesc')}
        confirmLabel={t('loadsMarketplace:actions.confirmExecute')}
        cancelLabel={t('loadsMarketplace:actions.cancel')}
        busy={busy}
        onConfirm={executeResolution}
        onCancel={() => setConfirmApproveSettlement(null)}
      />
    </>
  );
}
