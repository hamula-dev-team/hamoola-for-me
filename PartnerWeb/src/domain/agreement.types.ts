import type { LaunchCurrency } from './cargo.types'
import type { FinalAgreementRejectionReasonCode } from './market.types'

/**
 * Separate Agreement entity (Decision 031):
 * Created ONLY upon Final Confirmation by the cargo owner (or Office in «حمولاتي» driver paths).
 */
export type AgreementStatus = 'PendingConfirmation' | 'Confirmed' | 'Rejected'

export type AgreementConfirmerRole = 'CargoOwner' | 'FacilityOfficeOrCompany'

export interface AgreementRecord {
  id: string
  cargoId: string
  publicationId: string
  agreedAmount: number
  currency: LaunchCurrency
  finalConfirmer: AgreementConfirmerRole
  status: AgreementStatus
  confirmedAtLabel?: string
  rejectionReasonCode?: FinalAgreementRejectionReasonCode
  rejectionNote?: string
}
