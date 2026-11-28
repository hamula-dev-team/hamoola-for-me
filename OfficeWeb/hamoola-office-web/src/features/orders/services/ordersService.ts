import type { TransportOrder, TransportOrderStatus, DriverOffer } from '../types/order.types'
import { INITIAL_ORDERS } from '../data/mockOrdersData'
import { apiClient } from '../../../core/api/apiClient'
import { translate } from '../../../core/i18n'
import { notifyOrdersUpdated } from '../../../shared/data/officeMockStore'

const STORAGE_KEY = 'hamoola_office_orders_v1'

export interface CreateOrderInput {
  title: string
  cargoType: string
  weight: number
  vehicleType: string
  bodyType: string
  pickupCity: string
  pickupAddress: string
  destCity: string
  destinationAddress: string
  loadingDate: string
  price: number
  publishTarget: 'network' | 'all_qualified' | 'offices_only'
  notes?: string
  asDraft?: boolean
}

class OrdersService {
  private getStoredOrders(): TransportOrder[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        return JSON.parse(stored)
      }
    } catch {
      // Fallback if parsing fails
    }
    this.saveOrders(INITIAL_ORDERS)
    return INITIAL_ORDERS
  }

  private saveOrders(orders: TransportOrder[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(orders))
    } catch {
      // Ignore quota errors
    }
  }

  private getPublishTargetLabel(target: CreateOrderInput['publishTarget']): string {
    switch (target) {
      case 'all_qualified':
        return translate('orders.createModal.publishTargets.allQualified')
      case 'offices_only':
        return translate('orders.createModal.publishTargets.officesOnly')
      case 'network':
      default:
        return translate('orders.createModal.publishTargets.network')
    }
  }

  /**
   * Fetches orders. Tries real backend endpoint if accessible,
   * falls back seamlessly to persisted local storage.
   */
  async getOrders(): Promise<TransportOrder[]> {
    try {
      // Future backend endpoint: /api/transport-requests/office
      const response = await apiClient.get<{ succeeded: boolean; data: TransportOrder[] }>(
        '/api/transport-requests/office'
      )
      if (response && response.succeeded && Array.isArray(response.data) && response.data.length > 0) {
        return response.data
      }
    } catch {
      // Real API not implemented yet in backend module, gracefully fallback
    }

    return this.getStoredOrders()
  }

  async getOrderById(id: string): Promise<TransportOrder | null> {
    const orders = await this.getOrders()
    return orders.find((o) => o.id === id) || null
  }

  async createOrder(
    input: CreateOrderInput,
    userVerificationStatus?: string | null
  ): Promise<TransportOrder> {
    if (!input.asDraft && userVerificationStatus && userVerificationStatus !== 'Approved') {
      throw new Error(translate('orders.service.unauthorizedCreate'))
    }

    const orders = this.getStoredOrders()
    let nextNumber = 3030 + orders.length
    while (orders.some((o) => o.id === `REQ-${nextNumber}`)) {
      nextNumber += 1
    }

    const currency = translate('orders.service.defaultCurrency')
    const nowLabel = translate('orders.service.now')
    const isDraft = Boolean(input.asDraft)
    const status: TransportOrderStatus = isDraft ? 'DRAFT' : 'PENDING_OFFERS'
    const statusLabel = translate(
      isDraft ? 'orders.service.statusLabels.draft' : 'orders.service.statusLabels.pendingOffers'
    )

    const newOrder: TransportOrder = {
      id: `REQ-${nextNumber}`,
      orderType: isDraft ? 'drafts' : 'my_requests',
      title: input.title.trim() || input.cargoType.trim(),
      cargoType: input.cargoType.trim() || input.title.trim(),
      weight: `${input.weight} ${translate('orders.createModal.fields.weightUnit')}`,
      cargoDetails: input.notes?.trim() || input.title.trim() || input.cargoType.trim(),
      vehicleType: input.vehicleType,
      bodyType: input.bodyType,
      pickupCity: input.pickupCity,
      pickupAddress: input.pickupAddress.trim() || input.pickupCity,
      destCity: input.destCity,
      destinationAddress: input.destinationAddress.trim() || input.destCity,
      loadingDate: input.loadingDate,
      price: input.price,
      currency,
      status,
      statusLabel,
      offersCount: 0,
      publishTarget: input.publishTarget,
      publishTargetLabel: this.getPublishTargetLabel(input.publishTarget),
      notes: input.notes?.trim() || undefined,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      updatedAt: nowLabel,
      offers: [],
      assignmentAttempts: [],
    }

    const updatedOrders = [newOrder, ...orders]
    this.saveOrders(updatedOrders)
    notifyOrdersUpdated()
    return newOrder
  }

  async submitBid(
    orderId: string,
    amount: number,
    notes: string,
    userVerificationStatus?: string | null
  ): Promise<TransportOrder> {
    if (userVerificationStatus && userVerificationStatus !== 'Approved') {
      throw new Error(translate('orders.service.unauthorizedBid'))
    }
    const orders = this.getStoredOrders()
    const index = orders.findIndex((o) => o.id === orderId)
    if (index === -1) throw new Error(translate('orders.service.orderNotFound'))

    const nowLabel = translate('orders.service.now')
    const submittedTime =
      translate('orders.service.submittedTodayPrefix') +
      new Date().toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })

    const updated: TransportOrder = {
      ...orders[index],
      status: 'BID_SUBMITTED',
      statusLabel: translate('orders.service.statusLabels.bidSubmitted'),
      submittedOffer: {
        amount,
        currency: orders[index].currency || translate('orders.service.defaultCurrency'),
        submittedAt: submittedTime,
        notes,
      },
      updatedAt: nowLabel,
    }

    orders[index] = updated
    this.saveOrders(orders)
    notifyOrdersUpdated()
    return updated
  }

  async assignDriver(
    orderId: string,
    driver: {
      id: string
      name: string
      phone: string
      vehicleType?: string
      plateNumber?: string
      price: number
    },
    userVerificationStatus?: string | null
  ): Promise<TransportOrder> {
    if (userVerificationStatus && userVerificationStatus !== 'Approved') {
      throw new Error(translate('orders.service.unauthorizedAssign'))
    }
    const orders = this.getStoredOrders()
    const index = orders.findIndex((o) => o.id === orderId)
    if (index === -1) throw new Error(translate('orders.service.orderNotFound'))

    const currentOrder = orders[index]
    const nowLabel = translate('orders.service.now')
    const updatedOffers: DriverOffer[] = currentOrder.offers.map((off) => {
      if (off.driverId === driver.id) {
        return { ...off, status: 'selected_pending' as const }
      }
      return off
    })

    const updated: TransportOrder = {
      ...currentOrder,
      status: 'PENDING_DRIVER',
      statusLabel: translate('orders.service.statusLabels.pendingDriver'),
      assignedDriver: {
        id: driver.id,
        name: driver.name,
        phone: driver.phone,
        vehicleType: driver.vehicleType,
        plateNumber: driver.plateNumber,
        price: driver.price,
        currency: currentOrder.currency,
        status: 'pending_driver',
      },
      offers: updatedOffers,
      assignmentAttempts: [
        {
          attemptNumber: (currentOrder.assignmentAttempts.length || 0) + 1,
          driverName: driver.name,
          offeredPrice: driver.price,
          currency: currentOrder.currency,
          status: 'pending',
          reason: translate('orders.service.assignmentPendingReason'),
          timestamp: nowLabel,
        },
        ...currentOrder.assignmentAttempts,
      ],
      updatedAt: nowLabel,
    }

    orders[index] = updated
    this.saveOrders(orders)
    notifyOrdersUpdated()
    return updated
  }

  async updateOrderStatus(
    orderId: string,
    newStatus: TransportOrderStatus,
    statusLabel?: string
  ): Promise<TransportOrder> {
    const orders = this.getStoredOrders()
    const index = orders.findIndex((o) => o.id === orderId)
    if (index === -1) throw new Error(translate('orders.service.orderNotFound'))

    const currentOrder = orders[index]
    const updated: TransportOrder = {
      ...currentOrder,
      status: newStatus,
      statusLabel: statusLabel || currentOrder.statusLabel,
      updatedAt: translate('orders.service.now'),
    }

    if (newStatus === 'DRIVER_ASSIGNED' && currentOrder.assignedDriver) {
      updated.assignedDriver = {
        ...currentOrder.assignedDriver,
        status: 'accepted',
      }
    }

    orders[index] = updated
    this.saveOrders(orders)
    notifyOrdersUpdated()
    return updated
  }

  resetToDefault(): TransportOrder[] {
    this.saveOrders(INITIAL_ORDERS)
    notifyOrdersUpdated()
    return INITIAL_ORDERS
  }
}

export const ordersService = new OrdersService()
