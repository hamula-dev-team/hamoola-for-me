import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  type PlatformFinancialAccountDto,
  ProviderBrandBadge,
} from '../../finance-providers/index.ts';
import {
  validatePayoutDisburseForm,
  validatePayoutHoldForm,
  validatePayoutRejectOrFailForm,
} from '../schemas/topupsPayoutsValidation.ts';
import {
  formatMoneyAmount,
  isPayoutActionable,
  type PayoutRequestDto,
  type TopUpsPayoutsFieldError,
} from '../types/topupsPayouts.types.ts';

export interface PayoutReviewDrawerProps {
  request: PayoutRequestDto | null;
  platformAccounts: PlatformFinancialAccountDto[];
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onHoldForProcessing: (
    request: PayoutRequestDto,
    platformFinancialAccountId: string,
    reviewNotes?: string,
  ) => void;
  onDisburse: (
    request: PayoutRequestDto,
    payload: {
      platformFinancialAccountId: string;
      externalPayoutReference: string;
      payoutReceiptAttachmentKey?: string;
      reviewNotes?: string;
    },
  ) => void;
  onReject: (request: PayoutRequestDto, reviewNotes: string) => void;
  onFail: (request: PayoutRequestDto, reviewNotes: string) => void;
  onClose: () => void;
}

export function PayoutReviewDrawer({
  request,
  platformAccounts,
  decimalsMap,
  busy,
  serverError,
  onHoldForProcessing,
  onDisburse,
  onReject,
  onFail,
  onClose,
}: PayoutReviewDrawerProps) {
  const { t, i18n } = useTranslation(['topupsPayouts', 'common']);
  const isArabic = i18n.language === 'ar';

  const [selectedPlatformAccountId, setSelectedPlatformAccountId] = useState(
    request?.platformFinancialAccountId ?? '',
  );
  const [externalRef, setExternalRef] = useState(
    request?.externalPayoutReference ?? '',
  );
  const [receiptKey, setReceiptKey] = useState(
    request?.payoutReceiptAttachmentKey ?? '',
  );
  const [reviewNotes, setReviewNotes] = useState('');
  const [rejectingMode, setRejectingMode] = useState<'reject' | 'fail' | null>(
    null,
  );
  const [fieldError, setFieldError] = useState<TopUpsPayoutsFieldError | null>(
    null,
  );
  const [copiedKey, setCopiedKey] = useState<'name' | 'id' | null>(null);

  const actionable = Boolean(request && isPayoutActionable(request.payoutStatus));
  const selfBlocked = Boolean(request?.isSelfOwnedRequest);
  const codeLabel = request
    ? request.requestCode ||
      `#PO-${request.payoutRequestId.slice(0, 6).toUpperCase()}`
    : '';

  const matchingAccounts = request
    ? platformAccounts.filter(
        (acc) =>
          acc.isActive &&
          acc.isAllowedForPayoutSource &&
          acc.currencyCode === request.currencyCode,
      )
    : [];

  const handleCopy = (kind: 'name' | 'id', value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedKey(kind);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleDisburse = () => {
    if (!request) return;
    const err = validatePayoutDisburseForm({
      platformFinancialAccountId: selectedPlatformAccountId,
      externalPayoutReference: externalRef,
      payoutReceiptAttachmentKey: receiptKey,
    });
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    onDisburse(request, {
      platformFinancialAccountId: selectedPlatformAccountId,
      externalPayoutReference: externalRef,
      payoutReceiptAttachmentKey: receiptKey,
      reviewNotes,
    });
  };

  const handleHold = () => {
    if (!request) return;
    const err = validatePayoutHoldForm(selectedPlatformAccountId);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    onHoldForProcessing(request, selectedPlatformAccountId, reviewNotes);
  };

  const handleConfirmRejectOrFail = () => {
    if (!request || !rejectingMode) return;
    const err = validatePayoutRejectOrFailForm(reviewNotes);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    if (rejectingMode === 'reject') {
      onReject(request, reviewNotes);
    } else {
      onFail(request, reviewNotes);
    }
  };

  const footer =
    request && actionable ? (
      rejectingMode ? (
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setRejectingMode(null);
              setFieldError(null);
            }}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary hover:text-ink disabled:opacity-60"
          >
            {t('topupsPayouts:actions.backToReview')}
          </button>
          <button
            type="button"
            disabled={busy || selfBlocked}
            onClick={handleConfirmRejectOrFail}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-danger px-4 text-[13px] font-bold text-on-accent hover:bg-danger-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy
              ? t('topupsPayouts:actions.processing')
              : rejectingMode === 'reject'
                ? t('topupsPayouts:actions.confirmReject')
                : t('topupsPayouts:actions.markFailed')}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={busy || selfBlocked}
            onClick={() => {
              setFieldError(null);
              setRejectingMode(
                request.payoutStatus === 'PendingFinanceReview'
                  ? 'reject'
                  : 'fail',
              );
            }}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-danger-border bg-surface px-3.5 text-[12.5px] font-bold text-danger-strong hover:bg-danger-subtle disabled:cursor-not-allowed disabled:opacity-50"
          >
            {request.payoutStatus === 'PendingFinanceReview'
              ? t('topupsPayouts:actions.rejectRequest')
              : t('topupsPayouts:actions.markFailed')}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {request.payoutStatus === 'PendingFinanceReview' && (
              <button
                type="button"
                disabled={busy || selfBlocked}
                onClick={handleHold}
                className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[12.5px] font-bold text-primary-text hover:border-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('topupsPayouts:actions.holdForProcessing')}
              </button>
            )}

            <button
              type="button"
              disabled={busy || selfBlocked}
              onClick={handleDisburse}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <AppIcon name="check" size="xs" />
              <span>
                {busy
                  ? t('topupsPayouts:actions.processing')
                  : t('topupsPayouts:actions.disburseNow')}
              </span>
            </button>
          </div>
        </div>
      )
    ) : undefined;

  return (
    <SlideOverDrawer
      open={Boolean(request)}
      title={t('topupsPayouts:drawer.payoutTitle', { code: codeLabel })}
      subtitle={request?.ownerDisplayName}
      closeAriaLabel={t('topupsPayouts:drawer.closeAria')}
      onClose={onClose}
      footer={footer}
    >
      {request && (
        <div className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-[13px] font-semibold text-danger-strong"
            >
              {serverError}
            </div>
          )}

          {selfBlocked && actionable && (
            <div className="flex items-start gap-2 rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-warning-strong">
              <AppIcon name="shieldWarning" size="sm" />
              <span>{t('topupsPayouts:drawer.selfApprovalBlocked')}</span>
            </div>
          )}

          {/* Net Payout Breakdown */}
          <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
            <p className="mb-2.5 text-[12px] font-bold text-ink-muted">
              {t('topupsPayouts:drawer.financialBreakdown')}
            </p>
            <div className="space-y-1.5 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">
                  {t('topupsPayouts:drawer.requestedAmount')}
                </span>
                <span dir="ltr" className="font-mono font-semibold text-ink tabular-nums">
                  {formatMoneyAmount(
                    request.requestedAmount,
                    decimalsMap,
                    request.currencyCode,
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">
                  {t('topupsPayouts:drawer.providerFee')}
                </span>
                <span dir="ltr" className="font-mono text-ink-secondary tabular-nums">
                  -{' '}
                  {formatMoneyAmount(
                    request.providerFeeAmount,
                    decimalsMap,
                    request.currencyCode,
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-line-subtle pt-2">
                <span className="font-bold text-ink">
                  {t('topupsPayouts:drawer.netDisbursement')}
                </span>
                <span
                  dir="ltr"
                  className="font-mono text-[16px] font-bold text-primary-text tabular-nums"
                >
                  {formatMoneyAmount(
                    request.netDisbursementAmount,
                    decimalsMap,
                    request.currencyCode,
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Beneficiary Target Details (including Remittance 4-Part Full Name + 9-digit Phone Copy) */}
          <div className="rounded-[14px] border border-line-subtle bg-surface p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-bold text-ink">
                {t('topupsPayouts:drawer.beneficiarySection')}
              </span>
              <span className="rounded-md bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-text">
                {t(`topupsPayouts:methods.${request.payoutMethod}`)}
              </span>
            </div>

            <div className="mb-3 flex items-center gap-2.5">
              <ProviderBrandBadge
                providerCode={request.providerCode}
                category={request.providerCategory}
                logoUrl={request.providerLogoUrl}
                alt={isArabic ? request.providerNameAr : request.providerNameEn}
              />
              <div>
                <p className="text-[13.5px] font-bold text-ink">
                  {isArabic ? request.providerNameAr : request.providerNameEn}
                </p>
                <p className="text-[12px] text-ink-muted">
                  {t(`topupsPayouts:identifierTypes.${request.userIdentifierType}`, {
                    defaultValue: request.userIdentifierType,
                  })}
                </p>
              </div>
            </div>

            <dl className="divide-y divide-line-subtle text-[13px]">
              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-ink-muted">
                  {t('topupsPayouts:drawer.beneficiaryFullName')}
                </dt>
                <dd className="flex items-center gap-2">
                  <span className="font-bold text-ink">
                    {request.userBeneficiaryFullName}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('name', request.userBeneficiaryFullName)
                    }
                    className="admin-btn-press inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-line-subtle bg-surface-subtle px-2 text-[11px] font-semibold text-ink-secondary hover:text-ink"
                  >
                    <AppIcon name="copy" size="xs" />
                    <span>
                      {copiedKey === 'name'
                        ? t('topupsPayouts:actions.copied')
                        : t('topupsPayouts:actions.copy')}
                    </span>
                  </button>
                </dd>
              </div>

              <div className="flex items-center justify-between gap-2 py-2">
                <dt className="text-ink-muted">
                  {t('topupsPayouts:drawer.beneficiaryIdentifier')}
                </dt>
                <dd className="flex items-center gap-2">
                  <span
                    dir="ltr"
                    className="font-mono font-bold text-ink tabular-nums"
                  >
                    {request.userAccountIdentifier}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('id', request.userAccountIdentifier)}
                    className="admin-btn-press inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-line-subtle bg-surface-subtle px-2 text-[11px] font-semibold text-ink-secondary hover:text-ink"
                  >
                    <AppIcon name="copy" size="xs" />
                    <span>
                      {copiedKey === 'id'
                        ? t('topupsPayouts:actions.copied')
                        : t('topupsPayouts:actions.copy')}
                    </span>
                  </button>
                </dd>
              </div>
            </dl>
          </div>

          {/* Payout Controls or Digital Voucher Summary */}
          {actionable ? (
            rejectingMode ? (
              <div>
                <label
                  htmlFor="po-reject-reason"
                  className="mb-1.5 block text-[13px] font-bold text-ink"
                >
                  {t('topupsPayouts:drawer.rejectReasonLabel')}
                </label>
                <textarea
                  id="po-reject-reason"
                  name="payoutRejectNotes"
                  rows={3}
                  value={reviewNotes}
                  onChange={(e) => {
                    setFieldError(null);
                    setReviewNotes(e.target.value);
                  }}
                  placeholder={t('topupsPayouts:drawer.rejectReasonPlaceholder')}
                  className={`admin-input resize-none px-3 py-2.5 text-[13.5px] ${
                    fieldError?.field === 'reviewNotes' ? 'admin-input--error' : ''
                  }`}
                />
                {fieldError?.field === 'reviewNotes' && (
                  <p role="alert" className="mt-1.5 text-[12px] font-medium text-danger">
                    {t(`topupsPayouts:${fieldError.messageKey}`)}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3.5">
                <div>
                  <label
                    htmlFor="po-platform-account"
                    className="mb-1.5 block text-[13px] font-bold text-ink"
                  >
                    {t('topupsPayouts:drawer.selectPlatformAccount', {
                      currency: request.currencyCode,
                    })}
                  </label>
                  {matchingAccounts.length === 0 ? (
                    <p className="rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12.5px] font-semibold text-warning-strong">
                      {t('topupsPayouts:drawer.noPayoutAccounts', {
                        currency: request.currencyCode,
                      })}
                    </p>
                  ) : (
                    <SearchableSelect
                      id="po-platform-account"
                      name="platformFinancialAccountId"
                      value={selectedPlatformAccountId}
                      onValueChange={(value) => {
                        setFieldError(null);
                        setSelectedPlatformAccountId(value);
                      }}
                      className={`admin-input px-3 text-[13.5px] ${
                        fieldError?.field === 'platformFinancialAccountId'
                          ? 'admin-input--error'
                          : ''
                      }`}
                    >
                      <option value="">
                        {t('topupsPayouts:drawer.selectPlaceholder')}
                      </option>
                      {matchingAccounts.map((acc) => (
                        <option
                          key={acc.platformAccountId}
                          value={acc.platformAccountId}
                        >
                          {isArabic
                            ? acc.accountDisplayNameAr
                            : acc.accountDisplayNameEn}{' '}
                          ({acc.accountNumberOrIdentifier})
                        </option>
                      ))}
                    </SearchableSelect>
                  )}
                  {fieldError?.field === 'platformFinancialAccountId' && (
                    <p role="alert" className="mt-1.5 text-[12px] font-medium text-danger">
                      {t(`topupsPayouts:${fieldError.messageKey}`)}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="po-external-ref"
                    className="mb-1.5 block text-[13px] font-bold text-ink"
                  >
                    {t('topupsPayouts:drawer.externalPayoutRefLabel')}
                  </label>
                  <input
                    id="po-external-ref"
                    name="externalPayoutReference"
                    type="text"
                    dir="ltr"
                    value={externalRef}
                    onChange={(e) => {
                      setFieldError(null);
                      setExternalRef(e.target.value);
                    }}
                    placeholder={t(
                      'topupsPayouts:drawer.externalPayoutRefPlaceholder',
                    )}
                    className={`admin-input px-3 font-mono text-[13.5px] ${
                      fieldError?.field === 'externalPayoutReference'
                        ? 'admin-input--error'
                        : ''
                    }`}
                  />
                  {fieldError?.field === 'externalPayoutReference' && (
                    <p role="alert" className="mt-1.5 text-[12px] font-medium text-danger">
                      {t(`topupsPayouts:${fieldError.messageKey}`)}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="po-receipt-key"
                    className="mb-1.5 block text-[13px] font-semibold text-ink"
                  >
                    {t('topupsPayouts:drawer.payoutReceiptLabel')}
                  </label>
                  <input
                    id="po-receipt-key"
                    name="payoutReceiptAttachmentKey"
                    type="text"
                    dir="ltr"
                    value={receiptKey}
                    onChange={(e) => {
                      setFieldError(null);
                      setReceiptKey(e.target.value);
                    }}
                    placeholder={t('topupsPayouts:drawer.payoutReceiptPlaceholder')}
                    className={`admin-input px-3 font-mono text-[13px] ${
                      fieldError?.field === 'payoutReceiptAttachmentKey'
                        ? 'admin-input--error'
                        : ''
                    }`}
                  />
                  {fieldError?.field === 'payoutReceiptAttachmentKey' && (
                    <p role="alert" className="mt-1.5 text-[12px] font-medium text-danger">
                      {t(`topupsPayouts:${fieldError.messageKey}`)}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="po-review-note"
                    className="mb-1.5 block text-[13px] font-semibold text-ink"
                  >
                    {t('topupsPayouts:drawer.optionalReviewNote')}
                  </label>
                  <input
                    id="po-review-note"
                    name="payoutReviewNote"
                    type="text"
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    className="admin-input px-3 text-[13.5px]"
                  />
                </div>
              </div>
            )
          ) : (
            <div className="space-y-2.5 rounded-[14px] border border-line-subtle bg-surface-subtle p-4 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-ink">
                  {t('topupsPayouts:drawer.voucherTitle')}
                </span>
                <StatusBadge
                  label={t(`topupsPayouts:payoutStatuses.${request.payoutStatus}`)}
                  tone={
                    request.payoutStatus === 'Disbursed' ? 'success' : 'danger'
                  }
                />
              </div>

              {request.externalPayoutReference && (
                <p className="flex items-center justify-between">
                  <span className="text-ink-muted">
                    {t('topupsPayouts:drawer.externalRef')}
                  </span>
                  <span dir="ltr" className="font-mono font-bold text-ink">
                    {request.externalPayoutReference}
                  </span>
                </p>
              )}

              {request.settlementLedgerCommitId && (
                <p className="flex items-center justify-between">
                  <span className="text-ink-muted">
                    {t('topupsPayouts:drawer.ledgerCommit')}
                  </span>
                  <span dir="ltr" className="font-mono font-semibold text-ink">
                    #{request.settlementLedgerCommitId.slice(0, 8)}
                  </span>
                </p>
              )}

              {request.disbursedAtUtc && (
                <p className="flex items-center justify-between">
                  <span className="text-ink-muted">
                    {t('topupsPayouts:drawer.disbursedAt')}
                  </span>
                  <span dir="ltr" className="tabular-nums text-ink">
                    {new Date(request.disbursedAtUtc).toLocaleString()}
                  </span>
                </p>
              )}

              {request.payoutReceiptPreviewUrl && (
                <img
                  src={request.payoutReceiptPreviewUrl}
                  alt={t('topupsPayouts:drawer.receiptTitle')}
                  className="mt-2 max-h-48 w-full rounded-[10px] border border-line-subtle object-contain"
                />
              )}

              {request.reviewNotes && (
                <p className="border-t border-line-subtle pt-2 text-ink-body">
                  <span className="font-semibold text-ink-muted">
                    {t('topupsPayouts:drawer.decisionNotes')}:{' '}
                  </span>
                  {request.reviewNotes}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </SlideOverDrawer>
  );
}
