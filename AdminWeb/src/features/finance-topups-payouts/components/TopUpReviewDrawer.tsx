import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ProviderBrandBadge } from '../../finance-providers/components/ProviderBrandBadge.tsx';
import { validateTopUpRejectForm } from '../schemas/topupsPayoutsValidation.ts';
import {
  formatMoneyAmount,
  isTopUpActionable,
  type TopUpsPayoutsFieldError,
  type WalletTopUpRequestDto,
} from '../types/topupsPayouts.types.ts';

export interface TopUpReviewDrawerProps {
  request: WalletTopUpRequestDto | null;
  decimalsMap: Record<string, number>;
  busy: boolean;
  serverError: string | null;
  onApprove: (request: WalletTopUpRequestDto, reviewNotes?: string) => void;
  onReject: (request: WalletTopUpRequestDto, reviewNotes: string) => void;
  onClose: () => void;
}

export function TopUpReviewDrawer({
  request,
  decimalsMap,
  busy,
  serverError,
  onApprove,
  onReject,
  onClose,
}: TopUpReviewDrawerProps) {
  const { t, i18n } = useTranslation(['topupsPayouts', 'common']);
  const isArabic = i18n.language === 'ar';

  const [rejecting, setRejecting] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');
  const [fieldError, setFieldError] = useState<TopUpsPayoutsFieldError | null>(
    null,
  );
  const [copiedRef, setCopiedRef] = useState(false);

  const actionable = Boolean(request && isTopUpActionable(request.topupStatus));
  const selfBlocked = Boolean(request?.isSelfOwnedRequest);
  const codeLabel = request
    ? request.requestCode ||
      `#TU-${request.topupRequestId.slice(0, 6).toUpperCase()}`
    : '';

  const handleCopyRef = (text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedRef(true);
    window.setTimeout(() => setCopiedRef(false), 1800);
  };

  const handleConfirmReject = () => {
    if (!request) return;
    const err = validateTopUpRejectForm(reviewNotes);
    if (err) {
      setFieldError(err);
      return;
    }
    setFieldError(null);
    onReject(request, reviewNotes);
  };

  const footer =
    request && actionable ? (
      rejecting ? (
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setRejecting(false);
              setFieldError(null);
            }}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary hover:text-ink disabled:opacity-60"
          >
            {t('topupsPayouts:actions.backToReview')}
          </button>
          <button
            type="button"
            disabled={busy || selfBlocked}
            onClick={handleConfirmReject}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-danger px-4 text-[13px] font-bold text-on-accent hover:bg-danger-hover disabled:cursor-not-allowed disabled:opacity-60"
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
              setRejecting(true);
            }}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-danger-border bg-surface px-4 text-[13px] font-bold text-danger-strong hover:bg-danger-subtle disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('topupsPayouts:actions.rejectRequest')}
          </button>

          <button
            type="button"
            disabled={busy || selfBlocked}
            onClick={() => onApprove(request, reviewNotes)}
            className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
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
    ) : undefined;

  return (
    <SlideOverDrawer
      open={Boolean(request)}
      title={t('topupsPayouts:drawer.topupTitle', { code: codeLabel })}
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

          {/* Receipt Preview */}
          <div>
            <p className="mb-2 text-[13px] font-bold text-ink">
              {t('topupsPayouts:drawer.receiptTitle')}
            </p>
            <div className="overflow-hidden rounded-[14px] border border-line-subtle bg-surface-subtle p-3 text-center">
              {request.receiptPreviewUrl ? (
                <div className="space-y-2.5">
                  <img
                    src={request.receiptPreviewUrl}
                    alt={t('topupsPayouts:drawer.receiptTitle')}
                    className="mx-auto max-h-60 w-auto rounded-[10px] border border-line-subtle object-contain"
                  />
                  <a
                    href={request.receiptPreviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-primary-text hover:underline"
                  >
                    <AppIcon name="eye" size="xs" />
                    <span>{t('topupsPayouts:actions.openReceipt')}</span>
                  </a>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 py-6 text-ink-muted">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] border border-line-subtle bg-surface text-primary-text">
                    <AppIcon name="fileText" size="md" />
                  </span>
                  <p className="text-[12.5px] font-medium">
                    {request.receiptAttachmentKey
                      ? t('topupsPayouts:drawer.noReceiptPreview', {
                          key: request.receiptAttachmentKey,
                        })
                      : t('topupsPayouts:drawer.noReceiptKey')}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Core Structured Details */}
          <dl className="divide-y divide-line-subtle rounded-[14px] border border-line-subtle bg-surface px-4 text-[13px]">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-ink-muted">
                {t('topupsPayouts:drawer.externalRef')}
              </dt>
              <dd className="flex items-center gap-2">
                <span
                  dir="ltr"
                  className="font-mono font-bold text-ink tabular-nums"
                >
                  {request.externalReferenceNumber || '—'}
                </span>
                {request.externalReferenceNumber && (
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyRef(request.externalReferenceNumber ?? '')
                    }
                    className="admin-btn-press inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-line-subtle bg-surface-subtle px-2 text-[11.5px] font-semibold text-ink-secondary hover:text-ink"
                  >
                    <AppIcon name="copy" size="xs" />
                    <span>
                      {copiedRef
                        ? t('topupsPayouts:actions.copied')
                        : t('topupsPayouts:actions.copy')}
                    </span>
                  </button>
                )}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-ink-muted">
                {t('topupsPayouts:drawer.channel')}
              </dt>
              <dd className="flex items-center gap-2 font-semibold text-ink">
                <ProviderBrandBadge
                  providerCode={request.providerCode}
                  category={request.providerCategory}
                  logoUrl={request.providerLogoUrl}
                  alt={isArabic ? request.providerNameAr : request.providerNameEn}
                />
                <span>
                  {isArabic ? request.providerNameAr : request.providerNameEn} •{' '}
                  {t(`topupsPayouts:methods.${request.topupMethod}`)}
                </span>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-ink-muted">
                {t('topupsPayouts:drawer.amountLabel')}
              </dt>
              <dd
                dir="ltr"
                className="font-mono text-[15px] font-bold text-primary-text tabular-nums"
              >
                {formatMoneyAmount(
                  request.amount,
                  decimalsMap,
                  request.currencyCode,
                )}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-ink-muted">
                {t('topupsPayouts:drawer.receivingAccount')}
              </dt>
              <dd className="text-end">
                <p className="font-semibold text-ink">
                  {isArabic
                    ? request.platformAccountDisplayAr
                    : request.platformAccountDisplayEn}
                </p>
                <p
                  dir="ltr"
                  className="font-mono text-[12px] text-ink-muted tabular-nums"
                >
                  {request.platformAccountIdentifier}
                </p>
              </dd>
            </div>

            {request.userAccountIdentifier && (
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-ink-muted">
                  {t('topupsPayouts:drawer.senderAccount')}
                </dt>
                <dd
                  dir="ltr"
                  className="font-mono font-semibold text-ink tabular-nums"
                >
                  {request.userAccountIdentifier}
                </dd>
              </div>
            )}

            {request.senderReferenceHint && (
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-ink-muted">
                  {t('topupsPayouts:drawer.senderHint')}
                </dt>
                <dd className="font-semibold text-ink">
                  {request.senderReferenceHint}
                </dd>
              </div>
            )}

            {request.userNotes && (
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="text-ink-muted">
                  {t('topupsPayouts:drawer.userNotes')}
                </dt>
                <dd className="max-w-[240px] text-end text-ink-body">
                  {request.userNotes}
                </dd>
              </div>
            )}
          </dl>

          {/* Action / Audit Inputs */}
          {actionable ? (
            rejecting ? (
              <div>
                <label
                  htmlFor="tu-reject-reason"
                  className="mb-1.5 block text-[13px] font-bold text-ink"
                >
                  {t('topupsPayouts:drawer.rejectReasonLabel')}
                </label>
                <textarea
                  id="tu-reject-reason"
                  name="topupRejectNotes"
                  rows={3}
                  value={reviewNotes}
                  onChange={(e) => {
                    setFieldError(null);
                    setReviewNotes(e.target.value);
                  }}
                  placeholder={t('topupsPayouts:drawer.rejectReasonPlaceholder')}
                  className={`admin-input resize-none py-2.5 px-3 text-[13.5px] ${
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
              <div>
                <label
                  htmlFor="tu-review-note"
                  className="mb-1.5 block text-[13px] font-semibold text-ink"
                >
                  {t('topupsPayouts:drawer.optionalReviewNote')}
                </label>
                <input
                  id="tu-review-note"
                  name="topupReviewNote"
                  type="text"
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  className="admin-input px-3 text-[13.5px]"
                />
              </div>
            )
          ) : (
            <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ink-muted">
                  {t('topupsPayouts:columns.status')}
                </span>
                <StatusBadge
                  label={t(`topupsPayouts:topupStatuses.${request.topupStatus}`)}
                  tone={
                    request.topupStatus === 'ApprovedCredited'
                      ? 'success'
                      : request.topupStatus === 'Rejected' ||
                          request.topupStatus === 'Failed'
                        ? 'danger'
                        : 'neutral'
                  }
                />
              </div>
              {request.creditLedgerCommitId && (
                <p className="mt-2 flex items-center justify-between text-[12px] text-ink-muted">
                  <span>{t('topupsPayouts:drawer.ledgerCommit')}</span>
                  <span dir="ltr" className="font-mono font-semibold text-ink">
                    #{request.creditLedgerCommitId.slice(0, 8)}
                  </span>
                </p>
              )}
              {request.reviewNotes && (
                <p className="mt-2 border-t border-line-subtle pt-2 text-ink-body">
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
