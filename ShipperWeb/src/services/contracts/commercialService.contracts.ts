import type {
  CargoDraftInput,
  CargoOffer,
  CommercialCargo,
  CommercialCompanyProfile,
  CommercialNotification,
  CommercialOrder,
  CommercialSettings,
  RejectionReasonCode,
} from '../../models/commercial.types'

export interface CommercialWorkspaceSnapshot {
  profile: CommercialCompanyProfile
  settings: CommercialSettings
  cargos: CommercialCargo[]
  offers: CargoOffer[]
  orders: CommercialOrder[]
  notifications: CommercialNotification[]
  isPrototypeMode: true
}

export interface ICommercialAuthService {
  demoLogin(phoneNumber: string, password: string): Promise<CommercialCompanyProfile>
  logout(): Promise<void>
  getSessionProfile(): Promise<CommercialCompanyProfile | null>
}

export interface ICommercialWorkspaceService {
  getSnapshot(): Promise<CommercialWorkspaceSnapshot>
  createCargo(input: CargoDraftInput, publishImmediately: boolean): Promise<CommercialCargo>
  updateDraftCargo(cargoId: string, input: CargoDraftInput): Promise<CommercialCargo>
  publishDraftCargo(cargoId: string): Promise<CommercialCargo>
  cancelCargo(cargoId: string): Promise<CommercialCargo>
  simulateIncomingOffer(cargoId: string): Promise<CargoOffer>
  markOfferUnderReview(offerId: string): Promise<CargoOffer>
  acceptOfferAndConfirmOrder(
    offerId: string,
    declarationAccepted: boolean
  ): Promise<{ offer: CargoOffer; order: CommercialOrder }>
  rejectOffer(
    offerId: string,
    reasonCode: RejectionReasonCode,
    note?: string
  ): Promise<CargoOffer>
  advanceOrderTracking(orderId: string): Promise<CommercialOrder>
  confirmOrderPod(orderId: string): Promise<CommercialOrder>
  updateProfileAndSettings(
    profilePatch: Partial<CommercialCompanyProfile>,
    settingsPatch: Partial<CommercialSettings>
  ): Promise<{ profile: CommercialCompanyProfile; settings: CommercialSettings }>
  markNotificationRead(notificationId: string): Promise<void>
  resetDemoData(): Promise<CommercialWorkspaceSnapshot>
}
