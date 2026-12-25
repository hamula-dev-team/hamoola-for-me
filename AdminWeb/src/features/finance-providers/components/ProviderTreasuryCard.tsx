import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  FinancialProviderDto,
  PlatformFinancialAccountDto,
} from '../types/providers.types.ts';
import { ProviderBrandBadge } from './ProviderBrandBadge.tsx';

export interface ProviderTreasuryCardProps {
  provider: FinancialProviderDto;
  currencySlots: string[];
  accountsByCurrency: Map<string, PlatformFinancialAccountDto>;
  isArabic: boolean;
  activePlatformTopupCount: number;
  togglingId: string | null;
  onAddAccount: (providerId: string, currencyCode: string) => void;
  onEditAccount: (account: PlatformFinancialAccountDto) => void;
  onToggleAccount: (account: PlatformFinancialAccountDto) => void;
}

const amountFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
});

function railColor(provider: FinancialProviderDto): string {
  if (!provider.isActive) return 'bg-ink-faint';
  if (provider.providerCategory === 'Bank') return 'bg-primary';
  if (provider.providerCategory === 'MobileEWallet') return 'bg-success';
  return 'bg-copper-accent';
}

/** Grouped treasury card showing one bank/wallet with separate YER / SAR / USD single-currency slots. */
export function ProviderTreasuryCard({
  provider,
  currencySlots,
  accountsByCurrency,
  isArabic,
  activePlatformTopupCount,
  togglingId,
  onAddAccount,
  onEditAccount,
  onToggleAccount,
}: ProviderTreasuryCardProps) {
  const { t } = useTranslation(['providers', 'common']);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const providerName = isArabic ? provider.nameAr : provider.nameEn;
  const configuredCount = currencySlots.filter((c) =>
    accountsByCurrency.has(c),
  ).length;

  const handleCopy = async (accountId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(accountId);
      window.setTimeout(() => setCopiedId((prev) => (prev === accountId ? null : prev)), 1800);
    } catch {
      // Clipboard may be blocked outside secure context
    }
  };

  return (
    <article
      className={`admin-surface-card flex h-full flex-col overflow-hidden ${
        provider.isActive ? '' : 'opacity-80'
      }`}
    >
      <div className={`h-1.5 w-full ${railColor(provider)}`} aria-hidden="true" />

      <div className="flex flex-1 flex-col gap-4 p-5">
        {/* Provider Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <ProviderBrandBadge
              providerCode={provider.providerCode}
              category={provider.providerCategory}
              logoUrl={provider.logoUrl}
              alt={providerName}
              size="lg"
            />
            <div className="min-w-0">
              <h3 className="text-[15.5px] font-bold leading-snug text-ink">
                {providerName}
              </h3>
              <p className="mt-0.5 text-[12px] font-medium text-ink-muted">
                {t(`providers:categories.${provider.providerCategory}`)} •{' '}
                <span className="font-mono">{provider.providerCode}</span>
              </p>
            </div>
          </div>

          <span className="rounded-full border border-line-subtle bg-surface-subtle px-2.5 py-1 text-[11.5px] font-bold text-ink-secondary tabular-nums">
            {t('providers:treasury.coverageCount', {
              configured: configuredCount,
              total: currencySlots.length,
            })}
          </span>
        </div>

        {/* Currency Sub-Cards Grid (1–3 independent single-currency slots) */}
        <div
          className={`grid grid-cols-1 gap-3 ${
            currencySlots.length >= 3
              ? 'xl:grid-cols-3 md:grid-cols-2'
              : currencySlots.length === 2
                ? 'md:grid-cols-2'
                : 'max-w-xl'
          }`}
        >
          {currencySlots.map((currency) => {
            const acc = accountsByCurrency.get(currency);

            if (!acc) {
              return (
                <div
                  key={currency}
                  className="flex min-h-[188px] flex-col items-center justify-center gap-3 rounded-[14px] border border-dashed border-line bg-surface-subtle p-4 text-center"
                >
                  <span className="rounded-md bg-canvas px-2.5 py-1 font-mono text-[12.5px] font-extrabold text-ink-secondary">
                    {currency}
                  </span>
                  <p className="text-[12.5px] font-medium text-ink-muted">
                    {t('providers:treasury.notConfiguredYet')}
                  </p>
                  <button
                    type="button"
                    onClick={() => onAddAccount(provider.providerId, currency)}
                    className="admin-btn-press inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3.5 text-[12.5px] font-bold text-primary-text transition hover:bg-primary hover:text-on-accent"
                  >
                    <AppIcon name="plus" size="xs" />
                    <span>
                      {t('providers:treasury.addCurrencyAccount', { currency })}
                    </span>
                  </button>
                </div>
              );
            }

            const isLastPlatformTopup =
              acc.isActive &&
              acc.isAllowedForTopup &&
              activePlatformTopupCount <= 1;
            const toggleDisabled =
              togglingId === acc.platformAccountId || isLastPlatformTopup;
            const todayTotal = acc.todayCollectionTotal ?? 0;
            const limitPct =
              acc.dailyCollectionLimit !== null
                ? Math.min(
                    100,
                    Math.round(
                      (todayTotal / Math.max(1, acc.dailyCollectionLimit)) * 100,
                    ),
                  )
                : 0;

            return (
              <section
                key={acc.platformAccountId}
                className={`flex flex-col gap-3 rounded-[14px] border bg-surface-subtle p-3.5 ${
                  acc.isActive
                    ? 'border-line'
                    : 'border-dashed border-line-subtle opacity-75'
                }`}
              >
                {/* Currency & Status Header */}
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-[12px] font-extrabold text-primary-text">
                    {acc.currencyCode}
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
                        acc.isActive
                          ? t('providers:badges.active')
                          : t('providers:badges.inactive')
                      }
                      tone={acc.isActive ? 'success' : 'neutral'}
                      showDot
                    />
                  )}
                </div>

                {/* Account Number + Copy */}
                <div className="flex items-center justify-between gap-2 rounded-[10px] border border-line-subtle bg-surface px-2.5 py-2">
                  <span
                    dir="ltr"
                    className="truncate font-mono text-[13.5px] font-extrabold text-ink tabular-nums"
                  >
                    {acc.accountNumberOrIdentifier}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        acc.platformAccountId,
                        acc.accountNumberOrIdentifier,
                      )
                    }
                    className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-[6px] border border-line bg-surface-subtle px-2 text-[11px] font-semibold text-ink-secondary transition hover:border-primary/40 hover:text-primary-text"
                  >
                    <AppIcon
                      name={copiedId === acc.platformAccountId ? 'check' : 'copy'}
                      size="xs"
                    />
                    <span>
                      {copiedId === acc.platformAccountId
                        ? t('providers:actions.copied')
                        : t('providers:actions.copy')}
                    </span>
                  </button>
                </div>

                {/* Ledger Link Badge (full internal code in tooltip) & Balance */}
                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span
                    className="inline-flex items-center gap-1 rounded-md border border-line-subtle bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-muted"
                    title={acc.linkedLedgerAccountCode ?? acc.linkedLedgerAccountId}
                  >
                    <AppIcon name="lock" size="xs" />
                    <span>{t('providers:treasury.ledgerLinked')}</span>
                  </span>
                  <span
                    dir="ltr"
                    className="shrink-0 font-mono font-bold text-primary-text tabular-nums"
                  >
                    {amountFormatter.format(acc.ledgerBalance ?? 0)}{' '}
                    {acc.currencyCode}
                  </span>
                </div>

                {/* Daily Limit Bar */}
                {acc.dailyCollectionLimit !== null && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-ink-muted">
                      <span>{t('providers:cards.dailyLimit')}</span>
                      <span dir="ltr" className="font-mono tabular-nums">
                        {amountFormatter.format(todayTotal)} /{' '}
                        {amountFormatter.format(acc.dailyCollectionLimit)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${limitPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Actions Footer */}
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-line-subtle pt-2.5">
                  <div className="flex flex-wrap gap-1">
                    {acc.isAllowedForTopup && (
                      <span className="rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-bold text-success-strong">
                        {t('providers:treasury.topupShort')}
                      </span>
                    )}
                    {acc.isAllowedForPayoutSource && (
                      <span className="rounded bg-info-soft px-1.5 py-0.5 text-[10px] font-bold text-info-strong">
                        {t('providers:treasury.payoutShort')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/finance/treasury-reports/accounts/${acc.platformAccountId}`}
                      className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] border border-primary-border bg-primary-soft px-2 text-[11px] font-bold text-primary-text transition hover:bg-primary hover:text-on-accent"
                    >
                      <AppIcon name="fileText" size="xs" />
                      <span>{t('treasuryReports:actions.viewStatement')}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => onEditAccount(acc)}
                      className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] border border-line bg-surface px-2 text-[11.5px] font-semibold text-ink transition hover:border-primary/40 hover:bg-surface-subtle"
                    >
                      <AppIcon name="edit" size="xs" />
                      <span>{t('common:actions.edit')}</span>
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={acc.isActive}
                      aria-label={`${acc.currencyCode} ${providerName}`}
                      disabled={toggleDisabled}
                      onClick={() => onToggleAccount(acc)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent transition-colors ${
                        toggleDisabled
                          ? 'cursor-not-allowed opacity-50'
                          : 'cursor-pointer'
                      } ${acc.isActive ? 'bg-primary' : 'bg-line'}`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-on-accent shadow-xs transition-transform ${
                          acc.isActive
                            ? 'translate-x-4 rtl:-translate-x-4'
                            : 'translate-x-0.5 rtl:-translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </article>
  );
}
