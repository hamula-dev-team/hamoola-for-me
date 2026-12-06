import React, { useState, useEffect, useMemo } from 'react'
import { useI18n } from '../../../core/i18n'
import type { TransportOrder } from '../types/order.types'
import { officePreviewStore } from '../../../shared/data/officeMockStore'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { X, Truck, Star, AlertCircle } from 'lucide-react'

interface AssignDriverModalProps {
  order: TransportOrder | null
  isOpen: boolean
  onClose: () => void
  onAssign: (
    orderId: string,
    driver: {
      id: string
      name: string
      phone: string
      vehicleType?: string
      plateNumber?: string
      price: number
    }
  ) => Promise<void>
}

export const AssignDriverModal: React.FC<AssignDriverModalProps> = ({
  order,
  isOpen,
  onClose,
  onAssign,
}) => {
  const { t } = useI18n()

  const networkDrivers = useMemo(() => {
    const allDrivers = officePreviewStore.getState().drivers
    const mine = allDrivers.filter((d) => d.inMyNetwork)
    return mine.length > 0 ? mine : allDrivers
  }, [isOpen])

  const maxBudget = order?.agreedPriceWithMerchant || order?.price || 150000
  const suggestedDefaultFee = Math.max(1000, Math.round((maxBudget * 0.92) / 1000) * 1000)

  const [selectedDriverId, setSelectedDriverId] = useState<string>(networkDrivers[0]?.id || '')
  const [driverFee, setDriverFee] = useState<number>(suggestedDefaultFee)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen || !order) return
    const budget = order.agreedPriceWithMerchant || order.price || 150000
    const nextFee = Math.max(1000, Math.round((budget * 0.92) / 1000) * 1000)
    setSelectedDriverId(networkDrivers[0]?.id || '')
    setDriverFee(nextFee)
    setError(null)
    setIsLoading(false)
  }, [isOpen, order, networkDrivers])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isLoading, onClose])

  if (!isOpen || !order) return null

  const selectedDriver =
    networkDrivers.find((d) => d.id === selectedDriverId) || networkDrivers[0]

  const handleSelectDriver = (driverId: string) => {
    setSelectedDriverId(driverId)
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!selectedDriver) return

    if (driverFee > maxBudget) {
      setError(
        t('orders.assignDriverModal.exceedsBudget', {
          fee: driverFee.toLocaleString(),
          budget: maxBudget.toLocaleString(),
        })
      )
      return
    }

    setIsLoading(true)
    try {
      await onAssign(order.id, {
        id: selectedDriver.id,
        name: selectedDriver.name,
        phone: selectedDriver.phone,
        vehicleType: selectedDriver.vehicleType,
        plateNumber: selectedDriver.plateNumber,
        price: driverFee,
      })
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('orders.assignDriverModal.assignFailed'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-driver-modal-title"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-[#E2E8F0] space-y-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0]">
          <div>
            <h2 id="assign-driver-modal-title" className="text-base font-bold text-[#0F172A]">
              {t('orders.assignDriverModal.title')}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 font-mono">
              {t('orders.assignDriverModal.routeSubtitle', {
                orderId: order.id,
                pickupCity: order.pickupCity,
                destCity: order.destCity,
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            aria-label={t('common.actions.close')}
            className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-2 text-xs text-[#991B1B]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] flex items-center justify-between text-xs">
            <div>
              <span className="text-[#64748B] block">
                {t('orders.assignDriverModal.merchantAgreedLabel')}
              </span>
              <span className="font-bold text-[#0F172A] font-mono tabular-nums text-sm">
                {maxBudget.toLocaleString()} {order.currency}
              </span>
            </div>
            <div className="text-left">
              <span className="text-[#64748B] block">
                {t('orders.assignDriverModal.officeMarginLabel')}
              </span>
              <span className="font-bold text-[#10B981] font-mono tabular-nums text-sm">
                {(maxBudget - driverFee).toLocaleString()} {order.currency}
              </span>
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-[#0F172A] mb-2">
              {t('orders.assignDriverModal.chooseDriverLabel')}
            </span>
            <div
              className="space-y-2 max-h-56 overflow-y-auto pr-1"
              role="radiogroup"
              aria-label={t('orders.assignDriverModal.chooseDriverLabel')}
            >
              {networkDrivers.map((driver) => {
                const isSelected = driver.id === selectedDriverId
                return (
                  <button
                    key={driver.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleSelectDriver(driver.id)}
                    className={`w-full min-h-[44px] p-3 rounded-xl border text-xs text-right cursor-pointer transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] ${
                      isSelected
                        ? 'bg-[#FFF7ED] border-[#FF6B00] shadow-xs ring-1 ring-[#FF6B00]'
                        : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            isSelected ? 'bg-[#FF6B00] text-white' : 'bg-[#F1F5F9] text-[#64748B]'
                          }`}
                        >
                          {driver.name.charAt(0)}
                        </div>
                        <div>
                          <span className="font-bold text-[#0F172A] block">{driver.name}</span>
                          <span className="text-[11px] text-[#64748B] font-mono" dir="ltr">
                            {driver.phone}
                          </span>
                        </div>
                      </div>
                      <div className="text-left shrink-0">
                        <div className="flex items-center justify-end gap-1 text-[#D97706] font-bold">
                          <Star className="w-3 h-3 fill-current" />
                          <span>{driver.rating}</span>
                          <span className="text-[#94A3B8] font-normal text-[10px]">
                            {t('orders.assignDriverModal.tripsCount', { count: driver.completedTrips })}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#64748B] font-mono block mt-0.5" dir="ltr">
                          {driver.plateNumber}
                        </span>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label htmlFor="assign-driver-fee" className="block text-xs font-bold text-[#0F172A] mb-1.5">
              {t('orders.assignDriverModal.driverFeeLabel', { currency: order.currency })}
            </label>
            <div className="relative">
              <input
                id="assign-driver-fee"
                type="number"
                required
                min="1"
                value={driverFee}
                onChange={(e) => setDriverFee(Number(e.target.value))}
                className="w-full min-h-[44px] pl-16 pr-3 py-2 text-sm font-bold font-mono tabular-nums text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                dir="ltr"
              />
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs font-bold text-[#64748B]">
                {order.currency}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#64748B]">{t('orders.assignDriverModal.driverFeeNote')}</p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
            >
              {t('orders.assignDriverModal.cancel')}
            </button>
            <HamoolaButton
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isLoading}
              leftIcon={<Truck className="w-3.5 h-3.5" />}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              {t('orders.assignDriverModal.submit')}
            </HamoolaButton>
          </div>
        </form>
      </div>
    </div>
  )
}
