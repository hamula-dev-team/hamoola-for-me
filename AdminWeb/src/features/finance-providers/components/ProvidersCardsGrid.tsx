import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import type {
  FinancialProviderConfigDto,
  FinancialProviderDto,
  PlatformFinancialAccountDto,
  ProvidersTabKey,
} from '../types/providers.types.ts';
import { PlatformAccountCard } from './PlatformAccountCard.tsx';
import { ProviderCatalogCard } from './ProviderCatalogCard.tsx';
import { ProviderConfigCard } from './ProviderConfigCard.tsx';

export interface ProvidersCardsGridProps {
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
  onPublishConfig: (baseConfig: FinancialProviderConfigDto) => void;
  onEditAccount: (account: PlatformFinancialAccountDto) => void;
  onToggleAccount: (account: PlatformFinancialAccountDto) => void;
  onAddNew: () => void;
  onClearFilters: () => void;
  onRetry: () => void;
}

/** Elevated responsive card grid orchestrator for Providers, Fee Versions & Platform Accounts. */
export function ProvidersCardsGrid({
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
  onPublishConfig,
  onEditAccount,
  onToggleAccount,
  onAddNew,
  onClearFilters,
  onRetry,
}: ProvidersCardsGridProps) {
  const { t, i18n } = useTranslation(['providers', 'common']);
  const isArabic = i18n.language === 'ar';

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
    const gridClass =
      tab === 'accounts'
        ? 'grid grid-cols-1 gap-4 xl:grid-cols-2'
        : 'grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3';
    const skeletonCount = tab === 'accounts' ? 4 : 6;
    return (
      <div className={gridClass}>
        {Array.from({ length: skeletonCount }).map((_, idx) => (
          <div
            key={idx}
            className="admin-surface-card h-56 animate-pulse p-5"
          >
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-[14px] bg-line-subtle" />
              <div className="space-y-2">
                <div className="h-4 w-40 rounded bg-line-subtle" />
                <div className="h-3 w-24 rounded bg-surface-muted" />
              </div>
            </div>
            <div className="mt-5 h-20 rounded-[12px] bg-surface-subtle" />
          </div>
        ))}
      </div>
    );
  }

  if (activeListLength === 0) {
    if (hasActiveFilters) {
      return (
        <div className="admin-surface-card p-8">
          <EmptyState
            icon="search"
            title={t('providers:empty.noFilterMatchesTitle')}
            description={t('providers:empty.noFilterMatchesDescription')}
            actionLabel={t('common:actions.resetFilters')}
            onAction={onClearFilters}
          />
        </div>
      );
    }

    if (apiUnavailable) {
      return (
        <div className="admin-surface-card p-8">
          <EmptyState
            icon="wallet"
            title={t('providers:empty.noBackendTitle')}
            description={t('providers:empty.noBackendDescription')}
            actionLabel={t(`providers:addButtons.${tab}`)}
            onAction={onAddNew}
            secondaryLabel={t('common:actions.refresh')}
            onSecondaryAction={onRetry}
          />
        </div>
      );
    }

    return (
      <div className="admin-surface-card p-8">
        <EmptyState
          icon="wallet"
          title={t('providers:empty.noItemsTitle')}
          description={t('providers:empty.noItemsDescription')}
          actionLabel={t(`providers:addButtons.${tab}`)}
          onAction={onAddNew}
        />
      </div>
    );
  }

  if (tab === 'providers') {
    const sorted = [...providers].sort((a, b) => a.sortOrder - b.sortOrder);
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sorted.map((item) => (
          <ProviderCatalogCard
            key={item.providerId}
            provider={item}
            isArabic={isArabic}
            lockedSole={item.isActive && isSoleTopupProvider(item.providerId)}
            toggling={togglingId === item.providerId}
            onEdit={onEditProvider}
            onToggle={onToggleProvider}
          />
        ))}
      </div>
    );
  }

  if (tab === 'configs') {
    const sorted = [...configs].sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      return b.configVersion - a.configVersion;
    });
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sorted.map((cfg) => (
          <ProviderConfigCard
            key={cfg.providerConfigId}
            config={cfg}
            provider={providerMap.get(cfg.financialProviderId)}
            isArabic={isArabic}
            onPublishConfig={onPublishConfig}
          />
        ))}
      </div>
    );
  }

  const sortedAccounts = [...accounts].sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {sortedAccounts.map((acc) => {
        const isLastPlatformTopup =
          acc.isActive &&
          acc.isAllowedForTopup &&
          activePlatformTopupCount <= 1;
        return (
          <PlatformAccountCard
            key={acc.platformAccountId}
            account={acc}
            provider={providerMap.get(acc.financialProviderId)}
            isArabic={isArabic}
            isLastPlatformTopup={isLastPlatformTopup}
            toggling={togglingId === acc.platformAccountId}
            onEdit={onEditAccount}
            onToggle={onToggleAccount}
          />
        );
      })}
    </div>
  );
}
