import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { SlideOverDrawer } from '../../../shared/components/ui/SlideOverDrawer.tsx';
import { FormFieldShell } from '../../cargo-catalogs/components/FormFieldShell.tsx';
import {
  type GeoValidationError,
  type GeographyFormField,
  validateCitySequential,
  validateCountrySequential,
  validateDistrictSequential,
  validateRegionSequential,
} from '../schemas/geographyValidation.ts';
import {
  type AnyGeographyRow,
  type CityDto,
  type CityFormInput,
  type CountryDto,
  type CountryFormInput,
  type DistrictDto,
  type DistrictFormInput,
  type GeographyLevel,
  type RegionDto,
  type RegionFormInput,
  getGeographyRowId,
  isGeographyRowProtected,
} from '../types/geography.types.ts';

export type GeographySubmitPayload =
  | { level: 'countries'; payload: CountryFormInput }
  | { level: 'regions'; payload: RegionFormInput }
  | { level: 'cities'; payload: CityFormInput }
  | { level: 'districts'; payload: DistrictFormInput };

export interface GeographyFormDrawerProps {
  open: boolean;
  level: GeographyLevel;
  editingItem: AnyGeographyRow | null;
  parentCountryId: string | null;
  parentRegionId: string | null;
  parentCity: CityDto | null;
  prefillName: string | null;
  nextSortOrder: number;
  submitting: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onSubmit: (result: GeographySubmitPayload) => Promise<void>;
}

/**
 * Key-mounted End-side Slide-over Drawer handling Create/Edit uniformly across
 * Countries, Regions, Cities, and Districts (including Custom Suggestion promotion).
 */
export function GeographyFormDrawer({
  open,
  level,
  editingItem,
  parentCountryId,
  parentRegionId,
  parentCity,
  prefillName,
  nextSortOrder,
  submitting,
  serverError,
  onDirtyChange,
  onClose,
  onSubmit,
}: GeographyFormDrawerProps) {
  const { t, i18n } = useTranslation(['geography', 'common']);
  const isCreate = editingItem === null;
  const isEn = i18n.language.startsWith('en');

  const displayName = editingItem
    ? isEn
      ? editingItem.nameEn
      : editingItem.nameAr
    : '';

  const titleKeyMap: Record<GeographyLevel, { create: string; edit: string }> =
    {
      countries: {
        create: 'geography:drawer.createCountry',
        edit: 'geography:drawer.editCountry',
      },
      regions: {
        create: 'geography:drawer.createRegion',
        edit: 'geography:drawer.editRegion',
      },
      cities: {
        create: 'geography:drawer.createCity',
        edit: 'geography:drawer.editCity',
      },
      districts: {
        create: 'geography:drawer.createDistrict',
        edit: 'geography:drawer.editDistrict',
      },
    };

  const title = isCreate
    ? t(titleKeyMap[level].create)
    : t(titleKeyMap[level].edit, { name: displayName });

  const formKey = editingItem
    ? getGeographyRowId(level, editingItem)
    : `create-${level}-${prefillName ?? ''}-${nextSortOrder}`;

  return (
    <SlideOverDrawer
      open={open}
      title={title}
      closeAriaLabel={t('geography:drawer.closeAria')}
      onClose={onClose}
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] border border-line bg-surface px-4 text-[14px] font-semibold text-ink hover:border-ink-faint disabled:opacity-60"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="geography-entity-form"
            disabled={submitting}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[12px] bg-primary px-5 text-[14px] font-bold text-on-accent transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCreate ? t('common:actions.create') : t('common:actions.save')}
          </button>
        </div>
      }
    >
      {open && (
        <GeographyFormBody
          key={formKey}
          level={level}
          editingItem={editingItem}
          parentCountryId={parentCountryId}
          parentRegionId={parentRegionId}
          parentCity={parentCity}
          prefillName={prefillName}
          nextSortOrder={nextSortOrder}
          serverError={serverError}
          onDirtyChange={onDirtyChange}
          onSubmit={onSubmit}
        />
      )}
    </SlideOverDrawer>
  );
}

interface UnifiedGeoFieldsState {
  isoAlpha2: string;
  isoAlpha3: string;
  dialCode: string;
  nameAr: string;
  nameEn: string;
  centerLatitude: string;
  centerLongitude: string;
  geofenceRadiusKm: string;
  sortOrder: number;
}

function buildInitialGeoFields(
  level: GeographyLevel,
  editingItem: AnyGeographyRow | null,
  parentCity: CityDto | null,
  prefillName: string | null,
  nextSortOrder: number,
): UnifiedGeoFieldsState {
  if (!editingItem) {
    return {
      isoAlpha2: '',
      isoAlpha3: '',
      dialCode: '+',
      nameAr: prefillName ?? '',
      nameEn: '',
      centerLatitude:
        level === 'cities'
          ? '15.3694'
          : level === 'districts' && parentCity
            ? String(parentCity.centerLatitude)
            : '',
      centerLongitude:
        level === 'cities'
          ? '44.1910'
          : level === 'districts' && parentCity
            ? String(parentCity.centerLongitude)
            : '',
      geofenceRadiusKm: level === 'cities' ? '25' : '',
      sortOrder: nextSortOrder,
    };
  }

  if (level === 'countries') {
    const c = editingItem as CountryDto;
    return {
      isoAlpha2: c.isoAlpha2,
      isoAlpha3: c.isoAlpha3,
      dialCode: c.dialCode,
      nameAr: c.nameAr,
      nameEn: c.nameEn,
      centerLatitude: '',
      centerLongitude: '',
      geofenceRadiusKm: '',
      sortOrder: c.sortOrder,
    };
  }
  if (level === 'regions') {
    const r = editingItem as RegionDto;
    return {
      isoAlpha2: '',
      isoAlpha3: '',
      dialCode: '',
      nameAr: r.nameAr,
      nameEn: r.nameEn,
      centerLatitude: '',
      centerLongitude: '',
      geofenceRadiusKm: '',
      sortOrder: r.sortOrder,
    };
  }
  if (level === 'cities') {
    const city = editingItem as CityDto;
    return {
      isoAlpha2: '',
      isoAlpha3: '',
      dialCode: '',
      nameAr: city.nameAr,
      nameEn: city.nameEn,
      centerLatitude: String(city.centerLatitude),
      centerLongitude: String(city.centerLongitude),
      geofenceRadiusKm: String(city.geofenceRadiusKm),
      sortOrder: city.sortOrder,
    };
  }
  const dist = editingItem as DistrictDto;
  return {
    isoAlpha2: '',
    isoAlpha3: '',
    dialCode: '',
    nameAr: dist.nameAr,
    nameEn: dist.nameEn,
    centerLatitude: dist.centerLatitude !== null ? String(dist.centerLatitude) : '',
    centerLongitude:
      dist.centerLongitude !== null ? String(dist.centerLongitude) : '',
    geofenceRadiusKm:
      dist.geofenceRadiusKm !== null ? String(dist.geofenceRadiusKm) : '',
    sortOrder: dist.sortOrder,
  };
}

function GeographyFormBody({
  level,
  editingItem,
  parentCountryId,
  parentRegionId,
  parentCity,
  prefillName,
  nextSortOrder,
  serverError,
  onDirtyChange,
  onSubmit,
}: Pick<
  GeographyFormDrawerProps,
  | 'level'
  | 'editingItem'
  | 'parentCountryId'
  | 'parentRegionId'
  | 'parentCity'
  | 'prefillName'
  | 'nextSortOrder'
  | 'serverError'
  | 'onDirtyChange'
  | 'onSubmit'
>) {
  const { t } = useTranslation('geography');
  const isCreate = editingItem === null;
  const isProtectedOther = editingItem
    ? isGeographyRowProtected(level, editingItem)
    : false;

  const [form, setForm] = useState<UnifiedGeoFieldsState>(() =>
    buildInitialGeoFields(
      level,
      editingItem,
      parentCity,
      prefillName,
      nextSortOrder,
    ),
  );
  const [validationError, setValidationError] =
    useState<GeoValidationError | null>(null);

  const updateField = <K extends keyof UnifiedGeoFieldsState>(
    key: K,
    val: UnifiedGeoFieldsState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    onDirtyChange(true);
  };

  const clearErrorFor = (field: GeographyFormField) => {
    setValidationError((prev) => (prev?.field === field ? null : prev));
  };

  const errorFor = (field: GeographyFormField) =>
    validationError?.field === field ? t(validationError.messageKey) : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (level === 'countries') {
      const payload: CountryFormInput = {
        isoAlpha2: form.isoAlpha2.trim().toUpperCase(),
        isoAlpha3: form.isoAlpha3.trim().toUpperCase(),
        dialCode: form.dialCode.trim(),
        nameAr: form.nameAr.trim(),
        nameEn: form.nameEn.trim(),
        sortOrder: form.sortOrder,
      };
      const err = validateCountrySequential(payload, isCreate);
      if (err) {
        setValidationError(err);
        return;
      }
      setValidationError(null);
      await onSubmit({ level: 'countries', payload });
      return;
    }

    if (level === 'regions') {
      const payload: RegionFormInput = {
        countryId: parentCountryId ?? '',
        nameAr: form.nameAr.trim(),
        nameEn: form.nameEn.trim(),
        sortOrder: form.sortOrder,
      };
      const err = validateRegionSequential(payload);
      if (err) {
        setValidationError(err);
        return;
      }
      setValidationError(null);
      await onSubmit({ level: 'regions', payload });
      return;
    }

    if (level === 'cities') {
      const payload: CityFormInput = {
        regionId: parentRegionId ?? '',
        nameAr: form.nameAr.trim(),
        nameEn: form.nameEn.trim(),
        centerLatitude: form.centerLatitude.trim(),
        centerLongitude: form.centerLongitude.trim(),
        geofenceRadiusKm: form.geofenceRadiusKm.trim(),
        sortOrder: form.sortOrder,
      };
      const err = validateCitySequential(payload);
      if (err) {
        setValidationError(err);
        return;
      }
      setValidationError(null);
      await onSubmit({ level: 'cities', payload });
      return;
    }

    const payload: DistrictFormInput = {
      cityId: parentCity?.cityId ?? '',
      nameAr: form.nameAr.trim(),
      nameEn: form.nameEn.trim(),
      centerLatitude: form.centerLatitude.trim(),
      centerLongitude: form.centerLongitude.trim(),
      geofenceRadiusKm: form.geofenceRadiusKm.trim(),
      sortOrder: form.sortOrder,
    };
    const err = validateDistrictSequential(payload);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    await onSubmit({ level: 'districts', payload });
  };

  return (
    <form
      id="geography-entity-form"
      noValidate
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4"
    >
      {isProtectedOther && (
        <div className="flex items-start gap-2.5 rounded-[12px] border border-warning-border bg-notice-soft p-3 text-[12.5px] font-semibold text-notice-strong">
          <AppIcon name="lock" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('drawer.protectedOtherNote')}</span>
        </div>
      )}

      {isCreate && (level === 'regions' || level === 'cities') && (
        <div className="flex items-start gap-2.5 rounded-[12px] border border-primary-border bg-primary-soft/60 p-3 text-[12.5px] font-semibold text-primary-deep">
          <AppIcon name="info" size="sm" className="mt-0.5 shrink-0" />
          <span>{t('drawer.autoOtherHint')}</span>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="rounded-[12px] border border-danger-border bg-danger-soft p-3 text-[13px] font-semibold text-danger-strong"
        >
          {serverError}
        </div>
      )}

      {level === 'countries' && (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FormFieldShell
              id="geo-iso2"
              label={t('fields.isoAlpha2')}
              hint={!isCreate ? t('drawer.isoImmutableNote') : undefined}
              error={errorFor('isoAlpha2')}
            >
              <input
                id="geo-iso2"
                name="isoAlpha2"
                type="text"
                maxLength={2}
                dir="ltr"
                disabled={!isCreate}
                value={form.isoAlpha2}
                onFocus={() => clearErrorFor('isoAlpha2')}
                onChange={(e) =>
                  updateField('isoAlpha2', e.target.value.toUpperCase())
                }
                placeholder="YE"
                className={`admin-input px-3.5 font-mono text-[14px] ${
                  !isCreate
                    ? 'cursor-not-allowed bg-surface-subtle text-ink-muted'
                    : ''
                } ${errorFor('isoAlpha2') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>

            <FormFieldShell
              id="geo-iso3"
              label={t('fields.isoAlpha3')}
              error={errorFor('isoAlpha3')}
            >
              <input
                id="geo-iso3"
                name="isoAlpha3"
                type="text"
                maxLength={3}
                dir="ltr"
                disabled={!isCreate}
                value={form.isoAlpha3}
                onFocus={() => clearErrorFor('isoAlpha3')}
                onChange={(e) =>
                  updateField('isoAlpha3', e.target.value.toUpperCase())
                }
                placeholder="YEM"
                className={`admin-input px-3.5 font-mono text-[14px] ${
                  !isCreate
                    ? 'cursor-not-allowed bg-surface-subtle text-ink-muted'
                    : ''
                } ${errorFor('isoAlpha3') ? 'admin-input--error' : ''}`}
              />
            </FormFieldShell>
          </div>

          <FormFieldShell
            id="geo-dial-code"
            label={t('fields.dialCode')}
            error={errorFor('dialCode')}
          >
            <input
              id="geo-dial-code"
              name="dialCode"
              type="text"
              dir="ltr"
              value={form.dialCode}
              onFocus={() => clearErrorFor('dialCode')}
              onChange={(e) => updateField('dialCode', e.target.value)}
              placeholder="+967"
              className={`admin-input px-3.5 font-mono text-[14px] tabular-nums ${
                errorFor('dialCode') ? 'admin-input--error' : ''
              }`}
            />
          </FormFieldShell>
        </>
      )}

      <FormFieldShell
        id="geo-name-ar"
        label={t('fields.nameAr')}
        error={errorFor('nameAr')}
      >
        <input
          id="geo-name-ar"
          name="nameAr"
          type="text"
          dir="rtl"
          value={form.nameAr}
          onFocus={() => clearErrorFor('nameAr')}
          onChange={(e) => updateField('nameAr', e.target.value)}
          className={`admin-input px-3.5 text-[14.5px] ${
            errorFor('nameAr') ? 'admin-input--error' : ''
          }`}
        />
      </FormFieldShell>

      <FormFieldShell
        id="geo-name-en"
        label={t('fields.nameEn')}
        error={errorFor('nameEn')}
      >
        <input
          id="geo-name-en"
          name="nameEn"
          type="text"
          dir="ltr"
          value={form.nameEn}
          onFocus={() => clearErrorFor('nameEn')}
          onChange={(e) => updateField('nameEn', e.target.value)}
          className={`admin-input px-3.5 text-[14.5px] ${
            errorFor('nameEn') ? 'admin-input--error' : ''
          }`}
        />
      </FormFieldShell>

      {(level === 'cities' || level === 'districts') && !isProtectedOther && (
        <>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <FormFieldShell
              id="geo-lat"
              label={t('fields.centerLatitude')}
              error={errorFor('centerLatitude')}
            >
              <input
                id="geo-lat"
                name="centerLatitude"
                type="number"
                step="0.000001"
                dir="ltr"
                value={form.centerLatitude}
                onFocus={() => clearErrorFor('centerLatitude')}
                onChange={(e) => updateField('centerLatitude', e.target.value)}
                className={`admin-input px-3.5 font-mono text-[14px] tabular-nums ${
                  errorFor('centerLatitude') ? 'admin-input--error' : ''
                }`}
              />
            </FormFieldShell>

            <FormFieldShell
              id="geo-lng"
              label={t('fields.centerLongitude')}
              error={errorFor('centerLongitude')}
            >
              <input
                id="geo-lng"
                name="centerLongitude"
                type="number"
                step="0.000001"
                dir="ltr"
                value={form.centerLongitude}
                onFocus={() => clearErrorFor('centerLongitude')}
                onChange={(e) => updateField('centerLongitude', e.target.value)}
                className={`admin-input px-3.5 font-mono text-[14px] tabular-nums ${
                  errorFor('centerLongitude') ? 'admin-input--error' : ''
                }`}
              />
            </FormFieldShell>
          </div>

          <FormFieldShell
            id="geo-radius"
            label={t('fields.geofenceRadiusKm')}
            error={errorFor('geofenceRadiusKm')}
          >
            <input
              id="geo-radius"
              name="geofenceRadiusKm"
              type="number"
              step="0.5"
              min="0.5"
              dir="ltr"
              value={form.geofenceRadiusKm}
              onFocus={() => clearErrorFor('geofenceRadiusKm')}
              onChange={(e) => updateField('geofenceRadiusKm', e.target.value)}
              className={`admin-input px-3.5 font-mono text-[14px] tabular-nums ${
                errorFor('geofenceRadiusKm') ? 'admin-input--error' : ''
              }`}
            />
          </FormFieldShell>
        </>
      )}

      <FormFieldShell
        id="geo-sort-order"
        label={t('fields.sortOrder')}
        error={errorFor('sortOrder')}
      >
        <input
          id="geo-sort-order"
          name="sortOrder"
          type="number"
          min={0}
          dir="ltr"
          value={form.sortOrder}
          onFocus={() => clearErrorFor('sortOrder')}
          onChange={(e) => updateField('sortOrder', Number(e.target.value || 0))}
          className={`admin-input px-3.5 tabular-nums text-[14.5px] ${
            errorFor('sortOrder') ? 'admin-input--error' : ''
          }`}
        />
      </FormFieldShell>
    </form>
  );
}
