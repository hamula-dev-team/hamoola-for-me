import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { AdminShell } from '../../../shared/components/layout/AdminShell.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { FilterChips } from '../../../shared/components/ui/FilterChips.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { CustomLocationSuggestionsTable } from '../components/CustomLocationSuggestionsTable.tsx';
import { GeographyBreadcrumbBar } from '../components/GeographyBreadcrumbBar.tsx';
import { GeographyDirectoryBar } from '../components/GeographyDirectoryBar.tsx';
import { GeographyFormDrawer } from '../components/GeographyFormDrawer.tsx';
import { GeographyHierarchyTable } from '../components/GeographyHierarchyTable.tsx';
import { GeographyKpiRow } from '../components/GeographyKpiRow.tsx';
import { GeographyReadinessPanel } from '../components/GeographyReadinessPanel.tsx';
import {
  type BoundaryOverviewTarget,
  RegionMapOverviewModal,
} from '../components/RegionMapOverviewModal.tsx';
import { SuggestionResolutionModal } from '../components/SuggestionResolutionModal.tsx';
import { geographyApi } from '../api/geographyApi.ts';
import { useGeographyCatalog } from '../hooks/useGeographyCatalog.ts';
import type {
  AnyGeographyRow,
  CountryDto,
  GeographyTabKey,
  RegionDto,
  CustomLocationSuggestionDto,
} from '../types/geography.types.ts';
import { getGeographyRowId } from '../types/geography.types.ts';
import { isGeographyWorkspaceLevel, readWorkspaceRequest, workspaceSearch, type GeographyWorkspaceLevel } from '../utils/geographyWorkspace.ts';
import { GeographyWorkspace } from './GeographyWorkspace.tsx';

/**
 * Screen 1.1: Geography Catalog, Spatial Readiness & Custom Location Curation.
 * Thin declarative presentation enforcing Full-Width tables with on-demand CenteredModals.
 */
export function GeographyCatalogPage() {
  const { t } = useTranslation(['geography', 'common']);
  const navigate = useNavigate();
  const location = useLocation();
  const workspace = useMemo(() => readWorkspaceRequest(location.search), [location.search]);
  const geo = useGeographyCatalog(!workspace);
  const [mapPreviewState, setMapPreviewState] = useState<
    { mode: 'all' } | { mode: 'single'; row: AnyGeographyRow } | null
  >(null);

  const openWorkspace = (level: GeographyWorkspaceLevel, row?: AnyGeographyRow, suggestion?: CustomLocationSuggestionDto) => {
    const cityId = level === 'districts'
      ? (suggestion?.parentCityId ?? (row && 'districtId' in row ? row.cityId : geo.drawerParentCity?.cityId))
      : undefined;
    const regionId = suggestion?.parentRegionId
      ?? (row && 'regionId' in row ? row.regionId : undefined)
      ?? (cityId ? geo.citiesById.get(cityId)?.regionId : undefined)
      ?? geo.drawerParentRegionId ?? undefined;
    const countryId = suggestion?.countryId
      ?? (regionId ? geo.regionsById.get(regionId)?.countryId : undefined)
      ?? geo.drawerCountryId ?? '';
    navigate({ pathname: location.pathname, search: workspaceSearch(location.search, {
      level, countryId, regionId, cityId: cityId ?? undefined,
      editId: row ? getGeographyRowId(level, row) : undefined, suggestionId: suggestion?.suggestionId,
    }) });
  };
  const openCreate = () => isGeographyWorkspaceLevel(geo.currentLevel)
    ? openWorkspace(geo.currentLevel) : geo.handleOpenCreate();
  const openEdit = (row: AnyGeographyRow) => isGeographyWorkspaceLevel(geo.currentLevel)
    ? openWorkspace(geo.currentLevel, row) : geo.handleOpenEdit(row);
  const promote = (item: CustomLocationSuggestionDto) => openWorkspace(
    item.targetLevel === 'City' ? 'cities' : item.targetLevel === 'District' ? 'districts' : 'logistics-hubs',
    undefined, item,
  );

  if (workspace) {
    return <GeographyWorkspace key={location.search} request={workspace}
      exitUrl={location.pathname + workspaceSearch(location.search)} onSaved={(warning) => {
        geo.pushToast('success', warning || t('geography:workspace.saved'));
        void geo.reloadCurrentScope();
      }} />;
  }

  const visibleCities =
    geo.directoryScope === 'cities-directory'
      ? (geo.activeRows as typeof geo.cities)
      : geo.cities;
  const visibleHubs =
    geo.directoryScope === 'hubs-directory'
      ? (geo.activeRows as typeof geo.logisticsHubs)
      : geo.logisticsHubs;

  const overviewItems =
    geo.currentLevel === 'cities'
      ? visibleCities
          .filter((c) => !c.isOtherOption)
          .map((c) => ({
            id: c.cityId,
            nameAr: c.nameAr,
            nameEn: c.nameEn,
            lat: c.centerLatitude,
            lng: c.centerLongitude,
            radiusKm: c.geofenceRadiusKm,
          }))
      : geo.currentLevel === 'logistics-hubs'
        ? visibleHubs.map((h) => ({
            id: h.hubId,
            nameAr: h.nameAr,
            nameEn: h.nameEn,
            lat: h.centerLatitude,
            lng: h.centerLongitude,
            radiusKm: h.geofenceRadiusKm,
          }))
        : geo.districts
            .filter((d) => !d.isOtherOption)
            .map((d) => ({
              id: d.districtId,
              nameAr: d.nameAr,
              nameEn: d.nameEn,
              lat: d.centerLatitude,
              lng: d.centerLongitude,
              radiusKm: d.geofenceRadiusKm,
            }));

  const boundaryOverviewTargets: BoundaryOverviewTarget[] =
    geo.currentLevel === 'countries'
      ? (geo.filteredHierarchyRows as CountryDto[]).map((c) => ({
          id: c.countryId,
          scope: 'country',
          label: geo.getRowName(c),
          hasBoundary: c.boundaryQuality !== 'None',
        }))
      : geo.currentLevel === 'regions'
        ? (geo.filteredHierarchyRows as RegionDto[]).map((r) => ({
            id: r.regionId,
            scope: 'region',
            label: geo.getRowName(r),
            hasBoundary: r.boundaryQuality !== 'None',
          }))
        : [];

  const canOpenOverview =
    geo.currentLevel === 'countries' || geo.currentLevel === 'regions'
      ? boundaryOverviewTargets.length > 0
      : overviewItems.length > 0;

  const activeScopeCountry =
    geo.directoryScope === 'admin-tree' ? geo.selectedCountry : geo.drawerParentCountry;

  const activeScopeLabel =
    [
      activeScopeCountry ? geo.getRowName(activeScopeCountry) : null,
      geo.directoryScope === 'admin-tree' && geo.selectedRegion
        ? geo.getRowName(geo.selectedRegion)
        : geo.drawerParentRegion
          ? geo.getRowName(geo.drawerParentRegion)
          : null,
      geo.directoryScope === 'admin-tree' && geo.selectedCity
        ? geo.getRowName(geo.selectedCity)
        : null,
    ]
      .filter(Boolean)
      .join(' • ') || t('geography:pageTitle');

  return (
    <AdminShell
      breadcrumb={[
        t('geography:breadcrumbSection'),
        t('common:nav.items.geography'),
      ]}
      allowedRoles={['SuperAdmin', 'Admin']}
      syncVersionLabel={geo.syncVersionLabel}
    >
      <div className="space-y-5">
        {/* Compact Bordered Section Tabs + Primary CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="sr-only">{t('common:nav.items.geography')}</h1>

          <nav
            role="tablist"
            aria-label={t('common:nav.items.geography')}
            className="inline-flex max-w-full flex-wrap items-center gap-1 overflow-hidden rounded-[12px] border border-line bg-surface px-1.5 shadow-2xs"
          >
            {(['hierarchy', 'readiness', 'promotions'] as GeographyTabKey[]).map(
              (key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={geo.activeTab === key}
                  onClick={() => geo.handleTabClick(key)}
                  className={`min-h-[42px] cursor-pointer whitespace-nowrap border-b-2 px-2.5 py-2 text-[13px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary sm:px-3.5 sm:text-[14px] ${
                    geo.activeTab === key
                      ? 'border-primary text-primary-text'
                      : 'border-transparent text-ink-muted hover:text-ink'
                  }`}
                >
                  {t(`geography:tabs.${key}`)}
                </button>
              ),
            )}
          </nav>

          {geo.activeTab === 'hierarchy' ? (
            <button
              type="button"
              onClick={openCreate}
              className="admin-btn-press inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-primary px-4 text-[14px] font-bold text-on-accent transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <AppIcon name="plus" size="sm" />
              <span>{t(`geography:addButtons.${geo.currentLevel}`)}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void geo.reloadCurrentScope()}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[14px] font-bold text-ink transition-colors hover:border-primary hover:text-primary-text"
            >
              <AppIcon name="refresh" size="sm" />
              <span>{t('common:actions.refresh')}</span>
            </button>
          )}
        </div>

        {geo.activeTab === 'hierarchy' && (
          <GeographyDirectoryBar
            scope={geo.directoryScope}
            countries={geo.countries}
            selectedCountryId={geo.effectiveDirectoryCountryId}
            regions={geo.countryRegions}
            selectedRegionFilterId={geo.directoryRegionFilterId}
            onChangeScope={geo.handleChangeDirectoryScope}
            onChangeCountryId={geo.handleChangeDirectoryCountryId}
            onChangeRegionFilterId={geo.setDirectoryRegionFilterId}
          />
        )}

        {geo.activeTab === 'hierarchy' &&
          geo.directoryScope === 'admin-tree' &&
          geo.currentLevel !== 'countries' && (
          <GeographyBreadcrumbBar
            selectedCountry={geo.selectedCountry}
            selectedParentL1Region={geo.selectedParentL1Region}
            selectedRegion={geo.selectedRegion}
            selectedCity={geo.selectedCity}
            regionChildScope={geo.regionChildScope}
            getName={geo.getRowName}
            onNavigate={(target) => void geo.navigateHierarchyTo(target)}
            onChangeRegionScope={(scope) => {
              geo.setRegionChildScope(scope);
            }}
          />
        )}

        <GeographyKpiRow
          activeTab={geo.activeTab}
          directoryScope={geo.directoryScope}
          coverageSummary={geo.coverageSummary}
          selectedCountry={geo.activeTab === 'hierarchy' ? activeScopeCountry : null}
          selectedParentL1Region={
            geo.activeTab === 'hierarchy' && geo.directoryScope === 'admin-tree'
              ? geo.selectedParentL1Region
              : null
          }
          selectedRegion={
            geo.activeTab === 'hierarchy' && geo.directoryScope === 'admin-tree'
              ? geo.selectedRegion
              : null
          }
          selectedCity={
            geo.activeTab === 'hierarchy' && geo.directoryScope === 'admin-tree'
              ? geo.selectedCity
              : null
          }
          loading={geo.loading}
          totalActiveCountries={geo.totalActiveCountries}
          regionsCount={
            geo.activeTab === 'hierarchy' && geo.directoryScope !== 'admin-tree'
              ? geo.countryRegions.length
              : geo.activeTab === 'hierarchy' && geo.selectedCountry
                ? (geo.selectedRegion ? geo.selectedRegion.subRegionsCount : geo.regions.length)
                : geo.totalRegions
          }
          citiesCount={geo.totalCities}
          inScopeCitiesCount={visibleCities.filter((c) => !c.isOtherOption).length}
          inScopeHubsCount={visibleHubs.length}
          districtsCount={geo.districts.filter((d) => !d.isOtherOption).length}
          suggestions={geo.suggestions}
          onResetToCountries={() => {
            geo.handleChangeDirectoryScope('admin-tree');
            geo.applyTabChange('hierarchy');
            void geo.navigateHierarchyTo('countries');
          }}
          onOpenPromotions={() => geo.handleTabClick('promotions')}
          onInspectFirstNeedsReview={(cid) => geo.openCountryCitiesScope(cid, 'needsReview')}
        />

        {geo.activeTab === 'promotions' && geo.hasPendingSuggestionsUpdate && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-primary-border bg-primary-soft px-4 py-2.5 text-[13px] font-semibold text-primary-text"
          >
            <span>
              {t('geography:liveUpdate.pendingBanner', {
                defaultValue: 'وصلت تحديثات جديدة على مقترحات المواقع أثناء مراجعتك الحالية.',
              })}
            </span>
            <button
              type="button"
              onClick={geo.applyPendingSuggestionsUpdate}
              className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[9px] bg-primary px-3 text-[12px] font-bold text-on-accent hover:bg-primary-hover"
            >
              {t('common:actions.refresh', { defaultValue: 'تحديث الآن' })}
            </button>
          </div>
        )}

        {geo.activeTab !== 'readiness' && (
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <FilterChips
              options={geo.filterOptions}
              value={geo.filter}
              onChange={geo.setFilter}
              ariaLabel={t('geography:filters.ariaLabel')}
            />

            <div className="relative w-full sm:w-72">
              <AppIcon
                name="search"
                size="sm"
                className="pointer-events-none absolute top-1/2 start-3.5 -translate-y-1/2 text-ink-faint"
              />
              <input
                id="geo-search-input"
                name="geoSearch"
                type="search"
                data-shortcut-search="true"
                value={geo.searchQuery}
                onChange={(e) => geo.setSearchQuery(e.target.value)}
                placeholder={t(
                  `geography:filters.searchByLevel.${geo.activeTab === 'promotions' ? 'promotions' : geo.currentLevel}`,
                )}
                className="min-h-[42px] w-full rounded-[12px] border border-line bg-surface ps-10 pe-3.5 text-[13.5px] font-medium text-ink outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>
          </div>
        )}

        {geo.activeTab === 'readiness' ? (
          <GeographyReadinessPanel
            summary={geo.coverageSummary}
            countries={geo.countries}
            loading={geo.loading}
            onRefresh={geo.reloadCurrentScope}
            onOpenMapsCenter={() => navigate('/governance/geography-tools')}
            onInspectNeedsReview={(cid) => geo.openCountryCitiesScope(cid, 'needsReview')}
            onActivateCountryMarket={(cid) => geo.openCountryCitiesScope(cid, 'all')}
            onOpenCountryDirectory={(cid) => void geo.openCountryAdminTree(cid)}
          />
        ) : geo.activeTab === 'promotions' ? (
          <CustomLocationSuggestionsTable
            rows={geo.filteredSuggestions}
            countriesById={geo.countriesById}
            regionsById={geo.regionsById}
            citiesById={geo.citiesById}
            loading={geo.loading}
            hasActiveFilters={geo.hasActiveFilters}
            onPromote={promote}
            onMerge={(item) => geo.setResolutionModal({ mode: 'merge', suggestion: item })}
            onArchive={(item) =>
              geo.setResolutionModal({ mode: 'archive', suggestion: item })
            }
            onReopen={(item) => {
              void geographyApi
                .reopenSuggestion(item.suggestionId, item.rowVersion ?? null)
                .then(() => {
                  geo.pushToast('success', t('geography:toasts.reopened'));
                  return geo.reloadCurrentScope();
                })
                .catch((err) => {
                  geo.pushToast('error', geo.translateError(err));
                });
            }}
            onResetFilters={() => {
              geo.setFilter('all');
              geo.setSearchQuery('');
            }}
          />
        ) : (
          <GeographyHierarchyTable
            level={geo.currentLevel}
            rows={geo.filteredHierarchyRows}
            totalCount={geo.activeRows.length}
            selectedCountry={activeScopeCountry}
            selectedParentL1Region={
              geo.directoryScope === 'admin-tree' ? geo.selectedParentL1Region : null
            }
            regionsById={geo.regionsById}
            citiesById={geo.citiesById}
            showParentRegionColumn={geo.directoryScope !== 'admin-tree'}
            loading={geo.loading}
            apiUnavailable={geo.apiUnavailable}
            hasActiveFilters={geo.hasActiveFilters}
            canDragReorder={!geo.hasActiveFilters && geo.directoryScope === 'admin-tree'}
            onOpenMapOverview={
              canOpenOverview ? () => setMapPreviewState({ mode: 'all' }) : undefined
            }
            onViewOnMap={(row) => setMapPreviewState({ mode: 'single', row })}
            onDrillDown={(row) => void geo.handleDrillDown(row)}
            onOpenSubRegions={(reg) => void geo.handleOpenSubRegions(reg)}
            onEdit={openEdit}
            onVerify={(row) => void geo.handleVerifyRow(row)}
            onRequestToggle={geo.handleRequestToggle}
            onReorderIds={(ids) => void geo.handleReorderIds(ids)}
            onAddNew={openCreate}
            onResetFilters={() => {
              geo.setFilter('all');
              geo.setSearchQuery('');
            }}
            onRetryFetch={() => void geo.reloadCurrentScope()}
          />
        )}
      </div>

      <RegionMapOverviewModal
        open={mapPreviewState !== null}
        mode={mapPreviewState?.mode ?? 'all'}
        level={geo.currentLevel}
        scopeLabel={activeScopeLabel}
        countryId={activeScopeCountry?.countryId}
        regionId={geo.drawerParentRegionId ?? undefined}
        countryIso2={activeScopeCountry?.isoAlpha2}
        selectedRow={mapPreviewState?.mode === 'single' ? mapPreviewState.row : null}
        parentCityFallback={geo.selectedCity}
        allBoundaryTargets={boundaryOverviewTargets}
        items={overviewItems}
        onClose={() => setMapPreviewState(null)}
        onEditCurrentRow={openEdit}
        onSelectItemToEdit={(id) => {
          const targetRow =
            geo.currentLevel === 'countries'
              ? geo.countries.find((c) => c.countryId === id)
              : geo.currentLevel === 'regions'
                ? geo.regions.find((r) => r.regionId === id)
                : geo.currentLevel === 'cities'
                  ? visibleCities.find((c) => c.cityId === id)
                  : geo.currentLevel === 'logistics-hubs'
                    ? visibleHubs.find((h) => h.hubId === id)
                    : geo.districts.find((d) => d.districtId === id);
          if (targetRow) {
            if (geo.currentLevel === 'countries' || geo.currentLevel === 'regions') {
              void geo.handleDrillDown(targetRow);
            } else {
              openEdit(targetRow);
            }
          }
        }}
      />

      <GeographyFormDrawer
        open={geo.drawerOpen}
        level={geo.effectiveDrawerLevel}
        editingItem={geo.editingItem}
        parentCountry={geo.drawerParentCountry}
        parentCountryId={geo.drawerCountryId}
        parentRegion={geo.drawerParentRegion}
        parentRegionId={geo.drawerParentRegionId}
        parentL1Region={
          geo.directoryScope === 'admin-tree' ? geo.selectedParentL1Region : null
        }
        parentCity={geo.drawerParentCity}
        availableCitiesInRegion={
          geo.promotingSuggestion
            ? Object.values(geo.cachedCitiesById).filter(
                (c) => c.regionId === geo.promotingSuggestion?.parentRegionId,
              )
            : visibleCities
        }
        countryRegions={geo.countryRegions}
        countryCities={geo.countryCities}
        countryHubs={geo.countryHubs}
        prefillName={geo.promotingSuggestion?.enteredName ?? null}
        prefillLat={geo.promotingSuggestion?.sampleLatitude ?? null}
        prefillLng={geo.promotingSuggestion?.sampleLongitude ?? null}
        suggestionLandmark={geo.promotingSuggestion?.sampleLandmark ?? null}
        suggestionPendingParentCityName={
          geo.promotingSuggestion?.pendingParentCityName ?? null
        }
        neighborOverviewItems={
          geo.effectiveDrawerLevel === 'districts'
            ? geo.districts
                .filter(
                  (d) =>
                    !d.isOtherOption &&
                    d.centerLatitude !== null &&
                    d.centerLongitude !== null,
                )
                .map((d) => ({
                  id: d.districtId,
                  nameAr: d.nameAr,
                  nameEn: d.nameEn,
                  lat: d.centerLatitude,
                  lng: d.centerLongitude,
                  radiusKm: d.geofenceRadiusKm ?? 3,
                }))
            : undefined
        }
        nextSortOrder={geo.nextSortOrder}
        submitting={geo.submitting}
        serverError={geo.drawerServerError}
        onDirtyChange={geo.setDrawerDirty}
        onClose={geo.handleRequestCloseDrawer}
        onSubmit={geo.handleSubmitDrawer}
      />

      <SuggestionResolutionModal
        mode={geo.resolutionModal?.mode ?? null}
        suggestion={geo.resolutionModal?.suggestion ?? null}
        regionsById={geo.regionsById}
        onClose={() => geo.setResolutionModal(null)}
        onResolved={async (kind) => {
          geo.setResolutionModal(null);
          geo.pushToast(
            'success',
            t(
              kind === 'merge'
                ? 'geography:toasts.merged'
                : 'geography:toasts.archived',
            ),
          );
          await geo.reloadCurrentScope();
        }}
        mapError={geo.translateError}
      />

      <ConfirmDialog
        open={geo.confirmToggleRow !== null}
        tone="warning"
        title={t('geography:confirm.deactivateTitle')}
        description={
          geo.deactivateCascadeCount > 0
            ? t('geography:confirm.deactivateCascade', {
                name: geo.confirmToggleRow ? geo.getRowName(geo.confirmToggleRow) : '',
                count: geo.deactivateCascadeCount,
              })
            : t('geography:confirm.deactivateGeneric', {
                name: geo.confirmToggleRow ? geo.getRowName(geo.confirmToggleRow) : '',
              })
        }
        confirmLabel={t('common:actions.deactivate')}
        cancelLabel={t('common:actions.cancel')}
        onCancel={() => geo.setConfirmToggleRow(null)}
        onConfirm={() => {
          if (geo.confirmToggleRow) void geo.executeToggleActive(geo.confirmToggleRow);
        }}
      />

      <ConfirmDialog
        open={geo.pendingTabSwitch !== null || geo.pendingCloseDrawer}
        tone="warning"
        title={t('geography:confirm.unsavedTitle')}
        description={t('geography:confirm.unsavedDescription')}
        confirmLabel={t('common:actions.discard')}
        cancelLabel={t('common:actions.keepEditing')}
        onCancel={() => {
          geo.setPendingTabSwitch(null);
          geo.setPendingCloseDrawer(false);
        }}
        onConfirm={() => {
          if (geo.pendingTabSwitch) {
            const target = geo.pendingTabSwitch;
            geo.setPendingTabSwitch(null);
            geo.applyTabChange(target);
            return;
          }
          geo.setPendingCloseDrawer(false);
          geo.closeDrawerReset();
        }}
      />

      <ToastBanner
        toasts={geo.toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={geo.dismissToast}
        onPause={geo.pauseToast}
        onResume={geo.resumeToast}
      />
    </AdminShell>
  );
}
