import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { PartnerCatalogBundle } from '../../marketplace/types/catalogs.types.ts';
import type { PartnerSavedLocationDto } from '../types/outboundLoads.types.ts';
import { OutboundStopMapPicker } from './OutboundStopMapPicker.tsx';

export interface OutboundStopFormState {
  regionId: string;
  cityId: string;
  districtId: string;
  logisticsHubId: string;
  latitude: number | null;
  longitude: number | null;
  facilityName: string;
  addressLine: string;
  landmarkNotes: string;
  contactName: string;
  contactPhone: string;
}

export interface OutboundStepClientAndLocationsProps {
  lang: 'ar' | 'en';
  catalogs: PartnerCatalogBundle;
  savedLocations: PartnerSavedLocationDto[];
  clientName: string;
  clientRef: string;
  pickup: OutboundStopFormState;
  dropoff: OutboundStopFormState;
  onChangeClientName: (value: string) => void;
  onChangeClientRef: (value: string) => void;
  onChangePickup: (updater: (prev: OutboundStopFormState) => OutboundStopFormState) => void;
  onChangeDropoff: (updater: (prev: OutboundStopFormState) => OutboundStopFormState) => void;
  onApplySavedLocation: (side: 'pickup' | 'dropoff', loc: PartnerSavedLocationDto) => void;
}

function StopEditorCard({
  side,
  title,
  stop,
  lang,
  catalogs,
  savedLocations,
  onChange,
  onApplySaved,
}: {
  side: 'pickup' | 'dropoff';
  title: string;
  stop: OutboundStopFormState;
  lang: 'ar' | 'en';
  catalogs: PartnerCatalogBundle;
  savedLocations: PartnerSavedLocationDto[];
  onChange: (updater: (prev: OutboundStopFormState) => OutboundStopFormState) => void;
  onApplySaved: (loc: PartnerSavedLocationDto) => void;
}) {
  const { t } = useTranslation('outboundLoads');
  const prefix = `outbound-${side}`;

  const filteredCities = useMemo(() => {
    if (!stop.regionId) return catalogs.cities.filter((c) => !c.isOtherOption);
    return catalogs.cities.filter((c) => c.regionId === stop.regionId);
  }, [catalogs.cities, stop.regionId]);

  const filteredDistricts = useMemo(() => {
    if (!stop.cityId) return [];
    return catalogs.districts.filter((d) => d.cityId === stop.cityId);
  }, [catalogs.districts, stop.cityId]);

  const filteredHubs = useMemo(() => {
    if (stop.cityId) {
      return catalogs.logisticsHubs.filter(
        (h) => h.cityId === stop.cityId || h.regionId === stop.regionId,
      );
    }
    if (stop.regionId) {
      return catalogs.logisticsHubs.filter((h) => h.regionId === stop.regionId);
    }
    return catalogs.logisticsHubs;
  }, [catalogs.logisticsHubs, stop.cityId, stop.regionId]);

  const centerHint = useMemo<[number, number] | null>(() => {
    if (stop.logisticsHubId) {
      const hub = catalogs.logisticsHubs.find((h) => h.hubId === stop.logisticsHubId);
      if (hub) return [hub.centerLongitude, hub.centerLatitude];
    }
    if (stop.cityId) {
      const city = catalogs.cities.find((c) => c.cityId === stop.cityId);
      if (city) return [city.centerLongitude, city.centerLatitude];
    }
    return null;
  }, [catalogs.cities, catalogs.logisticsHubs, stop.cityId, stop.logisticsHubId]);

  const compatibleSaved = useMemo(
    () =>
      savedLocations.filter((l) => {
        if (side === 'pickup') return l.locationRole === 'Pickup' || l.locationRole === 'Both';
        return l.locationRole === 'Dropoff' || l.locationRole === 'Both';
      }),
    [savedLocations, side],
  );

  return (
    <div className="partner-surface-card space-y-4 rounded-[16px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
        <div className="flex items-center gap-2">
          <span
            className={`icon-chip ${side === 'pickup' ? 'icon-chip--primary' : 'icon-chip--warning'}`}
          >
            <AppIcon name="mapPin" size="xs" />
          </span>
          <h3 className="text-[15px] font-extrabold text-ink">{title}</h3>
        </div>

        {compatibleSaved.length > 0 && (
          <div className="w-full sm:w-[250px]">
            <label htmlFor={`${prefix}-saved`} className="sr-only">
              {t('editor.savedLocationsLabel')}
            </label>
            <select
              id={`${prefix}-saved`}
              name={`${prefix}Saved`}
              defaultValue=""
              onChange={(e) => {
                const chosen = compatibleSaved.find((x) => x.savedLocationId === e.target.value);
                if (chosen) onApplySaved(chosen);
                e.target.value = '';
              }}
              className="min-h-[36px] w-full rounded-[9px] border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text outline-none"
            >
              <option value="">{t('editor.savedLocationsNone')}</option>
              {compatibleSaved.map((s) => (
                <option key={s.savedLocationId} value={s.savedLocationId}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor={`${prefix}-region`} className="block text-[12.5px] font-bold text-ink-secondary">
            {t('editor.region')}
          </label>
          <select
            id={`${prefix}-region`}
            name={`${prefix}Region`}
            value={stop.regionId}
            onChange={(e) => {
              const nextReg = e.target.value;
              onChange((prev) => ({
                ...prev,
                regionId: nextReg,
                cityId: '',
                districtId: '',
                logisticsHubId: '',
              }));
            }}
            className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
          >
            <option value="">{t('editor.selectOption')}</option>
            {catalogs.regions.map((r) => (
              <option key={r.regionId} value={r.regionId}>
                {lang === 'en' ? r.nameEn : r.nameAr}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor={`${prefix}-city`} className="block text-[12.5px] font-bold text-ink-secondary">
            {side === 'pickup' ? t('editor.originCity') : t('editor.destCity')} *
          </label>
          <select
            id={`${prefix}-city`}
            name={`${prefix}City`}
            value={stop.cityId}
            onChange={(e) => {
              const nextCityId = e.target.value;
              const matched = catalogs.cities.find((c) => c.cityId === nextCityId);
              onChange((prev) => ({
                ...prev,
                cityId: nextCityId,
                regionId: matched?.regionId ?? prev.regionId,
                districtId: '',
              }));
            }}
            className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
          >
            <option value="">{t('editor.selectOption')}</option>
            {filteredCities.map((c) => (
              <option key={c.cityId} value={c.cityId}>
                {lang === 'en' ? c.nameEn : c.nameAr}
              </option>
            ))}
          </select>
        </div>

        {filteredDistricts.length > 0 && (
          <div className="space-y-1">
            <label htmlFor={`${prefix}-district`} className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.district')}
            </label>
            <select
              id={`${prefix}-district`}
              name={`${prefix}District`}
              value={stop.districtId}
              onChange={(e) => onChange((prev) => ({ ...prev, districtId: e.target.value }))}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
            >
              <option value="">{t('editor.selectOption')}</option>
              {filteredDistricts.map((d) => (
                <option key={d.districtId} value={d.districtId}>
                  {lang === 'en' ? d.nameEn : d.nameAr}
                </option>
              ))}
            </select>
          </div>
        )}

        {filteredHubs.length > 0 && (
          <div className="space-y-1">
            <label htmlFor={`${prefix}-hub`} className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.logisticsHub')}
            </label>
            <select
              id={`${prefix}-hub`}
              name={`${prefix}Hub`}
              value={stop.logisticsHubId}
              onChange={(e) => onChange((prev) => ({ ...prev, logisticsHubId: e.target.value }))}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
            >
              <option value="">{t('editor.selectOption')}</option>
              {filteredHubs.map((h) => (
                <option key={h.hubId} value={h.hubId}>
                  {lang === 'en' ? h.nameEn : h.nameAr}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor={`${prefix}-facility`} className="block text-[12.5px] font-bold text-ink-secondary">
            {t('editor.facilityName')}
          </label>
          <input
            id={`${prefix}-facility`}
            name={`${prefix}Facility`}
            type="text"
            value={stop.facilityName}
            onChange={(e) => onChange((prev) => ({ ...prev, facilityName: e.target.value }))}
            className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={`${prefix}-address`} className="block text-[12.5px] font-bold text-ink-secondary">
            {t('editor.addressLine')}
          </label>
          <input
            id={`${prefix}-address`}
            name={`${prefix}Address`}
            type="text"
            value={stop.addressLine}
            onChange={(e) => onChange((prev) => ({ ...prev, addressLine: e.target.value }))}
            className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={`${prefix}-contact-name`} className="block text-[12.5px] font-bold text-ink-secondary">
            {side === 'pickup' ? t('editor.pickupContactName') : t('editor.dropoffContactName')}
          </label>
          <input
            id={`${prefix}-contact-name`}
            name={`${prefix}ContactName`}
            type="text"
            value={stop.contactName}
            onChange={(e) => onChange((prev) => ({ ...prev, contactName: e.target.value }))}
            className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor={`${prefix}-contact-phone`} className="block text-[12.5px] font-bold text-ink-secondary">
            {side === 'pickup' ? t('editor.pickupContactPhone') : t('editor.dropoffContactPhone')}
          </label>
          <input
            id={`${prefix}-contact-phone`}
            name={`${prefix}ContactPhone`}
            dir="ltr"
            type="tel"
            placeholder="+96777xxxxxxx"
            value={stop.contactPhone}
            onChange={(e) => onChange((prev) => ({ ...prev, contactPhone: e.target.value }))}
            className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] tabular-nums text-ink outline-none focus:border-primary"
          />
        </div>
      </div>

      <OutboundStopMapPicker
        label={title}
        latitude={stop.latitude}
        longitude={stop.longitude}
        centerHint={centerHint}
        lang={lang}
        onPick={(lat, lng) => onChange((prev) => ({ ...prev, latitude: lat, longitude: lng }))}
      />
    </div>
  );
}

export function OutboundStepClientAndLocations({
  lang,
  catalogs,
  savedLocations,
  clientName,
  clientRef,
  pickup,
  dropoff,
  onChangeClientName,
  onChangeClientRef,
  onChangePickup,
  onChangeDropoff,
  onApplySavedLocation,
}: OutboundStepClientAndLocationsProps) {
  const { t } = useTranslation('outboundLoads');

  return (
    <div className="space-y-5">
      {/* Compact Private Client Card */}
      <section className="partner-surface-card space-y-3.5 rounded-[16px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="icon-chip icon-chip--primary">
              <AppIcon name="lock" size="xs" />
            </span>
            <h2 className="text-[15px] font-extrabold text-ink">
              {t('editor.clientSection')}
            </h2>
          </div>
          <span className="rounded-full border border-primary-border bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary-text">
            {t('editor.clientPrivateTag')}
          </span>
        </div>

        <div className="grid gap-3.5 md:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="outbound-client-name" className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.clientName')} *
            </label>
            <input
              id="outbound-client-name"
              name="externalClientName"
              type="text"
              value={clientName}
              onChange={(e) => onChangeClientName(e.target.value)}
              placeholder={t('editor.clientNamePlaceholder')}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="outbound-client-ref" className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.clientRef')}
            </label>
            <input
              id="outbound-client-ref"
              name="externalClientReference"
              type="text"
              dir="ltr"
              value={clientRef}
              onChange={(e) => onChangeClientRef(e.target.value)}
              placeholder={t('editor.clientRefPlaceholder')}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 font-mono text-[13px] text-ink outline-none focus:border-primary"
            />
          </div>
        </div>
      </section>

      {/* Pickup & Dropoff Cards with Interactive MapLibre Pin Pickers */}
      <div className="grid gap-5 xl:grid-cols-2">
        <StopEditorCard
          side="pickup"
          title={t('editor.pickupCardTitle')}
          stop={pickup}
          lang={lang}
          catalogs={catalogs}
          savedLocations={savedLocations}
          onChange={onChangePickup}
          onApplySaved={(loc) => onApplySavedLocation('pickup', loc)}
        />
        <StopEditorCard
          side="dropoff"
          title={t('editor.dropoffCardTitle')}
          stop={dropoff}
          lang={lang}
          catalogs={catalogs}
          savedLocations={savedLocations}
          onChange={onChangeDropoff}
          onApplySaved={(loc) => onApplySavedLocation('dropoff', loc)}
        />
      </div>
    </div>
  );
}
