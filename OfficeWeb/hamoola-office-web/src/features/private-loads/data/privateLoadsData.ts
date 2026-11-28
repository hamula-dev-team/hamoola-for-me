import type { PublishedDriverRequestItem } from '../../orders/types/order.types'
import type { IncomingPrivateLoadItem } from '../types/privateLoads.types'

export type PrivateLoadsWorkspaceData =
  | {
      source: 'available'
      incoming: IncomingPrivateLoadItem[]
      outgoing: PublishedDriverRequestItem[]
    }
  | {
      source: 'unavailable'
      incoming: []
      outgoing: []
    }

/**
 * No confirmed backend contract currently supplies the private-load lists.
 * Keep the page in an explicit unavailable state instead of exposing unrelated
 * orders fixtures as operational records.
 */
export function getPrivateLoadsWorkspaceData(): PrivateLoadsWorkspaceData {
  return { source: 'unavailable', incoming: [], outgoing: [] }
}

