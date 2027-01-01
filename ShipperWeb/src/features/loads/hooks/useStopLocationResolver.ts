import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LocalDraftStopPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import {
  resolveGeographyPin,
  searchExternalPlaces,
} from '../api/publicCatalogsApi.ts';
import type {
  ExternalMapCandidate,
  PublicSpatialResolveDto,
  ShipperCatalogBundle,
  SyncCityItem,
  SyncLogisticsHubItem,
  SyncRegionItem,
} from '../types/loads.types.ts';
import { CLEAR_DISTRICT_SUGGESTION_PATCH } from '../utils/draftMappers.ts';

export interface CatalogCityMatch {
  city: SyncCityItem;
  regionName: string;
}

export interface CatalogHubMatch {
  hub: SyncLogisticsHubItem;
  regionName: string;
}

interface UseStopLocationResolverArgs {
  stop: LocalDraftStopPayload;
  catalogs: ShipperCatalogBundle | null;
  lang: 'ar' | 'en';
  readOnly: boolean;
  onChange: (nextStop: LocalDraftStopPayload) => void;
}

export function useStopLocationResolver({
  stop,
  catalogs,
  lang,
  readOnly,
  onChange,
}: UseStopLocationResolverArgs) {
  const [searchQuery, setSearchQuery] = useState('');
  const [externalResults, setExternalResults] = useState<ExternalMapCandidate[]>(
    [],
  );
  const [searchingExternal, setSearchingExternal] = useState(false);
  const [resolvingPin, setResolvingPin] = useState(false);
  const [resolvedInfo, setResolvedInfo] =
    useState<PublicSpatialResolveDto | null>(null);
  const [outsideWarning, setOutsideWarning] = useState(false);
  const [explicitCountryLocked, setExplicitCountryLocked] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const stopRef = useRef(stop);
  const autoLandmarkRef = useRef<string | null>(null);

  useEffect(() => {
    stopRef.current = stop;
  }, [stop]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      searchAbortRef.current?.abort();
    };
  }, []);

  const regionById = useMemo(() => {
    const map = new Map<string, SyncRegionItem>();
    for (const r of catalogs?.geography.regions ?? []) {
      map.set(r.regionId, r);
    }
    return map;
  }, [catalogs]);

  const selectedRegion = useMemo(
    () => (stop.regionId ? (regionById.get(stop.regionId) ?? null) : null),
    [regionById, stop.regionId],
  );

  const effectiveCountryId = useMemo(() => {
    if (selectedRegion) return selectedRegion.countryId;
    if (resolvedInfo?.country) return resolvedInfo.country.countryId;
    return catalogs?.geography.countries[0]?.countryId ?? '';
  }, [catalogs, resolvedInfo, selectedRegion]);

  const selectedCountry = useMemo(
    () =>
      catalogs?.geography.countries.find(
        (c) => c.countryId === effectiveCountryId,
      ) ?? null,
    [catalogs, effectiveCountryId],
  );

  const activeCatalogIso2Codes = useMemo(
    () =>
      (catalogs?.geography.countries ?? [])
        .map((c) => c.isoAlpha2)
        .filter((iso) => Boolean(iso && iso.length === 2)),
    [catalogs],
  );

  const catalogMatches = useMemo((): {
    cities: CatalogCityMatch[];
    hubs: CatalogHubMatch[];
  } => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2 || !catalogs) return { cities: [], hubs: [] };

    const getRegionName = (regionId: string) => {
      const reg = regionById.get(regionId);
      if (!reg) return '';
      return lang === 'en' ? reg.nameEn : reg.nameAr;
    };

    const matchesCountry = (regionId: string) => {
      if (!explicitCountryLocked || !effectiveCountryId) return true;
      const reg = regionById.get(regionId);
      return !reg || reg.countryId === effectiveCountryId;
    };

    const matchesText = (nameAr: string, nameEn: string, norm: string) =>
      nameAr.toLowerCase().includes(q) ||
      nameEn.toLowerCase().includes(q) ||
      norm.toLowerCase().includes(q);

    const scorePriority = (regionId: string) => {
      if (stop.regionId && regionId === stop.regionId) return 0;
      const reg = regionById.get(regionId);
      if (effectiveCountryId && reg?.countryId === effectiveCountryId) return 1;
      return 2;
    };

    const cities = catalogs.geography.cities
      .filter(
        (c) =>
          !c.isOtherOption &&
          matchesCountry(c.regionId) &&
          matchesText(c.nameAr, c.nameEn, c.normalizedSearchText),
      )
      .sort((a, b) => scorePriority(a.regionId) - scorePriority(b.regionId))
      .slice(0, 5)
      .map((city) => ({ city, regionName: getRegionName(city.regionId) }));

    const hubs = catalogs.geography.logisticsHubs
      .filter(
        (h) =>
          matchesCountry(h.regionId) &&
          matchesText(h.nameAr, h.nameEn, h.normalizedSearchText),
      )
      .sort((a, b) => scorePriority(a.regionId) - scorePriority(b.regionId))
      .slice(0, 5)
      .map((hub) => ({ hub, regionName: getRegionName(hub.regionId) }));

    return { cities, hubs };
  }, [
    catalogs,
    effectiveCountryId,
    explicitCountryLocked,
    lang,
    regionById,
    searchQuery,
    stop.regionId,
  ]);

  const markLandmarkManual = useCallback(() => {
    autoLandmarkRef.current = null;
  }, []);

  const handlePinPicked = useCallback(
    async (
      lat: number,
      lng: number,
      suggestedLandmark?: string,
      source: 'map' | 'external' = 'map',
    ) => {
      if (readOnly) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const currentLandmark = stopRef.current.locationLandmarkNotes ?? null;
      const isCurrentLandmarkAuto =
        Boolean(currentLandmark) && currentLandmark === autoLandmarkRef.current;

      // Never inject administrative region/district names as landmarks.
      // Only update automatically when the value was blank or previously auto-suggested.
      let nextLandmark = currentLandmark;
      if (source === 'external' && suggestedLandmark?.trim()) {
        if (!currentLandmark || isCurrentLandmarkAuto) {
          const clean = suggestedLandmark.trim();
          nextLandmark = clean;
          autoLandmarkRef.current = clean;
        }
      } else if (isCurrentLandmarkAuto) {
        nextLandmark = null;
        autoLandmarkRef.current = null;
      }

      const immediate: LocalDraftStopPayload = {
        ...stopRef.current,
        latitude: lat,
        longitude: lng,
        coordinatePrecision: 'ExactPin',
        locationLandmarkNotes: nextLandmark,
      };
      onChange(immediate);
      setResolvingPin(true);
      setOutsideWarning(false);

      try {
        const resolved = await resolveGeographyPin(lat, lng, controller.signal);
        if (controller.signal.aborted) return;
        setResolvedInfo(resolved);

        if (!resolved.matchedInCatalog || !resolved.primaryRegion) {
          setOutsideWarning(true);
          onChange({
            ...immediate,
            ...CLEAR_DISTRICT_SUGGESTION_PATCH,
            ...(immediate.customCityName
              ? {}
              : {
                  publicSuggestionLandmark: null,
                  publicSuggestionLatitude: null,
                  publicSuggestionLongitude: null,
                }),
            suggestPublicLocation: Boolean(
              immediate.customCityName && !immediate.citySuggestionSent,
            ),
            regionId: '',
            cityId: null,
            logisticsHubId: null,
          });
          return;
        }

        const resolvedRegionId =
          resolved.subRegion?.regionId ?? resolved.primaryRegion.regionId;
        const autoCityId =
          resolved.nearestCity && resolved.nearestCity.distanceKm <= 25
            ? resolved.nearestCity.cityId
            : null;
        const nextCityId = immediate.customCityName ? null : autoCityId;
        const parentChanged =
          resolvedRegionId !== immediate.regionId ||
          (!immediate.customCityName && nextCityId !== immediate.cityId);
        onChange({
          ...immediate,
          regionId: resolvedRegionId,
          cityId: nextCityId,
          ...(parentChanged
            ? {
                ...CLEAR_DISTRICT_SUGGESTION_PATCH,
                ...(immediate.customCityName
                  ? {}
                  : {
                      publicSuggestionLandmark: null,
                      publicSuggestionLatitude: null,
                      publicSuggestionLongitude: null,
                    }),
                suggestPublicLocation: Boolean(
                  immediate.customCityName && !immediate.citySuggestionSent,
                ),
              }
            : {}),
        });
      } catch {
        // Keep manual region fallback available if spatial resolve fails transiently.
      } finally {
        if (!controller.signal.aborted) {
          setResolvingPin(false);
        }
      }
    },
    [onChange, readOnly],
  );

  const handleSearchSubmit = useCallback(async () => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;

    const coordMatch = trimmed.match(
      /^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/,
    );
    if (coordMatch) {
      const lat = Number(coordMatch[1]);
      const lng = Number(coordMatch[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        setExternalResults([]);
        await handlePinPicked(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
        return;
      }
    }

    searchAbortRef.current?.abort();
    const searchController = new AbortController();
    searchAbortRef.current = searchController;

    setSearchingExternal(true);
    try {
      const countryScope =
        explicitCountryLocked && selectedCountry?.isoAlpha2
          ? selectedCountry.isoAlpha2
          : activeCatalogIso2Codes;
      const rows = await searchExternalPlaces(
        trimmed,
        lang,
        countryScope,
        searchController.signal,
      );
      if (searchController.signal.aborted) return;
      setExternalResults(rows);
    } finally {
      if (!searchController.signal.aborted) {
        setSearchingExternal(false);
      }
    }
  }, [
    activeCatalogIso2Codes,
    explicitCountryLocked,
    handlePinPicked,
    lang,
    searchQuery,
    selectedCountry?.isoAlpha2,
  ]);

  const applyCatalogCity = useCallback(
    (cityId: string) => {
      const city = catalogs?.geography.cities.find((c) => c.cityId === cityId);
      if (!city) return;
      const prev = stopRef.current;
      const parentChanged =
        prev.cityId !== city.cityId ||
        prev.regionId !== city.regionId ||
        Boolean(prev.customCityName);
      setOutsideWarning(false);
      setExternalResults([]);
      setSearchQuery('');
      onChange({
        ...prev,
        regionId: city.regionId,
        cityId: city.cityId,
        logisticsHubId: null,
        customCityName: null,
        citySuggestionLandmark: null,
        citySuggestionLatitude: null,
        citySuggestionLongitude: null,
        citySuggestionRequestId: null,
        citySuggestionSent: false,
        ...(parentChanged
          ? {
              ...CLEAR_DISTRICT_SUGGESTION_PATCH,
              publicSuggestionLandmark: null,
              publicSuggestionLatitude: null,
              publicSuggestionLongitude: null,
              suggestPublicLocation: false,
            }
          : {}),
        latitude: city.centerLatitude,
        longitude: city.centerLongitude,
        coordinatePrecision: 'CityCenterApprox',
      });
    },
    [catalogs, onChange],
  );

  const applyCatalogHub = useCallback(
    (hubId: string) => {
      const hub = catalogs?.geography.logisticsHubs.find((h) => h.hubId === hubId);
      if (!hub) return;
      const prev = stopRef.current;
      const parentChanged =
        prev.cityId !== hub.cityId ||
        prev.regionId !== hub.regionId ||
        Boolean(prev.customCityName);
      setOutsideWarning(false);
      setExternalResults([]);
      setSearchQuery('');
      onChange({
        ...prev,
        regionId: hub.regionId,
        cityId: hub.cityId,
        logisticsHubId: hub.hubId,
        customCityName: null,
        citySuggestionLandmark: null,
        citySuggestionLatitude: null,
        citySuggestionLongitude: null,
        citySuggestionRequestId: null,
        citySuggestionSent: false,
        ...(parentChanged
          ? {
              ...CLEAR_DISTRICT_SUGGESTION_PATCH,
              publicSuggestionLandmark: null,
              publicSuggestionLatitude: null,
              publicSuggestionLongitude: null,
              suggestPublicLocation: false,
            }
          : {}),
        latitude: hub.centerLatitude,
        longitude: hub.centerLongitude,
        coordinatePrecision: 'HubCenter',
      });
    },
    [catalogs, onChange],
  );

  return {
    searchQuery,
    setSearchQuery,
    externalResults,
    setExternalResults,
    searchingExternal,
    resolvingPin,
    resolvedInfo,
    outsideWarning,
    setOutsideWarning,
    selectedRegion,
    effectiveCountryId,
    selectedCountry,
    explicitCountryLocked,
    setExplicitCountryLocked,
    catalogMatches,
    markLandmarkManual,
    handlePinPicked,
    handleSearchSubmit,
    applyCatalogCity,
    applyCatalogHub,
  };
}
