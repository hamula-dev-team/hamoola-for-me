import type {
  BorderCrossingRef,
  GeoCityRef,
  GeoCountryRef,
  GeoGovernorateRef,
  SupportedCountryCode,
} from '../../domain'

/**
 * Frontend-only geographic catalog adapter interface.
 * Isolates UI components from whether geo items come from Mock fixtures
 * or future approved Backend catalog sources.
 */
export interface IGeoCatalogAdapter {
  readonly isMockSource: boolean
  /** Full documented country scope (YE, SA, OM), with non-V1 entries marked isOperationalInV1: false */
  getDocumentedCountries(): GeoCountryRef[]
  /** Operational V1 display & filter countries ONLY (Yemen & Saudi Arabia) */
  getActiveCountries(): GeoCountryRef[]
  getGovernorates(countryCode?: SupportedCountryCode): GeoGovernorateRef[]
  getCities(governorateId?: string): GeoCityRef[]
  getBorderCrossings(): BorderCrossingRef[]
}
