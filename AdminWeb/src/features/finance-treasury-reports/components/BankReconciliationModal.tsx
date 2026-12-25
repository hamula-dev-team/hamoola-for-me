import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { ProviderBrandBadge } from '../../finance-providers/index.ts';
import {
  formatTreasuryMoney,
  type TreasuryAccountMonitorDto,
} from '../types/treasuryReports.types.ts';

export interface BankReconciliationModalProps {
  account: TreasuryAccountMonitorDto | null;
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onSubmit: (payload: {
    platformAccountId: string;
    actualReportedBalance: number;
    statementReference?: string;
    notes?: string;
  }) => void;
  onClose: () => void;
}

/** Wide zero-scroll CenteredModal for verifying and certifying actual bank/wallet balance against book balance. */
export function BankReconciliationModal({
  account,
  decimalsMap,
  busy,
  serverError,
  onSubmit,
  onClose,
}: BankReconciliationModalProps) {
  const { t, i18n } = useTranslation(['treasuryReports']);
  const isArabic = i18n.language === 'ar';

  const [actualInput, setActualInput] = useState(
    account ? String(Math.max(0, account.currentLedgerBalance)) : '',
  );
  const [statementRef, setStatementRef] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!account) return null;

  const displayName = isArabic
    ? account.accountDisplayNameAr
    : account.accountDisplayNameEn;
  const numericActual = Number(actualInput);
  const hasValidActual = actualInput.trim() !== '' && Number.isFinite(numericActual) && numericActual >= 0;
  const variance = hasValidActual
    ? numericActual - account.currentLedgerBalance
    : 0;
  const isMatched = hasValidActual && variance === 0;

  const handleSave = () => {
    if (!hasValidActual) {
      setErrorMsg(t('treasuryReports:validation.actualNonNegative'));
      return;
    }
    setErrorMsg(null);
    onSubmit({
      platformAccountId: account.platformAccountId,
      actualReportedBalance: numericActual,
      statementReference: statementRef,
      notes,
    });
  };

  return (
    <CenteredModal
      open={Boolean(account)}
      size="lg"
      title={t('treasuryReports:modals.reconcileTitle')}
      subtitle={`${displayName} (${account.currencyCode})`}
      closeAriaLabel={t('treasuryReports:actions.close')}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleSave}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[11px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
          >
            <AppIcon name="shieldCheck" size="xs" />
            <span>
              {busy
                ? t('treasuryReports:actions.submitting')
                : t('treasuryReports:actions.saveReconciliation')}
            </span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[11px] border border-line bg-surface px-5 text-[13px] font-semibold text-ink-body hover:bg-surface-subtle"
          >
            {t('treasuryReports:actions.cancel')}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {(serverError || errorMsg) && (
          <div
            role="alert"
            className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2 text-[12.5px] font-semibold text-danger-strong"
          >
            {serverError || errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Start Column: Identity + Book Balance + Live Match Indicator */}
          <section className="space-y-3 lg:col-span-6">
            <div className="flex items-center gap-3 rounded-[13px] border border-line-subtle bg-surface-subtle p-3">
              <ProviderBrandBadge
                providerCode={account.providerCode}
                category={account.providerCategory}
                logoUrl={account.providerLogoUrl}
                alt={displayName}
                size="md"
              />
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-bold text-ink">
                  {displayName}
                </p>
                <p
                  dir="ltr"
                  className="font-mono text-[12px] text-ink-muted tabular-nums"
                >
                  {account.accountNumberOrIdentifier}
                </p>
              </div>
            </div>

            <div className="rounded-[13px] border border-line-subtle bg-surface p-3.5 text-center">
              <p className="text-[12px] font-semibold text-ink-muted">
                {t('treasuryReports:modals.bookBalanceBox')}
              </p>
              <p
                dir="ltr"
                className="mt-1.5 font-mono text-[22px] font-bold text-ink tabular-nums"
              >
                {formatTreasuryMoney(
                  account.currentLedgerBalance,
                  decimalsMap,
                  account.currencyCode,
                )}
              </p>
            </div>

            {hasValidActual && (
              <div
                className={`rounded-[13px] border p-3 ${
                  isMatched
                    ? 'border-success-border bg-success-soft text-success-strong'
                    : 'border-warning-border bg-warning-soft text-warning-strong'
                }`}
              >
                <div className="flex items-center gap-2 text-[13px] font-bold">
                  <AppIcon
                    name={isMatched ? 'shieldCheck' : 'alertTriangle'}
                    size="sm"
                  />
                  <span>
                    {isMatched
                      ? t('treasuryReports:modals.reconcileMatchedBanner')
                      : t('treasuryReports:modals.reconcileDiffBanner', {
                          variance: formatTreasuryMoney(
                            variance,
                            decimalsMap,
                            account.currencyCode,
                          ),
                        })}
                  </span>
                </div>
                <p dir="ltr" className="mt-1 font-mono text-[11.5px] font-semibold">
                  {t('treasuryReports:modals.varianceFormula', {
                    variance: formatTreasuryMoney(
                      variance,
                      decimalsMap,
                      account.currencyCode,
                    ),
                  })}
                </p>
              </div>
            )}
          </section>

          {/* End Column: Actual Balance Input + Reference + Auditor Note */}
          <section className="space-y-3 lg:col-span-6">
            <div>
              <label
                htmlFor="rec-actual"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('treasuryReports:modals.actualBalanceInput', {
                  currency: account.currencyCode,
                })}
              </label>
              <input
                id="rec-actual"
                name="actualReportedBalance"
                type="number"
                min="0"
                step="0.01"
                dir="ltr"
                value={actualInput}
                onChange={(e) => {
                  setErrorMsg(null);
                  setActualInput(e.target.value);
                }}
                className="admin-input min-h-[46px] px-3 font-mono text-[15px] font-bold"
              />
            </div>

            <div>
              <label
                htmlFor="rec-ref"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('treasuryReports:modals.statementRefInput')}
              </label>
              <input
                id="rec-ref"
                name="statementReference"
                type="text"
                dir="ltr"
                value={statementRef}
                onChange={(e) => setStatementRef(e.target.value)}
                placeholder="STMT-20261225"
                className="admin-input min-h-[44px] px-3 font-mono text-[13px]"
              />
            </div>

            <div>
              <label
                htmlFor="rec-notes"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('treasuryReports:modals.reconcileNotesInput')}
              </label>
              <textarea
                id="rec-notes"
                name="reconcileNotes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('treasuryReports:modals.reconcileNotesPlaceholder')}
                className="admin-input min-h-[62px] resize-none px-3 py-2 text-[12.5px]"
              />
            </div>

            <p className="text-[11.5px] text-ink-muted">
              {t('treasuryReports:modals.auditSaveHint')}
            </p>
          </section>
        </div>
      </div>
    </CenteredModal>
  );
}
