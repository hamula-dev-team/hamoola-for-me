import type {
  IncomingRequestItem,
  IncomingRequestStatus,
  PublishedDriverRequestItem,
  PublishedRequestStatus,
} from '../../orders/types/order.types'
import type { CargoRecord } from '../../../domain/cargo.types'
import type { PrivateIncomingDispatch, PublicationRecord } from '../../../domain/market.types'

export type PrivateLoadsTab = 'incoming' | 'outgoing'
export type PrivateLoadStatus = IncomingRequestStatus | PublishedRequestStatus | 'all'
export type PrivateLoadNetworkFilter = 'all' | 'endorsed' | 'external'
export type PrivateLoadDetailsState = 'ready' | 'loading' | 'error' | 'not-found'

export type PrivateLoadIncomingResponseAction = 'accept' | 'decline'

/**
 * View-adapter outcomes for the incoming response interaction. This is not a
 * Backend DTO or API contract; the production page has no adapter today.
 */
export type PrivateLoadIncomingResponseOutcome =
  | 'applied'
  | 'expired'
  | 'already-responded'
  | 'forbidden'
  | 'unavailable'

export type PrivateLoadIncomingResponseAdapter = (
  item: IncomingPrivateLoadItem,
  action: PrivateLoadIncomingResponseAction,
) => Promise<PrivateLoadIncomingResponseOutcome>

/** UI composition of separate domain entities; it is not a Backend DTO or API contract. */
export interface IncomingPrivateLoadDetails {
  cargo?: CargoRecord
  publication?: PublicationRecord
  dispatch?: PrivateIncomingDispatch
}

export interface IncomingPrivateLoadItem extends IncomingRequestItem {
  details?: IncomingPrivateLoadDetails
}

export type PrivateLoadSelection =
  | { kind: 'incoming'; item: IncomingPrivateLoadItem }
  | { kind: 'outgoing'; item: PublishedDriverRequestItem }

