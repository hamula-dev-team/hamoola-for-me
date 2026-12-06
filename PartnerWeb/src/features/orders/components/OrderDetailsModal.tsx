import React, { useEffect } from 'react'
import { useI18n } from '../../../core/i18n'
import type { TransportOrder, DriverOffer } from '../types/order.types'
import { OrderStatusBadge } from './OrderStatusBadge'
import {
  X,
  ArrowLeft,
  Calendar,
  Clock,
  Truck,
  Building2,
  Send,
  Star,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ShieldCheck,
  Package,
  Scale,
  Wallet,
  Check,
  Lock,
} from 'lucide-react'

interface OrderDetailsModalProps {
  order: TransportOrder | null
  isOpen: boolean
  onClose: () => void
  onOpenSubmitBid: (order: TransportOrder) => void
  onOpenAssignDriver: (order: TransportOrder) => void
  onDirectAssignDriver: (order: TransportOrder, offer: DriverOffer) => void
  onSimulateDriverResponse: (orderId: string, accepted: boolean) => void
  onSimulateMerchantApproval: (orderId: string) => void
  isApproved?: boolean
  onRequestRestrictedAction?: (actionType: 'submit_bid' | 'assign_driver', order: TransportOrder) => void
}

export const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({
  order,
  isOpen,
  onClose,
  onOpenSubmitBid,
  onOpenAssignDriver,
  onDirectAssignDriver,
  onSimulateDriverResponse,
  onSimulateMerchantApproval,
  isApproved = true,
  onRequestRestrictedAction,
}) => {
  const { t } = useI18n()

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !order) return null

  const formatNumber = (num: number) => num.toLocaleString('en-US')
  const targetPrice = order.agreedPriceWithMerchant || order.price || 150000

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-details-modal-title"
    >
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-[#E2E8F0] overflow-hidden animate-in fade-in zoom-in-95 duration-150 my-auto">
        {/* 1. Modal Header */}
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-white shrink-0">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs text-[#64748B] font-bold">{t('orders.detailsModal.orderLabel')}</span>
            <span
              id="order-details-modal-title"
              className="font-mono tabular-nums text-base font-black text-[#0F172A] tracking-tight"
            >
              {order.id}
            </span>
            <OrderStatusBadge status={order.status} label={order.statusLabel} size="md" />
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#334155] border border-[#CBD5E1]">
              {order.publishTargetLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
            title={t('orders.detailsModal.closeTitle')}
            aria-label={t('orders.detailsModal.closeTitle')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2. Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 text-xs text-[#0F172A]">
          {/* Main Title */}
          <div>
            <h2 className="text-lg font-black text-[#0F172A]">{order.title || order.cargoType}</h2>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
              {order.cargoDetails || t('orders.detailsModal.defaultCargoDetails')}
            </p>
          </div>

          {/* 2.1 Route Corridor */}
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              {/* Origin */}
              <div className="flex-1 bg-white p-3.5 rounded-lg border border-[#E2E8F0] shadow-2xs">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#059669] mb-1">
                  <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                  <span>{t('orders.detailsModal.originTitle')}</span>
                </div>
                <div className="text-sm font-bold text-[#0F172A]">{order.pickupCity}</div>
                <div className="text-[11px] text-[#64748B] mt-0.5 line-clamp-1">{order.pickupAddress}</div>
                <div className="mt-2 text-[11px] text-[#334155] flex items-center gap-1 font-medium">
                  <Calendar className="w-3.5 h-3.5 text-[#FF6B00]" />
                  <span>{t('orders.detailsModal.loadingDate', { date: order.loadingDate })}</span>
                </div>
              </div>

              {/* Transit Connector */}
              <div className="flex flex-col items-center justify-center px-2 py-1 text-center shrink-0">
                <div className="flex items-center gap-2 text-[#FF6B00] font-bold text-xs">
                  <span>{t('orders.detailsModal.directRoute')}</span>
                  <ArrowLeft className="w-4 h-4" />
                </div>
                {order.distanceKm && (
                  <span className="text-[11px] font-mono tabular-nums text-[#64748B] font-semibold mt-0.5">
                    {t('orders.detailsModal.distanceUnit', { distance: order.distanceKm })}
                  </span>
                )}
                <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10px] text-[#475569]">
                  <Truck className="w-3 h-3 text-[#FF6B00]" />
                  <span>{order.vehicleType}</span>
                </div>
              </div>

              {/* Destination */}
              <div className="flex-1 bg-white p-3.5 rounded-lg border border-[#E2E8F0] shadow-2xs">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0284C7] mb-1">
                  <span className="w-2 h-2 rounded-full bg-[#0284C7]" />
                  <span>{t('orders.detailsModal.destinationTitle')}</span>
                </div>
                <div className="text-sm font-bold text-[#0F172A]">{order.destCity}</div>
                <div className="text-[11px] text-[#64748B] mt-0.5 line-clamp-1">{order.destinationAddress}</div>
                <div className="mt-2 text-[11px] text-[#334155] flex items-center gap-1 font-medium">
                  <Clock className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>{t('orders.detailsModal.expectedDelivery')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 2.2 Specifications Attributes Grid (5 Cards) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] text-[10px] flex items-center gap-1 mb-1">
                <Package className="w-3 h-3 text-[#FF6B00]" />
                {t('orders.detailsModal.specs.cargoType')}
              </span>
              <strong className="text-xs text-[#0F172A] block truncate">{order.cargoType}</strong>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] text-[10px] flex items-center gap-1 mb-1">
                <Scale className="w-3 h-3 text-[#FF6B00]" />
                {t('orders.detailsModal.specs.weight')}
              </span>
              <strong className="text-xs text-[#0F172A] font-mono tabular-nums block">{order.weight}</strong>
            </div>

            <div className="p-3 rounded-xl bg-[#FFF7ED] border border-[#FED7AA]">
              <span className="text-[#EA580C] text-[10px] flex items-center gap-1 mb-1">
                <Wallet className="w-3 h-3 text-[#EA580C]" />
                {t('orders.detailsModal.specs.targetPrice')}
              </span>
              <strong className="text-xs text-[#0F172A] font-mono tabular-nums font-bold block truncate">
                {formatNumber(targetPrice)} {order.currency}
              </strong>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] text-[10px] flex items-center gap-1 mb-1">
                <Truck className="w-3 h-3 text-[#FF6B00]" />
                {t('orders.detailsModal.specs.vehicleType')}
              </span>
              <strong className="text-xs text-[#0F172A] block truncate">{order.vehicleType}</strong>
            </div>

            <div className="col-span-2 sm:col-span-1 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <span className="text-[#64748B] text-[10px] flex items-center gap-1 mb-1">
                <ShieldCheck className="w-3 h-3 text-[#10B981]" />
                {t('orders.detailsModal.specs.publishTarget')}
              </span>
              <strong className="text-xs text-[#0F172A] block truncate">{order.publishTargetLabel}</strong>
            </div>
          </div>

          {/* 2.3 Notes Strip */}
          {order.notes && (
            <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2.5 text-[#92400E]">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#D97706] mt-0.5" />
              <div className="leading-relaxed">
                <strong className="font-bold">{t('orders.detailsModal.notesPrefix')} </strong>
                <span>{order.notes}</span>
              </div>
            </div>
          )}

          {/* 2.4 Contextual Sections */}

          {/* SCENARIO A: Awaiting Driver Response (PENDING_DRIVER) */}
          {order.status === 'PENDING_DRIVER' && order.assignedDriver && (
            <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#0F172A]">
                      {t('orders.detailsModal.pendingDriverTitle', { driverName: order.assignedDriver.name })}
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      {t('orders.detailsModal.pendingDriverDesc', {
                        amount: formatNumber(order.assignedDriver.price),
                        currency: order.currency,
                      })}
                    </p>
                  </div>
                </div>

                {/* Simulation Buttons */}
                <div className="flex items-center gap-2 self-end sm:self-auto pt-2 sm:pt-0">
                  <span className="text-[11px] text-[#64748B] font-semibold">
                    {t('orders.detailsModal.simulateDriverLabel')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSimulateDriverResponse(order.id, true)}
                    className="min-h-[44px] sm:min-h-[32px] inline-flex items-center gap-1 px-3 py-1 text-xs font-bold text-white bg-[#10B981] hover:bg-[#059669] rounded-md transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t('orders.detailsModal.simulateAccept')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSimulateDriverResponse(order.id, false)}
                    className="min-h-[44px] sm:min-h-[32px] inline-flex items-center gap-1 px-3 py-1 text-xs font-bold text-[#991B1B] bg-[#FEE2E2] hover:bg-[#FECACA] rounded-md transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{t('orders.detailsModal.simulateDecline')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SCENARIO B: Driver Assigned (DRIVER_ASSIGNED) */}
          {order.status === 'DRIVER_ASSIGNED' && order.assignedDriver && (
            <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#D1FAE5] text-[#059669] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#065F46]">
                    {t('orders.detailsModal.driverAssignedTitle', { driverName: order.assignedDriver.name })}
                  </h3>
                  <p className="text-xs text-[#047857]">
                    {t('orders.detailsModal.driverAssignedDesc', {
                      amount: formatNumber(order.assignedDriver.price),
                      currency: order.currency,
                    })}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SCENARIO C: Merchant Selected Office (OFFICE_SELECTED) */}
          {order.status === 'OFFICE_SELECTED' && (
            <div className="p-4 rounded-xl bg-[#FEF9C3] border border-[#FEF08A] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#FEF08A] text-[#854D0E] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#854D0E]">
                    {t('orders.detailsModal.officeSelectedTitle')}
                  </h3>
                  <p className="text-xs text-[#713F12]">
                    {t('orders.detailsModal.officeSelectedDesc', {
                      amount: formatNumber(order.agreedPriceWithMerchant || targetPrice),
                      currency: order.currency,
                    })}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (isApproved) {
                    onOpenAssignDriver(order)
                  } else {
                    onRequestRestrictedAction?.('assign_driver', order)
                  }
                }}
                className={`min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-bold text-xs shadow-sm self-start sm:self-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] ${
                  isApproved
                    ? 'bg-[#10B981] text-white hover:bg-[#059669]'
                    : 'bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]'
                }`}
              >
                {isApproved ? <Truck className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-[#059669]" />}
                <span>{t('orders.detailsModal.assignFromNetwork')}</span>
              </button>
            </div>
          )}

          {/* SCENARIO D: Available Request Bidding Section */}
          {order.orderType === 'available_requests' && (
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#FF6B00]" />
                  <h3 className="font-bold text-sm text-[#0F172A]">
                    {t('orders.detailsModal.merchantSectionTitle')}
                  </h3>
                </div>
                {order.merchantVerified && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#059669] bg-[#ECFDF5] px-2.5 py-0.5 rounded-full border border-[#A7F3D0]">
                    <Check className="w-3 h-3 stroke-[2.5]" />
                    <span>{t('orders.detailsModal.merchantVerifiedBadge')}</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-white rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[11px]">
                    {t('orders.detailsModal.merchantNameLabel')}
                  </span>
                  <span className="font-bold text-[#0F172A] mt-0.5 block">
                    {order.merchantName || t('orders.detailsModal.merchantDefaultName')}
                  </span>
                </div>
                <div className="p-3 bg-white rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[11px]">
                    {t('orders.detailsModal.merchantPhoneLabel')}
                  </span>
                  <span className="font-bold text-[#0F172A] font-mono mt-0.5 block" dir="ltr">
                    {order.merchantPhone || t('orders.detailsModal.merchantPhoneFallback')}
                  </span>
                </div>
                <div className="p-3 bg-white rounded-lg border border-[#E2E8F0]">
                  <span className="text-[#64748B] block text-[11px]">
                    {t('orders.detailsModal.merchantRatingLabel')}
                  </span>
                  <span className="font-bold text-[#D97706] mt-0.5 flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span className="tabular-nums">
                      {t('orders.detailsModal.merchantRatingValue', { rating: order.merchantRating || '4.9' })}
                    </span>
                  </span>
                </div>
              </div>

              {/* Bidding state display */}
              {order.status === 'BID_SUBMITTED' && order.submittedOffer ? (
                <div className="p-3.5 rounded-lg bg-[#FEF3C7] border border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold text-[#92400E] block">
                      {t('orders.detailsModal.submittedOfferTitle')}
                    </span>
                    <span className="text-base font-black text-[#B45309] font-mono tabular-nums">
                      {formatNumber(order.submittedOffer.amount)} {order.currency}
                    </span>
                    <span className="text-[11px] text-[#78350F] block mt-0.5">
                      {t('orders.detailsModal.submittedOfferAt', { time: order.submittedOffer.submittedAt })}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenSubmitBid(order)}
                      className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-bold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                    >
                      {t('orders.detailsModal.editOffer')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSimulateMerchantApproval(order.id)}
                      className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-bold text-white bg-[#10B981] rounded-lg hover:bg-[#059669] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                      title={t('orders.detailsModal.simulateMerchantApprovalTitle')}
                    >
                      {t('orders.detailsModal.simulateMerchantApproval')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <span className="text-xs text-[#64748B] tabular-nums">
                    {t('orders.detailsModal.targetRange', {
                      min: formatNumber(order.priceMin || targetPrice),
                      max: formatNumber(order.priceMax || targetPrice),
                      currency: order.currency,
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isApproved) {
                        onOpenSubmitBid(order)
                      } else {
                        onRequestRestrictedAction?.('submit_bid', order)
                      }
                    }}
                    className={`min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-bold text-xs shadow-sm cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] ${
                      isApproved
                        ? 'bg-[#FF6B00] text-white hover:bg-[#E85D04]'
                        : 'bg-[#FFF0E6] text-[#C2410C] border border-[#FDBA74]'
                    }`}
                  >
                    {isApproved ? <Send className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-[#EA580C]" />}
                    <span>{t('orders.detailsModal.submitOfferNow')}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* SCENARIO E: Driver Offers Comparison Table */}
          {order.offers && order.offers.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-sm text-[#0F172A]">
                    {t('orders.detailsModal.offersHeading', { count: order.offers.length })}
                  </h3>
                  <span className="text-[11px] text-[#64748B]">{t('orders.detailsModal.offersSubtitle')}</span>
                </div>
              </div>

              <div className="border border-[#E2E8F0] rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[10px] font-bold text-[#64748B]">
                        <th className="py-2.5 px-3">{t('orders.detailsModal.offersTable.driverRating')}</th>
                        <th className="py-2.5 px-3">{t('orders.detailsModal.offersTable.vehiclePlate')}</th>
                        <th className="py-2.5 px-3">{t('orders.detailsModal.offersTable.offeredPrice')}</th>
                        <th className="py-2.5 px-3">{t('orders.detailsModal.offersTable.notesReadiness')}</th>
                        <th className="py-2.5 px-3 text-center w-[110px]">
                          {t('orders.detailsModal.offersTable.action')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] text-xs">
                      {order.offers.map((offer) => {
                        const diffOffer = offer.amount - targetPrice
                        const isSelected = offer.status === 'selected_pending' || offer.status === 'accepted'

                        return (
                          <tr
                            key={offer.id}
                            className={`hover:bg-[#F8FAFC] transition-colors ${isSelected ? 'bg-[#FFFBEB]' : ''}`}
                          >
                            <td className="py-3 px-3">
                              <div className="font-bold text-[#0F172A]">{offer.driverName}</div>
                              <div className="flex items-center gap-2 text-[11px] text-[#64748B] mt-0.5">
                                <span className="flex items-center gap-0.5 text-[#D97706] font-bold">
                                  <Star className="w-3 h-3 fill-current" />
                                  <span>{offer.rating}</span>
                                </span>
                                <span>
                                  {t('orders.detailsModal.offersTable.tripsCount', {
                                    count: offer.completedTrips,
                                  })}
                                </span>
                              </div>
                            </td>

                            <td className="py-3 px-3">
                              <div className="font-semibold text-[#0F172A]">{offer.vehicleModel}</div>
                              <div className="text-[11px] text-[#64748B] font-mono mt-0.5" dir="ltr">
                                {offer.plateNumber}
                              </div>
                            </td>

                            <td className="py-3 px-3">
                              <div className="font-bold text-[#0F172A] font-mono tabular-nums">
                                {formatNumber(offer.amount)} {offer.currency}
                              </div>
                              <div className="text-[10px] mt-0.5">
                                {diffOffer === 0 ? (
                                  <span className="text-[#64748B]">
                                    {t('orders.detailsModal.offersTable.matchTarget')}
                                  </span>
                                ) : diffOffer < 0 ? (
                                  <span className="text-[#059669] font-medium">
                                    {t('orders.detailsModal.offersTable.lowerBy', {
                                      diff: Math.abs(diffOffer).toLocaleString(),
                                      currency: offer.currency,
                                    })}
                                  </span>
                                ) : (
                                  <span className="text-[#D97706] font-medium">
                                    {t('orders.detailsModal.offersTable.higherBy', {
                                      diff: diffOffer.toLocaleString(),
                                      currency: offer.currency,
                                    })}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-3 px-3 text-[#475569] text-[11px] leading-relaxed max-w-xs">
                              {offer.note || t('orders.detailsModal.offersTable.defaultNote')}
                            </td>

                            <td className="py-3 px-3 text-center">
                              {isSelected ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D97706] bg-[#FEF3C7] px-2.5 py-1 rounded-md">
                                  <Clock className="w-3 h-3" />
                                  <span>{t('orders.detailsModal.offersTable.selectedPending')}</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isApproved) {
                                      onDirectAssignDriver(order, offer)
                                    } else {
                                      onRequestRestrictedAction?.('assign_driver', order)
                                    }
                                  }}
                                  className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-bold rounded-lg transition-colors shadow-2xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] ${
                                    isApproved
                                      ? 'text-white bg-[#FF6B00] hover:bg-[#E85D04]'
                                      : 'text-[#C2410C] bg-[#FFF0E6] border border-[#FDBA74]'
                                  }`}
                                >
                                  {t('orders.detailsModal.offersTable.assignDriver')}
                                </button>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 2.5 Assignment Attempts History (if any) */}
          {order.assignmentAttempts && order.assignmentAttempts.length > 0 && (
            <div className="p-4 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] space-y-2.5">
              <h4 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5 text-[#64748B]" />
                <span>{t('orders.detailsModal.attemptsHeading')}</span>
              </h4>
              <div className="space-y-1.5">
                {order.assignmentAttempts.map((attempt, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 bg-white rounded-lg border border-[#E2E8F0] flex items-center justify-between text-[11px]"
                  >
                    <div>
                      <strong className="text-[#0F172A]">{attempt.driverName}</strong>
                      <span className="text-[#64748B] mr-2 tabular-nums">
                        {t('orders.detailsModal.attemptPrice', {
                          price: formatNumber(attempt.offeredPrice),
                          currency: attempt.currency,
                        })}
                      </span>
                      {attempt.reason && <p className="text-[#991B1B] text-[10px] mt-0.5">{attempt.reason}</p>}
                    </div>
                    <span className="text-[#94A3B8] font-mono tabular-nums">{attempt.timestamp}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 3. Modal Footer */}
        <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between shrink-0">
          <div className="text-[11px] text-[#64748B]">
            {t('orders.detailsModal.referenceNumber')}{' '}
            <span className="font-mono tabular-nums font-bold text-[#0F172A]">{order.id}</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F1F5F9] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
          >
            {t('orders.detailsModal.closeFooter')}
          </button>
        </div>
      </div>
    </div>
  )
}
