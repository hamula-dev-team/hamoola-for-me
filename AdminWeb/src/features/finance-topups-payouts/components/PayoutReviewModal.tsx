import { type ChangeEvent, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getActiveAdminToken } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import {
  SearchableSelect,
  type SearchableSelectItem,
} from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  type FinancialProviderDto,
  type PlatformFinancialAccountDto,
  ProviderBrandBadge,
} from '../../finance-providers/index.ts';
import { formatOwnerRoleLabel } from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import { topupsPayoutsApi } from '../api/topupsPayoutsApi.ts';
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

export interface PayoutReviewModalProps {
  request: PayoutRequestDto | null;
  platformAccounts: PlatformFinancialAccountDto[];
  providers: FinancialProviderDto[];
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

/** Wide rectangular zero-scroll centered dialog for executing or releasing customer payouts. */
export function PayoutReviewModal({
  request,
  platformAccounts,
  providers,
  decimalsMap,
  busy,
  serverError,
  onHoldForProcessing,
  onDisburse,
  onReject,
  onFail,
  onClose,
}: PayoutReviewModalProps) {
  const { t, i18n } = useTranslation(['topupsPayouts', 'userAccounts', 'common']);
  const isArabic = i18n.language === 'ar';

  const matchingAccounts = useMemo(
    () =>
      request
        ? platformAccounts.filter(
            (acc) =>
              acc.isActive &&
              acc.isAllowedForPayoutSource &&
              acc.currencyCode === request.currencyCode,
          )
        : [],
    [platformAccounts, request],
  );

  const providersById = useMemo(
    () => new Map(providers.map((p) => [p.providerId, p])),
    [providers],
  );

  const defaultTreasuryAccountId = useMemo(() => {
    if (!request) return '';
    if (request.platformFinancialAccountId) return request.platformFinancialAccountId;
    const sameProvider = matchingAccounts.find(
      (a) => a.financialProviderId === request.financialProviderId,
    );
    return sameProvider?.platformAccountId ?? matchingAccounts[0]?.platformAccountId ?? '';
  }, [matchingAccounts, request]);

  const [selectedPlatformAccountId, setSelectedPlatformAccountId] = useState(
    defaultTreasuryAccountId,
  );
  const [externalRef, setExternalRef] = useState(
    request?.externalPayoutReference ?? '',
  );
  const [receiptKey, setReceiptKey] = useState(
    request?.payoutReceiptAttachmentKey ?? '',
  );
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadingVoucher, setUploadingVoucher] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [rejectingMode, setRejectingMode] = useState<'reject' | 'fail' | null>(
    null,
  );
  const [fieldError, setFieldError] = useState<TopUpsPayoutsFieldError | null>(
    null,
  );
  const [copiedKey, setCopiedKey] = useState<'name' | 'id' | null>(null);
  const [voucherBlobUrl, setVoucherBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    const previewUrl = request?.payoutReceiptPreviewUrl;
    if (
      !previewUrl ||
      previewUrl.startsWith('http://') ||
      previewUrl.startsWith('https://')
    ) {
      return;
    }
    let active = true;
    let createdUrl: string | null = null;
    const token = getActiveAdminToken();
    void fetch(previewUrl, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active) return;
        if (blob) {
          createdUrl = URL.createObjectURL(blob);
          setVoucherBlobUrl(createdUrl);
        }
      })
      .catch(() => {
        if (active) setVoucherBlobUrl(null);
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [request?.payoutReceiptPreviewUrl]);

  if (!request) return null;

  const resolvedVoucherUrl =
    request.payoutReceiptPreviewUrl &&
    (request.payoutReceiptPreviewUrl.startsWith('http://') ||
      request.payoutReceiptPreviewUrl.startsWith('https://'))
      ? request.payoutReceiptPreviewUrl
      : voucherBlobUrl;

  const actionable = isPayoutActionable(request.payoutStatus);
  const selfBlocked = Boolean(request.isSelfOwnedRequest);
  const codeLabel =
    request.requestCode ||
    `PAY-${request.payoutRequestId.slice(0, 6).toUpperCase()}`;

  const quickReasons = t('topupsPayouts:quickReasons.payout', {
    returnObjects: true,
  }) as string[];

  const selectedTreasuryAccount = matchingAccounts.find(
    (a) => a.platformAccountId === selectedPlatformAccountId,
  );
  const selectedTreasuryBalance = selectedTreasuryAccount?.ledgerBalance ?? 0;
  const hasInsufficientTreasury = Boolean(
    selectedTreasuryAccount &&
      selectedTreasuryBalance < request.netDisbursementAmount,
  );

  const treasurySelectItems: SearchableSelectItem[] = matchingAccounts.map(
    (acc) => {
      const prov = providersById.get(acc.financialProviderId);
      const label = isArabic
        ? acc.accountDisplayNameAr
        : acc.accountDisplayNameEn;
      const accBal = acc.ledgerBalance ?? 0;
      const enough = accBal >= request.netDisbursementAmount;
      return {
        value: acc.platformAccountId,
        label,
        subtitle: `${acc.accountNumberOrIdentifier} • ${formatMoneyAmount(accBal, decimalsMap, acc.currencyCode)}`,
        keywords: `${prov?.providerCode ?? ''} ${acc.accountDisplayNameAr} ${acc.accountDisplayNameEn} ${acc.accountNumberOrIdentifier}`,
        leading: (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-line-subtle bg-logo-plate p-0.5">
            <PaymentBrandIcon
              providerCode={prov?.providerCode ?? ''}
              logoUrl={prov?.logoUrl}
              alt={label}
              size={18}
              fallback={<AppIcon name="building" size="xs" />}
            />
          </span>
        ),
        badge: (
          <span
            dir="ltr"
            className={`rounded px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums ${
              enough
                ? 'bg-success-soft text-success-strong'
                : 'bg-danger-subtle text-danger-strong'
            }`}
          >
            {formatMoneyAmount(accBal, decimalsMap, acc.currencyCode)}
          </span>
        ),
      };
    },
  );

  const handleCopy = (kind: 'name' | 'id', value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedKey(kind);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleVoucherFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setUploadingVoucher(true);
    try {
      const res = await topupsPayoutsApi.uploadPayoutVoucher(file);
      setReceiptKey(res.receiptAttachmentKey);
      setUploadedFileName(file.name);
    } catch {
      setUploadError(t('topupsPayouts:validation.receiptAttachmentInvalid'));
    } finally {
      setUploadingVoucher(false);
    }
  };

  const handleDisburse = () => {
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
      payoutReceiptAttachmentKey: receiptKey || undefined,
      reviewNotes,
    });
  };

  const handleHold = () => {
    const err = validatePayoutHoldForm(selectedPlatformAccountId);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    onHoldForProcessing(request, selectedPlatformAccountId, reviewNotes);
  };

  const handleConfirmRejectOrFail = () => {
    if (!rejectingMode) return;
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

  const footer = actionable ? (
    rejectingMode ? (
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setRejectingMode(null);
            setFieldError(null);
          }}
          className="admin-btn-press inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-body hover:bg-surface-subtle disabled:opacity-60"
        >
          {t('topupsPayouts:actions.backToReview')}
        </button>
        <button
          type="button"
          disabled={busy || selfBlocked}
          onClick={handleConfirmRejectOrFail}
          className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-danger px-5 text-[13px] font-bold text-on-accent hover:bg-danger-hover disabled:cursor-not-allowed disabled:opacity-60"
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
          className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-danger-border bg-surface px-4 text-[12.5px] font-bold text-danger-strong hover:bg-danger-subtle disabled:cursor-not-allowed disabled:opacity-50"
        >
          {request.payoutStatus === 'PendingFinanceReview'
            ? t('topupsPayouts:actions.rejectRequest')
            : t('topupsPayouts:actions.markFailed')}
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {request.payoutStatus === 'PendingFinanceReview' && (
            <button
              type="button"
              disabled={busy || selfBlocked || matchingAccounts.length === 0}
              onClick={handleHold}
              className="admin-btn-press inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-primary-border bg-primary-soft px-4 text-[12.5px] font-bold text-primary-text hover:border-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('topupsPayouts:actions.holdForProcessing')}
            </button>
          )}

          <button
            type="button"
            disabled={
              busy ||
              uploadingVoucher ||
              selfBlocked ||
              matchingAccounts.length === 0 ||
              hasInsufficientTreasury
            }
            onClick={handleDisburse}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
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
  ) : (
    <div className="flex justify-end">
      <button
        type="button"
        onClick={onClose}
        className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-5 text-[13px] font-semibold text-ink-body hover:bg-surface-subtle"
      >
        {t('common:actions.close')}
      </button>
    </div>
  );

  return (
    <CenteredModal
      open
      size="2xl"
      title={t('topupsPayouts:drawer.payoutTitle', { code: codeLabel })}
      subtitle={`${request.ownerDisplayName} • ${formatOwnerRoleLabel(request.ownerRoleLabel, t)}`}
      closeAriaLabel={t('topupsPayouts:drawer.closeAria')}
      onClose={onClose}
      footer={footer}
    >
      <div className="space-y-3">
        {(serverError || uploadError) && (
          <div
            role="alert"
            className="rounded-[10px] border border-danger-border bg-danger-subtle px-3.5 py-2 text-[12.5px] font-semibold text-danger-strong"
          >
            {serverError || uploadError}
          </div>
        )}

        {selfBlocked && actionable && (
          <div className="flex items-center gap-2 rounded-[10px] border border-warning-border bg-warning-soft px-3.5 py-2 text-[12.5px] font-semibold text-warning-strong">
            <AppIcon name="shieldWarning" size="sm" />
            <span>{t('topupsPayouts:drawer.selfApprovalBlocked')}</span>
          </div>
        )}

        {/* Balanced 2-Column Rectangular Grid (6 / 6) — Zero Scroll on Desktop */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Column 1: Financial Breakdown + Verified Beneficiary Account */}
          <div className="flex flex-col justify-between gap-3 lg:col-span-6">
            <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-bold text-ink-muted">
                  {t('topupsPayouts:drawer.financialBreakdown')}
                </span>
                <StatusBadge
                  label={t(`topupsPayouts:payoutStatuses.${request.payoutStatus}`)}
                  tone={
                    request.payoutStatus === 'Disbursed'
                      ? 'success'
                      : request.payoutStatus === 'ApprovedProcessing'
                        ? 'warning'
                        : request.payoutStatus === 'PendingFinanceReview'
                          ? 'info'
                          : 'danger'
                  }
                />
              </div>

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
                    className="font-mono text-[18px] font-extrabold text-primary-text tabular-nums"
                  >
                    {formatMoneyAmount(
                      request.netDisbursementAmount,
                      decimalsMap,
                      request.currencyCode,
                    )}
                  </span>
                </div>
              </div>

              <p className="mt-2 border-t border-line-subtle pt-2 text-[11.5px] font-semibold text-ink-secondary">
                {t('topupsPayouts:drawer.walletHeldAndAvail', {
                  held: formatMoneyAmount(
                    request.walletHeldBalance ?? 0,
                    decimalsMap,
                    request.currencyCode,
                  ),
                  available: formatMoneyAmount(
                    request.walletAvailableBalance ?? 0,
                    decimalsMap,
                    request.currencyCode,
                  ),
                })}
              </p>
            </div>

            {/* Verified Beneficiary Card with One-Click Copy */}
            <div className="rounded-[14px] border border-line-subtle bg-surface p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-ink">
                  {t('topupsPayouts:drawer.beneficiarySection')}
                </span>
                <span className="rounded-md bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-text">
                  {t(`topupsPayouts:methods.${request.payoutMethod}`)}
                </span>
              </div>

              <div className="mb-2.5 flex items-center gap-2.5">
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
                  <p className="text-[11.5px] text-ink-muted">
                    {t(`topupsPayouts:identifierTypes.${request.userIdentifierType}`, {
                      defaultValue: request.userIdentifierType,
                    })}
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-line-subtle text-[12.5px]">
                <div className="flex items-center justify-between gap-2 py-2">
                  <dt className="text-ink-muted">
                    {t('topupsPayouts:drawer.beneficiaryFullName')}
                  </dt>
                  <dd className="flex items-center gap-1.5">
                    <span className="font-bold text-ink">
                      {request.userBeneficiaryFullName}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy('name', request.userBeneficiaryFullName)
                      }
                      className="inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-line-subtle bg-surface-subtle px-1.5 text-[10.5px] font-semibold text-ink-secondary hover:text-ink"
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

                <div className="flex items-center justify-between gap-2 pt-2">
                  <dt className="text-ink-muted">
                    {t('topupsPayouts:drawer.beneficiaryIdentifier')}
                  </dt>
                  <dd className="flex items-center gap-1.5">
                    <span
                      dir="ltr"
                      className="font-mono font-bold text-ink tabular-nums"
                    >
                      {request.userAccountIdentifier}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('id', request.userAccountIdentifier)}
                      className="inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-line-subtle bg-surface-subtle px-1.5 text-[10.5px] font-semibold text-ink-secondary hover:text-ink"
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
          </div>

          {/* Column 2: Treasury Source Execution OR Release / Voucher Summary */}
          <div className="flex flex-col justify-between gap-3 lg:col-span-6">
            {actionable ? (
              rejectingMode ? (
                <div className="space-y-2.5 rounded-[14px] border border-danger-border bg-surface p-3.5">
                  <p className="rounded-[10px] border border-primary-border bg-primary-soft/60 px-3 py-2 text-[12px] font-semibold text-primary-text">
                    {t('topupsPayouts:drawer.payoutRefundNotice')}
                  </p>

                  <label
                    htmlFor="po-reject-reason"
                    className="block text-[12.5px] font-bold text-ink"
                  >
                    {t('topupsPayouts:drawer.rejectReasonLabel')}
                  </label>

                  <div className="flex flex-wrap gap-1.5">
                    {Array.isArray(quickReasons) &&
                      quickReasons.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            setFieldError(null);
                            setReviewNotes(chip);
                          }}
                          className="cursor-pointer rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-[11.5px] font-semibold text-ink-secondary transition hover:border-danger hover:text-danger-strong"
                        >
                          {chip}
                        </button>
                      ))}
                  </div>

                  <textarea
                    id="po-reject-reason"
                    rows={2}
                    value={reviewNotes}
                    onChange={(e) => {
                      setFieldError(null);
                      setReviewNotes(e.target.value);
                    }}
                    placeholder={t('topupsPayouts:drawer.rejectReasonPlaceholder')}
                    className={`admin-input resize-none text-[13px] ${
                      fieldError?.field === 'reviewNotes' ? 'admin-input--error' : ''
                    }`}
                  />
                  {fieldError?.field === 'reviewNotes' && (
                    <p role="alert" className="text-[12px] font-semibold text-danger-strong">
                      {t(`topupsPayouts:${fieldError.messageKey}`)}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface p-3.5">
                  <div>
                    <label
                      htmlFor="po-platform-account"
                      className="mb-1 block text-[12.5px] font-bold text-ink"
                    >
                      {t('topupsPayouts:drawer.selectPlatformAccount', {
                        currency: request.currencyCode,
                      })}
                    </label>
                    {matchingAccounts.length === 0 ? (
                      <p className="rounded-[10px] border border-warning-border bg-warning-soft px-3 py-2 text-[12px] font-semibold text-warning-strong">
                        {t('topupsPayouts:drawer.noPayoutAccounts', {
                          currency: request.currencyCode,
                        })}
                      </p>
                    ) : (
                      <SearchableSelect
                        id="po-platform-account"
                        value={selectedPlatformAccountId}
                        onValueChange={(value) => {
                          setFieldError(null);
                          setSelectedPlatformAccountId(value);
                        }}
                        items={treasurySelectItems}
                        emptyPrompt={t('topupsPayouts:drawer.selectPlaceholder')}
                        className={`admin-input h-10 text-[13px] ${
                          fieldError?.field === 'platformFinancialAccountId'
                            ? 'admin-input--error'
                            : ''
                        }`}
                      />
                    )}
                    {fieldError?.field === 'platformFinancialAccountId' && (
                      <p role="alert" className="mt-1 text-[12px] font-semibold text-danger-strong">
                        {t(`topupsPayouts:${fieldError.messageKey}`)}
                      </p>
                    )}
                    {hasInsufficientTreasury && (
                      <p
                        role="alert"
                        className="mt-1.5 rounded-[10px] border border-danger-border bg-danger-subtle px-3 py-1.5 text-[11.5px] font-semibold text-danger-strong"
                      >
                        {t('topupsPayouts:drawer.insufficientTreasuryBalance', {
                          balance: formatMoneyAmount(
                            selectedTreasuryBalance,
                            decimalsMap,
                            request.currencyCode,
                          ),
                          required: formatMoneyAmount(
                            request.netDisbursementAmount,
                            decimalsMap,
                            request.currencyCode,
                          ),
                        })}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="po-external-ref"
                      className="mb-1 block text-[12.5px] font-bold text-ink"
                    >
                      {t('topupsPayouts:drawer.externalPayoutRefLabel')}
                    </label>
                    <input
                      id="po-external-ref"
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
                      className={`admin-input h-10 font-mono text-[13px] ${
                        fieldError?.field === 'externalPayoutReference'
                          ? 'admin-input--error'
                          : ''
                      }`}
                    />
                    {fieldError?.field === 'externalPayoutReference' && (
                      <p role="alert" className="mt-1 text-[12px] font-semibold text-danger-strong">
                        {t(`topupsPayouts:${fieldError.messageKey}`)}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <span className="mb-1 block text-[12px] font-semibold text-ink-secondary">
                        {t('topupsPayouts:drawer.payoutReceiptLabel')}
                      </span>
                      <label className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-line bg-surface-subtle px-3 text-[12px] font-bold text-ink-body transition hover:border-primary hover:text-primary-text">
                        <AppIcon name="fileText" size="xs" />
                        <span className="truncate">
                          {uploadingVoucher
                            ? t('topupsPayouts:actions.uploading')
                            : uploadedFileName || receiptKey
                              ? uploadedFileName || t('topupsPayouts:actions.replaceVoucher')
                              : t('topupsPayouts:actions.uploadVoucher')}
                        </span>
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp,.pdf"
                          onChange={(e) => void handleVoucherFileChange(e)}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    <div>
                      <label
                        htmlFor="po-review-note"
                        className="mb-1 block text-[12px] font-semibold text-ink-secondary"
                      >
                        {t('topupsPayouts:drawer.optionalReviewNote')}
                      </label>
                      <input
                        id="po-review-note"
                        type="text"
                        value={reviewNotes}
                        onChange={(e) => setReviewNotes(e.target.value)}
                        className="admin-input h-10 text-[13px]"
                      />
                    </div>
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-2.5 rounded-[14px] border border-line-subtle bg-surface p-4 text-[12.5px]">
                <p className="font-bold text-ink">
                  {t('topupsPayouts:drawer.voucherTitle')}
                </p>

                {request.platformAccountDisplayAr && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-ink-muted">
                      {t('topupsPayouts:drawer.selectPlatformAccount', {
                        currency: request.currencyCode,
                      })}
                    </span>
                    <span className="font-semibold text-ink">
                      {isArabic
                        ? request.platformAccountDisplayAr
                        : request.platformAccountDisplayEn}
                    </span>
                  </div>
                )}

                {request.externalPayoutReference && (
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">
                      {t('topupsPayouts:drawer.externalRef')}
                    </span>
                    <span dir="ltr" className="font-mono font-bold text-ink">
                      {request.externalPayoutReference}
                    </span>
                  </div>
                )}

                {request.settlementLedgerCommitId && (
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">
                      {t('topupsPayouts:drawer.ledgerCommit')}
                    </span>
                    <span dir="ltr" className="font-mono font-semibold text-ink">
                      #{request.settlementLedgerCommitId.slice(0, 8)}
                    </span>
                  </div>
                )}

                {request.disbursedAtUtc && (
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">
                      {t('topupsPayouts:drawer.disbursedAt')}
                    </span>
                    <span dir="ltr" className="text-ink tabular-nums">
                      {new Date(request.disbursedAtUtc).toLocaleString()}
                    </span>
                  </div>
                )}

                {resolvedVoucherUrl && (
                  <div className="pt-1">
                    <a
                      href={resolvedVoucherUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-[9px] border border-primary-border bg-primary-soft px-3 py-1.5 text-[12px] font-bold text-primary-text"
                    >
                      <AppIcon name="eye" size="xs" />
                      <span>{t('topupsPayouts:actions.openReceipt')}</span>
                    </a>
                  </div>
                )}

                {request.reviewNotes && (
                  <p className="border-t border-line-subtle pt-2 text-ink-body">
                    <strong className="text-ink-muted">
                      {t('topupsPayouts:drawer.decisionNotes')}:{' '}
                    </strong>
                    {request.reviewNotes}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </CenteredModal>
  );
}
