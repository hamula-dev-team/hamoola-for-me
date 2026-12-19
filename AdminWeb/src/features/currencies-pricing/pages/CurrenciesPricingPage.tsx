import { useDeferredValue, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import {
  FilterChips,
  type FilterChipOption,
} from '../../../shared/components/ui/FilterChips.tsx';
import { KpiCard } from '../../../shared/components/ui/KpiCard.tsx';
import {
  ToastBanner,
  type ToastItem,
} from '../../../shared/components/ui/ToastBanner.tsx';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { currenciesApi } from '../api/currenciesApi.ts';
import { CurrenciesTable } from '../components/CurrenciesTable.tsx';
import { CurrencyDeactivateModal } from '../components/CurrencyDeactivateModal.tsx';
import { CurrencyDrawer } from '../components/CurrencyDrawer.tsx';
import type {
  CurrencyDto,
  CurrencyFormInput,
} from '../types/currencies.types.ts';

type CurrencyFilterChip =
  | 'all'
  | 'freightAllowed'
  | 'cargoValueAllowed'
  | 'active'
  | 'inactive';

/** Screen 1.3b: Currencies & Pricing Limits AdminWeb Console (FinanceAdmin + SuperAdmin). */
export function CurrenciesPricingPage() {
  const { t, i18n } = useTranslation(['currencies', 'common']);
  const isArabic = i18n.language === 'ar';

  const [currencies, setCurrencies] = useState<CurrencyDto[]>([]);
  const [version, setVersion] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);

  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [activeChip, setActiveChip] = useState<CurrencyFilterChip>('all');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCurrency, setEditingCurrency] = useState<CurrencyDto | null>(
    null,
  );
  const [drawerDirty, setDrawerDirty] = useState(false);
  const [drawerSaving, setDrawerSaving] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [unsavedPromptOpen, setUnsavedPromptOpen] = useState(false);

  const [deactivateTarget, setDeactivateTarget] = useState<CurrencyDto | null>(
    null,
  );
  const [togglingCode, setTogglingCode] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = (tone: ToastItem['tone'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-2), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  };

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      const [verRes, listRes] = await Promise.allSettled([
        currenciesApi.getVersion(),
        currenciesApi.listCurrencies(),
      ]);
      if (cancelled) return;

      const unavailable =
        (verRes.status === 'rejected' &&
          verRes.reason instanceof CatalogApiError &&
          verRes.reason.kind === 'apiUnavailable') ||
        (listRes.status === 'rejected' &&
          listRes.reason instanceof CatalogApiError &&
          listRes.reason.kind === 'apiUnavailable');

      setApiUnavailable(unavailable);
      if (verRes.status === 'fulfilled') setVersion(verRes.value.version);
      if (listRes.status === 'fulfilled') setCurrencies(listRes.value);
      setLoading(false);
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshCurrencies = async () => {
    setLoading(true);
    const [verRes, listRes] = await Promise.allSettled([
      currenciesApi.getVersion(),
      currenciesApi.listCurrencies(),
    ]);
    const unavailable =
      (verRes.status === 'rejected' &&
        verRes.reason instanceof CatalogApiError &&
        verRes.reason.kind === 'apiUnavailable') ||
      (listRes.status === 'rejected' &&
        listRes.reason instanceof CatalogApiError &&
        listRes.reason.kind === 'apiUnavailable');
    setApiUnavailable(unavailable);
    if (verRes.status === 'fulfilled') setVersion(verRes.value.version);
    if (listRes.status === 'fulfilled') setCurrencies(listRes.value);
    setLoading(false);
  };

  // KPI metrics
  const activeCurrencies = currencies.filter((c) => c.isActive);
  const activeCodesSummary =
    activeCurrencies.length > 0
      ? activeCurrencies
          .map((c) => (isArabic ? c.nameAr : c.nameEn))
          .join(' • ')
      : t('currencies:kpi.noActiveCodes');
  const activeFreightList = activeCurrencies.filter(
    (c) => c.isAllowedForFreight,
  );
  const activeCargoValueCount = activeCurrencies.filter(
    (c) => c.isAllowedForCargoValue,
  ).length;
  const zeroDecimalCount = activeCurrencies.filter(
    (c) => c.decimalPlaces === 0,
  ).length;
  const inactiveCount = currencies.filter((c) => !c.isActive).length;

  const query = deferredSearch.trim().toLowerCase();
  const filteredCurrencies = currencies.filter((c) => {
    if (query) {
      if (
        !c.currencyCode.toLowerCase().includes(query) &&
        !c.nameAr.toLowerCase().includes(query) &&
        !c.nameEn.toLowerCase().includes(query)
      ) {
        return false;
      }
    }
    if (activeChip === 'freightAllowed' && !c.isAllowedForFreight) {
      return false;
    }
    if (activeChip === 'cargoValueAllowed' && !c.isAllowedForCargoValue) {
      return false;
    }
    if (activeChip === 'active' && !c.isActive) return false;
    if (activeChip === 'inactive' && c.isActive) return false;
    return true;
  });

  const filterChipOptions: FilterChipOption<CurrencyFilterChip>[] = [
    { value: 'all', label: t('currencies:filters.all') },
    {
      value: 'freightAllowed',
      label: t('currencies:filters.freightAllowed'),
    },
    {
      value: 'cargoValueAllowed',
      label: t('currencies:filters.cargoValueAllowed'),
    },
    { value: 'active', label: t('currencies:filters.active') },
    { value: 'inactive', label: t('currencies:filters.inactive') },
  ];

  const hasActiveFilters = Boolean(search.trim()) || activeChip !== 'all';
  const nextSortOrder =
    currencies.reduce((max, c) => Math.max(max, c.sortOrder), 0) + 1;

  const openCreateDrawer = () => {
    setDrawerError(null);
    setDrawerDirty(false);
    setEditingCurrency(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (currency: CurrencyDto) => {
    setDrawerError(null);
    setDrawerDirty(false);
    setEditingCurrency(currency);
    setDrawerOpen(true);
  };

  const requestCloseDrawer = () => {
    if (drawerDirty) {
      setUnsavedPromptOpen(true);
      return;
    }
    setDrawerOpen(false);
    setEditingCurrency(null);
    setDrawerError(null);
  };

  const handleSaveDrawer = async (
    input: CurrencyFormInput,
    isCreate: boolean,
    auditReason?: string,
  ) => {
    setDrawerSaving(true);
    setDrawerError(null);
    try {
      const saved = isCreate
        ? await currenciesApi.createCurrency(input)
        : await currenciesApi.updateCurrency(
            editingCurrency!.currencyCode,
            input,
            auditReason,
            editingCurrency!.rowVersion,
          );
      const label = isArabic ? saved.nameAr : saved.nameEn;
      setDrawerDirty(false);
      setDrawerOpen(false);
      setEditingCurrency(null);
      pushToast(
        'success',
        t(isCreate ? 'currencies:toasts.created' : 'currencies:toasts.updated', {
          name: label,
        }),
      );
      await refreshCurrencies();
    } catch (err) {
      if (err instanceof CatalogApiError) {
        if (err.kind === 'apiUnavailable') {
          setDrawerError(t('common:errors.network.apiUnavailable'));
        } else if (err.kind === 'conflict') {
          setDrawerError(t('common:errors.http.conflict'));
        } else if (err.kind === 'forbidden') {
          setDrawerError(t('common:errors.http.forbidden'));
        } else {
          setDrawerError(err.message || t('common:errors.unknown'));
        }
      } else {
        setDrawerError(t('common:errors.unknown'));
      }
    } finally {
      setDrawerSaving(false);
    }
  };

  const executeToggleActive = async (
    currency: CurrencyDto,
    auditReason?: string,
  ) => {
    const label = isArabic ? currency.nameAr : currency.nameEn;
    const nextIsActive = !currency.isActive;
    setTogglingCode(currency.currencyCode);
    try {
      await currenciesApi.toggleActive(
        currency.currencyCode,
        nextIsActive,
        auditReason,
        currency.rowVersion,
      );
      pushToast(
        'success',
        t(
          currency.isActive
            ? 'currencies:toasts.toggledInactive'
            : 'currencies:toasts.toggledActive',
          { name: label },
        ),
      );
      await refreshCurrencies();
    } catch (err) {
      if (err instanceof CatalogApiError) {
        if (err.kind === 'apiUnavailable') {
          pushToast('error', t('common:errors.network.apiUnavailable'));
        } else if (err.kind === 'conflict') {
          pushToast('error', t('common:errors.http.conflict'));
        } else if (err.kind === 'forbidden') {
          pushToast('error', t('common:errors.http.forbidden'));
        } else {
          pushToast('error', err.message || t('common:errors.unknown'));
        }
      } else {
        pushToast('error', t('common:errors.unknown'));
      }
    } finally {
      setTogglingCode(null);
      setDeactivateTarget(null);
    }
  };

  const handleToggleRequest = (currency: CurrencyDto) => {
    if (
      currency.isActive &&
      currency.isAllowedForFreight &&
      activeFreightList.length <= 1
    ) {
      pushToast('info', t('currencies:validation.lastFreightProtected'));
      return;
    }
    if (currency.isActive) {
      setDeactivateTarget(currency);
      return;
    }
    void executeToggleActive(currency);
  };

  const handleReorder = async (orderedCodes: string[]) => {
    try {
      await currenciesApi.reorder(orderedCodes);
      pushToast('success', t('currencies:toasts.reordered'));
      await refreshCurrencies();
    } catch (err) {
      if (err instanceof CatalogApiError && err.kind === 'forbidden') {
        pushToast('error', t('common:errors.http.forbidden'));
      } else {
        pushToast('error', t('common:errors.network.apiUnavailable'));
      }
    }
  };

  const syncLabelText = version
    ? `${t('currencies:syncLabel')} v${version}`
    : t('currencies:syncLabel');

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.finance'),
        t('currencies:pageTitle'),
      ]}
      allowedRoles={['SuperAdmin', 'FinanceAdmin']}
      syncVersionLabel={syncLabelText}
    >
      <div className="space-y-6">
        {/* Page Header + CTA */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-ink">
              {t('currencies:pageTitle')}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void refreshCurrencies()}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13.5px] font-semibold text-ink-body transition hover:bg-surface-subtle cursor-pointer"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('common:actions.refresh')}</span>
            </button>

            <button
              type="button"
              onClick={openCreateDrawer}
              className="admin-btn-press inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-[13.5px] font-bold text-on-accent shadow-xs hover:bg-primary-hover cursor-pointer"
            >
              <AppIcon name="plus" size="xs" />
              <span>{t('currencies:actions.addCurrency')}</span>
            </button>
          </div>
        </div>

        {/* 4 Interactive KPI Summary Cards */}
        <section
          aria-label="Currencies Summary KPIs"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <KpiCard
            label={t('currencies:kpi.activeCurrencies')}
            value={activeCurrencies.length}
            subtitle={t('currencies:kpi.activeCurrenciesSub', {
              codes: activeCodesSummary,
            })}
            icon="coins"
            tone="indigo"
            loading={loading}
            active={activeChip === 'active'}
            onClick={() =>
              setActiveChip((prev) => (prev === 'active' ? 'all' : 'active'))
            }
          />

          <KpiCard
            label={t('currencies:kpi.freightAllowed')}
            value={activeFreightList.length}
            subtitle={t('currencies:kpi.freightAllowedSub')}
            icon="truck"
            tone="emerald"
            loading={loading}
            active={activeChip === 'freightAllowed'}
            onClick={() =>
              setActiveChip((prev) =>
                prev === 'freightAllowed' ? 'all' : 'freightAllowed',
              )
            }
          />

          <KpiCard
            label={t('currencies:kpi.cargoValueAllowed')}
            value={activeCargoValueCount}
            subtitle={t('currencies:kpi.cargoValueAllowedSub')}
            icon="packageBox"
            tone="default"
            loading={loading}
            active={activeChip === 'cargoValueAllowed'}
            onClick={() =>
              setActiveChip((prev) =>
                prev === 'cargoValueAllowed' ? 'all' : 'cargoValueAllowed',
              )
            }
          />

          <KpiCard
            label={t('currencies:kpi.zeroDecimal')}
            value={zeroDecimalCount}
            subtitle={t('currencies:kpi.zeroDecimalSub', {
              inactive: inactiveCount,
            })}
            icon="sliders"
            tone={inactiveCount > 0 ? 'copper' : 'default'}
            loading={loading}
            active={activeChip === 'inactive'}
            onClick={() =>
              setActiveChip((prev) =>
                prev === 'inactive' ? 'all' : 'inactive',
              )
            }
          />
        </section>

        {/* Filter Chips + Search Bar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterChips
            options={filterChipOptions}
            value={activeChip}
            onChange={setActiveChip}
            ariaLabel={t('currencies:filters.ariaLabel')}
          />

          <div className="relative min-w-[260px]">
            <label htmlFor="cur-search" className="sr-only">
              {t('currencies:filters.searchPlaceholder')}
            </label>
            <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-ink-faint">
              <AppIcon name="search" size="xs" />
            </span>
            <input
              id="cur-search"
              name="currenciesSearch"
              type="search"
              data-shortcut-search="true"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('currencies:filters.searchPlaceholder')}
              className="admin-input h-10 ps-9 text-[13.5px]"
            />
          </div>
        </div>

        {/* Full-Width 100% Currencies Table */}
        <CurrenciesTable
          rows={filteredCurrencies}
          loading={loading}
          apiUnavailable={apiUnavailable}
          hasActiveFilters={hasActiveFilters}
          activeFreightCount={activeFreightList.length}
          togglingCode={togglingCode}
          onEdit={openEditDrawer}
          onToggleActive={handleToggleRequest}
          onReorder={(codes) => void handleReorder(codes)}
          onAddNew={openCreateDrawer}
          onClearFilters={() => {
            setSearch('');
            setActiveChip('all');
          }}
          onRetry={() => void refreshCurrencies()}
        />
      </div>

      {/* Create / Edit Slide-Over Drawer */}
      <CurrencyDrawer
        open={drawerOpen}
        editingCurrency={editingCurrency}
        nextSortOrder={nextSortOrder}
        activeFreightCount={activeFreightList.length}
        saving={drawerSaving}
        serverError={drawerError}
        onDirtyChange={setDrawerDirty}
        onSubmit={(input, isCreate, auditReason) =>
          void handleSaveDrawer(input, isCreate, auditReason)
        }
        onRequestClose={requestCloseDrawer}
      />

      {/* Audited Deactivation Confirmation Dialog */}
      <CurrencyDeactivateModal
        currency={deactivateTarget}
        busy={togglingCode !== null}
        onConfirm={(auditReason) => {
          if (deactivateTarget) {
            void executeToggleActive(deactivateTarget, auditReason);
          }
        }}
        onCancel={() => setDeactivateTarget(null)}
      />

      {/* Unsaved Drawer Edits Guard */}
      <ConfirmDialog
        open={unsavedPromptOpen}
        tone="warning"
        title={t('currencies:confirm.unsavedTitle')}
        description={t('currencies:confirm.unsavedDescription')}
        confirmLabel={t('common:actions.discard')}
        cancelLabel={t('common:actions.keepEditing')}
        onConfirm={() => {
          setUnsavedPromptOpen(false);
          setDrawerDirty(false);
          setDrawerOpen(false);
          setEditingCurrency(null);
          setDrawerError(null);
        }}
        onCancel={() => setUnsavedPromptOpen(false)}
      />

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((item) => item.id !== id))
        }
      />
    </AdminShell>
  );
}
