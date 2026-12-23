import { normalizeSearchText } from '../utils/arabicTextUtils.ts';
import {
  computeBoundingBoxRadiusKm,
  parsePolygonPreview,
} from '../utils/geoJsonUtils.ts';

export interface GeocodingCandidate {
  id: string;
  label: string;
  subtitle: string;
  lat: number;
  lng: number;
  nameAr?: string;
  nameEn?: string;
  countryCode?: string;
  stateName?: string;
  countyName?: string;
  cityName?: string;
  boundingbox?: string[];
  suggestedRadiusKm?: number | null;
  polygonGeoJson?: string | null;
  sourceKind?: 'osm' | 'catalog';
  existingEntityId?: string;
  existingRegionId?: string;
}

export interface SearchLocationsOptions {
  signal?: AbortSignal;
  countryIso2?: string | null;
  includePolygon?: boolean;
  featureType?: 'country' | 'state' | 'city' | 'settlement';
  limit?: number;
}

interface NominatimResult {
  place_id?: number;
  display_name?: string;
  lat?: string;
  lon?: string;
  name?: string;
  boundingbox?: string[];
  geojson?: unknown;
  namedetails?: Record<string, string>;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    hamlet?: string;
    county?: string;
    state_district?: string;
    state?: string;
    country?: string;
    country_code?: string;
  };
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number;
    name?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    extent?: [number, number, number, number];
  };
}

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;

function normalizeIso2(iso2?: string | null): string | null {
  const cleaned = iso2?.trim().toLowerCase();
  return cleaned && /^[a-z]{2}$/.test(cleaned) ? cleaned : null;
}

function buildTimeoutSignal(
  ms: number,
  parentSignal?: AbortSignal,
): { signal: AbortSignal; cleanup: () => void } {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), ms);
  const onParentAbort = () => ctrl.abort();
  parentSignal?.addEventListener('abort', onParentAbort, { once: true });
  return {
    signal: ctrl.signal,
    cleanup: () => {
      window.clearTimeout(timer);
      parentSignal?.removeEventListener('abort', onParentAbort);
    },
  };
}

function dedupeCandidates(items: GeocodingCandidate[], limit: number): GeocodingCandidate[] {
  const seen = new Set<string>();
  const out: GeocodingCandidate[] = [];
  for (const item of items) {
    const key = `${normalizeSearchText(item.label)}@${item.lat.toFixed(2)},${item.lng.toFixed(2)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

async function queryNominatim(
  query: string,
  languageCode: 'ar' | 'en',
  scopedIso2: string | null,
  includePolygon: boolean,
  featureType: SearchLocationsOptions['featureType'],
  limit: number,
  parentSignal?: AbortSignal,
): Promise<GeocodingCandidate[]> {
  const timer = buildTimeoutSignal(4500, parentSignal);
  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('q', query);
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('namedetails', '1');
    url.searchParams.set('accept-language', languageCode);
    if (includePolygon) url.searchParams.set('polygon_geojson', '1');
    if (featureType) url.searchParams.set('featureType', featureType);
    if (scopedIso2) url.searchParams.set('countrycodes', scopedIso2);

    const response = await fetch(url.toString(), {
      signal: timer.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return [];

    const items = (await response.json()) as NominatimResult[];
    return items
      .map((item, idx): GeocodingCandidate | null => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const primary =
          item.name?.trim() ||
          item.address?.city ||
          item.address?.town ||
          item.address?.village ||
          item.address?.state ||
          item.display_name?.split(',')[0]?.trim() ||
          query;
        const isAr = ARABIC_CHAR_REGEX.test(primary);
        const parsedPolygon =
          includePolygon && item.geojson
            ? (parsePolygonPreview(item.geojson)?.normalizedJson ?? null)
            : null;
        return {
          id: `nom-${item.place_id ?? idx}`,
          label: primary,
          subtitle: item.display_name ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          lat,
          lng,
          nameAr: item.namedetails?.['name:ar']?.trim() || (isAr ? primary : undefined),
          nameEn: item.namedetails?.['name:en']?.trim() || (!isAr ? primary : undefined),
          countryCode: item.address?.country_code?.toUpperCase(),
          stateName: item.address?.state?.trim(),
          countyName: (item.address?.state_district || item.address?.county)?.trim(),
          cityName: (item.address?.city || item.address?.town || item.address?.village)?.trim(),
          boundingbox: item.boundingbox,
          suggestedRadiusKm: computeBoundingBoxRadiusKm(item.boundingbox),
          polygonGeoJson: parsedPolygon,
          sourceKind: 'osm',
        };
      })
      .filter((x): x is GeocodingCandidate => x !== null);
  } catch (err) {
    if (parentSignal?.aborted) throw err;
    return [];
  } finally {
    timer.cleanup();
  }
}

async function queryPhoton(
  query: string,
  languageCode: 'ar' | 'en',
  scopedIso2: string | null,
  limit: number,
  parentSignal?: AbortSignal,
): Promise<GeocodingCandidate[]> {
  const timer = buildTimeoutSignal(4000, parentSignal);
  try {
    const photonLang = languageCode === 'en' ? 'en' : 'default';
    const url = new URL('https://photon.komoot.io/api/');
    url.searchParams.set('q', query);
    url.searchParams.set('limit', String(scopedIso2 ? Math.max(limit * 3, 18) : limit));
    url.searchParams.set('lang', photonLang);

    const res = await fetch(url.toString(), { signal: timer.signal });
    if (!res.ok) return [];
    const body = (await res.json()) as { features?: PhotonFeature[] };

    return (body.features ?? [])
      .filter((feat) => {
        if (!scopedIso2) return true;
        const code = feat.properties?.countrycode?.trim().toLowerCase();
        return code === scopedIso2;
      })
      .slice(0, limit)
      .map((feat, idx): GeocodingCandidate | null => {
        const coords = feat.geometry?.coordinates;
        if (!coords || coords.length < 2) return null;
        const lng = Number(coords[0]);
        const lat = Number(coords[1]);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const props = feat.properties ?? {};
        const rawName = (props.name ?? props.city ?? props.state ?? query).trim();
        const isAr = ARABIC_CHAR_REGEX.test(rawName);
        const extentBbox =
          Array.isArray(props.extent) && props.extent.length >= 4
            ? [String(props.extent[3]), String(props.extent[1]), String(props.extent[0]), String(props.extent[2])]
            : undefined;
        return {
          id: `ph-${props.osm_id ?? idx}`,
          label: rawName,
          subtitle:
            [props.name, props.city, props.county, props.state, props.country]
              .filter(Boolean)
              .join('، ') || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
          lat,
          lng,
          nameAr: isAr ? rawName : undefined,
          nameEn: !isAr ? rawName : undefined,
          countryCode: props.countrycode?.toUpperCase(),
          stateName: props.state?.trim(),
          countyName: props.county?.trim(),
          cityName: props.city?.trim(),
          boundingbox: extentBbox,
          suggestedRadiusKm: computeBoundingBoxRadiusKm(extentBbox),
          sourceKind: 'osm',
        };
      })
      .filter((x): x is GeocodingCandidate => x !== null);
  } catch (err) {
    if (parentSignal?.aborted) throw err;
    return [];
  } finally {
    timer.cleanup();
  }
}

/**
 * Country-scoped fast geographic search combining Nominatim (accurate countrycodes filter + Arabic address details),
 * Photon fallback, and Arabic hamza/taa-marbuta normalized retry.
 */
export async function searchLocations(
  query: string,
  languageCode: 'ar' | 'en',
  signalOrOptions?: AbortSignal | SearchLocationsOptions,
): Promise<GeocodingCandidate[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const signal =
    signalOrOptions instanceof AbortSignal ? signalOrOptions : signalOrOptions?.signal;
  const scopedIso2 =
    signalOrOptions instanceof AbortSignal ? null : normalizeIso2(signalOrOptions?.countryIso2);
  const includePolygon =
    signalOrOptions instanceof AbortSignal ? false : Boolean(signalOrOptions?.includePolygon);
  const featureType =
    signalOrOptions instanceof AbortSignal ? undefined : signalOrOptions?.featureType;
  const limit =
    signalOrOptions instanceof AbortSignal ? 8 : (signalOrOptions?.limit ?? 8);

  const [nomPrimary, phPrimary] = await Promise.all([
    queryNominatim(trimmed, languageCode, scopedIso2, includePolygon, featureType, limit, signal),
    queryPhoton(trimmed, languageCode, scopedIso2, limit, signal),
  ]);

  let merged = dedupeCandidates([...nomPrimary, ...phPrimary], limit);

  // Retry once using normalized Arabic text (أ/إ/آ->ا, ة->ه, ى->ي) when spelling variants yield sparse hits.
  if (merged.length < 2) {
    const normalized = normalizeSearchText(trimmed);
    if (normalized && normalized !== trimmed.toLowerCase()) {
      const [nomNorm, phNorm] = await Promise.all([
        queryNominatim(normalized, languageCode, scopedIso2, includePolygon, featureType, limit, signal),
        queryPhoton(normalized, languageCode, scopedIso2, limit, signal),
      ]);
      merged = dedupeCandidates([...merged, ...nomNorm, ...phNorm], limit);
    }
  }

  return merged;
}
