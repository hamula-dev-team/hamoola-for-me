import { useDeferredValue, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import {
  FilterChips,
  type FilterChipOption,
} from '../../../shared/components/ui/FilterChips.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { currenciesApi } from '../../currencies-pricing/index.ts';
import { geographyApi } from '../../geography-catalog/index.ts';
import { providersApi } from '../api/providersApi.ts';
import { PlatformAccountFormModal } from '../components/PlatformAccountFormModal.tsx';
import {
  ProviderDeactivateModal,
  type ProviderDeactivateTarget,
} from '../components/ProviderDeactivateModal.tsx';
import { ProviderFormModal } from '../components/ProviderFormModal.tsx';
import { ProvidersCardsGrid } from '../components/ProvidersCardsGrid.tsx';
import { ProvidersCatalogTable } from '../components/ProvidersCatalogTable.tsx';
import { PublishConfigModal } from '../components/PublishConfigModal.tsx';
import {
  FALLBACK_COUNTRY_OPTIONS,
  FALLBACK_CURRENCY_OPTIONS,
  type CountryOption,
  type CurrencyOption,
  type FinancialProviderConfigDto,
  type FinancialProviderDto,
  type PlatformAccountFormInput,
  type PlatformFinancialAccountDto,
  type ProviderConfigFormInput,
  type ProviderFormInput,
  type ProvidersTabKey,
} from '../types/providers.types.ts';

const PROVIDER_TABS: readonly ProvidersTabKey[] = [
  'providers',
  'configs',
  'accounts',
] as const;

function parseTabParam(raw: string | null): ProvidersTabKey {
  if (raw === 'configs' || raw === 'accounts') return raw;
  return 'providers';
}

/** Screen: Yemeni & Regional Financial Providers, Versioned Settings & Multi-Currency Hamoula Treasury Accounts. */
export function FinanceProvidersPage() {
  const { t, i18n } = useTranslation(['providers', 'common']);
  const isArabic = i18n.language === 'ar';
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab = parseTabParam(searchParams.get('tab'));
  const setActiveTab = (tab: ProvidersTabKey) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', tab);
        return next;
      },
      { replace: true },
    );
  };

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [activeChip, setActiveChip] = useState<string>('all');
  const [currencyFilter, setCurrencyFilter] = useState<string>('ALL');

  const [providers, setProviders] = useState<FinancialProviderDto[]>([]);
  const [configs, setConfigs] = useState<FinancialProviderConfigDto[]>([]);
  const [accounts, setAccounts] = useState<PlatformFinancialAccountDto[]>([]);
  const [version, setVersion] = useState<number | undefined>(undefined);
  const [currencyOptions, setCurrencyOptions] =
    useState<readonly CurrencyOption[]>(FALLBACK_CURRENCY_OPTIONS);
  const [countryOptions, setCountryOptions] =
    useState<readonly CountryOption[]>(FALLBACK_COUNTRY_OPTIONS);

  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);

  const [providerModal, setProviderModal] = useState<{
    open: boolean;
    editingProvider?: FinancialProviderDto;
  }>({ open: false });
  const [providerSaving, setProviderSaving] = useState(false);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [providerDirty, setProviderDirty] = useState(false);

  const [accountModal, setAccountModal] = useState<{
    open: boolean;
    editingAccount?: PlatformFinancialAccountDto;
    preselectedProviderId?: string;
    preselectedCurrency?: string;
  }>({ open: false });
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountDirty, setAccountDirty] = useState(false);

  const [unsavedTarget, setUnsavedTarget] = useState<'provider' | 'account' | null>(null);

  const [configModal, setConfigModal] = useState<{
    open: boolean;
    baseConfig?: FinancialProviderConfigDto;
  }>({ open: false });
  const [configSaving, setConfigSaving] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);

  const [deactivateTarget, setDeactivateTarget] =
    useState<ProviderDeactivateTarget | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      const [verRes, pRes, cRes, aRes, curRes, cntRes] =
        await Promise.allSettled([
          providersApi.getVersion(),
          providersApi.listProviders(),
          providersApi.listConfigs(),
          providersApi.listPlatformAccounts(),
          currenciesApi.listCurrencies(),
          geographyApi.listCountries(),
        ]);
      if (cancelled) return;

      const coreUnavailable = [verRes, pRes, cRes, aRes].some(
        (r) =>
          r.status === 'rejected' &&
          r.reason instanceof CatalogApiError &&
          r.reason.kind === 'apiUnavailable',
      );
      setApiUnavailable(coreUnavailable);

      if (verRes.status === 'fulfilled') setVersion(verRes.value.version);
      if (pRes.status === 'fulfilled') setProviders(pRes.value);
      if (cRes.status === 'fulfilled') setConfigs(cRes.value);
      if (aRes.status === 'fulfilled') setAccounts(aRes.value);
      if (curRes.status === 'fulfilled' && curRes.value.length > 0) {
        setCurrencyOptions(
          curRes.value
            .filter((c) => c.isActive)
            .map((c) => ({ code: c.currencyCode, labelAr: c.nameAr, labelEn: c.nameEn })),
        );
      }
      if (cntRes.status === 'fulfilled' && cntRes.value.length > 0) {
        setCountryOptions(
          cntRes.value
            .filter((c) => c.isActive)
            .map((c) => ({ iso2: c.isoAlpha2, labelAr: c.nameAr, labelEn: c.nameEn })),
        );
      }
      setLoading(false);
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshAll = async () => {
    setLoading(true);
    const [verRes, pRes, cRes, aRes] = await Promise.allSettled([
      providersApi.getVersion(),
      providersApi.listProviders(),
      providersApi.listConfigs(),
      providersApi.listPlatformAccounts(),
    ]);

    const coreUnavailable = [verRes, pRes, cRes, aRes].some(
      (r) =>
        r.status === 'rejected' &&
        r.reason instanceof CatalogApiError &&
        r.reason.kind === 'apiUnavailable',
    );
    setApiUnavailable(coreUnavailable);

    if (verRes.status === 'fulfilled') setVersion(verRes.value.version);
    if (pRes.status === 'fulfilled') setProviders(pRes.value);
    if (cRes.status === 'fulfilled') setConfigs(cRes.value);
    if (aRes.status === 'fulfilled') setAccounts(aRes.value);
    setLoading(false);
  };

  // Operational KPIs
  const activeProviders = providers.filter((p) => p.isActive);
  const banksCount = activeProviders.filter(
    (p) => p.providerCategory === 'Bank',
  ).length;
  const walletsCount = activeProviders.filter(
    (p) => p.providerCategory === 'MobileEWallet',
  ).length;

  const currentConfigs = configs.filter((c) => c.isCurrent);
  const apiConfigCount = currentConfigs.filter(
    (c) => c.integrationMode !== 'ManualReceiptOnly',
  ).length;
  const manualConfigCount = currentConfigs.filter(
    (c) => c.integrationMode === 'ManualReceiptOnly',
  ).length;

  const activeAccounts = accounts.filter((a) => a.isActive);
  const activeTopupAccounts = activeAccounts.filter((a) => a.isAllowedForTopup);
  const activeCurrenciesSet = Array.from(
    new Set(activeAccounts.map((a) => a.currencyCode)),
  );
  const activeCurrenciesSummary =
    activeCurrenciesSet.length > 0
      ? activeCurrenciesSet.join(' • ')
      : t('providers:kpi.noActiveAccounts');

  const inactiveProvidersCount = providers.filter((p) => !p.isActive).length;
  const inactiveAccountsCount = accounts.filter((a) => !a.isActive).length;

  const providerMap = new Map(providers.map((p) => [p.providerId, p]));
  const query = deferredSearch.trim().toLowerCase();

  const filteredProviders = providers.filter((p) => {
    if (query) {
      if (
        !p.nameAr.toLowerCase().includes(query) &&
        !p.nameEn.toLowerCase().includes(query) &&
        !p.providerCode.toLowerCase().includes(query)
      ) {
        return false;
      }
    }
    if (activeChip === 'banks' && p.providerCategory !== 'Bank') return false;
    if (activeChip === 'wallets' && p.providerCategory !== 'MobileEWallet') {
      return false;
    }
    if (
      activeChip === 'gateways' &&
      p.providerCategory !== 'PaymentGateway' &&
      p.providerCategory !== 'RemittanceNetwork'
    ) {
      return false;
    }
    if (activeChip === 'active' && !p.isActive) return false;
    if (activeChip === 'inactive' && p.isActive) return false;
    return true;
  });

  const filteredConfigs = configs.filter((cfg) => {
    const prov = providerMap.get(cfg.financialProviderId);
    if (query) {
      const pNameAr = prov?.nameAr.toLowerCase() ?? '';
      const pNameEn = prov?.nameEn.toLowerCase() ?? '';
      const pCode = prov?.providerCode.toLowerCase() ?? '';
      if (
        !pNameAr.includes(query) &&
        !pNameEn.includes(query) &&
        !pCode.includes(query) &&
        !(cfg.vaultSecretRef ?? '').toLowerCase().includes(query)
      ) {
        return false;
      }
    }
    if (activeChip === 'all' && !cfg.isCurrent) return false;
    if (
      activeChip === 'apiOnly' &&
      (!cfg.isCurrent || cfg.integrationMode === 'ManualReceiptOnly')
    ) {
      return false;
    }
    if (
      activeChip === 'manualOnly' &&
      (!cfg.isCurrent || cfg.integrationMode !== 'ManualReceiptOnly')
    ) {
      return false;
    }
    return true;
  });

  const filteredAccounts = accounts.filter((acc) => {
    if (currencyFilter !== 'ALL' && acc.currencyCode !== currencyFilter) {
      return false;
    }
    const prov = providerMap.get(acc.financialProviderId);
    if (query) {
      if (
        !acc.accountDisplayNameAr.toLowerCase().includes(query) &&
        !acc.accountDisplayNameEn.toLowerCase().includes(query) &&
        !acc.accountNumberOrIdentifier.toLowerCase().includes(query) &&
        !acc.accountHolderName.toLowerCase().includes(query) &&
        !(prov?.nameAr.toLowerCase().includes(query) ?? false) &&
        !(prov?.nameEn.toLowerCase().includes(query) ?? false)
      ) {
        return false;
      }
    }
    if (activeChip === 'topupAllowed' && !acc.isAllowedForTopup) return false;
    if (activeChip === 'payoutAllowed' && !acc.isAllowedForPayoutSource) {
      return false;
    }
    if (activeChip === 'active' && !acc.isActive) return false;
    if (activeChip === 'inactive' && acc.isActive) return false;
    return true;
  });

  const filterChipOptions: FilterChipOption<string>[] = (() => {
    if (activeTab === 'providers') {
      return [
        { value: 'all', label: t('providers:filters.all') },
        { value: 'banks', label: t('providers:filters.banks') },
        { value: 'wallets', label: t('providers:filters.wallets') },
        { value: 'gateways', label: t('providers:filters.gateways') },
        { value: 'active', label: t('providers:filters.active') },
        { value: 'inactive', label: t('providers:filters.inactive') },
      ];
    }
    if (activeTab === 'configs') {
      return [
        { value: 'all', label: t('providers:filters.currentVersions') },
        { value: 'history', label: t('providers:filters.versionHistory') },
        { value: 'apiOnly', label: t('providers:filters.apiOnly') },
        { value: 'manualOnly', label: t('providers:filters.manualOnly') },
      ];
    }
    return [
      { value: 'all', label: t('providers:filters.all') },
      { value: 'topupAllowed', label: t('providers:filters.topupAllowed') },
      { value: 'payoutAllowed', label: t('providers:filters.payoutAllowed') },
      { value: 'active', label: t('providers:filters.active') },
      { value: 'inactive', label: t('providers:filters.inactive') },
    ];
  })();

  const hasActiveFilters =
    Boolean(search.trim()) ||
    activeChip !== 'all' ||
    (activeTab === 'accounts' && currencyFilter !== 'ALL');

  const nextProviderOrder = providers.reduce((max, p) => Math.max(max, p.sortOrder), 0) + 1;
  const nextAccountOrder = accounts.reduce((max, a) => Math.max(max, a.sortOrder), 0) + 1;

  const openCreateAction = (tab: ProvidersTabKey = activeTab) => {
    if (tab === 'providers') {
      setProviderError(null);
      setProviderDirty(false);
      setProviderModal({ open: true });
      return;
    }
    if (tab === 'configs') {
      setConfigError(null);
      setConfigModal({ open: true });
      return;
    }
    setAccountError(null);
    setAccountDirty(false);
    setAccountModal({ open: true });
  };

  const handleSaveProvider = async (id: string | undefined, input: ProviderFormInput) => {
    setProviderSaving(true);
    setProviderError(null);
    try {
      const saved = id
        ? await providersApi.updateProvider(id, input)
        : await providersApi.createProvider(input);
      pushToast(
        'success',
        t(id ? 'providers:toasts.providerUpdated' : 'providers:toasts.providerCreated', {
          name: isArabic ? saved.nameAr : saved.nameEn,
        }),
      );
      setProviderDirty(false);
      setProviderModal({ open: false });
      await refreshAll();
    } catch (err) {
      setProviderError(
        err instanceof CatalogApiError
          ? err.kind === 'apiUnavailable'
            ? t('common:errors.network.apiUnavailable')
            : err.message || t('common:errors.unknown')
          : t('common:errors.unknown'),
      );
    } finally {
      setProviderSaving(false);
    }
  };

  const handleSaveAccount = async (
    id: string | undefined,
    input: PlatformAccountFormInput,
    auditReason?: string,
  ) => {
    setAccountSaving(true);
    setAccountError(null);
    try {
      const saved = id
        ? await providersApi.updatePlatformAccount(id, input, auditReason)
        : await providersApi.createPlatformAccount(input);
      pushToast(
        'success',
        t(id ? 'providers:toasts.accountUpdated' : 'providers:toasts.accountCreated', {
          name: isArabic ? saved.accountDisplayNameAr : saved.accountDisplayNameEn,
        }),
      );
      setAccountDirty(false);
      setAccountModal({ open: false });
      await refreshAll();
    } catch (err) {
      setAccountError(
        err instanceof CatalogApiError
          ? err.kind === 'apiUnavailable'
            ? t('common:errors.network.apiUnavailable')
            : err.message || t('common:errors.unknown')
          : t('common:errors.unknown'),
      );
    } finally {
      setAccountSaving(false);
    }
  };

  const handlePublishConfig = async (input: ProviderConfigFormInput) => {
    setConfigSaving(true);
    setConfigError(null);
    try {
      const saved = await providersApi.publishConfigVersion(input);
      const prov = providerMap.get(saved.financialProviderId);
      const provName = prov
        ? isArabic
          ? prov.nameAr
          : prov.nameEn
        : saved.financialProviderId;
      pushToast(
        'success',
        t('providers:toasts.configPublished', {
          name: provName,
          version: saved.configVersion,
        }),
      );
      setConfigModal({ open: false });
      await refreshAll();
    } catch (err) {
      if (err instanceof CatalogApiError) {
        if (err.kind === 'apiUnavailable') {
          setConfigError(t('common:errors.network.apiUnavailable'));
        } else if (err.kind === 'conflict') {
          setConfigError(t('common:errors.http.conflict'));
        } else if (err.kind === 'forbidden') {
          setConfigError(t('common:errors.http.forbidden'));
        } else {
          setConfigError(err.message || t('common:errors.unknown'));
        }
      } else {
        setConfigError(t('common:errors.unknown'));
      }
    } finally {
      setConfigSaving(false);
    }
  };

  const executeDeactivationOrActivate = async (
    kind: 'provider' | 'account',
    id: string,
    name: string,
    currentlyActive: boolean,
    auditReason?: string,
  ) => {
    setTogglingId(id);
    try {
      if (kind === 'provider') {
        await providersApi.toggleProviderActive(id, auditReason);
      } else {
        await providersApi.toggleAccountActive(id, auditReason);
      }
      pushToast(
        'success',
        t(
          currentlyActive
            ? 'providers:toasts.toggledInactive'
            : 'providers:toasts.toggledActive',
          { name },
        ),
      );
      await refreshAll();
    } catch (err) {
      if (
        err instanceof CatalogApiError &&
        err.kind === 'apiUnavailable'
      ) {
        pushToast('error', t('common:errors.network.apiUnavailable'));
      } else {
        pushToast('error', t('common:errors.unknown'));
      }
    } finally {
      setTogglingId(null);
      setDeactivateTarget(null);
    }
  };

  const handleToggleProvider = (prov: FinancialProviderDto) => {
    const name = isArabic ? prov.nameAr : prov.nameEn;
    if (!prov.isActive) {
      void executeDeactivationOrActivate('provider', prov.providerId, name, false);
      return;
    }

    const hostedTopups = activeTopupAccounts.filter(
      (a) => a.financialProviderId === prov.providerId,
    );
    if (
      hostedTopups.length > 0 &&
      hostedTopups.length === activeTopupAccounts.length
    ) {
      pushToast('info', t('providers:validation.lastPlatformTopupLocked'));
      return;
    }

    // Check if any currency relies solely on accounts under this provider
    const soleCurrencies = Array.from(
      new Set(hostedTopups.map((a) => a.currencyCode)),
    ).filter(
      (curr) =>
        activeTopupAccounts.filter((a) => a.currencyCode === curr).length ===
        hostedTopups.filter((a) => a.currencyCode === curr).length,
    );

    setDeactivateTarget({
      kind: 'provider',
      id: prov.providerId,
      name,
      lastCurrencyTopupWarning: soleCurrencies[0] ?? null,
    });
  };

  const handleToggleAccount = (acc: PlatformFinancialAccountDto) => {
    const name = isArabic
      ? acc.accountDisplayNameAr
      : acc.accountDisplayNameEn;
    if (!acc.isActive) {
      void executeDeactivationOrActivate(
        'account',
        acc.platformAccountId,
        name,
        false,
      );
      return;
    }

    if (acc.isAllowedForTopup && activeTopupAccounts.length <= 1) {
      pushToast('info', t('providers:validation.lastPlatformTopupLocked'));
      return;
    }

    const currencyRemaining = activeTopupAccounts.filter(
      (a) => a.currencyCode === acc.currencyCode,
    ).length;

    setDeactivateTarget({
      kind: 'account',
      id: acc.platformAccountId,
      name,
      lastCurrencyTopupWarning:
        acc.isAllowedForTopup && currencyRemaining <= 1
          ? acc.currencyCode
          : null,
    });
  };

  const handleReorder = async (
    kind: 'providers' | 'accounts',
    orderedIds: string[],
  ) => {
    try {
      if (kind === 'providers') {
        await providersApi.reorderProviders(orderedIds);
      } else {
        await providersApi.reorderAccounts(orderedIds);
      }
      pushToast('success', t('providers:toasts.reordered'));
      await refreshAll();
    } catch {
      pushToast('error', t('common:errors.network.apiUnavailable'));
    }
  };

  const syncLabelText = version
    ? `${t('providers:syncLabel')} v${version}`
    : t('providers:syncLabel');

  const tabCounts: Record<ProvidersTabKey, number> = {
    providers: providers.length,
    configs: currentConfigs.length,
    accounts: accounts.length,
  };

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('providers:pageTitle'),
      ]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
      syncVersionLabel={syncLabelText}
    >
      <div className="space-y-6">
        {/* Page Header + Primary Action CTA */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-ink">
              {t('providers:pageTitle')}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13.5px] font-semibold text-ink-body transition hover:bg-surface-subtle cursor-pointer"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('common:actions.refresh')}</span>
            </button>

            <button
              type="button"
              onClick={() => openCreateAction(activeTab)}
              className="admin-btn-press inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-[13.5px] font-bold text-on-accent shadow-xs hover:bg-primary-hover cursor-pointer"
            >
              <AppIcon name="plus" size="xs" />
              <span>{t(`providers:addButtons.${activeTab}`)}</span>
            </button>
          </div>
        </div>

        {/* 4 Interactive KPI Summary Cards */}
        <section
          aria-label="Finance Providers Summary KPIs"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <KpiCard
            label={t('providers:kpi.activeProviders')}
            value={activeProviders.length}
            subtitle={t('providers:kpi.activeProvidersSub', {
              banks: banksCount,
              wallets: walletsCount,
            })}
            icon="wallet"
            tone="indigo"
            loading={loading}
            active={activeTab === 'providers' && activeChip !== 'inactive'}
            onClick={() => {
              setActiveTab('providers');
              setActiveChip('all');
            }}
          />

          <KpiCard
            label={t('providers:kpi.apiConnected')}
            value={apiConfigCount}
            subtitle={t('providers:kpi.apiConnectedSub', {
              manual: manualConfigCount,
            })}
            icon="sliders"
            tone="default"
            loading={loading}
            active={activeTab === 'configs'}
            onClick={() => {
              setActiveTab('configs');
              setActiveChip(apiConfigCount > 0 ? 'apiOnly' : 'all');
            }}
          />

          <KpiCard
            label={t('providers:kpi.activeAccounts')}
            value={activeAccounts.length}
            subtitle={t('providers:kpi.activeAccountsSub', {
              currencies: activeCurrenciesSummary,
            })}
            icon="coins"
            tone="emerald"
            loading={loading}
            active={activeTab === 'accounts'}
            onClick={() => {
              setActiveTab('accounts');
              setActiveChip('all');
            }}
          />

          <KpiCard
            label={t('providers:kpi.inactiveItems')}
            value={inactiveProvidersCount + inactiveAccountsCount}
            subtitle={t('providers:kpi.inactiveItemsSub', {
              providers: inactiveProvidersCount,
              accounts: inactiveAccountsCount,
            })}
            icon="shieldWarning"
            tone={
              inactiveProvidersCount + inactiveAccountsCount > 0
                ? 'amber'
                : 'default'
            }
            loading={loading}
            active={activeChip === 'inactive'}
            onClick={() => {
              if (activeTab === 'configs') setActiveTab('providers');
              setActiveChip((prev) =>
                prev === 'inactive' ? 'all' : 'inactive',
              );
            }}
          />
        </section>

        {/* 3 Underline Navigation Tabs */}
        <div className="border-b border-line">
          <nav
            aria-label={t('providers:pageTitle')}
            className="flex flex-wrap gap-1 sm:gap-2"
          >
            {PROVIDER_TABS.map((tabKey) => {
              const selected = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => {
                    setActiveTab(tabKey);
                    setActiveChip('all');
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-3.5 py-2.5 text-[13.5px] font-bold transition cursor-pointer ${
                    selected
                      ? 'border-primary text-primary-text'
                      : 'border-transparent text-ink-muted hover:border-line hover:text-ink'
                  }`}
                >
                  <span>{t(`providers:tabs.${tabKey}`)}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                      selected
                        ? 'bg-primary-soft text-primary-text'
                        : 'bg-canvas text-ink-secondary'
                    }`}
                  >
                    {tabCounts[tabKey]}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Crisp Elevated Filter Chips, Search & View Mode Switcher */}
        <section className="admin-surface-card flex flex-col gap-3 p-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <FilterChips
              options={filterChipOptions}
              value={activeChip}
              onChange={setActiveChip}
              ariaLabel={t('providers:filters.ariaLabel')}
            />
            {activeTab === 'accounts' && (
              <>
                <span className="hidden h-6 w-px bg-line sm:inline-block" aria-hidden="true" />
                <div
                  role="group"
                  aria-label={t('providers:treasury.allCurrencies')}
                  className="inline-flex items-center gap-1 rounded-[10px] border border-line-subtle bg-surface-subtle p-1"
                >
                {(['ALL', 'YER', 'SAR', 'USD'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrencyFilter(code)}
                    className={`cursor-pointer rounded-[7px] px-2.5 py-1 text-[11.5px] font-bold transition ${
                      currencyFilter === code
                        ? 'bg-primary text-on-accent shadow-xs'
                        : 'text-ink-secondary hover:bg-surface hover:text-ink'
                    } ${code === 'ALL' ? '' : 'font-mono'}`}
                  >
                    {code === 'ALL' ? t('providers:treasury.allCurrencies') : code}
                  </button>
                ))}
              </div>
              </>
            )}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative min-w-[240px] flex-1 sm:w-64 sm:flex-none">
              <label htmlFor="prv-search" className="sr-only">
                {t('providers:filters.searchPlaceholder')}
              </label>
              <span className="pointer-events-none absolute inset-y-0 start-3.5 flex items-center text-ink-muted">
                <AppIcon name="search" size="xs" />
              </span>
              <input
                id="prv-search"
                name="providersSearch"
                type="search"
                data-shortcut-search="true"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('providers:filters.searchPlaceholder')}
                className="admin-input h-10 ps-10 pe-3 text-[13px]"
              />
            </div>

            <div
              role="group"
              aria-label={t('providers:viewMode.label')}
              className="inline-flex shrink-0 items-center self-start rounded-[10px] border border-line bg-surface-subtle p-1 sm:self-auto"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'cards'}
                onClick={() => setViewMode('cards')}
                className={`cursor-pointer rounded-[7px] px-3 py-1.5 text-[12px] font-bold transition ${
                  viewMode === 'cards'
                    ? 'bg-primary text-on-accent shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t('providers:viewMode.cards')}
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'table'}
                onClick={() => setViewMode('table')}
                className={`cursor-pointer rounded-[7px] px-3 py-1.5 text-[12px] font-bold transition ${
                  viewMode === 'table'
                    ? 'bg-primary text-on-accent shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t('providers:viewMode.table')}
              </button>
            </div>
          </div>
        </section>

        {/* Elevated Cards Grid (Default) or Full-Width Table */}
        {viewMode === 'cards' ? (
          <ProvidersCardsGrid
            tab={activeTab}
            providers={filteredProviders}
            allProviders={providers}
            configs={filteredConfigs}
            accounts={filteredAccounts}
            allAccounts={accounts}
            currencyFilter={currencyFilter}
            loading={loading}
            apiUnavailable={apiUnavailable}
            hasActiveFilters={hasActiveFilters}
            togglingId={togglingId}
            onEditProvider={(item) => {
              setProviderError(null);
              setProviderDirty(false);
              setProviderModal({ open: true, editingProvider: item });
            }}
            onToggleProvider={handleToggleProvider}
            onPublishConfig={(baseConfig) => {
              setConfigError(null);
              setConfigModal({ open: true, baseConfig });
            }}
            onAddAccount={(providerId, currencyCode) => {
              setAccountError(null);
              setAccountDirty(false);
              setAccountModal({
                open: true,
                preselectedProviderId: providerId,
                preselectedCurrency: currencyCode,
              });
            }}
            onEditAccount={(item) => {
              setAccountError(null);
              setAccountDirty(false);
              setAccountModal({ open: true, editingAccount: item });
            }}
            onToggleAccount={handleToggleAccount}
            onAddNew={() => openCreateAction(activeTab)}
            onClearFilters={() => {
              setSearch('');
              setActiveChip('all');
              setCurrencyFilter('ALL');
            }}
            onRetry={() => void refreshAll()}
          />
        ) : (
          <ProvidersCatalogTable
            tab={activeTab}
            providers={filteredProviders}
            allProviders={providers}
            configs={filteredConfigs}
            accounts={filteredAccounts}
            allAccounts={accounts}
            loading={loading}
            apiUnavailable={apiUnavailable}
            hasActiveFilters={hasActiveFilters}
            togglingId={togglingId}
            onEditProvider={(item) => {
              setProviderError(null);
              setProviderDirty(false);
              setProviderModal({ open: true, editingProvider: item });
            }}
            onToggleProvider={handleToggleProvider}
            onReorderProviders={(ids) => void handleReorder('providers', ids)}
            onPublishConfig={(baseConfig) => {
              setConfigError(null);
              setConfigModal({ open: true, baseConfig });
            }}
            onEditAccount={(item) => {
              setAccountError(null);
              setAccountDirty(false);
              setAccountModal({ open: true, editingAccount: item });
            }}
            onToggleAccount={handleToggleAccount}
            onReorderAccounts={(ids) => void handleReorder('accounts', ids)}
            onAddNew={() => openCreateAction(activeTab)}
            onClearFilters={() => {
              setSearch('');
              setActiveChip('all');
              setCurrencyFilter('ALL');
            }}
            onRetry={() => void refreshAll()}
          />
        )}
      </div>

      {/* Centered Rectangular Modal: Add / Edit Bank, Wallet or Remittance Network */}
      <ProviderFormModal
        open={providerModal.open}
        editingProvider={providerModal.editingProvider}
        currencyOptions={currencyOptions}
        countryOptions={countryOptions}
        nextSortOrder={nextProviderOrder}
        saving={providerSaving}
        serverError={providerError}
        onDirtyChange={setProviderDirty}
        onSubmit={(id, input) => void handleSaveProvider(id, input)}
        onClose={() => {
          if (providerDirty) {
            setUnsavedTarget('provider');
            return;
          }
          setProviderModal({ open: false });
          setProviderError(null);
        }}
      />

      {/* Centered Rectangular Modal: Add / Edit Official Hamoula Treasury Account */}
      <PlatformAccountFormModal
        open={accountModal.open}
        editingAccount={accountModal.editingAccount}
        preselectedProviderId={accountModal.preselectedProviderId}
        preselectedCurrency={accountModal.preselectedCurrency}
        providers={providers}
        allAccounts={accounts}
        currencyOptions={currencyOptions}
        nextSortOrder={nextAccountOrder}
        saving={accountSaving}
        serverError={accountError}
        onDirtyChange={setAccountDirty}
        onSubmit={(id, input, reason) => void handleSaveAccount(id, input, reason)}
        onClose={() => {
          if (accountDirty) {
            setUnsavedTarget('account');
            return;
          }
          setAccountModal({ open: false });
          setAccountError(null);
        }}
      />

      {/* Centered Dialog for Short Fee/Connection Version Publish Form */}
      <PublishConfigModal
        open={configModal.open}
        baseConfig={configModal.baseConfig}
        providers={providers}
        configs={configs}
        saving={configSaving}
        serverError={configError}
        onSubmit={(input) => void handlePublishConfig(input)}
        onClose={() => {
          setConfigModal({ open: false });
          setConfigError(null);
        }}
      />

      <ConfirmDialog
        open={unsavedTarget !== null}
        tone="warning"
        title={t('providers:confirm.unsavedTitle')}
        description={t('providers:confirm.unsavedDescription')}
        confirmLabel={t('common:actions.discard')}
        cancelLabel={t('common:actions.keepEditing')}
        onConfirm={() => {
          const target = unsavedTarget;
          setUnsavedTarget(null);
          if (target === 'provider') {
            setProviderDirty(false);
            setProviderModal({ open: false });
            setProviderError(null);
          } else if (target === 'account') {
            setAccountDirty(false);
            setAccountModal({ open: false });
            setAccountError(null);
          }
        }}
        onCancel={() => setUnsavedTarget(null)}
      />

      {/* Smart Guard Audited Deactivation Modal */}
      <ProviderDeactivateModal
        target={deactivateTarget}
        busy={togglingId !== null}
        onConfirm={(auditReason) => {
          if (deactivateTarget) {
            void executeDeactivationOrActivate(
              deactivateTarget.kind,
              deactivateTarget.id,
              deactivateTarget.name,
              true,
              auditReason,
            );
          }
        }}
        onCancel={() => setDeactivateTarget(null)}
      />

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </AdminShell>
  );
}
