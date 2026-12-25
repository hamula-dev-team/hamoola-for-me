import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  AdminUserFinancialAccountDto,
  NameMatchStatus,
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

function maskIdentifier(raw: string): string {
  const s = raw.trim();
  if (s.length <= 4) return s;
  return `${s.slice(0, 4)}****${s.slice(-3)}`;
}

export interface AccountGovernanceCardProps {
  account: AdminUserFinancialAccountDto;
  isArabic: boolean;
  onReviewProof: (account: AdminUserFinancialAccountDto) => void;
  onDisable: (account: AdminUserFinancialAccountDto) => void;
  onReject: (account: AdminUserFinancialAccountDto) => void;
  onReopen: (account: AdminUserFinancialAccountDto) => void;
  busy?: boolean;
}

/** Spacious elevated card representing one user bank, e-wallet, or remittance account. */
export function AccountGovernanceCard({
  account,
  isArabic,
  onReviewProof,
  onDisable,
  onReject,
  onReopen,
  busy = false,
}: AccountGovernanceCardProps) {
  const { t } = useTranslation(['userAccounts']);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const providerName = isArabic ? account.providerNameAr : account.providerNameEn;
  const displayTitle = account.accountAliasName?.trim() || providerName;
  const isPending = account.verificationStatus === 'PendingVerification';
  const isVerified = account.verificationStatus === 'Verified';
  const isClosedOrRejected =
    account.verificationStatus === 'Rejected' || account.verificationStatus === 'Disabled';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(account.accountNumberOrIdentifier);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked outside secure context
    }
  };

  return (
    <article
      className={`admin-surface-card flex h-full flex-col overflow-hidden ${
        account.hasCrossUserDuplicateIdentifier ? 'border-danger-border' : ''
      }`}
    >
      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Card Header: Logo Plate + Alias/Provider + Currency + Status */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] border border-line bg-logo-plate p-1.5 shadow-2xs">
              <PaymentBrandIcon
                providerCode={account.providerCode}
                logoUrl={account.providerLogoUrl}
                alt={providerName}
                size={36}
                fallback={<AppIcon name="wallet" size="md" />}
              />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[15.5px] font-bold text-ink">{displayTitle}</h3>
              <p className="mt-0.5 truncate text-[12.5px] font-medium text-ink-muted">
                {providerName}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <StatusBadge
              label={t(`userAccounts:statuses.${account.verificationStatus}`)}
              tone={statusTone(account.verificationStatus)}
            />
            <span
              dir="ltr"
              className="rounded-md border border-primary-border bg-primary-soft px-2 py-0.5 font-mono text-[11px] font-bold text-primary-text"
            >
              {account.currencyCode}
            </span>
          </div>
        </div>

        {/* Cross-User Duplicate Warning */}
        {account.hasCrossUserDuplicateIdentifier && (
          <div className="flex items-center gap-2 rounded-[12px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12px] font-bold text-danger-strong">
            <AppIcon name="shieldWarning" size="xs" />
            <span>{t('userAccounts:alerts.crossUserDuplicate')}</span>
          </div>
        )}

        {/* Inset Structured Account Details */}
        <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11.5px] font-semibold text-ink-muted">
                {t('userAccounts:review.holderName')}
              </p>
              <p className="mt-0.5 text-[13.5px] font-bold text-ink">
                {account.accountHolderName}
              </p>
            </div>
            <StatusBadge
              label={t(`userAccounts:nameMatch.${account.nameMatchStatus}`)}
              tone={matchTone(account.nameMatchStatus)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3">
            <div>
              <p className="text-[11.5px] font-semibold text-ink-muted">
                {t(`userAccounts:identifierTypes.${account.identifierType}`, {
                  defaultValue: account.identifierType,
                })}
              </p>
              <p
                dir="ltr"
                className="mt-0.5 text-start font-mono text-[14.5px] font-extrabold tracking-wide text-primary-text tabular-nums"
              >
                {revealed
                  ? account.accountNumberOrIdentifier
                  : maskIdentifier(account.accountNumberOrIdentifier)}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRevealed((v) => !v)}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-line bg-surface px-2.5 text-[11.5px] font-semibold text-ink-secondary transition hover:border-primary/40 hover:text-ink"
              >
                <AppIcon name={revealed ? 'eyeOff' : 'eye'} size="xs" />
                <span>{revealed ? t('userAccounts:actions.hide') : t('userAccounts:actions.reveal')}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-line bg-surface px-2.5 text-[11.5px] font-semibold text-ink-secondary transition hover:border-primary/40 hover:text-ink"
              >
                <AppIcon name={copied ? 'check' : 'copy'} size="xs" />
                <span>{copied ? t('userAccounts:actions.copied') : t('userAccounts:actions.copy')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Capabilities, Ownership & Proof Meta Badges */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
            {t(`userAccounts:ownership.${account.ownershipRelation}`)}
          </span>
          {account.supportsTopup && (
            <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
              {t('userAccounts:badges.supportsTopup')}
            </span>
          )}
          {account.supportsPayout && (
            <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
              {t('userAccounts:badges.supportsPayout')}
            </span>
          )}
          {account.isDefaultForPayout && (
            <span className="rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-[11px] font-bold text-success-strong">
              {t('userAccounts:badges.defaultPayout')}
            </span>
          )}
          {account.isDefaultForTopup && (
            <span className="rounded-full border border-primary-border bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary-text">
              {t('userAccounts:badges.defaultTopup')}
            </span>
          )}
          {account.proofPreviewUrl ? (
            <span className="rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-[11px] font-bold text-success-strong">
              {t('userAccounts:badges.proofAttached')}
            </span>
          ) : (
            <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
              {account.identifierType === 'RemittanceRecipient'
                ? t('userAccounts:badges.remittanceProof')
                : t('userAccounts:badges.noProofFile')}
            </span>
          )}
        </div>

        {/* Rejection / Disable Reason Callout */}
        {account.verificationStatus === 'Rejected' && account.rejectionReason && (
          <div className="rounded-[12px] border border-danger-border bg-danger-subtle px-3 py-2 text-[12px] text-danger-strong">
            <strong>{t('userAccounts:rejectModal.currentReason')}:</strong> {account.rejectionReason}
          </div>
        )}
        {account.verificationStatus === 'Disabled' && account.disableReason && (
          <div className="rounded-[12px] border border-warning-border bg-warning-soft px-3 py-2 text-[12px] text-warning-strong">
            <strong>{t('userAccounts:disableModal.currentReason')}:</strong> {account.disableReason}
          </div>
        )}

        {/* Action Footer */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3.5">
          {account.isSelfOwned ? (
            <span className="text-[12px] font-semibold text-ink-muted">
              {t('userAccounts:actions.selfOwnedLocked')}
            </span>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onReviewProof(account)}
                className="admin-btn-press inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
              >
                <AppIcon name={isPending ? 'shieldCheck' : 'eye'} size="xs" />
                <span>
                  {isPending
                    ? t('userAccounts:actions.reviewAndVerify')
                    : t('userAccounts:actions.viewDetailsAndProof')}
                </span>
              </button>

              <Link
                to={`/finance/reports/user-statement/${account.ownerAccountId}?currency=${account.currencyCode}&accountId=${account.userFinancialAccountId}`}
                title={isArabic ? 'كشف حركات هذا الحساب فقط (PDF)' : 'Statement for this account only (PDF)'}
                className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1 rounded-[10px] border border-line bg-surface px-3 text-[12px] font-bold text-ink-secondary hover:border-primary/40 hover:text-primary-text"
              >
                <AppIcon name="fileText" size="xs" />
                <span>{isArabic ? 'كشف الحساب' : 'Statement'}</span>
              </Link>

              {isPending && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onReject(account)}
                  className="admin-btn-press h-9 cursor-pointer rounded-[10px] border border-danger-border bg-surface px-3.5 text-[12.5px] font-bold text-danger-strong hover:bg-danger-subtle disabled:opacity-50"
                >
                  {t('userAccounts:actions.rejectShort')}
                </button>
              )}

              {isVerified && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDisable(account)}
                  className="admin-btn-press h-9 cursor-pointer rounded-[10px] border border-warning-border bg-warning-soft px-3.5 text-[12.5px] font-bold text-warning-strong disabled:opacity-50"
                >
                  {t('userAccounts:actions.disableShort')}
                </button>
              )}

              {isClosedOrRejected && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onReopen(account)}
                  className="admin-btn-press h-9 cursor-pointer rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[12.5px] font-bold text-primary-text disabled:opacity-50"
                >
                  {t('userAccounts:actions.reopen')}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
