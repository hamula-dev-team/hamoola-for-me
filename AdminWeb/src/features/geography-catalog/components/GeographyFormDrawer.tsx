import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useSaveShortcut } from '../../../shared/keyboard/usePortalShortcuts.ts';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import { geographyApi } from '../api/geographyApi.ts';
import { resolveCountryAdminLabelDefaults } from '../data/adminHierarchyPresets.ts';
import type { WorldCountryEntry } from '../services/boundaryLookupService.ts';
import type { GeocodingCandidate } from '../services/geocodingService.ts';
import { haversineDistanceKm, isValidLatLng } from '../services/geolocationService.ts';
import { type GeoValidationError, type GeographyFormField } from '../schemas/geographyValidation.ts';
import type { GeographySubmitPayload } from '../services/geographyMutationService.ts';
import {
  type AnyGeographyRow, type CityDto, type CountryDto, type GeographyLevel,
  type LogisticsHubDto, type RegionDto, type SpatialValidatePreviewResponse,
  getGeographyRowId, isGeographyRowProtected,
} from '../types/geography.types.ts';
import { normalizeSearchText } from '../utils/arabicTextUtils.ts';
import { parsePolygonPreview } from '../utils/geoJsonUtils.ts';
import { type UnifiedGeoFieldsState, buildInitialGeoFields, buildValidatedGeoPayload } from '../utils/geographyFormModel.ts';
import { GeographyAdvancedCoordStrip } from './GeographyAdvancedCoordStrip.tsx';
import {
  GeographyCountryAdminLabels, GeographyCountryIdentityFields, GeographyCountryPreviewCard,
} from './GeographyCountryFields.tsx';
import { GeographyLocationMetaSection } from './GeographyLocationMetaSection.tsx';
import { GeographyMapPickerSection } from './GeographyMapPickerSection.tsx';
import { GeographyRegionMapPanel } from './GeographyRegionMapPanel.tsx';
import type { GeofenceOverviewItem } from './InteractiveGeofenceMap.tsx';

export type { GeographySubmitPayload } from '../services/geographyMutationService.ts';

export interface GeographyFormDrawerProps {
  open: boolean;
  level: GeographyLevel;
  editingItem: AnyGeographyRow | null;
  parentCountry: CountryDto | null;
  parentCountryId: string | null;
  parentRegion?: RegionDto | null;
  parentRegionId: string | null;
  parentL1Region?: RegionDto | null;
  parentCity: CityDto | null;
  availableCitiesInRegion?: CityDto[];
  countryRegions?: RegionDto[];
  countryCities?: CityDto[];
  countryHubs?: LogisticsHubDto[];
  prefillName: string | null;
  prefillLat?: number | null;
  prefillLng?: number | null;
  suggestionLandmark?: string | null;
  suggestionPendingParentCityName?: string | null;
  neighborOverviewItems?: GeofenceOverviewItem[];
  nextSortOrder: number;
  submitting: boolean;
  workspace?: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onSubmit: (result: GeographySubmitPayload) => Promise<void>;
}

const ZERO_GUID = '00000000-0000-0000-0000-000000000000';
const TITLE_KEY_MAP: Record<GeographyLevel, { create: string; edit: string }> = {
  countries: { create: 'geography:drawer.createCountry', edit: 'geography:drawer.editCountry' },
  regions: { create: 'geography:drawer.createRegion', edit: 'geography:drawer.editRegion' },
  cities: { create: 'geography:drawer.createCity', edit: 'geography:drawer.editCity' },
  districts: { create: 'geography:drawer.createDistrict', edit: 'geography:drawer.editDistrict' },
  'logistics-hubs': { create: 'geography:drawer.createHub', edit: 'geography:drawer.editHub' },
};

/**
 * Adaptive Geography Create/Edit CenteredModal / SlideOverDrawer with country-wide search,
 * automatic PostGIS region/district resolution, duplicate warnings, and clean progressive disclosure.
 */
export function GeographyFormDrawer(props: GeographyFormDrawerProps) {
  const { open, level, editingItem, parentCountry, parentRegion, parentL1Region, parentCity, submitting, onClose, prefillName, prefillLat, prefillLng, nextSortOrder } = props;
  const { t, i18n } = useTranslation(['geography', 'common']);
  const isCreate = editingItem === null;
  const isEn = i18n.language.startsWith('en');
  const displayName = editingItem ? (isEn ? editingItem.nameEn : editingItem.nameAr) : '';
  const isProtectedOther = editingItem ? isGeographyRowProtected(level, editingItem) : false;

  const title = isCreate ? t(TITLE_KEY_MAP[level].create) : t(TITLE_KEY_MAP[level].edit, { name: displayName });

  useSaveShortcut(open && !submitting && !isProtectedOther, () => {
    const formEl = document.getElementById('geography-entity-form') as HTMLFormElement | null;
    formEl?.requestSubmit();
  });
  const scopeParts = [
    parentCountry ? (isEn ? parentCountry.nameEn : parentCountry.nameAr) : null,
    parentL1Region ? (isEn ? parentL1Region.nameEn : parentL1Region.nameAr) : null,
    parentRegion ? (isEn ? parentRegion.nameEn : parentRegion.nameAr) : null,
    level === 'districts' && parentCity ? (isEn ? parentCity.nameEn : parentCity.nameAr) : null,
  ].filter((part): part is string => Boolean(part));

  const formKey = editingItem
    ? getGeographyRowId(level, editingItem)
    : `create-${level}-${prefillName ?? ''}-${prefillLat ?? ''}-${prefillLng ?? ''}-${nextSortOrder}`;

  const footerContent = (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      <button type="button" disabled={submitting} onClick={onClose}
        className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface px-4 text-[14px] font-semibold text-ink hover:border-ink-faint disabled:opacity-60">
        {t('common:actions.cancel')}
      </button>
      <button type="submit" form="geography-entity-form" disabled={submitting}
        className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-[12px] bg-primary px-5 text-[14px] font-bold text-on-accent transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60">
        {isCreate ? t('common:actions.create') : t('common:actions.save')}
      </button>
    </div>
  );

  if (!isProtectedOther || level === 'countries') {
    return (
      <CenteredModal open={open} title={title} subtitle={scopeParts.join(' • ') || undefined} closeAriaLabel={t('geography:drawer.closeAria')} size="xl" onClose={onClose} footer={footerContent}>
        {open && <GeographyFormBody key={formKey} {...props} />}
      </CenteredModal>
    );
  }

  return (
    <SlideOverDrawer open={open} title={title} subtitle={scopeParts.join(' • ') || undefined} closeAriaLabel={t('geography:drawer.closeAria')} onClose={onClose} footer={footerContent}>
      {open && <GeographyFormBody key={formKey} {...props} />}
    </SlideOverDrawer>
  );
}

export function GeographyFormBody(props: GeographyFormDrawerProps) {
  const {
    level, editingItem, parentCountry, parentCountryId, parentRegionId, parentL1Region, parentCity,
    availableCitiesInRegion = [], countryRegions = [], countryCities = [], countryHubs = [],
    prefillName, prefillLat = null, prefillLng = null, nextSortOrder, serverError, onDirtyChange, onSubmit,
  } = props;
  const { t, i18n } = useTranslation('geography');
  const isEn = i18n.language.startsWith('en');
  const isCreate = editingItem === null;
  const isProtectedOther = editingItem ? isGeographyRowProtected(level, editingItem) : false;

  const initialRegionId = editingItem && (level === 'cities' || level === 'logistics-hubs')
    ? ((editingItem as CityDto | LogisticsHubDto).regionId ?? parentRegionId ?? '')
    : (parentRegionId ?? '');

  const [form, setForm] = useState<UnifiedGeoFieldsState>(() =>
    buildInitialGeoFields(level, editingItem, prefillName, prefillLat, prefillLng, nextSortOrder),
  );
  const [effectiveRegionId, setEffectiveRegionId] = useState<string>(initialRegionId);
  const [selectedDistrictCityId, setSelectedDistrictCityId] = useState<string>(parentCity?.cityId ?? '');
  const [dynamicNeighborItems, setDynamicNeighborItems] = useState<GeofenceOverviewItem[] | undefined>(props.neighborOverviewItems);
  const [regionManuallySet, setRegionManuallySet] = useState(false);
  const [autoResolvedLabel, setAutoResolvedLabel] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<GeoValidationError | null>(null);
  const [boundaryState, setBoundaryState] = useState<{ key: string; geoJson: string | null; error: string | null } | null>(null);
  const [candidatePreviewPolygon, setCandidatePreviewPolygon] = useState<string | null>(null);
  const [spatialPreviewState, setSpatialPreviewState] = useState<{ key: string; response: SpatialValidatePreviewResponse | null; error: string | null } | null>(null);

  const updateField = <K extends keyof UnifiedGeoFieldsState>(key: K, val: UnifiedGeoFieldsState[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    onDirtyChange(true);
  };
  const clearErrorFor = (field: GeographyFormField) => setValidationError((prev) => (prev?.field === field ? null : prev));
  const errorFor = (field: GeographyFormField) => (validationError?.field === field ? t(validationError.messageKey) : null);

  const hasMapLevel = (level === 'cities' || level === 'districts' || level === 'logistics-hubs') && !isProtectedOther;
  const activeRegionId = effectiveRegionId || parentRegionId || null;

  const boundaryTargetKey = hasMapLevel
    ? (activeRegionId ? `region:${activeRegionId}` : parentCountryId ? `country:${parentCountryId}` : '')
    : level === 'countries' && editingItem ? `country:${(editingItem as CountryDto).countryId}`
    : level === 'regions' && editingItem ? `region:${(editingItem as RegionDto).regionId}`
    : level === 'regions' && parentCountryId ? `country:${parentCountryId}` : '';

  const activeBoundaryGeoJson = boundaryTargetKey && boundaryState?.key === boundaryTargetKey ? boundaryState.geoJson : null;
  const boundaryLoadError = boundaryTargetKey && boundaryState?.key === boundaryTargetKey ? boundaryState.error : null;

  useEffect(() => {
    if (!boundaryTargetKey) return;
    const [targetLevel, targetId] = boundaryTargetKey.split(':') as ['country' | 'region', string];
    const ctrl = new AbortController();
    void geographyApi.getBoundaryGeoJson(targetLevel, targetId, ctrl.signal)
      .then((res) => { if (!ctrl.signal.aborted) setBoundaryState({ key: boundaryTargetKey, geoJson: res.geoJsonGeometry ?? null, error: null }); })
      .catch((err) => {
        if (!ctrl.signal.aborted && (err as Error)?.name !== 'AbortError') {
          setBoundaryState({ key: boundaryTargetKey, geoJson: null, error: t('drawer.boundaryPreviewLoadError') });
        }
      });
    return () => ctrl.abort();
  }, [boundaryTargetKey, t]);

  const numericLat = form.centerLatitude.trim() ? Number(form.centerLatitude) : null;
  const numericLng = form.centerLongitude.trim() ? Number(form.centerLongitude) : null;
  const previewTargetKind = level === 'cities' ? 'City' : level === 'districts' ? 'District' : form.hubKind;
  const previewRegionParam = activeRegionId || ZERO_GUID;
  const canValidateCoords = hasMapLevel && Boolean(parentCountryId) && isValidLatLng(numericLat, numericLng);
  const previewKey = canValidateCoords ? `${parentCountryId}:${previewRegionParam}:${previewTargetKind}:${numericLat}:${numericLng}` : '';

  const spatialPreview = canValidateCoords && spatialPreviewState?.key === previewKey ? spatialPreviewState.response : null;
  const spatialPreviewError = canValidateCoords && spatialPreviewState?.key === previewKey ? spatialPreviewState.error : null;

  useEffect(() => {
    if (!canValidateCoords || !parentCountryId || numericLat === null || numericLng === null) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      void geographyApi.previewSpatialValidation(
        { countryId: parentCountryId, regionId: previewRegionParam, latitude: numericLat, longitude: numericLng, targetEntityKind: previewTargetKind },
        ctrl.signal,
      )
        .then((res) => {
          setSpatialPreviewState({ key: previewKey, response: res, error: null });
          const resolvedId = res.matchedSubRegionId ?? res.matchedRegionId;
          if ((level === 'cities' || level === 'logistics-hubs') && resolvedId && !regionManuallySet) {
            if (resolvedId !== effectiveRegionId) {
              setEffectiveRegionId(resolvedId);
            }
            const scopeText = [res.matchedRegionNameAr, res.matchedSubRegionNameAr].filter(Boolean).join(' • ');
            if (scopeText) setAutoResolvedLabel(scopeText);
          }
        })
        .catch((err) => {
          if (!ctrl.signal.aborted && (err as Error)?.name !== 'AbortError') {
            setSpatialPreviewState({ key: previewKey, response: null, error: t('drawer.spatialPreviewError') });
          }
        });
    }, 300);
    return () => { window.clearTimeout(timer); ctrl.abort(); };
  }, [canValidateCoords, effectiveRegionId, level, numericLat, numericLng, parentCountryId, previewKey, previewRegionParam, previewTargetKind, regionManuallySet, t]);

  const localCatalogCandidates = useMemo<GeocodingCandidate[]>(() => {
    if (!hasMapLevel) return [];
    const regionMap = new Map(countryRegions.map((r) => [r.regionId, r]));
    const items: GeocodingCandidate[] = [];
    for (const h of countryHubs) {
      const reg = regionMap.get(h.regionId);
      items.push({
        id: `cat-hub-${h.hubId}`, label: isEn ? h.nameEn : h.nameAr,
        subtitle: reg ? (isEn ? reg.nameEn : reg.nameAr) : '',
        lat: h.centerLatitude, lng: h.centerLongitude, nameAr: h.nameAr, nameEn: h.nameEn,
        suggestedRadiusKm: h.geofenceRadiusKm, sourceKind: 'catalog', existingEntityId: h.hubId, existingRegionId: h.regionId,
      });
    }
    for (const c of countryCities) {
      if (c.isOtherOption) continue;
      const reg = regionMap.get(c.regionId);
      items.push({
        id: `cat-city-${c.cityId}`, label: isEn ? c.nameEn : c.nameAr,
        subtitle: reg ? (isEn ? reg.nameEn : reg.nameAr) : '',
        lat: c.centerLatitude, lng: c.centerLongitude, nameAr: c.nameAr, nameEn: c.nameEn,
        suggestedRadiusKm: c.geofenceRadiusKm, sourceKind: 'catalog', existingEntityId: c.cityId, existingRegionId: c.regionId,
      });
    }
    return items;
  }, [countryCities, countryHubs, countryRegions, hasMapLevel, isEn]);

  const duplicateWarningName = useMemo(() => {
    if (!isCreate || (level !== 'cities' && level !== 'logistics-hubs')) return null;
    const pool = level === 'cities' ? countryCities.filter((c) => !c.isOtherOption) : countryHubs;
    const normAr = normalizeSearchText(form.nameAr);
    const normEn = normalizeSearchText(form.nameEn);
    for (const row of pool) {
      const sameName = (normAr && normalizeSearchText(row.nameAr) === normAr) || (normEn && normalizeSearchText(row.nameEn) === normEn);
      const nearCoords = isValidLatLng(numericLat, numericLng) && haversineDistanceKm(numericLat!, numericLng!, row.centerLatitude, row.centerLongitude) < 0.5;
      if (sameName || nearCoords) return isEn ? row.nameEn : row.nameAr;
    }
    return null;
  }, [countryCities, countryHubs, form.nameAr, form.nameEn, isCreate, isEn, level, numericLat, numericLng]);

  const scopedHubCities = useMemo(() => {
    if (level !== 'logistics-hubs') return availableCitiesInRegion;
    const source = countryCities.length > 0 ? countryCities : availableCitiesInRegion;
    if (!activeRegionId) return source;
    const direct = source.filter((c) => c.regionId === activeRegionId && !c.isOtherOption);
    return direct.length > 0 ? direct : source.filter((c) => !c.isOtherOption);
  }, [activeRegionId, availableCitiesInRegion, countryCities, level]);

  const scopedDistrictCities = useMemo(() => {
    if (level !== 'districts' || parentCity) return [];
    const source = countryCities.length > 0 ? countryCities : availableCitiesInRegion;
    const regionObj = activeRegionId ? countryRegions.find((r) => r.regionId === activeRegionId) : null;
    const allowedRegionIds = new Set<string>();
    if (activeRegionId) allowedRegionIds.add(activeRegionId);
    if (regionObj?.parentRegionId) allowedRegionIds.add(regionObj.parentRegionId);
    const filtered = allowedRegionIds.size > 0
      ? source.filter((c) => !c.isOtherOption && c.isActive && allowedRegionIds.has(c.regionId))
      : source.filter((c) => !c.isOtherOption && c.isActive);
    return filtered;
  }, [activeRegionId, availableCitiesInRegion, countryCities, countryRegions, level, parentCity]);

  const effectiveDistrictCity = useMemo(
    () => parentCity ?? scopedDistrictCities.find((c) => c.cityId === selectedDistrictCityId) ?? null,
    [parentCity, scopedDistrictCities, selectedDistrictCityId],
  );

  useEffect(() => {
    if (level !== 'districts' || parentCity) {
      setDynamicNeighborItems(props.neighborOverviewItems);
      return;
    }
    if (!selectedDistrictCityId) {
      setDynamicNeighborItems([]);
      return;
    }
    let active = true;
    void geographyApi.listDistricts(selectedDistrictCityId)
      .then((list) => {
        if (!active) return;
        setDynamicNeighborItems(
          list
            .filter((d) => !d.isOtherOption && d.centerLatitude !== null && d.centerLongitude !== null)
            .map((d) => ({
              id: d.districtId,
              nameAr: d.nameAr,
              nameEn: d.nameEn,
              lat: d.centerLatitude,
              lng: d.centerLongitude,
              radiusKm: d.geofenceRadiusKm ?? 3,
            })),
        );
      })
      .catch(() => {
        if (active) setDynamicNeighborItems([]);
      });
    return () => { active = false; };
  }, [level, parentCity, props.neighborOverviewItems, selectedDistrictCityId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = buildValidatedGeoPayload({
      level, form, isCreate, editingItem, parentCountryId, parentRegionId: activeRegionId,
      parentL1Region, parentCity: level === 'districts' ? effectiveDistrictCity : parentCity,
      spatialHardBlocked: Boolean(spatialPreview?.isHardBlocked),
    });
    if (res.error) { setValidationError(res.error); return; }
    setValidationError(null);
    if (res.payload) await onSubmit(res.payload);
  };

  const noticesBlock = (
    <div className="space-y-2">
      {isProtectedOther && (
        <div className="flex items-start gap-2 rounded-[12px] border border-warning-border bg-notice-soft p-2.5 text-[12px] font-semibold text-notice-strong">
          <AppIcon name="lock" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('drawer.protectedOtherNote')}</span>
        </div>
      )}
      {autoResolvedLabel && (
        <div className="flex items-center gap-2 rounded-[12px] border border-success-border bg-success-soft px-3 py-2 text-[12px] font-bold text-success-strong">
          <AppIcon name="check" size="xs" className="shrink-0" />
          <span>{t('drawer.autoResolvedScope', { scope: autoResolvedLabel })}</span>
        </div>
      )}
      {duplicateWarningName && (
        <div role="status" className="flex items-start gap-2 rounded-[12px] border border-warning-border bg-notice-soft p-2.5 text-[12px] font-semibold text-notice-strong">
          <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('drawer.duplicateWarning', { name: duplicateWarningName })}</span>
        </div>
      )}
      {spatialPreview && (spatialPreview.isHardBlocked || spatialPreview.hasWarning) && (
        <div role="status" className={`flex items-start gap-2 rounded-[12px] border p-2.5 text-[12px] font-semibold ${spatialPreview.isHardBlocked ? 'border-danger-border bg-danger-soft text-danger-strong' : 'border-warning-border bg-notice-soft text-notice-strong'}`}>
          <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
          <span>{spatialPreview.warningMessage ?? (spatialPreview.isHardBlocked ? t('spatial.hardBlockedFallback') : t('spatial.needsReviewFallback'))}</span>
        </div>
      )}
      {(boundaryLoadError || spatialPreviewError || serverError) && (
        <div role="alert" className="rounded-[12px] border border-danger-border bg-danger-soft p-2.5 text-[12px] font-semibold text-danger-strong">
          {serverError ?? boundaryLoadError ?? spatialPreviewError}
        </div>
      )}
    </div>
  );

  if (hasMapLevel) {
    return (
      <form id="geography-entity-form" data-shortcut-save="true" noValidate onSubmit={(e) => void handleSubmit(e)} className={props.workspace ? 'grid grid-cols-1 items-start gap-5 xl:grid-cols-12' : 'grid grid-cols-1 gap-5 lg:grid-cols-12'}>
        <div className={props.workspace ? 'space-y-3 xl:col-span-4' : 'flex flex-col justify-between gap-3 lg:col-span-5'}>
          <div className="space-y-3">
            {isCreate && (
              <p className="rounded-[10px] bg-primary-soft/60 px-3 py-2 text-[12px] font-semibold text-primary-deep">
                {t('drawer.mapFirstGuide')}
              </p>
            )}
            {(props.suggestionPendingParentCityName || props.suggestionLandmark) && (
              <div className="space-y-1 rounded-[10px] border border-info-border bg-info-soft px-3 py-2 text-[12px] font-semibold text-info-strong">
                {props.suggestionPendingParentCityName && (
                  <p>
                    {t('drawer.pendingParentCityNotice', {
                      name: props.suggestionPendingParentCityName,
                    })}
                  </p>
                )}
                {props.suggestionLandmark && (
                  <p>
                    {t('fields.suggestionLandmark')}: {props.suggestionLandmark}
                  </p>
                )}
              </div>
            )}
            <GeographyLocationMetaSection
              level={level} isProtectedOther={isProtectedOther} form={form}
              countryRegions={countryRegions} selectedRegionId={effectiveRegionId}
              availableCitiesInScope={scopedHubCities}
              showRegionSelector={level === 'cities' || level === 'logistics-hubs'}
              onChangeRegionId={(id) => { setEffectiveRegionId(id); setRegionManuallySet(true); setAutoResolvedLabel(null); onDirtyChange(true); }}
              showDistrictCitySelector={level === 'districts' && !parentCity}
              districtParentCities={scopedDistrictCities}
              selectedDistrictCityId={selectedDistrictCityId}
              onChangeDistrictCityId={(cityId) => { setSelectedDistrictCityId(cityId); onDirtyChange(true); }}
              updateField={updateField} clearErrorFor={clearErrorFor} errorFor={errorFor}
            />
            <GeographyAdvancedCoordStrip form={form} showCoordsFields={true} updateField={updateField} clearErrorFor={clearErrorFor} errorFor={errorFor} />
          </div>
          {noticesBlock}
        </div>
        <div className={props.workspace ? 'xl:col-span-8' : 'lg:col-span-7'}>
          <GeographyMapPickerSection
            workspace={props.workspace}
            level={level as 'cities' | 'districts' | 'logistics-hubs'} isCreate={isCreate} prefillLat={prefillLat}
            form={form} parentCountry={parentCountry} parentCity={level === 'districts' ? effectiveDistrictCity : parentCity}
            activeBoundaryGeoJson={candidatePreviewPolygon ?? activeBoundaryGeoJson}
            overviewItems={level === 'districts' ? dynamicNeighborItems : props.neighborOverviewItems}
            localCatalogCandidates={localCatalogCandidates}
            updateField={updateField} clearErrorFor={clearErrorFor} errorFor={errorFor}
            onChangeMapCoords={(lat, lng) => {
              clearErrorFor('centerLatitude'); clearErrorFor('centerLongitude');
              if (isCreate) setRegionManuallySet(false);
              setForm((prev) => ({
                ...prev, centerLatitude: lat.toFixed(6), centerLongitude: lng.toFixed(6),
                geofenceRadiusKm: prev.geofenceRadiusKm.trim() || (level === 'cities' ? '15' : level === 'logistics-hubs' ? '8' : '6'),
              }));
              onDirtyChange(true);
            }}
            onSelectCandidate={(cand: GeocodingCandidate) => {
              const labelLooksArabic = /[\u0600-\u06FF]/.test(cand.label);
              if (cand.existingRegionId) { setEffectiveRegionId(cand.existingRegionId); setRegionManuallySet(true); }
              else if (isCreate) setRegionManuallySet(false);
              setForm((prev) => ({
                ...prev,
                nameAr: cand.nameAr || (labelLooksArabic ? cand.label : prev.nameAr),
                nameEn: cand.nameEn || (!labelLooksArabic ? cand.label : prev.nameEn),
                geofenceRadiusKm: isCreate && cand.suggestedRadiusKm ? String(cand.suggestedRadiusKm) : prev.geofenceRadiusKm,
              }));
              if (cand.polygonGeoJson) setCandidatePreviewPolygon(cand.polygonGeoJson);
              onDirtyChange(true);
            }}
          />
        </div>
      </form>
    );
  }

  if (level === 'countries' && !isProtectedOther) {
    return (
      <form id="geography-entity-form" data-shortcut-save="true" noValidate onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-6">
          <div className="space-y-3">
            <GeographyCountryIdentityFields form={form} isCreate={isCreate} updateField={updateField} clearErrorFor={clearErrorFor} errorFor={errorFor}
              onSelectWorldCountry={(entry: WorldCountryEntry) => {
                const defaults = resolveCountryAdminLabelDefaults(entry.iso2);
                setForm((prev) => ({
                  ...prev,
                  isoAlpha2: entry.iso2,
                  isoAlpha3: entry.iso3,
                  dialCode: entry.dialCode,
                  nameAr: entry.nameAr,
                  nameEn: entry.nameEn,
                  primaryRegionLabelAr: defaults.primaryAr,
                  primaryRegionLabelEn: defaults.primaryEn,
                  secondaryRegionLabelAr: defaults.secondaryAr,
                  secondaryRegionLabelEn: defaults.secondaryEn,
                }));
                onDirtyChange(true);
              }}
            />
            <GeographyLocationMetaSection
              level="countries" isProtectedOther={false} form={form} countryRegions={[]}
              selectedRegionId="" availableCitiesInScope={[]} showRegionSelector={false}
              onChangeRegionId={() => undefined} updateField={updateField} clearErrorFor={clearErrorFor} errorFor={errorFor}
            />
            <GeographyAdvancedCoordStrip form={form} showCoordsFields={false} updateField={updateField} clearErrorFor={clearErrorFor} errorFor={errorFor} />
          </div>
          {noticesBlock}
        </div>
        <div className="space-y-3 lg:col-span-6">
          <GeographyCountryPreviewCard form={form} isCreate={isCreate}
            boundaryGeoJson={!isCreate ? activeBoundaryGeoJson : null}
            countryIso2={!isCreate ? (editingItem as CountryDto).isoAlpha2 : null}
            storedBoundaryQuality={!isCreate ? (editingItem as CountryDto).boundaryQuality : 'None'}
            storedBoundaryPreviewSvgPaths={!isCreate && activeBoundaryGeoJson ? parsePolygonPreview(activeBoundaryGeoJson)?.svgPaths ?? null : null}
          />
          <GeographyCountryAdminLabels form={form} updateField={updateField} />
        </div>
      </form>
    );
  }

  if (level === 'regions' && !isProtectedOther) {
    return (
      <form id="geography-entity-form" data-shortcut-save="true" noValidate onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-3 lg:col-span-5">
          <div className="space-y-3">
            <GeographyLocationMetaSection
              level="regions" isProtectedOther={false} form={form} countryRegions={[]}
              selectedRegionId="" availableCitiesInScope={[]} showRegionSelector={false}
              onChangeRegionId={() => undefined} updateField={updateField} clearErrorFor={clearErrorFor} errorFor={errorFor}
            />
            <GeographyAdvancedCoordStrip form={form} showCoordsFields={false} updateField={updateField} clearErrorFor={clearErrorFor} errorFor={errorFor} />
          </div>
          {noticesBlock}
        </div>
        <div className="lg:col-span-7">
          <GeographyRegionMapPanel parentCountry={parentCountry} activeBoundaryGeoJson={activeBoundaryGeoJson}
            hasStoredBoundary={!isCreate && (editingItem as RegionDto).boundaryQuality !== 'None'}
            onSelectRegionCandidate={(cand) => {
              const labelLooksArabic = /[\u0600-\u06FF]/.test(cand.label);
              setForm((prev) => ({ ...prev, nameAr: cand.nameAr || (labelLooksArabic ? cand.label : prev.nameAr), nameEn: cand.nameEn || (!labelLooksArabic ? cand.label : prev.nameEn) }));
              clearErrorFor('nameAr'); clearErrorFor('nameEn'); onDirtyChange(true);
            }}
          />
        </div>
      </form>
    );
  }

  return (
    <form id="geography-entity-form" data-shortcut-save="true" noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {noticesBlock}
      <GeographyLocationMetaSection
        level={level} isProtectedOther={isProtectedOther} form={form} countryRegions={[]}
        selectedRegionId="" availableCitiesInScope={[]} showRegionSelector={false}
        onChangeRegionId={() => undefined} updateField={updateField} clearErrorFor={clearErrorFor} errorFor={errorFor}
      />
    </form>
  );
}
