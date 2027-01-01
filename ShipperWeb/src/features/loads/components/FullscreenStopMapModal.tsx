import { type KeyboardEvent as ReactKeyboardEvent } from 'react';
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
import { useActiveWorkScope } from '../../../shared/session/sessionManager.ts';
import type {
  ExternalMapCandidate,
  PublicSpatialResolveDto,
} from '../types/loads.types.ts';
import type { ShipperMapStyleMode } from '../services/shipperMapStyleService.ts';
import type {
  CatalogCityMatch,
  CatalogHubMatch,
} from '../hooks/useStopLocationResolver.ts';
import { formatHubKindLabel } from '../utils/draftFormatting.ts';
import { StopPinMapCanvas } from './StopPinMapCanvas.tsx';

export interface FullscreenStopMapModalProps {
  open: boolean;
  title: string;
  lang: 'ar' | 'en';
  readOnly: boolean;
  latitude: number | null;
  longitude: number | null;
  mapStyleMode: ShipperMapStyleMode;
  searchQuery: string;
  searchingExternal: boolean;
  resolvingPin: boolean;
  outsideWarning: boolean;
  resolvedInfo: PublicSpatialResolveDto | null;
  catalogMatches: { cities: CatalogCityMatch[]; hubs: CatalogHubMatch[] };
  externalResults: ExternalMapCandidate[];
  onChangeSearchQuery: (q: string) => void;
  onSearchSubmit: () => void;
  onSelectHub: (hubId: string) => void;
  onSelectCity: (cityId: string) => void;
  onSelectExternal: (candidate: ExternalMapCandidate) => void;
  onPickPin: (lat: number, lng: number) => void;
  onChangeStyleMode: (nextMode: ShipperMapStyleMode) => void;
  onDismissMatches?: () => void;
  onClose: () => void;
}

/**
 * Fullscreen interactive map dialog with integrated search, Streets/Satellite toggle,
 * and automatic spatial region resolution.
 */
export function FullscreenStopMapModal({
  open,
  title,
  lang,
  readOnly,
  latitude,
  longitude,
  mapStyleMode,
  searchQuery,
  searchingExternal,
  resolvingPin,
  outsideWarning,
  resolvedInfo,
  catalogMatches,
  externalResults,
  onChangeSearchQuery,
  onSearchSubmit,
  onSelectHub,
  onSelectCity,
  onSelectExternal,
  onPickPin,
  onChangeStyleMode,
  onDismissMatches,
  onClose,
}: FullscreenStopMapModalProps) {
  const { t } = useTranslation(['loads', 'common']);

  const hasMatches =
    catalogMatches.hubs.length > 0 ||
    catalogMatches.cities.length > 0 ||
    externalResults.length > 0;

  useEscapeLayer({ active: open, onDismiss: onClose });
  useFocusRestore(open);
  useActiveWorkScope(open);

  useEscapeLayer({
    active: Boolean(open && !readOnly && hasMatches && onDismissMatches),
    onDismiss: () => onDismissMatches?.(),
  });

  if (!open) return null;

  const handleModalKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (isEditableTarget(event.target)) return;
    if (matchesShortcut(event.nativeEvent, { code: 'KeyF' })) {
      event.preventDefault();
      onClose();
      return;
    }
    if (matchesShortcut(event.nativeEvent, { code: 'KeyM' })) {
      event.preventDefault();
      onChangeStyleMode(mapStyleMode === 'streets' ? 'satellite' : 'streets');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-shortcut-map="true"
      tabIndex={-1}
      onKeyDown={handleModalKeyDown}
      className="shipper-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-scrim p-3 outline-none sm:p-5"
    >
      <div className="shipper-modal-panel flex h-[90vh] w-[96vw] max-w-6xl flex-col overflow-hidden rounded-[20px] border border-line bg-surface shadow-2xl">
        {/* Top Modal Header + Integrated Search */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle bg-surface px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary-soft text-primary-text">
              <AppIcon name="mapPin" size="sm" />
            </span>
            <div>
              <h2 className="text-[15.5px] font-bold text-ink">{title}</h2>
              {latitude !== null && longitude !== null && (
                <p dir="ltr" className="text-[11.5px] font-medium text-ink-muted tabular-nums">
                  {latitude.toFixed(6)}, {longitude.toFixed(6)}
                </p>
              )}
            </div>
          </div>

          {!readOnly && (
            <div className="relative flex min-w-[260px] flex-1 max-w-xl gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    onSearchSubmit();
                  }
                }}
                placeholder={t('loads:editor.locations.searchPlaceholder')}
                className="shipper-input min-h-[40px] px-3 text-[13px]"
              />
              <button
                type="button"
                onClick={onSearchSubmit}
                disabled={searchingExternal || searchQuery.trim().length < 2}
                className="shipper-btn-press inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] bg-primary px-3.5 text-[13px] font-bold text-on-accent hover:bg-primary-hover disabled:opacity-50"
              >
                <AppIcon name="search" size="xs" />
                <span>{t('loads:editor.locations.searchBtn')}</span>
              </button>

              {hasMatches && (
                <div className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-56 space-y-1 overflow-y-auto rounded-[12px] border border-line bg-surface p-2 shadow-xl">
                  {catalogMatches.hubs.map(({ hub, regionName }) => (
                    <button
                      key={hub.hubId}
                      type="button"
                      onClick={() => onSelectHub(hub.hubId)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-start text-[12.5px] font-semibold text-ink hover:bg-primary-soft"
                    >
                      <span className="truncate">
                        {lang === 'en' ? hub.nameEn : hub.nameAr}
                        {regionName ? (
                          <span className="ms-1.5 text-[11.5px] font-normal text-ink-muted">
                            · {regionName}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 rounded-full bg-copper-soft px-2 py-0.5 text-[11px] font-bold text-copper-accent">
                        {formatHubKindLabel(hub.hubKind, t)}
                      </span>
                    </button>
                  ))}
                  {catalogMatches.cities.map(({ city, regionName }) => (
                    <button
                      key={city.cityId}
                      type="button"
                      onClick={() => onSelectCity(city.cityId)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-start text-[12.5px] font-semibold text-ink hover:bg-primary-soft"
                    >
                      <span className="truncate">
                        {lang === 'en' ? city.nameEn : city.nameAr}
                        {regionName ? (
                          <span className="ms-1.5 text-[11.5px] font-normal text-ink-muted">
                            · {regionName}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-bold text-primary-text">
                        {t('loads:editor.locations.verifiedCityTag')}
                      </span>
                    </button>
                  ))}
                  {externalResults.map((ext) => (
                    <button
                      key={ext.id}
                      type="button"
                      onClick={() => onSelectExternal(ext)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-start text-[12px] text-ink-secondary hover:bg-surface-subtle"
                    >
                      <span className="truncate">{ext.label}</span>
                      <AppIcon name="mapPin" size="xs" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common:actions.close')}
            className="shipper-btn-press inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] border border-line bg-surface text-ink-secondary hover:border-primary hover:text-ink"
          >
            <AppIcon name="minimize" size="sm" />
          </button>
        </div>

        {/* Fullscreen Interactive Map */}
        <div className="relative flex-1 p-3 sm:p-4">
          <StopPinMapCanvas
            latitude={latitude}
            longitude={longitude}
            readOnly={readOnly}
            mapStyleMode={mapStyleMode}
            onChangeStyleMode={onChangeStyleMode}
            onPickPin={onPickPin}
            heightClassName="h-full"
          />
        </div>

        {/* Bottom Status & Confirm Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line-subtle bg-surface-subtle px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
            {resolvingPin && (
              <span className="font-semibold text-primary-text">
                {t('loads:editor.locations.resolvingPin')}
              </span>
            )}
            {!resolvingPin && resolvedInfo?.matchedInCatalog && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 font-bold text-success-strong">
                <AppIcon name="check" size="xs" />
                <span>
                  {lang === 'en'
                    ? `${resolvedInfo.country?.nameEn ?? ''} · ${resolvedInfo.primaryRegion?.nameEn ?? ''}`
                    : `${resolvedInfo.country?.nameAr ?? ''} · ${resolvedInfo.primaryRegion?.nameAr ?? ''}`}
                </span>
              </span>
            )}
            {outsideWarning && (
              <span className="font-semibold text-danger-strong">
                {t('loads:editor.locations.outsideScopeWarning')}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shipper-btn-press inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-5 text-[13.5px] font-bold text-on-accent hover:bg-primary-hover"
          >
            <AppIcon name="check" size="sm" />
            <span>{t('loads:editor.locations.confirmPinBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
