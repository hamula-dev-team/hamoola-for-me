import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import {
  SearchableSelect,
  type SearchableSelectItem,
} from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { formatOwnerRoleLabel } from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import {
  validateWalletAdjustmentForm,
  validateWalletStatusReasonForm,
} from '../schemas/ledgerSagasValidation.ts';
import {
  formatMoney,
  type LedgerSagasFieldError,
  type WalletReconciliationResultDto,
  type WalletRecordDto,
} from '../types/ledgerSagas.types.ts';

export interface WalletGovernanceModalProps {
  wallet: WalletRecordDto | null;
  isSuperAdmin: boolean;
  decimalsMap: Record<string, number>;
  busy: boolean;
  reconciling: boolean;
  reconcileResult: WalletReconciliationResultDto | null;
  serverError: string | null;
  onReconcile: (wallet: WalletRecordDto) => void;
  onFreeze: (wallet: WalletRecordDto, reason: string) => void;
  onUnfreeze: (wallet: WalletRecordDto, reason: string) => void;
  onCloseWallet: (wallet: WalletRecordDto, reason: string) => void;
  onPostAdjustment: (
    wallet: WalletRecordDto,
    payload: { direction: 'Credit' | 'Debit'; amount: number; reason: string },
  ) => void;
  onClose: () => void;
}

type SovereignTab = 'adjust' | 'close';

/** Wide 2-column zero-scroll CenteredModal for Wallet Balance Reconciliation, Freeze Protection & SuperAdmin Governance. */
export function WalletGovernanceModal({
  wallet,
  isSuperAdmin,
  decimalsMap,
  busy,
  reconciling,
  reconcileResult,
  serverError,
  onReconcile,
  onFreeze,
  onUnfreeze,
  onCloseWallet,
  onPostAdjustment,
  onClose,
}: WalletGovernanceModalProps) {
  const { t } = useTranslation(['ledgerSagas', 'userAccounts', 'common']);

  const [freezeFormOpen, setFreezeFormOpen] = useState(false);
  const [freezeReason, setFreezeReason] = useState('');

  const [sovereignTab, setSovereignTab] = useState<SovereignTab>('adjust');
  const [direction, setDirection] = useState<'Credit' | 'Debit'>('Credit');
  const [amount, setAmount] = useState('');
  const [sovereignReason, setSovereignReason] = useState('');

  const [fieldError, setFieldError] = useState<LedgerSagasFieldError | null>(
    null,
  );
  const [confirmKind, setConfirmKind] = useState<'adjust' | 'close' | null>(
    null,
  );

  const selfBlocked = Boolean(wallet?.isSelfOwnedWallet);
  const isClosed = wallet?.walletStatus === 'Closed';
  const isFrozen = wallet?.walletStatus === 'Frozen';
  const canCloseWallet = Boolean(
    isSuperAdmin &&
      wallet &&
      !isClosed &&
      !selfBlocked &&
      wallet.availableBalance === 0 &&
      wallet.heldBalance === 0 &&
      (wallet.securityDepositBalance ?? 0) === 0 &&
      (wallet.securityDepositLockedAmount ?? 0) === 0 &&
      (wallet.securityDepositShortfallAmount ?? 0) === 0 &&
      !wallet.hasOpenObligations,
  );

  const directionItems: SearchableSelectItem[] = [
    {
      value: 'Credit',
      label: t('ledgerSagas:drawer.directionCredit'),
      leading: (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-success-soft text-success-strong">
          <AppIcon name="plus" size="xs" />
        </span>
      ),
    },
    {
      value: 'Debit',
      label: t('ledgerSagas:drawer.directionDebit'),
      leading: (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-warning-soft text-warning-strong">
          <AppIcon name="coins" size="xs" />
        </span>
      ),
    },
  ];

  const handleFreezeOrUnfreezeSubmit = () => {
    if (!wallet) return;
    const err = validateWalletStatusReasonForm(freezeReason);
    if (err) {
      setFieldError({ field: 'freezeReason', messageKey: err.messageKey });
      return;
    }
    setFieldError(null);
    setFreezeFormOpen(false);
    if (isFrozen) {
      onUnfreeze(wallet, freezeReason);
    } else {
      onFreeze(wallet, freezeReason);
    }
  };

  const handleSovereignSubmit = () => {
    if (!wallet || !isSuperAdmin || isClosed || selfBlocked) return;
    if (sovereignTab === 'adjust') {
      const err = validateWalletAdjustmentForm({
        amount,
        reason: sovereignReason,
      });
      if (err) {
        setFieldError(err);
        return;
      }
      setFieldError(null);
      setConfirmKind('adjust');
      return;
    }

    if (!canCloseWallet) return;
    const err = validateWalletStatusReasonForm(sovereignReason);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    setConfirmKind('close');
  };

  const roleLabel = wallet
    ? formatOwnerRoleLabel(wallet.ownerRoleLabel, t)
    : '';

  return (
    <>
      <CenteredModal
        open={Boolean(wallet)}
        size="2xl"
        title={t('ledgerSagas:drawer.walletTitle')}
        subtitle={
          wallet
            ? `${wallet.ownerDisplayName} • ${roleLabel} (${wallet.currencyCode})`
            : undefined
        }
        closeAriaLabel={t('ledgerSagas:drawer.closeAria')}
        onClose={onClose}
        footer={
          wallet ? (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {isSuperAdmin && !isClosed && !selfBlocked && !freezeFormOpen && (
                <button
                  type="button"
                  disabled={
                    busy || (sovereignTab === 'close' && !canCloseWallet)
                  }
                  onClick={handleSovereignSubmit}
                  className={`admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[11px] px-5 text-[13px] font-bold text-on-accent disabled:cursor-not-allowed disabled:opacity-50 ${
                    sovereignTab === 'close'
                      ? 'bg-danger hover:bg-danger-hover'
                      : 'bg-primary hover:bg-primary-hover'
                  }`}
                >
                  <AppIcon
                    name={sovereignTab === 'close' ? 'lock' : 'check'}
                    size="xs"
                  />
                  <span>
                    {busy
                      ? t('ledgerSagas:actions.submitting')
                      : sovereignTab === 'close'
                        ? t('ledgerSagas:actions.closeWallet')
                        : t('ledgerSagas:actions.postAdjustmentSubmit')}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[11px] border border-line bg-surface px-5 text-[13px] font-semibold text-ink-body hover:bg-surface-subtle disabled:opacity-60"
              >
                {t('ledgerSagas:actions.closeModal')}
              </button>
            </div>
          ) : undefined
        }
      >
        {wallet && (
          <div className="space-y-3">
            {serverError && (
              <div
                role="alert"
                className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2 text-[12.5px] font-semibold text-danger-strong"
              >
                {serverError}
              </div>
            )}

            {selfBlocked && !isClosed && (
              <div className="flex items-center gap-2 rounded-[11px] border border-warning-border bg-warning-soft px-3.5 py-2 text-[12px] font-semibold text-warning-strong">
                <AppIcon name="shieldWarning" size="xs" />
                <span>{t('ledgerSagas:drawer.selfExecutionBlocked')}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Start Column: Balances, Live Reconciliation Proof & Freeze Protection */}
              <section className="space-y-3 lg:col-span-6">
                {/* 3 Balance Boxes: Available, Held, Security Deposit */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="truncate text-[11px] font-semibold text-ink-muted">
                        {t('ledgerSagas:drawer.availableCardLabel')}
                      </p>
                      <StatusBadge
                        label={t(
                          `ledgerSagas:walletStatuses.${wallet.walletStatus}`,
                        )}
                        tone={
                          wallet.walletStatus === 'Active'
                            ? 'success'
                            : isFrozen
                              ? 'warning'
                              : 'neutral'
                        }
                      />
                    </div>
                    <p
                      dir="ltr"
                      className="mt-2 font-mono text-[16px] font-bold text-ink tabular-nums"
                    >
                      {formatMoney(
                        wallet.availableBalance,
                        decimalsMap,
                        wallet.currencyCode,
                      )}
                    </p>
                  </div>

                  <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3">
                    <p className="truncate text-[11px] font-semibold text-ink-muted">
                      {t('ledgerSagas:drawer.heldCardLabel')}
                    </p>
                    <p
                      dir="ltr"
                      className="mt-2 font-mono text-[16px] font-bold text-ink-secondary tabular-nums"
                    >
                      {formatMoney(
                        wallet.heldBalance,
                        decimalsMap,
                        wallet.currencyCode,
                      )}
                    </p>
                  </div>

                  <div
                    className={`rounded-[14px] border p-3 ${
                      (wallet.securityDepositShortfallAmount ?? 0) > 0
                        ? 'border-danger-border bg-danger-subtle'
                        : 'border-line-subtle bg-surface-subtle'
                    }`}
                  >
                    <p className="truncate text-[11px] font-semibold text-ink-muted">
                      {t('ledgerSagas:drawer.depositCardLabel')}
                    </p>
                    <p
                      dir="ltr"
                      className="mt-2 font-mono text-[16px] font-bold text-ink tabular-nums"
                    >
                      {formatMoney(
                        wallet.securityDepositBalance ?? 0,
                        decimalsMap,
                        wallet.currencyCode,
                      )}
                    </p>
                    {(wallet.securityDepositShortfallAmount ?? 0) > 0 && (
                      <p className="mt-0.5 text-[10.5px] font-bold text-danger-strong">
                        {t('ledgerSagas:walletsPage.shortfallTag', {
                          amount: formatMoney(
                            wallet.securityDepositShortfallAmount ?? 0,
                            decimalsMap,
                            wallet.currencyCode,
                          ),
                        })}
                      </p>
                    )}
                  </div>
                </div>

                {/* Live Reconciliation Card */}
                <div
                  className={`rounded-[14px] border p-3.5 ${
                    reconcileResult
                      ? reconcileResult.isBalanced
                        ? 'border-success-border bg-success-soft'
                        : 'border-danger-border bg-danger-subtle'
                      : 'border-primary-border bg-primary-soft'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AppIcon
                        name={
                          reconcileResult && !reconcileResult.isBalanced
                            ? 'shieldWarning'
                            : 'shieldCheck'
                        }
                        size="sm"
                        className={
                          reconcileResult
                            ? reconcileResult.isBalanced
                              ? 'text-success-strong'
                              : 'text-danger-strong'
                            : 'text-primary-text'
                        }
                      />
                      <span
                        className={`text-[13px] font-bold ${
                          reconcileResult
                            ? reconcileResult.isBalanced
                              ? 'text-success-strong'
                              : 'text-danger-strong'
                            : 'text-primary-text'
                        }`}
                      >
                        {reconcileResult
                          ? reconcileResult.isBalanced
                            ? t('ledgerSagas:drawer.reconcileMatch')
                            : t('ledgerSagas:drawer.reconcileMismatch')
                          : t('ledgerSagas:drawer.reconcileCardTitle')}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={reconciling}
                      onClick={() => onReconcile(wallet)}
                      className="admin-btn-press inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] border border-line-subtle bg-surface px-3 text-[12px] font-bold text-ink hover:border-line disabled:opacity-60"
                    >
                      <AppIcon name="refresh" size="xs" />
                      <span>
                        {reconciling
                          ? t('ledgerSagas:actions.reconciling')
                          : reconcileResult
                            ? t('ledgerSagas:actions.reconcileAgain')
                            : t('ledgerSagas:actions.reconcile')}
                      </span>
                    </button>
                  </div>

                  {reconcileResult ? (
                    <dl className="mt-2.5 divide-y divide-line-subtle rounded-[10px] bg-surface px-3 py-1 text-[12px]">
                      <div className="flex items-center justify-between gap-3 py-1.5">
                        <dt className="text-ink-muted">
                          {t('ledgerSagas:drawer.reconcileWalletAvailable')}
                        </dt>
                        <dd dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                          {formatMoney(reconcileResult.projectedAvailable, decimalsMap, wallet.currencyCode)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-1.5">
                        <dt className="text-ink-muted">
                          {t('ledgerSagas:drawer.reconcileLedgerAvailable')}
                        </dt>
                        <dd dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                          {formatMoney(reconcileResult.ledgerAvailable, decimalsMap, wallet.currencyCode)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-1.5">
                        <dt className="text-ink-muted">
                          {t('ledgerSagas:drawer.reconcileWalletHeld')}
                        </dt>
                        <dd dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                          {formatMoney(reconcileResult.projectedHeld, decimalsMap, wallet.currencyCode)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-1.5">
                        <dt className="text-ink-muted">
                          {t('ledgerSagas:drawer.reconcileWalletDeposit')}
                        </dt>
                        <dd dir="ltr" className="font-mono font-bold text-ink tabular-nums">
                          {formatMoney(reconcileResult.projectedSecurityDeposit ?? 0, decimalsMap, wallet.currencyCode)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3 py-1.5">
                        <dt className="text-ink-muted">
                          {t('ledgerSagas:drawer.reconcileTotalDelta')}
                        </dt>
                        <dd
                          dir="ltr"
                          className={`font-mono font-bold tabular-nums ${
                            reconcileResult.isBalanced ? 'text-success-strong' : 'text-danger-strong'
                          }`}
                        >
                          {formatMoney(
                            reconcileResult.availableDelta +
                              reconcileResult.heldDelta +
                              (reconcileResult.securityDepositDelta ?? 0),
                            decimalsMap,
                            wallet.currencyCode,
                          )}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="mt-1.5 text-[12px] text-ink-secondary">
                      {t('ledgerSagas:drawer.reconcilePrompt')}
                    </p>
                  )}
                </div>

                {/* Operational Freeze / Unfreeze Protection Card */}
                {!isClosed ? (
                  <div className="rounded-[14px] border border-line-subtle bg-surface p-3.5">
                    {!freezeFormOpen ? (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-bold text-ink">
                            {t('ledgerSagas:drawer.operationalProtectionTitle')}
                          </p>
                          <p className="mt-0.5 text-[11.5px] text-ink-muted">
                            {isFrozen && wallet.freezeReason
                              ? `${t('ledgerSagas:drawer.freezeReasonCurrent')}: ${wallet.freezeReason}`
                              : t(
                                  'ledgerSagas:drawer.operationalProtectionHint',
                                )}
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={selfBlocked || busy}
                          onClick={() => {
                            setFieldError(null);
                            setFreezeReason('');
                            setFreezeFormOpen(true);
                          }}
                          className={`admin-btn-press inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border px-3.5 text-[12.5px] font-bold disabled:opacity-50 ${
                            isFrozen
                              ? 'border-success-border bg-success-soft text-success-strong'
                              : 'border-warning-border bg-warning-soft text-warning-strong'
                          }`}
                        >
                          <AppIcon
                            name={isFrozen ? 'unlock' : 'lock'}
                            size="xs"
                          />
                          <span>
                            {isFrozen
                              ? t('ledgerSagas:actions.unfreezeWallet')
                              : t('ledgerSagas:actions.freezeWallet')}
                          </span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <label
                          htmlFor="wal-freeze-reason"
                          className="block text-[12.5px] font-bold text-ink"
                        >
                          {t('ledgerSagas:drawer.walletReasonLabel')}
                        </label>
                        <input
                          id="wal-freeze-reason"
                          name="walletFreezeReason"
                          type="text"
                          value={freezeReason}
                          onChange={(e) => {
                            setFieldError(null);
                            setFreezeReason(e.target.value);
                          }}
                          placeholder={t(
                            'ledgerSagas:drawer.walletReasonPlaceholder',
                          )}
                          className={`admin-input h-10 min-h-[40px] px-3 text-[12.5px] ${
                            fieldError?.field === 'freezeReason'
                              ? 'admin-input--error'
                              : ''
                          }`}
                        />
                        {fieldError?.field === 'freezeReason' && (
                          <p
                            role="alert"
                            className="text-[11.5px] font-semibold text-danger"
                          >
                            {t(`ledgerSagas:${fieldError.messageKey}`)}
                          </p>
                        )}
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setFreezeFormOpen(false);
                              setFieldError(null);
                            }}
                            className="admin-btn-press inline-flex h-8 cursor-pointer items-center rounded-[9px] border border-line bg-surface px-3 text-[12px] font-semibold text-ink-secondary"
                          >
                            {t('ledgerSagas:actions.cancel')}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleFreezeOrUnfreezeSubmit}
                            className="admin-btn-press inline-flex h-8 cursor-pointer items-center rounded-[9px] bg-primary px-3.5 text-[12px] font-bold text-on-accent"
                          >
                            {t('ledgerSagas:actions.confirmExecute')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5 text-[12.5px] font-semibold text-ink-muted">
                    {t('ledgerSagas:drawer.walletClosedNote')}
                  </div>
                )}
              </section>

              {/* End Column: SuperAdmin Governance Box OR FinanceAdmin Operational Guidance (Strict Role Isolation) */}
              <section className="lg:col-span-6">
                {isSuperAdmin && !isClosed ? (
                  <div className="flex h-full flex-col justify-between rounded-[14px] border border-copper-border bg-copper-soft/45 p-3.5">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-copper">
                          <AppIcon name="shieldCheck" size="xs" />
                          <span>{t('ledgerSagas:badges.sovereignControl')}</span>
                        </span>

                        <div
                          role="tablist"
                          className="inline-flex rounded-[10px] border border-line-subtle bg-surface p-1"
                        >
                          <button
                            type="button"
                            role="tab"
                            aria-selected={sovereignTab === 'adjust'}
                            onClick={() => {
                              setFieldError(null);
                              setSovereignTab('adjust');
                            }}
                            className={`cursor-pointer rounded-[7px] px-3 py-1 text-[12px] font-bold transition ${
                              sovereignTab === 'adjust'
                                ? 'bg-primary text-on-accent'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {t('ledgerSagas:actions.newAdjustment')}
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={sovereignTab === 'close'}
                            onClick={() => {
                              setFieldError(null);
                              setSovereignTab('close');
                            }}
                            className={`cursor-pointer rounded-[7px] px-3 py-1 text-[12px] font-bold transition ${
                              sovereignTab === 'close'
                                ? 'bg-danger text-on-accent'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {t('ledgerSagas:actions.closeWallet')}
                          </button>
                        </div>
                      </div>

                      {sovereignTab === 'adjust' ? (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor="wal-adj-dir"
                                className="mb-1 block text-[12px] font-semibold text-ink"
                              >
                                {t('ledgerSagas:drawer.adjustmentDirection')}
                              </label>
                              <SearchableSelect
                                id="wal-adj-dir"
                                name="adjustmentDirection"
                                value={direction}
                                items={directionItems}
                                emptyPrompt={t(
                                  'ledgerSagas:drawer.adjustmentDirectionPrompt',
                                )}
                                onValueChange={(val) =>
                                  setDirection(val as 'Credit' | 'Debit')
                                }
                                className="admin-input h-10 min-h-[40px] px-3 text-[12.5px]"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor="wal-adj-amount"
                                className="mb-1 block text-[12px] font-semibold text-ink"
                              >
                                {t('ledgerSagas:drawer.adjustmentAmountLabel', {
                                  currency: wallet.currencyCode,
                                })}
                              </label>
                              <input
                                id="wal-adj-amount"
                                name="adjustmentAmount"
                                type="number"
                                min="0.01"
                                step="0.01"
                                dir="ltr"
                                disabled={selfBlocked}
                                value={amount}
                                onChange={(e) => {
                                  setFieldError(null);
                                  setAmount(e.target.value);
                                }}
                                className={`admin-input h-10 min-h-[40px] px-3 font-mono text-[13px] ${
                                  fieldError?.field === 'amount'
                                    ? 'admin-input--error'
                                    : ''
                                }`}
                              />
                              {fieldError?.field === 'amount' && (
                                <p
                                  role="alert"
                                  className="mt-1 text-[11.5px] font-semibold text-danger"
                                >
                                  {t(`ledgerSagas:${fieldError.messageKey}`)}
                                </p>
                              )}
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="wal-sovereign-reason"
                              className="mb-1 block text-[12px] font-semibold text-ink"
                            >
                              {t('ledgerSagas:drawer.adjustmentReasonLabel')}
                            </label>
                            <textarea
                              id="wal-sovereign-reason"
                              name="walletAdjustmentReason"
                              rows={2}
                              disabled={selfBlocked}
                              value={sovereignReason}
                              onChange={(e) => {
                                setFieldError(null);
                                setSovereignReason(e.target.value);
                              }}
                              placeholder={t(
                                'ledgerSagas:drawer.adjustmentReasonPlaceholder',
                              )}
                              className={`admin-input min-h-[62px] resize-none px-3 py-2 text-[12.5px] ${
                                fieldError?.field === 'reason'
                                  ? 'admin-input--error'
                                  : ''
                              }`}
                            />
                            {fieldError?.field === 'reason' && (
                              <p
                                role="alert"
                                className="mt-1 text-[11.5px] font-semibold text-danger"
                              >
                                {t(`ledgerSagas:${fieldError.messageKey}`)}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          <div
                            className={`rounded-[11px] border px-3 py-2 text-[12px] font-semibold ${
                              canCloseWallet
                                ? 'border-info-border bg-info-soft text-info-strong'
                                : 'border-warning-border bg-warning-soft text-warning-strong'
                            }`}
                          >
                            {canCloseWallet
                              ? t('ledgerSagas:drawer.closeReadyNote')
                              : t('ledgerSagas:drawer.closeBlockedNote')}
                          </div>

                          <div>
                            <label
                              htmlFor="wal-close-reason"
                              className="mb-1 block text-[12px] font-semibold text-ink"
                            >
                              {t('ledgerSagas:drawer.walletReasonLabel')}
                            </label>
                            <textarea
                              id="wal-close-reason"
                              name="walletCloseReason"
                              rows={2}
                              disabled={!canCloseWallet}
                              value={sovereignReason}
                              onChange={(e) => {
                                setFieldError(null);
                                setSovereignReason(e.target.value);
                              }}
                              placeholder={t(
                                'ledgerSagas:drawer.walletReasonPlaceholder',
                              )}
                              className={`admin-input min-h-[62px] resize-none px-3 py-2 text-[12.5px] disabled:opacity-50 ${
                                fieldError?.field === 'reason'
                                  ? 'admin-input--error'
                                  : ''
                              }`}
                            />
                            {fieldError?.field === 'reason' && (
                              <p
                                role="alert"
                                className="mt-1 text-[11.5px] font-semibold text-danger"
                              >
                                {t(`ledgerSagas:${fieldError.messageKey}`)}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <p className="mt-2.5 text-[11.5px] text-ink-muted">
                      {t('ledgerSagas:drawer.closeBlockedNote')}
                    </p>
                  </div>
                ) : (
                  <div className="flex h-full flex-col justify-center gap-2.5 rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
                    <div className="flex items-center gap-2 text-primary-text">
                      <AppIcon name="shieldCheck" size="sm" />
                      <h3 className="text-[14px] font-bold text-ink">
                        {t('ledgerSagas:drawer.walletTitle')}
                      </h3>
                    </div>
                    <p className="text-[12.5px] leading-relaxed text-ink-secondary">
                      {isClosed
                        ? t('ledgerSagas:drawer.walletClosedNote')
                        : t('ledgerSagas:drawer.financeAdminGovernanceHint')}
                    </p>
                    <p className="text-[11.5px] font-medium text-ink-muted">
                      {t('ledgerSagas:badges.lastSequence', {
                        seq: wallet.lastAppliedLedgerSequence,
                      })}
                    </p>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </CenteredModal>

      <ConfirmDialog
        open={Boolean(confirmKind)}
        tone="danger"
        title={
          confirmKind === 'adjust'
            ? t('ledgerSagas:actions.confirmAdjustmentTitle')
            : t('ledgerSagas:actions.confirmCloseTitle')
        }
        description={
          confirmKind === 'adjust'
            ? t('ledgerSagas:actions.confirmAdjustmentDesc')
            : t('ledgerSagas:actions.confirmCloseDesc')
        }
        confirmLabel={t('ledgerSagas:actions.confirmExecute')}
        cancelLabel={t('ledgerSagas:actions.cancel')}
        busy={busy}
        onCancel={() => setConfirmKind(null)}
        onConfirm={() => {
          const kind = confirmKind;
          setConfirmKind(null);
          if (!wallet) return;
          if (kind === 'adjust') {
            onPostAdjustment(wallet, {
              direction,
              amount: Number(amount),
              reason: sovereignReason,
            });
          } else if (kind === 'close') {
            onCloseWallet(wallet, sovereignReason);
          }
        }}
      />
    </>
  );
}
