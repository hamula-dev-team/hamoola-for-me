export type ExecutorDriverKind = 'internal_driver' | 'independent_driver'

export type AssignmentSourcePath =
  | 'internal_fleet_direct'
  | 'endorsed_network_driver_15m'
  | 'external_specific_driver_24h'
  | 'public_drivers_bid'
  | 'operational_assignment_15m'

export type AssignmentStatus =
  | 'Unassigned'
  | 'PendingDriverResponse'
  | 'Assigned'
  | 'CancelledBeforePickup'
  | 'ExpiredNoResponse'

export interface AssignmentRecord {
  id: string
  cargoId: string
  agreementId?: string
  executorKind: ExecutorDriverKind
  sourcePath: AssignmentSourcePath
  driverId: string
  driverName: string
  /** For Internal Driver: manual selection from V1 Owned fleet only */
  vehicleId: string
  vehicleLabel: string
  plateNumber: string
  /** 15m for Oper §6 & Endorsed Network Driver; 24h for pre-agreement SpecificDriver */
  timeoutMinutesSnapshot?: 15 | 1440
  status: AssignmentStatus
  assignedAtLabel: string
}
