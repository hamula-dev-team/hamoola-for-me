import { type KeyboardEvent as ReactKeyboardEvent, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import {
  isEditableTarget,
  matchesShortcut,
} from '../../../shared/keyboard/keyboardUtils.ts';
import { useEscapeLayer } from '../../../shared/keyboard/useEscapeLayer.ts';
import type { LocalDraftStopPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type { SavedLocationDto } from '../../saved-locations/types/savedLocations.types.ts';
import { useStopLocationResolver } from '../hooks/useStopLocationResolver.ts';
import type { ShipperMapStyleMode } from '../services/shipperMapStyleService.ts';
import type { ShipperCatalogBundle } from '../types/loads.types.ts';
import { formatHubKindLabel } from '../utils/draftFormatting.ts';
import { findMatchingSavedLocation } from '../utils/savedLocationMatching.ts';
import { FullscreenStopMapModal } from './FullscreenStopMapModal.tsx';
import { StopLocationFields } from './StopLocationFields.tsx';
import {
  type PublicAnchorPreview,
  StopPinMapCanvas,
} from './StopPinMapCanvas.tsx';

export interface DraftStopEditorCardProps {
  index: number;
  stop: LocalDraftStopPayload;
  catalogs: ShipperCatalogBundle | null;
  savedLocations?: SavedLocationDto[];
  readOnly: boolean;
  canRemove: boolean;
  onChange: (nextStop: LocalDraftStopPayload) => void;
  onRemove?: () => void;
  onPickSavedLocation?: (saved: SavedLocationDto) => void;
  onQuickSaveLocation?: (label: string, stop: LocalDraftStopPayload) => Promise<void>;
}

export function DraftStopEditorCard({
  index,
  stop,
  catalogs,
  savedLocations = [],
  readOnly,
  canRemove,
  onChange,
  onRemove,
  onPickSavedLocation,
  onQuickSaveLocation,
}: DraftStopEditorCardProps) {
  const { i18n, t } = useTranslation(['loads', 'savedLocations', 'common']);
  const lang = i18n.language === 'en' ? 'en' : 'ar';
  const uid = useId();
  const [savePromptOpen, setSavePromptOpen] = useState(false);
  const [saveLabel, setSaveLabel] = useState('');
  const [savingFacility, setSavingFacility] = useState(false);

  const [mapStyleMode, setMapStyleMode] =
    useState<ShipperMapStyleMode>('streets');
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [showCustomCity, setShowCustomCity] = useState(
    Boolean(stop.customCityName),
  );
  const [showAdminFields, setShowAdminFields] = useState(
    Boolean(!stop.latitude && !stop.longitude && stop.regionId),
  );
  const [showExtraDetails, setShowExtraDetails] = useState(
    Boolean(stop.addressLine || stop.contactName || stop.contactPhone),
  );

  const resolver = useStopLocationResolver({
    stop,
    catalogs,
    lang,
    readOnly,
    onChange,
  });

  const hasDropdownMatches =
    resolver.catalogMatches.hubs.length > 0 ||
    resolver.catalogMatches.cities.length > 0 ||
    resolver.externalResults.length > 0;

  const dismissSearchMatches = () => {
    resolver.setExternalResults([]);
    resolver.setSearchQuery('');
  };

  useEscapeLayer({
    active: !fullscreenOpen && !readOnly && hasDropdownMatches,
    onDismiss: dismissSearchMatches,
  });

  const handleInlineMapKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (isEditableTarget(event.target)) return;
    if (matchesShortcut(event.nativeEvent, { code: 'KeyF' })) {
      event.preventDefault();
      setFullscreenOpen(true);
      return;
    }
    if (matchesShortcut(event.nativeEvent, { code: 'KeyM' })) {
      event.preventDefault();
      setMapStyleMode((prev) => (prev === 'streets' ? 'satellite' : 'streets'));
    }
  };

  const handleLocateMe = () => {
    if (readOnly || typeof navigator === 'undefined' || !navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        void resolver.handlePinPicked(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6)),
        );
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const l1Regions = useMemo(
    () =>
      (catalogs?.geography.regions ?? []).filter(
        (r) =>
          r.countryId === resolver.effectiveCountryId && r.adminLevel === 1,
      ),
    [catalogs, resolver.effectiveCountryId],
  );

  const currentL1RegionId = useMemo(() => {
    if (!resolver.selectedRegion) return '';
    return resolver.selectedRegion.adminLevel === 1
      ? resolver.selectedRegion.regionId
      : (resolver.selectedRegion.parentRegionId ?? '');
  }, [resolver.selectedRegion]);

  const l2Regions = useMemo(
    () =>
      (catalogs?.geography.regions ?? []).filter(
        (r) =>
          r.countryId === resolver.effectiveCountryId &&
          r.adminLevel === 2 &&
          r.parentRegionId === currentL1RegionId,
      ),
    [catalogs, currentL1RegionId, resolver.effectiveCountryId],
  );

  const scopedRegionIds = useMemo(() => {
    if (!currentL1RegionId) return new Set<string>();
    const ids = new Set<string>([currentL1RegionId]);
    for (const sub of l2Regions) ids.add(sub.regionId);
    if (stop.regionId) ids.add(stop.regionId);
    return ids;
  }, [currentL1RegionId, l2Regions, stop.regionId]);

  const availableCities = useMemo(
    () =>
      (catalogs?.geography.cities ?? []).filter(
        (c) => !c.isOtherOption && scopedRegionIds.has(c.regionId),
      ),
    [catalogs, scopedRegionIds],
  );

  const availableHubs = useMemo(
    () =>
      (catalogs?.geography.logisticsHubs ?? []).filter((h) =>
        scopedRegionIds.has(h.regionId),
      ),
    [catalogs, scopedRegionIds],
  );

  const matchingSavedLocations = useMemo(
    () =>
      savedLocations.filter(
        (loc) =>
          loc.locationRole === 'Both' || loc.locationRole === stop.locationType,
      ),
    [savedLocations, stop.locationType],
  );

  const matchedSavedLocation = useMemo(
    () => findMatchingSavedLocation(stop, savedLocations),
    [savedLocations, stop],
  );

  const handleApplySavedLocation = (savedId: string) => {
    const picked = matchingSavedLocations.find((x) => x.savedLocationId === savedId);
    if (!picked) return;
    setSavePromptOpen(false);
    const mergedLandmark = [picked.locationLandmarkNotes, picked.gateInstructions]
      .filter(Boolean)
      .join(' • ') || null;
    onChange({
      ...stop,
      regionId: picked.regionId ?? stop.regionId,
      cityId: picked.cityId,
      logisticsHubId: picked.logisticsHubId,
      logisticsHubAccessPointId: picked.logisticsHubAccessPointId,
      districtId: picked.districtId,
      customCityName: picked.customCityName,
      customDistrictName: picked.customDistrictName,
      latitude: picked.latitude,
      longitude: picked.longitude,
      coordinatePrecision:
        picked.coordinatePrecision === 'CityCenterApprox' ||
        picked.coordinatePrecision === 'HubCenter'
          ? picked.coordinatePrecision
          : picked.latitude !== null
            ? 'ExactPin'
            : null,
      facilityName: picked.facilityName ?? picked.label,
      addressLine: picked.addressLine,
      locationLandmarkNotes: mergedLandmark,
      contactName: picked.contactName,
      contactPhone: picked.contactPhone,
    });
    if (picked.addressLine || picked.contactName || picked.contactPhone) {
      setShowExtraDetails(true);
    }
    onPickSavedLocation?.(picked);
  };

  const handleQuickSaveSubmit = async () => {
    if (!onQuickSaveLocation) return;
    const trimmed = saveLabel.trim() || stop.facilityName?.trim() || '';
    if (trimmed.length < 2) return;
    setSavingFacility(true);
    try {
      await onQuickSaveLocation(trimmed, stop);
      setSavePromptOpen(false);
      setSaveLabel('');
    } finally {
      setSavingFacility(false);
    }
  };

  // Dynamic quick-pick chips scoped when country is explicitly selected, otherwise balanced across active catalog.
  const quickPickItems = useMemo(() => {
    if (!catalogs) return [] as Array<{ key: string; kind: 'hub' | 'city'; id: string; label: string }>;
    const inSelectedCountry = (regionId: string) => {
      if (!resolver.explicitCountryLocked || !resolver.effectiveCountryId) return true;
      const reg = catalogs.geography.regions.find((r) => r.regionId === regionId);
      return !reg || reg.countryId === resolver.effectiveCountryId;
    };
    const hubs = catalogs.geography.logisticsHubs
      .filter((h) => inSelectedCountry(h.regionId))
      .slice(0, 3)
      .map((hub) => ({
        key: `hub:${hub.hubId}`,
        kind: 'hub' as const,
        id: hub.hubId,
        label: lang === 'en' ? hub.nameEn : hub.nameAr,
      }));
    const cities = catalogs.geography.cities
      .filter((c) => !c.isOtherOption && inSelectedCountry(c.regionId))
      .slice(0, 4)
      .map((city) => ({
        key: `city:${city.cityId}`,
        kind: 'city' as const,
        id: city.cityId,
        label: lang === 'en' ? city.nameEn : city.nameAr,
      }));
    return [...hubs, ...cities];
  }, [catalogs, lang, resolver.effectiveCountryId, resolver.explicitCountryLocked]);

  // Dual Privacy Preview: solid ExactPin vs dashed public catalog ring.
  const publicAnchor = useMemo<PublicAnchorPreview | null>(() => {
    if (!catalogs || stop.customCityName) return null;
    if (stop.logisticsHubId) {
      const hub = catalogs.geography.logisticsHubs.find((h) => h.hubId === stop.logisticsHubId);
      if (hub && Number.isFinite(hub.centerLatitude) && Number.isFinite(hub.centerLongitude)) {
        return {
          latitude: hub.centerLatitude,
          longitude: hub.centerLongitude,
          radiusKm: 4,
          label: lang === 'en' ? hub.nameEn : hub.nameAr,
        };
      }
    }
    if (stop.cityId) {
      const city = catalogs.geography.cities.find((c) => c.cityId === stop.cityId && !c.isOtherOption);
      if (city && Number.isFinite(city.centerLatitude) && Number.isFinite(city.centerLongitude)) {
        return {
          latitude: city.centerLatitude,
          longitude: city.centerLongitude,
          radiusKm: 8,
          label: lang === 'en' ? city.nameEn : city.nameAr,
        };
      }
    }
    return null;
  }, [catalogs, lang, stop.cityId, stop.customCityName, stop.logisticsHubId]);

  const regionLabel = resolver.selectedCountry
    ? lang === 'en'
      ? resolver.selectedCountry.primaryRegionLabelEn
      : resolver.selectedCountry.primaryRegionLabelAr
    : t('loads:editor.locations.regionField');

  const subRegionLabel = resolver.selectedCountry?.secondaryRegionLabelAr
    ? lang === 'en'
      ? (resolver.selectedCountry.secondaryRegionLabelEn ??
        t('loads:editor.locations.subRegionField'))
      : resolver.selectedCountry.secondaryRegionLabelAr
    : t('loads:editor.locations.subRegionField');

  const stopHeading = `${
    stop.locationType === 'Pickup'
      ? t('loads:editor.locations.pickupLabel')
      : t('loads:editor.locations.dropoffLabel')
  } (${t('loads:editor.locations.stopOrder', { order: stop.sequenceOrder })})`;

  const resolvedSummaryLabel = useMemo(() => {
    const parts: string[] = [];
    if (stop.logisticsHubId && catalogs) {
      const hub = catalogs.geography.logisticsHubs.find((h) => h.hubId === stop.logisticsHubId);
      if (hub) parts.push(lang === 'en' ? hub.nameEn : hub.nameAr);
    }
    if (stop.cityId && catalogs) {
      const city = catalogs.geography.cities.find((c) => c.cityId === stop.cityId);
      if (city) parts.push(lang === 'en' ? city.nameEn : city.nameAr);
    } else if (stop.customCityName) {
      parts.push(stop.customCityName);
    }
    if (resolver.selectedRegion) {
      parts.push(lang === 'en' ? resolver.selectedRegion.nameEn : resolver.selectedRegion.nameAr);
    }
    return parts.join(' · ');
  }, [catalogs, lang, resolver.selectedRegion, stop.cityId, stop.customCityName, stop.logisticsHubId]);

  const floatingSearchOverlay = !readOnly ? (
    <div className="space-y-2">
      <div className="mx-auto max-w-2xl rounded-[14px] border border-line bg-surface/95 p-1.5 shadow-lg backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <AppIcon
              name="search"
              size="sm"
              className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              id={`${uid}-map-search`}
              name={`stop-${index}-mapSearch`}
              type="search"
              value={resolver.searchQuery}
              onChange={(e) => resolver.setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void resolver.handleSearchSubmit();
                }
              }}
              placeholder={t('loads:editor.locations.searchPlaceholder')}
              className="h-10 w-full rounded-[10px] bg-transparent pe-3 ps-9 text-[13px] font-medium text-ink outline-none placeholder:text-ink-muted"
            />
          </div>
          <button
            type="button"
            onClick={() => void resolver.handleSearchSubmit()}
            disabled={resolver.searchingExternal || resolver.searchQuery.trim().length < 2}
            className="shipper-btn-press inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
          >
            <AppIcon name="search" size="xs" />
            <span>{t('loads:editor.locations.searchBtn')}</span>
          </button>
        </div>

        {hasDropdownMatches && (
          <div className="mt-1.5 max-h-52 space-y-1 overflow-y-auto border-t border-line-subtle pt-1.5">
            {resolver.catalogMatches.hubs.map(({ hub, regionName }) => (
              <button
                key={hub.hubId}
                type="button"
                onClick={() => resolver.applyCatalogHub(hub.hubId)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-start text-[12.5px] font-semibold text-ink hover:bg-primary-soft"
              >
                <span className="truncate">
                  {lang === 'en' ? hub.nameEn : hub.nameAr}
                  {regionName ? (
                    <span className="ms-1.5 text-[11.5px] font-normal text-ink-muted">
                      · {regionName}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 rounded-full bg-copper-soft px-2 py-0.5 text-[11px] font-bold text-copper-accent">
                  {formatHubKindLabel(hub.hubKind, t)}
                </span>
              </button>
            ))}
            {resolver.catalogMatches.cities.map(({ city, regionName }) => (
              <button
                key={city.cityId}
                type="button"
                onClick={() => resolver.applyCatalogCity(city.cityId)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-start text-[12.5px] font-semibold text-ink hover:bg-primary-soft"
              >
                <span className="truncate">
                  {lang === 'en' ? city.nameEn : city.nameAr}
                  {regionName ? (
                    <span className="ms-1.5 text-[11.5px] font-normal text-ink-muted">
                      · {regionName}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-text">
                  {t('loads:editor.locations.verifiedCityTag')}
                </span>
              </button>
            ))}
            {resolver.externalResults.map((ext) => (
              <button
                key={ext.id}
                type="button"
                onClick={() => {
                  resolver.setExternalResults([]);
                  void resolver.handlePinPicked(
                    ext.latitude,
                    ext.longitude,
                    ext.label.split(',')[0]?.trim(),
                    'external',
                  );
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-start text-[12px] text-ink-secondary hover:bg-surface-subtle"
              >
                <span className="truncate">{ext.label}</span>
                <AppIcon name="mapPin" size="xs" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Dynamic Catalog Quick-Pick Chips (wraps cleanly without clipping labels on medium screens) */}
      {!hasDropdownMatches && quickPickItems.length > 0 && (
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-1.5 pb-0.5">
          {quickPickItems.map((chip) => {
            const active =
              (chip.kind === 'hub' && stop.logisticsHubId === chip.id) ||
              (chip.kind === 'city' && stop.cityId === chip.id && !stop.logisticsHubId);
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() =>
                  chip.kind === 'hub'
                    ? resolver.applyCatalogHub(chip.id)
                    : resolver.applyCatalogCity(chip.id)
                }
                className={`shipper-btn-press inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border px-2.5 text-[11.5px] font-bold shadow-xs backdrop-blur-xs transition ${
                  active
                    ? 'border-primary bg-primary text-on-accent'
                    : 'border-line bg-surface/92 text-ink hover:border-primary hover:text-primary-text'
                }`}
              >
                <AppIcon name={chip.kind === 'hub' ? 'building' : 'mapPin'} size="xs" />
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  ) : undefined;

  return (
    <section className="shipper-surface-card space-y-4 rounded-[16px] border border-line-subtle bg-surface p-4 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[13px] font-bold ${
              stop.locationType === 'Pickup'
                ? 'bg-primary text-on-accent'
                : 'border border-copper-border bg-copper-soft text-copper-accent'
            }`}
          >
            {index + 1}
          </span>
          <div>
            <h3 className="text-[15px] font-bold text-ink">{stopHeading}</h3>
            {resolvedSummaryLabel && (
              <p className="text-[12px] font-medium text-ink-muted">{resolvedSummaryLabel}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && matchingSavedLocations.length > 0 && (
            <div className="min-w-[165px] max-w-[260px]">
              <SearchableSelect
                aria-label={t('savedLocations:picker.title')}
                value={matchedSavedLocation?.savedLocationId ?? ''}
                onValueChange={handleApplySavedLocation}
                className="rounded-[10px] border border-primary-border bg-primary-soft px-2.5 py-1.5 text-[12.5px] font-bold text-primary-text outline-none focus:border-primary"
              >
                <option value="">
                  {t('savedLocations:picker.placeholder')}
                </option>
                {matchingSavedLocations.map((loc) => (
                  <option key={loc.savedLocationId} value={loc.savedLocationId}>
                    {loc.isFavorite ? `★ ${loc.label}` : loc.label}
                  </option>
                ))}
              </SearchableSelect>
            </div>
          )}
          {!readOnly && (
            <SearchableSelect
              aria-label={stopHeading}
              value={stop.locationType}
              onValueChange={(selectedValue) =>
                onChange({
                  ...stop,
                  locationType: selectedValue as 'Pickup' | 'Dropoff',
                })
              }
              className="rounded-[10px] border border-line bg-surface px-2.5 py-1.5 text-[12.5px] font-semibold text-ink outline-none focus:border-primary"
            >
              <option value="Pickup">{t('loads:editor.locations.pickupLabel')}</option>
              <option value="Dropoff">{t('loads:editor.locations.dropoffLabel')}</option>
            </SearchableSelect>
          )}
          {!readOnly && canRemove && onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="shipper-btn-press inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[10px] border border-danger-border bg-danger-subtle px-2.5 text-[12px] font-semibold text-danger-strong hover:bg-danger-soft"
            >
              <AppIcon name="close" size="xs" />
              <span>{t('loads:editor.locations.removeStop')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Map-First Full-Width Hero Canvas */}
      {matchedSavedLocation && (
        <div className="flex items-center gap-2 rounded-[10px] border border-primary-border bg-primary-soft px-3 py-2 text-[12px] font-semibold text-primary-text">
          <AppIcon name="shieldCheck" size="xs" className="shrink-0" />
          <span>
            {t('savedLocations:picker.appliedBadge', { label: matchedSavedLocation.label })}
          </span>
        </div>
      )}
      <div
        data-shortcut-map="true"
        tabIndex={0}
        onKeyDown={handleInlineMapKeyDown}
        className="space-y-2.5 outline-none focus-visible:ring-2 focus-visible:ring-primary/20 rounded-[14px]"
      >
        <StopPinMapCanvas
          latitude={stop.latitude}
          longitude={stop.longitude}
          publicAnchor={publicAnchor}
          readOnly={readOnly}
          mapStyleMode={mapStyleMode}
          onChangeStyleMode={setMapStyleMode}
          onPickPin={(lat, lng) => void resolver.handlePinPicked(lat, lng)}
          onOpenFullscreen={() => setFullscreenOpen(true)}
          onLocateMe={handleLocateMe}
          locating={locating}
          heightClassName="h-[340px] sm:h-[400px]"
          topOverlay={floatingSearchOverlay}
        />

        {/* Dual Privacy Legend & Pin Status */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5 text-[12px]">
          <div className="flex flex-wrap items-center gap-3">
            {resolver.resolvingPin ? (
              <span className="font-semibold text-primary-text">
                {t('loads:editor.locations.resolvingPin')}
              </span>
            ) : stop.latitude !== null && stop.longitude !== null ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
                <span>{t('loads:editor.locations.exactPinPrivateLegend')}</span>
                <bdi dir="ltr" className="ms-1 font-mono text-[11px] text-ink-muted tabular-nums">
                  {`(${stop.latitude.toFixed(4)}, ${stop.longitude.toFixed(4)})`}
                </bdi>
              </span>
            ) : (
              <span className="font-medium text-ink-muted">
                {t('loads:editor.locations.mapHint')}
              </span>
            )}

            {publicAnchor && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-primary-text">
                <span
                  className="inline-block h-3 w-3 rounded-full border-2 border-dashed border-primary bg-primary/15"
                  aria-hidden="true"
                />
                <span>
                  {t('loads:editor.locations.publicRingLegend', { label: publicAnchor.label })}
                </span>
              </span>
            )}
          </div>

          {!resolver.resolvingPin && resolver.resolvedInfo?.matchedInCatalog && (
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-bold text-success-strong">
              <AppIcon name="check" size="xs" />
              <span>{t('loads:editor.locations.resolvedBadge')}</span>
            </span>
          )}
        </div>

        {resolver.outsideWarning && (
          <div
            role="status"
            className="rounded-[12px] border border-warning-border bg-notice-soft p-2.5 text-[12px] font-semibold text-notice-strong"
          >
            {stop.latitude !== null && stop.longitude !== null
              ? t('loads:editor.locations.exactPinUnlinkedNotice')
              : t('loads:editor.locations.outsideScopeWarning')}
          </div>
        )}
      </div>

      {/* Core Site & Landmark Fields */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={`${uid}-facility`}
            className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
          >
            {t('loads:editor.locations.facilityName')}
          </label>
          <input
            id={`${uid}-facility`}
            name={`stop-${index}-facilityName`}
            type="text"
            disabled={readOnly}
            value={stop.facilityName ?? ''}
            onChange={(e) =>
              onChange({ ...stop, facilityName: e.target.value || null })
            }
            placeholder={t('loads:editor.locations.facilityPlaceholder')}
            className="shipper-input px-3 text-[13.5px]"
          />
        </div>

        <div>
          <label
            htmlFor={`${uid}-landmark`}
            className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
          >
            {t('loads:editor.locations.landmarkNotes')}
          </label>
          <input
            id={`${uid}-landmark`}
            name={`stop-${index}-landmarkNotes`}
            type="text"
            disabled={readOnly}
            value={stop.locationLandmarkNotes ?? ''}
            onChange={(e) => {
              resolver.markLandmarkManual();
              onChange({
                ...stop,
                locationLandmarkNotes: e.target.value || null,
              });
            }}
            placeholder={t('loads:editor.locations.landmarkPlaceholder')}
            className="shipper-input px-3 text-[13.5px]"
          />
        </div>
      </div>

      {/* Collapsible Auto-Filled Administrative Fields & Contacts */}
      {!readOnly && onQuickSaveLocation && !matchedSavedLocation && (stop.cityId || stop.logisticsHubId || stop.latitude !== null) && (
        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2.5">
          <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-ink-secondary">
            <input
              type="checkbox"
              checked={savePromptOpen}
              onChange={(e) => {
                setSavePromptOpen(e.target.checked);
                if (e.target.checked && !saveLabel) {
                  setSaveLabel(stop.facilityName ?? '');
                }
              }}
              className="h-4 w-4 accent-primary"
            />
            <span>{t('savedLocations:picker.saveCheckbox')}</span>
          </label>
          {savePromptOpen && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <input
              id={`${uid}-quick-save-label`}
              name={`stop-${index}-quickSaveLabel`}
              type="text"
              value={saveLabel}
                onChange={(e) => setSaveLabel(e.target.value)}
                placeholder={t('savedLocations:picker.saveLabelPrompt')}
                className="shipper-input min-w-[220px] flex-1 px-3 text-[12.5px]"
              />
              <button
                type="button"
                disabled={savingFacility || (saveLabel.trim().length < 2 && (stop.facilityName?.trim().length ?? 0) < 2)}
                onClick={() => void handleQuickSaveSubmit()}
                className="shipper-btn-press inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-3.5 text-[12px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
              >
                <AppIcon name="plus" size="xs" />
                <span>{t('savedLocations:picker.saveNowBtn')}</span>
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 border-t border-line-subtle pt-3">
        <button
          type="button"
          onClick={() => setShowAdminFields((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-bold text-ink-secondary hover:text-primary-text"
        >
          <AppIcon
            name="chevronDown"
            size="xs"
            className={`transition-transform ${showAdminFields ? 'rotate-180' : ''}`}
          />
          <span>{t('loads:editor.locations.adminFieldsToggle')}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowExtraDetails((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] font-bold text-ink-secondary hover:text-primary-text"
        >
          <AppIcon
            name="chevronDown"
            size="xs"
            className={`transition-transform ${showExtraDetails ? 'rotate-180' : ''}`}
          />
          <span>{t('loads:editor.locations.detailsToggle')}</span>
        </button>
      </div>

      {showAdminFields && (
        <div className="rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5">
          <StopLocationFields
            uid={uid}
            stopIndex={index}
            stop={stop}
            lang={lang}
            readOnly={readOnly}
            catalogs={catalogs}
            effectiveCountryId={resolver.effectiveCountryId}
            currentL1RegionId={currentL1RegionId}
            selectedRegionAdminLevel={resolver.selectedRegion?.adminLevel ?? null}
            selectedRegionId={resolver.selectedRegion?.regionId ?? null}
            l1Regions={l1Regions}
            l2Regions={l2Regions}
            availableCities={availableCities}
            availableHubs={availableHubs}
            regionLabel={regionLabel}
            subRegionLabel={subRegionLabel}
            showCustomCity={showCustomCity}
            onToggleCustomCity={() => setShowCustomCity((v) => !v)}
            onChange={onChange}
            onSelectCity={resolver.applyCatalogCity}
            onSelectHub={resolver.applyCatalogHub}
            onClearOutsideWarning={() => resolver.setOutsideWarning(false)}
            onCountryExplicitChange={(hasCountry) =>
              resolver.setExplicitCountryLocked(hasCountry)
            }
          />
        </div>
      )}

      {showExtraDetails && (
        <div className="grid gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 sm:grid-cols-3">
          <div>
            <label
              htmlFor={`${uid}-address`}
              className="mb-1 block text-[12px] font-bold text-ink-secondary"
            >
              {t('loads:editor.locations.addressLine')}
            </label>
            <input
              id={`${uid}-address`}
              type="text"
              disabled={readOnly}
              value={stop.addressLine ?? ''}
              onChange={(e) =>
                onChange({ ...stop, addressLine: e.target.value || null })
              }
              className="shipper-input px-3 text-[13px]"
            />
          </div>
          <div>
            <label
              htmlFor={`${uid}-contact-name`}
              className="mb-1 block text-[12px] font-bold text-ink-secondary"
            >
              {t('loads:editor.locations.contactName')}
            </label>
            <input
              id={`${uid}-contact-name`}
              type="text"
              disabled={readOnly}
              value={stop.contactName ?? ''}
              onChange={(e) =>
                onChange({ ...stop, contactName: e.target.value || null })
              }
              className="shipper-input px-3 text-[13px]"
            />
          </div>
          <div>
            <label
              htmlFor={`${uid}-contact-phone`}
              className="mb-1 block text-[12px] font-bold text-ink-secondary"
            >
              {t('loads:editor.locations.contactPhone')}
            </label>
            <input
              id={`${uid}-contact-phone`}
              type="tel"
              dir="ltr"
              disabled={readOnly}
              value={stop.contactPhone ?? ''}
              onChange={(e) =>
                onChange({ ...stop, contactPhone: e.target.value || null })
              }
              className="shipper-input px-3 text-[13px]"
            />
          </div>
        </div>
      )}

      <FullscreenStopMapModal
        open={fullscreenOpen}
        title={stopHeading}
        lang={lang}
        readOnly={readOnly}
        latitude={stop.latitude}
        longitude={stop.longitude}
        mapStyleMode={mapStyleMode}
        searchQuery={resolver.searchQuery}
        searchingExternal={resolver.searchingExternal}
        resolvingPin={resolver.resolvingPin}
        outsideWarning={resolver.outsideWarning}
        resolvedInfo={resolver.resolvedInfo}
        catalogMatches={resolver.catalogMatches}
        externalResults={resolver.externalResults}
        onChangeSearchQuery={resolver.setSearchQuery}
        onSearchSubmit={() => void resolver.handleSearchSubmit()}
        onSelectHub={resolver.applyCatalogHub}
        onSelectCity={resolver.applyCatalogCity}
        onSelectExternal={(ext) => {
          resolver.setExternalResults([]);
          void resolver.handlePinPicked(
            ext.latitude,
            ext.longitude,
            ext.label.split(',')[0]?.trim(),
          );
        }}
        onPickPin={(lat, lng) => void resolver.handlePinPicked(lat, lng)}
        onChangeStyleMode={setMapStyleMode}
        onDismissMatches={dismissSearchMatches}
        onClose={() => setFullscreenOpen(false)}
      />
    </section>
  );
}
