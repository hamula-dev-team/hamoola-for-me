import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  FinancialProviderConfigDto,
  FinancialProviderDto,
  PlatformFinancialAccountDto,
  ProvidersTabKey,
} from '../types/providers.types.ts';
import { ProviderBrandBadge } from './ProviderBrandBadge.tsx';

export interface ProvidersCatalogTableProps {
  tab: ProvidersTabKey;
  providers: FinancialProviderDto[];
  allProviders: FinancialProviderDto[];
  configs: FinancialProviderConfigDto[];
  accounts: PlatformFinancialAccountDto[];
  allAccounts: PlatformFinancialAccountDto[];
  loading: boolean;
  apiUnavailable: boolean;
  hasActiveFilters: boolean;
  togglingId: string | null;
  onEditProvider: (provider: FinancialProviderDto) => void;
  onToggleProvider: (provider: FinancialProviderDto) => void;
  onReorderProviders: (orderedIds: string[]) => void;
  onPublishConfig: (baseConfig: FinancialProviderConfigDto) => void;
  onEditAccount: (account: PlatformFinancialAccountDto) => void;
  onToggleAccount: (account: PlatformFinancialAccountDto) => void;
  onReorderAccounts: (orderedIds: string[]) => void;
  onAddNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
}

/** Full-width 100% table for Financial Providers, Versioned Configs, and Hamoula Platform Accounts. */
export function ProvidersCatalogTable({
  tab,
  providers,
  allProviders,
  configs,
  accounts,
  allAccounts,
  loading,
  apiUnavailable,
  hasActiveFilters,
  togglingId,
  onEditProvider,
  onToggleProvider,
  onReorderProviders,
  onPublishConfig,
  onEditAccount,
  onToggleAccount,
  onReorderAccounts,
  onAddNew,
  onClearFilters,
  onRetry,
}: ProvidersCatalogTableProps) {
  const { t, i18n } = useTranslation(['providers', 'common']);
  const isArabic = i18n.language === 'ar';
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const providerMap = new Map(allProviders.map((p) => [p.providerId, p]));
  const activeTopupAccounts = allAccounts.filter(
    (a) => a.isActive && a.isAllowedForTopup,
  );
  const activePlatformTopupCount = activeTopupAccounts.length;

  const isSoleTopupProvider = (providerId: string): boolean =>
    activePlatformTopupCount === 1 &&
    activeTopupAccounts[0].financialProviderId === providerId;

  const activeListLength =
    tab === 'providers'
      ? providers.length
      : tab === 'configs'
        ? configs.length
        : accounts.length;

  if (loading) {
    return (
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="divide-y divide-line-subtle">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 px-5 py-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 animate-pulse rounded-[10px] bg-line-subtle" />
                <div className="space-y-2">
                  <div className="h-3.5 w-36 animate-pulse rounded bg-line-subtle" />
                  <div className="h-3 w-24 animate-pulse rounded bg-canvas" />
                </div>
              </div>
              <div className="h-6 w-28 animate-pulse rounded-full bg-canvas" />
              <div className="h-8 w-20 animate-pulse rounded-lg bg-line-subtle" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeListLength === 0) {
    if (hasActiveFilters) {
      return (
        <EmptyState
          icon="search"
          title={t('providers:empty.noFilterMatchesTitle')}
          description={t('providers:empty.noFilterMatchesDescription')}
          actionLabel={t('common:actions.resetFilters')}
          onAction={onClearFilters}
        />
      );
    }

    if (apiUnavailable) {
      return (
        <EmptyState
          icon="wallet"
          title={t('providers:empty.noBackendTitle')}
          description={t('providers:empty.noBackendDescription')}
          actionLabel={t(`providers:addButtons.${tab}`)}
          onAction={onAddNew}
          secondaryLabel={t('common:actions.refresh')}
          onSecondaryAction={onRetry}
        />
      );
    }

    return (
      <EmptyState
        icon="wallet"
        title={t('providers:empty.noItemsTitle')}
        description={t('providers:empty.noItemsDescription')}
        actionLabel={t(`providers:addButtons.${tab}`)}
        onAction={onAddNew}
      />
    );
  }

  const handleDropOrder = (
    targetId: string,
    orderedIds: string[],
    commit: (nextIds: string[]) => void,
  ) => {
    if (!draggingId || draggingId === targetId) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }
    const fromIdx = orderedIds.indexOf(draggingId);
    const toIdx = orderedIds.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }
    const next = [...orderedIds];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    commit(next);
    setDraggingId(null);
    setDragOverId(null);
  };

  if (tab === 'providers') {
    const sorted = [...providers].sort((a, b) => a.sortOrder - b.sortOrder);
    const orderedIds = sorted.map((p) => p.providerId);

    return (
      <div className="overflow-hidden rounded-[16px] border border-line-subtle bg-surface admin-surface-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-start">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
                <th className="w-16 px-4 py-3 text-start">
                  {t('providers:columns.order')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('providers:columns.provider')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('providers:columns.categoryCountry')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('providers:columns.currencies')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('providers:columns.capabilities')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('providers:columns.status')}
                </th>
                <th className="w-36 px-4 py-3 text-end">
                  {t('providers:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {sorted.map((item) => {
                const primaryName = isArabic ? item.nameAr : item.nameEn;
                const lockedSole =
                  item.isActive && isSoleTopupProvider(item.providerId);
                const toggleDisabled =
                  togglingId === item.providerId || lockedSole;

                return (
                  <tr
                    key={item.providerId}
                    draggable={!hasActiveFilters}
                    onDragStart={() => {
                      if (!hasActiveFilters) setDraggingId(item.providerId);
                    }}
                    onDragOver={(e) => {
                      if (!hasActiveFilters) {
                        e.preventDefault();
                        setDragOverId(item.providerId);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverId === item.providerId) setDragOverId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (!hasActiveFilters) {
                        handleDropOrder(
                          item.providerId,
                          orderedIds,
                          onReorderProviders,
                        );
                      }
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setDragOverId(null);
                    }}
                    className={`transition-colors ${
                      item.isActive
                        ? 'hover:bg-surface-subtle'
                        : 'bg-surface-subtle/60 opacity-75'
                    } ${dragOverId === item.providerId ? 'outline-2 outline-dashed outline-primary' : ''}`}
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-muted tabular-nums">
                        <span
                          aria-label={t('providers:columns.dragAria')}
                          className={`text-ink-faint ${hasActiveFilters ? 'cursor-not-allowed opacity-40' : 'cursor-grab'}`}
                        >
                          <AppIcon name="gripVertical" size="xs" />
                        </span>
                        <span>{item.sortOrder}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <ProviderBrandBadge
                          providerCode={item.providerCode}
                          category={item.providerCategory}
                          logoUrl={item.logoUrl}
                          alt={primaryName}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-[14px] font-bold text-ink">
                              {primaryName}
                            </span>
                            <span className="rounded-md bg-canvas px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-secondary">
                              {item.providerCode}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          label={t(`providers:categories.${item.providerCategory}`)}
                          tone={
                            item.providerCategory === 'Bank'
                              ? 'info'
                              : item.providerCategory === 'MobileEWallet'
                                ? 'success'
                                : 'warning'
                          }
                        />
                        <span className="rounded-md border border-line-subtle bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-bold text-ink-body">
                          {item.countryIso2}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {item.supportedCurrencies.map((code) => (
                          <span
                            key={code}
                            className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-[11.5px] font-bold text-primary-text"
                          >
                            {code}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {item.supportsManualReceiptTopup && (
                          <StatusBadge
                            label={t('providers:badges.manualTopup')}
                            tone="neutral"
                          />
                        )}
                        {item.supportsApiTopup && item.isApiEnabled && (
                          <StatusBadge
                            label={t('providers:badges.apiTopup')}
                            tone="info"
                          />
                        )}
                        {item.supportsManualPayout && (
                          <StatusBadge
                            label={t('providers:badges.manualPayout')}
                            tone="success"
                          />
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      {lockedSole ? (
                        <StatusBadge
                          label={t('providers:badges.lastPlatformLocked')}
                          tone="info"
                          locked
                        />
                      ) : (
                        <StatusBadge
                          label={
                            item.isActive
                              ? t('providers:badges.active')
                              : t('providers:badges.inactive')
                          }
                          tone={item.isActive ? 'success' : 'neutral'}
                          showDot
                        />
                      )}
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onEditProvider(item)}
                          aria-label={`${t('common:actions.edit')} ${primaryName}`}
                          className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] font-semibold text-ink transition hover:bg-surface-subtle cursor-pointer"
                        >
                          <AppIcon name="edit" size="xs" />
                          <span>{t('common:actions.edit')}</span>
                        </button>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={item.isActive}
                          aria-label={`${t('providers:columns.status')} ${primaryName}`}
                          disabled={toggleDisabled}
                          title={
                            lockedSole
                              ? t('providers:validation.lastPlatformTopupLocked')
                              : undefined
                          }
                          onClick={() => onToggleProvider(item)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                            toggleDisabled
                              ? 'cursor-not-allowed opacity-50'
                              : 'cursor-pointer'
                          } ${item.isActive ? 'bg-primary' : 'bg-line'}`}
                        >
                          <span
                            className={`inline-block h-5 w-5 rounded-full bg-on-accent shadow-xs transition-transform ${
                              item.isActive
                                ? 'translate-x-5 rtl:-translate-x-5'
                                : 'translate-x-0.5 rtl:-translate-x-0.5'
                            }`}
                          />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (tab === 'configs') {
    const sorted = [...configs].sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      return b.configVersion - a.configVersion;
    });

    return (
      <div className="overflow-hidden rounded-[16px] border border-line-subtle bg-surface admin-surface-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-start">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
                <th className="px-4 py-3 text-start">
                  {t('providers:columns.provider')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('providers:columns.version')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('providers:columns.integrationMode')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('providers:columns.fee')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('providers:columns.bounds')}
                </th>
                <th className="px-4 py-3 text-start">
                  {t('providers:columns.auditReason')}
                </th>
                <th className="w-40 px-4 py-3 text-end">
                  {t('providers:columns.actions')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {sorted.map((cfg) => {
                const prov = providerMap.get(cfg.financialProviderId);
                const provName = prov
                  ? isArabic
                    ? prov.nameAr
                    : prov.nameEn
                  : cfg.financialProviderId;

                const feeDisplay =
                  cfg.feeType === 'None'
                    ? t('providers:feeTypes.None')
                    : cfg.feeType === 'Percentage'
                      ? `${cfg.feeValue}%`
                      : `${cfg.feeValue}`;

                const boundsDisplay =
                  cfg.minOperationAmount === null &&
                  cfg.maxOperationAmount === null
                    ? t('providers:badges.noValue')
                    : `${cfg.minOperationAmount ?? '0'} – ${cfg.maxOperationAmount ?? '∞'}`;

                return (
                  <tr
                    key={cfg.providerConfigId}
                    className={`transition-colors ${
                      cfg.isCurrent
                        ? 'hover:bg-surface-subtle'
                        : 'bg-surface-subtle/70 opacity-80'
                    }`}
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <ProviderBrandBadge
                          providerCode={prov?.providerCode ?? 'CFG'}
                          category={prov?.providerCategory ?? 'PaymentGateway'}
                          logoUrl={prov?.logoUrl}
                          alt={provName}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-bold text-ink">
                            {provName}
                          </p>
                          <p className="font-mono text-[11.5px] text-ink-muted">
                            {prov?.providerCode ?? '—'}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <StatusBadge
                        label={
                          cfg.isCurrent
                            ? t('providers:badges.current', {
                                version: cfg.configVersion,
                              })
                            : t('providers:badges.archived', {
                                version: cfg.configVersion,
                              })
                        }
                        tone={cfg.isCurrent ? 'success' : 'neutral'}
                        showDot={cfg.isCurrent}
                      />
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          label={t(`providers:modes.${cfg.integrationMode}`)}
                          tone={
                            cfg.integrationMode === 'ManualReceiptOnly'
                              ? 'neutral'
                              : 'info'
                          }
                        />
                        {cfg.webhookEnabled && (
                          <StatusBadge
                            label={t('providers:badges.webhookOn')}
                            tone="success"
                          />
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 font-mono text-[13px] font-semibold text-ink tabular-nums">
                      {feeDisplay}
                    </td>

                    <td className="px-4 py-3.5 font-mono text-[12.5px] text-ink-secondary tabular-nums">
                      {boundsDisplay}
                    </td>

                    <td className="max-w-[240px] px-4 py-3.5 text-[12.5px] text-ink-secondary">
                      <span className="line-clamp-2" title={cfg.auditReason || cfg.vaultSecretRef || undefined}>
                        {cfg.auditReason || cfg.vaultSecretRef || t('providers:badges.noValue')}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-end">
                      <button
                        type="button"
                        onClick={() => onPublishConfig(cfg)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[12.5px] font-semibold text-primary-text transition hover:bg-primary-soft cursor-pointer"
                      >
                        <AppIcon name="plus" size="xs" />
                        <span>{t('providers:actions.publishNewVersion')}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Tab 3: Hamoula Platform Accounts
  const sortedAccounts = [...accounts].sort((a, b) => a.sortOrder - b.sortOrder);
  const accountIds = sortedAccounts.map((a) => a.platformAccountId);

  return (
    <div className="overflow-hidden rounded-[16px] border border-line-subtle bg-surface admin-surface-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-start">
          <thead>
            <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-bold text-ink-secondary">
              <th className="w-16 px-4 py-3 text-start">
                {t('providers:columns.order')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('providers:columns.accountName')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('providers:columns.accountNumber')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('providers:columns.ledgerLink')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('providers:columns.dailyLimit')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('providers:columns.capabilities')}
              </th>
              <th className="px-4 py-3 text-start">
                {t('providers:columns.status')}
              </th>
              <th className="w-36 px-4 py-3 text-end">
                {t('providers:columns.actions')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-subtle">
            {sortedAccounts.map((acc) => {
              const prov = providerMap.get(acc.financialProviderId);
              const primaryName = isArabic
                ? acc.accountDisplayNameAr
                : acc.accountDisplayNameEn;
              const isLastPlatformTopup =
                acc.isActive &&
                acc.isAllowedForTopup &&
                activePlatformTopupCount <= 1;
              const toggleDisabled =
                togglingId === acc.platformAccountId || isLastPlatformTopup;

              return (
                <tr
                  key={acc.platformAccountId}
                  draggable={!hasActiveFilters}
                  onDragStart={() => {
                    if (!hasActiveFilters) setDraggingId(acc.platformAccountId);
                  }}
                  onDragOver={(e) => {
                    if (!hasActiveFilters) {
                      e.preventDefault();
                      setDragOverId(acc.platformAccountId);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverId === acc.platformAccountId) {
                      setDragOverId(null);
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (!hasActiveFilters) {
                      handleDropOrder(
                        acc.platformAccountId,
                        accountIds,
                        onReorderAccounts,
                      );
                    }
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDragOverId(null);
                  }}
                  className={`transition-colors ${
                    acc.isActive
                      ? 'hover:bg-surface-subtle'
                      : 'bg-surface-subtle/60 opacity-75'
                  } ${dragOverId === acc.platformAccountId ? 'outline-2 outline-dashed outline-primary' : ''}`}
                >
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink-muted tabular-nums">
                      <span
                        aria-label={t('providers:columns.dragAria')}
                        className={`text-ink-faint ${hasActiveFilters ? 'cursor-not-allowed opacity-40' : 'cursor-grab'}`}
                      >
                        <AppIcon name="gripVertical" size="xs" />
                      </span>
                      <span>{acc.sortOrder}</span>
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <ProviderBrandBadge
                        providerCode={prov?.providerCode ?? 'ACC'}
                        category={prov?.providerCategory ?? 'Bank'}
                        logoUrl={prov?.logoUrl}
                        alt={primaryName}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[14px] font-bold text-ink">
                            {primaryName}
                          </span>
                          <span className="rounded-md bg-primary-soft px-1.5 py-0.5 font-mono text-[11px] font-bold text-primary-text">
                            {acc.currencyCode}
                          </span>
                        </div>
                        <p className="truncate text-[12px] text-ink-muted">
                          {prov ? (isArabic ? prov.nameAr : prov.nameEn) : '—'}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        dir="ltr"
                        className="font-mono text-[13px] font-bold text-ink tabular-nums"
                      >
                        {acc.accountNumberOrIdentifier}
                      </span>
                      {acc.identifierType && (
                        <span className="rounded-md border border-line-subtle bg-surface-subtle px-1.5 py-0.5 text-[10.5px] font-semibold text-ink-secondary">
                          {t(`providers:identifierTypes.${acc.identifierType}`)}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[12px] text-ink-muted">
                      {acc.accountHolderName}
                    </p>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 rounded-md border border-line-subtle bg-surface-subtle px-2 py-1 font-mono text-[11.5px] font-semibold text-ink-body">
                        <AppIcon name="lock" size="xs" />
                        <span>
                          {acc.linkedLedgerAccountCode ||
                            `#${acc.linkedLedgerAccountId.slice(0, 8)}`}
                        </span>
                      </span>
                      <p dir="ltr" className="font-mono text-[12px] font-bold text-primary-text tabular-nums">
                        {(acc.ledgerBalance ?? 0).toLocaleString()} {acc.currencyCode}
                      </p>
                    </div>
                  </td>

                  <td className="px-4 py-3.5 font-mono text-[13px] font-semibold text-ink tabular-nums">
                    {acc.dailyCollectionLimit !== null ? (
                      <div className="space-y-1">
                        <p dir="ltr">
                          {(acc.todayCollectionTotal ?? 0).toLocaleString()} /{' '}
                          {acc.dailyCollectionLimit.toLocaleString()} {acc.currencyCode}
                        </p>
                        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-subtle">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round(
                                  ((acc.todayCollectionTotal ?? 0) /
                                    Math.max(1, acc.dailyCollectionLimit)) *
                                    100,
                                ),
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      t('providers:badges.unlimited')
                    )}
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-1">
                      {acc.isAllowedForTopup && (
                        <StatusBadge
                          label={t('providers:badges.topupSource')}
                          tone="success"
                        />
                      )}
                      {acc.isAllowedForPayoutSource && (
                        <StatusBadge
                          label={t('providers:badges.payoutSource')}
                          tone="info"
                        />
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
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
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onEditAccount(acc)}
                        aria-label={`${t('common:actions.edit')} ${primaryName}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 text-[12.5px] font-semibold text-ink transition hover:bg-surface-subtle cursor-pointer"
                      >
                        <AppIcon name="edit" size="xs" />
                        <span>{t('common:actions.edit')}</span>
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={acc.isActive}
                        aria-label={`${t('providers:columns.status')} ${primaryName}`}
                        disabled={toggleDisabled}
                        title={
                          isLastPlatformTopup
                            ? t('providers:validation.lastPlatformTopupLocked')
                            : undefined
                        }
                        onClick={() => onToggleAccount(acc)}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          toggleDisabled
                            ? 'cursor-not-allowed opacity-50'
                            : 'cursor-pointer'
                        } ${acc.isActive ? 'bg-primary' : 'bg-line'}`}
                      >
                        <span
                          className={`inline-block h-5 w-5 rounded-full bg-on-accent shadow-xs transition-transform ${
                            acc.isActive
                              ? 'translate-x-5 rtl:-translate-x-5'
                              : 'translate-x-0.5 rtl:-translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
