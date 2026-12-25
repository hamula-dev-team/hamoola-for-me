import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import {
  SearchableSelect,
  type SearchableSelectItem,
} from '../../../shared/components/ui/SearchableSelect.tsx';
import type {
  FinancialProviderDto,
  PlatformFinancialAccountDto,
} from '../types/wallet.types.ts';

type CategoryFilter = 'all' | 'Bank' | 'MobileEWallet' | 'RemittanceNetwork';

export interface PlatformAccountPickerProps {
  accounts: PlatformFinancialAccountDto[];
  providersById: Map<string, FinancialProviderDto>;
  value: string;
  onChange: (platformAccountId: string) => void;
  lang: 'ar' | 'en';
  preferredCurrency?: string;
}

const FILTER_ORDER: readonly CategoryFilter[] = [
  'all',
  'Bank',
  'MobileEWallet',
  'RemittanceNetwork',
] as const;

/** Flexible searchable picker for Hamoula official receiving accounts (scales cleanly to 16+ providers). */
export function PlatformAccountPicker({
  accounts,
  providersById,
  value,
  onChange,
  lang,
  preferredCurrency,
}: PlatformAccountPickerProps) {
  const { t } = useTranslation(['wallet']);
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [currencyFilter, setCurrencyFilter] = useState<string>(
    preferredCurrency || 'ALL',
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const availableCurrencies = useMemo(
    () => Array.from(new Set(accounts.map((a) => a.currencyCode))).sort(),
    [accounts],
  );

  const currencyScopedAccounts = useMemo(() => {
    if (currencyFilter === 'ALL') return accounts;
    return accounts.filter((a) => a.currencyCode === currencyFilter);
  }, [accounts, currencyFilter]);

  const counts = useMemo(() => {
    const map: Record<CategoryFilter, number> = {
      all: currencyScopedAccounts.length,
      Bank: 0,
      MobileEWallet: 0,
      RemittanceNetwork: 0,
    };
    for (const acc of currencyScopedAccounts) {
      const cat = providersById.get(acc.financialProviderId)?.providerCategory;
      if (cat === 'Bank' || cat === 'MobileEWallet' || cat === 'RemittanceNetwork') {
        map[cat]++;
      }
    }
    return map;
  }, [currencyScopedAccounts, providersById]);

  const filtered = useMemo(() => {
    if (category === 'all') return currencyScopedAccounts;
    return currencyScopedAccounts.filter(
      (a) => providersById.get(a.financialProviderId)?.providerCategory === category,
    );
  }, [category, currencyScopedAccounts, providersById]);

  const selected = useMemo(
    () => accounts.find((a) => a.platformAccountId === value) ?? filtered[0],
    [accounts, filtered, value],
  );
  const selectedProvider = selected
    ? providersById.get(selected.financialProviderId)
    : undefined;

  const handleCopy = async (accountId: string, identifier: string) => {
    try {
      await navigator.clipboard.writeText(identifier);
      setCopiedId(accountId);
      window.setTimeout(() => setCopiedId((prev) => (prev === accountId ? null : prev)), 2000);
    } catch {
      // Clipboard may be unavailable on non-HTTPS contexts
    }
  };

  if (accounts.length === 0) {
    return (
      <p className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 text-[13px] text-ink-muted">
        {t('wallet:topupForm.noReceivingAccounts')}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {/* Compact currency + category filter chips */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('wallet:topupForm.chooseAccount')}>
          {FILTER_ORDER.filter((key) => key === 'all' || counts[key] > 0).map((key) => {
            const active = category === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setCategory(key);
                  const nextList =
                    key === 'all'
                      ? currencyScopedAccounts
                      : currencyScopedAccounts.filter(
                          (a) => providersById.get(a.financialProviderId)?.providerCategory === key,
                        );
                  if (nextList.length > 0 && !nextList.some((a) => a.platformAccountId === value)) {
                    onChange(nextList[0].platformAccountId);
                  }
                }}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
                  active
                    ? 'bg-primary text-on-accent shadow-xs'
                    : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-line hover:text-ink'
                }`}
              >
                {t(`wallet:categories.${key}`)}{' '}
                <span className="tabular-nums opacity-80">({counts[key]})</span>
              </button>
            );
          })}
        </div>

        {availableCurrencies.length > 1 && (
          <div className="flex gap-1 rounded-[10px] border border-line-subtle bg-surface-subtle p-0.5">
            {(['ALL', ...availableCurrencies] as const).map((cur) => {
              const active = currencyFilter === cur;
              return (
                <button
                  key={cur}
                  type="button"
                  onClick={() => {
                    setCurrencyFilter(cur);
                    const nextScope =
                      cur === 'ALL' ? accounts : accounts.filter((a) => a.currencyCode === cur);
                    const nextList =
                      category === 'all'
                        ? nextScope
                        : nextScope.filter(
                            (a) => providersById.get(a.financialProviderId)?.providerCategory === category,
                          );
                    const pick = nextList[0] ?? nextScope[0];
                    if (pick && !nextList.some((a) => a.platformAccountId === value)) {
                      if (nextList.length === 0) setCategory('all');
                      onChange(pick.platformAccountId);
                    }
                  }}
                  className={`cursor-pointer rounded-[8px] px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? 'bg-primary text-on-accent'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {cur === 'ALL' ? t('wallet:categories.allCurrencies') : cur}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Flexible searchable dropdown with mandatory provider brand icons */}
      <div>
        <label className="mb-1.5 block text-[12.5px] font-bold text-ink-secondary">
          {t('wallet:topupForm.chooseAccount')}
        </label>
        <SearchableSelect
          value={selected?.platformAccountId ?? ''}
          onValueChange={onChange}
          className="h-11 w-full rounded-[12px] border border-line bg-surface-subtle px-3 text-[13.5px] font-semibold text-ink"
          items={filtered.map((acc): SearchableSelectItem => {
            const prov = providersById.get(acc.financialProviderId);
            const label = prov
              ? lang === 'ar'
                ? prov.nameAr
                : prov.nameEn
              : lang === 'ar'
                ? acc.accountDisplayNameAr
                : acc.accountDisplayNameEn;
            return {
              value: acc.platformAccountId,
              label,
              subtitle: acc.accountNumberOrIdentifier,
              keywords: `${prov?.providerCode ?? ''} ${acc.currencyCode} ${acc.accountDisplayNameAr} ${acc.accountDisplayNameEn}`,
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
                  className="rounded bg-primary-soft px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-primary-text"
                >
                  {acc.currencyCode}
                </span>
              ),
            };
          })}
        />
      </div>

      {/* Single compact selected account receipt strip */}
      {selected && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-primary-border bg-surface-subtle p-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[12px] border border-line-subtle bg-logo-plate p-1">
              <PaymentBrandIcon
                providerCode={selectedProvider?.providerCode ?? ''}
                logoUrl={selectedProvider?.logoUrl}
                alt={lang === 'ar' ? selected.accountDisplayNameAr : selected.accountDisplayNameEn}
                size={34}
                fallback={<AppIcon name="building" size="sm" />}
              />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12px] text-ink-muted">
                {selected.accountHolderName}
              </p>
              <p
                dir="ltr"
                className="text-start font-mono text-[15px] font-extrabold tracking-wide text-ink tabular-nums"
              >
                {selected.accountNumberOrIdentifier}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleCopy(selected.platformAccountId, selected.accountNumberOrIdentifier)}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12px] font-bold text-ink transition hover:border-primary/50 hover:text-primary-text"
          >
            <AppIcon
              name={copiedId === selected.platformAccountId ? 'check' : 'copy'}
              size="xs"
            />
            <span>
              {copiedId === selected.platformAccountId
                ? t('wallet:topupForm.copied')
                : t('wallet:topupForm.copyNumber')}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
