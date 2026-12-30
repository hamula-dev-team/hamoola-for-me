export type SavedLocationRole = 'Pickup' | 'Dropoff' | 'Both';
export type SavedLocationAppointmentMode =
  | 'FirstComeFirstServed'
  | 'AppointmentRequired';
export type SavedLocationGateTag =
  | 'truck_gate'
  | 'entry_permit'
  | 'forklift_available'
  | 'weighbridge';

export const SAVED_LOCATION_GATE_TAGS: readonly SavedLocationGateTag[] = [
  'truck_gate',
  'entry_permit',
  'forklift_available',
  'weighbridge',
] as const;

export interface SavedLocationDto {
  savedLocationId: string;
  label: string;
  facilityName: string | null;
  locationRole: SavedLocationRole;
  isFavorite: boolean;
  isDefaultPickup: boolean;
  isDefaultDropoff: boolean;
  regionId: string | null;
  cityId: string | null;
  logisticsHubId: string | null;
  logisticsHubAccessPointId: string | null;
  districtId: string | null;
  customCityName: string | null;
  customDistrictName: string | null;
  latitude: number | null;
  longitude: number | null;
  coordinatePrecision: string | null;
  addressLine: string | null;
  locationLandmarkNotes: string | null;
  contactName: string | null;
  contactPhone: string | null;
  operatingHoursSummary: string | null;
  is24Hours: boolean;
  appointmentMode: SavedLocationAppointmentMode;
  gateInstructions: string | null;
  gateTags: SavedLocationGateTag[];
  usageCount: number;
  lastUsedAtUtc: string | null;
  isArchived?: boolean;
  concurrencyVersion: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface UpsertSavedLocationPayload {
  label: string;
  facilityName?: string | null;
  locationRole?: SavedLocationRole;
  isFavorite?: boolean;
  isDefaultPickup?: boolean;
  isDefaultDropoff?: boolean;
  regionId?: string | null;
  cityId?: string | null;
  logisticsHubId?: string | null;
  logisticsHubAccessPointId?: string | null;
  districtId?: string | null;
  customCityName?: string | null;
  customDistrictName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  coordinatePrecision?: string | null;
  addressLine?: string | null;
  locationLandmarkNotes?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  operatingHoursSummary?: string | null;
  is24Hours?: boolean;
  appointmentMode?: SavedLocationAppointmentMode;
  gateInstructions?: string | null;
  gateTags?: SavedLocationGateTag[];
  expectedVersion?: number | null;
}

export interface UpdateSavedLocationPinsPayload {
  isFavorite?: boolean | null;
  isDefaultPickup?: boolean | null;
  isDefaultDropoff?: boolean | null;
}
