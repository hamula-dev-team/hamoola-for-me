import React from 'react'
import { cn } from '../../../shared/utils/cn'
import { useI18n } from '../../../core/i18n'
import type { TransportOrder } from '../types/order.types'
import { AlertCircle, Inbox, Clock, CheckCircle2, X } from 'lucide-react'

interface OrdersOverviewMetricsProps {
  orders: TransportOrder[]
  activeActionFilter: string | null
  onSelectActionFilter: (filter: string | null) => void
}

export const OrdersOverviewMetrics: React.FC<OrdersOverviewMetricsProps> = ({
  orders,
  activeActionFilter,
  onSelectActionFilter,
}) => {
  const { t } = useI18n()
  const myOrders = orders.filter((o) => o.orderType === 'my_requests')

  const newOffersCount = myOrders.filter((o) => o.status === 'OFFERS_RECEIVED').length
  const pendingDriverCount = myOrders.filter((o) => o.status === 'PENDING_DRIVER').length
  const officeSelectedCount = orders.filter((o) => o.status === 'OFFICE_SELECTED').length
  const totalActionable = newOffersCount + pendingDriverCount + officeSelectedCount

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 sm:p-5 shadow-xs mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#FFF0E6] text-[#FF6B00] flex items-center justify-center shrink-0">
            <AlertCircle className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">{t('orders.metrics.title')}</h2>
            <p className="text-xs text-[#64748B]">{t('orders.metrics.subtitle')}</p>
          </div>
        </div>

        {activeActionFilter && (
          <button
            type="button"
            onClick={() => onSelectActionFilter(null)}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] text-xs font-semibold text-[#FF6B00] hover:text-[#E85D04] self-start sm:self-auto bg-[#FFF0E6] px-3 py-1 rounded-md transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
          >
            <span>{t('orders.metrics.showAll')}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="pt-3">
        {totalActionable === 0 ? (
          <div className="flex items-center gap-2 text-xs text-[#059669] bg-[#ECFDF5] px-3.5 py-2.5 rounded-lg border border-[#A7F3D0]">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#10B981]" />
            <span className="font-semibold">{t('orders.metrics.noUrgent')}</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* 1. New driver offers */}
            <button
              type="button"
              onClick={() =>
                onSelectActionFilter(activeActionFilter === 'new_offers' ? null : 'new_offers')
              }
              className={cn(
                'min-h-[44px] flex items-center justify-between p-3 rounded-lg border text-right transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]',
                activeActionFilter === 'new_offers'
                  ? 'bg-[#FFF7ED] border-[#FB923C] shadow-xs'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-white hover:border-[#CBD5E1]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-[#FFEDD5] text-[#EA580C] flex items-center justify-center shrink-0">
                  <Inbox className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-[#0F172A] block">
                    {t('orders.metrics.newOffersTitle')}
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    {t('orders.metrics.newOffersDesc')}
                  </span>
                </div>
              </div>
              <span className="text-sm font-black text-[#EA580C] px-2 py-0.5 rounded-full bg-white border border-[#FED7AA] font-mono tabular-nums">
                {newOffersCount}
              </span>
            </button>

            {/* 2. Pending driver response */}
            <button
              type="button"
              onClick={() =>
                onSelectActionFilter(activeActionFilter === 'pending_driver' ? null : 'pending_driver')
              }
              className={cn(
                'min-h-[44px] flex items-center justify-between p-3 rounded-lg border text-right transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]',
                activeActionFilter === 'pending_driver'
                  ? 'bg-[#FFFBEB] border-[#F59E0B] shadow-xs'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-white hover:border-[#CBD5E1]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-[#0F172A] block">
                    {t('orders.metrics.pendingDriverTitle')}
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    {t('orders.metrics.pendingDriverDesc')}
                  </span>
                </div>
              </div>
              <span className="text-sm font-black text-[#D97706] px-2 py-0.5 rounded-full bg-white border border-[#FDE68A] font-mono tabular-nums">
                {pendingDriverCount}
              </span>
            </button>

            {/* 3. Merchant approved office offer */}
            <button
              type="button"
              onClick={() =>
                onSelectActionFilter(
                  activeActionFilter === 'office_selected' ? null : 'office_selected'
                )
              }
              className={cn(
                'min-h-[44px] flex items-center justify-between p-3 rounded-lg border text-right transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]',
                activeActionFilter === 'office_selected'
                  ? 'bg-[#FEF9C3] border-[#EAB308] shadow-xs'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-white hover:border-[#CBD5E1]'
              )}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-md bg-[#FEF08A] text-[#854D0E] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-bold text-[#0F172A] block">
                    {t('orders.metrics.officeSelectedTitle')}
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    {t('orders.metrics.officeSelectedDesc')}
                  </span>
                </div>
              </div>
              <span className="text-sm font-black text-[#854D0E] px-2 py-0.5 rounded-full bg-white border border-[#FEF08A] font-mono tabular-nums">
                {officeSelectedCount}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
