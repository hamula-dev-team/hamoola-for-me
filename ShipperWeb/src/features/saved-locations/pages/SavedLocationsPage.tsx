import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { loadShipperCatalogBundle } from '../../loads/api/publicCatalogsApi.ts';
import { StopPinMapCanvas } from '../../loads/components/StopPinMapCanvas.tsx';
import type { ShipperCatalogBundle } from '../../loads/types/loads.types.ts';
import { savedLocationsApi } from '../api/savedLocationsApi.ts';
import { useSavedLocations } from '../hooks/useSavedLocations.ts';
import {
  SAVED_LOCATION_GATE_TAGS,
  type SavedLocationAppointmentMode,
  type SavedLocationDto,
  type SavedLocationGateTag,
  type SavedLocationRole,
} from '../types/savedLocations.types.ts';

interface EditorState {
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
  latitude: number | null;
  longitude: number | null;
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

function createEmptyEditor(): EditorState {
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
    latitude: null,
    longitude: null,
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

function editorFromDto(item: SavedLocationDto): EditorState {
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
    latitude: item.latitude,
    longitude: item.longitude,
    addressLine: item.addressLine ?? '',
    locationLandmarkNotes: item.locationLandmarkNotes ?? '',
    contactName: item.contactName ?? '',
    contactPhone: item.contactPhone ?? '',
    operatingHoursSummary: item.is24Hours ? '24/7' : (item.operatingHoursSummary ?? ''),
    is24Hours: item.is24Hours,
    appointmentMode: item.appointmentMode,
    gateInstructions: item.gateInstructions ?? '',
    gateTags: [...item.gateTags],
  };
}

export function SavedLocationsPage() {
  const { t, i18n } = useTranslation(['savedLocations', 'common']);
  const lang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [catalogs, setCatalogs] = useState<ShipperCatalogBundle | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editor, setEditor] = useState<EditorState>(createEmptyEditor);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<SavedLocationDto | null>(null);

  const { actor, items, loading, error, reload } = useSavedLocations({
    role: roleFilter,
    search,
    favoritesOnly,
  });

  useEffect(() => {
    let active = true;
    loadShipperCatalogBundle()
      .then((bundle) => {
        if (active) setCatalogs(bundle);
      })
      .catch(() => {
        // Non-blocking: catalog names gracefully degrade.
      });
    return () => {
      active = false;
    };
  }, []);

  const cities = useMemo(
    () => (catalogs?.geography.cities ?? []).filter((c) => !c.isOtherOption),
    [catalogs],
  );
  const hubs = useMemo(
    () => catalogs?.geography.logisticsHubs ?? [],
    [catalogs],
  );

  const cityById = useMemo(
    () => new Map(cities.map((c) => [c.cityId, c])),
    [cities],
  );
  const hubById = useMemo(
    () => new Map(hubs.map((h) => [h.hubId, h])),
    [hubs],
  );

  const resolvePublicAreaLabel = (item: SavedLocationDto): string => {
    const parts: string[] = [];
    if (item.logisticsHubId) {
      const h = hubById.get(item.logisticsHubId);
      if (h) parts.push(lang === 'en' ? h.nameEn : h.nameAr);
    }
    if (item.cityId) {
      const c = cityById.get(item.cityId);
      if (c) parts.push(lang === 'en' ? c.nameEn : c.nameAr);
    } else if (item.customCityName) {
      parts.push(item.customCityName);
    }
    return parts.join(' • ') || '—';
  };

  const openCreate = () => {
    setFormError(null);
    setEditor(createEmptyEditor());
    setEditorOpen(true);
  };

  const openEdit = (item: SavedLocationDto) => {
    setFormError(null);
    setEditor(editorFromDto(item));
    setEditorOpen(true);
  };

  const toggleGateTag = (tag: SavedLocationGateTag) => {
    setEditor((prev) => ({
      ...prev,
      gateTags: prev.gateTags.includes(tag)
        ? prev.gateTags.filter((x) => x !== tag)
        : [...prev.gateTags, tag],
    }));
  };

  const handleCitySelect = (cityId: string) => {
    const city = cityById.get(cityId);
    setEditor((prev) => ({
      ...prev,
      cityId,
      regionId: city?.regionId ?? prev.regionId,
      latitude: prev.latitude ?? city?.centerLatitude ?? null,
      longitude: prev.longitude ?? city?.centerLongitude ?? null,
    }));
  };

  const handleHubSelect = (hubId: string) => {
    const hub = hubById.get(hubId);
    setEditor((prev) => ({
      ...prev,
      logisticsHubId: hubId,
      regionId: hub?.regionId ?? prev.regionId,
      cityId: hub?.cityId ?? prev.cityId,
      latitude: prev.latitude ?? hub?.centerLatitude ?? null,
      longitude: prev.longitude ?? hub?.centerLongitude ?? null,
    }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        label: editor.label.trim(),
        facilityName: editor.facilityName.trim() || null,
        locationRole: editor.locationRole,
        isFavorite: editor.isFavorite,
        isDefaultPickup: editor.isDefaultPickup,
        isDefaultDropoff: editor.isDefaultDropoff,
        regionId: editor.regionId || null,
        cityId: editor.cityId || null,
        logisticsHubId: editor.logisticsHubId || null,
        latitude: editor.latitude,
        longitude: editor.longitude,
        coordinatePrecision: editor.latitude !== null ? 'ExactPin' : null,
        addressLine: editor.addressLine.trim() || null,
        locationLandmarkNotes: editor.locationLandmarkNotes.trim() || null,
        contactName: editor.contactName.trim() || null,
        contactPhone: editor.contactPhone.trim() || null,
        operatingHoursSummary: editor.is24Hours
          ? '24/7'
          : editor.operatingHoursSummary.trim() || null,
        is24Hours: editor.is24Hours,
        appointmentMode: editor.appointmentMode,
        gateInstructions: editor.gateInstructions.trim() || null,
        gateTags: editor.gateTags,
        expectedVersion: editor.expectedVersion,
      };

      if (editor.editingId) {
        await savedLocationsApi.update(editor.editingId, payload, actor);
        pushToast('success', t('savedLocations:toasts.updated'));
      } else {
        await savedLocationsApi.create(payload, actor);
        pushToast('success', t('savedLocations:toasts.created'));
      }

      setEditorOpen(false);
      await reload();
    } catch (err) {
      setFormError(
        err instanceof ShipperApiError
          ? err.message
          : t('common:errors.apiUnavailable'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPin = async (
    item: SavedLocationDto,
    patch: { isFavorite?: boolean; isDefaultPickup?: boolean; isDefaultDropoff?: boolean },
  ) => {
    try {
      await savedLocationsApi.updatePins(item.savedLocationId, patch, actor);
      pushToast('success', t('savedLocations:toasts.pinsUpdated'));
      await reload();
    } catch (err) {
      pushToast(
        'error',
        err instanceof ShipperApiError
          ? err.message
          : t('common:errors.apiUnavailable'),
      );
    }
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    setSaving(true);
    try {
      await savedLocationsApi.archive(archiveTarget.savedLocationId, actor);
      setArchiveTarget(null);
      pushToast('success', t('savedLocations:toasts.archived'));
      await reload();
    } catch (err) {
      pushToast(
        'error',
        err instanceof ShipperApiError
          ? err.message
          : t('common:errors.apiUnavailable'),
      );
    } finally {
      setSaving(false);
    }
  };

  const breadcrumb = t('savedLocations:breadcrumb', {
    returnObjects: true,
  }) as string[];

  return (
    <ShipperShell breadcrumb={breadcrumb}>
      <div className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="icon-chip icon-chip--primary mt-0.5">
              <AppIcon name="mapPin" size="md" />
            </span>
            <div>
              <h1 className="text-[22px] font-extrabold text-ink">
                {t('savedLocations:pageTitle')}
              </h1>
              <p className="mt-1 text-[13.5px] text-ink-secondary">
                {t('savedLocations:pageSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="shipper-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-4 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover"
          >
            <AppIcon name="plus" size="sm" />
            <span>{t('savedLocations:addLocation')}</span>
          </button>
        </header>

        {/* Automatic Progressive Location Disclosure Privacy Strip */}
        <section className="flex items-start gap-2.5 rounded-[14px] border border-primary-border bg-primary-soft px-4 py-3 text-[12.5px] font-semibold text-primary-text">
          <AppIcon name="shieldCheck" size="sm" className="mt-0.5 shrink-0" />
          <p>{t('savedLocations:privacyNotice')}</p>
        </section>

        {/* Filters & Search */}
        <section className="shipper-surface-card flex flex-wrap items-center justify-between gap-3 rounded-[16px] p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Pickup', 'Dropoff'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoleFilter(key)}
                className={`min-h-[36px] cursor-pointer rounded-full px-3.5 text-[12.5px] font-bold transition-colors ${
                  roleFilter === key
                    ? 'bg-primary text-on-accent'
                    : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-primary hover:text-ink'
                }`}
              >
                {t(`savedLocations:filters.${key}`)}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`min-h-[36px] cursor-pointer rounded-full px-3.5 text-[12.5px] font-bold transition-colors ${
                favoritesOnly
                  ? 'border border-warning-border bg-warning-soft text-warning-strong'
                  : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-primary'
              }`}
            >
              ★ {t('savedLocations:filters.favorites')}
            </button>
          </div>

          <input
            id="saved-locations-search"
            name="savedLocationsSearch"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('savedLocations:searchPlaceholder')}
            className="min-h-[40px] w-full rounded-[12px] border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-primary sm:w-[300px]"
          />
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-[14px] border border-danger-border bg-danger-soft px-4 py-3 text-[13px] font-bold text-danger-strong"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="shipper-surface-card h-[190px] animate-pulse rounded-[16px]"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="shipper-surface-card rounded-[16px] p-8">
            <EmptyState
              icon="mapPin"
              title={t('savedLocations:empty.title')}
              description={t('savedLocations:empty.description')}
            />
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {items.map((item) => (
              <article
                key={item.savedLocationId}
                className={`shipper-surface-card surface-card-interactive flex flex-col justify-between gap-3.5 rounded-[16px] p-4 sm:p-5 ${
                  item.isDefaultPickup
                    ? 'card-stripe-primary'
                    : item.isDefaultDropoff
                      ? 'card-stripe-success'
                      : ''
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-[15.5px] font-extrabold text-ink">
                          {item.label}
                        </h2>
                        <StatusBadge
                          tone="info"
                          label={t(`savedLocations:roles.${item.locationRole}`)}
                        />
                        {item.isDefaultPickup && (
                          <StatusBadge
                            tone="success"
                            label={t('savedLocations:badges.defaultPickup')}
                          />
                        )}
                        {item.isDefaultDropoff && (
                          <StatusBadge
                            tone="warning"
                            label={t('savedLocations:badges.defaultDropoff')}
                          />
                        )}
                      </div>
                      {item.facilityName && (
                        <p className="mt-0.5 text-[13px] font-semibold text-ink-secondary">
                          {item.facilityName}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      title={t('savedLocations:actions.toggleFavorite')}
                      aria-label={t('savedLocations:actions.toggleFavorite')}
                      onClick={() =>
                        void handleQuickPin(item, { isFavorite: !item.isFavorite })
                      }
                      className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border text-[16px] transition ${
                        item.isFavorite
                          ? 'border-warning-border bg-warning-soft text-warning-strong'
                          : 'border-line bg-surface-subtle text-ink-muted hover:text-warning-strong'
                      }`}
                    >
                      {item.isFavorite ? '★' : '☆'}
                    </button>
                  </div>

                  {/* Public Anchor + ExactPin Privacy Indicator */}
                  <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-secondary">
                    <span className="inline-flex items-center gap-1 font-semibold text-ink">
                      <AppIcon name="mapPin" size="xs" />
                      <span>{resolvePublicAreaLabel(item)}</span>
                    </span>
                    {item.latitude !== null && item.longitude !== null && (
                      <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-text">
                        {t('savedLocations:badges.exactPinPrivate')}
                      </span>
                    )}
                    <span className="ms-auto text-[11.5px] font-semibold text-ink-muted tabular-nums">
                      {t('savedLocations:badges.usageCount', { count: item.usageCount })}
                    </span>
                  </div>

                  {item.addressLine && (
                    <p className="text-[12.5px] text-ink-secondary">{item.addressLine}</p>
                  )}

                  {/* Operating Hours, Appointment & Contact */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[12px] border border-line-subtle bg-surface-subtle px-3 py-2 text-[12px] text-ink-secondary">
                    {(item.is24Hours || item.operatingHoursSummary) && (
                      <span className="inline-flex items-center gap-1 font-semibold text-ink">
                        <AppIcon name="clock" size="xs" />
                        <span dir="ltr" className="tabular-nums">
                          {item.is24Hours
                            ? t('savedLocations:badges.hours24')
                            : item.operatingHoursSummary}
                        </span>
                      </span>
                    )}
                    <span>{t(`savedLocations:appointmentModes.${item.appointmentMode}`)}</span>
                    {item.contactName && (
                      <span>
                        {item.contactName}
                        {item.contactPhone ? (
                          <span dir="ltr" className="ms-1 font-mono tabular-nums">
                            ({item.contactPhone})
                          </span>
                        ) : null}
                      </span>
                    )}
                  </div>

                  {item.gateTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.gateTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-bold text-ink-secondary"
                        >
                          {t(`savedLocations:gateTags.${tag}`, { defaultValue: tag })}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.gateInstructions && (
                    <p className="line-clamp-2 text-[12px] text-ink-muted">
                      {item.gateInstructions}
                    </p>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!item.isDefaultPickup && item.locationRole !== 'Dropoff' && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuickPin(item, { isDefaultPickup: true })
                        }
                        className="min-h-[34px] cursor-pointer rounded-[9px] border border-line bg-surface-subtle px-2.5 text-[11.5px] font-bold text-ink-secondary hover:border-primary hover:text-primary-text"
                      >
                        {t('savedLocations:actions.setDefaultPickup')}
                      </button>
                    )}
                    {!item.isDefaultDropoff && item.locationRole !== 'Pickup' && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuickPin(item, { isDefaultDropoff: true })
                        }
                        className="min-h-[34px] cursor-pointer rounded-[9px] border border-line bg-surface-subtle px-2.5 text-[11.5px] font-bold text-ink-secondary hover:border-primary hover:text-primary-text"
                      >
                        {t('savedLocations:actions.setDefaultDropoff')}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-[9px] border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
                    >
                      <AppIcon name="edit" size="xs" />
                      <span>{t('savedLocations:actions.edit')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setArchiveTarget(item)}
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-[9px] border border-danger-border bg-danger-subtle px-3 text-[12px] font-bold text-danger-strong hover:bg-danger-soft"
                    >
                      <span>{t('savedLocations:actions.archive')}</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Saved Location Modal */}
      <CenteredModal
        open={editorOpen}
        title={
          editor.editingId
            ? t('savedLocations:editLocation')
            : t('savedLocations:addLocation')
        }
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setEditorOpen(false)}
      >
        <form onSubmit={(e) => void handleSave(e)} className="max-h-[75vh] space-y-4 overflow-y-auto pe-1">
          {formError && (
            <div
              role="alert"
              className="rounded-[10px] border border-danger-border bg-danger-soft px-3 py-2 text-[12.5px] font-bold text-danger-strong"
            >
              {formError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.label')}</span>
              <input
                required
                minLength={2}
                maxLength={120}
                value={editor.label}
                onChange={(e) => setEditor((p) => ({ ...p, label: e.target.value }))}
                placeholder={t('savedLocations:form.labelPlaceholder')}
                className="shipper-input px-3 text-[13px]"
              />
            </label>

            <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.facilityName')}</span>
              <input
                value={editor.facilityName}
                onChange={(e) =>
                  setEditor((p) => ({ ...p, facilityName: e.target.value }))
                }
                placeholder={t('savedLocations:form.facilityPlaceholder')}
                className="shipper-input px-3 text-[13px]"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.locationRole')}</span>
              <SearchableSelect
                value={editor.locationRole}
                onValueChange={(v) =>
                  setEditor((p) => ({ ...p, locationRole: v as SavedLocationRole }))
                }
                className="shipper-input px-2.5 text-[13px]"
              >
                <option value="Both">{t('savedLocations:roles.Both')}</option>
                <option value="Pickup">{t('savedLocations:roles.Pickup')}</option>
                <option value="Dropoff">{t('savedLocations:roles.Dropoff')}</option>
              </SearchableSelect>
            </label>

            <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.selectCity')}</span>
              <SearchableSelect
                value={editor.cityId}
                onValueChange={handleCitySelect}
                className="shipper-input px-2.5 text-[13px]"
              >
                <option value="">{t('savedLocations:form.selectCity')}</option>
                {cities.map((c) => (
                  <option key={c.cityId} value={c.cityId}>
                    {lang === 'en' ? c.nameEn : c.nameAr}
                  </option>
                ))}
              </SearchableSelect>
            </label>

            <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.selectHub')}</span>
              <SearchableSelect
                value={editor.logisticsHubId}
                onValueChange={handleHubSelect}
                className="shipper-input px-2.5 text-[13px]"
              >
                <option value="">{t('savedLocations:form.selectHub')}</option>
                {hubs.map((h) => (
                  <option key={h.hubId} value={h.hubId}>
                    {lang === 'en' ? h.nameEn : h.nameAr}
                  </option>
                ))}
              </SearchableSelect>
            </label>
          </div>

          <div className="space-y-1.5">
            <p className="text-[12px] font-semibold text-ink-muted">
              {t('savedLocations:form.mapHint')}
            </p>
            <StopPinMapCanvas
              latitude={editor.latitude}
              longitude={editor.longitude}
              publicAnchor={null}
              readOnly={false}
              mapStyleMode="streets"
              onChangeStyleMode={() => undefined}
              onPickPin={(lat, lng) =>
                setEditor((p) => ({
                  ...p,
                  latitude: Number(lat.toFixed(6)),
                  longitude: Number(lng.toFixed(6)),
                }))
              }
              onOpenFullscreen={() => undefined}
              heightClassName="h-[200px]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.addressLine')}</span>
              <input
                value={editor.addressLine}
                onChange={(e) =>
                  setEditor((p) => ({ ...p, addressLine: e.target.value }))
                }
                className="shipper-input px-3 text-[13px]"
              />
            </label>
            <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.landmark')}</span>
              <input
                value={editor.locationLandmarkNotes}
                onChange={(e) =>
                  setEditor((p) => ({
                    ...p,
                    locationLandmarkNotes: e.target.value,
                  }))
                }
                className="shipper-input px-3 text-[13px]"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.contactName')}</span>
              <input
                value={editor.contactName}
                onChange={(e) =>
                  setEditor((p) => ({ ...p, contactName: e.target.value }))
                }
                className="shipper-input px-3 text-[13px]"
              />
            </label>
            <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.contactPhone')}</span>
              <input
                type="tel"
                dir="ltr"
                value={editor.contactPhone}
                onChange={(e) =>
                  setEditor((p) => ({ ...p, contactPhone: e.target.value }))
                }
                className="shipper-input px-3 text-[13px] tabular-nums"
              />
            </label>
          </div>

          {/* Dock Hours & Appointment Mode */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
                <span>{t('savedLocations:form.operatingHours')}</span>
                <input
                  dir="ltr"
                  disabled={editor.is24Hours}
                  value={editor.is24Hours ? '24/7' : editor.operatingHoursSummary}
                  onChange={(e) =>
                    setEditor((p) => ({
                      ...p,
                      operatingHoursSummary: e.target.value,
                    }))
                  }
                  placeholder={t('savedLocations:form.operatingHoursPlaceholder')}
                  className="shipper-input px-3 text-[13px] tabular-nums disabled:opacity-60"
                />
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-ink-secondary">
                <input
                  type="checkbox"
                  checked={editor.is24Hours}
                  onChange={(e) =>
                    setEditor((p) => ({ ...p, is24Hours: e.target.checked }))
                  }
                  className="h-4 w-4 accent-primary"
                />
                <span>{t('savedLocations:form.is24Hours')}</span>
              </label>
            </div>

            <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
              <span>{t('savedLocations:form.appointmentMode')}</span>
              <SearchableSelect
                value={editor.appointmentMode}
                onValueChange={(v) =>
                  setEditor((p) => ({
                    ...p,
                    appointmentMode: v as SavedLocationAppointmentMode,
                  }))
                }
                className="shipper-input px-2.5 text-[13px]"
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

          {/* Gate Capability Tags */}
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
                    onClick={() => toggleGateTag(tag)}
                    className={`min-h-[34px] cursor-pointer rounded-full border px-3 text-[12px] font-bold transition ${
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

          <label className="block space-y-1 text-[12.5px] font-bold text-ink-secondary">
            <span>{t('savedLocations:form.gateInstructions')}</span>
            <textarea
              rows={2}
              value={editor.gateInstructions}
              onChange={(e) =>
                setEditor((p) => ({ ...p, gateInstructions: e.target.value }))
              }
              placeholder={t('savedLocations:form.gateInstructionsPlaceholder')}
              className="w-full rounded-[12px] border border-line bg-canvas p-2.5 text-[13px] text-ink"
            />
          </label>

          {/* Pin Flags */}
          <div className="flex flex-wrap gap-4 rounded-[12px] border border-line-subtle bg-surface-subtle p-3 text-[12.5px] font-semibold text-ink">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={editor.isFavorite}
                onChange={(e) =>
                  setEditor((p) => ({ ...p, isFavorite: e.target.checked }))
                }
                className="h-4 w-4 accent-primary"
              />
              <span>{t('savedLocations:form.isFavorite')}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={editor.isDefaultPickup}
                onChange={(e) =>
                  setEditor((p) => ({ ...p, isDefaultPickup: e.target.checked }))
                }
                className="h-4 w-4 accent-primary"
              />
              <span>{t('savedLocations:form.isDefaultPickup')}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={editor.isDefaultDropoff}
                onChange={(e) =>
                  setEditor((p) => ({ ...p, isDefaultDropoff: e.target.checked }))
                }
                className="h-4 w-4 accent-primary"
              />
              <span>{t('savedLocations:form.isDefaultDropoff')}</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-line-subtle pt-3">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="min-h-[40px] cursor-pointer rounded-[10px] border border-line px-4 text-[13px] font-bold text-ink"
            >
              {t('savedLocations:actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] cursor-pointer rounded-[10px] bg-primary px-5 text-[13px] font-extrabold text-on-accent hover:bg-primary-hover disabled:opacity-60"
            >
              {editor.editingId
                ? t('savedLocations:actions.update')
                : t('savedLocations:actions.save')}
            </button>
          </div>
        </form>
      </CenteredModal>

      {/* Archive Confirmation Modal */}
      <CenteredModal
        open={Boolean(archiveTarget)}
        title={t('savedLocations:archiveConfirm.title')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setArchiveTarget(null)}
      >
        {archiveTarget && (
          <div className="space-y-4">
            <p className="text-[13.5px] text-ink-secondary">
              {t('savedLocations:archiveConfirm.message', {
                label: archiveTarget.label,
              })}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className="min-h-[40px] cursor-pointer rounded-[10px] border border-line px-4 text-[13px] font-bold text-ink"
              >
                {t('savedLocations:actions.cancel')}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleConfirmArchive()}
                className="min-h-[40px] cursor-pointer rounded-[10px] bg-danger px-4 text-[13px] font-extrabold text-on-accent disabled:opacity-60"
              >
                {t('savedLocations:actions.archive')}
              </button>
            </div>
          </div>
        )}
      </CenteredModal>

      <ToastBanner
        toasts={toasts}
        dismissAriaLabel={t('common:actions.close')}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </ShipperShell>
  );
}
