import React from 'react'
import { useI18n } from '../../../core/i18n'
import type { TransportOrder } from '../types/order.types'
import { OrderStatusBadge } from './OrderStatusBadge'
import { ArrowLeft, Truck, Building2, Eye, Send, CheckCircle2, Lock, Check } from 'lucide-react'

interface OrdersOperationalTableProps {
  orders: TransportOrder[]
  totalCount: number
  onSelectOrder: (order: TransportOrder) => void
  onSubmitBid: (order: TransportOrder) => void
  onAssignDriver: (order: TransportOrder) => void
  isApproved?: boolean
  onRequestRestrictedAction?: (actionType: 'submit_bid' | 'assign_driver', order: TransportOrder) => void
}

export const OrdersOperationalTable: React.FC<OrdersOperationalTableProps> = ({
  orders,
  totalCount,
  onSelectOrder,
  onSubmitBid,
  onAssignDriver,
  isApproved = true,
  onRequestRestrictedAction,
}) => {
  const { t } = useI18n()

  const formatNumber = (num: number) => num.toLocaleString('en-US')

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
      {/* Desktop Table View (Hidden on mobile) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-right border-collapse">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold text-[#64748B] tracking-wider">
              <th className="py-3 px-4 w-[130px]">{t('orders.table.headers.orderId')}</th>
              <th className="py-3 px-4">{t('orders.table.headers.cargoMerchant')}</th>
              <th className="py-3 px-4 w-[190px]">{t('orders.table.headers.route')}</th>
              <th className="py-3 px-4 w-[150px]">{t('orders.table.headers.vehicle')}</th>
              <th className="py-3 px-4 w-[160px]">{t('orders.table.headers.targetPrice')}</th>
              <th className="py-3 px-4 w-[150px]">{t('orders.table.headers.statusOffers')}</th>
              <th className="py-3 px-4 w-[120px] text-center">{t('orders.table.headers.action')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] text-xs">
            {orders.map((order) => {
              const isAvailable = order.status === 'AVAILABLE'
              const isOfficeSelected = order.status === 'OFFICE_SELECTED'
              const hasOffers = order.offersCount > 0

              let actionButton = (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelectOrder(order)
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg border border-[#CBD5E1] text-[#0F172A] bg-white hover:bg-[#F8FAFC] font-semibold text-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{t('orders.table.actions.details')}</span>
                </button>
              )

              if (isAvailable) {
                actionButton = (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      if (isApproved) {
                        onSubmitBid(order)
                      } else {
                        onRequestRestrictedAction?.('submit_bid', order)
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg font-semibold text-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] ${
                      isApproved
                        ? 'bg-[#FF6B00] text-white hover:bg-[#E85D04] shadow-2xs'
                        : 'bg-[#FFF0E6] text-[#C2410C] border border-[#FDBA74] hover:bg-[#FFE4D6]'
                    }`}
                    title={
                      isApproved
                        ? t('orders.table.actions.submitBidTitle')
                        : t('orders.table.actions.submitBidLockedTitle')
                    }
                  >
                    {isApproved ? <Send className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-[#EA580C]" />}
                    <span>{t('orders.table.actions.submitBid')}</span>
                  </button>
                )
              } else if (isOfficeSelected) {
                actionButton = (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      if (isApproved) {
                        onAssignDriver(order)
                      } else {
                        onRequestRestrictedAction?.('assign_driver', order)
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg font-semibold text-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] ${
                      isApproved
                        ? 'bg-[#10B981] text-white hover:bg-[#059669] shadow-2xs'
                        : 'bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] hover:bg-[#D1FAE5]'
                    }`}
                    title={
                      isApproved
                        ? t('orders.table.actions.assignDriverTitle')
                        : t('orders.table.actions.assignDriverLockedTitle')
                    }
                  >
                    {isApproved ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#059669]" />
                    )}
                    <span>{t('orders.table.actions.assignDriver')}</span>
                  </button>
                )
              } else if (hasOffers && order.status === 'OFFERS_RECEIVED') {
                actionButton = (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelectOrder(order)
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg border border-[#FB923C] bg-[#FFF7ED] text-[#EA580C] hover:bg-[#FFEDD5] font-semibold text-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                  >
                    <span>{t('orders.table.actions.reviewOffers')}</span>
                  </button>
                )
              }

              return (
                <tr
                  key={order.id}
                  onClick={() => onSelectOrder(order)}
                  className="hover:bg-[#F8FAFC]/80 transition-colors cursor-pointer group"
                >
                  {/* 1. Order ID & Date */}
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-[#0F172A] font-mono tabular-nums group-hover:text-[#FF6B00] transition-colors">
                      {order.id}
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">{order.loadingDate}</div>
                  </td>

                  {/* 2. Cargo & Merchant */}
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-[#0F172A] text-xs line-clamp-1">
                      {order.title || order.cargoType}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[#64748B] mt-1">
                      <span className="font-semibold text-[#0F172A] bg-[#F1F5F9] px-1.5 py-0.5 rounded">
                        {order.weight}
                      </span>
                      {order.merchantName && (
                        <span className="flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-[#94A3B8]" />
                          <span className="truncate max-w-[140px]">{order.merchantName}</span>
                          {order.merchantVerified && (
                            <span
                              className="inline-flex items-center text-[#10B981]"
                              title={t('orders.table.verifiedMerchantTitle')}
                              aria-label={t('orders.table.verifiedMerchantTitle')}
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* 3. Route */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                      <span>{order.pickupCity}</span>
                      <ArrowLeft className="w-3.5 h-3.5 text-[#FF6B00] shrink-0" />
                      <span>{order.destCity}</span>
                    </div>
                    {order.distanceKm && (
                      <div className="text-[11px] text-[#94A3B8] font-mono tabular-nums mt-0.5">
                        {t('orders.table.distanceApprox', { distance: order.distanceKm })}
                      </div>
                    )}
                  </td>

                  {/* 4. Vehicle Type */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-1.5 font-medium text-[#334155]">
                      <Truck className="w-4 h-4 text-[#64748B] shrink-0" />
                      <span>{order.vehicleType}</span>
                    </div>
                    {order.bodyType && (
                      <div className="text-[11px] text-[#94A3B8] mt-0.5 truncate max-w-[130px]">
                        {order.bodyType}
                      </div>
                    )}
                  </td>

                  {/* 5. Target Price */}
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-[#0F172A] font-mono tabular-nums text-xs">
                      {order.agreedPriceWithMerchant
                        ? `${formatNumber(order.agreedPriceWithMerchant)} ${order.currency}`
                        : order.priceMin && order.priceMax && order.priceMin !== order.priceMax
                        ? `${formatNumber(order.priceMin)} – ${formatNumber(order.priceMax)} ${order.currency}`
                        : `${formatNumber(order.price)} ${order.currency}`}
                    </div>
                    {order.submittedOffer && (
                      <div className="text-[11px] text-[#D97706] font-semibold font-mono tabular-nums mt-0.5">
                        {t('orders.table.ourOffer', {
                          amount: formatNumber(order.submittedOffer.amount),
                          currency: order.currency,
                        })}
                      </div>
                    )}
                  </td>

                  {/* 6. Status & Offers */}
                  <td className="py-3.5 px-4">
                    <div className="flex flex-col items-start gap-1">
                      <OrderStatusBadge status={order.status} label={order.statusLabel} size="sm" />
                      {order.offersCount > 0 && order.status !== 'COMPLETED' && (
                        <span className="text-[10px] font-bold text-[#EA580C] bg-[#FFF7ED] px-2 py-0.5 rounded-full border border-[#FFEDD5]">
                          {t('orders.table.offersSubmittedCount', { count: order.offersCount })}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* 7. Action */}
                  <td className="py-3.5 px-4 text-center">{actionButton}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List View (Visible on screens < 768px) */}
      <div className="block md:hidden divide-y divide-[#F1F5F9]">
        {orders.map((order) => {
          const isAvailable = order.status === 'AVAILABLE'
          const isOfficeSelected = order.status === 'OFFICE_SELECTED'

          return (
            <div
              key={order.id}
              onClick={() => onSelectOrder(order)}
              className="p-4 hover:bg-[#F8FAFC] transition-colors cursor-pointer space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F172A] font-mono tabular-nums text-xs">{order.id}</span>
                <OrderStatusBadge status={order.status} label={order.statusLabel} size="sm" />
              </div>

              <div>
                <h3 className="font-bold text-sm text-[#0F172A]">{order.title || order.cargoType}</h3>
                <p className="text-xs text-[#64748B] mt-0.5 line-clamp-1">{order.cargoDetails}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-[#F8FAFC] p-2.5 rounded-lg border border-[#E2E8F0]">
                <div>
                  <span className="text-[#94A3B8] text-[10px] block">{t('orders.table.mobileLabels.route')}</span>
                  <span className="font-bold text-[#0F172A] flex items-center gap-1 mt-0.5">
                    {order.pickupCity} <ArrowLeft className="w-3 h-3 text-[#FF6B00]" /> {order.destCity}
                  </span>
                </div>
                <div>
                  <span className="text-[#94A3B8] text-[10px] block">
                    {t('orders.table.mobileLabels.weightVehicle')}
                  </span>
                  <span className="font-semibold text-[#0F172A] mt-0.5 block">
                    {order.weight} • {order.vehicleType}
                  </span>
                </div>
                <div className="col-span-2 pt-1.5 border-t border-[#E2E8F0]/60 flex items-center justify-between">
                  <div>
                    <span className="text-[#94A3B8] text-[10px] block">
                      {t('orders.table.mobileLabels.targetPrice')}
                    </span>
                    <span className="font-bold text-[#0F172A] font-mono tabular-nums">
                      {order.price
                        ? `${formatNumber(order.price)} ${order.currency}`
                        : t('orders.table.mobileLabels.unspecified')}
                    </span>
                  </div>
                  {order.offersCount > 0 && (
                    <span className="text-[11px] font-bold text-[#EA580C] bg-[#FFF7ED] px-2 py-0.5 rounded-full border border-[#FFEDD5]">
                      {t('orders.table.driverOffersCount', { count: order.offersCount })}
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelectOrder(order)
                  }}
                  className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] cursor-pointer"
                >
                  {t('orders.table.actions.mobileDetails')}
                </button>
                {isAvailable && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      if (isApproved) {
                        onSubmitBid(order)
                      } else {
                        onRequestRestrictedAction?.('submit_bid', order)
                      }
                    }}
                    className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] cursor-pointer ${
                      isApproved
                        ? 'text-white bg-[#FF6B00]'
                        : 'text-[#C2410C] bg-[#FFF0E6] border border-[#FDBA74]'
                    }`}
                  >
                    {!isApproved && <Lock className="w-3.5 h-3.5 text-[#EA580C]" />}
                    <span>{t('orders.table.actions.submitBid')}</span>
                  </button>
                )}
                {isOfficeSelected && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      if (isApproved) {
                        onAssignDriver(order)
                      } else {
                        onRequestRestrictedAction?.('assign_driver', order)
                      }
                    }}
                    className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] cursor-pointer ${
                      isApproved
                        ? 'text-white bg-[#10B981]'
                        : 'text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0]'
                    }`}
                  >
                    {!isApproved && <Lock className="w-3.5 h-3.5 text-[#059669]" />}
                    <span>{t('orders.table.actions.assignDriver')}</span>
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Table Footer */}
      <div className="bg-[#F8FAFC] border-t border-[#E2E8F0] px-4 py-3 flex items-center justify-between text-xs text-[#64748B]">
        <span className="tabular-nums">
          {t('orders.table.footerCount', { shown: orders.length, total: totalCount })}
        </span>
        <span className="hidden sm:inline">{t('orders.table.footerSyncNote')}</span>
      </div>
    </div>
  )
}
