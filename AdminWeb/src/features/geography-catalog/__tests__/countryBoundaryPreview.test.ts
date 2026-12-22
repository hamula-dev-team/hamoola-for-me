import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchCountryBoundary } from '../services/boundaryLookupService.ts';
import { queueCountryBoundaryReview } from '../services/countryBoundaryReviewService.ts';

const api = vi.hoisted(() => ({ getSourcesOverview: vi.fn(), fetchCountryBoundaryDraft: vi.fn() }));
vi.mock('../api/geographyApi.ts', () => ({ geographyApi: api }));
afterEach(() => { vi.restoreAllMocks(); vi.resetAllMocks(); vi.unstubAllGlobals(); });

const country = { iso2: 'AZ', iso3: 'AZE', nameEn: 'Azerbaijan' };
const polygon = { type: 'Polygon', coordinates: [[[1, 1], [2, 1], [2, 2], [1, 1]]] };
const second = { type: 'Polygon', coordinates: [[[4, 4], [5, 4], [5, 5], [4, 4]]] };

describe('country boundary preview', () => {
  it('preserves all national features and their attribution', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ boundaryISO: 'AZE', boundaryType: 'ADM0',
        boundaryLicense: 'CC BY 4.0', boundarySource: 'Source', simplifiedGeometryGeoJSON: 'https://github.com/example/file.geojson' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ type: 'FeatureCollection', features: [{ geometry: polygon }, { geometry: second }] }) }));
    const result = await fetchCountryBoundary(country);
    expect(JSON.parse(result!.normalizedJson)).toEqual({ type: 'MultiPolygon', coordinates: [polygon.coordinates, second.coordinates] });
    expect(result?.attributionText).toBe('Source');
  });

  it('rejects mismatched metadata and does not fetch arbitrary URLs', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ boundaryISO: 'USA', gjDownloadURL: 'http://localhost/private' }) });
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchCountryBoundary(country)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not stage when the registered source is absent or commercially restricted', async () => {
    api.getSourcesOverview.mockResolvedValue({ sources: [], coverageRules: [] });
    expect(await queueCountryBoundaryReview('country')).toBe('source-unavailable');
    api.getSourcesOverview.mockResolvedValue({ sources: [
      { sourceId: 's', adapterKey: 'GEOBOUNDARIES_V6', isActive: true, allowsCommercialUse: false },
    ], coverageRules: [] });
    expect(await queueCountryBoundaryReview('country')).toBe('source-unavailable');
    expect(api.fetchCountryBoundaryDraft).not.toHaveBeenCalled();
  });

  it('respects country-specific blocked, comparison-only, and non-commercial source rules', async () => {
    const source = { sourceId: 's', adapterKey: 'GEOBOUNDARIES_V6', isActive: true, allowsCommercialUse: true };
    for (const rule of [
      { preferenceRole: 'Blocked', effectiveAllowsCommercial: true },
      { preferenceRole: 'SecondaryCompare', effectiveAllowsCommercial: true },
      { preferenceRole: 'Primary', effectiveAllowsCommercial: false },
    ]) {
      api.getSourcesOverview.mockResolvedValue({ sources: [source], coverageRules: [
        { ...rule, countryId: 'country', sourceId: 's', targetScope: 'Country', isActive: true },
      ] });
      expect(await queueCountryBoundaryReview('country')).toBe('source-unavailable');
    }
    expect(api.fetchCountryBoundaryDraft).not.toHaveBeenCalled();
  });

  it('stages a country boundary without requiring a country-specific rule', async () => {
    api.getSourcesOverview.mockResolvedValue({ sources: [
      { sourceId: 's', adapterKey: 'GEOBOUNDARIES_V6', isActive: true, allowsCommercialUse: true },
    ], coverageRules: [] });
    expect(await queueCountryBoundaryReview('country')).toBe('queued');
    expect(api.fetchCountryBoundaryDraft).toHaveBeenCalledWith({ countryId: 'country', sourceId: 's' });
  });

  it('honors a country rule that explicitly permits a source marked non-commercial globally', async () => {
    api.getSourcesOverview.mockResolvedValue({ sources: [
      { sourceId: 's', adapterKey: 'GEOBOUNDARIES_V6', isActive: true, allowsCommercialUse: false },
    ], coverageRules: [
      { countryId: 'country', sourceId: 's', targetScope: 'Country', isActive: true,
        preferenceRole: 'Primary', effectiveAllowsCommercial: true },
    ] });
    expect(await queueCountryBoundaryReview('country')).toBe('queued');
    expect(api.fetchCountryBoundaryDraft).toHaveBeenCalledWith({ countryId: 'country', sourceId: 's' });
  });
});
