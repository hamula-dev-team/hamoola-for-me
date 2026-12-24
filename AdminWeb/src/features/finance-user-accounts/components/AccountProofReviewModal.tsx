import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getActiveAdminToken } from '../../../shared/auth/sessionManager.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  AdminUserFinancialAccountDto,
  NameMatchStatus,
  VerifyAccountChecklistPayload,
} from '../types/userAccounts.types.ts';

function statusTone(status: string): StatusBadgeTone {
  switch (status) {
    case 'Verified':
      return 'success';
    case 'PendingVerification':
      return 'warning';
    case 'Rejected':
      return 'danger';
    default:
      return 'neutral';
  }
}

function matchTone(match: NameMatchStatus): StatusBadgeTone {
  switch (match) {
    case 'Exact':
      return 'success';
    case 'Partial':
      return 'warning';
    case 'Mismatch':
      return 'danger';
    default:
      return 'neutral';
  }
}

export interface AccountProofReviewModalProps {
  account: AdminUserFinancialAccountDto;
  initialMode?: 'review' | 'reject' | 'disable';
  isArabic: boolean;
  busy: boolean;
  serverError: string | null;
  onVerify: (account: AdminUserFinancialAccountDto, payload: VerifyAccountChecklistPayload) => void;
  onReject: (account: AdminUserFinancialAccountDto, reason: string) => void;
  onDisable: (account: AdminUserFinancialAccountDto, reason: string) => void;
  onReopen: (account: AdminUserFinancialAccountDto) => void;
  onClose: () => void;
}

export function AccountProofReviewModal({
  account,
  initialMode = 'review',
  isArabic,
  busy,
  serverError,
  onVerify,
  onReject,
  onDisable,
  onReopen,
  onClose,
}: AccountProofReviewModalProps) {
  const { t } = useTranslation(['userAccounts']);
  const [nameMatched, setNameMatched] = useState(false);
  const [identifierMatched, setIdentifierMatched] = useState(false);
  const [proofAuthentic, setProofAuthentic] = useState(false);
  const [notes, setNotes] = useState('');
  const [mode, setMode] = useState<'review' | 'reject' | 'disable'>(initialMode);
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const providerName = isArabic ? account.providerNameAr : account.providerNameEn;
  const allChecked = nameMatched && identifierMatched && proofAuthentic;
  const isPdf = Boolean(account.proofAttachmentKey?.toLowerCase().endsWith('.pdf'));

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [proofLoading, setProofLoading] = useState(Boolean(account.proofPreviewUrl));

  useEffect(() => {
    if (!account.proofPreviewUrl) {
      return;
    }
    let active = true;
    let createdUrl: string | null = null;
    const token = getActiveAdminToken();
    void fetch(account.proofPreviewUrl, {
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
        if (active) setProofLoading(false);
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [account.proofPreviewUrl]);

  const submitReason = () => {
    if (reason.trim().length < 5) {
      setLocalError(
        mode === 'reject'
          ? t('userAccounts:rejectModal.reasonRequired')
          : t('userAccounts:disableModal.reasonRequired'),
      );
      return;
    }
    setLocalError(null);
    if (mode === 'reject') onReject(account, reason);
    else onDisable(account, reason);
  };

  return (
    <div
      className="admin-backdrop-in fixed inset-0 z-[60] flex items-center justify-center bg-scrim p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={() => !busy && onClose()}
    >
      <div
        className="admin-modal-panel flex max-h-[calc(100vh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[20px] border border-line-subtle bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line-subtle px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-line-subtle bg-logo-plate p-1">
              <PaymentBrandIcon
                providerCode={account.providerCode}
                logoUrl={account.providerLogoUrl}
                alt={providerName}
                size={30}
                fallback={<AppIcon name="wallet" size="sm" />}
              />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-[16px] font-bold text-ink">{providerName}</h2>
                <StatusBadge
                  label={t(`userAccounts:statuses.${account.verificationStatus}`)}
                  tone={statusTone(account.verificationStatus)}
                />
              </div>
              <p className="truncate text-[12.5px] text-ink-muted">{account.ownerDisplayName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('userAccounts:actions.cancel')}
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-line-subtle text-ink-muted hover:text-ink"
          >
            <AppIcon name="close" size="sm" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-2">
          {(serverError || localError) && (
            <div className="rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-[12.5px] font-semibold text-danger-strong md:col-span-2">
              {serverError || localError}
            </div>
          )}

          {account.hasCrossUserDuplicateIdentifier && (
            <div className="flex items-start gap-2 rounded-[12px] border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-[12.5px] font-semibold text-danger-strong md:col-span-2">
              <AppIcon name="shieldWarning" size="sm" />
              <span>{t('userAccounts:alerts.crossUserDuplicate')}</span>
            </div>
          )}

          {/* Proof Preview Column */}
          <div className="space-y-3">
            <div className="rounded-[14px] border border-line-subtle bg-surface-subtle p-3 text-center">
              <p className="mb-2 text-[12px] font-bold text-ink-muted">
                {t('userAccounts:proof.title')}
              </p>
              {proofLoading ? (
                <div className="h-48 animate-pulse rounded-[10px] bg-surface" />
              ) : blobUrl ? (
                isPdf ? (
                  <div className="space-y-2 py-6">
                    <AppIcon name="fileText" size="lg" className="mx-auto text-primary-text" />
                    <a
                      href={blobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 py-2 text-[12.5px] font-bold text-primary-text"
                    >
                      <AppIcon name="eye" size="xs" />
                      <span>{t('userAccounts:proof.openPdf')}</span>
                    </a>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <img
                      src={blobUrl}
                      alt={t('userAccounts:proof.title')}
                      className="mx-auto max-h-60 w-auto rounded-[10px] border border-line-subtle object-contain"
                    />
                    <a
                      href={blobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[12px] font-bold text-primary-text hover:underline"
                    >
                      <AppIcon name="eye" size="xs" />
                      <span>{t('userAccounts:proof.openFull')}</span>
                    </a>
                  </div>
                )
              ) : (
                <p className="py-8 text-[12.5px] text-ink-muted">
                  {account.identifierType === 'RemittanceRecipient'
                    ? t('userAccounts:proof.remittanceNoFile')
                    : t('userAccounts:proof.missing')}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <StatusBadge
                label={t(`userAccounts:nameMatch.${account.nameMatchStatus}`)}
                tone={matchTone(account.nameMatchStatus)}
              />
              <span className="rounded-full border border-line-subtle bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
                {t(`userAccounts:ownership.${account.ownershipRelation}`)}
              </span>
            </div>
          </div>

          {/* Details & Checklist Column */}
          <div className="space-y-3">
            <dl className="divide-y divide-line-subtle rounded-[14px] border border-line-subtle bg-surface-subtle px-3.5 text-[12.5px]">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-ink-muted">{t('userAccounts:review.ownerLegalName')}</dt>
                <dd className="font-bold text-ink">{account.ownerDisplayName}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-ink-muted">{t('userAccounts:review.holderName')}</dt>
                <dd className="font-bold text-ink">{account.accountHolderName}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-ink-muted">{t('userAccounts:review.identifier')}</dt>
                <dd dir="ltr" className="font-mono font-bold text-primary-text tabular-nums">
                  {account.accountNumberOrIdentifier}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-ink-muted">{t('userAccounts:review.currency')}</dt>
                <dd dir="ltr" className="font-mono font-bold text-ink">{account.currencyCode}</dd>
              </div>
              {account.proofDocumentType && (
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <dt className="text-ink-muted">{t('userAccounts:proof.docType')}</dt>
                  <dd className="font-semibold text-ink">
                    {t(`userAccounts:proofTypes.${account.proofDocumentType}`, {
                      defaultValue: account.proofDocumentType,
                    })}
                  </dd>
                </div>
              )}
            </dl>

            {mode === 'review' && account.verificationStatus === 'PendingVerification' && (
              <div className="space-y-2 rounded-[14px] border border-primary-border bg-primary-soft/35 p-3.5">
                <p className="text-[12.5px] font-bold text-ink">
                  {t('userAccounts:checklist.title')}
                </p>
                <label className="flex cursor-pointer items-start gap-2 text-[12px] text-ink-body">
                  <input
                    type="checkbox"
                    checked={nameMatched}
                    onChange={(e) => setNameMatched(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <span>{t('userAccounts:checklist.nameMatched')}</span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 text-[12px] text-ink-body">
                  <input
                    type="checkbox"
                    checked={identifierMatched}
                    onChange={(e) => setIdentifierMatched(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <span>{t('userAccounts:checklist.identifierMatched')}</span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 text-[12px] text-ink-body">
                  <input
                    type="checkbox"
                    checked={proofAuthentic}
                    onChange={(e) => setProofAuthentic(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <span>{t('userAccounts:checklist.proofAuthentic')}</span>
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('userAccounts:checklist.notesPlaceholder')}
                  className="admin-input mt-1 h-9 px-3 text-[12.5px]"
                />
              </div>
            )}

            {(mode === 'reject' || mode === 'disable') && (
              <div className="space-y-2 rounded-[14px] border border-danger-border bg-danger-subtle/60 p-3.5">
                <label className="block text-[12.5px] font-bold text-danger-strong">
                  {mode === 'reject'
                    ? t('userAccounts:rejectModal.reasonLabel')
                    : t('userAccounts:disableModal.reasonLabel')}
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => {
                    setLocalError(null);
                    setReason(e.target.value);
                  }}
                  placeholder={
                    mode === 'reject'
                      ? t('userAccounts:rejectModal.reasonPlaceholder')
                      : t('userAccounts:disableModal.reasonPlaceholder')
                  }
                  className="admin-input w-full resize-none p-2.5 text-[12.5px]"
                />
              </div>
            )}

            {account.disableReason && account.verificationStatus === 'Disabled' && mode === 'review' && (
              <div className="rounded-[12px] border border-line bg-surface-subtle p-3 text-[12px] text-ink-secondary">
                <strong>{t('userAccounts:disableModal.currentReason')}:</strong> {account.disableReason}
              </div>
            )}
            {account.rejectionReason && account.verificationStatus === 'Rejected' && mode === 'review' && (
              <div className="rounded-[12px] border border-danger-border bg-danger-subtle p-3 text-[12px] text-danger-strong">
                <strong>{t('userAccounts:rejectModal.currentReason')}:</strong> {account.rejectionReason}
              </div>
            )}
          </div>
        </div>

        {/* Centered Action Bar */}
        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-line-subtle bg-surface-subtle px-5 py-3.5">
          {account.isSelfOwned ? (
            <span className="text-[12.5px] font-semibold text-ink-muted">
              {t('userAccounts:actions.selfOwnedLocked')}
            </span>
          ) : mode !== 'review' ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setMode('review');
                  setLocalError(null);
                }}
                className="admin-btn-press h-10 cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-semibold text-ink-secondary"
              >
                {t('userAccounts:actions.back')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={submitReason}
                className="admin-btn-press h-10 cursor-pointer rounded-[10px] bg-danger px-5 text-[13px] font-bold text-on-accent hover:bg-danger-hover disabled:opacity-50"
              >
                {mode === 'reject'
                  ? t('userAccounts:actions.confirmReject')
                  : t('userAccounts:actions.confirmDisable')}
              </button>
            </>
          ) : (
            <>
              {account.verificationStatus === 'PendingVerification' && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setMode('reject')}
                    className="admin-btn-press h-10 cursor-pointer rounded-[10px] border border-danger-border bg-surface px-4 text-[13px] font-bold text-danger-strong hover:bg-danger-subtle disabled:opacity-50"
                  >
                    {t('userAccounts:actions.reject')}
                  </button>
                  <button
                    type="button"
                    disabled={busy || !allChecked}
                    onClick={() =>
                      onVerify(account, {
                        verificationMethod:
                          account.identifierType === 'RemittanceRecipient'
                            ? 'PhoneAndIdentityMatch'
                            : 'DocumentProof',
                        verificationNotes: notes.trim() || undefined,
                        nameMatched,
                        identifierMatched,
                        proofAuthenticAndUnique: proofAuthentic,
                      })
                    }
                    className="admin-btn-press inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <AppIcon name="check" size="xs" />
                    <span>{t('userAccounts:actions.verify')}</span>
                  </button>
                </>
              )}

              {account.verificationStatus === 'Verified' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setMode('disable')}
                  className="admin-btn-press h-10 cursor-pointer rounded-[10px] border border-warning-border bg-warning-soft px-4 text-[13px] font-bold text-warning-strong disabled:opacity-50"
                >
                  {t('userAccounts:actions.disable')}
                </button>
              )}

              {(account.verificationStatus === 'Rejected' ||
                account.verificationStatus === 'Disabled') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onReopen(account)}
                  className="admin-btn-press h-10 cursor-pointer rounded-[10px] border border-primary-border bg-primary-soft px-4 text-[13px] font-bold text-primary-text disabled:opacity-50"
                >
                  {t('userAccounts:actions.reopen')}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
