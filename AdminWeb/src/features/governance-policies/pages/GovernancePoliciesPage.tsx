import { useDeferredValue, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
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
import { policiesApi } from '../api/policiesApi.ts';
import { PoliciesTable } from '../components/PoliciesTable.tsx';
import {
  PolicyDeactivateModal,
  type PolicyDeactivateTarget,
} from '../components/PolicyDeactivateModal.tsx';
import {
  PolicyEditDrawer,
  type PolicyDrawerPayload,
} from '../components/PolicyEditDrawer.tsx';
import {
  isLastActiveOptionAcrossAnyActor,
  type ActorOperationPolicyDto,
  type PoliciesTabKey,
  type PolicyDrawerMode,
  type PublishingPolicyMatrixDto,
} from '../types/policies.types.ts';

const POLICY_TABS: readonly PoliciesTabKey[] = [
  'audience',
  'distribution',
  'pricing',
  'actors',
] as const;

/** Screen: Marketplace & Role Governance Policies (SuperAdmin Only — 12 Fixed System Rules). */
export function GovernancePoliciesPage() {
  const { t, i18n } = useTranslation(['policies', 'common']);
  const isArabic = i18n.language === 'ar';

  const [activeTab, setActiveTab] = useState<PoliciesTabKey>('distribution');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [activeChip, setActiveChip] = useState<string>('all');

  const [audienceRows, setAudienceRows] = useState<
    PublishingPolicyMatrixDto[]
  >([]);
  const [distributionRows, setDistributionRows] = useState<
    PublishingPolicyMatrixDto[]
  >([]);
  const [pricingRows, setPricingRows] = useState<PublishingPolicyMatrixDto[]>(
    [],
  );
  const [actorRows, setActorRows] = useState<ActorOperationPolicyDto[]>([]);
  const [version, setVersion] = useState<number | undefined>(undefined);

  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);

  const [drawerMode, setDrawerMode] = useState<PolicyDrawerMode | null>(null);
  const [drawerDirty, setDrawerDirty] = useState(false);
  const [drawerSaving, setDrawerSaving] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [unsavedPromptOpen, setUnsavedPromptOpen] = useState(false);

  const [deactivateTarget, setDeactivateTarget] =
    useState<PolicyDeactivateTarget | null>(null);
  const [togglingCode, setTogglingCode] = useState<string | null>(null);
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      const results = await Promise.allSettled([
        policiesApi.getVersion(),
        policiesApi.listAudiencePolicies(),
        policiesApi.listDistributionPolicies(),
        policiesApi.listPricingPolicies(),
        policiesApi.listActorPolicies(),
      ]);
      if (cancelled) return;

      const [verRes, audRes, distRes, prcRes, actRes] = results;
      const unavailable = results.some(
        (r) =>
          r.status === 'rejected' &&
          r.reason instanceof CatalogApiError &&
          r.reason.kind === 'apiUnavailable',
      );
      setApiUnavailable(unavailable);

      if (verRes.status === 'fulfilled') setVersion(verRes.value.version);
      if (audRes.status === 'fulfilled') setAudienceRows(audRes.value);
      if (distRes.status === 'fulfilled') setDistributionRows(distRes.value);
      if (prcRes.status === 'fulfilled') setPricingRows(prcRes.value);
      if (actRes.status === 'fulfilled') setActorRows(actRes.value);
      setLoading(false);
    }
    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshAll = async () => {
    setLoading(true);
    const results = await Promise.allSettled([
      policiesApi.getVersion(),
      policiesApi.listAudiencePolicies(),
      policiesApi.listDistributionPolicies(),
      policiesApi.listPricingPolicies(),
      policiesApi.listActorPolicies(),
    ]);
    const [verRes, audRes, distRes, prcRes, actRes] = results;
    const unavailable = results.some(
      (r) =>
        r.status === 'rejected' &&
        r.reason instanceof CatalogApiError &&
        r.reason.kind === 'apiUnavailable',
    );
    setApiUnavailable(unavailable);
    if (verRes.status === 'fulfilled') setVersion(verRes.value.version);
    if (audRes.status === 'fulfilled') setAudienceRows(audRes.value);
    if (distRes.status === 'fulfilled') setDistributionRows(distRes.value);
    if (prcRes.status === 'fulfilled') setPricingRows(prcRes.value);
    if (actRes.status === 'fulfilled') setActorRows(actRes.value);
    setLoading(false);
  };

  // KPI metrics
  const activeAudience = audienceRows.filter((r) => r.isActive);
  const activeDistribution = distributionRows.filter((r) => r.isActive);
  const activePricing = pricingRows.filter((r) => r.isActive);
  const activeActors = actorRows.filter((r) => r.isActive);
  const maxCommissionPercent = actorRows.reduce(
    (max, a) =>
      Math.max(max, a.ownerCommissionRate * 100, a.providerCommissionRate * 100),
    0,
  );

  const currentMatrixRows =
    activeTab === 'audience'
      ? audienceRows
      : activeTab === 'distribution'
        ? distributionRows
        : pricingRows;

  const query = deferredSearch.trim().toLowerCase();

  const filteredMatrixRows = currentMatrixRows.filter((r) => {
    if (query) {
      if (
        !r.nameAr.toLowerCase().includes(query) &&
        !r.nameEn.toLowerCase().includes(query) &&
        !r.code.toLowerCase().includes(query)
      ) {
        return false;
      }
    }
    if (activeChip === 'active' && !r.isActive) return false;
    if (activeChip === 'inactive' && r.isActive) return false;
    return true;
  });

  const filteredActorRows = actorRows.filter((a) => {
    if (query) {
      if (
        !a.nameAr.toLowerCase().includes(query) &&
        !a.nameEn.toLowerCase().includes(query) &&
        !a.actorRoleCode.toLowerCase().includes(query)
      ) {
        return false;
      }
    }
    if (activeChip === 'active' && !a.isActive) return false;
    if (activeChip === 'inactive' && a.isActive) return false;
    return true;
  });

  const filterChipOptions: FilterChipOption<string>[] = [
    { value: 'all', label: t('policies:filters.all') },
    { value: 'active', label: t('policies:filters.active') },
    { value: 'inactive', label: t('policies:filters.inactive') },
  ];

  const hasActiveFilters = Boolean(search.trim()) || activeChip !== 'all';

  const requestCloseDrawer = () => {
    if (drawerDirty) {
      setUnsavedPromptOpen(true);
      return;
    }
    setDrawerMode(null);
    setDrawerError(null);
  };

  const handleSaveDrawer = async (payload: PolicyDrawerPayload) => {
    setDrawerSaving(true);
    setDrawerError(null);
    try {
      let label = '';
      if (payload.kind === 'matrix') {
        const saved = await policiesApi.updateMatrixPolicy(
          payload.tab,
          payload.code,
          payload.input,
          payload.auditReason,
          payload.rowVersion,
        );
        label = isArabic ? saved.nameAr : saved.nameEn;
      } else {
        const saved = await policiesApi.updateActorPolicy(
          payload.roleCode,
          payload.input,
          payload.auditReason,
          payload.rowVersion,
        );
        label = isArabic ? saved.nameAr : saved.nameEn;
      }

      setDrawerDirty(false);
      setDrawerMode(null);
      pushToast('success', t('policies:toasts.updated', { name: label }));
      await refreshAll();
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
    tab: PoliciesTabKey,
    code: string,
    name: string,
    currentlyActive: boolean,
    auditReason?: string,
  ) => {
    setTogglingCode(code);
    try {
      await policiesApi.toggleActive(tab, code, auditReason);
      pushToast(
        'success',
        t(
          currentlyActive
            ? 'policies:toasts.toggledInactive'
            : 'policies:toasts.toggledActive',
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
      setTogglingCode(null);
      setDeactivateTarget(null);
    }
  };

  const handleToggleMatrix = (row: PublishingPolicyMatrixDto) => {
    const name = isArabic ? row.nameAr : row.nameEn;
    if (activeTab === 'actors') return;
    if (row.isActive && isLastActiveOptionAcrossAnyActor(row, currentMatrixRows)) {
      pushToast('info', t('policies:badges.lastActorOption'));
      return;
    }
    if (row.isActive) {
      setDeactivateTarget({ tab: activeTab, code: row.code, name });
      return;
    }
    void executeToggleActive(activeTab, row.code, name, false);
  };

  const handleToggleActor = (row: ActorOperationPolicyDto) => {
    const name = isArabic ? row.nameAr : row.nameEn;
    if (row.isActive) {
      setDeactivateTarget({
        tab: 'actors',
        code: row.actorRoleCode,
        name,
      });
      return;
    }
    void executeToggleActive('actors', row.actorRoleCode, name, false);
  };

  const handleReorderMatrix = async (orderedCodes: string[]) => {
    if (activeTab === 'actors') return;
    try {
      await policiesApi.reorderMatrix(activeTab, orderedCodes);
      pushToast('success', t('policies:toasts.reordered'));
      await refreshAll();
    } catch {
      pushToast('error', t('common:errors.network.apiUnavailable'));
    }
  };

  const syncLabelText = version
    ? `${t('policies:syncLabel')} v${version}`
    : t('policies:syncLabel');

  const tabCounts: Record<PoliciesTabKey, number> = {
    audience: audienceRows.length,
    distribution: distributionRows.length,
    pricing: pricingRows.length,
    actors: actorRows.length,
  };

  return (
    <AdminShell
      breadcrumb={[
        t('common:nav.groups.governance'),
        t('policies:pageTitle'),
      ]}
      allowedRoles={['SuperAdmin']}
      syncVersionLabel={syncLabelText}
    >
      <div className="space-y-6">
        {/* Page Header + Fixed 12 Policies Badge (No + Add CTA) */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-[24px] font-bold tracking-tight text-ink">
              {t('policies:pageTitle')}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-[12px] font-semibold text-ink-secondary">
              <AppIcon name="lock" size="xs" />
              <span>{t('policies:fixedBadge')}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <Link
              to="/finance/commissions"
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-primary-border bg-primary-soft/60 px-3.5 text-[13px] font-bold text-primary-text transition hover:bg-primary-soft"
            >
              <AppIcon name="coins" size="xs" />
              <span>{t('policies:commissionsPage.title')}</span>
            </Link>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line bg-surface px-3.5 text-[13.5px] font-semibold text-ink-body transition hover:bg-surface-subtle cursor-pointer"
            >
              <AppIcon name="refresh" size="xs" />
              <span>{t('common:actions.refresh')}</span>
            </button>
          </div>
        </div>

        {/* 4 Interactive KPI Summary Cards */}
        <section
          aria-label="Governance Policies KPIs"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <KpiCard
            label={t('policies:kpi.audienceActive')}
            value={`${activeAudience.length} / ${audienceRows.length || 3}`}
            subtitle={t('policies:kpi.audienceActiveSub', {
              total: audienceRows.length || 3,
              names:
                activeAudience
                  .map((r) => (isArabic ? r.nameAr : r.nameEn))
                  .slice(0, 2)
                  .join(' • ') || '—',
            })}
            icon="layers"
            tone="default"
            loading={loading}
            active={activeTab === 'audience'}
            onClick={() => {
              setActiveTab('audience');
              setActiveChip('all');
            }}
          />

          <KpiCard
            label={t('policies:kpi.distributionActive')}
            value={`${activeDistribution.length} / ${distributionRows.length || 3}`}
            subtitle={t('policies:kpi.distributionActiveSub')}
            icon="sliders"
            tone="indigo"
            loading={loading}
            active={activeTab === 'distribution'}
            onClick={() => {
              setActiveTab('distribution');
              setActiveChip('all');
            }}
          />

          <KpiCard
            label={t('policies:kpi.pricingActive')}
            value={`${activePricing.length} / ${pricingRows.length || 2}`}
            subtitle={t('policies:kpi.pricingActiveSub')}
            icon="coins"
            tone="emerald"
            loading={loading}
            active={activeTab === 'pricing'}
            onClick={() => {
              setActiveTab('pricing');
              setActiveChip('all');
            }}
          />

          <KpiCard
            label={t('policies:kpi.actorsActive')}
            value={activeActors.length || 0}
            subtitle={t('policies:kpi.actorsActiveSub', {
              rate: Number(maxCommissionPercent.toFixed(2)),
            })}
            icon="shieldCheck"
            tone="copper"
            loading={loading}
            active={activeTab === 'actors'}
            onClick={() => {
              setActiveTab('actors');
              setActiveChip('all');
            }}
          />
        </section>

        {/* 4 Underline Navigation Tabs */}
        <div className="border-b border-line">
          <nav
            aria-label={t('policies:pageTitle')}
            className="flex flex-wrap gap-1 sm:gap-2"
          >
            {POLICY_TABS.map((tabKey) => {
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
                  <span>{t(`policies:tabs.${tabKey}`)}</span>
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

        {/* Filter Chips + Search Bar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <FilterChips
            options={filterChipOptions}
            value={activeChip}
            onChange={setActiveChip}
            ariaLabel={t('policies:filters.ariaLabel')}
          />

          <div className="relative min-w-[240px]">
            <label htmlFor="pol-search" className="sr-only">
              {t('policies:filters.searchPlaceholder')}
            </label>
            <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-ink-faint">
              <AppIcon name="search" size="xs" />
            </span>
            <input
              id="pol-search"
              name="policiesSearch"
              type="search"
              data-shortcut-search="true"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('policies:filters.searchPlaceholder')}
              className="admin-input h-10 ps-9 text-[13.5px]"
            />
          </div>
        </div>

        {/* Full-Width 100% Policy Matrix / Actor Table */}
        <PoliciesTable
          tab={activeTab}
          matrixRows={filteredMatrixRows}
          allMatrixRows={currentMatrixRows}
          actorRows={filteredActorRows}
          loading={loading}
          apiUnavailable={apiUnavailable}
          hasActiveFilters={hasActiveFilters}
          togglingCode={togglingCode}
          onEditMatrix={(row) => {
            if (activeTab === 'actors') return;
            setDrawerError(null);
            setDrawerDirty(false);
            setDrawerMode({ kind: 'matrix', tab: activeTab, item: row });
          }}
          onToggleMatrix={handleToggleMatrix}
          onReorderMatrix={(codes) => void handleReorderMatrix(codes)}
          onEditActor={(row) => {
            setDrawerError(null);
            setDrawerDirty(false);
            setDrawerMode({ kind: 'actor', item: row });
          }}
          onToggleActor={handleToggleActor}
          onClearFilters={() => {
            setSearch('');
            setActiveChip('all');
          }}
          onRetry={() => void refreshAll()}
        />
      </div>

      {/* Edit Slide-Over Drawer */}
      <PolicyEditDrawer
        mode={drawerMode}
        allMatrixRowsInTab={currentMatrixRows}
        saving={drawerSaving}
        serverError={drawerError}
        onDirtyChange={setDrawerDirty}
        onSubmit={(payload) => void handleSaveDrawer(payload)}
        onRequestClose={requestCloseDrawer}
      />

      {/* Audited Deactivation Dialog */}
      <PolicyDeactivateModal
        target={deactivateTarget}
        busy={togglingCode !== null}
        onConfirm={(auditReason) => {
          if (deactivateTarget) {
            void executeToggleActive(
              deactivateTarget.tab,
              deactivateTarget.code,
              deactivateTarget.name,
              true,
              auditReason,
            );
          }
        }}
        onCancel={() => setDeactivateTarget(null)}
      />

      {/* Unsaved Drawer Edits Guard */}
      <ConfirmDialog
        open={unsavedPromptOpen}
        tone="warning"
        title={t('policies:confirm.unsavedTitle')}
        description={t('policies:confirm.unsavedDescription')}
        confirmLabel={t('common:actions.discard')}
        cancelLabel={t('common:actions.keepEditing')}
        onConfirm={() => {
          setUnsavedPromptOpen(false);
          setDrawerDirty(false);
          setDrawerMode(null);
          setDrawerError(null);
        }}
        onCancel={() => setUnsavedPromptOpen(false)}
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
