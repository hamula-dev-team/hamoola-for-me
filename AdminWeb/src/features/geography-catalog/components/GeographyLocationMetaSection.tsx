import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormFieldShell } from '../../../shared/components/form/FormFieldShell.tsx';
import type { GeographyFormField } from '../schemas/geographyValidation.ts';
import type {
  CityDto,
  LocalUnitKind,
  LogisticsHubKind,
  RegionDto,
  SettlementKind,
} from '../types/geography.types.ts';
import { normalizeSearchText } from '../utils/arabicTextUtils.ts';
import type {
  FieldErrorLookup,
  FieldUpdater,
  UnifiedGeoFieldsState,
} from '../utils/geographyFormModel.ts';

export interface GeographyLocationMetaSectionProps {
  level: 'countries' | 'regions' | 'cities' | 'districts' | 'logistics-hubs';
  isProtectedOther: boolean;
  form: UnifiedGeoFieldsState;
  countryRegions: RegionDto[];
  selectedRegionId: string;
  availableCitiesInScope: CityDto[];
  showRegionSelector: boolean;
  onChangeRegionId: (regionId: string) => void;
  showDistrictCitySelector?: boolean;
  districtParentCities?: CityDto[];
  selectedDistrictCityId?: string;
  onChangeDistrictCityId?: (cityId: string) => void;
  updateField: FieldUpdater;
  clearErrorFor: (field: GeographyFormField) => void;
  errorFor: FieldErrorLookup;
}

/**
 * Shared clean form metadata block for Cities, Districts, Logistics Hubs, and Regions
 * with searchable city linking and non-locked Governorate/District assignment.
 */
export function GeographyLocationMetaSection({
  level,
  isProtectedOther,
  form,
  countryRegions,
  selectedRegionId,
  availableCitiesInScope,
  showRegionSelector,
  onChangeRegionId,
  showDistrictCitySelector = false,
  districtParentCities = [],
  selectedDistrictCityId = '',
  onChangeDistrictCityId,
  updateField,
  clearErrorFor,
  errorFor,
}: GeographyLocationMetaSectionProps) {
  const { t, i18n } = useTranslation('geography');
  const isEn = i18n.language.startsWith('en');
  const [cityFilter, setCityFilter] = useState('');

  const regionsById = useMemo(
    () => new Map(countryRegions.map((r) => [r.regionId, r])),
    [countryRegions],
  );

  const filteredHubCities = useMemo(() => {
    const active = availableCitiesInScope.filter((c) => !c.isOtherOption);
    const nq = normalizeSearchText(cityFilter);
    if (!nq) return active;
    return active.filter((c) =>
      normalizeSearchText(`${c.nameAr} ${c.nameEn}`).includes(nq),
    );
  }, [availableCitiesInScope, cityFilter]);

  return (
    <div className="space-y-3">
      {showRegionSelector && countryRegions.length > 0 && (
        <FormFieldShell id="geo-target-region" label={t('drawer.regionSelectorLabel')}>
          <SearchableSelect
            id="geo-target-region"
            name="targetRegionId"
            value={selectedRegionId}
            onValueChange={(value) => onChangeRegionId(value)}
            className="admin-input px-3 text-[13.5px] font-semibold"
          >
            <option value="">{t('drawer.chooseRegionOption')}</option>
            {countryRegions.map((r) => {
              const parent = r.parentRegionId ? regionsById.get(r.parentRegionId) : null;
              const name = isEn ? r.nameEn : r.nameAr;
              const parentName = parent ? (isEn ? parent.nameEn : parent.nameAr) : null;
              return (
                <option key={r.regionId} value={r.regionId}>
                  {parentName ? `${parentName} ← ${name}` : name}
                </option>
              );
            })}
          </SearchableSelect>
        </FormFieldShell>
      )}

      {level === 'cities' && !isProtectedOther && (
        <FormFieldShell id="geo-settlement-kind" label={t('fields.settlementKind')}>
          <SearchableSelect
            id="geo-settlement-kind"
            name="settlementKind"
            value={form.settlementKind}
            onValueChange={(value) => updateField('settlementKind', value as SettlementKind)}
            className="admin-input px-3.5 text-[14px]"
          >
            <option value="City">{t('kinds.settlementCity')}</option>
            <option value="TownOrVillage">{t('kinds.settlementTownOrVillage')}</option>
          </SearchableSelect>
        </FormFieldShell>
      )}

      {level === 'districts' && !isProtectedOther && (
        <div className="space-y-1.5">
          {showDistrictCitySelector && (
            <FormFieldShell
              id="geo-district-parent-city"
              label={t('fields.parentCityRequiredForDistrict')}
              error={errorFor('cityId' as GeographyFormField)}
            >
              <SearchableSelect
                id="geo-district-parent-city"
                name="districtParentCityId"
                value={selectedDistrictCityId}
                onValueChange={(value) => {
                  clearErrorFor('cityId' as GeographyFormField);
                  onChangeDistrictCityId?.(value);
                }}
                className="admin-input px-3.5 text-[14px]"
              >
                <option value="">{t('fields.selectCityFirst')}</option>
                {districtParentCities
                  .filter((c) => !c.isOtherOption && c.isActive)
                  .map((c) => (
                    <option key={c.cityId} value={c.cityId}>
                      {isEn ? c.nameEn : c.nameAr}
                    </option>
                  ))}
              </SearchableSelect>
            </FormFieldShell>
          )}
          <FormFieldShell id="geo-local-unit-kind" label={t('fields.localUnitKind')}>
            <SearchableSelect
              id="geo-local-unit-kind"
              name="localUnitKind"
              value={form.localUnitKind}
              onValueChange={(value) => updateField('localUnitKind', value as LocalUnitKind)}
              className="admin-input px-3.5 text-[14px]"
            >
              <option value="Neighborhood">{t('kinds.localNeighborhood')}</option>
              <option value="UzlahOrSector">{t('kinds.localUzlahOrSector')}</option>
            </SearchableSelect>
          </FormFieldShell>
          {form.localUnitKind === 'UzlahOrSector' && (
            <p className="rounded-[10px] border border-warning-border bg-notice-soft px-3 py-2 text-[12px] font-medium text-notice-strong">
              {t('hints.uzlahWarning')}
            </p>
          )}
        </div>
      )}

      {level === 'logistics-hubs' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <FormFieldShell id="geo-hub-kind" label={t('fields.hubKind')} error={errorFor('hubKind')}>
            <SearchableSelect
              id="geo-hub-kind"
              name="hubKind"
              value={form.hubKind}
              onFocus={() => clearErrorFor('hubKind')}
              onValueChange={(value) => updateField('hubKind', value as LogisticsHubKind)}
              className="admin-input px-3 text-[13.5px]"
            >
              <option value="Port">{t('kinds.hubPort')}</option>
              <option value="BorderCrossing">{t('kinds.hubBorderCrossing')}</option>
              <option value="IndustrialZone">{t('kinds.hubIndustrialZone')}</option>
            </SearchableSelect>
          </FormFieldShell>

          <FormFieldShell id="geo-hub-city" label={t('fields.linkedCityOptional')}>
            <div className="space-y-1">
              {availableCitiesInScope.length > 8 && (
                <input
                  id="geo-hub-city-filter"
                  name="hubCityFilter"
                  type="text"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  placeholder={t('filters.searchByLevel.cities')}
                  className="min-h-[32px] w-full rounded-[8px] border border-line bg-surface px-2.5 text-[12px] text-ink outline-none focus:border-primary"
                />
              )}
              <SearchableSelect
                id="geo-hub-city"
                name="hubCityId"
                value={form.hubCityId}
                onValueChange={(value) => updateField('hubCityId', value)}
                className="admin-input px-3 text-[13.5px]"
              >
                <option value="">{t('fields.directRegionAssociation')}</option>
                {filteredHubCities.map((c) => (
                  <option key={c.cityId} value={c.cityId}>
                    {isEn ? c.nameEn : c.nameAr}
                  </option>
                ))}
              </SearchableSelect>
            </div>
          </FormFieldShell>
        </div>
      )}

      <FormFieldShell id="geo-name-ar" label={t('fields.nameAr')} error={errorFor('nameAr')}>
        <input
          id="geo-name-ar"
          name="nameAr"
          type="text"
          dir="rtl"
          value={form.nameAr}
          onFocus={() => clearErrorFor('nameAr')}
          onChange={(e) => updateField('nameAr', e.target.value)}
          className={`admin-input px-3.5 text-[14px] ${errorFor('nameAr') ? 'admin-input--error' : ''}`}
        />
      </FormFieldShell>

      <FormFieldShell
        id="geo-name-en"
        label={t('fields.nameEn')}
        error={errorFor('nameEn')}
        hint={level !== 'countries' ? t('drawer.englishFallbackHint') : undefined}
      >
        <input
          id="geo-name-en"
          name="nameEn"
          type="text"
          dir="ltr"
          value={form.nameEn}
          onFocus={() => clearErrorFor('nameEn')}
          onChange={(e) => updateField('nameEn', e.target.value)}
          className={`admin-input px-3.5 text-[14px] ${errorFor('nameEn') ? 'admin-input--error' : ''}`}
        />
      </FormFieldShell>

      {(level === 'cities' || level === 'logistics-hubs') && !isProtectedOther && (
        <FormFieldShell
          id="geo-time-zone-id"
          label={t('fields.timeZoneId')}
          hint={t('drawer.timeZoneIdHint')}
        >
          <input
            id="geo-time-zone-id"
            name="timeZoneId"
            type="text"
            dir="ltr"
            maxLength={100}
            value={form.timeZoneId}
            placeholder="Asia/Riyadh"
            onChange={(e) => updateField('timeZoneId', e.target.value)}
            className="admin-input px-3.5 text-[14px]"
          />
        </FormFieldShell>
      )}
    </div>
  );
}
