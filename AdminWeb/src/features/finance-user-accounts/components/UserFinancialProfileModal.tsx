import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import { StatusBadge, type StatusBadgeTone } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  AdminUserFinancialAccountDto,
  UserFinancialProfileSummaryDto,
} from '../types/userAccounts.types.ts';

function statusTone(status: string): StatusBadgeTone {
  switch (status) {
    case 'Verified':
    case 'VerifiedReady':
      return 'success';
    case 'PendingVerification':
    case 'PendingOnly':
      return 'warning';
    case 'Rejected':
    case 'AllDisabledOrRejected':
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

export interface UserFinancialProfileModalProps {
  summary: UserFinancialProfileSummaryDto;
  accounts: AdminUserFinancialAccountDto[];
  isArabic: boolean;
  onInspectAccount: (acc: AdminUserFinancialAccountDto) => void;
  onClose: () => void;
}

/** Centered unified user financial profile showing every linked bank, e-wallet, and remittance account. */
export function UserFinancialProfileModal({
  summary,
  accounts,
  isArabic,
  onInspectAccount,
  onClose,
}: UserFinancialProfileModalProps) {
  const { t } = useTranslation(['userAccounts']);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  return (
    <div
      className="admin-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="admin-modal-panel flex max-h-[calc(100vh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-[20px] border border-line-subtle bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line-subtle px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-[17px] font-bold text-ink">
                {summary.ownerDisplayName}
              </h2>
              <StatusBadge
                label={t(`userAccounts:readiness.${summary.readinessStatus}`)}
                tone={statusTone(summary.readinessStatus)}
              />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12.5px] text-ink-muted">
              <span>{summary.ownerRoleLabel || t('userAccounts:labels.customer')}</span>
              <span aria-hidden="true">•</span>
              <span className="tabular-nums">
                {t('userAccounts:labels.accountCount', { count: summary.totalActiveAccounts })}
              </span>
            </p>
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

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {accounts.map((acc) => {
            const provName = isArabic ? acc.providerNameAr : acc.providerNameEn;
            const isShown = Boolean(revealed[acc.userFinancialAccountId]);

            return (
              <article
                key={acc.userFinancialAccountId}
                className="flex flex-col gap-3 rounded-[16px] border border-line-subtle bg-surface-subtle p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-line-subtle bg-logo-plate p-1">
                      <PaymentBrandIcon
                        providerCode={acc.providerCode}
                        logoUrl={acc.providerLogoUrl}
                        alt={provName}
                        size={30}
                        fallback={<AppIcon name="wallet" size="sm" />}
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-ink">
                        {acc.accountAliasName || provName}
                      </p>
                      <p className="truncate text-[12px] text-ink-muted">
                        {provName} • {t(`userAccounts:ownership.${acc.ownershipRelation}`)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      dir="ltr"
                      className="rounded bg-primary-soft px-2 py-0.5 font-mono text-[11px] font-bold text-primary-text"
                    >
                      {acc.currencyCode}
                    </span>
                    <StatusBadge
                      label={t(`userAccounts:statuses.${acc.verificationStatus}`)}
                      tone={statusTone(acc.verificationStatus)}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line-subtle bg-surface px-3 py-2">
                  <span className="text-[12.5px] font-bold text-ink">{acc.accountHolderName}</span>
                  <div className="flex items-center gap-2">
                    <span
                      dir="ltr"
                      className="font-mono text-[13px] font-bold text-primary-text tabular-nums"
                    >
                      {isShown
                        ? acc.accountNumberOrIdentifier
                        : maskIdentifier(acc.accountNumberOrIdentifier)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealed((prev) => ({
                          ...prev,
                          [acc.userFinancialAccountId]: !isShown,
                        }))
                      }
                      className="cursor-pointer text-[11.5px] font-bold text-primary-text hover:underline"
                    >
                      {isShown ? t('userAccounts:actions.hide') : t('userAccounts:actions.reveal')}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {acc.hasCrossUserDuplicateIdentifier && (
                      <StatusBadge label={t('userAccounts:badges.duplicateAlert')} tone="danger" />
                    )}
                    {acc.nameMatchStatus === 'Mismatch' && (
                      <StatusBadge label={t('userAccounts:nameMatch.Mismatch')} tone="danger" />
                    )}
                    {acc.proofPreviewUrl && (
                      <span className="rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success-strong">
                        {t('userAccounts:badges.proofAttached')}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectAccount(acc)}
                    className="admin-btn-press h-8 cursor-pointer rounded-[9px] bg-primary px-3.5 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
                  >
                    {acc.verificationStatus === 'PendingVerification'
                      ? t('userAccounts:actions.reviewProof')
                      : t('userAccounts:actions.manageAccount')}
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <div className="flex items-center justify-center border-t border-line-subtle bg-surface-subtle px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="admin-btn-press h-9 cursor-pointer rounded-[10px] border border-line bg-surface px-5 text-[13px] font-semibold text-ink-secondary"
          >
            {t('userAccounts:actions.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}
