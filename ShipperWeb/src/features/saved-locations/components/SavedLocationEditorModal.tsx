import { type FormEvent, useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { FullscreenStopMapModal } from '../../loads/components/FullscreenStopMapModal.tsx';
import { StopPinMapCanvas } from '../../loads/components/StopPinMapCanvas.tsx';
import type {
  CatalogCityMatch,
  CatalogHubMatch,
} from '../../loads/hooks/useStopLocationResolver.ts';
import type { ShipperMapStyleMode } from '../../loads/services/shipperMapStyleService.ts';
import type {
  SyncCityItem,
  SyncLogisticsHubItem,
  SyncRegionItem,
} from '../../loads/types/loads.types.ts';
import {
  SAVED_LOCATION_GATE_TAGS,
  type SavedLocationAppointmentMode,
  type SavedLocationDto,
  type SavedLocationGateTag,
  type SavedLocationRole,
} from '../types/savedLocations.types.ts';

export interface SavedLocationEditorState {
  editingId: string | null;
  expectedVersion: number | null;
  label: string;
  facilityName: string;
  locationRole: SavedLocationRole;
  isFavorite: boolean;
  isDefaultPickup: boolean;
  isDefaultDropoff: boolean;
  regionId: string;
  cityId: string;
  logisticsHubId: string;
  logisticsHubAccessPointId: string | null;
  districtId: string | null;
  customCityName: string | null;
  customDistrictName: string | null;
  latitude: number | null;
  longitude: number | null;
  coordinatePrecision: 'ExactPin' | 'HubCenter' | 'CityCenterApprox' | null;
  addressLine: string;
  locationLandmarkNotes: string;
  contactName: string;
  contactPhone: string;
  operatingHoursSummary: string;
  is24Hours: boolean;
  appointmentMode: SavedLocationAppointmentMode;
  gateInstructions: string;
  gateTags: SavedLocationGateTag[];
}

export function createEmptySavedLocationEditor(): SavedLocationEditorState {
  return {
    editingId: null,
    expectedVersion: null,
    label: '',
    facilityName: '',
    locationRole: 'Both',
    isFavorite: false,
    isDefaultPickup: false,
    isDefaultDropoff: false,
    regionId: '',
    cityId: '',
    logisticsHubId: '',
    logisticsHubAccessPointId: null,
    districtId: null,
    customCityName: null,
    customDistrictName: null,
    latitude: null,
    longitude: null,
    coordinatePrecision: null,
    addressLine: '',
    locationLandmarkNotes: '',
    contactName: '',
    contactPhone: '',
    operatingHoursSummary: '07:00 - 17:00',
    is24Hours: false,
    appointmentMode: 'FirstComeFirstServed',
    gateInstructions: '',
    gateTags: [],
  };
}

export function savedLocationEditorFromDto(
  item: SavedLocationDto,
): SavedLocationEditorState {
  return {
    editingId: item.savedLocationId,
    expectedVersion: item.concurrencyVersion,
    label: item.label,
    facilityName: item.facilityName ?? '',
    locationRole: item.locationRole,
    isFavorite: item.isFavorite,
    isDefaultPickup: item.isDefaultPickup,
    isDefaultDropoff: item.isDefaultDropoff,
    regionId: item.regionId ?? '',
    cityId: item.cityId ?? '',
    logisticsHubId: item.logisticsHubId ?? '',
    logisticsHubAccessPointId: item.logisticsHubAccessPointId ?? null,
    districtId: item.districtId ?? null,
    customCityName: item.customCityName ?? null,
    customDistrictName: item.customDistrictName ?? null,
    latitude: item.latitude,
    longitude: item.longitude,
    coordinatePrecision:
      item.coordinatePrecision === 'CityCenterApprox' ||
      item.coordinatePrecision === 'HubCenter'
        ? item.coordinatePrecision
        : item.latitude !== null
          ? 'ExactPin'
          : null,
    addressLine: item.addressLine ?? '',
    locationLandmarkNotes: item.locationLandmarkNotes ?? '',
    contactName: item.contactName ?? '',
    contactPhone: item.contactPhone ?? '',
    operatingHoursSummary: item.is24Hours
      ? '24/7'
      : (item.operatingHoursSummary ?? ''),
    is24Hours: item.is24Hours,
    appointmentMode: item.appointmentMode,
    gateInstructions: item.gateInstructions ?? '',
    gateTags: [...item.gateTags],
  };
}

interface SavedLocationEditorModalProps {
  open: boolean;
  lang: 'ar' | 'en';
  editor: SavedLocationEditorState;
  editingItem: SavedLocationDto | null;
  regions: SyncRegionItem[];
  cities: SyncCityItem[];
  hubs: SyncLogisticsHubItem[];
  saving: boolean;
  formError: string | null;
  onChangeEditor: (
    updater: (prev: SavedLocationEditorState) => SavedLocationEditorState,
  ) => void;
  onSubmit: (e: FormEvent) => void;
  onArchiveFromEdit?: (item: SavedLocationDto) => void;
  onClose: () => void;
}

export function SavedLocationEditorModal({
  open,
  lang,
  editor,
  editingItem,
  regions,
  cities,
  hubs,
  saving,
  formError,
  onChangeEditor,
  onSubmit,
  onArchiveFromEdit,
  onClose,
}: SavedLocationEditorModalProps) {
  const { t } = useTranslation(['savedLocations', 'common']);
  const formId = useId();
  const [mapStyleMode, setMapStyleMode] =
    useState<ShipperMapStyleMode>('streets');
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [mapSearchQuery, setMapSearchQuery] = useState('');

  useEffect(() => {
    if (!open) {
      setFullscreenOpen(false);
      setMapSearchQuery('');
    }
  }, [open]);

  const regionById = useMemo(
    () => new Map(regions.map((r) => [r.regionId, r])),
    [regions],
  );
  const cityById = useMemo(
    () => new Map(cities.map((c) => [c.cityId, c])),
    [cities],
  );
  const hubById = useMemo(
    () => new Map(hubs.map((h) => [h.hubId, h])),
    [hubs],
  );

  const catalogMatches = useMemo<{
    cities: CatalogCityMatch[];
    hubs: CatalogHubMatch[];
  }>(() => {
    const q = mapSearchQuery.trim().toLowerCase();
    if (!q) return { cities: [], hubs: [] };
    const matchedHubs: CatalogHubMatch[] = hubs
      .filter(
        (h) =>
          h.nameAr.toLowerCase().includes(q) ||
          h.nameEn.toLowerCase().includes(q),
      )
      .slice(0, 6)
      .map((hub) => {
        const reg = regionById.get(hub.regionId);
        return {
          hub,
          regionName: reg ? (lang === 'en' ? reg.nameEn : reg.nameAr) : '',
        };
      });
    const matchedCities: CatalogCityMatch[] = cities
      .filter(
        (c) =>
          c.nameAr.toLowerCase().includes(q) ||
          c.nameEn.toLowerCase().includes(q),
      )
      .slice(0, 6)
      .map((city) => {
        const reg = regionById.get(city.regionId);
        return {
          city,
          regionName: reg ? (lang === 'en' ? reg.nameEn : reg.nameAr) : '',
        };
      });
    return { cities: matchedCities, hubs: matchedHubs };
  }, [cities, hubs, lang, mapSearchQuery, regionById]);

  const handleRoleChange = (nextRole: SavedLocationRole) => {
    onChangeEditor((prev) => ({
      ...prev,
      locationRole: nextRole,
      isDefaultPickup: nextRole === 'Dropoff' ? false : prev.isDefaultPickup,
      isDefaultDropoff: nextRole === 'Pickup' ? false : prev.isDefaultDropoff,
    }));
  };

  const handleCitySelect = (cityId: string, jumpToCenter = false) => {
    const city = cityById.get(cityId);
    onChangeEditor((prev) => {
      const shouldUseCenter = jumpToCenter || prev.latitude === null;
      return {
        ...prev,
        cityId,
        regionId: city?.regionId ?? prev.regionId,
        latitude: shouldUseCenter
          ? (city?.centerLatitude ?? prev.latitude)
          : prev.latitude,
        longitude: shouldUseCenter
          ? (city?.centerLongitude ?? prev.longitude)
          : prev.longitude,
        coordinatePrecision: shouldUseCenter
          ? (city ? 'CityCenterApprox' : prev.coordinatePrecision)
          : prev.coordinatePrecision,
      };
    });
  };

  const handleHubSelect = (hubId: string, jumpToCenter = false) => {
    const hub = hubById.get(hubId);
    onChangeEditor((prev) => {
      const shouldUseCenter = jumpToCenter || prev.latitude === null;
      return {
        ...prev,
        logisticsHubId: hubId,
        regionId: hub?.regionId ?? prev.regionId,
        cityId: hub?.cityId ?? prev.cityId,
        latitude: shouldUseCenter
          ? (hub?.centerLatitude ?? prev.latitude)
          : prev.latitude,
        longitude: shouldUseCenter
          ? (hub?.centerLongitude ?? prev.longitude)
          : prev.longitude,
        coordinatePrecision: shouldUseCenter
          ? (hub ? 'HubCenter' : prev.coordinatePrecision)
          : prev.coordinatePrecision,
      };
    });
  };

  const toggleGateTag = (tag: SavedLocationGateTag) => {
    onChangeEditor((prev) => ({
      ...prev,
      gateTags: prev.gateTags.includes(tag)
        ? prev.gateTags.filter((x) => x !== tag)
        : [...prev.gateTags, tag],
    }));
  };

  const handlePickPin = (lat: number, lng: number) => {
    onChangeEditor((prev) => ({
      ...prev,
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
      coordinatePrecision: 'ExactPin',
    }));
  };

  const formattedLastUsed = editingItem?.lastUsedAtUtc
    ? new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ar-YE', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date(editingItem.lastUsedAtUtc))
    : null;

  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        {editingItem && onArchiveFromEdit && (
          <button
            type="button"
            disabled={saving}
            onClick={() => onArchiveFromEdit(editingItem)}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-danger-border bg-danger-subtle px-3.5 text-[13px] font-bold text-danger-strong transition hover:bg-danger-soft disabled:opacity-60"
          >
            <span>{t('savedLocations:actions.archive')}</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink transition hover:bg-surface-subtle"
        >
          {t('savedLocations:actions.cancel')}
        </button>
        <button
          type="submit"
          form={formId}
          disabled={saving}
          className="min-h-[40px] cursor-pointer rounded-[10px] bg-primary px-5 text-[13px] font-extrabold text-on-accent transition hover:bg-primary-hover disabled:opacity-60"
        >
          {editor.editingId
            ? t('savedLocations:actions.update')
            : t('savedLocations:actions.save')}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <CenteredModal
        open={open}
        size="xl"
        title={
          editor.editingId
            ? t('savedLocations:editLocation')
            : t('savedLocations:addLocation')
        }
        closeAriaLabel={t('common:actions.close')}
        onClose={onClose}
        footer={footer}
      >
        <form id={formId} onSubmit={onSubmit} className="space-y-5">
          {formError && (
            <div
              role="alert"
              className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-bold text-danger-strong"
            >
              {formError}
            </div>
          )}

          {editingItem && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line-subtle bg-surface-subtle px-3.5 py-2 text-[12px] font-semibold text-ink-secondary">
              <span className="tabular-nums">
                {t('savedLocations:badges.usageCount', {
                  count: editingItem.usageCount,
                })}
              </span>
              {formattedLastUsed && (
                <span>
                  {t('savedLocations:badges.lastUsed', {
                    date: formattedLastUsed,
                  })}
                </span>
              )}
            </div>
          )}

          {/* Section 1: Identity & Classification */}
          <section className="space-y-3">
            <h3 className="text-[13px] font-extrabold text-ink">
              {t('savedLocations:form.sections.identity')}
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
                <span>{t('savedLocations:form.label')}</span>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={editor.label}
                  onChange={(e) =>
                    onChangeEditor((p) => ({ ...p, label: e.target.value }))
                  }
                  placeholder={t('savedLocations:form.labelPlaceholder')}
                  className="shipper-input px-3 text-[13px]"
                />
              </label>

              <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
                <span>{t('savedLocations:form.facilityName')}</span>
                <input
                  value={editor.facilityName}
                  onChange={(e) =>
                    onChangeEditor((p) => ({
                      ...p,
                      facilityName: e.target.value,
                    }))
                  }
                  placeholder={t('savedLocations:form.facilityPlaceholder')}
                  className="shipper-input px-3 text-[13px]"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
                <span>{t('savedLocations:form.locationRole')}</span>
                <SearchableSelect
                  value={editor.locationRole}
                  onValueChange={(v) =>
                    handleRoleChange(v as SavedLocationRole)
                  }
                  className="shipper-input px-3 text-[13px]"
                >
                  <option value="Both">{t('savedLocations:roles.Both')}</option>
                  <option value="Pickup">
                    {t('savedLocations:roles.Pickup')}
                  </option>
                  <option value="Dropoff">
                    {t('savedLocations:roles.Dropoff')}
                  </option>
                </SearchableSelect>
              </label>

              <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
                <span>{t('savedLocations:form.selectCity')}</span>
                <SearchableSelect
                  value={editor.cityId}
                  onValueChange={handleCitySelect}
                  emptyPrompt={t('savedLocations:form.cityPlaceholder')}
                  className="shipper-input px-3 text-[13px]"
                >
                  <option value="">
                    {t('savedLocations:form.cityPlaceholder')}
                  </option>
                  {cities.map((c) => (
                    <option key={c.cityId} value={c.cityId}>
                      {lang === 'en' ? c.nameEn : c.nameAr}
                    </option>
                  ))}
                </SearchableSelect>
              </label>
            </div>

            <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.selectHub')}</span>
              <SearchableSelect
                value={editor.logisticsHubId}
                onValueChange={handleHubSelect}
                emptyPrompt={t('savedLocations:form.hubPlaceholder')}
                className="shipper-input px-3 text-[13px]"
              >
                <option value="">
                  {t('savedLocations:form.hubPlaceholder')}
                </option>
                {hubs.map((h) => (
                  <option key={h.hubId} value={h.hubId}>
                    {lang === 'en' ? h.nameEn : h.nameAr}
                  </option>
                ))}
              </SearchableSelect>
            </label>
          </section>

          {/* Section 2: Map Picker */}
          <section className="space-y-2 border-t border-line-subtle pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[13px] font-extrabold text-ink">
                  {t('savedLocations:form.sections.map')}
                </h3>
                <p className="mt-0.5 text-[12px] text-ink-muted">
                  {t('savedLocations:form.mapHint')}
                </p>
              </div>
              {editor.latitude !== null && editor.longitude !== null && (
                <div className="flex items-center gap-2">
                  <span
                    dir="ltr"
                    className="rounded-full border border-line-subtle bg-surface-subtle px-2.5 py-1 font-mono text-[11.5px] font-semibold text-ink tabular-nums"
                  >
                    {editor.latitude.toFixed(5)}, {editor.longitude.toFixed(5)}
                  </span>
                  {editor.coordinatePrecision && (
                    <span className="rounded-full border border-line-subtle bg-surface-subtle px-2.5 py-1 text-[11px] font-bold text-ink-secondary">
                      {t(`savedLocations:badges.precision.${editor.coordinatePrecision}`)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onChangeEditor((p) => ({
                        ...p,
                        latitude: null,
                        longitude: null,
                        coordinatePrecision: null,
                      }))
                    }
                    className="cursor-pointer rounded-full border border-line px-2.5 py-1 text-[11.5px] font-bold text-ink-secondary hover:border-danger-border hover:text-danger-strong"
                  >
                    {t('savedLocations:actions.clearPin')}
                  </button>
                </div>
              )}
            </div>

            <StopPinMapCanvas
              latitude={editor.latitude}
              longitude={editor.longitude}
              publicAnchor={null}
              readOnly={false}
              mapStyleMode={mapStyleMode}
              onChangeStyleMode={setMapStyleMode}
              onPickPin={handlePickPin}
              onOpenFullscreen={() => setFullscreenOpen(true)}
              heightClassName="h-[220px]"
            />
          </section>

          {/* Section 3: Address & Contact */}
          <section className="space-y-3 border-t border-line-subtle pt-4">
            <h3 className="text-[13px] font-extrabold text-ink">
              {t('savedLocations:form.sections.contact')}
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
                <span>{t('savedLocations:form.addressLine')}</span>
                <input
                  value={editor.addressLine}
                  onChange={(e) =>
                    onChangeEditor((p) => ({
                      ...p,
                      addressLine: e.target.value,
                    }))
                  }
                  placeholder={t('savedLocations:form.addressPlaceholder')}
                  className="shipper-input px-3 text-[13px]"
                />
              </label>

              <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
                <span>{t('savedLocations:form.landmark')}</span>
                <input
                  value={editor.locationLandmarkNotes}
                  onChange={(e) =>
                    onChangeEditor((p) => ({
                      ...p,
                      locationLandmarkNotes: e.target.value,
                    }))
                  }
                  placeholder={t('savedLocations:form.landmarkPlaceholder')}
                  className="shipper-input px-3 text-[13px]"
                />
              </label>

              <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
                <span>{t('savedLocations:form.contactName')}</span>
                <input
                  value={editor.contactName}
                  onChange={(e) =>
                    onChangeEditor((p) => ({
                      ...p,
                      contactName: e.target.value,
                    }))
                  }
                  placeholder={t('savedLocations:form.contactNamePlaceholder')}
                  className="shipper-input px-3 text-[13px]"
                />
              </label>

              <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
                <span>{t('savedLocations:form.contactPhone')}</span>
                <input
                  type="tel"
                  dir="ltr"
                  value={editor.contactPhone}
                  onChange={(e) =>
                    onChangeEditor((p) => ({
                      ...p,
                      contactPhone: e.target.value,
                    }))
                  }
                  placeholder={t('savedLocations:form.contactPhonePlaceholder')}
                  className="shipper-input px-3 text-[13px] tabular-nums"
                />
              </label>
            </div>
          </section>

          {/* Section 4: Operating Hours & Gate */}
          <section className="space-y-3 border-t border-line-subtle pt-4">
            <h3 className="text-[13px] font-extrabold text-ink">
              {t('savedLocations:form.sections.operations')}
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
                  <span>{t('savedLocations:form.operatingHours')}</span>
                  <input
                    dir="ltr"
                    disabled={editor.is24Hours}
                    value={
                      editor.is24Hours ? '24/7' : editor.operatingHoursSummary
                    }
                    onChange={(e) =>
                      onChangeEditor((p) => ({
                        ...p,
                        operatingHoursSummary: e.target.value,
                      }))
                    }
                    placeholder={t(
                      'savedLocations:form.operatingHoursPlaceholder',
                    )}
                    className="shipper-input px-3 text-[13px] tabular-nums disabled:opacity-60"
                  />
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={editor.is24Hours}
                    onChange={(e) =>
                      onChangeEditor((p) => ({
                        ...p,
                        is24Hours: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  <span>{t('savedLocations:form.is24Hours')}</span>
                </label>
              </div>

              <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
                <span>{t('savedLocations:form.appointmentMode')}</span>
                <SearchableSelect
                  value={editor.appointmentMode}
                  onValueChange={(v) =>
                    onChangeEditor((p) => ({
                      ...p,
                      appointmentMode: v as SavedLocationAppointmentMode,
                    }))
                  }
                  className="shipper-input px-3 text-[13px]"
                >
                  <option value="FirstComeFirstServed">
                    {t('savedLocations:appointmentModes.FirstComeFirstServed')}
                  </option>
                  <option value="AppointmentRequired">
                    {t('savedLocations:appointmentModes.AppointmentRequired')}
                  </option>
                </SearchableSelect>
              </label>
            </div>

            <div className="space-y-1.5">
              <p className="text-[12.5px] font-bold text-ink-secondary">
                {t('savedLocations:form.gateTagsLabel')}
              </p>
              <div className="flex flex-wrap gap-2">
                {SAVED_LOCATION_GATE_TAGS.map((tag) => {
                  const active = editor.gateTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleGateTag(tag)}
                      className={`min-h-[36px] cursor-pointer rounded-full border px-3.5 text-[12px] font-bold transition ${
                        active
                          ? 'border-primary bg-primary text-on-accent'
                          : 'border-line bg-surface-subtle text-ink-secondary hover:border-primary'
                      }`}
                    >
                      {t(`savedLocations:gateTags.${tag}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1.5 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.gateInstructions')}</span>
              <textarea
                rows={2}
                value={editor.gateInstructions}
                onChange={(e) =>
                  onChangeEditor((p) => ({
                    ...p,
                    gateInstructions: e.target.value,
                  }))
                }
                placeholder={t(
                  'savedLocations:form.gateInstructionsPlaceholder',
                )}
                className="w-full rounded-[12px] border border-line bg-canvas p-3 text-[13px] text-ink outline-none focus:border-primary"
              />
            </label>
          </section>

          {/* Section 5: Favorites & Default Stops */}
          <section className="space-y-2 border-t border-line-subtle pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13px] font-extrabold text-ink">
                {t('savedLocations:form.sections.preferences')}
              </h3>
              <span className="inline-flex items-center gap-1 text-[12px] text-ink-muted">
                <AppIcon name="info" size="xs" />
                <span>{t('savedLocations:favoritesHint')}</span>
              </span>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2.5 rounded-[12px] border border-line-subtle bg-surface-subtle px-4 py-3 text-[13px] font-semibold text-ink">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={editor.isFavorite}
                  onChange={(e) =>
                    onChangeEditor((p) => ({
                      ...p,
                      isFavorite: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-primary"
                />
                <span>{t('savedLocations:form.isFavorite')}</span>
              </label>

              {editor.locationRole !== 'Dropoff' && (
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editor.isDefaultPickup}
                    onChange={(e) =>
                      onChangeEditor((p) => ({
                        ...p,
                        isDefaultPickup: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  <span>{t('savedLocations:form.isDefaultPickup')}</span>
                </label>
              )}

              {editor.locationRole !== 'Pickup' && (
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editor.isDefaultDropoff}
                    onChange={(e) =>
                      onChangeEditor((p) => ({
                        ...p,
                        isDefaultDropoff: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  <span>{t('savedLocations:form.isDefaultDropoff')}</span>
                </label>
              )}
            </div>
          </section>
        </form>
      </CenteredModal>

      <FullscreenStopMapModal
        open={fullscreenOpen}
        title={t('savedLocations:form.mapModalTitle')}
        lang={lang}
        readOnly={false}
        latitude={editor.latitude}
        longitude={editor.longitude}
        mapStyleMode={mapStyleMode}
        searchQuery={mapSearchQuery}
        searchingExternal={false}
        resolvingPin={false}
        outsideWarning={false}
        resolvedInfo={null}
        catalogMatches={catalogMatches}
        externalResults={[]}
        onChangeSearchQuery={setMapSearchQuery}
        onSearchSubmit={() => {
          const firstHub = catalogMatches.hubs[0]?.hub;
          if (firstHub) {
            handleHubSelect(firstHub.hubId, true);
            setMapSearchQuery('');
            return;
          }
          const firstCity = catalogMatches.cities[0]?.city;
          if (firstCity) {
            handleCitySelect(firstCity.cityId, true);
            setMapSearchQuery('');
          }
        }}
        onSelectHub={(hubId) => {
          handleHubSelect(hubId, true);
          setMapSearchQuery('');
        }}
        onSelectCity={(cityId) => {
          handleCitySelect(cityId, true);
          setMapSearchQuery('');
        }}
        onSelectExternal={() => undefined}
        onPickPin={handlePickPin}
        onChangeStyleMode={setMapStyleMode}
        onDismissMatches={() => setMapSearchQuery('')}
        onClose={() => setFullscreenOpen(false)}
      />
    </>
  );
}
