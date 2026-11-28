export type DocumentedCountryCode = 'YE' | 'SA' | 'OM'

export type OperationalCountryCodeV1 = 'YE' | 'SA'

export type SupportedCountryCode = OperationalCountryCodeV1

export type RouteScope = 'domestic' | 'international'

export type RouteOperationalStatus = 'Available' | 'TemporarilySuspended' | 'Disabled'

export interface GeoCountryRef {
  id: string
  code: DocumentedCountryCode
  nameAr: string
  /**
   * True for Yemen & Saudi Arabia in V1 operational display/filters.
   * False for Oman: retained in documented scope, omitted from V1 operational routes until financial/geo alignment is approved.
   */
  isOperationalInV1: boolean
  statusNoteAr?: string
  isMockData: true
}

export interface GeoGovernorateRef {
  id: string
  countryId: string
  countryCode: SupportedCountryCode
  nameAr: string
  isMockData: true
}

export interface GeoCityRef {
  id: string
  governorateId: string
  countryCode: SupportedCountryCode
  nameAr: string
  approxLat: number
  approxLng: number
  isMockData: true
}

export interface BorderCrossingRef {
  id: string
  nameAr: string
  betweenCountries: ['YE', 'SA']
  status: RouteOperationalStatus
  isMockData: true
}

export interface CargoLocationSnapshot {
  savedLocationId?: string
  locationLabel?: string
  countryCode: SupportedCountryCode
  countryNameAr: string
  governorateId: string
  governorateNameAr: string
  cityId: string
  cityNameAr: string
  streetOrAreaDescription?: string
  latitude?: number
  longitude?: number
  referenceImagesCount?: number
}

export type TelemetryFreshness = 'live_mock' | 'stale' | 'offline'

export interface TelemetryVehicleMarker {
  id: string
  tripId?: string
  loadCode?: string
  executorKind: 'internal_driver' | 'independent_driver'
  driverName: string
  vehicleLabel: string
  plateNumber: string
  latitude: number
  longitude: number
  lastUpdatedLabel: string
  lastCheckpoint: string
  freshness: TelemetryFreshness
  tripUiStatusLabel?: 'جاهزة للبدء' | 'جاري التنفيذ' | 'مكتملة'
  /** Explicit guard ensuring mock telemetry is never disguised as live GPS */
  isMockSimulation: true
}
