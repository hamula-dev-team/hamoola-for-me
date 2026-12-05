import type { EntityKind, LoadOperationalStatus } from '../../dashboard/types/dashboard.types'

export type LoadsStatusFilter = 'all' | LoadOperationalStatus
export type PublishedDateRangeFilter = 'all' | 'today' | 'last_3_days' | 'last_7_days' | 'this_month'
export type LoadsSortOrder = 'newest' | 'oldest'

export interface LoadRouteCoordinates {
  originX: number
  originY: number
  destX: number
  destY: number
  distanceKm: number
  estimatedDuration: string
}

export interface LoadAttachment {
  id: string
  title: string
  caption: string
  type: 'image'
  url: string
}

export interface LoadListItem {
  id: string
  loadNumber: string
  cargoType: string
  cargoDescription: string
  cargoWeight: string
  cargoWeightTons: number
  pickupCity: string
  pickupRegion: string
  pickupPoint: string
  dropoffCity: string
  dropoffRegion: string
  dropoffPoint: string
  loadingDateLabel: string
  publishedAt: string
  publishedDateIso: string
  publishedRelative: string
  status: LoadOperationalStatus
  statusLabel: string
  vehicleRequired: string
  merchantName: string
  merchantCity: string
  merchantVerified: boolean
  estimatedRate: string
  notes: string
  specialRequirements: string[]
  coordinates?: LoadRouteCoordinates
  attachments: LoadAttachment[]
}

export interface LoadsSummaryCounts {
  total: number
  available: number
  offerReview: number
  awaitingPickup: number
  inTransit: number
  completed: number
}

export interface EntityLoadsDataset {
  entityKind: EntityKind
  summaryCounts: LoadsSummaryCounts
  loads: LoadListItem[]
  pickupCities: string[]
  dropoffCities: string[]
  cargoTypes: string[]
}
