import worldCountriesData from '../data/worldCountries.json';
import {
  type ParsedBoundaryPreview,
  isPointInGeoJson,
  parsePolygonPreview,
} from '../utils/geoJsonUtils.ts';
import { searchLocations } from './geocodingService.ts';

export interface WorldCountryEntry {
  iso2: string;
  iso3: string;
  dialCode: string;
  nameAr: string;
  nameEn: string;
}

export interface FetchedBoundaryResult {
  normalizedJson: string;
  preview: ParsedBoundaryPreview;
  sourceName: string;
  sourceVersion: string;
  licenseCode: string;
  attributionText: string;
}

interface GeoBoundariesApiMeta {
  boundaryYearRepresented?: string;
  boundarySource?: string;
  boundaryLicense?: string;
  gjDownloadURL?: string;
  simplifiedGeometryGeoJSON?: string;
}

/** Full ISO-3166 world country directory derived from mledoze/countries (Arabic + English names, ISO codes, dial codes). */
export const WORLD_COUNTRIES_CATALOG: readonly WorldCountryEntry[] =
  worldCountriesData as WorldCountryEntry[];

/**
 * Automatically retrieves a national ADM0 GeoJSON polygon for any country worldwide:
 * tries geoBoundaries v6 (using simplified geometry first for crisp browser speed) with Nominatim fallback.
 */
export async function fetchCountryBoundary(
  country: Pick<WorldCountryEntry, 'iso2' | 'iso3' | 'nameEn'>,
  signal?: AbortSignal,
): Promise<FetchedBoundaryResult | null> {
  const iso3 = country.iso3.trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(iso3)) {
    try {
      const metaRes = await fetch(
        `https://www.geoboundaries.org/api/current/gbOpen/${iso3}/ADM0/`,
        { signal },
      );
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as GeoBoundariesApiMeta;
        const geoUrl = meta.simplifiedGeometryGeoJSON || meta.gjDownloadURL;
        if (geoUrl) {
          const geoRes = await fetch(geoUrl, { signal });
          if (geoRes.ok) {
            const rawJson: unknown = await geoRes.json();
            const preview = parsePolygonPreview(rawJson);
            if (preview) {
              return {
                normalizedJson: preview.normalizedJson,
                preview,
                sourceName: 'GeoBoundaries',
                sourceVersion: meta.boundaryYearRepresented
                  ? `gbOpen ${meta.boundaryYearRepresented} (${iso3} ADM0)`
                  : `gbOpen (${iso3} ADM0)`,
                licenseCode: meta.boundaryLicense?.slice(0, 48) || 'CC-BY 4.0',
                attributionText:
                  meta.boundarySource ||
                  'geoBoundaries Open Database (www.geoboundaries.org)',
              };
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err;
    }
  }

  // Fallback to Nominatim ADM0 polygon lookup scoped to ISO2
  const candidates = await searchLocations(country.nameEn, 'en', {
    countryIso2: country.iso2,
    featureType: 'country',
    includePolygon: true,
    limit: 2,
    signal,
  });

  const withPoly = candidates.find((c) => Boolean(c.polygonGeoJson));
  if (!withPoly?.polygonGeoJson) return null;
  const preview = parsePolygonPreview(withPoly.polygonGeoJson);
  if (!preview) return null;

  return {
    normalizedJson: preview.normalizedJson,
    preview,
    sourceName: 'OpenStreetMap',
    sourceVersion: `OSM Nominatim (${country.iso2.toUpperCase()} ADM0)`,
    licenseCode: 'ODbL-1.0',
    attributionText: 'OpenStreetMap Contributors via Nominatim',
  };
}

/**
 * Fetches an ADM1 administrative region boundary from geoBoundaries v6 by coordinate point-in-polygon
 * or English shapeName match, returning both normalized GeoJSON and canonical shapeName.
 */
export async function fetchSubnationalBoundary(params: {
  iso3: string;
  lat: number;
  lng: number;
  candidateNames?: Array<string | undefined>;
  signal?: AbortSignal;
}): Promise<(FetchedBoundaryResult & { shapeName?: string }) | null> {
  const iso3 = params.iso3.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(iso3)) return null;

  try {
    const metaRes = await fetch(
      `https://www.geoboundaries.org/api/current/gbOpen/${iso3}/ADM1/`,
      { signal: params.signal },
    );
    if (!metaRes.ok) return null;
    const meta = (await metaRes.json()) as GeoBoundariesApiMeta;
    const geoUrl = meta.simplifiedGeometryGeoJSON || meta.gjDownloadURL;
    if (!geoUrl) return null;

    const geoRes = await fetch(geoUrl, { signal: params.signal });
    if (!geoRes.ok) return null;
    const collection = (await geoRes.json()) as {
      features?: Array<{
        properties?: { shapeName?: string };
        geometry?: unknown;
      }>;
    };
    const features = collection.features ?? [];
    const normalizedCandidates = (params.candidateNames ?? [])
      .map((s) => s?.trim().toLowerCase())
      .filter((s): s is string => Boolean(s));

    const matched =
      features.find((feat) => isPointInGeoJson(params.lat, params.lng, feat.geometry)) ??
      features.find((feat) => {
        const sName = feat.properties?.shapeName?.trim().toLowerCase();
        return Boolean(
          sName &&
            normalizedCandidates.some(
              (c) => c.includes(sName) || sName.includes(c),
            ),
        );
      });

    if (!matched?.geometry) return null;
    const preview = parsePolygonPreview(matched.geometry);
    if (!preview) return null;

    return {
      normalizedJson: preview.normalizedJson,
      preview,
      shapeName: matched.properties?.shapeName?.trim(),
      sourceName: 'GeoBoundaries',
      sourceVersion: meta.boundaryYearRepresented
        ? `gbOpen ${meta.boundaryYearRepresented} (${iso3} ADM1)`
        : `gbOpen (${iso3} ADM1)`,
      licenseCode: meta.boundaryLicense?.slice(0, 48) || 'CC-BY 4.0',
      attributionText:
        meta.boundarySource ||
        'geoBoundaries Open Database (www.geoboundaries.org)',
    };
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    return null;
  }
}
