import worldCountriesData from '../data/worldCountries.json';
import {
  type ParsedBoundaryPreview,
  isPointInGeoJson,
  parsePolygonPreview,
} from '../utils/geoJsonUtils.ts';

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
  boundaryISO?: string;
  boundaryType?: string;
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
 * Retrieves an unapproved national preview from geoBoundaries gbOpen.
 * Only the ISO code is sent. Publication still requires the governed server-side draft workflow.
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
        if ((meta.boundaryISO && meta.boundaryISO !== iso3) || (meta.boundaryType && meta.boundaryType !== 'ADM0')) return null;
        const geoUrl = meta.simplifiedGeometryGeoJSON || meta.gjDownloadURL;
        const url = geoUrl ? new URL(geoUrl) : null;
        if (url?.protocol === 'https:' && ['github.com', 'raw.githubusercontent.com', 'www.geoboundaries.org'].includes(url.hostname)) {
          const geoRes = await fetch(url.toString(), { signal });
          if (geoRes.ok) {
            const rawJson: unknown = await geoRes.json();
            const preview = parseCountryPreview(rawJson);
            if (preview) {
              return {
                normalizedJson: preview.normalizedJson,
                preview,
                sourceName: 'GeoBoundaries',
                sourceVersion: meta.boundaryYearRepresented
                  ? `gbOpen ${meta.boundaryYearRepresented} (${iso3} ADM0)`
                  : `gbOpen (${iso3} ADM0)`,
                  licenseCode: meta.boundaryLicense?.slice(0, 48) || 'Unspecified',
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

  return null;
}

/** Combine all national features so islands and detached territories remain visible. */
function parseCountryPreview(raw: unknown): ParsedBoundaryPreview | null {
  if (!raw || typeof raw !== 'object') return null;
  const collection = raw as { type?: string; features?: { geometry?: { type?: string; coordinates?: unknown } }[] };
  if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) return parsePolygonPreview(raw);
  const polygons: unknown[] = [];
  for (const feature of collection.features) {
    const geometry = feature?.geometry;
    if (geometry?.type === 'Polygon' && Array.isArray(geometry.coordinates)) polygons.push(geometry.coordinates);
    else if (geometry?.type === 'MultiPolygon' && Array.isArray(geometry.coordinates)) polygons.push(...geometry.coordinates);
  }
  return parsePolygonPreview({ type: 'MultiPolygon', coordinates: polygons });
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
