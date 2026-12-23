import { setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

setWorkerUrl(maplibreWorkerUrl);

export type ShipperMapStyleMode = 'streets' | 'satellite';

const OSM_STREETS_TILE = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ESRI_SATELLITE_TILE =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ESRI_LABELS_TILE =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

/**
 * Builds the MapLibre raster specification for ShipperWeb (`streets` or `satellite`).
 * Isolates tile provider configuration behind a clean service adapter (`Rule 02`).
 */
export function buildShipperMapStyle(
  mode: ShipperMapStyleMode,
  isDark: boolean,
): StyleSpecification {
  if (mode === 'satellite') {
    return {
      version: 8,
      sources: {
        satellite: {
          type: 'raster',
          tiles: [ESRI_SATELLITE_TILE],
          tileSize: 256,
          attribution: '© Esri World Imagery',
        },
        satelliteLabels: {
          type: 'raster',
          tiles: [ESRI_LABELS_TILE],
          tileSize: 256,
        },
      },
      layers: [
        {
          id: 'esri-satellite-base',
          type: 'raster',
          source: 'satellite',
          paint: {
            'raster-contrast': isDark ? 0.08 : 0.04,
            'raster-saturation': 0.05,
          },
        },
        {
          id: 'esri-satellite-labels',
          type: 'raster',
          source: 'satelliteLabels',
          paint: {
            'raster-opacity': 0.9,
          },
        },
      ],
    };
  }

  return {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: [OSM_STREETS_TILE],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [
      {
        id: 'osm-streets-base',
        type: 'raster',
        source: 'osm',
        paint: isDark
          ? {
              'raster-brightness-max': 0.84,
              'raster-saturation': -0.32,
              'raster-contrast': 0.16,
            }
          : { 'raster-saturation': -0.12 },
      },
    ],
  };
}
