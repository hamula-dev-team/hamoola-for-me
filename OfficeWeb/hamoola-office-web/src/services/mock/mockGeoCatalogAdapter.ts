import type {
  BorderCrossingRef,
  GeoCityRef,
  GeoCountryRef,
  GeoGovernorateRef,
  SupportedCountryCode,
} from '../../domain'
import type { IGeoCatalogAdapter } from '../contracts'

/**
 * Mock Reference Geo Catalog:
 * - Operational V1 display & filter countries: Yemen & Saudi Arabia + land crossings.
 * - Oman stays in the documented geographic scope (isOperationalInV1: false) and does NOT appear
 *   as an active V1 operational route until financial & geographic alignment is approved.
 * - Explicitly badged as Mock / بيانات تجريبية — NOT an official reference list.
 */
const MOCK_DOCUMENTED_COUNTRIES: GeoCountryRef[] = [
  {
    id: 'country-ye',
    code: 'YE',
    nameAr: 'اليمن (بيانات تجريبية)',
    isOperationalInV1: true,
    isMockData: true,
  },
  {
    id: 'country-sa',
    code: 'SA',
    nameAr: 'السعودية (بيانات تجريبية)',
    isOperationalInV1: true,
    isMockData: true,
  },
  {
    id: 'country-om',
    code: 'OM',
    nameAr: 'سلطنة عُمان',
    isOperationalInV1: false,
    statusNoteAr:
      'ضمن النطاق الجغرافي الموثق — لا تظهر كمسار تشغيلي في V1 حتى اعتماد التوافق المالي والجغرافي.',
    isMockData: true,
  },
]

const MOCK_GOVERNORATES: GeoGovernorateRef[] = [
  { id: 'gov-ye-capital', countryId: 'country-ye', countryCode: 'YE', nameAr: 'أمانة العاصمة (صنعاء)', isMockData: true },
  { id: 'gov-ye-sanaa', countryId: 'country-ye', countryCode: 'YE', nameAr: 'محافظة صنعاء', isMockData: true },
  { id: 'gov-ye-aden', countryId: 'country-ye', countryCode: 'YE', nameAr: 'عدن', isMockData: true },
  { id: 'gov-ye-hodeidah', countryId: 'country-ye', countryCode: 'YE', nameAr: 'الحديدة', isMockData: true },
  { id: 'gov-ye-taiz', countryId: 'country-ye', countryCode: 'YE', nameAr: 'تعز', isMockData: true },
  { id: 'gov-ye-ibb', countryId: 'country-ye', countryCode: 'YE', nameAr: 'إب', isMockData: true },
  { id: 'gov-ye-marib', countryId: 'country-ye', countryCode: 'YE', nameAr: 'مأرب', isMockData: true },
  { id: 'gov-ye-hadramout', countryId: 'country-ye', countryCode: 'YE', nameAr: 'حضرموت', isMockData: true },
  { id: 'gov-sa-riyadh', countryId: 'country-sa', countryCode: 'SA', nameAr: 'منطقة الرياض', isMockData: true },
  { id: 'gov-sa-makkah', countryId: 'country-sa', countryCode: 'SA', nameAr: 'منطقة مكة المكرمة', isMockData: true },
  { id: 'gov-sa-eastern', countryId: 'country-sa', countryCode: 'SA', nameAr: 'المنطقة الشرقية', isMockData: true },
  { id: 'gov-sa-najran', countryId: 'country-sa', countryCode: 'SA', nameAr: 'منطقة نجران', isMockData: true },
]

const MOCK_CITIES: GeoCityRef[] = [
  { id: 'city-ye-sanaa', governorateId: 'gov-ye-capital', countryCode: 'YE', nameAr: 'صنعاء', approxLat: 15.3694, approxLng: 44.191, isMockData: true },
  { id: 'city-ye-aden', governorateId: 'gov-ye-aden', countryCode: 'YE', nameAr: 'عدن', approxLat: 12.7855, approxLng: 45.0187, isMockData: true },
  { id: 'city-ye-hodeidah', governorateId: 'gov-ye-hodeidah', countryCode: 'YE', nameAr: 'الحديدة', approxLat: 14.7979, approxLng: 42.9545, isMockData: true },
  { id: 'city-ye-taiz', governorateId: 'gov-ye-taiz', countryCode: 'YE', nameAr: 'تعز', approxLat: 13.5779, approxLng: 44.017, isMockData: true },
  { id: 'city-ye-ibb', governorateId: 'gov-ye-ibb', countryCode: 'YE', nameAr: 'إب', approxLat: 13.9667, approxLng: 44.1833, isMockData: true },
  { id: 'city-ye-marib', governorateId: 'gov-ye-marib', countryCode: 'YE', nameAr: 'مأرب', approxLat: 15.4622, approxLng: 45.3258, isMockData: true },
  { id: 'city-ye-mukalla', governorateId: 'gov-ye-hadramout', countryCode: 'YE', nameAr: 'المكلا', approxLat: 14.5425, approxLng: 49.1242, isMockData: true },
  { id: 'city-sa-riyadh', governorateId: 'gov-sa-riyadh', countryCode: 'SA', nameAr: 'الرياض', approxLat: 24.7136, approxLng: 46.6753, isMockData: true },
  { id: 'city-sa-jeddah', governorateId: 'gov-sa-makkah', countryCode: 'SA', nameAr: 'جدة', approxLat: 21.4858, approxLng: 39.1925, isMockData: true },
  { id: 'city-sa-dammam', governorateId: 'gov-sa-eastern', countryCode: 'SA', nameAr: 'الدمام', approxLat: 26.4207, approxLng: 50.0888, isMockData: true },
  { id: 'city-sa-najran', governorateId: 'gov-sa-najran', countryCode: 'SA', nameAr: 'نجران', approxLat: 17.5656, approxLng: 44.2289, isMockData: true },
]

const MOCK_BORDER_CROSSINGS: BorderCrossingRef[] = [
  {
    id: 'crossing-wadiah-mock',
    nameAr: 'منفذ الوديعة البري (تجريبي Mock)',
    betweenCountries: ['YE', 'SA'],
    status: 'Available',
    isMockData: true,
  },
  {
    id: 'crossing-tiwal-mock',
    nameAr: 'منفذ الطوال (تجريبي Mock)',
    betweenCountries: ['YE', 'SA'],
    status: 'TemporarilySuspended',
    isMockData: true,
  },
]

export class MockGeoCatalogAdapter implements IGeoCatalogAdapter {
  readonly isMockSource = true

  getDocumentedCountries(): GeoCountryRef[] {
    return MOCK_DOCUMENTED_COUNTRIES
  }

  getActiveCountries(): GeoCountryRef[] {
    return MOCK_DOCUMENTED_COUNTRIES.filter((c) => c.isOperationalInV1)
  }

  getGovernorates(countryCode?: SupportedCountryCode): GeoGovernorateRef[] {
    return countryCode
      ? MOCK_GOVERNORATES.filter((g) => g.countryCode === countryCode)
      : MOCK_GOVERNORATES
  }

  getCities(governorateId?: string): GeoCityRef[] {
    return governorateId
      ? MOCK_CITIES.filter((c) => c.governorateId === governorateId)
      : MOCK_CITIES
  }

  getBorderCrossings(): BorderCrossingRef[] {
    return MOCK_BORDER_CROSSINGS
  }
}

export const mockGeoCatalogAdapter = new MockGeoCatalogAdapter()
