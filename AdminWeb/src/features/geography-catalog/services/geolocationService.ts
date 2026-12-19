import type { GeoJSONSource } from 'maplibre-gl';

export type GeoJsonFeatureCollection = Parameters<GeoJSONSource['setData']>[0];

export interface UserCoordinates {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
}

const EARTH_RADIUS_KM = 6371;
const LOCATION_CACHE_KEY = 'hamoola_admin_last_coords_v1';
const CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Validates that latitude [-90, 90] and longitude [-180, 180] are finite WGS84 coordinates.
 */
export function isValidLatLng(
  lat: number | null | undefined,
  lng: number | null | undefined,
): boolean {
  return (
    lat !== null &&
    lat !== undefined &&
    lng !== null &&
    lng !== undefined &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Computes exact spherical great-circle distance in kilometers between two lat/lng points.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Computes destination coordinates along a bearing (degrees clockwise from north) at a given distance in km.
 */
export function computePointAtBearingKm(
  lat: number,
  lng: number,
  bearingDeg: number,
  distanceKm: number,
): [number, number] {
  const angularDist = distanceKm / EARTH_RADIUS_KM;
  const bearingRad = (bearingDeg * Math.PI) / 180;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;

  const sinDestLat =
    Math.sin(latRad) * Math.cos(angularDist) +
    Math.cos(latRad) * Math.sin(angularDist) * Math.cos(bearingRad);
  const destLat = Math.asin(sinDestLat);
  const destLng =
    lngRad +
    Math.atan2(
      Math.sin(bearingRad) * Math.sin(angularDist) * Math.cos(latRad),
      Math.cos(angularDist) - Math.sin(latRad) * sinDestLat,
    );

  return [Number(((destLng * 180) / Math.PI).toFixed(6)), Number(((destLat * 180) / Math.PI).toFixed(6))];
}

/**
 * Builds a geodesic circular polygon GeoJSON around (lat, lng) with exact radius in kilometers.
 */
export function createGeodesicCircleGeoJson(
  lat: number | null,
  lng: number | null,
  radiusKm: number | null,
): GeoJsonFeatureCollection {
  if (
    lat === null ||
    lng === null ||
    !isValidLatLng(lat, lng) ||
    radiusKm === null ||
    !Number.isFinite(radiusKm) ||
    radiusKm <= 0
  ) {
    return { type: 'FeatureCollection', features: [] };
  }

  const points = 64;
  const ring: [number, number][] = [];
  for (let i = 0; i <= points; i += 1) {
    const bearingDeg = (i * 360) / points;
    ring.push(computePointAtBearingKm(lat, lng, bearingDeg, radiusKm));
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  };
}

function readCachedUserCoords(): UserCoordinates | null {
  try {
    const raw = sessionStorage.getItem(LOCATION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      lat?: number;
      lng?: number;
      accuracyMeters?: number | null;
      ts?: number;
    };
    if (
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      typeof parsed.ts === 'number' &&
      Date.now() - parsed.ts <= CACHE_TTL_MS
    ) {
      return {
        lat: parsed.lat,
        lng: parsed.lng,
        accuracyMeters: parsed.accuracyMeters ?? null,
      };
    }
  } catch {
    return null;
  }
  return null;
}

function writeCachedUserCoords(coords: UserCoordinates): void {
  try {
    sessionStorage.setItem(
      LOCATION_CACHE_KEY,
      JSON.stringify({ ...coords, ts: Date.now() }),
    );
  } catch {
    // Ignore private-mode storage quotas.
  }
}

/**
 * Resolves the user's real browser location quickly via cached session fix or fast geolocation lookup.
 * Returns null cleanly if browser geolocation is denied, unsupported, or timed out (never returns fake coords).
 */
export async function getFastUserLocation(options?: {
  bypassCache?: boolean;
}): Promise<UserCoordinates | null> {
  if (!options?.bypassCache) {
    const cached = readCachedUserCoords();
    if (cached) return cached;
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return null;
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const resolved: UserCoordinates = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Number.isFinite(pos.coords.accuracy)
            ? Math.round(pos.coords.accuracy)
            : null,
        };
        writeCachedUserCoords(resolved);
        resolve(resolved);
      },
      () => resolve(null),
      {
        enableHighAccuracy: Boolean(options?.bypassCache),
        maximumAge: options?.bypassCache ? 0 : CACHE_TTL_MS,
        timeout: 6500,
      },
    );
  });
}
