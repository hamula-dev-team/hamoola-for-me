import {
  advanceMarketplaceTripStatus,
  awardMarketplaceOffer,
  confirmMarketplaceEscrow,
  convertWeightToKg,
  getMarketplaceLoadById,
  getShipperWalletBalance,
  listMarketplaceLoads,
  publishMarketplaceLoad,
  resolveApiMode,
  resolvePolicyForCategory,
  subscribeMarketplaceUpdates,
  topUpShipperWallet,
  upsertShipperLoadDraft,
  MARKETPLACE_STORAGE_KEY,
  type LoadRecord,
  type MarketplaceLoadDraftInput,
  type StructuredValidationError,
} from '@hamoola/web-core'
import { apiClient } from '../core/api/apiClient'

export type ShipperLoadDraftInput = MarketplaceLoadDraftInput
export { convertWeightToKg, resolvePolicyForCategory, subscribeMarketplaceUpdates }

export function validateForPublish(load: LoadRecord, canPublishEligible = true): StructuredValidationError[] {
  const errors: StructuredValidationError[] = []

  if (!canPublishEligible) {
    errors.push({
      code: 'AccountNotEligibleToPublish',
      message: 'الحساب غير مؤهل لنشر الحمولات حالياً.',
    })
  }
  if (load.hasActiveHold) {
    errors.push({
      code: load.holdReasonCode || 'LoadUnderAdminHold',
      message: 'يوجد تعليق إداري فعال على هذه الحمولة يمنع نشرها.',
    })
  }
  if (!load.title.trim()) {
    errors.push({ code: 'TitleRequired', field: 'title', message: 'يرجى إدخال عنوان الحمولة.' })
  }
  if (!load.items || load.items.length === 0) {
    errors.push({
      code: 'AtLeastOneItemRequired',
      field: 'items',
      message: 'يجب إضافة صنف صالح واحد على الأقل قبل النشر.',
    })
  }

  if (load.categoryCode === 'Other' && !load.otherCategoryDescription?.trim()) {
    errors.push({
      code: 'OtherCategoryDescriptionRequired',
      field: 'otherCategoryDescription',
      message: 'عند اختيار تصنيف أخرى، يجب ذكر نوع الحمولة في الوصف المخصص.',
    })
  }

  if (load.weightPolicy === 'ItemizedWeightRequired') {
    const missingItemWeight = load.items.some((it) => !it.itemTotalWeightKg || it.itemTotalWeightKg <= 0)
    if (load.items.length > 0 && missingItemWeight) {
      errors.push({
        code: 'ItemWeightsRequired',
        field: 'items',
        message: 'سياسة هذا التصنيف تتطلب إدخال الوزن الإجمالي (> 0) لكل صنف.',
      })
    }
  } else if (!load.estimatedTotalWeightKg || load.estimatedTotalWeightKg <= 0) {
    errors.push({
      code: 'EstimatedTotalWeightRequired',
      field: 'estimatedTotalWeightKg',
      message: 'يرجى إدخال الوزن التقديري الإجمالي للحمولة (> 0).',
    })
  }

  if (!load.pickup.cityName?.trim() || !load.pickup.addressLine?.trim()) {
    errors.push({ code: 'PickupLocationRequired', field: 'pickup', message: 'يرجى استكمال مدينة وعنوان التحميل.' })
  }
  if (!load.pickup.contactName?.trim() || !load.pickup.contactPhone?.trim()) {
    errors.push({ code: 'PickupContactRequired', field: 'pickupContact', message: 'يرجى إدخال اسم ورقم تواصل المرسل عند التحميل.' })
  }
  if (!load.dropoff.cityName?.trim() || !load.dropoff.addressLine?.trim()) {
    errors.push({ code: 'DropoffLocationRequired', field: 'dropoff', message: 'يرجى استكمال مدينة وعنوان التسليم.' })
  }
  if (!load.dropoff.contactName?.trim() || !load.dropoff.contactPhone?.trim()) {
    errors.push({ code: 'DropoffContactRequired', field: 'dropoffContact', message: 'يرجى إدخال اسم ورقم تواصل المستلم عند التسليم.' })
  }
  if (load.pricingMode === 'FixedPriceInstantBook' && (!load.fixedPriceSar || load.fixedPriceSar <= 0)) {
    errors.push({ code: 'FixedPriceRequired', field: 'fixedPriceSar', message: 'يجب تحديد سعر الحجز الفوري (> 0).' })
  }

  return errors
}

const apiMode = resolveApiMode(import.meta.env.VITE_API_MODE)

export const shipperLoadsService = {
  getWalletBalance(): number {
    return getShipperWalletBalance()
  },

  topUpWallet(amountYer: number): number {
    return topUpShipperWallet(amountYer)
  },

  async listLoads(): Promise<LoadRecord[]> {
    if (apiMode === 'live') {
      return apiClient.get<LoadRecord[]>('/api/loads')
    }
    return listMarketplaceLoads().filter((l) => l.originKind === 'ShipperLoad')
  },

  async getLoadById(id: string): Promise<LoadRecord | null> {
    if (apiMode === 'live') {
      return apiClient.get<LoadRecord>(`/api/loads/${id}`)
    }
    return getMarketplaceLoadById(id)
  },

  async saveDraft(
    input: ShipperLoadDraftInput,
    ownerAccountId: string,
    actorUserId: string,
    canCustomizeAudience: boolean
  ): Promise<LoadRecord> {
    if (apiMode === 'live') {
      return input.id
        ? apiClient.put<LoadRecord>(`/api/loads/${input.id}`, input)
        : apiClient.post<LoadRecord>('/api/loads', input)
    }
    return upsertShipperLoadDraft(
      {
        ...input,
        targetAudience: canCustomizeAudience ? input.targetAudience : 'AllProviders',
      },
      ownerAccountId,
      actorUserId
    )
  },

  async publishLoad(loadId: string): Promise<{ load: LoadRecord; errors: StructuredValidationError[] }> {
    if (apiMode === 'live') {
      const load = await apiClient.post<LoadRecord>(`/api/loads/${loadId}/publish`, {})
      return { load, errors: [] }
    }
    const current = getMarketplaceLoadById(loadId)
    if (!current) throw new Error('الحمولة غير موجودة.')

    const errors = validateForPublish(current, true)
    if (errors.length > 0) {
      return { load: current, errors }
    }
    const published = publishMarketplaceLoad(loadId)
    return { load: published, errors: [] }
  },

  async deleteDraft(loadId: string): Promise<void> {
    if (apiMode === 'live') {
      await apiClient.delete(`/api/loads/${loadId}`)
      return
    }
    const remaining = listMarketplaceLoads().filter((l) => !(l.id === loadId && l.status === 'Draft'))
    localStorage.setItem(MARKETPLACE_STORAGE_KEY, JSON.stringify(remaining))
    window.dispatchEvent(new CustomEvent('hamoola:marketplace:updated'))
  },

  async acceptOffer(loadId: string, offerId: string): Promise<LoadRecord> {
    if (apiMode === 'live') {
      return apiClient.post<LoadRecord>(`/api/loads/${loadId}/offers/${offerId}/accept`, {})
    }
    return awardMarketplaceOffer(loadId, offerId)
  },

  async confirmEscrow(loadId: string): Promise<LoadRecord> {
    if (apiMode === 'live') {
      return apiClient.post<LoadRecord>(`/api/loads/${loadId}/escrow/confirm`, {})
    }
    return confirmMarketplaceEscrow(loadId)
  },

  async confirmDelivery(loadId: string): Promise<LoadRecord> {
    if (apiMode === 'live') {
      return apiClient.post<LoadRecord>(`/api/loads/${loadId}/delivery/confirm`, {})
    }
    return advanceMarketplaceTripStatus(loadId, 'Completed')
  },

  async submitFinalRating(loadId: string): Promise<LoadRecord> {
    if (apiMode === 'live') {
      return apiClient.post<LoadRecord>(`/api/loads/${loadId}/ratings`, {})
    }
    const updated = advanceMarketplaceTripStatus(loadId, 'Closed')
    const loads = listMarketplaceLoads().map((l) =>
      l.id === loadId ? { ...updated, ratingSubmitted: true } : l
    )
    localStorage.setItem(MARKETPLACE_STORAGE_KEY, JSON.stringify(loads))
    window.dispatchEvent(new CustomEvent('hamoola:marketplace:updated'))
    return { ...updated, ratingSubmitted: true }
  },
}
