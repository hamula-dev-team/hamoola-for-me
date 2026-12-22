import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormFieldShell } from '../../../shared/components/form/FormFieldShell.tsx';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  CUSTOM_HIERARCHY_PRESET_ID,
  PRIMARY_REGION_LABEL_PRESETS,
  SECONDARY_REGION_LABEL_PRESETS,
  findMatchingPrimaryPresetId,
  findMatchingSecondaryPresetId,
} from '../data/adminHierarchyPresets.ts';
import type { GeographyFormField } from '../schemas/geographyValidation.ts';
import {
  WORLD_COUNTRIES_CATALOG,
  fetchCountryBoundary,
  type FetchedBoundaryResult,
  type WorldCountryEntry,
} from '../services/boundaryLookupService.ts';
import type { BoundaryQuality } from '../types/geography.types.ts';
import { normalizeSearchText } from '../utils/arabicTextUtils.ts';
import type {
  FieldErrorLookup,
  FieldUpdater,
  UnifiedGeoFieldsState,
} from '../utils/geographyFormModel.ts';
import { NationalFlagBadge } from './NationalFlagBadge.tsx';
import { InteractiveGeofenceMap } from './InteractiveGeofenceMap.tsx';

interface CountryIdentityFieldsProps {
  form: UnifiedGeoFieldsState;
  isCreate: boolean;
  updateField: FieldUpdater;
  clearErrorFor: (field: GeographyFormField) => void;
  errorFor: FieldErrorLookup;
  onSelectWorldCountry?: (entry: WorldCountryEntry) => void;
}

/**
 * Global World Country directory search + balanced ISO2/ISO3/Dial-Code fields for CenteredModal.
 */
export function GeographyCountryIdentityFields({
  form,
  isCreate,
  updateField,
  clearErrorFor,
  errorFor,
  onSelectWorldCountry,
}: CountryIdentityFieldsProps) {
  const { t, i18n } = useTranslation('geography');
  const isEn = i18n.language.startsWith('en');
  const [countrySearch, setCountrySearch] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const matchingCountries = useMemo(() => {
    const q = normalizeSearchText(countrySearch);
    if (!q) return WORLD_COUNTRIES_CATALOG.slice(0, 12);
    return WORLD_COUNTRIES_CATALOG.filter(
      (c) =>
        normalizeSearchText(c.nameAr).includes(q) ||
        normalizeSearchText(c.nameEn).includes(q) ||
        c.iso2.toLowerCase().includes(q) ||
        c.iso3.toLowerCase().includes(q) ||
        c.dialCode.toLowerCase().includes(q),
    ).slice(0, 10);
  }, [countrySearch]);

  const handlePickCountry = (entry: WorldCountryEntry) => {
    setCountrySearch(isEn ? entry.nameEn : entry.nameAr);
    setDropdownOpen(false);
    clearErrorFor('isoAlpha2');
    clearErrorFor('isoAlpha3');
    clearErrorFor('dialCode');
    clearErrorFor('nameAr');
    clearErrorFor('nameEn');
    onSelectWorldCountry?.(entry);
  };

  return (
    <div className="space-y-3">
      {isCreate && onSelectWorldCountry && (
        <div ref={searchBoxRef} className="relative">
          <FormFieldShell
            id="geo-world-country-search"
            label={t('drawer.countryGlobalSearchLabel')}
          >
            <div className="relative">
              <AppIcon
                name="search"
                size="sm"
                className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 text-ink-faint"
              />
              <input
                id="geo-world-country-search"
                name="worldCountrySearch"
                type="text"
                autoComplete="off"
                value={countrySearch}
                placeholder={t('drawer.countryGlobalSearchPlaceholder')}
                onFocus={() => setDropdownOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && dropdownOpen) {
                    e.preventDefault();
                    e.stopPropagation();
                    setDropdownOpen(false);
                  }
                }}
                onBlur={(e) => {
                  if (!searchBoxRef.current?.contains(e.relatedTarget as Node | null)) {
                    setDropdownOpen(false);
                  }
                }}
                onChange={(e) => {
                  setCountrySearch(e.target.value);
                  setDropdownOpen(true);
                }}
                className="admin-input ps-9 pe-8 text-[13.5px]"
              />
              {countrySearch.length > 0 && (
                <button
                  type="button"
                  aria-label={t('inspector.clearSearch')}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setCountrySearch('');
                    setDropdownOpen(true);
                  }}
                  className="absolute top-1/2 end-2 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-ink-muted hover:bg-surface-subtle hover:text-ink"
                >
                  <AppIcon name="close" size="xs" />
                </button>
              )}
            </div>
          </FormFieldShell>

          {dropdownOpen && (
            <div className="absolute z-30 mt-1 max-h-52 w-full overflow-y-auto rounded-[12px] border border-line bg-surface p-1 shadow-xl">
              {matchingCountries.length === 0 ? (
                <p className="px-3 py-2 text-[12px] font-medium text-ink-muted">
                  {t('drawer.countryNoMatch')}
                </p>
              ) : (
                matchingCountries.map((entry) => (
                  <button
                    key={entry.iso2}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handlePickCountry(entry)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[9px] px-2.5 py-2 text-start transition-colors hover:bg-surface-subtle"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <NationalFlagBadge isoAlpha2={entry.iso2} size="sm" />
                      <span className="truncate text-[13px] font-bold text-ink">
                        {isEn ? entry.nameEn : entry.nameAr}
                      </span>
                    </div>
                    <span
                      dir="ltr"
                      className="shrink-0 font-mono text-[11.5px] font-semibold text-ink-muted tabular-nums"
                    >
                      {entry.iso2} • {entry.dialCode}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2.5">
        <FormFieldShell
          id="geo-iso2"
          label={t('fields.isoAlpha2')}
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
            onChange={(e) => updateField('isoAlpha2', e.target.value.toUpperCase())}
            placeholder="OM"
            className={`admin-input px-3 font-mono text-[14px] ${
              !isCreate ? 'cursor-not-allowed bg-surface-subtle text-ink-muted' : ''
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
            onChange={(e) => updateField('isoAlpha3', e.target.value.toUpperCase())}
            placeholder="OMN"
            className={`admin-input px-3 font-mono text-[14px] ${
              !isCreate ? 'cursor-not-allowed bg-surface-subtle text-ink-muted' : ''
            } ${errorFor('isoAlpha3') ? 'admin-input--error' : ''}`}
          />
        </FormFieldShell>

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
            placeholder="+968"
            className={`admin-input px-3 font-mono text-[14px] tabular-nums ${
              errorFor('dialCode') ? 'admin-input--error' : ''
            }`}
          />
        </FormFieldShell>
      </div>
    </div>
  );
}

interface CountryPreviewCardProps {
  form: UnifiedGeoFieldsState;
  isCreate: boolean;
  storedBoundaryQuality?: BoundaryQuality;
  storedBoundaryPreviewSvgPaths?: string[] | null;
  boundaryGeoJson?: string | null;
  countryIso2?: string | null;
}

/**
 * Live Table Row & Read-Only Stored Boundary Status Card for Centered Country Modal.
 */
export function GeographyCountryPreviewCard({
  form,
  isCreate,
  storedBoundaryQuality = 'None',
  storedBoundaryPreviewSvgPaths = null,
  boundaryGeoJson = null,
  countryIso2 = null,
}: CountryPreviewCardProps) {
  const { t, i18n } = useTranslation('geography');
  const isEn = i18n.language.startsWith('en');
  const [attempt, setAttempt] = useState(0);
  const [previewState, setPreviewState] = useState<{ key: string; result: FetchedBoundaryResult | null } | null>(null);
  const selectedCountry = useMemo(() => isCreate ? WORLD_COUNTRIES_CATALOG.find((entry) =>
    entry.iso2 === form.isoAlpha2.trim().toUpperCase() && entry.iso3 === form.isoAlpha3.trim().toUpperCase(),
  ) ?? null : null, [isCreate, form.isoAlpha2, form.isoAlpha3]);
  const previewKey = selectedCountry ? `${selectedCountry.iso3}:${attempt}` : '';
  useEffect(() => {
    if (!selectedCountry || !previewKey) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      setPreviewState({ key: previewKey, result: null });
    }, 15000);
    void fetchCountryBoundary(selectedCountry, controller.signal).then((result) => {
      if (!controller.signal.aborted) setPreviewState({ key: previewKey, result });
    }).catch(() => {
      if (!controller.signal.aborted) setPreviewState({ key: previewKey, result: null });
    }).finally(() => window.clearTimeout(timeout));
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [selectedCountry, previewKey]);
  const preview = previewState?.key === previewKey ? previewState.result : null;
  const previewFinished = Boolean(previewKey && previewState?.key === previewKey);
  const displayName =
    (isEn ? form.nameEn : form.nameAr).trim() ||
    (isEn ? form.nameAr : form.nameEn).trim() ||
    t('columns.country');

  return (
    <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-bold text-ink">
          {t('drawer.countryPreviewTitle')}
        </span>
      </div>

      {/* Simulated table row card */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-line-subtle bg-surface px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <NationalFlagBadge isoAlpha2={form.isoAlpha2} size="md" />
          <span className="truncate text-[14px] font-bold text-ink">{displayName}</span>
          {(form.isoAlpha2 || form.isoAlpha3) && (
            <code
              dir="ltr"
              className="rounded-[7px] bg-surface-subtle px-2 py-0.5 font-mono text-[11.5px] font-semibold text-ink-secondary"
            >
              {form.isoAlpha2 || '—'} / {form.isoAlpha3 || '—'}
            </code>
          )}
          {form.dialCode && (
            <span
              dir="ltr"
              className="font-mono text-[12px] font-semibold text-ink-muted tabular-nums"
            >
              {form.dialCode}
            </span>
          )}
        </div>

        {isCreate && (
          <StatusBadge label={t('badges.zeroCitiesWarning')} tone="warning" />
        )}
      </div>

      {isCreate ? (
        <div className="space-y-2" aria-live="polite">
          {preview && selectedCountry ? <>
            <InteractiveGeofenceMap readOnly countryIso2={selectedCountry.iso2}
              boundaryGeoJson={preview.normalizedJson} latitude={null} longitude={null} radiusKm={null}
              heightClassName="h-[240px]" showSearch={false} showRadiusSlider={false}
              onChangeCoords={() => undefined} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge label={t('drawer.countryPreviewUnapproved')} tone="warning" />
            </div>
            <p className="text-[12px] font-semibold text-ink-muted">{preview.sourceName} · {preview.sourceVersion}</p>
            <p className="text-[12px] text-ink-muted">{preview.attributionText} · {preview.licenseCode}</p>
            <p className="text-[12px] text-ink-muted">{t('drawer.countryPreviewReviewHint')}</p>
          </> : <p className="rounded-[10px] border border-line-subtle bg-surface px-3 py-2 text-[12px] font-medium text-ink-muted">
            {!selectedCountry ? t('drawer.countryPreviewSelect') : previewFinished
              ? t('drawer.countryPreviewUnavailable') : t('drawer.countryPreviewLoading')}
          </p>}
          {selectedCountry && previewFinished && !preview && <button type="button" onClick={() => setAttempt((n) => n + 1)}
            className="text-[13px] font-bold text-primary-text underline">{t('workspace.retry')}</button>}
        </div>
      ) : storedBoundaryQuality !== 'None' ? (
        <>
        {boundaryGeoJson && <InteractiveGeofenceMap readOnly countryIso2={countryIso2}
          boundaryGeoJson={boundaryGeoJson} latitude={null} longitude={null} radiusKm={null}
          heightClassName="h-[240px]" showSearch={false} showRadiusSlider={false}
          onChangeCoords={() => undefined} />}
        <div className="flex items-center justify-between gap-3 rounded-[12px] border border-primary-border/60 bg-surface px-3.5 py-2">
          {!boundaryGeoJson && storedBoundaryPreviewSvgPaths && storedBoundaryPreviewSvgPaths.length > 0 && (
            <svg
              width="140"
              height="64"
              viewBox="0 0 220 96"
              aria-hidden="true"
              className="shrink-0 text-primary-text"
            >
              {storedBoundaryPreviewSvgPaths.map((d, idx) => (
                <path
                  key={idx}
                  d={d}
                  fill="currentColor"
                  fillOpacity="0.16"
                  stroke="currentColor"
                  strokeWidth="1.75"
                />
              ))}
            </svg>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <StatusBadge label={t('readiness.qualityExact')} tone="success" />
            <p className="text-[11.5px] font-semibold leading-snug text-ink-secondary">
              {t('drawer.countryStoredBoundaryHint')}
            </p>
          </div>
        </div>
        </>
      ) : (
        <p className="rounded-[10px] border border-line-subtle bg-surface px-3 py-2 text-[12px] font-medium text-ink-muted">
          {t('drawer.countryNoAutoBoundaryHint')}
        </p>
      )}
    </div>
  );
}

interface CountryAdminLabelsSectionProps {
  form: UnifiedGeoFieldsState;
  updateField: FieldUpdater;
}

/**
 * Country administrative hierarchy labels (Level 1 + optional Level 2) with Hamoola Presets,
 * per-country smart auto-fill, and on-demand Custom manual inputs stored on administration.countries.
 */
export function GeographyCountryAdminLabels({
  form,
  updateField,
}: CountryAdminLabelsSectionProps) {
  const { t, i18n } = useTranslation('geography');
  const isEn = i18n.language.startsWith('en');

  const matchedL1 = findMatchingPrimaryPresetId(
    form.primaryRegionLabelAr,
    form.primaryRegionLabelEn,
  );
  const matchedL2 = findMatchingSecondaryPresetId(
    form.secondaryRegionLabelAr,
    form.secondaryRegionLabelEn,
  );

  const [manualCustomL1, setManualCustomL1] = useState(
    () => matchedL1 === CUSTOM_HIERARCHY_PRESET_ID,
  );
  const [manualCustomL2, setManualCustomL2] = useState(
    () => matchedL2 === CUSTOM_HIERARCHY_PRESET_ID,
  );

  const selectedL1Id =
    manualCustomL1 || matchedL1 === CUSTOM_HIERARCHY_PRESET_ID
      ? CUSTOM_HIERARCHY_PRESET_ID
      : matchedL1;
  const selectedL2Id =
    manualCustomL2 || matchedL2 === CUSTOM_HIERARCHY_PRESET_ID
      ? CUSTOM_HIERARCHY_PRESET_ID
      : matchedL2;

  return (
    <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-bold text-ink">
          {t('drawer.adminLabelsSection')}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <FormFieldShell id="geo-l1-preset" label={t('fields.primaryLabelPreset')}>
          <SearchableSelect
            id="geo-l1-preset"
            name="primaryLabelPreset"
            value={selectedL1Id}
            onValueChange={(value) => {
              const nextId = value;
              if (nextId === CUSTOM_HIERARCHY_PRESET_ID) {
                setManualCustomL1(true);
                return;
              }
              setManualCustomL1(false);
              const preset = PRIMARY_REGION_LABEL_PRESETS.find((p) => p.id === nextId);
              if (preset) {
                updateField('primaryRegionLabelAr', preset.ar);
                updateField('primaryRegionLabelEn', preset.en);
              }
            }}
            className="admin-input px-3 text-[13.5px]"
          >
            {PRIMARY_REGION_LABEL_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {isEn ? preset.en : preset.ar}
              </option>
            ))}
            <option value={CUSTOM_HIERARCHY_PRESET_ID}>{t('fields.customLabelOption')}</option>
          </SearchableSelect>
        </FormFieldShell>

        <FormFieldShell id="geo-l2-preset" label={t('fields.secondaryLabelPreset')}>
          <SearchableSelect
            id="geo-l2-preset"
            name="secondaryLabelPreset"
            value={selectedL2Id}
            onValueChange={(value) => {
              const nextId = value;
              if (nextId === CUSTOM_HIERARCHY_PRESET_ID) {
                setManualCustomL2(true);
                return;
              }
              setManualCustomL2(false);
              const preset = SECONDARY_REGION_LABEL_PRESETS.find((p) => p.id === nextId);
              if (preset) {
                updateField('secondaryRegionLabelAr', preset.ar);
                updateField('secondaryRegionLabelEn', preset.en);
              }
            }}
            className="admin-input px-3 text-[13.5px]"
          >
            {SECONDARY_REGION_LABEL_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.id === 'none'
                  ? t('fields.noSecondaryLevelOption')
                  : isEn ? preset.en : preset.ar}
              </option>
            ))}
            <option value={CUSTOM_HIERARCHY_PRESET_ID}>{t('fields.customLabelOption')}</option>
          </SearchableSelect>
        </FormFieldShell>
      </div>

      {selectedL1Id === CUSTOM_HIERARCHY_PRESET_ID && (
        <div className="grid grid-cols-1 gap-2.5 rounded-[10px] border border-line-subtle bg-surface p-2.5 sm:grid-cols-2">
          <FormFieldShell id="geo-l1-ar" label={t('fields.primaryRegionLabelAr')}>
            <input
              id="geo-l1-ar"
              name="primaryRegionLabelAr"
              type="text"
              dir="rtl"
              value={form.primaryRegionLabelAr}
              onChange={(e) => updateField('primaryRegionLabelAr', e.target.value)}
              className="admin-input px-3 text-[13.5px]"
            />
          </FormFieldShell>
          <FormFieldShell id="geo-l1-en" label={t('fields.primaryRegionLabelEn')}>
            <input
              id="geo-l1-en"
              name="primaryRegionLabelEn"
              type="text"
              dir="ltr"
              value={form.primaryRegionLabelEn}
              onChange={(e) => updateField('primaryRegionLabelEn', e.target.value)}
              className="admin-input px-3 text-[13.5px]"
            />
          </FormFieldShell>
        </div>
      )}

      {selectedL2Id === CUSTOM_HIERARCHY_PRESET_ID && (
        <div className="grid grid-cols-1 gap-2.5 rounded-[10px] border border-line-subtle bg-surface p-2.5 sm:grid-cols-2">
          <FormFieldShell id="geo-l2-ar" label={t('fields.secondaryRegionLabelAr')}>
            <input
              id="geo-l2-ar"
              name="secondaryRegionLabelAr"
              type="text"
              dir="rtl"
              value={form.secondaryRegionLabelAr}
              onChange={(e) => updateField('secondaryRegionLabelAr', e.target.value)}
              className="admin-input px-3 text-[13.5px]"
            />
          </FormFieldShell>
          <FormFieldShell id="geo-l2-en" label={t('fields.secondaryRegionLabelEn')}>
            <input
              id="geo-l2-en"
              name="secondaryRegionLabelEn"
              type="text"
              dir="ltr"
              value={form.secondaryRegionLabelEn}
              onChange={(e) => updateField('secondaryRegionLabelEn', e.target.value)}
              className="admin-input px-3 text-[13.5px]"
            />
          </FormFieldShell>
        </div>
      )}
    </div>
  );
}
