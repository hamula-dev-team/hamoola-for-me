import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from 'react';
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
import { CatalogApiError } from '../../cargo-catalogs/api/cargoCatalogsApi.ts';
import { geographyApi } from '../api/geographyApi.ts';
import { CustomLocationSuggestionsTable } from '../components/CustomLocationSuggestionsTable.tsx';
import { GeofenceInspectorCard } from '../components/GeofenceInspectorCard.tsx';
import {
  GeographyFormDrawer,
  type GeographySubmitPayload,
} from '../components/GeographyFormDrawer.tsx';
import { GeographyHierarchyTable } from '../components/GeographyHierarchyTable.tsx';
import {
  type AnyGeographyRow,
  type CityDto,
  type CountryDto,
  type CustomLocationSuggestionDto,
  type DistrictDto,
  type GeographyLevel,
  type GeographyTabKey,
  type GeographyVersionsMap,
  type RegionDto,
  getGeographyRowId,
  isGeographyRowProtected,
} from '../types/geography.types.ts';

type GeoFilterKind =
  | 'all'
  | 'active'
  | 'inactive'
  | 'noActiveCities'
  | 'cityLevel'
  | 'districtLevel'
  | 'pending';

const VERSION_KEY_FOR_LEVEL: Record<
  GeographyLevel,
  keyof GeographyVersionsMap
> = {
  countries: 'COUNTRIES',
  regions: 'REGIONS',
  cities: 'CITIES',
  districts: 'DISTRICTS',
};

/**
 * Screen 1.1: Geography Catalog & Coverage Zones.
 * Supports 4-level hierarchical drilldown (Countries -> Regions -> Cities -> Districts),
 * Split-Pane GIS center/geofence inspector, and Custom Location (OTHER) Promotion Queue.
 */
export function GeographyCatalogPage() {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const isEn = i18n.language.startsWith('en');

  const [activeTab, setActiveTab] = useState<GeographyTabKey>('hierarchy');
  const [filter, setFilter] = useState<GeoFilterKind>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);

  const [selectedCountry, setSelectedCountry] = useState<CountryDto | null>(
    null,
  );
  const [selectedRegion, setSelectedRegion] = useState<RegionDto | null>(null);
  const [selectedCity, setSelectedCity] = useState<CityDto | null>(null);
  const [selectedInspectorId, setSelectedInspectorId] = useState<string | null>(
    null,
  );

  const [versions, setVersions] = useState<GeographyVersionsMap>({});
  const [countries, setCountries] = useState<CountryDto[]>([]);
  const [regions, setRegions] = useState<RegionDto[]>([]);
  const [cities, setCities] = useState<CityDto[]>([]);
  const [districts, setDistricts] = useState<DistrictDto[]>([]);
  const [suggestions, setSuggestions] = useState<
    CustomLocationSuggestionDto[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [apiUnavailable, setApiUnavailable] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerLevelOverride, setDrawerLevelOverride] =
    useState<GeographyLevel | null>(null);
  const [editingItem, setEditingItem] = useState<AnyGeographyRow | null>(null);
  const [drawerDirty, setDrawerDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savingInspector, setSavingInspector] = useState(false);
  const [drawerServerError, setDrawerServerError] = useState<string | null>(
    null,
  );
  const [promotingSuggestion, setPromotingSuggestion] =
    useState<CustomLocationSuggestionDto | null>(null);

  const [pendingTabSwitch, setPendingTabSwitch] =
    useState<GeographyTabKey | null>(null);
  const [pendingCloseDrawer, setPendingCloseDrawer] = useState(false);
  const [confirmToggleRow, setConfirmToggleRow] =
    useState<AnyGeographyRow | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const currentLevel: GeographyLevel = selectedCity
    ? 'districts'
    : selectedRegion
      ? 'cities'
      : selectedCountry
        ? 'regions'
        : 'countries';

  const effectiveDrawerLevel = drawerLevelOverride ?? currentLevel;

  const pushToast = useCallback(
    (tone: ToastItem['tone'], message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, tone, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    [],
  );

  const mapApiErrorMessage = useCallback(
    (err: unknown): string => {
      if (err instanceof CatalogApiError) {
        if (err.kind === 'apiUnavailable') {
          return t('common:errors.network.apiUnavailable');
        }
        if (err.kind === 'conflict') return t('common:errors.http.conflict');
        if (err.kind === 'forbidden') return t('common:errors.http.forbidden');
        if (err.kind === 'unauthorized') {
          return t('common:errors.http.unauthorized');
        }
        if (err.kind === 'validation' && err.message) return err.message;
        return t('common:errors.http.serverError');
      }
      return t('common:errors.unknown');
    },
    [t],
  );

  const reloadCurrentScope = useCallback(async () => {
    setLoading(true);
    try {
      const [ver, countryList, suggestionList] = await Promise.all([
        geographyApi.getVersions(),
        geographyApi.listCountries(),
        geographyApi.listCustomSuggestions(),
      ]);
      setVersions(ver);
      setCountries(countryList);
      setSuggestions(suggestionList);

      if (selectedCity) {
        setDistricts(await geographyApi.listDistricts(selectedCity.cityId));
      } else if (selectedRegion) {
        setCities(await geographyApi.listCities(selectedRegion.regionId));
      } else if (selectedCountry) {
        setRegions(await geographyApi.listRegions(selectedCountry.countryId));
      }
      setApiUnavailable(false);
    } catch (err) {
      if (err instanceof CatalogApiError && err.kind === 'apiUnavailable') {
        setApiUnavailable(true);
      } else {
        pushToast('error', mapApiErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, [
    mapApiErrorMessage,
    pushToast,
    selectedCity,
    selectedCountry,
    selectedRegion,
  ]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [ver, countryList, suggestionList] = await Promise.all([
          geographyApi.getVersions(),
          geographyApi.listCountries(),
          geographyApi.listCustomSuggestions(),
        ]);
        if (!active) return;
        setVersions(ver);
        setCountries(countryList);
        setSuggestions(suggestionList);
        setApiUnavailable(false);
      } catch (err) {
        if (!active) return;
        if (err instanceof CatalogApiError && err.kind === 'apiUnavailable') {
          setApiUnavailable(true);
        } else {
          pushToast('error', mapApiErrorMessage(err));
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [mapApiErrorMessage, pushToast]);

  const activeRows: AnyGeographyRow[] = useMemo(() => {
    switch (currentLevel) {
      case 'countries':
        return countries;
      case 'regions':
        return regions;
      case 'cities':
        return cities;
      case 'districts':
        return districts;
    }
  }, [cities, countries, currentLevel, districts, regions]);

  const filteredHierarchyRows = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return activeRows.filter((row) => {
      if (q) {
        const isoPart =
          currentLevel === 'countries'
            ? `${(row as CountryDto).isoAlpha2} ${(row as CountryDto).isoAlpha3} ${(row as CountryDto).dialCode}`
            : '';
        const hay = `${row.nameAr} ${row.nameEn} ${isoPart}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (filter === 'active') return row.isActive;
      if (filter === 'inactive') return !row.isActive;
      if (filter === 'noActiveCities') {
        if (currentLevel === 'countries') {
          return (row as CountryDto).activeCitiesCount === 0;
        }
        if (currentLevel === 'regions') {
          return (row as RegionDto).activeCitiesCount === 0;
        }
      }
      return true;
    });
  }, [activeRows, currentLevel, deferredSearch, filter]);

  const filteredSuggestions = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return suggestions
      .filter((item) => item.status === 'Pending')
      .filter((item) => {
        if (q) {
          const hay =
            `${item.enteredName} ${item.regionNameAr} ${item.regionNameEn} ${item.countryNameAr}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (filter === 'cityLevel') return item.targetLevel === 'City';
        if (filter === 'districtLevel') return item.targetLevel === 'District';
        return true;
      })
      .sort((a, b) => b.occurrenceCount - a.occurrenceCount);
  }, [deferredSearch, filter, suggestions]);

  const filterOptions: Array<FilterChipOption<GeoFilterKind>> = useMemo(() => {
    if (activeTab === 'promotions') {
      const pending = suggestions.filter((s) => s.status === 'Pending');
      return [
        {
          value: 'all',
          label: t('geography:filters.all'),
          count: pending.length,
        },
        {
          value: 'cityLevel',
          label: t('geography:filters.cityLevel'),
          count: pending.filter((s) => s.targetLevel === 'City').length,
        },
        {
          value: 'districtLevel',
          label: t('geography:filters.districtLevel'),
          count: pending.filter((s) => s.targetLevel === 'District').length,
        },
      ];
    }

    const base: Array<FilterChipOption<GeoFilterKind>> = [
      {
        value: 'all',
        label: t('geography:filters.all'),
        count: activeRows.length,
      },
      {
        value: 'active',
        label: t('geography:filters.active'),
        count: activeRows.filter((r) => r.isActive).length,
      },
      {
        value: 'inactive',
        label: t('geography:filters.inactive'),
        count: activeRows.filter((r) => !r.isActive).length,
      },
    ];

    if (currentLevel === 'countries' || currentLevel === 'regions') {
      const zeroCount = activeRows.filter((r) =>
        currentLevel === 'countries'
          ? (r as CountryDto).activeCitiesCount === 0
          : (r as RegionDto).activeCitiesCount === 0,
      ).length;
      base.push({
        value: 'noActiveCities',
        label: t('geography:filters.noActiveCities'),
        count: zeroCount,
      });
    }
    return base;
  }, [activeRows, activeTab, currentLevel, suggestions, t]);

  const syncVersion = versions[VERSION_KEY_FOR_LEVEL[currentLevel]];
  const syncVersionLabel =
    typeof syncVersion === 'number'
      ? `${t('geography:syncLabel')}: v${syncVersion}`
      : undefined;

  const getRowName = (row: AnyGeographyRow) =>
    isEn ? row.nameEn : row.nameAr;

  const navigateHierarchyTo = async (
    target: 'countries' | 'regions' | 'cities',
  ) => {
    setFilter('all');
    setSearchQuery('');
    setSelectedInspectorId(null);
    if (target === 'countries') {
      setSelectedCountry(null);
      setSelectedRegion(null);
      setSelectedCity(null);
      return;
    }
    if (target === 'regions' && selectedCountry) {
      setSelectedRegion(null);
      setSelectedCity(null);
      setLoading(true);
      try {
        setRegions(await geographyApi.listRegions(selectedCountry.countryId));
      } catch (err) {
        pushToast('error', mapApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
      return;
    }
    if (target === 'cities' && selectedRegion) {
      setSelectedCity(null);
      setLoading(true);
      try {
        setCities(await geographyApi.listCities(selectedRegion.regionId));
      } catch (err) {
        pushToast('error', mapApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
  };

  const handleDrillDown = async (row: AnyGeographyRow) => {
    setFilter('all');
    setSearchQuery('');
    setSelectedInspectorId(null);
    if (currentLevel === 'countries') {
      const country = row as CountryDto;
      setSelectedCountry(country);
      setSelectedRegion(null);
      setSelectedCity(null);
      setLoading(true);
      try {
        setRegions(await geographyApi.listRegions(country.countryId));
      } catch (err) {
        pushToast('error', mapApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
      return;
    }
    if (currentLevel === 'regions') {
      const region = row as RegionDto;
      setSelectedRegion(region);
      setSelectedCity(null);
      setLoading(true);
      try {
        setCities(await geographyApi.listCities(region.regionId));
      } catch (err) {
        pushToast('error', mapApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
      return;
    }
    if (currentLevel === 'cities') {
      const city = row as CityDto;
      setSelectedCity(city);
      setLoading(true);
      try {
        setDistricts(await geographyApi.listDistricts(city.cityId));
      } catch (err) {
        pushToast('error', mapApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
  };

  const applyTabChange = (next: GeographyTabKey) => {
    setDrawerOpen(false);
    setDrawerLevelOverride(null);
    setEditingItem(null);
    setPromotingSuggestion(null);
    setDrawerDirty(false);
    setDrawerServerError(null);
    setFilter('all');
    setSearchQuery('');
    setActiveTab(next);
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
    setDrawerOpen(false);
    setDrawerLevelOverride(null);
    setEditingItem(null);
    setPromotingSuggestion(null);
    setDrawerServerError(null);
  };

  const handleOpenCreate = () => {
    setDrawerLevelOverride(null);
    setEditingItem(null);
    setPromotingSuggestion(null);
    setDrawerServerError(null);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (row: AnyGeographyRow) => {
    setDrawerLevelOverride(null);
    setEditingItem(row);
    setPromotingSuggestion(null);
    setDrawerServerError(null);
    setDrawerOpen(true);
  };

  const handlePromoteSuggestion = (item: CustomLocationSuggestionDto) => {
    setPromotingSuggestion(item);
    setDrawerLevelOverride(
      item.targetLevel === 'City' ? 'cities' : 'districts',
    );
    setEditingItem(null);
    setDrawerServerError(null);
    setDrawerOpen(true);
  };

  const handleArchiveSuggestion = async (item: CustomLocationSuggestionDto) => {
    try {
      await geographyApi.archiveSuggestion(item.suggestionId);
      pushToast('success', t('geography:toasts.archived'));
      await reloadCurrentScope();
    } catch (err) {
      pushToast('error', mapApiErrorMessage(err));
    }
  };

  const handleRequestToggle = (row: AnyGeographyRow) => {
    if (row.isActive) {
      if (isGeographyRowProtected(currentLevel, row)) {
        pushToast('error', t('geography:validation.protectedOtherLocked'));
        return;
      }
      if (currentLevel === 'countries') {
        const remainingActive = countries.filter(
          (c) =>
            c.countryId !== (row as CountryDto).countryId && c.isActive,
        );
        if (remainingActive.length === 0) {
          pushToast('error', t('geography:validation.lastCountryProtected'));
          return;
        }
      }
      setConfirmToggleRow(row);
      return;
    }
    void executeToggleActive(row);
  };

  const executeToggleActive = async (row: AnyGeographyRow) => {
    const id = getGeographyRowId(currentLevel, row);
    const nextActive = !row.isActive;
    try {
      await geographyApi.toggleActive(currentLevel, id, nextActive, row.xmin);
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
      pushToast('error', mapApiErrorMessage(err));
    }
  };

  const handleReorderIds = async (orderedIds: string[]) => {
    try {
      await geographyApi.reorder(currentLevel, orderedIds);
      pushToast('success', t('geography:toasts.reordered'));
      await reloadCurrentScope();
    } catch (err) {
      pushToast('error', mapApiErrorMessage(err));
    }
  };

  const handleSubmitDrawer = async (result: GeographySubmitPayload) => {
    setSubmitting(true);
    setDrawerServerError(null);
    try {
      const label = isEn ? result.payload.nameEn : result.payload.nameAr;
      if (result.level === 'countries') {
        if (editingItem) {
          await geographyApi.updateCountry(
            (editingItem as CountryDto).countryId,
            result.payload,
            editingItem.xmin,
          );
        } else {
          await geographyApi.createCountry(result.payload);
        }
      } else if (result.level === 'regions') {
        if (editingItem) {
          await geographyApi.updateRegion(
            (editingItem as RegionDto).regionId,
            result.payload,
            editingItem.xmin,
          );
        } else {
          await geographyApi.createRegion(result.payload);
        }
      } else if (result.level === 'cities') {
        if (editingItem) {
          await geographyApi.updateCity(
            (editingItem as CityDto).cityId,
            result.payload,
            editingItem.xmin,
          );
        } else {
          await geographyApi.createCity(result.payload);
        }
      } else if (editingItem) {
        await geographyApi.updateDistrict(
          (editingItem as DistrictDto).districtId,
          result.payload,
          editingItem.xmin,
        );
      } else {
        await geographyApi.createDistrict(result.payload);
      }

      if (promotingSuggestion) {
        await geographyApi.archiveSuggestion(promotingSuggestion.suggestionId);
        pushToast('success', t('geography:toasts.promoted', { name: label }));
      } else {
        pushToast(
          'success',
          t(editingItem ? 'geography:toasts.updated' : 'geography:toasts.created', {
            name: label,
          }),
        );
      }

      setDrawerDirty(false);
      setDrawerOpen(false);
      setDrawerLevelOverride(null);
      setEditingItem(null);
      setPromotingSuggestion(null);
      await reloadCurrentScope();
    } catch (err) {
      setDrawerServerError(mapApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const selectedInspectorCity: CityDto | null = useMemo(() => {
    if (currentLevel !== 'cities') return null;
    if (selectedInspectorId) {
      return (
        cities.find((c) => c.cityId === selectedInspectorId && !c.isOtherOption) ??
        null
      );
    }
    return cities.find((c) => !c.isOtherOption) ?? null;
  }, [cities, currentLevel, selectedInspectorId]);

  const selectedInspectorDistrict: DistrictDto | null = useMemo(() => {
    if (currentLevel !== 'districts') return null;
    if (selectedInspectorId) {
      return (
        districts.find(
          (d) => d.districtId === selectedInspectorId && !d.isOtherOption,
        ) ?? null
      );
    }
    return districts.find((d) => !d.isOtherOption) ?? null;
  }, [currentLevel, districts, selectedInspectorId]);

  const handleSaveInspectorCoords = async ({
    lat,
    lng,
    radiusKm,
  }: {
    lat: number;
    lng: number;
    radiusKm: number;
  }) => {
    setSavingInspector(true);
    try {
      if (currentLevel === 'cities' && selectedInspectorCity) {
        await geographyApi.updateCity(
          selectedInspectorCity.cityId,
          {
            regionId: selectedInspectorCity.regionId,
            nameAr: selectedInspectorCity.nameAr,
            nameEn: selectedInspectorCity.nameEn,
            centerLatitude: String(lat),
            centerLongitude: String(lng),
            geofenceRadiusKm: String(radiusKm),
            sortOrder: selectedInspectorCity.sortOrder,
          },
          selectedInspectorCity.xmin,
        );
      } else if (currentLevel === 'districts' && selectedInspectorDistrict) {
        await geographyApi.updateDistrict(
          selectedInspectorDistrict.districtId,
          {
            cityId: selectedInspectorDistrict.cityId,
            nameAr: selectedInspectorDistrict.nameAr,
            nameEn: selectedInspectorDistrict.nameEn,
            centerLatitude: String(lat),
            centerLongitude: String(lng),
            geofenceRadiusKm: String(radiusKm),
            sortOrder: selectedInspectorDistrict.sortOrder,
          },
          selectedInspectorDistrict.xmin,
        );
      }
      pushToast('success', t('geography:toasts.coordsSaved'));
      await reloadCurrentScope();
    } catch (err) {
      pushToast('error', mapApiErrorMessage(err));
    } finally {
      setSavingInspector(false);
    }
  };

  const pendingSuggestions = suggestions.filter((s) => s.status === 'Pending');
  const topRepeated =
    pendingSuggestions.length > 0
      ? [...pendingSuggestions].sort(
          (a, b) => b.occurrenceCount - a.occurrenceCount,
        )[0]
      : null;

  const totalActiveCountries = countries.filter((c) => c.isActive).length;
  const totalRegions = countries.reduce((sum, c) => sum + c.regionsCount, 0);
  const totalCities = countries.reduce(
    (sum, c) => sum + c.activeCitiesCount,
    0,
  );

  const isSplitPane =
    activeTab === 'hierarchy' &&
    (currentLevel === 'cities' || currentLevel === 'districts');

  const hasActiveFilters = filter !== 'all' || searchQuery.trim() !== '';

  const nextSortOrder =
    activeRows.length === 0
      ? 1
      : Math.max(...activeRows.map((r) => r.sortOrder)) + 1;

  const deactivateCascadeCount = confirmToggleRow
    ? currentLevel === 'countries'
      ? (confirmToggleRow as CountryDto).activeCitiesCount
      : currentLevel === 'regions'
        ? (confirmToggleRow as RegionDto).activeCitiesCount
        : currentLevel === 'cities'
          ? (confirmToggleRow as CityDto).districtsCount
          : 0
    : 0;

  return (
    <AdminShell
      breadcrumb={[t('geography:breadcrumbSection'), t('geography:pageTitle')]}
      allowedRoles={['SuperAdmin', 'Admin']}
      syncVersionLabel={syncVersionLabel}
    >
      <div className="space-y-5">
        {/* Page Header + Primary CTA */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[24px] font-bold tracking-tight text-ink sm:text-[26px]">
            {t('geography:pageTitle')}
          </h1>

          {activeTab === 'hierarchy' ? (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-primary px-4 text-[14px] font-bold text-on-accent transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <AppIcon name="plus" size="sm" />
              <span>{t(`geography:addButtons.${currentLevel}`)}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void reloadCurrentScope()}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-line bg-surface px-4 text-[14px] font-bold text-ink transition-colors hover:border-primary hover:text-primary-text"
            >
              <AppIcon name="refresh" size="sm" />
              <span>{t('common:actions.refresh')}</span>
            </button>
          )}
        </div>

        {/* 2 Underline Tabs (Flush Start-Aligned) */}
        <div className="border-b border-line-subtle">
          <nav
            role="tablist"
            aria-label={t('geography:pageTitle')}
            className="-mb-px flex flex-wrap gap-6"
          >
            {(['hierarchy', 'promotions'] as GeographyTabKey[]).map((key) => {
              const isSelected = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleTabClick(key)}
                  className={`min-h-[44px] cursor-pointer border-b-2 px-1 py-2.5 text-[14.5px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    isSelected
                      ? 'border-primary text-primary-text'
                      : 'border-transparent text-ink-muted hover:border-line hover:text-ink'
                  }`}
                >
                  {t(`geography:tabs.${key}`)}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Interactive Drilldown Breadcrumb when inside Regions / Cities / Districts */}
        {activeTab === 'hierarchy' && currentLevel !== 'countries' && (
          <nav
            aria-label={t('common:shell.breadcrumbAriaLabel')}
            className="flex flex-wrap items-center gap-2 rounded-[12px] border border-line-subtle bg-surface px-4 py-2.5 text-[13.5px]"
          >
            <button
              type="button"
              onClick={() => void navigateHierarchyTo('countries')}
              className="cursor-pointer font-semibold text-primary-text hover:underline"
            >
              {t('geography:rootBreadcrumb')}
            </button>

            {selectedCountry && (
              <>
                <AppIcon
                  name="chevronRight"
                  size="xs"
                  flipInRtl
                  className="text-ink-faint"
                />
                {selectedRegion ? (
                  <button
                    type="button"
                    onClick={() => void navigateHierarchyTo('regions')}
                    className="cursor-pointer font-semibold text-primary-text hover:underline"
                  >
                    {getRowName(selectedCountry)}
                  </button>
                ) : (
                  <span className="font-bold text-ink">
                    {getRowName(selectedCountry)}
                  </span>
                )}
              </>
            )}

            {selectedRegion && (
              <>
                <AppIcon
                  name="chevronRight"
                  size="xs"
                  flipInRtl
                  className="text-ink-faint"
                />
                {selectedCity ? (
                  <button
                    type="button"
                    onClick={() => void navigateHierarchyTo('cities')}
                    className="cursor-pointer font-semibold text-primary-text hover:underline"
                  >
                    {getRowName(selectedRegion)}
                  </button>
                ) : (
                  <span className="font-bold text-ink">
                    {getRowName(selectedRegion)}
                  </span>
                )}
              </>
            )}

            {selectedCity && (
              <>
                <AppIcon
                  name="chevronRight"
                  size="xs"
                  flipInRtl
                  className="text-ink-faint"
                />
                <span className="font-bold text-ink">
                  {getRowName(selectedCity)}
                </span>
              </>
            )}
          </nav>
        )}

        {/* 4 Interactive KPI Summary Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {activeTab === 'hierarchy' ? (
            <>
              <KpiCard
                label={t('geography:kpi.activeCountries')}
                value={totalActiveCountries}
                subtitle={t('geography:kpi.activeCountriesSub')}
                icon="mapPin"
                tone="indigo"
                loading={loading}
                onClick={() => void navigateHierarchyTo('countries')}
              />
              <KpiCard
                label={t('geography:kpi.regionsCount')}
                value={selectedCountry ? regions.length : totalRegions}
                subtitle={t('geography:kpi.regionsCountSub')}
                icon="layers"
                loading={loading}
              />
              <KpiCard
                label={t('geography:kpi.citiesCount')}
                value={selectedRegion ? cities.length : totalCities}
                subtitle={t('geography:kpi.citiesCountSub')}
                icon="check"
                tone="emerald"
                loading={loading}
              />
              <KpiCard
                label={t('geography:kpi.pendingPromotions')}
                value={pendingSuggestions.length}
                subtitle={t('geography:kpi.pendingPromotionsSub')}
                icon="alertTriangle"
                tone="amber"
                loading={loading}
                onClick={() => handleTabClick('promotions')}
              />
            </>
          ) : (
            <>
              <KpiCard
                label={t('geography:kpi.pendingPromotions')}
                value={pendingSuggestions.length}
                subtitle={t('geography:kpi.pendingPromotionsSub')}
                icon="alertTriangle"
                tone="amber"
                loading={loading}
              />
              <KpiCard
                label={t('geography:kpi.promotionsTopRepeated')}
                value={topRepeated ? topRepeated.occurrenceCount : 0}
                subtitle={topRepeated ? topRepeated.enteredName : undefined}
                icon="mapPin"
                tone="indigo"
                loading={loading}
              />
              <KpiCard
                label={t('geography:kpi.promotionsPromoted')}
                value={
                  suggestions.filter((s) => s.status === 'Promoted').length
                }
                icon="check"
                tone="emerald"
                loading={loading}
              />
              <KpiCard
                label={t('geography:kpi.promotionsArchived')}
                value={
                  suggestions.filter((s) => s.status === 'Archived').length
                }
                icon="packageBox"
                loading={loading}
              />
            </>
          )}
        </section>

        {/* Filter Chips + Search Bar */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <FilterChips
            options={filterOptions}
            value={filter}
            onChange={setFilter}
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
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('geography:filters.searchPlaceholder')}
              className="min-h-[42px] w-full rounded-[12px] border border-line bg-surface ps-10 pe-3.5 text-[13.5px] font-medium text-ink outline-none placeholder:text-ink-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>
        </div>

        {/* Main Content: Full-Width Table OR Split-Pane with Map Geofence Inspector */}
        {activeTab === 'promotions' ? (
          <CustomLocationSuggestionsTable
            rows={filteredSuggestions}
            loading={loading}
            hasActiveFilters={hasActiveFilters}
            onPromote={handlePromoteSuggestion}
            onArchive={(item) => void handleArchiveSuggestion(item)}
            onResetFilters={() => {
              setFilter('all');
              setSearchQuery('');
            }}
          />
        ) : isSplitPane ? (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <GeographyHierarchyTable
                level={currentLevel}
                rows={filteredHierarchyRows}
                totalCount={activeRows.length}
                selectedId={
                  currentLevel === 'cities'
                    ? (selectedInspectorCity?.cityId ?? null)
                    : (selectedInspectorDistrict?.districtId ?? null)
                }
                loading={loading}
                apiUnavailable={apiUnavailable}
                hasActiveFilters={hasActiveFilters}
                canDragReorder={!hasActiveFilters}
                onSelectRow={(row) =>
                  setSelectedInspectorId(getGeographyRowId(currentLevel, row))
                }
                onDrillDown={(row) => void handleDrillDown(row)}
                onEdit={handleOpenEdit}
                onRequestToggle={handleRequestToggle}
                onReorderIds={(ids) => void handleReorderIds(ids)}
                onAddNew={handleOpenCreate}
                onResetFilters={() => {
                  setFilter('all');
                  setSearchQuery('');
                }}
                onRetryFetch={() => void reloadCurrentScope()}
              />
            </div>

            <div className="xl:col-span-5">
              <GeofenceInspectorCard
                level={currentLevel as 'cities' | 'districts'}
                selectedCity={selectedInspectorCity}
                selectedDistrict={selectedInspectorDistrict}
                parentCity={selectedCity}
                saving={savingInspector}
                onSaveCoords={handleSaveInspectorCoords}
              />
            </div>
          </div>
        ) : (
          <GeographyHierarchyTable
            level={currentLevel}
            rows={filteredHierarchyRows}
            totalCount={activeRows.length}
            selectedId={null}
            loading={loading}
            apiUnavailable={apiUnavailable}
            hasActiveFilters={hasActiveFilters}
            canDragReorder={!hasActiveFilters}
            onSelectRow={() => undefined}
            onDrillDown={(row) => void handleDrillDown(row)}
            onEdit={handleOpenEdit}
            onRequestToggle={handleRequestToggle}
            onReorderIds={(ids) => void handleReorderIds(ids)}
            onAddNew={handleOpenCreate}
            onResetFilters={() => {
              setFilter('all');
              setSearchQuery('');
            }}
            onRetryFetch={() => void reloadCurrentScope()}
          />
        )}
      </div>

      {/* Create / Edit / Promote Drawer */}
      <GeographyFormDrawer
        open={drawerOpen}
        level={effectiveDrawerLevel}
        editingItem={editingItem}
        parentCountryId={
          promotingSuggestion?.countryId ?? selectedCountry?.countryId ?? null
        }
        parentRegionId={
          promotingSuggestion?.regionId ?? selectedRegion?.regionId ?? null
        }
        parentCity={selectedCity}
        prefillName={promotingSuggestion?.enteredName ?? null}
        nextSortOrder={nextSortOrder}
        submitting={submitting}
        serverError={drawerServerError}
        onDirtyChange={setDrawerDirty}
        onClose={handleRequestCloseDrawer}
        onSubmit={handleSubmitDrawer}
      />

      {/* Deactivation Confirmation Dialog */}
      <ConfirmDialog
        open={confirmToggleRow !== null}
        tone="warning"
        title={t('geography:confirm.deactivateTitle')}
        description={
          deactivateCascadeCount > 0
            ? t('geography:confirm.deactivateCascade', {
                name: confirmToggleRow ? getRowName(confirmToggleRow) : '',
                count: deactivateCascadeCount,
              })
            : t('geography:confirm.deactivateGeneric', {
                name: confirmToggleRow ? getRowName(confirmToggleRow) : '',
              })
        }
        confirmLabel={t('common:actions.deactivate')}
        cancelLabel={t('common:actions.cancel')}
        onCancel={() => setConfirmToggleRow(null)}
        onConfirm={() => {
          if (confirmToggleRow) void executeToggleActive(confirmToggleRow);
        }}
      />

      {/* Unsaved Changes Confirmation Dialog */}
      <ConfirmDialog
        open={pendingTabSwitch !== null || pendingCloseDrawer}
        tone="warning"
        title={t('geography:confirm.unsavedTitle')}
        description={t('geography:confirm.unsavedDescription')}
        confirmLabel={t('common:actions.discard')}
        cancelLabel={t('common:actions.keepEditing')}
        onCancel={() => {
          setPendingTabSwitch(null);
          setPendingCloseDrawer(false);
        }}
        onConfirm={() => {
          if (pendingTabSwitch) {
            const target = pendingTabSwitch;
            setPendingTabSwitch(null);
            applyTabChange(target);
            return;
          }
          setPendingCloseDrawer(false);
          setDrawerDirty(false);
          setDrawerOpen(false);
          setDrawerLevelOverride(null);
          setEditingItem(null);
          setPromotingSuggestion(null);
          setDrawerServerError(null);
        }}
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
