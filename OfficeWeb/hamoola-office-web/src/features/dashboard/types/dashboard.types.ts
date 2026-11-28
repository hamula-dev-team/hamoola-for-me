export type EntityKind = 'TransportOffice' | 'TransportCompany'

export type LoadOperationalStatus =
  | 'available'
  | 'offer_review'
  | 'in_transit'
  | 'awaiting_pickup'
  | 'completed'

export type AttentionSeverity = 'new' | 'review' | 'active'

export interface DashboardKpiMetric {
  id: 'available_loads' | 'active_requests' | 'ongoing_operations' | 'completed_operations'
  label: string
  value: number | null
  deltaText?: string
  tone: 'info' | 'warning' | 'active' | 'success'
  filterTarget: LoadOperationalStatus | 'all'
}

export interface AttentionSummaryCounter {
  id: string
  label: string
  countLabel: string
  tone: AttentionSeverity
}

export interface AttentionItem {
  id: string
  title: string
  description: string
  badgeText: string
  severity: AttentionSeverity
  ctaLabel: string
  relatedLoadId?: string
  timestamp: string
}

export interface ActiveOperationPin {
  id: string
  loadCode: string
  routeLabel: string
  originCity: string
  destinationCity: string
  driverName: string
  vehicleLabel: string
  cargoSummary: string
  lastCheckpoint: string
  lastUpdated: string
  etaText: string
  status: 'in_transit' | 'at_checkpoint' | 'awaiting_pickup'
  statusLabel: string
  x: number
  y: number
  originX: number
  originY: number
  destX: number
  destY: number
}

export interface RecentLoadItem {
  id: string
  loadNumber: string
  pickupPoint: string
  pickupCity: string
  dropoffPoint: string
  dropoffCity: string
  cargoType: string
  cargoWeight: string
  vehicleRequired: string
  merchantName: string
  status: LoadOperationalStatus
  statusLabel: string
  publishedAt: string
  publishedRelative: string
  estimatedRate: string
  notes: string
}

export interface DashboardNotificationItem {
  id: string
  title: string
  description: string
  time: string
  unread: boolean
  tone: 'info' | 'warning' | 'success'
}

export interface EntityDashboardDataset {
  entityKind: EntityKind
  entityTypeLabel: string
  defaultEntityName: string
  userRoleLabel: string
  summarySubtitle: string
  kpis: DashboardKpiMetric[]
  attentionCounters: AttentionSummaryCounter[]
  attentionItems: AttentionItem[]
  activeOperations: ActiveOperationPin[]
  recentLoads: RecentLoadItem[]
  notifications: DashboardNotificationItem[]
}
