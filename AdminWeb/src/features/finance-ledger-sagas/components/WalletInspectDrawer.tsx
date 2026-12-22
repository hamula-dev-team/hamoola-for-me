import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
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

export interface WalletInspectDrawerProps {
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

type WalletActionMode = 'freeze' | 'unfreeze' | 'close' | 'adjust' | null;

export function WalletInspectDrawer({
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
}: WalletInspectDrawerProps) {
  const { t } = useTranslation(['ledgerSagas']);

  const [actionMode, setActionMode] = useState<WalletActionMode>(null);
  const [reason, setReason] = useState('');
  const [direction, setDirection] = useState<'Credit' | 'Debit'>('Credit');
  const [amount, setAmount] = useState('');
  const [fieldError, setFieldError] = useState<LedgerSagasFieldError | null>(
    null,
  );
  const [confirmKind, setConfirmKind] = useState<'adjust' | 'close' | null>(
    null,
  );

  const selfBlocked = Boolean(wallet?.isSelfOwnedWallet);
  const isClosed = wallet?.walletStatus === 'Closed';
  const canCloseWallet = Boolean(
    isSuperAdmin &&
      wallet &&
      !isClosed &&
      !selfBlocked &&
      wallet.availableBalance === 0 &&
      wallet.heldBalance === 0 &&
      !wallet.hasOpenObligations,
  );

  const handleTriggerStatusAction = () => {
    if (!wallet || !actionMode) return;
    if (actionMode === 'adjust') {
      const err = validateWalletAdjustmentForm({ amount, reason });
      if (err) {
        setFieldError(err);
        return;
      }
      setFieldError(null);
      setConfirmKind('adjust');
      return;
    }

    const err = validateWalletStatusReasonForm(reason);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);

    if (actionMode === 'close') {
      setConfirmKind('close');
    } else if (actionMode === 'freeze') {
      onFreeze(wallet, reason);
    } else if (actionMode === 'unfreeze') {
      onUnfreeze(wallet, reason);
    }
  };

  return (
    <>
      <SlideOverDrawer
        open={Boolean(wallet)}
        title={t('ledgerSagas:drawer.walletTitle')}
        subtitle={wallet?.ownerDisplayName}
        closeAriaLabel={t('ledgerSagas:drawer.closeAria')}
        onClose={onClose}
        footer={
          actionMode ? (
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setActionMode(null);
                  setFieldError(null);
                }}
                className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary hover:text-ink disabled:opacity-60"
              >
                {t('ledgerSagas:actions.cancel')}
              </button>
              <button
                type="button"
                disabled={busy || selfBlocked}
                onClick={handleTriggerStatusAction}
                className={`admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] px-4 text-[13px] font-bold text-on-accent disabled:opacity-50 ${
                  actionMode === 'close' || actionMode === 'freeze'
                    ? 'bg-danger hover:bg-danger-hover'
                    : 'bg-primary hover:bg-primary-hover'
                }`}
              >
                {busy
                  ? t('ledgerSagas:actions.submitting')
                  : t('ledgerSagas:actions.confirmExecute')}
              </button>
            </div>
          ) : undefined
        }
      >
        {wallet && (
          <div className="space-y-4">
            {serverError && (
              <div
                role="alert"
                className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
              >
                {serverError}
              </div>
            )}

            {selfBlocked && !isClosed && (
              <div className="flex items-start gap-2 rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-warning-strong">
                <AppIcon name="shieldWarning" size="sm" />
                <span>{t('ledgerSagas:drawer.selfExecutionBlocked')}</span>
              </div>
            )}

            {/* Balance & Status Overview */}
            <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <StatusBadge
                  label={t(`ledgerSagas:walletStatuses.${wallet.walletStatus}`)}
                  tone={
                    wallet.walletStatus === 'Active'
                      ? 'success'
                      : wallet.walletStatus === 'Frozen'
                        ? 'warning'
                        : 'neutral'
                  }
                />
                <span className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-[11.5px] font-bold text-primary-text">
                  {wallet.currencyCode}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-[13px]">
                <div>
                  <p className="text-ink-muted">
                    {t('ledgerSagas:columns.availableBalance')}
                  </p>
                  <p
                    dir="ltr"
                    className="mt-1 font-mono text-[16px] font-bold text-ink tabular-nums"
                  >
                    {formatMoney(
                      wallet.availableBalance,
                      decimalsMap,
                      wallet.currencyCode,
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-ink-muted">
                    {t('ledgerSagas:columns.heldBalance')}
                  </p>
                  <p
                    dir="ltr"
                    className="mt-1 font-mono text-[16px] font-bold text-ink-secondary tabular-nums"
                  >
                    {formatMoney(
                      wallet.heldBalance,
                      decimalsMap,
                      wallet.currencyCode,
                    )}
                  </p>
                </div>
              </div>

              {wallet.freezeReason && wallet.walletStatus === 'Frozen' && (
                <p className="mt-3 border-t border-line-subtle pt-2.5 text-[12px] text-warning-strong">
                  <span className="font-bold">
                    {t('ledgerSagas:drawer.freezeReasonCurrent')}:{' '}
                  </span>
                  {wallet.freezeReason}
                </p>
              )}
            </div>

            {/* Daily Operations: Reconcile + Freeze/Unfreeze */}
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={reconciling}
                onClick={() => onReconcile(wallet)}
                className="admin-btn-press flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-primary-border bg-primary-soft px-4 text-[13px] font-bold text-primary-text hover:border-primary disabled:opacity-60"
              >
                <AppIcon name="refresh" size="xs" />
                <span>
                  {reconciling
                    ? t('ledgerSagas:actions.reconciling')
                    : t('ledgerSagas:actions.reconcile')}
                </span>
              </button>

              {reconcileResult && (
                <div
                  className={`rounded-[12px] border px-3.5 py-2.5 text-[12.5px] font-semibold ${
                    reconcileResult.isBalanced
                      ? 'border-success-border bg-success-soft text-success-strong'
                      : 'border-danger-border bg-danger-subtle text-danger-strong'
                  }`}
                >
                  <p>
                    {reconcileResult.isBalanced
                      ? t('ledgerSagas:drawer.reconcileMatch')
                      : t('ledgerSagas:drawer.reconcileMismatch')}
                  </p>
                  {!reconcileResult.isBalanced && (
                    <p dir="ltr" className="mt-1 font-mono text-[11.5px]">
                      {t('ledgerSagas:drawer.reconcileDelta', {
                        avail: reconcileResult.availableDelta,
                        held: reconcileResult.heldDelta,
                      })}
                    </p>
                  )}
                </div>
              )}

              {!isClosed && !actionMode && (
                <div className="flex flex-wrap gap-2">
                  {wallet.walletStatus === 'Active' ? (
                    <button
                      type="button"
                      disabled={selfBlocked}
                      onClick={() => {
                        setFieldError(null);
                        setReason('');
                        setActionMode('freeze');
                      }}
                      className="admin-btn-press flex h-10 flex-1 cursor-pointer items-center justify-center rounded-[10px] border border-warning-border bg-warning-soft px-3 text-[13px] font-bold text-warning-strong disabled:opacity-50"
                    >
                      {t('ledgerSagas:actions.freezeWallet')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={selfBlocked}
                      onClick={() => {
                        setFieldError(null);
                        setReason('');
                        setActionMode('unfreeze');
                      }}
                      className="admin-btn-press flex h-10 flex-1 cursor-pointer items-center justify-center rounded-[10px] border border-success-border bg-success-soft px-3 text-[13px] font-bold text-success-strong disabled:opacity-50"
                    >
                      {t('ledgerSagas:actions.unfreezeWallet')}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* SOVEREIGN CONTROLS — Strictly Isolated to SuperAdmin Only (Zero Leakage to FinanceAdmin) */}
            {isSuperAdmin && !isClosed && !actionMode && (
              <div className="space-y-2.5 rounded-[14px] border border-copper-border bg-copper-soft p-3.5">
                <p className="text-[11.5px] font-bold text-copper">
                  {t('ledgerSagas:badges.sovereignControl')}
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={selfBlocked}
                    onClick={() => {
                      setFieldError(null);
                      setAmount('');
                      setReason('');
                      setActionMode('adjust');
                    }}
                    className="admin-btn-press flex h-10 w-full cursor-pointer items-center justify-center rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
                  >
                    {t('ledgerSagas:actions.newAdjustment')}
                  </button>

                  <button
                    type="button"
                    disabled={!canCloseWallet}
                    onClick={() => {
                      setFieldError(null);
                      setReason('');
                      setActionMode('close');
                    }}
                    className="admin-btn-press flex h-10 w-full cursor-pointer items-center justify-center rounded-[10px] border border-danger-border bg-surface px-4 text-[13px] font-bold text-danger-strong hover:bg-danger-subtle disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t('ledgerSagas:actions.closeWallet')}
                  </button>
                  {!canCloseWallet && !selfBlocked && (
                    <p className="text-[11.5px] text-ink-muted">
                      {t('ledgerSagas:drawer.closeBlockedNote')}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Active Action Input Panel */}
            {actionMode && (
              <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
                {actionMode === 'adjust' && isSuperAdmin && (
                  <>
                    <p className="text-[13px] font-bold text-ink">
                      {t('ledgerSagas:drawer.adjustmentTitle')}
                    </p>
                    <div>
                      <label
                        htmlFor="wal-adj-dir"
                        className="mb-1 block text-[12.5px] font-semibold text-ink"
                      >
                        {t('ledgerSagas:drawer.adjustmentDirection')}
                      </label>
                      <SearchableSelect
                        id="wal-adj-dir"
                        name="adjustmentDirection"
                        value={direction}
                        onValueChange={(value) =>
                          setDirection(value as 'Credit' | 'Debit')
                        }
                        className="admin-input px-3 text-[13px]"
                      >
                        <option value="Credit">
                          {t('ledgerSagas:drawer.directionCredit')}
                        </option>
                        <option value="Debit">
                          {t('ledgerSagas:drawer.directionDebit')}
                        </option>
                      </SearchableSelect>
                    </div>

                    <div>
                      <label
                        htmlFor="wal-adj-amount"
                        className="mb-1 block text-[12.5px] font-semibold text-ink"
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
                        value={amount}
                        onChange={(e) => {
                          setFieldError(null);
                          setAmount(e.target.value);
                        }}
                        className={`admin-input px-3 font-mono text-[13.5px] ${
                          fieldError?.field === 'amount'
                            ? 'admin-input--error'
                            : ''
                        }`}
                      />
                      {fieldError?.field === 'amount' && (
                        <p role="alert" className="mt-1 text-[12px] font-medium text-danger">
                          {t(`ledgerSagas:${fieldError.messageKey}`)}
                        </p>
                      )}
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="wal-reason"
                    className="mb-1 block text-[12.5px] font-semibold text-ink"
                  >
                    {actionMode === 'adjust'
                      ? t('ledgerSagas:drawer.adjustmentReasonLabel')
                      : t('ledgerSagas:drawer.walletReasonLabel')}
                  </label>
                  <textarea
                    id="wal-reason"
                    name="walletActionReason"
                    rows={3}
                    value={reason}
                    onChange={(e) => {
                      setFieldError(null);
                      setReason(e.target.value);
                    }}
                    placeholder={
                      actionMode === 'adjust'
                        ? t('ledgerSagas:drawer.adjustmentReasonPlaceholder')
                        : t('ledgerSagas:drawer.walletReasonPlaceholder')
                    }
                    className={`admin-input resize-none px-3 py-2 text-[13px] ${
                      fieldError?.field === 'reason' ? 'admin-input--error' : ''
                    }`}
                  />
                  {fieldError?.field === 'reason' && (
                    <p role="alert" className="mt-1 text-[12px] font-medium text-danger">
                      {t(`ledgerSagas:${fieldError.messageKey}`)}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>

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
              reason,
            });
          } else if (kind === 'close') {
            onCloseWallet(wallet, reason);
          }
        }}
      />
    </>
  );
}
