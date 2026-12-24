import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  FinancialProviderDto,
  PlatformFinancialAccountDto,
} from '../types/providers.types.ts';
import { ProviderBrandBadge } from './ProviderBrandBadge.tsx';

export interface PlatformAccountCardProps {
  account: PlatformFinancialAccountDto;
  provider?: FinancialProviderDto;
  isArabic: boolean;
  isLastPlatformTopup: boolean;
  toggling: boolean;
  onEdit: (account: PlatformFinancialAccountDto) => void;
  onToggle: (account: PlatformFinancialAccountDto) => void;
}

const amountFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
});

/** Spacious 2-column elevated card for an official Hamoula treasury bank/wallet account. */
export function PlatformAccountCard({
  account,
  provider,
  isArabic,
  isLastPlatformTopup,
  toggling,
  onEdit,
  onToggle,
}: PlatformAccountCardProps) {
  const { t } = useTranslation(['providers', 'common']);
  const [copied, setCopied] = useState(false);

  const primaryName = isArabic
    ? account.accountDisplayNameAr
    : account.accountDisplayNameEn;
  const providerName = provider
    ? isArabic
      ? provider.nameAr
      : provider.nameEn
    : '—';
  const toggleDisabled = toggling || isLastPlatformTopup;

  const todayTotal = account.todayCollectionTotal ?? 0;
  const dailyLimit = account.dailyCollectionLimit;
  const limitPercent =
    dailyLimit !== null
      ? Math.min(100, Math.round((todayTotal / Math.max(1, dailyLimit)) * 100))
      : 0;

  const handleCopyIdentifier = async () => {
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
      className={`admin-surface-card admin-surface-card-interactive flex h-full flex-col overflow-hidden ${
        account.isActive ? '' : 'opacity-80'
      }`}
    >
      <div
        className={`h-1.5 w-full ${account.isActive ? 'bg-success' : 'bg-ink-faint'}`}
        aria-hidden="true"
      />

      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Header: Brand Logo + Full Treasury Name + Currency + Status */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <ProviderBrandBadge
              providerCode={provider?.providerCode ?? 'ACC'}
              category={provider?.providerCategory ?? 'Bank'}
              logoUrl={provider?.logoUrl}
              alt={primaryName}
              size="lg"
            />
            <div className="min-w-0">
              <h3 className="text-[15.5px] font-bold leading-snug text-ink">
                {primaryName}
              </h3>
              <p className="mt-0.5 truncate text-[12.5px] font-medium text-ink-muted">
                {providerName}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            <span className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-[11.5px] font-bold text-primary-text">
              {account.currencyCode}
            </span>
            {isLastPlatformTopup ? (
              <StatusBadge
                label={t('providers:badges.lastPlatformLocked')}
                tone="info"
                locked
              />
            ) : (
              <StatusBadge
                label={
                  account.isActive
                    ? t('providers:badges.active')
                    : t('providers:badges.inactive')
                }
                tone={account.isActive ? 'success' : 'neutral'}
                showDot
              />
            )}
          </div>
        </div>

        {/* Inset Details Box: Identifier + Holder + Linked Ledger + Balance */}
        <div className="divide-y divide-line-subtle rounded-[12px] border border-line-subtle bg-surface-subtle px-4 py-1 text-[13px]">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="text-[12px] font-semibold text-ink-muted">
              {t('providers:cards.accountIdentifier')}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span
                dir="ltr"
                className="font-mono text-[14px] font-extrabold text-ink tabular-nums"
              >
                {account.accountNumberOrIdentifier}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyIdentifier()}
                aria-label={`${t('providers:actions.copy')} ${account.accountNumberOrIdentifier}`}
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] border border-line bg-surface px-2 text-[11.5px] font-semibold text-ink-secondary transition hover:border-primary/40 hover:text-primary-text"
              >
                <AppIcon name={copied ? 'check' : 'copy'} size="xs" />
                <span>
                  {copied
                    ? t('providers:actions.copied')
                    : t('providers:actions.copy')}
                </span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="text-[12px] font-semibold text-ink-muted">
              {t('providers:cards.holderName')}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-ink">
                {account.accountHolderName}
              </span>
              {account.identifierType && (
                <span className="rounded-md border border-line-subtle bg-surface px-1.5 py-0.5 text-[10.5px] font-semibold text-ink-secondary">
                  {t(`providers:identifierTypes.${account.identifierType}`)}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="text-[12px] font-semibold text-ink-muted">
              {t('providers:cards.ledgerAccount')}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span
                dir="ltr"
                className="inline-flex items-center gap-1 rounded-md border border-line-subtle bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-body"
              >
                <AppIcon name="lock" size="xs" />
                <span>
                  {account.linkedLedgerAccountCode ||
                    `#${account.linkedLedgerAccountId.slice(0, 8)}`}
                </span>
              </span>
              <span
                dir="ltr"
                className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-[12px] font-bold text-primary-text tabular-nums"
              >
                {amountFormatter.format(account.ledgerBalance ?? 0)}{' '}
                {account.currencyCode}
              </span>
            </div>
          </div>
        </div>

        {/* Daily Collection Limit Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[12px]">
            <span className="font-semibold text-ink-muted">
              {t('providers:cards.dailyLimit')}
            </span>
            {dailyLimit !== null ? (
              <span
                dir="ltr"
                className="font-mono font-bold text-ink tabular-nums"
              >
                {amountFormatter.format(todayTotal)} /{' '}
                {amountFormatter.format(dailyLimit)} {account.currencyCode}
              </span>
            ) : (
              <span className="font-semibold text-ink-secondary">
                {t('providers:badges.unlimited')}
              </span>
            )}
          </div>
          {dailyLimit !== null && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className={`h-full rounded-full transition-all ${
                  limitPercent >= 90
                    ? 'bg-danger'
                    : limitPercent >= 70
                      ? 'bg-warning'
                      : 'bg-primary'
                }`}
                style={{ width: `${limitPercent}%` }}
              />
            </div>
          )}
        </div>

        {/* Footer: Capabilities + Edit + Active Toggle */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle pt-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-bold text-ink-muted tabular-nums">
              #{account.sortOrder}
            </span>
            {account.isAllowedForTopup && (
              <StatusBadge
                label={t('providers:badges.topupSource')}
                tone="success"
              />
            )}
            {account.isAllowedForPayoutSource && (
              <StatusBadge
                label={t('providers:badges.payoutSource')}
                tone="info"
              />
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onEdit(account)}
              aria-label={`${t('common:actions.edit')} ${primaryName}`}
              className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-ink transition hover:border-primary/40 hover:bg-surface-subtle"
            >
              <AppIcon name="edit" size="xs" />
              <span>{t('common:actions.edit')}</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={account.isActive}
              aria-label={`${t('providers:columns.status')} ${primaryName}`}
              disabled={toggleDisabled}
              title={
                isLastPlatformTopup
                  ? t('providers:validation.lastPlatformTopupLocked')
                  : undefined
              }
              onClick={() => onToggle(account)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                toggleDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
              } ${account.isActive ? 'bg-primary' : 'bg-line'}`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-on-accent shadow-xs transition-transform ${
                  account.isActive
                    ? 'translate-x-5 rtl:-translate-x-5'
                    : 'translate-x-0.5 rtl:-translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
