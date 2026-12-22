import { haversineDistanceKm, isValidLatLng } from '../services/geolocationService.ts';

export interface ParsedBoundaryPreview {
  normalizedJson: string;
  geometryType: 'Polygon' | 'MultiPolygon';
  ringCount: number;
  svgPaths: string[];
}

/** Extracts a valid Polygon or MultiPolygon GeoJSON object from raw Geometry, Feature, or FeatureCollection. */
export function extractGeometryObject(
  rawJson: unknown,
): Record<string, unknown> | null {
  if (!rawJson || typeof rawJson !== 'object') return null;
  const obj = rawJson as Record<string, unknown>;
  if (obj.type === 'Polygon' || obj.type === 'MultiPolygon') return obj;
  if (obj.type === 'Feature' && obj.geometry && typeof obj.geometry === 'object') {
    return extractGeometryObject(obj.geometry);
  }
  if (obj.type === 'FeatureCollection' && Array.isArray(obj.features)) {
    for (const feat of obj.features) {
      const candidate = extractGeometryObject(feat);
      if (candidate) return candidate;
    }
  }
  return null;
}

/** Parses GeoJSON string or object into normalized RFC-7946 Geometry + lightweight 220x96 SVG silhouette paths. */
export function parsePolygonPreview(raw: unknown): ParsedBoundaryPreview | null {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }

  const geom = extractGeometryObject(parsed);
  if (!geom || !Array.isArray(geom.coordinates)) return null;

  const polygons =
    geom.type === 'Polygon'
      ? ([geom.coordinates] as number[][][][])
      : (geom.coordinates as number[][][][]);

  const rings: [number, number][][] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const polygon of polygons) {
    if (!Array.isArray(polygon) || polygon.length === 0) continue;
    const outer = polygon[0];
    if (!Array.isArray(outer) || outer.length < 3) continue;
    const pts: [number, number][] = [];
    for (const coord of outer) {
      if (!Array.isArray(coord) || coord.length < 2) continue;
      const lng = Number(coord[0]);
      const lat = Number(coord[1]);
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) continue;
      pts.push([lng, lat]);
      if (lng < minX) minX = lng;
      if (lng > maxX) maxX = lng;
      if (lat < minY) minY = lat;
      if (lat > maxY) maxY = lat;
    }
    if (pts.length >= 3) rings.push(pts);
  }

  if (rings.length === 0 || !Number.isFinite(minX)) return null;

  const width = Math.max(maxX - minX, 0.0001);
  const height = Math.max(maxY - minY, 0.0001);
  const scale = Math.min(200 / width, 84 / height);
  const offsetX = (220 - width * scale) / 2;
  const offsetY = (96 - height * scale) / 2;

  const svgPaths = rings.map((ring) => {
    const commands = ring.map(([lng, lat], idx) => {
      const x = (offsetX + (lng - minX) * scale).toFixed(1);
      const y = (96 - (offsetY + (lat - minY) * scale)).toFixed(1);
      return `${idx === 0 ? 'M' : 'L'}${x},${y}`;
    });
    return `${commands.join(' ')} Z`;
  });

  return {
    normalizedJson: JSON.stringify(geom),
    geometryType: geom.type as 'Polygon' | 'MultiPolygon',
    ringCount: rings.length,
    svgPaths,
  };
}

/**
 * Computes a practical circular geofence radius (1–60 km) from an OSM Nominatim bounding box
 * ([south, north, west, east]) for cities, districts, and logistics hubs.
 */
export function computeBoundingBoxRadiusKm(
  boundingbox?: readonly string[] | null,
): number | null {
  if (!boundingbox || boundingbox.length < 4) return null;
  const south = Number(boundingbox[0]);
  const north = Number(boundingbox[1]);
  const west = Number(boundingbox[2]);
  const east = Number(boundingbox[3]);

  if (!isValidLatLng(south, west) || !isValidLatLng(north, east)) return null;

  const midLat = (south + north) / 2;
  const midLng = (west + east) / 2;
  const halfHeightKm = haversineDistanceKm(south, midLng, north, midLng) / 2;
  const halfWidthKm = haversineDistanceKm(midLat, west, midLat, east) / 2;
  const avgHalfSpan = (halfHeightKm + halfWidthKm) / 2;

  if (!Number.isFinite(avgHalfSpan) || avgHalfSpan <= 0) return null;

  // Clamp into sensible operational geofence range (1..60 km) rounded to 0.5 km steps.
  const clamped = Math.min(60, Math.max(1, avgHalfSpan));
  return Math.round(clamped * 2) / 2;
}

function pointInRing(lng: number, lat: number, ring: unknown[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const pi = ring[i] as number[] | undefined;
    const pj = ring[j] as number[] | undefined;
    if (!pi || !pj || pi.length < 2 || pj.length < 2) continue;
    const xi = Number(pi[0]);
    const yi = Number(pi[1]);
    const xj = Number(pj[0]);
    const yj = Number(pj[1]);
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Checks whether WGS84 point (lat, lng) lies inside a GeoJSON Geometry/Feature (Polygon or MultiPolygon). */
export function isPointInGeoJson(
  lat: number,
  lng: number,
  rawGeoJson: unknown,
): boolean {
  const geom = extractGeometryObject(rawGeoJson);
  if (!geom || !Array.isArray(geom.coordinates)) return false;

  const polygons =
    geom.type === 'Polygon'
      ? ([geom.coordinates] as unknown[][][])
      : (geom.coordinates as unknown[][][]);

  for (const polygon of polygons) {
    if (!Array.isArray(polygon) || polygon.length === 0) continue;
    const outer = polygon[0];
    if (!Array.isArray(outer) || !pointInRing(lng, lat, outer)) continue;
    let inHole = false;
    for (let h = 1; h < polygon.length; h += 1) {
      if (Array.isArray(polygon[h]) && pointInRing(lng, lat, polygon[h])) {
        inHole = true;
        break;
      }
    }
    if (!inHole) return true;
  }
  return false;
}
