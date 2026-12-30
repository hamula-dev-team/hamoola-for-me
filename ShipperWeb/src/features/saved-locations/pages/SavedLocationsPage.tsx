import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShipperApiError } from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { ShipperShell } from '../../../shared/components/layout/ShipperShell.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { EmptyState } from '../../../shared/components/ui/EmptyState.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { ToastBanner } from '../../../shared/components/ui/ToastBanner.tsx';
import { useToastNotifications } from '../../../shared/hooks/useToastNotifications.ts';
import { loadShipperCatalogBundle } from '../../loads/api/publicCatalogsApi.ts';
import type { ShipperCatalogBundle } from '../../loads/types/loads.types.ts';
import { savedLocationsApi } from '../api/savedLocationsApi.ts';
import {
  createEmptySavedLocationEditor,
  SavedLocationEditorModal,
  savedLocationEditorFromDto,
  type SavedLocationEditorState,
} from '../components/SavedLocationEditorModal.tsx';
import { useSavedLocations } from '../hooks/useSavedLocations.ts';
import type { SavedLocationDto } from '../types/savedLocations.types.ts';

type ViewFilter = 'All' | 'Pickup' | 'Dropoff' | 'Archived';

export function SavedLocationsPage() {
  const { t, i18n } = useTranslation(['savedLocations', 'common']);
  const lang = i18n.language.toLowerCase().startsWith('en') ? 'en' : 'ar';
  const { toasts, pushToast, dismissToast, pauseToast, resumeToast } =
    useToastNotifications();

  const [viewFilter, setViewFilter] = useState<ViewFilter>('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [catalogs, setCatalogs] = useState<ShipperCatalogBundle | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editor, setEditor] = useState<SavedLocationEditorState>(
    createEmptySavedLocationEditor,
  );
  const [editingItem, setEditingItem] = useState<SavedLocationDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<SavedLocationDto | null>(
    null,
  );

  const isArchivedView = viewFilter === 'Archived';

  const { actor, items, loading, error, reload } = useSavedLocations({
    role: isArchivedView ? 'All' : viewFilter,
    search,
    favoritesOnly: isArchivedView ? false : favoritesOnly,
    archivedOnly: isArchivedView,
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

  const regions = useMemo(
    () => catalogs?.geography.regions ?? [],
    [catalogs],
  );
  const cities = useMemo(
    () => (catalogs?.geography.cities ?? []).filter((c) => !c.isOtherOption),
    [catalogs],
  );
  const hubs = useMemo(
    () => catalogs?.geography.logisticsHubs ?? [],
    [catalogs],
  );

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

  const resolvePublicAreaLabel = (item: SavedLocationDto): string => {
    const parts: string[] = [];
    if (item.regionId) {
      const r = regionById.get(item.regionId);
      if (r) {
        const parent = r.parentRegionId ? regionById.get(r.parentRegionId) : null;
        if (parent) parts.push(lang === 'en' ? parent.nameEn : parent.nameAr);
        parts.push(lang === 'en' ? r.nameEn : r.nameAr);
      }
    }
    if (item.cityId) {
      const c = cityById.get(item.cityId);
      if (c) {
        const cityName = lang === 'en' ? c.nameEn : c.nameAr;
        if (!parts.includes(cityName)) parts.push(cityName);
      }
    } else if (item.customCityName) {
      parts.push(item.customCityName);
    }
    if (item.logisticsHubId) {
      const h = hubById.get(item.logisticsHubId);
      if (h) parts.push(lang === 'en' ? h.nameEn : h.nameAr);
    }
    return parts.join(' · ') || '—';
  };

  const openCreate = () => {
    setFormError(null);
    setEditingItem(null);
    setEditor(createEmptySavedLocationEditor());
    setEditorOpen(true);
  };

  const openEdit = (item: SavedLocationDto) => {
    setFormError(null);
    setEditingItem(item);
    setEditor(savedLocationEditorFromDto(item));
    setEditorOpen(true);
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
        logisticsHubAccessPointId: editor.logisticsHubId
          ? editor.logisticsHubAccessPointId
          : null,
        districtId: editor.districtId,
        customCityName: editor.cityId ? null : editor.customCityName,
        customDistrictName: editor.districtId ? null : editor.customDistrictName,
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
    patch: {
      isFavorite?: boolean;
      isDefaultPickup?: boolean;
      isDefaultDropoff?: boolean;
    },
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
      setEditorOpen(false);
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

  const handleRestore = async (item: SavedLocationDto) => {
    setSaving(true);
    try {
      await savedLocationsApi.restore(item.savedLocationId, actor);
      pushToast('success', t('savedLocations:toasts.restored'));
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

        {/* Quiet Single-Line Notice */}
        <section className="flex items-center gap-2.5 rounded-[14px] border border-primary-border bg-primary-soft px-4 py-2.5 text-[12.5px] font-semibold text-primary-text">
          <AppIcon name="shieldCheck" size="sm" className="shrink-0" />
          <p>
            {isArchivedView
              ? t('savedLocations:archiveNotice')
              : t('savedLocations:privacyNotice')}
          </p>
        </section>

        {/* Filters & Search */}
        <section className="shipper-surface-card flex flex-wrap items-center justify-between gap-3 rounded-[16px] p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Pickup', 'Dropoff'] as const).map((key) => {
              const active = viewFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setViewFilter(key)}
                  className={`min-h-[36px] cursor-pointer rounded-full px-3.5 text-[12.5px] font-bold transition-colors ${
                    active
                      ? 'bg-primary text-on-accent'
                      : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-primary hover:text-ink'
                  }`}
                >
                  {t(`savedLocations:filters.${key}`)}
                </button>
              );
            })}

            {!isArchivedView && (
              <button
                type="button"
                aria-pressed={favoritesOnly}
                title={t('savedLocations:favoritesHint')}
                onClick={() => setFavoritesOnly((v) => !v)}
                className={`min-h-[36px] cursor-pointer rounded-full px-3.5 text-[12.5px] font-bold transition-colors ${
                  favoritesOnly
                    ? 'border border-warning-border bg-warning-soft text-warning-strong'
                    : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-primary'
                }`}
              >
                ★ {t('savedLocations:filters.favorites')}
              </button>
            )}

            <button
              type="button"
              aria-pressed={isArchivedView}
              onClick={() => {
                setViewFilter('Archived');
                setFavoritesOnly(false);
              }}
              className={`min-h-[36px] cursor-pointer rounded-full px-3.5 text-[12.5px] font-bold transition-colors ${
                isArchivedView
                  ? 'border border-line bg-surface-subtle text-ink ring-1 ring-primary'
                  : 'border border-line-subtle bg-surface-subtle text-ink-secondary hover:border-primary hover:text-ink'
              }`}
            >
              {t('savedLocations:filters.archived')}
            </button>
          </div>

          <input
            id="saved-locations-search"
            name="savedLocationsSearch"
            type="search"
            aria-label={t('savedLocations:searchAriaLabel')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('savedLocations:searchPlaceholder')}
            className="min-h-[40px] w-full rounded-[12px] border border-line bg-canvas px-3.5 text-[13px] text-ink outline-none focus:border-primary sm:w-[320px]"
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
              title={
                isArchivedView
                  ? t('savedLocations:empty.archivedTitle')
                  : t('savedLocations:empty.title')
              }
              description={
                isArchivedView
                  ? t('savedLocations:empty.archivedDescription')
                  : t('savedLocations:empty.description')
              }
            />
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {items.map((item) => (
              <article
                key={item.savedLocationId}
                className={`shipper-surface-card flex flex-col justify-between gap-3.5 rounded-[16px] p-4 sm:p-5 ${
                  isArchivedView ? 'opacity-90' : 'surface-card-interactive'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-[15.5px] leading-snug font-extrabold text-ink">
                          {item.label}
                        </h2>
                        <StatusBadge
                          tone="info"
                          label={t(`savedLocations:roles.${item.locationRole}`)}
                        />
                        {isArchivedView && (
                          <StatusBadge
                            tone="neutral"
                            label={t('savedLocations:badges.archived')}
                          />
                        )}
                        {!isArchivedView && item.isDefaultPickup && (
                          <StatusBadge
                            tone="success"
                            label={t('savedLocations:badges.defaultPickup')}
                          />
                        )}
                        {!isArchivedView && item.isDefaultDropoff && (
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

                    {!isArchivedView && (
                      <button
                        type="button"
                        aria-pressed={item.isFavorite}
                        title={
                          item.isFavorite
                            ? t('savedLocations:actions.removeFavorite')
                            : `${t('savedLocations:actions.addFavorite')} — ${t('savedLocations:favoritesHint')}`
                        }
                        aria-label={
                          item.isFavorite
                            ? t('savedLocations:actions.removeFavorite')
                            : t('savedLocations:actions.addFavorite')
                        }
                        onClick={() =>
                          void handleQuickPin(item, {
                            isFavorite: !item.isFavorite,
                          })
                        }
                        className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border text-[16px] transition ${
                          item.isFavorite
                            ? 'border-warning-border bg-warning-soft text-warning-strong'
                            : 'border-line bg-surface-subtle text-ink-muted hover:text-warning-strong'
                        }`}
                      >
                        {item.isFavorite ? '★' : '☆'}
                      </button>
                    )}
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
                      {t('savedLocations:badges.usageCount', {
                        count: item.usageCount,
                      })}
                    </span>
                  </div>

                  {item.addressLine && (
                    <p className="line-clamp-1 text-[12.5px] text-ink-secondary">
                      {item.addressLine}
                    </p>
                  )}

                  {item.locationLandmarkNotes && (
                    <p className="line-clamp-1 text-[12px] text-ink-muted">
                      {item.locationLandmarkNotes}
                    </p>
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
                    <span>
                      {t(`savedLocations:appointmentModes.${item.appointmentMode}`)}
                    </span>
                    {item.contactName && (
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <span>{item.contactName}</span>
                        {item.contactPhone ? (
                          <>
                            <span aria-hidden="true" className="text-ink-muted">
                              •
                            </span>
                            <span dir="ltr" className="font-mono tabular-nums">
                              {item.contactPhone}
                            </span>
                          </>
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
                          {t(`savedLocations:gateTags.${tag}`, {
                            defaultValue: tag,
                          })}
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
                  {isArchivedView ? (
                    <>
                      <span className="text-[12px] text-ink-muted">
                        {t('savedLocations:badges.archived')}
                      </span>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleRestore(item)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[9px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent transition hover:bg-primary-hover disabled:opacity-60"
                      >
                        <span>{t('savedLocations:actions.restore')}</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!item.isDefaultPickup &&
                          item.locationRole !== 'Dropoff' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleQuickPin(item, {
                                  isDefaultPickup: true,
                                })
                              }
                              className="min-h-[34px] cursor-pointer rounded-[9px] border border-line bg-surface-subtle px-2.5 text-[11.5px] font-bold text-ink-secondary hover:border-primary hover:text-primary-text"
                            >
                              {t('savedLocations:actions.setDefaultPickup')}
                            </button>
                          )}
                        {!item.isDefaultDropoff &&
                          item.locationRole !== 'Pickup' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleQuickPin(item, {
                                  isDefaultDropoff: true,
                                })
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
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <SavedLocationEditorModal
        open={editorOpen}
        lang={lang}
        editor={editor}
        editingItem={editingItem}
        regions={regions}
        cities={cities}
        hubs={hubs}
        saving={saving}
        formError={formError}
        onChangeEditor={setEditor}
        onSubmit={(e) => void handleSave(e)}
        onArchiveFromEdit={(item) => setArchiveTarget(item)}
        onClose={() => setEditorOpen(false)}
      />

      {/* Archive Confirmation Modal */}
      <CenteredModal
        open={Boolean(archiveTarget)}
        title={t('savedLocations:archiveConfirm.title')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setArchiveTarget(null)}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setArchiveTarget(null)}
              className="min-h-[40px] cursor-pointer rounded-[10px] border border-line bg-surface px-4 text-[13px] font-bold text-ink hover:bg-surface-subtle"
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
        }
      >
        {archiveTarget && (
          <p className="text-[13.5px] leading-relaxed text-ink-secondary">
            {t('savedLocations:archiveConfirm.message', {
              label: archiveTarget.label,
            })}
          </p>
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
