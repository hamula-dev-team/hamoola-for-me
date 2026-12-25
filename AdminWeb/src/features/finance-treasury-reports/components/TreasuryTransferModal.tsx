import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import {
  SearchableSelect,
  type SearchableSelectItem,
} from '../../../shared/components/ui/SearchableSelect.tsx';
import {
  formatTreasuryMoney,
  type TreasuryAccountMonitorDto,
} from '../types/treasuryReports.types.ts';

export interface TreasuryTransferModalProps {
  open: boolean;
  currencyCode: string;
  accounts: TreasuryAccountMonitorDto[];
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onSubmit: (payload: {
    sourcePlatformAccountId: string;
    destinationPlatformAccountId: string;
    amount: number;
    transferFeeAmount: number;
    externalReference: string;
    notes: string;
  }) => void;
  onClose: () => void;
}

/** Wide zero-scroll CenteredModal for recording transfers between two Hamoola treasury accounts. */
export function TreasuryTransferModal({
  open,
  currencyCode,
  accounts,
  decimalsMap,
  busy,
  serverError,
  onSubmit,
  onClose,
}: TreasuryTransferModalProps) {
  const { t, i18n } = useTranslation(['treasuryReports']);
  const isArabic = i18n.language === 'ar';

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.isActive && a.currencyCode === currencyCode),
    [accounts, currencyCode],
  );

  const [sourceId, setSourceId] = useState(
    () =>
      activeAccounts.find((a) => a.currentLedgerBalance > 0)?.platformAccountId ??
      activeAccounts[0]?.platformAccountId ??
      '',
  );
  const [destId, setDestId] = useState(
    () =>
      activeAccounts.find((a) => a.platformAccountId !== sourceId)
        ?.platformAccountId ?? '',
  );
  const [amount, setAmount] = useState('');
  const [fee, setFee] = useState('0');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sourceAcc = activeAccounts.find((a) => a.platformAccountId === sourceId);
  const destAcc = activeAccounts.find((a) => a.platformAccountId === destId);

  const numericAmount = Number(amount);
  const numericFee = Number(fee || '0');
  const validNums =
    Number.isFinite(numericAmount) &&
    numericAmount > 0 &&
    Number.isFinite(numericFee) &&
    numericFee >= 0;

  const afterSource = sourceAcc
    ? sourceAcc.currentLedgerBalance - (validNums ? numericAmount + numericFee : 0)
    : 0;
  const afterDest = destAcc
    ? destAcc.currentLedgerBalance + (validNums ? numericAmount : 0)
    : 0;

  const buildItems = (list: TreasuryAccountMonitorDto[]): SearchableSelectItem[] =>
    list.map((acc) => {
      const label = isArabic
        ? acc.accountDisplayNameAr
        : acc.accountDisplayNameEn;
      return {
        value: acc.platformAccountId,
        label,
        subtitle: `${acc.accountNumberOrIdentifier} • ${formatTreasuryMoney(
          acc.currentLedgerBalance,
          decimalsMap,
          currencyCode,
        )}`,
        keywords: `${label} ${acc.providerNameAr} ${acc.providerNameEn} ${acc.accountNumberOrIdentifier}`,
        leading: (
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line-subtle bg-logo-plate p-0.5">
            <PaymentBrandIcon
              providerCode={acc.providerCode}
              logoUrl={acc.providerLogoUrl}
              alt={label}
              size={18}
            />
          </span>
        ),
      };
    });

  const handleConfirm = () => {
    if (!sourceId) {
      setErrorMsg(t('treasuryReports:validation.sourceRequired'));
      return;
    }
    if (!destId) {
      setErrorMsg(t('treasuryReports:validation.destRequired'));
      return;
    }
    if (sourceId === destId) {
      setErrorMsg(t('treasuryReports:validation.sameAccount'));
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setErrorMsg(t('treasuryReports:validation.amountPositive'));
      return;
    }
    if (!Number.isFinite(numericFee) || numericFee < 0) {
      setErrorMsg(t('treasuryReports:validation.feeNonNegative'));
      return;
    }
    if (sourceAcc && numericAmount + numericFee > sourceAcc.currentLedgerBalance) {
      setErrorMsg(t('treasuryReports:validation.insufficientSource'));
      return;
    }
    if (reference.trim().length < 3) {
      setErrorMsg(t('treasuryReports:validation.refMin3'));
      return;
    }
    if (notes.trim().length < 5) {
      setErrorMsg(t('treasuryReports:validation.notesMin5'));
      return;
    }

    setErrorMsg(null);
    onSubmit({
      sourcePlatformAccountId: sourceId,
      destinationPlatformAccountId: destId,
      amount: numericAmount,
      transferFeeAmount: numericFee,
      externalReference: reference,
      notes,
    });
  };

  return (
    <CenteredModal
      open={open}
      size="xl"
      title={t('treasuryReports:modals.transferTitle')}
      subtitle={t('treasuryReports:modals.transferSubtitle', {
        currency: currencyCode,
      })}
      closeAriaLabel={t('treasuryReports:actions.close')}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleConfirm}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[11px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
          >
            <AppIcon name="refresh" size="xs" />
            <span>
              {busy
                ? t('treasuryReports:actions.submitting')
                : t('treasuryReports:actions.confirmTransfer')}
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
          {/* Start Column: Source -> Destination Pickers + Live Before/After Impact */}
          <section className="space-y-3 lg:col-span-6">
            <div>
              <label
                htmlFor="tr-source-account"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('treasuryReports:modals.sourceAccount')}
              </label>
              <SearchableSelect
                id="tr-source-account"
                name="sourcePlatformAccountId"
                value={sourceId}
                items={buildItems(activeAccounts)}
                emptyPrompt={t('treasuryReports:modals.sourcePrompt')}
                onValueChange={(val) => {
                  setErrorMsg(null);
                  setSourceId(val);
                }}
                className="admin-input min-h-[46px] px-3 text-[13px]"
              />
            </div>

            <div className="flex justify-center">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-primary-border bg-primary-soft text-primary-text">
                <AppIcon name="chevronDown" size="xs" />
              </span>
            </div>

            <div>
              <label
                htmlFor="tr-dest-account"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('treasuryReports:modals.destinationAccount')}
              </label>
              <SearchableSelect
                id="tr-dest-account"
                name="destinationPlatformAccountId"
                value={destId}
                items={buildItems(
                  activeAccounts.filter((a) => a.platformAccountId !== sourceId),
                )}
                emptyPrompt={t('treasuryReports:modals.destinationPrompt')}
                onValueChange={(val) => {
                  setErrorMsg(null);
                  setDestId(val);
                }}
                className="admin-input min-h-[46px] px-3 text-[13px]"
              />
            </div>

            {/* Live Impact Preview */}
            <div className="grid grid-cols-2 gap-2.5 rounded-[13px] border border-line-subtle bg-surface-subtle p-3">
              <div>
                <p className="text-[11.5px] font-semibold text-ink-muted">
                  {t('treasuryReports:modals.afterTransferSource')}
                </p>
                <p
                  dir="ltr"
                  className={`mt-1 font-mono text-[14.5px] font-bold tabular-nums ${
                    afterSource < 0 ? 'text-danger-strong' : 'text-ink'
                  }`}
                >
                  {sourceAcc
                    ? formatTreasuryMoney(afterSource, decimalsMap, currencyCode)
                    : '—'}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] font-semibold text-ink-muted">
                  {t('treasuryReports:modals.afterTransferDest')}
                </p>
                <p
                  dir="ltr"
                  className="mt-1 font-mono text-[14.5px] font-bold text-success-strong tabular-nums"
                >
                  {destAcc
                    ? formatTreasuryMoney(afterDest, decimalsMap, currencyCode)
                    : '—'}
                </p>
              </div>
            </div>
          </section>

          {/* End Column: Amount, Fee, Reference & Audit Reason */}
          <section className="space-y-3 lg:col-span-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="tr-amount"
                  className="mb-1 block text-[12.5px] font-bold text-ink"
                >
                  {t('treasuryReports:modals.transferAmount', {
                    currency: currencyCode,
                  })}
                </label>
                <input
                  id="tr-amount"
                  name="transferAmount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  dir="ltr"
                  value={amount}
                  onChange={(e) => {
                    setErrorMsg(null);
                    setAmount(e.target.value);
                  }}
                  className="admin-input min-h-[44px] px-3 font-mono text-[13.5px]"
                />
              </div>

              <div>
                <label
                  htmlFor="tr-fee"
                  className="mb-1 block text-[12.5px] font-bold text-ink"
                >
                  {t('treasuryReports:modals.transferFee', {
                    currency: currencyCode,
                  })}
                </label>
                <input
                  id="tr-fee"
                  name="transferFeeAmount"
                  type="number"
                  min="0"
                  step="0.01"
                  dir="ltr"
                  value={fee}
                  onChange={(e) => {
                    setErrorMsg(null);
                    setFee(e.target.value);
                  }}
                  className="admin-input min-h-[44px] px-3 font-mono text-[13.5px]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="tr-ref"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('treasuryReports:modals.transferRef')}
              </label>
              <input
                id="tr-ref"
                name="externalReference"
                type="text"
                dir="ltr"
                value={reference}
                onChange={(e) => {
                  setErrorMsg(null);
                  setReference(e.target.value);
                }}
                placeholder="TRF-KUR-2026-8841"
                className="admin-input min-h-[44px] px-3 font-mono text-[13px]"
              />
            </div>

            <div>
              <label
                htmlFor="tr-notes"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('treasuryReports:modals.transferNotes')}
              </label>
              <textarea
                id="tr-notes"
                name="transferNotes"
                rows={2}
                value={notes}
                onChange={(e) => {
                  setErrorMsg(null);
                  setNotes(e.target.value);
                }}
                placeholder={t('treasuryReports:modals.transferNotesPlaceholder')}
                className="admin-input min-h-[62px] resize-none px-3 py-2 text-[12.5px]"
              />
            </div>

            <div className="flex items-center gap-2 rounded-[11px] border border-primary-border bg-primary-soft px-3 py-2 text-[11.5px] font-medium text-primary-text">
              <AppIcon name="info" size="xs" />
              <span>{t('treasuryReports:modals.transferInfoNote')}</span>
            </div>
          </section>
        </div>
      </div>
    </CenteredModal>
  );
}
