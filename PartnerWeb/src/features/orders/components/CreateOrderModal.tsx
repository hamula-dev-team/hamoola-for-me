import React, { useState, useEffect } from 'react'
import { useI18n } from '../../../core/i18n'
import type { CreateOrderInput } from '../services/ordersService'
import { HamoolaButton } from '../../../shared/components/HamoolaButton'
import { X, Package, Truck, MapPin, Calendar, Users, FileText, AlertCircle, Save, Send } from 'lucide-react'

interface CreateOrderModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (input: CreateOrderInput) => Promise<void>
}

const getDefaultDate = () => {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  return tomorrow.toISOString().split('T')[0]
}

export const CreateOrderModal: React.FC<CreateOrderModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const { t } = useI18n()

  const cities = [
    t('orders.createModal.cities.sanaa'),
    t('orders.createModal.cities.aden'),
    t('orders.createModal.cities.hudaydah'),
    t('orders.createModal.cities.taiz'),
    t('orders.createModal.cities.ibb'),
    t('orders.createModal.cities.dhamar'),
    t('orders.createModal.cities.marib'),
    t('orders.createModal.cities.hadramout'),
    t('orders.createModal.cities.mukalla'),
    t('orders.createModal.cities.sayun'),
    t('orders.createModal.cities.saada'),
    t('orders.createModal.cities.wadiyah'),
  ]

  const vehicles = [
    t('orders.createModal.vehicles.heavyTruck'),
    t('orders.createModal.vehicles.reefer'),
    t('orders.createModal.vehicles.dyna'),
    t('orders.createModal.vehicles.mediumTruck'),
    t('orders.createModal.vehicles.tanker'),
  ]

  const bodyTypes = [
    t('orders.createModal.bodyTypes.coveredFlatbed'),
    t('orders.createModal.bodyTypes.openFlatbed'),
    t('orders.createModal.bodyTypes.closedBox'),
    t('orders.createModal.bodyTypes.highReefer'),
    t('orders.createModal.bodyTypes.certifiedTanker'),
  ]

  const [title, setTitle] = useState('')
  const [cargoType, setCargoType] = useState('')
  const [weight, setWeight] = useState<string>('20')
  const [vehicleType, setVehicleType] = useState<string>(vehicles[0])
  const [bodyType, setBodyType] = useState<string>(bodyTypes[0])
  const [pickupCity, setPickupCity] = useState<string>(cities[0])
  const [pickupAddress, setPickupAddress] = useState('')
  const [destCity, setDestCity] = useState<string>(cities[1])
  const [destinationAddress, setDestinationAddress] = useState('')
  const [loadingDate, setLoadingDate] = useState<string>(getDefaultDate())
  const [price, setPrice] = useState<string>('150000')
  const [publishTarget, setPublishTarget] = useState<'network' | 'all_qualified' | 'offices_only'>('network')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setTitle('')
    setCargoType('')
    setWeight('20')
    setVehicleType(vehicles[0])
    setBodyType(bodyTypes[0])
    setPickupCity(cities[0])
    setPickupAddress('')
    setDestCity(cities[1])
    setDestinationAddress('')
    setLoadingDate(getDefaultDate())
    setPrice('150000')
    setPublishTarget('network')
    setNotes('')
    setError(null)
    setIsSubmitting(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSubmitting, onClose])

  if (!isOpen) return null

  const currency = t('orders.service.defaultCurrency')

  const handleAction = async (asDraft: boolean) => {
    setError(null)
    const numericWeight = Number(weight)
    const numericPrice = Number(price)

    if (asDraft) {
      if (!title.trim() && !cargoType.trim()) {
        setError(t('orders.createModal.errors.missingDraftTitle'))
        return
      }
    } else {
      if (!title.trim() || !cargoType.trim() || !pickupCity || !destCity || !loadingDate) {
        setError(t('orders.createModal.errors.missingFields'))
        return
      }
      if (!Number.isFinite(numericWeight) || numericWeight <= 0) {
        setError(t('orders.createModal.errors.invalidWeight'))
        return
      }
      if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
        setError(t('orders.createModal.errors.invalidPrice'))
        return
      }
      if (pickupCity === destCity) {
        setError(t('orders.createModal.errors.sameCity'))
        return
      }
    }

    setIsSubmitting(true)
    try {
      await onSubmit({
        title: title.trim() || cargoType.trim(),
        cargoType: cargoType.trim() || title.trim(),
        weight: Number.isFinite(numericWeight) && numericWeight > 0 ? numericWeight : 0,
        vehicleType,
        bodyType,
        pickupCity,
        pickupAddress: pickupAddress.trim(),
        destCity,
        destinationAddress: destinationAddress.trim(),
        loadingDate: loadingDate || getDefaultDate(),
        price: Number.isFinite(numericPrice) && numericPrice > 0 ? numericPrice : 0,
        publishTarget,
        notes: notes.trim(),
        asDraft,
      })
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('orders.createModal.errors.submitFailed'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const inputClass =
    'w-full min-h-[44px] px-3 py-2 text-xs text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] focus:border-transparent transition-all'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-order-modal-title"
    >
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-[#E2E8F0] overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF0E6] text-[#FF6B00] flex items-center justify-center shrink-0 border border-[#FED7AA]">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="create-order-modal-title" className="text-base font-black text-[#0F172A]">
                {t('orders.createModal.title')}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">{t('orders.createModal.subtitle')}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label={t('orders.createModal.closeTitle')}
            title={t('orders.createModal.closeTitle')}
            className="min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-[#0F172A] hover:bg-[#F1F5F9] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          id="create-order-form"
          onSubmit={(e) => {
            e.preventDefault()
            handleAction(false)
          }}
          className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs text-[#0F172A]"
        >
          {error && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] flex items-center gap-2 text-xs text-[#991B1B]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Cargo & Weight */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <h3 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
              <Package className="w-4 h-4 text-[#FF6B00]" />
              <span>{t('orders.createModal.sections.cargo')}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label htmlFor="order-title" className="block text-xs font-bold text-[#334155] mb-1.5">
                  {t('orders.createModal.fields.title')}
                </label>
                <input
                  id="order-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('orders.createModal.fields.titlePlaceholder')}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="order-cargo-type" className="block text-xs font-bold text-[#334155] mb-1.5">
                  {t('orders.createModal.fields.cargoType')}
                </label>
                <input
                  id="order-cargo-type"
                  type="text"
                  value={cargoType}
                  onChange={(e) => setCargoType(e.target.value)}
                  placeholder={t('orders.createModal.fields.cargoTypePlaceholder')}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="order-weight" className="block text-xs font-bold text-[#334155] mb-1.5">
                  {t('orders.createModal.fields.weight')}
                </label>
                <div className="relative">
                  <input
                    id="order-weight"
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                    dir="ltr"
                    className={`${inputClass} pl-12 font-mono font-bold`}
                  />
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs font-bold text-[#64748B]">
                    {t('orders.createModal.fields.weightUnit')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Vehicle Specs */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <h3 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#FF6B00]" />
              <span>{t('orders.createModal.sections.vehicle')}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="order-vehicle" className="block text-xs font-bold text-[#334155] mb-1.5">
                  {t('orders.createModal.fields.vehicleType')}
                </label>
                <select
                  id="order-vehicle"
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                  className={inputClass}
                >
                  {vehicles.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="order-body" className="block text-xs font-bold text-[#334155] mb-1.5">
                  {t('orders.createModal.fields.bodyType')}
                </label>
                <select
                  id="order-body"
                  value={bodyType}
                  onChange={(e) => setBodyType(e.target.value)}
                  className={inputClass}
                >
                  {bodyTypes.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 3. Route */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <h3 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#FF6B00]" />
              <span>{t('orders.createModal.sections.route')}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="order-pickup-city" className="block text-xs font-bold text-[#334155] mb-1.5">
                  {t('orders.createModal.fields.pickupCity')}
                </label>
                <select
                  id="order-pickup-city"
                  value={pickupCity}
                  onChange={(e) => setPickupCity(e.target.value)}
                  className={inputClass}
                >
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="order-pickup-addr" className="block text-xs font-bold text-[#334155] mb-1.5">
                  {t('orders.createModal.fields.pickupAddress')}
                </label>
                <input
                  id="order-pickup-addr"
                  type="text"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder={t('orders.createModal.fields.pickupAddressPlaceholder')}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="order-dest-city" className="block text-xs font-bold text-[#334155] mb-1.5">
                  {t('orders.createModal.fields.destCity')}
                </label>
                <select
                  id="order-dest-city"
                  value={destCity}
                  onChange={(e) => setDestCity(e.target.value)}
                  className={inputClass}
                >
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="order-dest-addr" className="block text-xs font-bold text-[#334155] mb-1.5">
                  {t('orders.createModal.fields.destinationAddress')}
                </label>
                <input
                  id="order-dest-addr"
                  type="text"
                  value={destinationAddress}
                  onChange={(e) => setDestinationAddress(e.target.value)}
                  placeholder={t('orders.createModal.fields.destinationAddressPlaceholder')}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* 4. Schedule & Target Price */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <h3 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[#FF6B00]" />
              <span>{t('orders.createModal.sections.schedulePrice')}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="order-loading-date" className="block text-xs font-bold text-[#334155] mb-1.5">
                  {t('orders.createModal.fields.loadingDate')}
                </label>
                <input
                  id="order-loading-date"
                  type="date"
                  value={loadingDate}
                  onChange={(e) => setLoadingDate(e.target.value)}
                  className={inputClass}
                  dir="ltr"
                />
              </div>
              <div>
                <label htmlFor="order-price" className="block text-xs font-bold text-[#334155] mb-1.5">
                  {t('orders.createModal.fields.price', { currency })}
                </label>
                <div className="relative">
                  <input
                    id="order-price"
                    type="number"
                    min="1000"
                    step="1000"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    dir="ltr"
                    className={`${inputClass} pl-14 font-mono font-bold`}
                  />
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-xs font-bold text-[#64748B]">
                    {currency}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 5. Publish Target */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
            <h3 className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#FF6B00]" />
              <span>{t('orders.createModal.sections.publishTarget')}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label={t('orders.createModal.sections.publishTarget')}>
              {(
                [
                  {
                    value: 'network' as const,
                    title: t('orders.createModal.publishTargets.network'),
                    desc: t('orders.createModal.publishTargets.networkDesc'),
                  },
                  {
                    value: 'all_qualified' as const,
                    title: t('orders.createModal.publishTargets.allQualified'),
                    desc: t('orders.createModal.publishTargets.allQualifiedDesc'),
                  },
                  {
                    value: 'offices_only' as const,
                    title: t('orders.createModal.publishTargets.officesOnly'),
                    desc: t('orders.createModal.publishTargets.officesOnlyDesc'),
                  },
                ]
              ).map((option) => {
                const selected = publishTarget === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPublishTarget(option.value)}
                    className={`min-h-[44px] p-3 rounded-xl border text-right transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] ${
                      selected
                        ? 'bg-[#FFF7ED] border-[#FF6B00] ring-1 ring-[#FF6B00]'
                        : 'bg-white border-[#E2E8F0] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <span className="block text-xs font-bold text-[#0F172A]">{option.title}</span>
                    <span className="block text-[11px] text-[#64748B] mt-0.5 leading-snug">{option.desc}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 6. Notes */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
            <label htmlFor="order-notes" className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#FF6B00]" />
              <span>{t('orders.createModal.sections.notes')}</span>
            </label>
            <textarea
              id="order-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('orders.createModal.fields.notesPlaceholder')}
              className="w-full p-3 text-xs text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] focus:border-transparent leading-relaxed"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[44px] px-4 py-2 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] bg-white border border-[#CBD5E1] rounded-xl hover:bg-[#F1F5F9] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] transition-colors cursor-pointer"
          >
            {t('orders.createModal.actions.cancel')}
          </button>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <HamoolaButton
              type="button"
              variant="outline"
              size="md"
              disabled={isSubmitting}
              onClick={() => handleAction(true)}
              leftIcon={<Save className="w-4 h-4" />}
              className="min-h-[44px]"
            >
              {t('orders.createModal.actions.saveDraft')}
            </HamoolaButton>
            <HamoolaButton
              type="submit"
              form="create-order-form"
              variant="primary"
              size="md"
              isLoading={isSubmitting}
              leftIcon={<Send className="w-4 h-4" />}
              className="min-h-[44px]"
            >
              {t('orders.createModal.actions.publish')}
            </HamoolaButton>
          </div>
        </div>
      </div>
    </div>
  )
}
