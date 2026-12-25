import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import {
  SearchableSelect,
  type SearchableSelectItem,
} from '../../../shared/components/ui/SearchableSelect.tsx';
import {
  formatTreasuryMoney,
  type TreasuryAccountMonitorDto,
} from '../types/treasuryReports.types.ts';

export interface TreasuryFundingModalProps {
  open: boolean;
  currencyCode: string;
  accounts: TreasuryAccountMonitorDto[];
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onSubmit: (payload: {
    targetPlatformAccountId: string;
    amount: number;
    externalReference: string;
    notes: string;
  }) => void;
  onClose: () => void;
}

/** SuperAdmin-only zero-scroll CenteredModal for recording opening treasury balance or capital funding. */
export function TreasuryFundingModal({
  open,
  currencyCode,
  accounts,
  decimalsMap,
  busy,
  serverError,
  onSubmit,
  onClose,
}: TreasuryFundingModalProps) {
  const { t, i18n } = useTranslation(['treasuryReports']);
  const isArabic = i18n.language === 'ar';

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.isActive && a.currencyCode === currencyCode),
    [accounts, currencyCode],
  );

  const [targetId, setTargetId] = useState(
    () =>
      activeAccounts.find((a) => a.currentLedgerBalance < 0)?.platformAccountId ??
      activeAccounts[0]?.platformAccountId ??
      '',
  );
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const items: SearchableSelectItem[] = activeAccounts.map((acc) => {
    const label = isArabic ? acc.accountDisplayNameAr : acc.accountDisplayNameEn;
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

  const handleRequestConfirm = () => {
    const num = Number(amount);
    if (!targetId) {
      setErrorMsg(t('treasuryReports:modals.targetPrompt'));
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setErrorMsg(t('treasuryReports:validation.amountPositive'));
      return;
    }
    if (reference.trim().length < 3) {
      setErrorMsg(t('treasuryReports:validation.refMin3'));
      return;
    }
    if (notes.trim().length < 10) {
      setErrorMsg(t('treasuryReports:validation.fundingNotesMin10'));
      return;
    }
    setErrorMsg(null);
    setConfirmOpen(true);
  };

  return (
    <>
      <CenteredModal
        open={open}
        size="lg"
        title={t('treasuryReports:modals.fundingTitle')}
        subtitle={t('treasuryReports:modals.fundingSubtitle')}
        closeAriaLabel={t('treasuryReports:actions.close')}
        onClose={onClose}
        footer={
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleRequestConfirm}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-2 rounded-[11px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-60"
            >
              <AppIcon name="shieldCheck" size="xs" />
              <span>
                {busy
                  ? t('treasuryReports:actions.submitting')
                  : t('treasuryReports:actions.confirmFunding')}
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="fnd-target"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('treasuryReports:modals.targetAccount')}
              </label>
              <SearchableSelect
                id="fnd-target"
                name="targetPlatformAccountId"
                value={targetId}
                items={items}
                emptyPrompt={t('treasuryReports:modals.targetPrompt')}
                onValueChange={(val) => {
                  setErrorMsg(null);
                  setTargetId(val);
                }}
                className="admin-input min-h-[46px] px-3 text-[13px]"
              />
            </div>

            <div>
              <label
                htmlFor="fnd-amount"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('treasuryReports:modals.fundingAmount', {
                  currency: currencyCode,
                })}
              </label>
              <input
                id="fnd-amount"
                name="fundingAmount"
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
                htmlFor="fnd-ref"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('treasuryReports:modals.fundingRef')}
              </label>
              <input
                id="fnd-ref"
                name="fundingReference"
                type="text"
                dir="ltr"
                value={reference}
                onChange={(e) => {
                  setErrorMsg(null);
                  setReference(e.target.value);
                }}
                placeholder="CAP-2026-01"
                className="admin-input min-h-[44px] px-3 font-mono text-[13px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="fnd-notes"
                className="mb-1 block text-[12.5px] font-bold text-ink"
              >
                {t('treasuryReports:modals.fundingNotes')}
              </label>
              <textarea
                id="fnd-notes"
                name="fundingNotes"
                rows={2}
                value={notes}
                onChange={(e) => {
                  setErrorMsg(null);
                  setNotes(e.target.value);
                }}
                placeholder={t('treasuryReports:modals.fundingNotesPlaceholder')}
                className="admin-input min-h-[64px] resize-none px-3 py-2 text-[12.5px]"
              />
            </div>
          </div>
        </div>
      </CenteredModal>

      <ConfirmDialog
        open={confirmOpen}
        tone="warning"
        title={t('treasuryReports:modals.fundingConfirmTitle')}
        description={t('treasuryReports:modals.fundingConfirmDesc')}
        confirmLabel={t('treasuryReports:actions.confirmFunding')}
        cancelLabel={t('treasuryReports:actions.cancel')}
        busy={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          onSubmit({
            targetPlatformAccountId: targetId,
            amount: Number(amount),
            externalReference: reference,
            notes,
          });
        }}
      />
    </>
  );
}
