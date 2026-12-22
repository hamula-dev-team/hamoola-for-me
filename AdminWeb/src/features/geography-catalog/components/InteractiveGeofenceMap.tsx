import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import {
  isEditableTarget,
  matchesShortcut,
} from '../../../shared/keyboard/keyboardUtils.ts';
import {
  useEscapeLayer,
  useFocusRestore,
} from '../../../shared/keyboard/useEscapeLayer.ts';
import {
  type GeocodingCandidate,
  searchLocations,
} from '../services/geocodingService.ts';
import { normalizeSearchText } from '../utils/arabicTextUtils.ts';
import {
  getFastUserLocation,
  haversineDistanceKm,
} from '../services/geolocationService.ts';
import type { MapVisualMode } from '../services/mapStyleService.ts';
import {
  type GeofenceOverviewItem,
  MapViewportCanvas,
} from './MapViewportCanvas.tsx';

export type { GeofenceOverviewItem, MapVisualMode };

export interface InteractiveGeofenceMapProps {
  latitude: number | null;
  longitude: number | null;
  radiusKm: number | null;
  overviewCenter?: [number, number];
  overviewItems?: GeofenceOverviewItem[];
  activeItemId?: string | null;
  countryIso2?: string | null;
  boundaryGeoJson?: string | null;
  recenterNonce?: number;
  autoLocateOnEmpty?: boolean;
  localCatalogCandidates?: GeocodingCandidate[];
  heightClassName?: string;
  showSearch?: boolean;
  showRadiusSlider?: boolean;
  allowFullscreen?: boolean;
  readOnly?: boolean;
  onChangeCoords: (lat: number, lng: number) => void;
  onChangeRadius?: (radiusKm: number) => void;
  onSelectOverviewItem?: (id: string) => void;
  onSelectCandidate?: (candidate: GeocodingCandidate) => void;
}

const DEFAULT_OVERVIEW_CENTER: [number, number] = [44.2, 15.37];

/**
 * High-craft Geospatial Studio wrapping MapViewportCanvas with Arabic-first Vector/Satellite/3D Globe modes,
 * automatic Orbital Spin animation, Fast Geolocation ("My Location"), Multi-Zone Overview,
 * draggable radius handle, Distance Ruler, and Fullscreen Space Studio.
 */
export function InteractiveGeofenceMap({
  latitude,
  longitude,
  radiusKm,
  overviewCenter = DEFAULT_OVERVIEW_CENTER,
  overviewItems,
  activeItemId,
  countryIso2,
  boundaryGeoJson = null,
  recenterNonce = 0,
  autoLocateOnEmpty = false,
  localCatalogCandidates = [],
  heightClassName = 'h-60',
  showSearch = true,
  showRadiusSlider = true,
  allowFullscreen = true,
  readOnly = false,
  onChangeCoords,
  onChangeRadius,
  onSelectOverviewItem,
  onSelectCandidate,
}: InteractiveGeofenceMapProps) {
  const { t, i18n } = useTranslation('geography');
  const langCode: 'ar' | 'en' = i18n.language.startsWith('en') ? 'en' : 'ar';

  const [mode, setMode] = useState<MapVisualMode>('streets');
  const [autoSpin, setAutoSpin] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  const [showOverview, setShowOverview] = useState(
    () => Boolean(overviewItems && overviewItems.length > (readOnly ? 0 : 1)),
  );
  const [rulerActive, setRulerActive] = useState(false);
  const [rulerPoints, setRulerPoints] = useState<[number, number][]>([]);

  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [internalRecenterNonce, setInternalRecenterNonce] = useState(0);

  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<GeocodingCandidate[]>([]);
  const [searchMessage, setSearchMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const searchAreaRef = useRef<HTMLDivElement | null>(null);
  const onChangeCoordsRef = useRef(onChangeCoords);
  const autoLocatedOnceRef = useRef(false);

  useEffect(() => {
    onChangeCoordsRef.current = onChangeCoords;
  }, [onChangeCoords]);

  const hasDropdownOpen = results.length > 0 || searchMessage !== null;

  const dismissSearchResults = () => {
    abortRef.current?.abort();
    setSearching(false);
    setResults([]);
    setSearchMessage(null);
  };

  // Auto-detect real location quickly on Create forms when coordinates start empty.
  useEffect(() => {
    if (!autoLocateOnEmpty || autoLocatedOnceRef.current) return;
    if (latitude !== null || longitude !== null) return;
    autoLocatedOnceRef.current = true;

    let cancelled = false;
    void getFastUserLocation().then((coords) => {
      if (cancelled || !coords) return;
      onChangeCoordsRef.current(coords.lat, coords.lng);
    });

    return () => {
      cancelled = true;
    };
  }, [autoLocateOnEmpty, latitude, longitude]);

  useEscapeLayer({
    active: fullscreen,
    onDismiss: () => setFullscreen(false),
  });
  useFocusRestore(fullscreen);

  // Register dropdown above fullscreen in LIFO stack so first Escape dismisses search results.
  useEscapeLayer({
    active: hasDropdownOpen,
    onDismiss: dismissSearchResults,
  });

  const handleMapContainerKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (isEditableTarget(event.target)) return;
    if (allowFullscreen && matchesShortcut(event.nativeEvent, { code: 'KeyF' })) {
      event.preventDefault();
      setFullscreen((prev) => !prev);
      return;
    }
    if (matchesShortcut(event.nativeEvent, { code: 'KeyM' })) {
      event.preventDefault();
      const order: MapVisualMode[] = ['globe', 'streets', 'satellite'];
      setMode((prev) => {
        const next = order[(order.indexOf(prev) + 1) % order.length];
        setAutoSpin(next === 'globe');
        return next;
      });
    }
  };

  // Dismiss dropdown cleanly when clicking outside search area.
  useEffect(() => {
    if (!hasDropdownOpen) return undefined;
    const onPointerDown = (e: PointerEvent) => {
      if (searchAreaRef.current && !searchAreaRef.current.contains(e.target as Node)) {
        dismissSearchResults();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [hasDropdownOpen]);

  const handleModeSwitch = (nextMode: MapVisualMode) => {
    setMode(nextMode);
    if (nextMode === 'globe') {
      setAutoSpin(true);
      if (latitude === null && longitude === null) {
        void handleLocateMe({ silentError: true });
      }
    }
  };

  const handleLocateMe = async (opts?: { silentError?: boolean }) => {
    setLocating(true);
    setLocationNotice(null);
    const coords = await getFastUserLocation({ bypassCache: !opts?.silentError });
    setLocating(false);

    if (!coords) {
      if (!opts?.silentError) {
        setLocationNotice(t('inspector.locationUnavailable'));
      }
      return;
    }

    setAutoSpin(false);
    if (mode === 'globe' && !opts?.silentError) {
      setMode('streets');
    }
    if (!readOnly) {
      onChangeCoords(coords.lat, coords.lng);
    }
    setInternalRecenterNonce((n) => n + 1);
  };

  const handleAddRulerPoint = (lngLat: [number, number]) => {
    setRulerPoints((prev) => {
      if (prev.length >= 2) return [lngLat];
      return [...prev, lngLat];
    });
  };

  const rulerKm =
    rulerPoints.length === 2
      ? Number(
          haversineDistanceKm(
            rulerPoints[0][1],
            rulerPoints[0][0],
            rulerPoints[1][1],
            rulerPoints[1][0],
          ).toFixed(1),
        )
      : null;

  const rulerLabelText =
    rulerKm !== null ? t('inspector.rulerResult', { km: rulerKm }) : null;

  const matchingLocal = useMemo(() => {
    const nq = normalizeSearchText(searchText);
    if (nq.length < 2 || localCatalogCandidates.length === 0) return [];
    return localCatalogCandidates
      .filter((c) => {
        const hay = normalizeSearchText(`${c.label} ${c.nameAr ?? ''} ${c.nameEn ?? ''} ${c.subtitle}`);
        return hay.includes(nq);
      })
      .slice(0, 4);
  }, [localCatalogCandidates, searchText]);

  const executeSearch = async (rawQuery: string, signal: AbortSignal) => {
    const q = rawQuery.trim();
    if (q.length < 2) return;
    setSearching(true);
    setSearchMessage(null);
    try {
      const items = await searchLocations(q, langCode, {
        signal,
        countryIso2,
      });
      if (signal.aborted) return;
      const merged = [...matchingLocal, ...items];
      setResults(merged);
      if (merged.length === 0) {
        setSearchMessage(t('inspector.geocodingEmpty'));
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        if (matchingLocal.length > 0) {
          setResults(matchingLocal);
        } else {
          setSearchMessage(t('inspector.geocodingError'));
        }
      }
    } finally {
      if (!signal.aborted) setSearching(false);
    }
  };

  // Fast debounced search-as-you-type so admins get instant suggestions without manual clicks.
  useEffect(() => {
    const q = searchText.trim();
    if (q.length < 2 || !showSearch) return undefined;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      void executeSearch(q, ctrl.signal);
    }, 320);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText, countryIso2, langCode, showSearch]);

  const handleSearch = async () => {
    const q = searchText.trim();
    if (q.length < 2) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    await executeSearch(q, ctrl.signal);
  };

  const handleSelectCandidate = (item: GeocodingCandidate) => {
    dismissSearchResults();
    setSearchText(item.label);
    setAutoSpin(false);
    if (mode === 'globe') {
      setMode('streets');
    }
    onChangeCoords(Number(item.lat.toFixed(6)), Number(item.lng.toFixed(6)));
    setInternalRecenterNonce((n) => n + 1);
    onSelectCandidate?.(item);
  };

  const renderModeButtons = () => (
    <div className="inline-flex items-center gap-1 rounded-[10px] border border-line-subtle bg-surface/95 p-1 shadow-sm backdrop-blur-md">
      {(
        [
          { key: 'streets', label: t('inspector.streetsMode'), icon: 'mapPin' },
          { key: 'globe', label: t('inspector.globeMode'), icon: 'globe' },
          { key: 'satellite', label: t('inspector.satelliteMode'), icon: 'layers' },
        ] as const
      ).map((item) => {
        const active = mode === item.key;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => handleModeSwitch(item.key)}
            className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-[8px] px-2.5 text-[11.5px] font-bold transition-colors ${
              active
                ? 'bg-primary text-on-accent'
                : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
            }`}
          >
            <AppIcon name={item.icon} size="xs" />
            <span>{item.label}</span>
          </button>
        );
      })}
      {mode === 'globe' && (
        <button
          type="button"
          onClick={() => setAutoSpin((s) => !s)}
          title={autoSpin ? t('inspector.autoSpinOn') : t('inspector.autoSpinOff')}
          className={`inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-[8px] px-2 text-[11px] font-bold transition-colors ${
            autoSpin
              ? 'bg-copper-soft text-copper-text'
              : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
          }`}
        >
          <AppIcon name={autoSpin ? 'pause' : 'play'} size="xs" />
          <span className="hidden sm:inline">
            {autoSpin ? t('inspector.autoSpinOn') : t('inspector.autoSpinOff')}
          </span>
        </button>
      )}
    </div>
  );

  const renderToolButtons = (compact: boolean) => (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={locating}
        onClick={() => void handleLocateMe()}
        title={t('inspector.locateMe')}
        className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[10px] border border-line-subtle bg-surface/95 px-2.5 text-[11.5px] font-bold text-primary-text shadow-sm backdrop-blur-md transition-colors hover:border-primary hover:bg-primary-soft disabled:opacity-60"
      >
        <AppIcon name="crosshair" size="xs" />
        {(!compact || locating) && (
          <span>{locating ? t('inspector.locating') : t('inspector.locateMe')}</span>
        )}
      </button>

      {overviewItems && overviewItems.length > 1 && (
        <button
          type="button"
          onClick={() => setShowOverview((v) => !v)}
          title={t('inspector.overviewToggle')}
          className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[10px] border px-2.5 text-[11.5px] font-bold shadow-sm backdrop-blur-md transition-colors ${
            showOverview
              ? 'border-copper-accent bg-copper-soft text-copper-text'
              : 'border-line-subtle bg-surface/95 text-ink-secondary hover:border-primary'
          }`}
        >
          <AppIcon name="layers" size="xs" />
          {!compact && <span>{t('inspector.overviewToggle')}</span>}
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          setRulerActive((prev) => {
            if (prev) setRulerPoints([]);
            return !prev;
          });
        }}
        title={t('inspector.rulerToggle')}
        className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[10px] border px-2.5 text-[11.5px] font-bold shadow-sm backdrop-blur-md transition-colors ${
          rulerActive
            ? 'border-primary bg-primary text-on-accent'
            : 'border-line-subtle bg-surface/95 text-ink-secondary hover:border-primary'
        }`}
      >
        <AppIcon name="ruler" size="xs" />
        {!compact && <span>{t('inspector.rulerToggle')}</span>}
      </button>
    </div>
  );

  const renderSearchBar = (compact: boolean) =>
    showSearch && (
      <div ref={searchAreaRef} className="relative">
        <div className="flex items-center gap-1.5 rounded-[11px] border border-line bg-surface px-2.5 py-1.5 shadow-sm backdrop-blur-md">
          <AppIcon name="search" size="xs" className="shrink-0 text-ink-muted" />
          <input
            id="geo-map-search"
            name="geoMapSearch"
            type="text"
            value={searchText}
            onChange={(e) => {
              const nextValue = e.target.value;
              setSearchText(nextValue);
              if (nextValue.trim().length < 2) {
                dismissSearchResults();
              }
            }}
            onKeyDown={(e) => {
              if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void handleSearch();
              }
            }}
            placeholder={t('inspector.searchPlaceholder')}
            className={`min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-faint ${
              compact ? 'text-[12px]' : 'text-[13.5px]'
            }`}
          />
          {searchText.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSearchText('');
                dismissSearchResults();
              }}
              aria-label={t('inspector.clearSearch')}
              className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
            >
              <AppIcon name="close" size="xs" />
            </button>
          )}
          <button
            type="button"
            disabled={searching || searchText.trim().length < 2}
            onClick={() => void handleSearch()}
            className="inline-flex min-h-[28px] shrink-0 cursor-pointer items-center rounded-[8px] bg-primary px-2.5 text-[11.5px] font-bold text-on-accent transition-opacity hover:bg-primary-hover disabled:opacity-50"
          >
            {searching ? '...' : t('inspector.searchButton')}
          </button>
        </div>

        {(results.length > 0 || searchMessage) && (
          <div
            className={`absolute inset-x-0 top-full z-40 mt-1.5 overflow-y-auto rounded-[12px] border border-line-subtle bg-surface p-1.5 shadow-xl ${
              compact ? 'max-h-36' : 'max-h-64'
            }`}
          >
            {searchMessage ? (
              <p className="px-2.5 py-2 text-[12px] font-medium text-ink-muted">
                {searchMessage}
              </p>
            ) : (
              results.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectCandidate(item)}
                  className="flex w-full cursor-pointer items-start gap-2 rounded-[8px] px-2.5 py-2 text-start transition-colors hover:bg-primary-soft/60"
                >
                  <AppIcon
                    name="mapPin"
                    size="xs"
                    className="mt-1 shrink-0 text-primary-text"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[12.5px] font-bold text-ink">
                        {item.label}
                      </p>
                      {item.sourceKind === 'catalog' && (
                        <span className="shrink-0 rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-bold text-success-strong">
                          {t('inspector.inCatalogBadge')}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-ink-muted">
                      {item.subtitle}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    );

  const inlineMap = (
    <div
      data-shortcut-map="true"
      tabIndex={0}
      onKeyDown={handleMapContainerKeyDown}
      className={`relative w-full overflow-hidden rounded-[14px] border border-line-subtle bg-canvas outline-none focus-visible:ring-2 focus-visible:ring-primary/25 ${heightClassName}`}
    >
      <MapViewportCanvas
        latitude={latitude}
        longitude={longitude}
        radiusKm={radiusKm}
        overviewCenter={overviewCenter}
        overviewItems={overviewItems}
        activeItemId={activeItemId}
        showOverview={showOverview}
        rulerActive={rulerActive}
        rulerPoints={rulerPoints}
        mode={mode}
        autoSpin={autoSpin}
        readOnly={readOnly}
        isFullscreen={false}
        lang={langCode}
        rulerLabelText={rulerLabelText}
        boundaryGeoJson={boundaryGeoJson}
        recenterNonce={recenterNonce + internalRecenterNonce}
        onStopSpin={() => setAutoSpin(false)}
        onChangeCoords={onChangeCoords}
        onChangeRadius={onChangeRadius}
        onSelectOverviewItem={onSelectOverviewItem}
        onAddRulerPoint={handleAddRulerPoint}
      />

      {/* Top HUD: Search, My Location / Overview / Ruler & Fullscreen */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-20 flex flex-col gap-1.5">
        <div className="pointer-events-auto flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">{!fullscreen && renderSearchBar(true)}</div>
          <div className="flex shrink-0 items-center gap-1.5">
            {renderToolButtons(true)}
            {allowFullscreen && (
              <button
                type="button"
                onClick={() => setFullscreen(true)}
                title={t('inspector.fullscreenOpen')}
                className="inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1 rounded-[10px] border border-line-subtle bg-surface/95 px-2.5 text-[11.5px] font-bold text-primary-text shadow-sm backdrop-blur-md transition-colors hover:border-primary hover:bg-primary-soft"
              >
                <AppIcon name="maximize" size="xs" />
                <span className="hidden sm:inline">{t('inspector.fullscreenOpen')}</span>
              </button>
            )}
          </div>
        </div>

        {locationNotice && (
          <div className="pointer-events-auto self-start rounded-[8px] border border-warning-border bg-notice-soft/95 px-2.5 py-1 text-[11px] font-semibold text-notice-strong shadow-xs backdrop-blur-xs">
            {locationNotice}
          </div>
        )}

        {rulerActive && (
          <div className="pointer-events-auto self-start rounded-[8px] border border-primary-border bg-surface/95 px-2.5 py-1 text-[11px] font-bold text-primary-text shadow-xs backdrop-blur-md">
            {rulerLabelText ?? t('inspector.rulerHint')}
          </div>
        )}
      </div>

      {/* Bottom HUD: Style Switcher & Radius Badge */}
      <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto">{renderModeButtons()}</div>
        {radiusKm !== null && radiusKm > 0 && (
          <div className="rounded-[999px] border border-line-subtle bg-surface/95 px-2.5 py-1 text-[11.5px] font-bold text-primary-text shadow-sm backdrop-blur-md tabular-nums">
            {t('badges.radiusValue', { km: radiusKm })}
          </div>
        )}
      </div>
    </div>
  );

  const fullscreenOverlay =
    fullscreen &&
    createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('inspector.fullscreenTitle')}
        data-shortcut-map="true"
        tabIndex={-1}
        onKeyDown={handleMapContainerKeyDown}
        className="fixed inset-0 z-[100] flex flex-col bg-canvas outline-none"
      >
        {/* Fullscreen Studio Header (z-30 keeps search dropdown above map canvas) */}
        <header className="relative z-30 flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle bg-surface px-5 py-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary-soft text-primary-text">
              <AppIcon name="globe" size="md" />
            </span>
            <div>
              <h2 className="text-[15.5px] font-bold text-ink">
                {t('inspector.fullscreenTitle')}
              </h2>
              <p className="text-[12px] text-ink-muted">
                {t('inspector.radiusHandleHint')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-64 sm:w-80">{renderSearchBar(false)}</div>
            {renderToolButtons(false)}
            {renderModeButtons()}
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-surface-subtle px-3 text-[13px] font-bold text-ink hover:border-primary"
            >
              <AppIcon name="close" size="xs" />
              <span>{t('inspector.confirmLocation')}</span>
            </button>
          </div>
        </header>

        {/* Full-Viewport MapLibre Canvas */}
        <div className="relative flex-1 overflow-hidden">
          <MapViewportCanvas
            latitude={latitude}
            longitude={longitude}
            radiusKm={radiusKm}
            overviewCenter={overviewCenter}
            overviewItems={overviewItems}
            activeItemId={activeItemId}
            showOverview={showOverview}
            rulerActive={rulerActive}
            rulerPoints={rulerPoints}
            mode={mode}
            autoSpin={autoSpin}
            readOnly={readOnly}
            isFullscreen={true}
            lang={langCode}
            rulerLabelText={rulerLabelText}
            boundaryGeoJson={boundaryGeoJson}
            recenterNonce={recenterNonce + internalRecenterNonce}
            onStopSpin={() => setAutoSpin(false)}
            onChangeCoords={onChangeCoords}
            onChangeRadius={onChangeRadius}
            onSelectOverviewItem={onSelectOverviewItem}
            onAddRulerPoint={handleAddRulerPoint}
          />

          {locationNotice && (
            <div className="pointer-events-auto absolute start-5 top-4 z-20 rounded-[10px] border border-warning-border bg-notice-soft/95 px-3 py-1.5 text-[12px] font-semibold text-notice-strong shadow-sm backdrop-blur-md">
              {locationNotice}
            </div>
          )}

          {rulerActive && (
            <div className="pointer-events-auto absolute end-5 top-4 z-20 flex items-center gap-2 rounded-[10px] border border-primary-border bg-surface/95 px-3 py-1.5 text-[12.5px] font-bold text-primary-text shadow-md backdrop-blur-md">
              <AppIcon name="ruler" size="xs" />
              <span>{rulerLabelText ?? t('inspector.rulerHint')}</span>
            </div>
          )}

          {/* Floating Bottom Telemetry & Radius Bar */}
          <div className="pointer-events-none absolute inset-x-4 bottom-5 z-20 flex justify-center">
            <div className="pointer-events-auto flex flex-wrap items-center gap-4 rounded-[16px] border border-line-subtle bg-surface/95 px-5 py-3 shadow-xl backdrop-blur-md">
              <div className="flex items-center gap-2 text-[13px]">
                <span className="font-semibold text-ink-muted">
                  {t('inspector.latitude')}:
                </span>
                <code
                  dir="ltr"
                  className="rounded-[8px] bg-canvas px-2.5 py-1 font-mono font-bold text-ink tabular-nums"
                >
                  {latitude !== null ? latitude.toFixed(6) : '—'}
                </code>
              </div>

              <div className="flex items-center gap-2 text-[13px]">
                <span className="font-semibold text-ink-muted">
                  {t('inspector.longitude')}:
                </span>
                <code
                  dir="ltr"
                  className="rounded-[8px] bg-canvas px-2.5 py-1 font-mono font-bold text-ink tabular-nums"
                >
                  {longitude !== null ? longitude.toFixed(6) : '—'}
                </code>
              </div>

              {showRadiusSlider && onChangeRadius && (
                <div className="flex items-center gap-3">
                  <label
                    htmlFor="fullscreen-geo-radius"
                    className="text-[13px] font-bold text-ink"
                  >
                    {t('inspector.radius')}
                  </label>
                  <input
                    id="fullscreen-geo-radius"
                    type="range"
                    min={1}
                    max={100}
                    step={0.5}
                    value={radiusKm ?? 15}
                    onChange={(e) => onChangeRadius(Number(e.target.value))}
                    className="h-2 w-36 cursor-pointer accent-copper-accent"
                  />
                  <span className="rounded-[999px] bg-primary-soft px-3 py-1 font-mono text-[12.5px] font-bold text-primary-text tabular-nums">
                    {t('badges.radiusValue', { km: radiusKm ?? 15 })}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setFullscreen(false)}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13.5px] font-bold text-on-accent transition-colors hover:bg-primary-hover"
              >
                <AppIcon name="check" size="xs" />
                <span>{t('inspector.confirmLocation')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>,
      document.body,
    );

  return (
    <>
      {!fullscreen && inlineMap}
      {fullscreenOverlay}
    </>
  );
}
