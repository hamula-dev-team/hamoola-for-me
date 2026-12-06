import type { TelemetryVehicleMarker } from '../../domain'

export interface MapMarkerInput {
  id: string
  latitude: number
  longitude: number
  kind: 'trip_in_progress' | 'trip_ready' | 'vehicle_available' | 'cargo_pickup' | 'crossing'
  title: string
  subtitle?: string
}

/**
 * Frontend UI-facing map viewport abstraction (to be backed by MapLibre GL JS in Stage 5).
 */
export interface IMapViewportAdapter {
  fitCoordinates(points: ReadonlyArray<{ latitude: number; longitude: number }>): void
  setMarkers(markers: ReadonlyArray<MapMarkerInput>): void
  focusMarker(markerId: string): void
}

/**
 * Separates map tile/style configuration from UI components and Mock telemetry.
 */
export interface ITileStyleProvider {
  getStyleSourceLabel(): string
  getAttributionText(): string
  requiresSecretKey(): false
}

/**
 * Frontend telemetry feed interface distinguishing Mock simulation from future live GPS.
 */
export interface ITelemetryProvider {
  readonly isMockSimulation: boolean
  getVehicleMarkers(): Promise<TelemetryVehicleMarker[]>
}
