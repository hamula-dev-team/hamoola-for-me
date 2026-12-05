import type { ExecutorDriverKind } from './assignment.types'

/**
 * Approved unified Trip statuses in OfficeWeb UI:
 * جاهزة للبدء | جاري التنفيذ | مكتملة
 */
export type TripUiStatus = 'ready_to_start' | 'in_progress' | 'completed'

export const TRIP_UI_STATUS_LABELS: Record<TripUiStatus, 'جاهزة للبدء' | 'جاري التنفيذ' | 'مكتملة'> = {
  ready_to_start: 'جاهزة للبدء',
  in_progress: 'جاري التنفيذ',
  completed: 'مكتملة',
}

export interface TripAuditEvent {
  id: string
  actionLabel: string
  actorLabel: string
  timestampLabel: string
  note?: string
}

export interface InternalPickupConfirmation {
  confirmedByLabel: string
  confirmedAtLabel: string
}

export interface InternalDeliveryConfirmation {
  recipientName: string
  note?: string
  proofImageUrl?: string
  confirmedByLabel: string
  confirmedAtLabel: string
}

export interface TripRecord {
  id: string
  tripCode: string
  cargoId: string
  agreementId?: string
  assignmentId: string
  executorKind: ExecutorDriverKind
  driverId: string
  driverName: string
  vehicleId: string
  vehicleLabel: string
  plateNumber: string
  uiStatus: TripUiStatus
  lastCheckpointLabel?: string
  lastUpdatedLabel: string
  pickupConfirmation?: InternalPickupConfirmation
  deliveryConfirmation?: InternalDeliveryConfirmation
  auditTrail: TripAuditEvent[]
}
