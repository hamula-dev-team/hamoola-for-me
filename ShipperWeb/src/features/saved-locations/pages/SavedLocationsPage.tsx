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
import { SavedLocationDetailsModal } from '../components/SavedLocationDetailsModal.tsx';
import {
  createEmptySavedLocationEditor,
  SavedLocationEditorModal,
  savedLocationEditorFromDto,
  type SavedLocationEditorState,
} from '../components/SavedLocationEditorModal.tsx';
import { useSavedLocations } from '../hooks/useSavedLocations.ts';
import type { SavedLocationDto } from '../types/savedLocations.types.ts';
import {
  resolveSavedLocationAreaLabel,
  resolveSavedLocationContactParts,
  type SavedLocationGeoLookups,
} from '../utils/savedLocationDisplay.ts';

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
  const [viewingItemId, setViewingItemId] = useState<string | null>(null);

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
  const districts = useMemo(
    () => (catalogs?.geography.districts ?? []).filter((d) => !d.isOtherOption),
    [catalogs],
  );
  const accessPoints = useMemo(
    () => catalogs?.geography.logisticsHubAccessPoints ?? [],
    [catalogs],
  );

  const geoLookups = useMemo<SavedLocationGeoLookups>(
    () => ({
      regionById: new Map(regions.map((r) => [r.regionId, r])),
      cityById: new Map(cities.map((c) => [c.cityId, c])),
      districtById: new Map(districts.map((d) => [d.districtId, d])),
      hubById: new Map(hubs.map((h) => [h.hubId, h])),
      accessPointById: new Map(accessPoints.map((a) => [a.accessPointId, a])),
    }),
    [regions, cities, districts, hubs, accessPoints],
  );

  const viewingItem = useMemo(
    () =>
      viewingItemId
        ? (items.find((it) => it.savedLocationId === viewingItemId) ?? null)
        : null,
    [items, viewingItemId],
  );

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
        coordinatePrecision:
          editor.latitude !== null
            ? (editor.coordinatePrecision ?? 'ExactPin')
            : null,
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
      setViewingItemId(null);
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
      setViewingItemId(null);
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
                className="shipper-surface-card h-[168px] animate-pulse rounded-[16px]"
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
            {items.map((item) => {
              const areaPath = resolveSavedLocationAreaLabel(
                item,
                geoLookups,
                lang,
              );
              const contact = resolveSavedLocationContactParts(item);
              const hasExactPin =
                item.latitude !== null &&
                item.longitude !== null &&
                (!item.coordinatePrecision || item.coordinatePrecision === 'ExactPin');
              const hoursText = item.is24Hours
                ? t('savedLocations:badges.hours24')
                : item.operatingHoursSummary?.trim() || null;
              const fallbackLine =
                item.addressLine?.trim() || item.facilityName?.trim() || null;
              const hasOperationalMeta = Boolean(hoursText || contact.hasAny);

              return (
                <article
                  key={item.savedLocationId}
                  className={`shipper-surface-card flex h-full flex-col gap-3 rounded-[16px] p-4 sm:p-5 ${
                    isArchivedView ? 'opacity-90' : 'surface-card-interactive'
                  }`}
                >
                  {/* Row 1: Title + Essential Badges + Favorite Toggle */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <h2 className="truncate text-[15.5px] leading-snug font-extrabold text-ink">
                        {item.label}
                      </h2>
                      <div className="flex flex-wrap items-center gap-1.5">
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
                        className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border text-[16px] transition ${
                          item.isFavorite
                            ? 'border-warning-border bg-warning-soft text-warning-strong'
                            : 'border-line bg-surface-subtle text-ink-muted hover:text-warning-strong'
                        }`}
                      >
                        {item.isFavorite ? '★' : '☆'}
                      </button>
                    )}
                  </div>

                  {/* Row 2: Primary Area Anchor + Subtle Pin Icon + Compact Usage */}
                  <div className="flex items-center gap-2 text-[12.5px] text-ink-secondary">
                    <AppIcon
                      name="mapPin"
                      size="xs"
                      className="shrink-0 text-danger"
                    />
                    <span className="min-w-0 truncate font-semibold text-ink">
                      {areaPath}
                    </span>
                    {hasExactPin && (
                      <span
                        title={t('savedLocations:badges.exactPinTooltip')}
                        aria-label={t('savedLocations:badges.exactPinTooltip')}
                        className="inline-flex shrink-0 items-center text-danger"
                      >
                        <AppIcon name="pinLocked" size="xs" />
                      </span>
                    )}
                    <span
                      title={t('savedLocations:badges.usageCount', {
                        count: item.usageCount,
                      })}
                      aria-label={t('savedLocations:badges.usageCount', {
                        count: item.usageCount,
                      })}
                      className="ms-auto shrink-0 rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-bold text-ink-muted tabular-nums"
                    >
                      {t('savedLocations:badges.usageCompact', {
                        count: item.usageCount,
                      })}
                    </span>
                  </div>

                  {/* Row 3: Single Concise Operational Summary Line */}
                  <p className="flex min-h-[20px] items-center gap-2 truncate text-[12.5px] text-ink-secondary">
                    {hasOperationalMeta ? (
                      <>
                        {hoursText && (
                          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-ink-secondary">
                            <AppIcon name="clock" size="xs" />
                            <bdi
                              dir={item.is24Hours ? undefined : 'ltr'}
                              className="tabular-nums"
                            >
                              {hoursText}
                            </bdi>
                          </span>
                        )}
                        {hoursText && contact.hasAny && (
                          <span aria-hidden="true" className="text-ink-muted">
                            ·
                          </span>
                        )}
                        {contact.name ? (
                          <span className="truncate">{contact.name}</span>
                        ) : contact.phone ? (
                          <bdi
                            dir="ltr"
                            className="truncate font-mono tabular-nums"
                          >
                            {contact.phone}
                          </bdi>
                        ) : null}
                      </>
                    ) : fallbackLine ? (
                      <span className="truncate text-ink-muted">
                        {fallbackLine}
                      </span>
                    ) : (
                      <span className="text-ink-muted">
                        {t('savedLocations:details.notSpecified')}
                      </span>
                    )}
                  </p>

                  {/* Row 4: Fixed Compact Footer Actions (max 3 controls) */}
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line-subtle pt-3">
                    <button
                      type="button"
                      onClick={() => setViewingItemId(item.savedLocationId)}
                      className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[9px] border border-line bg-surface-subtle px-3 text-[12.5px] font-bold text-ink transition hover:border-primary hover:text-primary-text"
                    >
                      <AppIcon name="eye" size="xs" />
                      <span>{t('savedLocations:actions.viewDetails')}</span>
                    </button>

                    {isArchivedView ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleRestore(item)}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[9px] bg-primary px-3.5 text-[12.5px] font-bold text-on-accent transition hover:bg-primary-hover disabled:opacity-60"
                      >
                        <span>{t('savedLocations:actions.restore')}</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[9px] border border-primary-border bg-primary-soft px-3 text-[12px] font-bold text-primary-text transition hover:bg-primary hover:text-on-accent"
                        >
                          <AppIcon name="edit" size="xs" />
                          <span>{t('savedLocations:actions.edit')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(item)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center rounded-[9px] border border-danger-border bg-danger-subtle px-3 text-[12px] font-bold text-danger-strong transition hover:bg-danger-soft"
                        >
                          <span>{t('savedLocations:actions.archive')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <SavedLocationDetailsModal
        item={viewingItem}
        lang={lang}
        lookups={geoLookups}
        isArchived={isArchivedView}
        saving={saving}
        onClose={() => setViewingItemId(null)}
        onEdit={openEdit}
        onArchive={(item) => setArchiveTarget(item)}
        onRestore={(item) => void handleRestore(item)}
        onQuickPin={(item, patch) => void handleQuickPin(item, patch)}
      />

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
