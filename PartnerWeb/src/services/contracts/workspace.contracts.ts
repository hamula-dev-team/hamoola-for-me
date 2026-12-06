import type {
  AgreementRecord,
  AssignmentRecord,
  CargoRecord,
  FacilityOwnedVehicle,
  IndependentDriverBid,
  InternalDriverRecord,
  NetworkEndorsedDriver,
  OfficeMarketOffer,
  PrivateIncomingDispatch,
  PublicationRecord,
  TripRecord,
} from '../../domain'
import type { EntityKind } from '../../features/dashboard/types/dashboard.types'

export interface DashboardCalculatedSnapshot {
  entityKind: EntityKind
  entityTypeLabel: string
  defaultEntityName: string
  userRoleLabel: string
  summarySubtitle: string
  isMockData: true
  counts: {
    marketOpenCount: number
    privatePendingCount: number
    awaitingAssignmentCount: number
    readyTripsCount: number
    inProgressTripsCount: number
    completedTripsCount: number
    ownedVehiclesAvailableCount: number
    internalDriversAvailableCount: number
    networkDriversCount: number
  }
  cargos: CargoRecord[]
  publications: PublicationRecord[]
  officeMarketOffers: OfficeMarketOffer[]
  privateDispatches: PrivateIncomingDispatch[]
  driverBidsOnMyLoads: IndependentDriverBid[]
  agreements: AgreementRecord[]
  assignments: AssignmentRecord[]
  trips: TripRecord[]
  networkDrivers: NetworkEndorsedDriver[]
  internalDrivers: InternalDriverRecord[]
  ownedVehicles: FacilityOwnedVehicle[]
}

/**
 * Internal Frontend workspace contract separating UI views from Mock store vs future data sources.
 * Does NOT prescribe Backend endpoints or HTTP DTOs.
 */
export interface IDashboardSummaryService {
  getWorkspaceSnapshot(entityKind: EntityKind): Promise<DashboardCalculatedSnapshot>
}

export interface ICargoWorkspaceService {
  listCargos(entityKind: EntityKind): Promise<CargoRecord[]>
}

export interface IFleetService {
  listNetworkDrivers(entityKind: EntityKind): Promise<NetworkEndorsedDriver[]>
  listInternalDrivers(entityKind: EntityKind): Promise<InternalDriverRecord[]>
  listOwnedVehicles(entityKind: EntityKind): Promise<FacilityOwnedVehicle[]>
}

export interface ITripOperationsService {
  listTrips(entityKind: EntityKind): Promise<TripRecord[]>
}
