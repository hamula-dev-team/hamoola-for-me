import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  validateAdminReason,
  validateReversalDecisionForm,
} from '../schemas/loadsMarketplaceValidation.ts';
import {
  formatMoney,
  type LoadReversalRequestDto,
  type MarketplaceFieldError,
  type PostReversalLoadOutcome,
  type ReversalFinancialDecisionType,
} from '../types/loadsMarketplace.types.ts';

export interface ReversalInspectDrawerProps {
  request: LoadReversalRequestDto | null;
  role: 'SuperAdmin' | 'Admin' | 'FinanceAdmin';
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onSaveTriage: (
    request: LoadReversalRequestDto,
    triageNotes: string,
  ) => void;
  onDecideReversal: (
    request: LoadReversalRequestDto,
    payload: {
      approve: boolean;
      decisionNotes: string;
      financialDecisionType?: ReversalFinancialDecisionType;
      compensationAmount?: number;
      cancellationFeeAmount?: number;
      postReversalLoadOutcome?: PostReversalLoadOutcome;
    },
  ) => void;
  onClose: () => void;
}

const FINANCIAL_DECISION_OPTIONS: readonly ReversalFinancialDecisionType[] = [
  'NoFinancialImpact',
  'FullRefundToOwner',
  'PartialCompensationToProvider',
  'PenaltyAppliedToRequester',
  'CommissionProtectionApplied',
] as const;

export function ReversalInspectDrawer({
  request,
  role,
  decimalsMap,
  busy,
  serverError,
  onSaveTriage,
  onDecideReversal,
  onClose,
}: ReversalInspectDrawerProps) {
  const { t } = useTranslation(['loadsMarketplace', 'common']);

  const [triageNotes, setTriageNotes] = useState(
    request?.adminTriageNotes ?? '',
  );
  const [financialDecisionType, setFinancialDecisionType] =
    useState<ReversalFinancialDecisionType>('FullRefundToOwner');
  const [compensationAmount, setCompensationAmount] = useState('');
  const [cancellationFeeAmount, setCancellationFeeAmount] = useState('');
  const [postOutcome, setPostOutcome] = useState<PostReversalLoadOutcome | ''>(
    'EligibleForRepublish',
  );
  const [decisionNotes, setDecisionNotes] = useState('');
  const [fieldError, setFieldError] = useState<MarketplaceFieldError | null>(
    null,
  );
  const [confirmApprove, setConfirmApprove] = useState<boolean | null>(null);

  const isSuperAdmin = role === 'SuperAdmin';
  const canTriage = role === 'Admin' || role === 'SuperAdmin';

  const isOpenRequest = Boolean(
    request &&
      request.requestStatus !== 'ApprovedCancelledBySuperAdmin' &&
      request.requestStatus !== 'RejectedBySuperAdmin',
  );

  const handleSaveTriage = () => {
    if (!request) return;
    const err = validateAdminReason('triageNotes', triageNotes, 5);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    onSaveTriage(request, triageNotes);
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

  const handleConfirmDecision = () => {
    if (!request || confirmApprove === null) return;
    const comp = compensationAmount.trim()
      ? Number(compensationAmount.trim())
      : undefined;
    const fee = cancellationFeeAmount.trim()
      ? Number(cancellationFeeAmount.trim())
      : undefined;

    onDecideReversal(request, {
      approve: confirmApprove,
      decisionNotes,
      ...(confirmApprove
        ? {
            financialDecisionType,
            compensationAmount: comp,
            cancellationFeeAmount: fee,
            postReversalLoadOutcome: postOutcome || 'CancelledPermanently',
          }
        : {}),
    });
    setConfirmApprove(null);
  };

  return (
    <>
      <SlideOverDrawer
        open={Boolean(request)}
        title={t('loadsMarketplace:drawer.reversalTitle')}
        subtitle={
          request
            ? `\u2066${request.publicLoadNumber}\u2069 • ${request.routeLabel}`
            : ''
        }
        closeAriaLabel={t('loadsMarketplace:drawer.closeAria')}
        onClose={onClose}
        footer={
          request ? (
            <Link
              to={`/operations/loads-marketplace/${encodeURIComponent(request.loadId)}`}
              onClick={onClose}
              className="btn-secondary flex h-10 w-full items-center justify-center gap-2 text-[13px]"
            >
              <AppIcon name="maximize" size="xs" />
              <span>{t('loadsMarketplace:actions.openFullFile')}</span>
            </Link>
          ) : undefined
        }
      >
        {request && (
          <div className="space-y-4">
            {serverError && (
              <div
                role="alert"
                className="rounded-[12px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
              >
                {serverError}
              </div>
            )}

            {/* Overview Box */}
            <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge
                  label={t(
                    `loadsMarketplace:reversalStatuses.${request.requestStatus}`,
                  )}
                  tone={
                    request.requestStatus === 'ApprovedCancelledBySuperAdmin'
                      ? 'success'
                      : request.requestStatus === 'DisputedToAdmin'
                        ? 'danger'
                        : 'warning'
                  }
                  showDot
                />
                <span dir="ltr" className="font-bold text-ink tabular-nums">
                  {formatMoney(
                    request.escrowTotalAmount,
                    decimalsMap,
                    request.currencyCode,
                  )}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[12.5px]">
                <div>
                  <span className="text-ink-muted">
                    {t('loadsMarketplace:drawer.requesterSide')}:{' '}
                  </span>
                  <span className="font-semibold text-ink">
                    {request.requestedByDisplayName ||
                      t(`loadsMarketplace:actorRoles.${request.requestedByRole}`, {
                        defaultValue: request.requestedByRole,
                      })}
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted">
                    {t('loadsMarketplace:drawer.counterpartySide')}:{' '}
                  </span>
                  <span className="font-semibold text-ink">
                    {request.counterpartyDisplayName ||
                      t(
                        request.requestedByRole === 'LoadOwner'
                          ? 'loadsMarketplace:actorRoles.WinningProvider'
                          : 'loadsMarketplace:actorRoles.LoadOwner',
                      )}
                  </span>
                </div>
              </div>
              <p className="rounded-[10px] border border-line-subtle bg-surface p-2.5 text-[12.5px] text-ink-body">
                {request.reasonDetails}
              </p>
            </div>

            {/* Admin Triage Notes (Operational Prep Only, Zero Money Control) */}
            {canTriage && isOpenRequest && (
              <div className="space-y-2.5 rounded-[14px] border border-line-subtle bg-surface p-4">
                <h3 className="text-[13.5px] font-bold text-ink">
                  {t('loadsMarketplace:drawer.triageSectionTitle')}
                </h3>
                <label
                  htmlFor="reversal-triage-notes"
                  className="block text-[12.5px] font-semibold text-ink-secondary"
                >
                  {t('loadsMarketplace:drawer.triageNotesLabel')}
                </label>
                <textarea
                  id="reversal-triage-notes"
                  rows={2}
                  value={triageNotes}
                  onChange={(e) => {
                    setFieldError(null);
                    setTriageNotes(e.target.value);
                  }}
                  className="admin-input py-2 text-[13px]"
                />
                {fieldError?.field === 'triageNotes' && (
                  <p className="text-[12px] font-semibold text-danger">
                    {t(fieldError.messageKey)}
                  </p>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveTriage}
                  className="admin-btn-press inline-flex h-9 cursor-pointer items-center rounded-[9px] border border-line bg-surface px-3.5 text-[12.5px] font-bold text-ink hover:bg-surface-subtle disabled:opacity-50"
                >
                  {t('loadsMarketplace:actions.saveTriage')}
                </button>
              </div>
            )}

            {/* Self-execution Guard */}
            {isSuperAdmin && isOpenRequest && request.isSelfOwnedRequest && (
              <div
                role="alert"
                className="rounded-[12px] border border-warning-border bg-warning-soft p-3 text-[12.5px] font-semibold text-warning-strong"
              >
                {t('loadsMarketplace:drawer.selfExecutionBlocked')}
              </div>
            )}

            {/* Strictly Isolated Sovereign Decision Controls (SuperAdmin ONLY) */}
            {isSuperAdmin && isOpenRequest && !request.isSelfOwnedRequest && (
              <div className="space-y-3 rounded-[14px] border border-copper-border bg-copper-soft/35 p-4">
                <div className="flex items-center gap-2 text-[13px] font-bold text-copper-text">
                  <AppIcon name="shieldCheck" size="xs" />
                  <span>{t('loadsMarketplace:badges.sovereignControl')}</span>
                </div>

                <div>
                  <label
                    htmlFor="reversal-fin-decision"
                    className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                  >
                    {t('loadsMarketplace:drawer.financialDecisionLabel')}
                  </label>
                  <SearchableSelect
                    id="reversal-fin-decision"
                    value={financialDecisionType}
                    onValueChange={(value) =>
                      setFinancialDecisionType(
                        value as ReversalFinancialDecisionType,
                      )
                    }
                    className="admin-input h-10 text-[13px]"
                  >
                    {FINANCIAL_DECISION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {t(`loadsMarketplace:financialDecisions.${opt}`)}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reversal-comp-amount"
                      className="mb-1 block text-[12px] font-semibold text-ink-secondary"
                    >
                      {t('loadsMarketplace:drawer.compensationLabel', {
                        currency: request.currencyCode,
                      })}
                    </label>
                    <input
                      id="reversal-comp-amount"
                      type="number"
                      min="0"
                      step="any"
                      value={compensationAmount}
                      onChange={(e) => {
                        setFieldError(null);
                        setCompensationAmount(e.target.value);
                      }}
                      className="admin-input h-9 text-[13px] tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reversal-fee-amount"
                      className="mb-1 block text-[12px] font-semibold text-ink-secondary"
                    >
                      {t('loadsMarketplace:drawer.cancellationFeeLabel', {
                        currency: request.currencyCode,
                      })}
                    </label>
                    <input
                      id="reversal-fee-amount"
                      type="number"
                      min="0"
                      step="any"
                      value={cancellationFeeAmount}
                      onChange={(e) => {
                        setFieldError(null);
                        setCancellationFeeAmount(e.target.value);
                      }}
                      className="admin-input h-9 text-[13px] tabular-nums"
                    />
                  </div>
                </div>
                {(fieldError?.field === 'compensationAmount' ||
                  fieldError?.field === 'cancellationFeeAmount') && (
                  <p className="text-[12px] font-semibold text-danger">
                    {t(fieldError.messageKey)}
                  </p>
                )}

                <div>
                  <label
                    htmlFor="reversal-post-outcome"
                    className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                  >
                    {t('loadsMarketplace:drawer.postOutcomeLabel')}
                  </label>
                  <SearchableSelect
                    id="reversal-post-outcome"
                    value={postOutcome}
                    onValueChange={(value) =>
                      setPostOutcome(
                        value as PostReversalLoadOutcome | '',
                      )
                    }
                    className="admin-input h-10 text-[13px]"
                  >
                    <option value="EligibleForRepublish">
                      {t(
                        'loadsMarketplace:postOutcomes.EligibleForRepublish',
                      )}
                    </option>
                    <option value="CancelledPermanently">
                      {t(
                        'loadsMarketplace:postOutcomes.CancelledPermanently',
                      )}
                    </option>
                  </SearchableSelect>
                  {fieldError?.field === 'postReversalLoadOutcome' && (
                    <p className="mt-1 text-[12px] font-semibold text-danger">
                      {t(fieldError.messageKey)}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reversal-decision-notes"
                    className="mb-1 block text-[12.5px] font-semibold text-ink-secondary"
                  >
                    {t('loadsMarketplace:drawer.decisionNotesLabel')}
                  </label>
                  <textarea
                    id="reversal-decision-notes"
                    rows={3}
                    value={decisionNotes}
                    onChange={(e) => {
                      setFieldError(null);
                      setDecisionNotes(e.target.value);
                    }}
                    className="admin-input py-2 text-[13px]"
                  />
                  {fieldError?.field === 'decisionNotes' && (
                    <p className="mt-1 text-[12px] font-semibold text-danger">
                      {t(fieldError.messageKey)}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRequestDecision(true)}
                    className="admin-btn-press inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] bg-primary px-3 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                  >
                    {t('loadsMarketplace:actions.approveReversal')}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRequestDecision(false)}
                    className="admin-btn-press inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-danger-border bg-surface px-3 text-[12.5px] font-bold text-danger hover:bg-danger-soft disabled:opacity-50"
                  >
                    {t('loadsMarketplace:actions.rejectReversal')}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>

      <ConfirmDialog
        open={confirmApprove !== null}
        tone={confirmApprove ? 'warning' : 'danger'}
        title={t('loadsMarketplace:actions.confirmReversalTitle')}
        description={t('loadsMarketplace:actions.confirmReversalDesc')}
        confirmLabel={t('loadsMarketplace:actions.confirmExecute')}
        cancelLabel={t('loadsMarketplace:actions.cancel')}
        busy={busy}
        onConfirm={handleConfirmDecision}
        onCancel={() => setConfirmApprove(null)}
      />
    </>
  );
}
