export type DriverAvailabilityStatus = 'Available' | 'OnTrip' | 'Unavailable'

/**
 * Independent driver added to Facility Network (Cargo §15.2, FIN-019, FIN-027):
 * Displays «مزكّى» badge ONLY (no stars, no endorser counts).
 */
export interface NetworkEndorsedDriver {
  id: string
  fullName: string
  phone: string
  isEndorsed: true
  availability: DriverAvailabilityStatus
  registeredVehicleSummary: string
  vehicleCategoryCode: string
  completedTripsWithFacility: number
}

/**
 * Facility internal driver (Cargo §16.1, D-03):
 * Managed locally by Office/Company in Fleet; NO Hamoola platform account or KYC in V1.
 */
export interface InternalDriverRecord {
  id: string
  fullName: string
  phone: string
  licenseNumber: string
  licenseExpiryDate: string
  availability: DriverAvailabilityStatus
  activeTripId?: string
}

/**
 * V1 Facility Fleet Vehicle Ownership Rule (Cargo §16.2 & VEH-OWN-01 — 28 Nov 2026):
 * In V1, Office/Company registers ONLY Owned vehicles.
 * Leased and Managed are NOT supported in V1 and require an independent future decision.
 */
export type FacilityVehicleStatus = 'Available' | 'OnTrip' | 'Maintenance'

export interface FacilityOwnedVehicle {
  id: string
  ownershipType: 'Owned'
  vehicleTypeLabel: string
  bodyTypeLabel: string
  plateNumber: string
  maxLoadTons: number
  supportsRefrigeration: boolean
  supportsHazardous: boolean
  status: FacilityVehicleStatus
  currentAssignedTripId?: string
}
