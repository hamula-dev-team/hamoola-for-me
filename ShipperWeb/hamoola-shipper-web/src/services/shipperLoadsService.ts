import {
  DEFAULT_CARGO_CATEGORY_CATALOG,
  resolveApiMode,
  type LoadItem,
  type LoadRecord,
  type PricingMode,
  type StructuredValidationError,
  type TargetAudience,
  type WeightPolicy,
  type WeightUnit,
} from '@hamoola/web-core'
import { apiClient } from '../core/api/apiClient'

const STORAGE_KEY = 'hamoola_shipper_loads_v1'
const WALLET_BALANCE_KEY = 'hamoola_shipper_wallet_v1'

export interface ShipperLoadDraftInput {
  id?: string
  title: string
  categoryCode: string
  otherCategoryDescription?: string | null
  estimatedInputWeightValue?: number | null
  estimatedInputWeightUnit?: WeightUnit | null
  items: LoadItem[]
  pickupCityId: string
  pickupCityName: string
  pickupAddressLine: string
  pickupContactName: string
  pickupContactPhone: string
  dropoffCityId: string
  dropoffCityName: string
  dropoffAddressLine: string
  dropoffContactName: string
  dropoffContactPhone: string
  preferredTruckType?: string | null
  allowCarrierTruckSuggestion: boolean
  pickupWindowStartUtc?: string | null
  biddingDeadlineUtc?: string | null
  pricingMode: PricingMode
  fixedPriceSar?: number | null
  indicativeBudgetSar?: number | null
  targetAudience: TargetAudience
}

export function convertWeightToKg(value: number, unit: WeightUnit): number {
  const factor = unit === 'Ton' ? 1000 : 1
  return Math.round(value * factor * 100) / 100
}

export function resolvePolicyForCategory(categoryCode: string): WeightPolicy {
  const found = DEFAULT_CARGO_CATEGORY_CATALOG.find((c) => c.code === categoryCode)
  return found?.weightPolicy ?? 'ItemizedWeightRequired'
}

function seedInitialLoads(): LoadRecord[] {
  const now = new Date()
  const plusHours = (h: number) => new Date(now.getTime() + h * 3600_000).toISOString()
  const minusHours = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString()

  return [
    {
      id: 'ld-1001',
      code: 'HML-2026-1001',
      ownerAccountId: 'acc-shipper-002',
      actorUserId: 'usr-shipper-002',
      originKind: 'ShipperLoad',
      title: 'شحنة مواد غذائية مبردة — الرياض إلى جدة',
      categoryCode: 'FoodAndConsumables',
      weightPolicy: 'ItemizedWeightRequired',
      totalWeightKg: 14500,
      isWeightComplete: true,
      items: [
        {
          id: 'itm-1',
          name: 'معلبات غذائية مغلفة (طبليات)',
          quantity: 18,
          quantityUnit: 'طبلية',
          inputWeightValue: 10.5,
          inputWeightUnit: 'Ton',
          itemTotalWeightKg: 10500,
        },
        {
          id: 'itm-2',
          name: 'عصائر معبأة',
          quantity: 400,
          quantityUnit: 'كرتون',
          inputWeightValue: 4000,
          inputWeightUnit: 'KG',
          itemTotalWeightKg: 4000,
        },
      ],
      pickup: {
        cityId: 'riyadh',
        cityName: 'الرياض',
        addressLine: 'المدينة الصناعية الثانية — مستودع رقم 14',
        contactName: 'أحمد العتيبي',
        contactPhone: '+966501234567',
      },
      dropoff: {
        cityId: 'jeddah',
        cityName: 'جدة',
        addressLine: 'حي الخمرة — مركز التوزيع اللوجستي',
        contactName: 'خالد الغامدي',
        contactPhone: '+966559876543',
      },
      preferredTruckType: 'تريلا مبردة',
      allowCarrierTruckSuggestion: false,
      pickupWindowStartUtc: plusHours(18),
      biddingDeadlineUtc: plusHours(10),
      pricingMode: 'OpenBidding',
      indicativeBudgetSar: 4800,
      targetAudience: 'AllProviders',
      status: 'Published',
      syncState: 'Synced',
      activeCycleNumber: 1,
      activeCycleId: 'cyc-1001-1',
      activeCycleStatus: 'Active',
      offers: [
        {
          id: 'off-201',
          loadId: 'ld-1001',
          cycleId: 'cyc-1001-1',
          providerAccountId: 'acc-partner-001',
          providerDisplayName: 'شركة روافد النقل الموحد',
          providerType: 'TransportPartner',
          priceSar: 4650,
          commissionRatePercent: 0,
          commissionAmountSar: 0,
          netPayoutSar: 4650,
          proposedTruckType: 'تريلا مبردة 2025',
          notes: 'جاهز للتحميل الساعة 08:00 صباحاً مع تتبع حراري مستمر.',
          status: 'Pending',
          version: 2,
          isModified: true,
          revisions: [
            {
              revisionNumber: 1,
              priceSar: 4900,
              notes: 'عرض مبدئي',
              revisedAtUtc: minusHours(4),
            },
            {
              revisionNumber: 2,
              priceSar: 4650,
              notes: 'تخفيض السعر لسرعة الترسية',
              changeReason: 'مواءمة الميزانية الاسترشادية',
              revisedAtUtc: minusHours(1),
            },
          ],
          submittedAtUtc: minusHours(4),
        },
        {
          id: 'off-202',
          loadId: 'ld-1001',
          cycleId: 'cyc-1001-1',
          providerAccountId: 'acc-driver-001',
          providerDisplayName: 'سعد القحطاني (سائق مستقل)',
          providerType: 'IndependentDriver',
          priceSar: 4750,
          commissionRatePercent: 0,
          commissionAmountSar: 0,
          netPayoutSar: 4750,
          notes: 'شاحنة مبردة جاهزة في الرياض.',
          status: 'Pending',
          version: 1,
          isModified: false,
          revisions: [
            {
              revisionNumber: 1,
              priceSar: 4750,
              revisedAtUtc: minusHours(2),
            },
          ],
          submittedAtUtc: minusHours(2),
        },
      ],
      createdAtUtc: minusHours(6),
      updatedAtUtc: minusHours(1),
    },
    {
      id: 'ld-1002',
      code: 'HML-2026-1002',
      ownerAccountId: 'acc-shipper-002',
      actorUserId: 'usr-shipper-002',
      originKind: 'ShipperLoad',
      title: 'مواد بناء (حديد تسليح وإسمنت) — الدمام إلى الرياض',
      categoryCode: 'ConstructionMaterials',
      weightPolicy: 'ItemizedWeightRequired',
      totalWeightKg: 24000,
      isWeightComplete: true,
      items: [
        {
          id: 'itm-3',
          name: 'حديد تسليح 16 ملم',
          quantity: 24,
          quantityUnit: 'حزمة',
          inputWeightValue: 24,
          inputWeightUnit: 'Ton',
          itemTotalWeightKg: 24000,
        },
      ],
      pickup: {
        cityId: 'dammam',
        cityName: 'الدمام',
        addressLine: 'المدينة الصناعية الأولى',
        contactName: 'ماجد الدوسري',
        contactPhone: '+966504441122',
      },
      dropoff: {
        cityId: 'riyadh',
        cityName: 'الرياض',
        addressLine: 'شمال الرياض — مشروع النرجس',
        contactName: 'سالم الحربي',
        contactPhone: '+966551119988',
      },
      preferredTruckType: 'تريلا سطحة',
      allowCarrierTruckSuggestion: false,
      pickupWindowStartUtc: plusHours(6),
      pricingMode: 'FixedPriceInstantBook',
      fixedPriceSar: 3200,
      targetAudience: 'TransportPartnersOnly',
      status: 'Awarded',
      syncState: 'Synced',
      activeCycleNumber: 1,
      activeCycleId: 'cyc-1002-1',
      activeCycleStatus: 'Awarded',
      awardedProviderName: 'مكتب النخبة للخدمات اللوجستية',
      escrow: {
        status: 'PendingConfirmation',
        ownerAccountId: 'acc-shipper-002',
        grossAmountSar: 3200,
        commissionAmountSar: 0,
        netPayoutSar: 3200,
        availableWalletBalanceSar: 15000,
        deadlineAtUtc: plusHours(2),
      },
      offers: [],
      createdAtUtc: minusHours(12),
      updatedAtUtc: minusHours(1),
    },
    {
      id: 'ld-1003',
      code: 'HML-2026-1003',
      ownerAccountId: 'acc-shipper-002',
      actorUserId: 'usr-shipper-002',
      originKind: 'ShipperLoad',
      title: 'أثاث مكتبي وتجهيزات فرع — الرياض إلى القصيم',
      categoryCode: 'FurnitureAndOffice',
      weightPolicy: 'EstimatedTotalWeightAllowed',
      estimatedInputWeightValue: 3.5,
      estimatedInputWeightUnit: 'Ton',
      estimatedTotalWeightKg: 3500,
      totalWeightKg: 3500,
      isWeightComplete: true,
      items: [
        {
          id: 'itm-4',
          name: 'مكاتب وكراسي مكتبية مغلفة',
          quantity: 32,
          quantityUnit: 'قطعة',
        },
      ],
      pickup: {
        cityId: 'riyadh',
        cityName: 'الرياض',
        addressLine: 'حي العليا — شارع التحلية',
        contactName: 'ناصر الشهري',
        contactPhone: '+966509998877',
      },
      dropoff: {
        cityId: 'qassim',
        cityName: 'بريدة',
        addressLine: 'طريق الملك فهد التجاري',
        contactName: 'فهد المطيري',
        contactPhone: '+966541234321',
      },
      preferredTruckType: 'دينا مغلقة',
      allowCarrierTruckSuggestion: true,
      pricingMode: 'OpenBidding',
      indicativeBudgetSar: 1850,
      targetAudience: 'AllProviders',
      status: 'InTransit',
      syncState: 'Synced',
      activeCycleNumber: 1,
      activeCycleStatus: 'Awarded',
      awardedProviderName: 'شركة روافد النقل الموحد',
      assignedDriverName: 'محمد عبدالله (سائق أسطول)',
      assignedVehiclePlate: 'أ ب ج 4821',
      escrow: {
        status: 'Reserved',
        ownerAccountId: 'acc-shipper-002',
        grossAmountSar: 1800,
        commissionAmountSar: 0,
        netPayoutSar: 1800,
        availableWalletBalanceSar: 15000,
        ledgerReferenceId: 'LDG-99201',
      },
      offers: [],
      createdAtUtc: minusHours(30),
      updatedAtUtc: minusHours(2),
    },
    {
      id: 'ld-1004',
      code: 'HML-2026-1004',
      ownerAccountId: 'acc-shipper-002',
      actorUserId: 'usr-shipper-002',
      originKind: 'ShipperLoad',
      title: 'بضائع تجارية عامة — جدة إلى مكة المكرمة',
      categoryCode: 'GeneralCommercialGoods',
      weightPolicy: 'ItemizedWeightRequired',
      totalWeightKg: 6200,
      isWeightComplete: true,
      items: [
        {
          id: 'itm-5',
          name: 'كراتين أجهزة منزلية',
          quantity: 120,
          quantityUnit: 'كرتون',
          inputWeightValue: 6200,
          inputWeightUnit: 'KG',
          itemTotalWeightKg: 6200,
        },
      ],
      pickup: {
        cityId: 'jeddah',
        cityName: 'جدة',
        addressLine: 'ميناء جدة الإسلامي — بوابة 4',
        contactName: 'طارق الزهراني',
        contactPhone: '+966507776655',
      },
      dropoff: {
        cityId: 'makkah',
        cityName: 'مكة المكرمة',
        addressLine: 'حي العزيزية — مستودع النور',
        contactName: 'ياسر القرشي',
        contactPhone: '+966506665544',
      },
      preferredTruckType: 'لوري مغلق',
      allowCarrierTruckSuggestion: false,
      pricingMode: 'FixedPriceInstantBook',
      fixedPriceSar: 1400,
      targetAudience: 'AllProviders',
      status: 'DeliveredPendingConfirmation',
      syncState: 'Synced',
      activeCycleNumber: 1,
      activeCycleStatus: 'Awarded',
      awardedProviderName: 'سعد القحطاني (سائق مستقل)',
      assignedDriverName: 'سعد القحطاني',
      assignedVehiclePlate: 'ح م ل 7710',
      escrow: {
        status: 'Reserved',
        ownerAccountId: 'acc-shipper-002',
        grossAmountSar: 1400,
        commissionAmountSar: 0,
        netPayoutSar: 1400,
        availableWalletBalanceSar: 15000,
        ledgerReferenceId: 'LDG-99180',
      },
      offers: [],
      createdAtUtc: minusHours(48),
      updatedAtUtc: minusHours(1),
    },
    {
      id: 'ld-1005',
      code: 'HML-2026-1005',
      ownerAccountId: 'acc-shipper-002',
      actorUserId: 'usr-shipper-002',
      originKind: 'ShipperLoad',
      title: 'مسودة شحنة معدات زراعية (قيد الإعداد)',
      categoryCode: 'HeavyEquipment',
      weightPolicy: 'ItemizedWeightRequired',
      totalWeightKg: 0,
      isWeightComplete: false,
      items: [],
      pickup: {
        cityId: 'riyadh',
        cityName: 'الرياض',
        addressLine: '',
        contactName: '',
        contactPhone: '',
      },
      dropoff: {
        cityId: 'hail',
        cityName: 'حائل',
        addressLine: '',
        contactName: '',
        contactPhone: '',
      },
      allowCarrierTruckSuggestion: true,
      pricingMode: 'OpenBidding',
      targetAudience: 'AllProviders',
      status: 'Draft',
      syncState: 'LocalDraftOnly',
      activeCycleNumber: 0,
      offers: [],
      createdAtUtc: minusHours(3),
      updatedAtUtc: minusHours(3),
    },
  ]
}

function readLocalLoads(): LoadRecord[] {
  if (typeof window === 'undefined') return seedInitialLoads()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const seeded = seedInitialLoads()
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded))
      return seeded
    }
    return JSON.parse(raw) as LoadRecord[]
  } catch {
    return seedInitialLoads()
  }
}

function writeLocalLoads(loads: LoadRecord[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(loads))
}

function readWalletBalance(): number {
  if (typeof window === 'undefined') return 15000
  const raw = window.localStorage.getItem(WALLET_BALANCE_KEY)
  const parsed = raw ? Number(raw) : NaN
  if (!Number.isFinite(parsed)) {
    window.localStorage.setItem(WALLET_BALANCE_KEY, '15000')
    return 15000
  }
  return parsed
}

function writeWalletBalance(amount: number): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(WALLET_BALANCE_KEY, String(amount))
}

export function validateForPublish(
  load: LoadRecord,
  isAccountEligible: boolean = true
): StructuredValidationError[] {
  const errors: StructuredValidationError[] = []

  if (!isAccountEligible) {
    errors.push({
      code: 'AccountNotEligibleToPublish',
      message: 'حسابك غير مؤهل للنشر حالياً وفق حالة التحقق في نظام الحسابات.',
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
    return readWalletBalance()
  },

  async listLoads(): Promise<LoadRecord[]> {
    if (apiMode === 'live') {
      return apiClient.get<LoadRecord[]>('/api/loads')
    }
    return readLocalLoads()
  },

  async getLoadById(id: string): Promise<LoadRecord | null> {
    if (apiMode === 'live') {
      return apiClient.get<LoadRecord>(`/api/loads/${id}`)
    }
    return readLocalLoads().find((l) => l.id === id) ?? null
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

    const weightPolicy = resolvePolicyForCategory(input.categoryCode)
    const normalizedItems: LoadItem[] = input.items.map((it) => {
      const val = it.inputWeightValue ?? null
      const unit = it.inputWeightUnit ?? 'KG'
      return {
        ...it,
        itemTotalWeightKg: val && val > 0 ? convertWeightToKg(val, unit) : null,
      }
    })

    // Enforce DEC-BE-001 bidirectional policy rule
    let estimatedTotalWeightKg: number | null = null
    let estimatedInputWeightValue = input.estimatedInputWeightValue ?? null
    let estimatedInputWeightUnit = input.estimatedInputWeightUnit ?? null

    if (weightPolicy === 'ItemizedWeightRequired') {
      estimatedTotalWeightKg = null
      estimatedInputWeightValue = null
      estimatedInputWeightUnit = null
    } else if (estimatedInputWeightValue && estimatedInputWeightValue > 0) {
      estimatedTotalWeightKg = convertWeightToKg(
        estimatedInputWeightValue,
        estimatedInputWeightUnit || 'Ton'
      )
    }

    const itemizedSum = normalizedItems.reduce((acc, it) => acc + (it.itemTotalWeightKg || 0), 0)
    const totalWeightKg =
      weightPolicy === 'ItemizedWeightRequired' ? itemizedSum : estimatedTotalWeightKg || 0
    const isWeightComplete =
      weightPolicy === 'ItemizedWeightRequired'
        ? normalizedItems.length > 0 && normalizedItems.every((i) => (i.itemTotalWeightKg || 0) > 0)
        : (estimatedTotalWeightKg || 0) > 0

    const loads = readLocalLoads()
    const existingIdx = input.id ? loads.findIndex((l) => l.id === input.id) : -1
    const nowIso = new Date().toISOString()

    const record: LoadRecord = {
      id: existingIdx >= 0 ? loads[existingIdx].id : `ld-${Date.now()}`,
      code: existingIdx >= 0 ? loads[existingIdx].code : `HML-2026-${Math.floor(1100 + Math.random() * 8800)}`,
      ownerAccountId,
      actorUserId,
      originKind: 'ShipperLoad',
      title: input.title,
      categoryCode: input.categoryCode,
      otherCategoryDescription: input.categoryCode === 'Other' ? input.otherCategoryDescription : null,
      weightPolicy,
      estimatedInputWeightValue,
      estimatedInputWeightUnit,
      estimatedTotalWeightKg,
      totalWeightKg,
      isWeightComplete,
      items: normalizedItems,
      pickup: {
        cityId: input.pickupCityId || input.pickupCityName,
        cityName: input.pickupCityName,
        addressLine: input.pickupAddressLine,
        contactName: input.pickupContactName,
        contactPhone: input.pickupContactPhone,
      },
      dropoff: {
        cityId: input.dropoffCityId || input.dropoffCityName,
        cityName: input.dropoffCityName,
        addressLine: input.dropoffAddressLine,
        contactName: input.dropoffContactName,
        contactPhone: input.dropoffContactPhone,
      },
      preferredTruckType: input.preferredTruckType,
      allowCarrierTruckSuggestion: input.allowCarrierTruckSuggestion,
      pickupWindowStartUtc: input.pickupWindowStartUtc,
      biddingDeadlineUtc: input.biddingDeadlineUtc,
      pricingMode: input.pricingMode,
      fixedPriceSar: input.pricingMode === 'FixedPriceInstantBook' ? input.fixedPriceSar : null,
      indicativeBudgetSar: input.pricingMode === 'OpenBidding' ? input.indicativeBudgetSar : null,
      targetAudience: canCustomizeAudience ? input.targetAudience : 'AllProviders',
      status: existingIdx >= 0 ? loads[existingIdx].status : 'Draft',
      syncState: 'Synced',
      activeCycleNumber: existingIdx >= 0 ? loads[existingIdx].activeCycleNumber : 0,
      offers: existingIdx >= 0 ? loads[existingIdx].offers : [],
      createdAtUtc: existingIdx >= 0 ? loads[existingIdx].createdAtUtc : nowIso,
      updatedAtUtc: nowIso,
    }

    if (existingIdx >= 0) {
      loads[existingIdx] = record
    } else {
      loads.unshift(record)
    }
    writeLocalLoads(loads)
    return record
  },

  async publishLoad(loadId: string): Promise<{ load: LoadRecord; errors: StructuredValidationError[] }> {
    if (apiMode === 'live') {
      const load = await apiClient.post<LoadRecord>(`/api/loads/${loadId}/publish`, {})
      return { load, errors: [] }
    }
    const loads = readLocalLoads()
    const idx = loads.findIndex((l) => l.id === loadId)
    if (idx < 0) throw new Error('الحمولة غير موجودة.')

    const errors = validateForPublish(loads[idx], true)
    if (errors.length > 0) {
      return { load: loads[idx], errors }
    }

    const nextCycle = loads[idx].activeCycleNumber + 1
    loads[idx] = {
      ...loads[idx],
      status: 'Published',
      activeCycleNumber: nextCycle,
      activeCycleId: `cyc-${loads[idx].id}-${nextCycle}`,
      activeCycleStatus: 'Active',
      updatedAtUtc: new Date().toISOString(),
    }
    writeLocalLoads(loads)
    return { load: loads[idx], errors: [] }
  },

  async deleteDraft(loadId: string): Promise<void> {
    if (apiMode === 'live') {
      await apiClient.delete(`/api/loads/${loadId}`)
      return
    }
    const loads = readLocalLoads().filter((l) => !(l.id === loadId && l.status === 'Draft'))
    writeLocalLoads(loads)
  },

  async acceptOffer(loadId: string, offerId: string): Promise<LoadRecord> {
    if (apiMode === 'live') {
      return apiClient.post<LoadRecord>(`/api/loads/${loadId}/offers/${offerId}/accept`, {})
    }
    const loads = readLocalLoads()
    const idx = loads.findIndex((l) => l.id === loadId)
    if (idx < 0) throw new Error('الحمولة غير موجودة.')
    const targetOffer = loads[idx].offers.find((o) => o.id === offerId)
    if (!targetOffer) throw new Error('العرض غير موجود.')

    const balance = readWalletBalance()
    loads[idx] = {
      ...loads[idx],
      status: 'Awarded',
      activeCycleStatus: 'Awarded',
      awardedProviderName: targetOffer.providerDisplayName,
      offers: loads[idx].offers.map((o) => ({
        ...o,
        status: o.id === offerId ? 'Accepted' : o.status === 'Pending' ? 'Rejected' : o.status,
      })),
      escrow: {
        status: 'PendingConfirmation',
        ownerAccountId: loads[idx].ownerAccountId,
        grossAmountSar: targetOffer.priceSar,
        commissionAmountSar: targetOffer.commissionAmountSar,
        netPayoutSar: targetOffer.netPayoutSar,
        availableWalletBalanceSar: balance,
        deadlineAtUtc: new Date(Date.now() + 2 * 3600_000).toISOString(),
      },
      updatedAtUtc: new Date().toISOString(),
    }
    writeLocalLoads(loads)
    return loads[idx]
  },

  async confirmEscrow(loadId: string): Promise<LoadRecord> {
    if (apiMode === 'live') {
      return apiClient.post<LoadRecord>(`/api/loads/${loadId}/escrow/confirm`, {})
    }
    const loads = readLocalLoads()
    const idx = loads.findIndex((l) => l.id === loadId)
    if (idx < 0 || !loads[idx].escrow) throw new Error('بيانات الضمان غير موجودة.')

    const amount = loads[idx].escrow!.grossAmountSar
    const balance = readWalletBalance()
    if (balance < amount) {
      throw new Error('الرصيد المتاح غير كافٍ لحجز كامل مبلغ الضمان. يرجى تغذية المحفظة ثم إعادة التأكيد.')
    }

    const nextBalance = balance - amount
    writeWalletBalance(nextBalance)

    loads[idx] = {
      ...loads[idx],
      status: 'Assigned',
      escrow: {
        ...loads[idx].escrow!,
        status: 'Reserved',
        availableWalletBalanceSar: nextBalance,
        ledgerReferenceId: `LDG-${Math.floor(10000 + Math.random() * 89999)}`,
      },
      updatedAtUtc: new Date().toISOString(),
    }
    writeLocalLoads(loads)
    return loads[idx]
  },

  async confirmDelivery(loadId: string): Promise<LoadRecord> {
    if (apiMode === 'live') {
      return apiClient.post<LoadRecord>(`/api/loads/${loadId}/delivery/confirm`, {})
    }
    const loads = readLocalLoads()
    const idx = loads.findIndex((l) => l.id === loadId)
    if (idx < 0) throw new Error('الحمولة غير موجودة.')

    loads[idx] = {
      ...loads[idx],
      status: 'Completed',
      escrow: loads[idx].escrow
        ? { ...loads[idx].escrow!, status: 'Released' }
        : undefined,
      updatedAtUtc: new Date().toISOString(),
    }
    writeLocalLoads(loads)
    return loads[idx]
  },

  async submitFinalRating(loadId: string): Promise<LoadRecord> {
    if (apiMode === 'live') {
      return apiClient.post<LoadRecord>(`/api/loads/${loadId}/ratings`, {})
    }
    const loads = readLocalLoads()
    const idx = loads.findIndex((l) => l.id === loadId)
    if (idx < 0) throw new Error('الحمولة غير موجودة.')
    loads[idx] = {
      ...loads[idx],
      ratingSubmitted: true,
      status: 'Closed',
      updatedAtUtc: new Date().toISOString(),
    }
    writeLocalLoads(loads)
    return loads[idx]
  },
}
