import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CatalogApiError,
  mapApiErrorMessage,
} from '../../../shared/api/httpClient.ts';
import { useAdminQueueLiveSync } from '../../../shared/hooks/useAdminQueueLiveSync.ts';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { geographyApi } from '../api/geographyApi.ts';
import { queueCountryBoundaryReview } from '../services/countryBoundaryReviewService.ts';
import {
  type GeographySubmitPayload,
  saveGeographyDrawerEntity,
} from '../services/geographyMutationService.ts';
import {
  type AnyGeographyRow,
  type CityDto,
  type CountryDto,
  type CustomLocationSuggestionDto,
  type DirectoryScopeKey,
  type DistrictDto,
  type GeographyCoverageSummaryDto,
  type GeographyLevel,
  type GeographyTabKey,
  type GeographyVersionsMap,
  type LogisticsHubDto,
  type RegionDto,
  getGeographyRowId,
  isGeographyRowProtected,
} from '../types/geography.types.ts';
import {
  type GeoFilterKind,
  buildGeographyFilterOptions,
  filterHierarchyRows,
  filterSuggestionRows,
} from '../utils/geographyFilters.ts';

const VERSION_KEY_FOR_LEVEL: Record<GeographyLevel, keyof GeographyVersionsMap> = {
  countries: 'COUNTRIES',
  regions: 'REGIONS',
  cities: 'CITIES',
  districts: 'DISTRICTS',
  'logistics-hubs': 'LOGISTICS_HUBS',
};

const TAB_PATH_MAP: Record<GeographyTabKey, string> = {
  hierarchy: '/catalogs/geography',
  promotions: '/catalogs/geography/suggestions',
  readiness: '/catalogs/geography/readiness',
  'maps-center': '/catalogs/geography/maps-center',
};

function tabFromPathname(pathname: string): GeographyTabKey {
  if (pathname.endsWith('/suggestions')) return 'promotions';
  if (pathname.endsWith('/readiness')) return 'readiness';
  if (pathname.endsWith('/maps-center')) return 'maps-center';
  return 'hierarchy';
}

/**
 * State coordinator hook for GeographyCatalogPage: manages hierarchy drilldown,
 * country-wide directory views, route-synced tabs, API hydration, and GIS drawers.
 */
export function useGeographyCatalog(enabled = true) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const location = useLocation();
  const navigate = useNavigate();
  const isEn = i18n.language.startsWith('en');
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const activeTab = tabFromPathname(location.pathname);
  const [directoryScope, setDirectoryScope] = useState<DirectoryScopeKey>('admin-tree');
  const [directoryCountryId, setDirectoryCountryId] = useState<string>('');
  const [directoryRegionFilterId, setDirectoryRegionFilterId] = useState<string>('');
  const [filter, setFilter] = useState<GeoFilterKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);

  const [selectedCountry, setSelectedCountry] = useState<CountryDto | null>(null);
  const [selectedParentL1Region, setSelectedParentL1Region] =
    useState<RegionDto | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<RegionDto | null>(null);
  const [regionChildScope, setRegionChildScope] = useState<'cities' | 'logistics-hubs'>(
    'cities',
  );
  const [selectedCity, setSelectedCity] = useState<CityDto | null>(null);

  const [versions, setVersions] = useState<GeographyVersionsMap>({});
  const [coverageSummary, setCoverageSummary] =
    useState<GeographyCoverageSummaryDto | null>(null);
  const [countries, setCountries] = useState<CountryDto[]>([]);
  const [regions, setRegions] = useState<RegionDto[]>([]);
  const [cities, setCities] = useState<CityDto[]>([]);
  const [logisticsHubs, setLogisticsHubs] = useState<LogisticsHubDto[]>([]);
  const [districts, setDistricts] = useState<DistrictDto[]>([]);
  const [countryRegions, setCountryRegions] = useState<RegionDto[]>([]);
  const [countryCities, setCountryCities] = useState<CityDto[]>([]);
  const [countryHubs, setCountryHubs] = useState<LogisticsHubDto[]>([]);
  const [suggestions, setSuggestions] = useState<CustomLocationSuggestionDto[]>([]);
  const [cachedRegionsById, setCachedRegionsById] = useState<Record<string, RegionDto>>(
    {},
  );
  const [cachedCitiesById, setCachedCitiesById] = useState<Record<string, CityDto>>({});
  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLevelOverride, setDrawerLevelOverride] =
    useState<GeographyLevel | null>(null);
  const [editingItem, setEditingItem] = useState<AnyGeographyRow | null>(null);
  const [drawerDirty, setDrawerDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [drawerServerError, setDrawerServerError] = useState<string | null>(null);
  const [promotingSuggestion, setPromotingSuggestion] =
    useState<CustomLocationSuggestionDto | null>(null);
  const [resolutionModal, setResolutionModal] = useState<{
    mode: 'merge' | 'archive';
    suggestion: CustomLocationSuggestionDto;
  } | null>(null);
  const [pendingTabSwitch, setPendingTabSwitch] = useState<GeographyTabKey | null>(null);
  const [pendingCloseDrawer, setPendingCloseDrawer] = useState(false);
  const [confirmToggleRow, setConfirmToggleRow] = useState<AnyGeographyRow | null>(null);

  const effectiveDirectoryCountryId =
    directoryCountryId || selectedCountry?.countryId || countries[0]?.countryId || '';

  const currentLevel: GeographyLevel =
    directoryScope === 'cities-directory'
      ? 'cities'
      : directoryScope === 'hubs-directory'
        ? 'logistics-hubs'
        : selectedCity
          ? 'districts'
          : selectedRegion
            ? regionChildScope
            : selectedCountry
              ? 'regions'
              : 'countries';

  const translateError = useCallback(
    (err: unknown) => mapApiErrorMessage(err, t),
    [t],
  );

  const getRowName = useCallback(
    (row: AnyGeographyRow) => (isEn ? row.nameEn : row.nameAr),
    [isEn],
  );

  const cacheRegions = useCallback((list: RegionDto[]) => {
    if (list.length === 0) return;
    setCachedRegionsById((prev) => {
      const next = { ...prev };
      for (const r of list) next[r.regionId] = r;
      return next;
    });
  }, []);

  const cacheCities = useCallback((list: CityDto[]) => {
    if (list.length === 0) return;
    setCachedCitiesById((prev) => {
      const next = { ...prev };
      for (const c of list) next[c.cityId] = c;
      return next;
    });
  }, []);

  const hydrateSuggestionLookups = useCallback(
    async (suggestionList: CustomLocationSuggestionDto[]) => {
      const uniqueCountryIds = [...new Set(suggestionList.map((s) => s.countryId))];
      if (uniqueCountryIds.length > 0) {
        const regBatches = await Promise.all(
          uniqueCountryIds.map((cid) => geographyApi.listRegions(cid).catch(() => [])),
        );
        for (const batch of regBatches) cacheRegions(batch);
      }

      const uniqueRegionIdsWithCity = [
        ...new Set(
          suggestionList.filter((s) => s.parentCityId).map((s) => s.parentRegionId),
        ),
      ];
      if (uniqueRegionIdsWithCity.length > 0) {
        const cityBatches = await Promise.all(
          uniqueRegionIdsWithCity.map((rid) =>
            geographyApi.listCities(rid).catch(() => []),
          ),
        );
        for (const batch of cityBatches) cacheCities(batch);
      }
    },
    [cacheCities, cacheRegions],
  );

  const loadCountryDirectory = useCallback(
    async (countryId: string) => {
      if (!countryId) return;
      const [allRegs, allCities, allHubs] = await Promise.all([
        geographyApi.listRegions(countryId).catch(() => []),
        geographyApi.listCitiesByCountry(countryId).catch(() => []),
        geographyApi.listLogisticsHubsByCountry(countryId).catch(() => []),
      ]);
      setCountryRegions(allRegs);
      cacheRegions(allRegs);
      setCountryCities(allCities);
      cacheCities(allCities);
      setCountryHubs(allHubs);
    },
    [cacheCities, cacheRegions],
  );

  const reloadCurrentScope = useCallback(async () => {
    setLoading(true);
    try {
      const [ver, countryList, summaryData] = await Promise.all([
        geographyApi.getVersions(),
        geographyApi.listCountries(),
        geographyApi.getCoverageSummary().catch(() => null),
      ]);
      const suggestionList = await geographyApi.listCustomSuggestions().catch(() => []);

      setVersions(ver);
      setCountries(countryList);
      setCoverageSummary(summaryData);
      setSuggestions(suggestionList);
      void hydrateSuggestionLookups(suggestionList);

      const dirCountry =
        directoryCountryId || selectedCountry?.countryId || countryList[0]?.countryId || '';
      if (dirCountry) {
        await loadCountryDirectory(dirCountry);
      }

      if (selectedCity) {
        setDistricts(await geographyApi.listDistricts(selectedCity.cityId));
      } else if (selectedRegion) {
        const [cityList, hubList] = await Promise.all([
          geographyApi.listCities(selectedRegion.regionId),
          geographyApi.listLogisticsHubs(selectedRegion.regionId),
        ]);
        setCities(cityList);
        cacheCities(cityList);
        setLogisticsHubs(hubList);
      } else if (selectedCountry) {
        const regionList = await geographyApi.listRegions(
          selectedCountry.countryId,
          selectedParentL1Region
            ? { parentRegionId: selectedParentL1Region.regionId }
            : { adminLevel: 1 },
        );
        setRegions(regionList);
        cacheRegions(regionList);
      }
      setApiUnavailable(false);
    } catch (err) {
      if (err instanceof CatalogApiError && err.kind === 'apiUnavailable') {
        setApiUnavailable(true);
      } else {
        pushToast('error', translateError(err));
      }
    } finally {
      setLoading(false);
    }
  }, [
    cacheCities,
    cacheRegions,
    directoryCountryId,
    hydrateSuggestionLookups,
    loadCountryDirectory,
    pushToast,
    selectedCity,
    selectedCountry,
    selectedParentL1Region,
    selectedRegion,
    translateError,
  ]);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    void (async () => {
      try {
        const [ver, countryList, summaryData] = await Promise.all([
          geographyApi.getVersions(),
          geographyApi.listCountries(),
          geographyApi.getCoverageSummary().catch(() => null),
        ]);
        const suggestionList = await geographyApi.listCustomSuggestions().catch(() => []);
        if (!active) return;
        setVersions(ver);
        setCountries(countryList);
        setCoverageSummary(summaryData);
        setSuggestions(suggestionList);
        void hydrateSuggestionLookups(suggestionList);
        setApiUnavailable(false);
      } catch (err) {
        if (!active) return;
        if (err instanceof CatalogApiError && err.kind === 'apiUnavailable') {
          setApiUnavailable(true);
        } else {
          pushToast('error', translateError(err));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [enabled, hydrateSuggestionLookups, pushToast, translateError]);

  useEffect(() => {
    if (!enabled || !effectiveDirectoryCountryId) return undefined;
    let active = true;
    void (async () => {
      const [allRegs, allCities, allHubs] = await Promise.all([
        geographyApi.listRegions(effectiveDirectoryCountryId).catch(() => []),
        geographyApi.listCitiesByCountry(effectiveDirectoryCountryId).catch(() => []),
        geographyApi.listLogisticsHubsByCountry(effectiveDirectoryCountryId).catch(() => []),
      ]);
      if (!active) return;
      setCountryRegions(allRegs);
      cacheRegions(allRegs);
      setCountryCities(allCities);
      cacheCities(allCities);
      setCountryHubs(allHubs);
    })();
    return () => {
      active = false;
    };
  }, [cacheCities, cacheRegions, effectiveDirectoryCountryId, enabled]);

  const countriesById = useMemo(
    () => new Map(countries.map((c) => [c.countryId, c])),
    [countries],
  );
  const regionsById = useMemo(
    () => new Map(Object.entries(cachedRegionsById)),
    [cachedRegionsById],
  );
  const citiesById = useMemo(
    () => new Map(Object.entries(cachedCitiesById)),
    [cachedCitiesById],
  );

  const activeRows: AnyGeographyRow[] = useMemo(() => {
    if (directoryScope === 'cities-directory') {
      if (!directoryRegionFilterId) return countryCities;
      return countryCities.filter(
        (c) =>
          c.regionId === directoryRegionFilterId ||
          regionsById.get(c.regionId)?.parentRegionId === directoryRegionFilterId,
      );
    }
    if (directoryScope === 'hubs-directory') {
      if (!directoryRegionFilterId) return countryHubs;
      return countryHubs.filter(
        (h) =>
          h.regionId === directoryRegionFilterId ||
          regionsById.get(h.regionId)?.parentRegionId === directoryRegionFilterId,
      );
    }
    switch (currentLevel) {
      case 'countries':
        return countries;
      case 'regions':
        return regions;
      case 'cities':
        return cities;
      case 'logistics-hubs':
        return logisticsHubs;
      case 'districts':
        return districts;
    }
  }, [
    cities,
    countries,
    countryCities,
    countryHubs,
    currentLevel,
    directoryRegionFilterId,
    directoryScope,
    districts,
    logisticsHubs,
    regions,
    regionsById,
  ]);

  const filteredHierarchyRows = useMemo(
    () => filterHierarchyRows(activeRows, currentLevel, deferredSearch, filter),
    [activeRows, currentLevel, deferredSearch, filter],
  );

  const filteredSuggestions = useMemo(
    () =>
      filterSuggestionRows(
        suggestions,
        countriesById,
        regionsById,
        deferredSearch,
        filter,
      ),
    [countriesById, deferredSearch, filter, regionsById, suggestions],
  );

  const filterOptions = useMemo(
    () => buildGeographyFilterOptions(activeTab, currentLevel, activeRows, suggestions, t),
    [activeRows, activeTab, currentLevel, suggestions, t],
  );

  const loadRegionChildren = async (regionId: string) => {
    const [cityList, hubList] = await Promise.all([
      geographyApi.listCities(regionId),
      geographyApi.listLogisticsHubs(regionId),
    ]);
    setCities(cityList);
    cacheCities(cityList);
    setLogisticsHubs(hubList);
  };

  const {
    hasPendingUpdate: hasPendingSuggestionsUpdate,
    applyPendingUpdate: applyPendingSuggestionsUpdate,
  } = useAdminQueueLiveSync({
    topics: ['location_suggestions'],
    onRefresh: reloadCurrentScope,
    isEditing: drawerOpen || resolutionModal !== null || confirmToggleRow !== null,
    enabled: enabled && activeTab === 'promotions',
  });

  const navigateHierarchyTo = async (
    target: 'countries' | 'regionsL1' | 'regionsL2' | 'regionScope',
  ) => {
    setFilter('all');
    setSearchQuery('');

    if (target === 'countries') {
      setSelectedCountry(null);
      setSelectedParentL1Region(null);
      setSelectedRegion(null);
      setSelectedCity(null);
      return;
    }

    setLoading(true);
    try {
      if (target === 'regionsL1' && selectedCountry) {
        setSelectedParentL1Region(null);
        setSelectedRegion(null);
        setSelectedCity(null);
        const list = await geographyApi.listRegions(selectedCountry.countryId, {
          adminLevel: 1,
        });
        setRegions(list);
        cacheRegions(list);
      } else if (target === 'regionsL2' && selectedCountry && selectedParentL1Region) {
        setSelectedRegion(null);
        setSelectedCity(null);
        const list = await geographyApi.listRegions(selectedCountry.countryId, {
          parentRegionId: selectedParentL1Region.regionId,
        });
        setRegions(list);
        cacheRegions(list);
      } else if (target === 'regionScope' && selectedRegion) {
        setSelectedCity(null);
        await loadRegionChildren(selectedRegion.regionId);
      }
    } catch (err) {
      pushToast('error', translateError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleOpenSubRegions = async (l1Region: RegionDto) => {
    if (!selectedCountry) return;
    setFilter('all');
    setSearchQuery('');
    setSelectedParentL1Region(l1Region);
    setSelectedRegion(null);
    setSelectedCity(null);
    setLoading(true);
    try {
      const list = await geographyApi.listRegions(selectedCountry.countryId, {
        parentRegionId: l1Region.regionId,
      });
      setRegions(list);
      cacheRegions(list);
    } catch (err) {
      pushToast('error', translateError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDrillDown = async (row: AnyGeographyRow) => {
    setFilter('all');
    setSearchQuery('');
    setLoading(true);
    try {
      if (currentLevel === 'countries') {
        const country = row as CountryDto;
        setDirectoryScope('admin-tree');
        setDirectoryCountryId(country.countryId);
        setSelectedCountry(country);
        setSelectedParentL1Region(null);
        setSelectedRegion(null);
        setSelectedCity(null);
        const list = await geographyApi.listRegions(country.countryId, { adminLevel: 1 });
        setRegions(list);
        cacheRegions(list);
      } else if (currentLevel === 'regions') {
        const region = row as RegionDto;
        setSelectedRegion(region);
        setRegionChildScope('cities');
        setSelectedCity(null);
        await loadRegionChildren(region.regionId);
      } else if (currentLevel === 'cities') {
        const city = row as CityDto;
        if (directoryScope !== 'admin-tree') {
          setDirectoryScope('admin-tree');
          const parentReg = regionsById.get(city.regionId) ?? null;
          const parentCountry =
            countriesById.get(parentReg?.countryId ?? effectiveDirectoryCountryId) ?? null;
          if (parentCountry) setSelectedCountry(parentCountry);
          if (parentReg) {
            setSelectedParentL1Region(
              parentReg.parentRegionId ? (regionsById.get(parentReg.parentRegionId) ?? null) : null,
            );
            setSelectedRegion(parentReg);
          }
          setRegionChildScope('cities');
        }
        setSelectedCity(city);
        setDistricts(await geographyApi.listDistricts(city.cityId));
      }
    } catch (err) {
      pushToast('error', translateError(err));
    } finally {
      setLoading(false);
    }
  };

  const closeDrawerReset = () => {
    setDrawerDirty(false);
    setDrawerOpen(false);
    setDrawerLevelOverride(null);
    setEditingItem(null);
    setPromotingSuggestion(null);
    setDrawerServerError(null);
  };

  const applyTabChange = (next: GeographyTabKey) => {
    closeDrawerReset();
    setFilter('all');
    setSearchQuery('');
    navigate(TAB_PATH_MAP[next]);
  };

  const handleChangeDirectoryScope = (next: DirectoryScopeKey) => {
    setFilter('all');
    setSearchQuery('');
    setDirectoryScope(next);
    if (next !== 'admin-tree' && selectedCountry && !directoryCountryId) {
      setDirectoryCountryId(selectedCountry.countryId);
    }
  };

  const handleChangeDirectoryCountryId = (countryId: string) => {
    setFilter('all');
    setDirectoryCountryId(countryId);
    setDirectoryRegionFilterId('');
  };

  const openCountryCitiesScope = (countryId: string, nextFilter: GeoFilterKind = 'all') => {
    closeDrawerReset();
    setDirectoryCountryId(countryId);
    setDirectoryRegionFilterId('');
    setDirectoryScope('cities-directory');
    setSearchQuery('');
    setFilter(nextFilter);
    navigate(TAB_PATH_MAP.hierarchy);
  };

  const openCountryAdminTree = async (countryId: string) => {
    const target = countriesById.get(countryId);
    closeDrawerReset();
    setDirectoryScope('admin-tree');
    setDirectoryCountryId(countryId);
    setDirectoryRegionFilterId('');
    navigate(TAB_PATH_MAP.hierarchy);
    if (!target) return;
    setFilter('all');
    setSearchQuery('');
    setSelectedCountry(target);
    setSelectedParentL1Region(null);
    setSelectedRegion(null);
    setSelectedCity(null);
    setLoading(true);
    try {
      const list = await geographyApi.listRegions(target.countryId, { adminLevel: 1 });
      setRegions(list);
      cacheRegions(list);
    } catch (err) {
      pushToast('error', translateError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleTabClick = (next: GeographyTabKey) => {
    if (next === activeTab) return;
    if (drawerOpen && drawerDirty) {
      setPendingTabSwitch(next);
      return;
    }
    applyTabChange(next);
  };

  const handleRequestCloseDrawer = () => {
    if (drawerDirty) {
      setPendingCloseDrawer(true);
      return;
    }
    closeDrawerReset();
  };

  const handleOpenCreate = () => {
    closeDrawerReset();
    setDrawerOpen(true);
  };

  const handleOpenEdit = (row: AnyGeographyRow) => {
    closeDrawerReset();
    setEditingItem(row);
    setDrawerOpen(true);
  };

  const handlePromoteSuggestion = async (item: CustomLocationSuggestionDto) => {
    setPromotingSuggestion(item);
    setDrawerLevelOverride(
      item.targetLevel === 'City'
        ? 'cities'
        : item.targetLevel === 'LogisticsHub'
          ? 'logistics-hubs'
          : 'districts',
    );
    if (item.targetLevel === 'LogisticsHub') {
      const regionCities = await geographyApi
        .listCities(item.parentRegionId)
        .catch(() => []);
      cacheCities(regionCities);
    }
    setEditingItem(null);
    setDrawerServerError(null);
    setDrawerOpen(true);
  };

  const executeToggleActive = async (row: AnyGeographyRow) => {
    const id = getGeographyRowId(currentLevel, row);
    const nextActive = !row.isActive;
    try {
      await geographyApi.toggleActive(currentLevel, id, nextActive, row.rowVersion);
      pushToast(
        'success',
        t(
          nextActive
            ? 'geography:toasts.toggledActive'
            : 'geography:toasts.toggledInactive',
          { name: getRowName(row) },
        ),
      );
      setConfirmToggleRow(null);
      await reloadCurrentScope();
    } catch (err) {
      setConfirmToggleRow(null);
      pushToast('error', translateError(err));
    }
  };

  const handleRequestToggle = (row: AnyGeographyRow) => {
    if (row.isActive) {
      if (isGeographyRowProtected(currentLevel, row)) {
        pushToast('error', t('geography:validation.protectedOtherLocked'));
        return;
      }
      if (
        currentLevel === 'countries' &&
        countries.filter(
          (c) => c.countryId !== (row as CountryDto).countryId && c.isActive,
        ).length === 0
      ) {
        pushToast('error', t('geography:validation.lastCountryProtected'));
        return;
      }
      setConfirmToggleRow(row);
      return;
    }
    void executeToggleActive(row);
  };

  const handleVerifyRow = async (row: AnyGeographyRow) => {
    try {
      const id = getGeographyRowId(currentLevel, row);
      await geographyApi.verifyItem(currentLevel, id, 'Verified', null, row.rowVersion);
      pushToast('success', t('geography:toasts.updated', { name: getRowName(row) }));
      await reloadCurrentScope();
    } catch (err) {
      pushToast('error', translateError(err));
    }
  };

  const handleReorderIds = async (orderedIds: string[]) => {
    try {
      await geographyApi.reorder(currentLevel, orderedIds);
      pushToast('success', t('geography:toasts.reordered'));
      await reloadCurrentScope();
    } catch (err) {
      pushToast('error', translateError(err));
    }
  };

  const handleSubmitDrawer = async (result: GeographySubmitPayload) => {
    setSubmitting(true);
    setDrawerServerError(null);
    try {
      const label = isEn ? result.payload.nameEn : result.payload.nameAr;
      const outcome = await saveGeographyDrawerEntity({
        result,
        editingItem,
        promotingSuggestion,
      });
      const defaultMsg =
        outcome.action === 'promoted'
          ? t('geography:toasts.promoted', { name: label })
          : outcome.action === 'updated'
            ? t('geography:toasts.updated', { name: label })
            : t('geography:toasts.created', { name: label });
      pushToast('success', outcome.spatialWarning ?? defaultMsg);
      if (outcome.createdCountryId && result.level === 'countries') {
        try {
          const status = await queueCountryBoundaryReview(outcome.createdCountryId);
          pushToast(status === 'queued' ? 'info' : 'warning', t(status === 'queued'
            ? 'geography:drawer.countryBoundaryQueued' : 'geography:drawer.countryBoundarySourceMissing'), 7000);
        } catch {
          pushToast('warning', t('geography:drawer.countryBoundaryQueueFailed'), 7000);
        }
      }
      closeDrawerReset();
      await reloadCurrentScope();
    } catch (err) {
      setDrawerServerError(translateError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const syncVersion = versions[VERSION_KEY_FOR_LEVEL[currentLevel]];
  const syncVersionLabel =
    typeof syncVersion === 'number'
      ? `${t('geography:syncLabel')}: v${syncVersion}`
      : undefined;

  const drawerCountryId =
    promotingSuggestion?.countryId ??
    (directoryScope === 'admin-tree'
      ? (selectedCountry?.countryId ?? null)
      : (effectiveDirectoryCountryId || null));
  const drawerParentCountry = drawerCountryId
    ? (countriesById.get(drawerCountryId) ?? selectedCountry ?? null)
    : null;
  const drawerParentRegionId =
    promotingSuggestion?.parentRegionId ??
    (directoryScope === 'admin-tree'
      ? (selectedRegion?.regionId ?? null)
      : (directoryRegionFilterId || null));
  const drawerParentRegion = drawerParentRegionId
    ? (regionsById.get(drawerParentRegionId) ?? selectedRegion ?? null)
    : null;

  return {
    activeTab,
    directoryScope,
    handleChangeDirectoryScope,
    effectiveDirectoryCountryId,
    handleChangeDirectoryCountryId,
    directoryRegionFilterId,
    setDirectoryRegionFilterId,
    countryRegions,
    countryCities,
    countryHubs,
    drawerCountryId,
    drawerParentRegionId,
    drawerParentRegion,
    filter,
    setFilter,
    searchQuery,
    setSearchQuery,
    selectedCountry,
    selectedParentL1Region,
    selectedRegion,
    regionChildScope,
    setRegionChildScope,
    selectedCity,
    coverageSummary,
    countries,
    regions,
    cities,
    logisticsHubs,
    districts,
    suggestions,
    countriesById,
    regionsById,
    citiesById,
    cachedCitiesById,
    loading,
    apiUnavailable,
    currentLevel,
    effectiveDrawerLevel: drawerLevelOverride ?? currentLevel,
    syncVersionLabel,
    getRowName,
    translateError,
    toasts,
    pushToast,
    dismissToast,
    pauseToast,
    resumeToast,
    activeRows,
    filteredHierarchyRows,
    filteredSuggestions,
    filterOptions,
    totalActiveCountries: countries.filter((c) => c.isActive).length,
    totalRegions: countries.reduce((sum, c) => sum + c.regionsCount, 0),
    totalCities: countries.reduce((sum, c) => sum + c.activeCitiesCount, 0),
    hasActiveFilters: filter !== 'all' || searchQuery.trim() !== '',
    nextSortOrder:
      activeRows.length === 0 ? 1 : Math.max(...activeRows.map((r) => r.sortOrder)) + 1,
    deactivateCascadeCount: confirmToggleRow
      ? currentLevel === 'countries'
        ? (confirmToggleRow as CountryDto).activeCitiesCount
        : currentLevel === 'regions'
          ? (confirmToggleRow as RegionDto).activeCitiesCount
          : currentLevel === 'cities'
            ? (confirmToggleRow as CityDto).districtsCount
            : 0
      : 0,
    drawerOpen,
    editingItem,
    promotingSuggestion,
    submitting,
    drawerServerError,
    setDrawerDirty,
    resolutionModal,
    setResolutionModal,
    confirmToggleRow,
    setConfirmToggleRow,
    pendingTabSwitch,
    pendingCloseDrawer,
    setPendingTabSwitch,
    setPendingCloseDrawer,
    drawerParentCountry,
    drawerParentCity: promotingSuggestion?.parentCityId
      ? (citiesById.get(promotingSuggestion.parentCityId) ?? null)
      : selectedCity,
    reloadCurrentScope,
    hasPendingSuggestionsUpdate,
    applyPendingSuggestionsUpdate,
    navigateHierarchyTo,
    handleOpenSubRegions,
    handleDrillDown,
    applyTabChange,
    handleTabClick,
    handleRequestCloseDrawer,
    closeDrawerReset,
    handleOpenCreate,
    handleOpenEdit,
    openCountryCitiesScope,
    openCountryAdminTree,
    handlePromoteSuggestion,
    handleRequestToggle,
    executeToggleActive,
    handleVerifyRow,
    handleReorderIds,
    handleSubmitDrawer,
  };
}
