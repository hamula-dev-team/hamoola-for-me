import type { LocalDraftStopPayload } from '../../../shared/storage/shipperIndexedDb.ts';
import type { SavedLocationDto } from '../../saved-locations/types/savedLocations.types.ts';

const COORD_MATCH_EPSILON = 0.0001;

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function hasSameCoordinates(
  latA: number | null | undefined,
  lngA: number | null | undefined,
  latB: number | null | undefined,
  lngB: number | null | undefined,
): boolean {
  if (
    latA === null ||
    latA === undefined ||
    lngA === null ||
    lngA === undefined ||
    latB === null ||
    latB === undefined ||
    lngB === null ||
    lngB === undefined
  ) {
    return false;
  }
  return (
    Math.abs(latA - latB) < COORD_MATCH_EPSILON &&
    Math.abs(lngA - lngB) < COORD_MATCH_EPSILON
  );
}

export function findMatchingSavedLocation(
  stop: LocalDraftStopPayload,
  savedLocations: readonly SavedLocationDto[],
): SavedLocationDto | null {
  if (!savedLocations.length) return null;

  const stopFacility = normalizeText(stop.facilityName);
  const stopCity = stop.cityId ?? null;
  const stopHub = stop.logisticsHubId ?? null;

  for (const saved of savedLocations) {
    const savedNames = new Set(
      [normalizeText(saved.facilityName), normalizeText(saved.label)].filter(Boolean),
    );
    const nameMatches = !stopFacility || savedNames.size === 0 || savedNames.has(stopFacility);

    const stopHasCoords =
      stop.latitude !== null &&
      stop.latitude !== undefined &&
      stop.longitude !== null &&
      stop.longitude !== undefined;
    const savedHasCoords =
      saved.latitude !== null &&
      saved.latitude !== undefined &&
      saved.longitude !== null &&
      saved.longitude !== undefined;
    const bothHaveCoords = stopHasCoords && savedHasCoords;

    if (bothHaveCoords) {
      if (
        hasSameCoordinates(stop.latitude, stop.longitude, saved.latitude, saved.longitude) &&
        nameMatches
      ) {
        return saved;
      }
      continue;
    }

    const hasCatalogAnchor = Boolean(stopCity || stopHub);
    if (
      hasCatalogAnchor &&
      stopCity === (saved.cityId ?? null) &&
      stopHub === (saved.logisticsHubId ?? null) &&
      stopFacility.length > 0 &&
      savedNames.has(stopFacility)
    ) {
      return saved;
    }
  }

  return null;
}

export function hasDuplicatePickupDropoff(
  locations: readonly LocalDraftStopPayload[],
  savedLocations: readonly SavedLocationDto[],
): boolean {
  const pickups = locations.filter((s) => s.locationType === 'Pickup');
  const dropoffs = locations.filter((s) => s.locationType === 'Dropoff');
  if (!pickups.length || !dropoffs.length) return false;

  for (const pickup of pickups) {
    const pickupSaved = findMatchingSavedLocation(pickup, savedLocations);
    for (const dropoff of dropoffs) {
      const dropoffSaved = findMatchingSavedLocation(dropoff, savedLocations);
      if (pickupSaved && dropoffSaved && pickupSaved.savedLocationId === dropoffSaved.savedLocationId) {
        return true;
      }
      if (
        hasSameCoordinates(
          pickup.latitude,
          pickup.longitude,
          dropoff.latitude,
          dropoff.longitude,
        )
      ) {
        return true;
      }
    }
  }

  return false;
}
