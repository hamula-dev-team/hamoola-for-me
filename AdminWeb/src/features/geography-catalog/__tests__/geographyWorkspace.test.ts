import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadGeographyWorkspace, readWorkspaceRequest, workspaceSearch } from '../utils/geographyWorkspace.ts';

const api = vi.hoisted(() => ({
  listCountries: vi.fn(), listRegions: vi.fn(), listCitiesByCountry: vi.fn(),
  listLogisticsHubsByCountry: vi.fn(), listCustomSuggestions: vi.fn(), listDistricts: vi.fn(),
}));
vi.mock('../api/geographyApi.ts', () => ({ geographyApi: api }));

const countryId = '10000000-0000-0000-0000-000000000001';
const regionId = '20000000-0000-0000-0000-000000000001';
const otherRegion = '20000000-0000-0000-0000-000000000002';
const cityId = '30000000-0000-0000-0000-000000000001';
const districtId = '40000000-0000-0000-0000-000000000001';
const suggestionId = '50000000-0000-0000-0000-000000000001';
const city = { cityId, regionId, settlementKind: 'City', sortOrder: 3 };

beforeEach(() => {
  vi.resetAllMocks();
  api.listCountries.mockResolvedValue([{ countryId }]);
  api.listRegions.mockResolvedValue([{ regionId, countryId }, { regionId: otherRegion, countryId }]);
  api.listCitiesByCountry.mockResolvedValue([city, { cityId: 'other', regionId: otherRegion, sortOrder: 90 }]);
  api.listLogisticsHubsByCountry.mockResolvedValue([]);
  api.listDistricts.mockResolvedValue([{ districtId, cityId, sortOrder: 2 }]);
  api.listCustomSuggestions.mockResolvedValue([{ suggestionId, parentRegionId: regionId, targetLevel: 'City' }]);
});

describe('Geography workspace', () => {
  it('round-trips workspace parameters and preserves unrelated query values', () => {
    const request = { level: 'cities' as const, countryId, regionId, editId: cityId };
    const search = workspaceSearch('?tab=hierarchy', request);
    expect(readWorkspaceRequest(search)).toMatchObject(request);
    expect(workspaceSearch(search)).toBe('?tab=hierarchy');
    expect(readWorkspaceRequest('?geoWorkspace=unknown')).toBeNull();
  });

  it('rejects invalid IDs before calling the catalog', async () => {
    await expect(loadGeographyWorkspace({ level: 'cities', countryId: '../invalid' })).rejects.toThrow('Invalid workspace');
    expect(api.listCountries).not.toHaveBeenCalled();
  });

  it('resolves an edit and calculates ordering within its region', async () => {
    const result = await loadGeographyWorkspace({ level: 'cities', countryId, regionId, editId: cityId });
    expect(result.editingItem).toEqual(city);
    expect(result.nextSortOrder).toBe(4);
  });

  it('rejects mismatched city and region or suggestion type', async () => {
    await expect(loadGeographyWorkspace({ level: 'districts', countryId, regionId: otherRegion, cityId, editId: districtId }))
      .rejects.toThrow('Invalid workspace');
    await expect(loadGeographyWorkspace({ level: 'logistics-hubs', countryId, regionId, suggestionId }))
      .rejects.toThrow('Invalid workspace');
  });

  it('resolves districts under their city and propagates catalog failures', async () => {
    const result = await loadGeographyWorkspace({ level: 'districts', countryId, regionId, cityId, editId: districtId });
    expect(result.editingItem).toMatchObject({ districtId, cityId });
    expect(api.listDistricts).toHaveBeenCalledWith(cityId);
    api.listCountries.mockRejectedValue(new Error('offline'));
    await expect(loadGeographyWorkspace({ level: 'cities', countryId })).rejects.toThrow('offline');
  });

  it('allows promoting an orphan District suggestion with pendingParentCityName and L2 parent region match', async () => {
    const l2RegionId = '20000000-0000-0000-0000-000000000099';
    api.listRegions.mockResolvedValue([
      { regionId, countryId, parentRegionId: null },
      { regionId: l2RegionId, countryId, parentRegionId: regionId },
    ]);
    api.listCustomSuggestions.mockResolvedValue([
      {
        suggestionId,
        parentRegionId: regionId,
        parentCityId: null,
        pendingParentCityName: 'مدينة مقترحة',
        targetLevel: 'District',
        enteredName: 'حي النور',
      },
    ]);
    const orphan = await loadGeographyWorkspace({ level: 'districts', countryId, regionId, suggestionId });
    expect(orphan.suggestion).toMatchObject({ suggestionId, parentCityId: null, targetLevel: 'District' });
    expect(orphan.city).toBeNull();
    expect(orphan.districts).toEqual([]);

    api.listCustomSuggestions.mockResolvedValue([]);
    const l2City = await loadGeographyWorkspace({ level: 'districts', countryId, regionId: l2RegionId, cityId });
    expect(l2City.city).toMatchObject({ cityId, regionId });
    expect(l2City.districts).toHaveLength(1);
  });
});
