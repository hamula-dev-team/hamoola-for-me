import { geographyApi } from '../api/geographyApi.ts';

/** Stage the registered national source in governance review, independent of country coverage-rule setup. */
export async function queueCountryBoundaryReview(countryId: string): Promise<'queued' | 'source-unavailable'> {
  const overview = await geographyApi.getSourcesOverview();
  const source = overview.sources
    .filter((item) => item.isActive && item.adapterKey === 'GEOBOUNDARIES_V6')
    .find((item) => {
      const rule = overview.coverageRules.find((candidate) =>
        candidate.countryId === countryId && candidate.sourceId === item.sourceId
          && candidate.targetScope === 'Country' && candidate.isActive,
      );
      const allowedByRule = !rule || (rule.effectiveAllowsCommercial
        && rule.preferenceRole !== 'Blocked'
        && rule.preferenceRole !== 'SecondaryCompare');
      return allowedByRule && (rule?.effectiveAllowsCommercial ?? item.allowsCommercialUse);
    });
  if (!source) return 'source-unavailable';
  await geographyApi.fetchCountryBoundaryDraft({ countryId, sourceId: source.sourceId });
  return 'queued';
}
