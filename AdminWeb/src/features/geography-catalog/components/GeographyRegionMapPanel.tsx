import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import {
  type GeocodingCandidate,
  searchLocations,
} from '../services/geocodingService.ts';
import type { CountryDto } from '../types/geography.types.ts';
import { InteractiveGeofenceMap } from './InteractiveGeofenceMap.tsx';

export interface GeographyRegionMapPanelProps {
  parentCountry: CountryDto | null;
  activeBoundaryGeoJson: string | null;
  hasStoredBoundary: boolean;
  onSelectRegionCandidate: (candidate: GeocodingCandidate) => void;
}

/**
 * Search-enabled map panel for Centered Region Create/Edit Modal:
 * resolves region names and previews stored boundaries without automatically attaching external polygons.
 */
export function GeographyRegionMapPanel({
  parentCountry,
  activeBoundaryGeoJson,
  hasStoredBoundary,
  onSelectRegionCandidate,
}: GeographyRegionMapPanelProps) {
  const { t, i18n } = useTranslation('geography');
  const langCode: 'ar' | 'en' = i18n.language.startsWith('en') ? 'en' : 'ar';

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<GeocodingCandidate[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [previewCenter, setPreviewCenter] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [recenterNonce, setRecenterNonce] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return undefined;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      void searchLocations(trimmed, langCode, {
        countryIso2: parentCountry?.isoAlpha2,
        includePolygon: false,
        signal: ctrl.signal,
      })
        .then((candidates) => {
          if (ctrl.signal.aborted) return;
          setResults(candidates);
          setSearchError(candidates.length === 0 ? t('inspector.geocodingEmpty') : null);
        })
        .catch((err) => {
          if (!ctrl.signal.aborted && (err as Error).name !== 'AbortError') {
            setSearchError(t('inspector.geocodingError'));
          }
        });
    }, 320);

    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [langCode, parentCountry?.isoAlpha2, query, t]);

  const handleSearch = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setSearching(true);
    setSearchError(null);
    try {
      const candidates = await searchLocations(trimmed, langCode, {
        countryIso2: parentCountry?.isoAlpha2,
        includePolygon: false,
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return;
      setResults(candidates);
      if (candidates.length === 0) {
        setSearchError(t('inspector.geocodingEmpty'));
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setSearchError(t('inspector.geocodingError'));
      }
    } finally {
      if (abortRef.current === ctrl) {
        setSearching(false);
      }
    }
  };

  const handlePickCandidate = (cand: GeocodingCandidate) => {
    setResults([]);
    setSearchError(null);
    setQuery(cand.label);
    setPreviewCenter({ lat: cand.lat, lng: cand.lng });
    setRecenterNonce((n) => n + 1);
    onSelectRegionCandidate(cand);
  };

  return (
    <div className="flex h-full flex-col justify-between gap-2.5 rounded-[16px] border border-line-subtle bg-surface-subtle p-3.5">
      <div className="relative space-y-1.5">
        <label
          htmlFor="geo-region-map-search"
          className="block text-[12.5px] font-bold text-ink"
        >
          {t('drawer.regionSearchLabel')}
        </label>
        <div className="flex items-center gap-1.5 rounded-[11px] border border-line bg-surface px-2.5 py-1.5">
          <AppIcon name="search" size="xs" className="shrink-0 text-ink-muted" />
          <input
            id="geo-region-map-search"
            name="regionMapSearch"
            type="text"
            value={query}
            onChange={(e) => {
              const next = e.target.value;
              setQuery(next);
              if (next.trim().length < 2) {
                setResults([]);
                setSearchError(null);
              }
            }}
            onKeyDown={(e) => {
              if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void handleSearch();
              }
            }}
            placeholder={t('drawer.regionSearchPlaceholder')}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-faint"
          />
          <button
            type="button"
            disabled={searching || query.trim().length < 2}
            onClick={() => void handleSearch()}
            className="inline-flex min-h-[30px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] bg-primary px-3 text-[12px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
          >
            {searching ? '...' : t('inspector.searchButton')}
          </button>
        </div>

        {(results.length > 0 || searchError) && (
          <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded-[12px] border border-line bg-surface p-1 shadow-xl">
            {searchError ? (
              <p className="px-3 py-2 text-[12px] font-medium text-ink-muted">
                {searchError}
              </p>
            ) : (
              results.map((cand) => (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => handlePickCandidate(cand)}
                  className="flex w-full cursor-pointer items-start justify-between gap-2 rounded-[9px] px-2.5 py-2 text-start transition-colors hover:bg-surface-subtle"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-bold text-ink">
                      {cand.label}
                    </p>
                    <p className="truncate text-[11px] text-ink-muted">
                      {cand.subtitle}
                    </p>
                  </div>
                  {cand.countryCode && (
                    <StatusBadge label={cand.countryCode} tone="info" />
                  )}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <InteractiveGeofenceMap
        readOnly={true}
        countryIso2={parentCountry?.isoAlpha2}
        boundaryGeoJson={activeBoundaryGeoJson}
        latitude={previewCenter?.lat ?? null}
        longitude={previewCenter?.lng ?? null}
        radiusKm={null}
        recenterNonce={recenterNonce}
        heightClassName="h-[290px]"
        showSearch={false}
        showRadiusSlider={false}
        allowFullscreen={true}
        onChangeCoords={() => undefined}
      />

      <p
        className={`flex items-center gap-2 rounded-[10px] border px-3 py-2 text-[12px] font-semibold ${
          hasStoredBoundary
            ? 'border-primary-border/60 bg-surface text-success-strong'
            : 'border-line-subtle bg-surface text-ink-muted'
        }`}
      >
        <span>
          {hasStoredBoundary
            ? t('drawer.regionStoredBoundaryHint')
            : t('drawer.regionBoundaryMissing')}
        </span>
      </p>
    </div>
  );
}
