import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getActiveAdminToken } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ProviderBrandBadge } from '../../finance-providers/index.ts';
import { formatOwnerRoleLabel } from '../../finance-user-accounts/utils/formatOwnerRole.ts';
import { validateTopUpRejectForm } from '../schemas/topupsPayoutsValidation.ts';
import {
  type ApproveTopUpChecklistPayload,
  formatMoneyAmount,
  isTopUpActionable,
  type TopUpsPayoutsFieldError,
  type WalletTopUpRequestDto,
} from '../types/topupsPayouts.types.ts';

export interface TopUpReviewModalProps {
  request: WalletTopUpRequestDto | null;
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onApprove: (
    request: WalletTopUpRequestDto,
    payload: ApproveTopUpChecklistPayload,
  ) => void;
  onReject: (request: WalletTopUpRequestDto, reviewNotes: string) => void;
  onClose: () => void;
}

/** Wide rectangular zero-scroll centered dialog for verifying wallet top-up receipts. */
export function TopUpReviewModal({
  request,
  decimalsMap,
  busy,
  serverError,
  onApprove,
  onReject,
  onClose,
}: TopUpReviewModalProps) {
  const { t, i18n } = useTranslation(['topupsPayouts', 'userAccounts', 'common']);
  const isArabic = i18n.language === 'ar';

  const [rejecting, setRejecting] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');
  const [statementVerified, setStatementVerified] = useState(false);
  const [amountMatched, setAmountMatched] = useState(false);
  const [referenceValid, setReferenceValid] = useState(false);
  const [checklistError, setChecklistError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<TopUpsPayoutsFieldError | null>(
    null,
  );
  const [copiedRef, setCopiedRef] = useState(false);

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(
    Boolean(request?.receiptPreviewUrl),
  );

  useEffect(() => {
    const previewUrl = request?.receiptPreviewUrl;
    if (!previewUrl) {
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
          setBlobUrl(createdUrl);
        } else {
          setBlobUrl(null);
        }
      })
      .catch(() => {
        if (active) setBlobUrl(null);
      })
      .finally(() => {
        if (active) setReceiptLoading(false);
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [request?.receiptPreviewUrl]);

  if (!request) return null;

  const actionable = isTopUpActionable(request.topupStatus);
  const selfBlocked = Boolean(request.isSelfOwnedRequest);
  const codeLabel =
    request.requestCode ||
    `TOP-${request.topupRequestId.slice(0, 6).toUpperCase()}`;
  const isPdf = Boolean(
    request.receiptAttachmentKey?.toLowerCase().endsWith('.pdf'),
  );
  const allChecked = statementVerified && amountMatched && referenceValid;

  const beforeBalance = request.walletAvailableBalance ?? 0;
  const afterBalance = beforeBalance + request.amount;

  const quickReasons = t('topupsPayouts:quickReasons.topup', {
    returnObjects: true,
  }) as string[];

  const handleCopyRef = (text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedRef(true);
    window.setTimeout(() => setCopiedRef(false), 1800);
  };

  const handleConfirmApprove = () => {
    if (!allChecked) {
      setChecklistError(t('topupsPayouts:checklist.incompleteError'));
      return;
    }
    setChecklistError(null);
    onApprove(request, {
      reviewNotes,
      receiptVerifiedInStatement: statementVerified,
      amountAndCurrencyMatched: amountMatched,
      referenceMatchedAndUnused: referenceValid,
    });
  };

  const handleConfirmReject = () => {
    const err = validateTopUpRejectForm(reviewNotes);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    onReject(request, reviewNotes);
  };

  const footer = actionable ? (
    rejecting ? (
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setRejecting(false);
            setFieldError(null);
          }}
          className="admin-btn-press inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-body hover:bg-surface-subtle disabled:opacity-60"
        >
          {t('topupsPayouts:actions.backToReview')}
        </button>
        <button
          type="button"
          disabled={busy || selfBlocked}
          onClick={handleConfirmReject}
          className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-danger px-5 text-[13px] font-bold text-on-accent hover:bg-danger-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span>
            {busy
              ? t('topupsPayouts:actions.processing')
              : t('topupsPayouts:actions.confirmReject')}
          </span>
        </button>
      </div>
    ) : (
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          disabled={busy || selfBlocked}
          onClick={() => {
            setFieldError(null);
            setChecklistError(null);
            setRejecting(true);
          }}
          className="admin-btn-press inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-danger-border bg-surface px-4 text-[13px] font-bold text-danger-strong hover:bg-danger-subtle disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t('topupsPayouts:actions.rejectRequest')}
        </button>

        <button
          type="button"
          disabled={busy || selfBlocked}
          onClick={handleConfirmApprove}
          className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-6 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <AppIcon name="check" size="xs" />
          <span>
            {busy
              ? t('topupsPayouts:actions.processing')
              : t('topupsPayouts:actions.approveTopUp')}
          </span>
        </button>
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
      title={t('topupsPayouts:drawer.topupTitle', { code: codeLabel })}
      subtitle={`${request.ownerDisplayName} • ${formatOwnerRoleLabel(request.ownerRoleLabel, t)}`}
      closeAriaLabel={t('topupsPayouts:drawer.closeAria')}
      onClose={onClose}
      footer={footer}
    >
      <div className="space-y-3">
        {(serverError || checklistError) && (
          <div
            role="alert"
            className="rounded-[10px] border border-danger-border bg-danger-subtle px-3.5 py-2 text-[12.5px] font-semibold text-danger-strong"
          >
            {serverError || checklistError}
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
          {/* Column 1: Live Authenticated Receipt Preview + Receiving Treasury Strip */}
          <div className="flex flex-col justify-between gap-3 lg:col-span-6">
            <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-bold text-ink">
                  {t('topupsPayouts:drawer.receiptTitle')}
                </span>
                {blobUrl && (
                  <a
                    href={blobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-bold text-primary-text hover:underline"
                  >
                    <AppIcon name="eye" size="xs" />
                    <span>{t('topupsPayouts:actions.openReceipt')}</span>
                  </a>
                )}
              </div>

              {receiptLoading ? (
                <div className="h-48 animate-pulse rounded-[10px] bg-surface" />
              ) : blobUrl ? (
                isPdf ? (
                  <div className="flex flex-col items-center justify-center gap-2 rounded-[10px] border border-line-subtle bg-surface py-10">
                    <AppIcon name="fileText" size="lg" className="text-primary-text" />
                    <p className="text-[12.5px] font-semibold text-ink">
                      {t('topupsPayouts:drawer.pdfReceiptLabel')}
                    </p>
                  </div>
                ) : (
                  <div className="flex h-48 items-center justify-center overflow-hidden rounded-[10px] border border-line-subtle bg-surface p-1.5">
                    <img
                      src={blobUrl}
                      alt={t('topupsPayouts:drawer.receiptTitle')}
                      className="max-h-full w-auto rounded-[8px] object-contain"
                    />
                  </div>
                )
              ) : (
                <div className="flex h-44 flex-col items-center justify-center gap-2 rounded-[10px] border border-dashed border-line bg-surface px-4 text-center text-ink-muted">
                  <AppIcon name="fileText" size="md" />
                  <p className="text-[12px] font-medium">
                    {request.receiptAttachmentKey
                      ? t('topupsPayouts:drawer.noReceiptPreview', {
                          key: request.receiptAttachmentKey,
                        })
                      : t('topupsPayouts:drawer.noReceiptKey')}
                  </p>
                </div>
              )}
            </div>

            {/* Hamoula Receiving Treasury Account + Copyable Reference */}
            <div className="rounded-[12px] border border-line-subtle bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <ProviderBrandBadge
                    providerCode={request.providerCode}
                    category={request.providerCategory}
                    logoUrl={request.providerLogoUrl}
                    alt={isArabic ? request.providerNameAr : request.providerNameEn}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-bold text-ink">
                      {isArabic
                        ? request.platformAccountDisplayAr
                        : request.platformAccountDisplayEn}
                    </p>
                    <p
                      dir="ltr"
                      className="text-start font-mono text-[12px] text-ink-muted tabular-nums"
                    >
                      {request.platformAccountIdentifier}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-end">
                  <span className="block text-[11px] text-ink-muted">
                    {t('topupsPayouts:drawer.externalRef')}
                  </span>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span
                      dir="ltr"
                      className="font-mono text-[13px] font-bold text-ink tabular-nums"
                    >
                      {request.externalReferenceNumber || '—'}
                    </span>
                    {request.externalReferenceNumber && (
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyRef(request.externalReferenceNumber ?? '')
                        }
                        className="inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-line-subtle bg-surface-subtle px-1.5 text-[11px] font-semibold text-ink-secondary hover:text-ink"
                      >
                        <AppIcon name="copy" size="xs" />
                        <span>
                          {copiedRef
                            ? t('topupsPayouts:actions.copied')
                            : t('topupsPayouts:actions.copy')}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Column 2: Amount & Balance Impact + 3-Point Treasury Checklist / Decision */}
          <div className="flex flex-col justify-between gap-3 lg:col-span-6">
            <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[12px] font-semibold text-ink-muted">
                    {t('topupsPayouts:drawer.amountLabel')}
                  </span>
                  <p
                    dir="ltr"
                    className="mt-0.5 text-start font-mono text-[20px] font-extrabold text-primary-text tabular-nums"
                  >
                    +{formatMoneyAmount(request.amount, decimalsMap, request.currencyCode)}
                  </p>
                </div>
                <StatusBadge
                  label={t(`topupsPayouts:topupStatuses.${request.topupStatus}`)}
                  tone={
                    request.topupStatus === 'ApprovedCredited'
                      ? 'success'
                      : request.topupStatus === 'Rejected'
                        ? 'danger'
                        : 'info'
                  }
                />
              </div>

              {actionable && (
                <p className="mt-2 border-t border-line-subtle pt-2 text-[12px] font-semibold text-ink-secondary">
                  {t('topupsPayouts:drawer.walletBeforeAfter', {
                    before: formatMoneyAmount(
                      beforeBalance,
                      decimalsMap,
                      request.currencyCode,
                    ),
                    after: formatMoneyAmount(
                      afterBalance,
                      decimalsMap,
                      request.currencyCode,
                    ),
                  })}
                </p>
              )}

              {(request.userAccountIdentifier ||
                request.senderReferenceHint ||
                request.userNotes) && (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-line-subtle pt-2 text-[12px] text-ink-body">
                  {request.userAccountIdentifier && (
                    <span>
                      <strong className="text-ink-muted">
                        {t('topupsPayouts:drawer.senderAccount')}:{' '}
                      </strong>
                      <span dir="ltr" className="font-mono">
                        {request.userAccountIdentifier}
                      </span>
                    </span>
                  )}
                  {request.senderReferenceHint && (
                    <span>
                      <strong className="text-ink-muted">
                        {t('topupsPayouts:drawer.senderHint')}:{' '}
                      </strong>
                      {request.senderReferenceHint}
                    </span>
                  )}
                  {request.userNotes && (
                    <span>
                      <strong className="text-ink-muted">
                        {t('topupsPayouts:drawer.userNotes')}:{' '}
                      </strong>
                      {request.userNotes}
                    </span>
                  )}
                </div>
              )}
            </div>

            {actionable ? (
              rejecting ? (
                <div className="space-y-2.5 rounded-[14px] border border-danger-border bg-surface p-3.5">
                  <label
                    htmlFor="tu-reject-reason"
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
                    id="tu-reject-reason"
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
                <div className="space-y-2.5">
                  <div className="space-y-1.5 rounded-[14px] border border-line-subtle bg-surface p-3">
                    <p className="text-[12px] font-bold text-ink">
                      {t('topupsPayouts:checklist.title')}
                    </p>
                    {[
                      {
                        id: 'chk-tu-stmt',
                        checked: statementVerified,
                        toggle: setStatementVerified,
                        label: t('topupsPayouts:checklist.statementVerified'),
                      },
                      {
                        id: 'chk-tu-amt',
                        checked: amountMatched,
                        toggle: setAmountMatched,
                        label: t('topupsPayouts:checklist.amountMatched'),
                      },
                      {
                        id: 'chk-tu-ref',
                        checked: referenceValid,
                        toggle: setReferenceValid,
                        label: t('topupsPayouts:checklist.referenceValid'),
                      },
                    ].map((row) => (
                      <label
                        key={row.id}
                        htmlFor={row.id}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-[9px] border px-2.5 py-2 text-[12.5px] font-semibold transition ${
                          row.checked
                            ? 'border-primary bg-primary-soft text-primary-text'
                            : 'border-line-subtle bg-surface-subtle text-ink-body hover:border-primary/40'
                        }`}
                      >
                        <input
                          id={row.id}
                          type="checkbox"
                          checked={row.checked}
                          onChange={(e) => {
                            setChecklistError(null);
                            row.toggle(e.target.checked);
                          }}
                          className="h-4 w-4 shrink-0 rounded border-line"
                        />
                        <span>{row.label}</span>
                      </label>
                    ))}
                  </div>

                  <div>
                    <label
                      htmlFor="tu-review-note"
                      className="mb-1 block text-[12px] font-semibold text-ink-secondary"
                    >
                      {t('topupsPayouts:drawer.optionalReviewNote')}
                    </label>
                    <input
                      id="tu-review-note"
                      type="text"
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      className="admin-input h-9 text-[13px]"
                    />
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-2 rounded-[14px] border border-line-subtle bg-surface p-4 text-[12.5px]">
                <p className="font-bold text-ink">
                  {t('topupsPayouts:drawer.voucherTitle')}
                </p>
                {request.creditLedgerCommitId && (
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">
                      {t('topupsPayouts:drawer.ledgerCommit')}
                    </span>
                    <span dir="ltr" className="font-mono font-bold text-ink">
                      #{request.creditLedgerCommitId.slice(0, 8)}
                    </span>
                  </div>
                )}
                {request.reviewedAtUtc && (
                  <div className="flex items-center justify-between">
                    <span className="text-ink-muted">
                      {t('topupsPayouts:drawer.disbursedAt')}
                    </span>
                    <span dir="ltr" className="text-ink tabular-nums">
                      {new Date(request.reviewedAtUtc).toLocaleString()}
                    </span>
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
