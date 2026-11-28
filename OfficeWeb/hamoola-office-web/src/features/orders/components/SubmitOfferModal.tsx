import React, { useState, useEffect } from 'react'
import { useI18n } from '../../../core/i18n'
import type { TransportOrder } from '../types/order.types'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { X, Send, AlertCircle } from 'lucide-react'

interface SubmitOfferModalProps {
  order: TransportOrder | null
  isOpen: boolean
  onClose: () => void
  onSubmit: (orderId: string, amount: number, notes: string) => Promise<void>
}

export const SubmitOfferModal: React.FC<SubmitOfferModalProps> = ({
  order,
  isOpen,
  onClose,
  onSubmit,
}) => {
  const { t } = useI18n()

  const defaultNotes = t('orders.submitOfferModal.defaultNotes')
  const targetPrice = order?.price || order?.priceMin || 2000000

  const [amount, setAmount] = useState<number>(targetPrice)
  const [notes, setNotes] = useState<string>(defaultNotes)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen || !order) return
    const nextTarget = order.price || order.priceMin || 2000000
    setAmount(order.submittedOffer ? order.submittedOffer.amount : nextTarget)
    setNotes(order.submittedOffer ? order.submittedOffer.notes : defaultNotes)
    setError(null)
    setIsLoading(false)
  }, [isOpen, order, defaultNotes])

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

  const diff = amount - targetPrice

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!Number.isFinite(amount) || amount <= 0) {
      setError(t('orders.submitOfferModal.invalidAmount'))
      return
    }

    setIsLoading(true)
    try {
      await onSubmit(order.id, amount, notes)
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('orders.submitOfferModal.submitFailed'))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-offer-modal-title"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-[#E2E8F0] space-y-5 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E2E8F0]">
          <div>
            <h2 id="submit-offer-modal-title" className="text-base font-bold text-[#0F172A]">
              {order.submittedOffer
                ? t('orders.submitOfferModal.editTitle')
                : t('orders.submitOfferModal.createTitle')}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 font-mono">
              {order.id} — {order.cargoType} ({order.weight})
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
          <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[#64748B] text-[11px] block">
                {t('orders.submitOfferModal.targetPriceLabel')}
              </span>
              <span className="font-bold text-[#0F172A] font-mono tabular-nums text-sm">
                {targetPrice.toLocaleString()} {order.currency}
              </span>
            </div>
            <div>
              <span className="text-[#64748B] text-[11px] block">
                {t('orders.submitOfferModal.routeLabel')}
              </span>
              <span className="font-semibold text-[#0F172A] mt-0.5 block truncate">
                {order.pickupCity} ← {order.destCity}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="offer-amount-input" className="block text-xs font-bold text-[#0F172A] mb-1.5">
              {t('orders.submitOfferModal.offerAmountLabel', { currency: order.currency })}
            </label>
            <div className="relative">
              <input
                id="offer-amount-input"
                type="number"
                required
                min="1"
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full min-h-[44px] pl-16 pr-3 py-2.5 text-base font-bold font-mono tabular-nums text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
                dir="ltr"
              />
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs font-bold text-[#64748B]">
                {order.currency}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-[#64748B]">
              {diff === 0 ? (
                <span className="text-[#059669]">{t('orders.submitOfferModal.diffExact')}</span>
              ) : diff < 0 ? (
                <span className="text-[#059669]">
                  {t('orders.submitOfferModal.diffLower', {
                    diff: Math.abs(diff).toLocaleString(),
                    currency: order.currency,
                  })}
                </span>
              ) : (
                <span className="text-[#D97706]">
                  {t('orders.submitOfferModal.diffHigher', {
                    diff: diff.toLocaleString(),
                    currency: order.currency,
                  })}
                </span>
              )}
            </p>
          </div>

          <div>
            <label htmlFor="offer-notes-input" className="block text-xs font-bold text-[#0F172A] mb-1.5">
              {t('orders.submitOfferModal.notesLabel')}
            </label>
            <textarea
              id="offer-notes-input"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-2.5 text-xs text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] leading-relaxed"
              placeholder={t('orders.submitOfferModal.notesPlaceholder')}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00]"
            >
              {t('orders.submitOfferModal.cancel')}
            </button>
            <HamoolaButton
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isLoading}
              leftIcon={<Send className="w-3.5 h-3.5" />}
              className="min-h-[44px] sm:min-h-[36px]"
            >
              {order.submittedOffer
                ? t('orders.submitOfferModal.updateSubmit')
                : t('orders.submitOfferModal.createSubmit')}
            </HamoolaButton>
          </div>
        </form>
      </div>
    </div>
  )
}
