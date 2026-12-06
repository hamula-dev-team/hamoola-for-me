import { DEFAULT_CARGO_CATEGORY_CATALOG, type LoadItem, type LoadOffer, type LoadRecord, type LoadStatus, type PricingMode, type TargetAudience, type WeightPolicy, type WeightUnit } from '../types/loads'
import { findYemeniCity } from '../data/yemeniCities'

export const MARKETPLACE_STORAGE_KEY = 'hamoola_web_marketplace_v1'
export const SHIPPER_WALLET_STORAGE_KEY = 'hamoola_web_shipper_wallet_v1'
export const PARTNER_WALLET_STORAGE_KEY = 'hamoola_web_partner_wallet_v1'
export const MARKETPLACE_EVENT_NAME = 'hamoola:marketplace:updated'

export interface MarketplaceLoadDraftInput {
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

export interface SubmitPartnerOfferInput {
  providerAccountId: string
  providerDisplayName: string
  providerType: 'TransportPartner'
  priceYer: number
  proposedTruckType?: string | null
  notes?: string | null
}

function getStorage(): Storage | undefined {
  return typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined
}

function dispatchMarketplaceUpdated(): void {
  if (typeof globalThis !== 'undefined' && 'window' in globalThis && globalThis.window?.dispatchEvent) {
    globalThis.window.dispatchEvent(new CustomEvent(MARKETPLACE_EVENT_NAME))
  }
}

export function convertWeightToKg(value: number, unit: WeightUnit): number {
  const factor = unit === 'Ton' ? 1000 : 1
  return Math.round(value * factor * 100) / 100
}

export function resolvePolicyForCategory(categoryCode: string): WeightPolicy {
  const found = DEFAULT_CARGO_CATEGORY_CATALOG.find((c) => c.code === categoryCode)
  return found?.weightPolicy ?? 'ItemizedWeightRequired'
}

function seedInitialMarketplaceLoads(): LoadRecord[] {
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
      title: 'شحنة مواد غذائية جافة — الحديدة إلى صنعاء',
      categoryCode: 'FoodAndConsumables',
      weightPolicy: 'ItemizedWeightRequired',
      totalWeightKg: 24000,
      isWeightComplete: true,
      items: [
        {
          id: 'itm-1',
          name: 'أكياس دقيق وحبوب مغلفة (طبليات)',
          quantity: 48,
          quantityUnit: 'طبلية',
          inputWeightValue: 20,
          inputWeightUnit: 'Ton',
          itemTotalWeightKg: 20000,
        },
        {
          id: 'itm-2',
          name: 'زيت نباتي ومعلبات',
          quantity: 400,
          quantityUnit: 'كرتون',
          inputWeightValue: 4000,
          inputWeightUnit: 'KG',
          itemTotalWeightKg: 4000,
        },
      ],
      pickup: {
        cityId: 'hodeidah',
        cityName: 'الحديدة',
        addressLine: 'صوامع الميناء — رصيف الشحن رقم 3',
        contactName: 'أحمد قاسم الحوثي',
        contactPhone: '+967771234567',
      },
      dropoff: {
        cityId: 'sanaa',
        cityName: 'صنعاء',
        addressLine: 'شارع الستين الجنوبي — مستودعات الأمانة',
        contactName: 'خالد يحيى المطري',
        contactPhone: '+967779876543',
      },
      preferredTruckType: 'قاطرة كبيرة (سطحة)',
      allowCarrierTruckSuggestion: true,
      pickupWindowStartUtc: plusHours(18),
      biddingDeadlineUtc: plusHours(10),
      pricingMode: 'OpenBidding',
      indicativeBudgetSar: 2100000,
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
          providerDisplayName: 'شركة روافد اليمن للنقل الموحد',
          providerType: 'TransportPartner',
          priceSar: 1980000,
          commissionRatePercent: 5,
          commissionAmountSar: 99000,
          netPayoutSar: 1881000,
          proposedTruckType: 'قاطرة كبيرة (سطحة مع طربال)',
          notes: 'جاهزون للتحميل فجر الغد من صوامع الحديدة مع تتبع مباشر.',
          status: 'Pending',
          version: 2,
          isModified: true,
          revisions: [
            {
              revisionNumber: 1,
              priceSar: 2150000,
              proposedTruckType: 'قاطرة كبيرة (سطحة)',
              notes: 'عرض مبدئي',
              revisedAtUtc: minusHours(4),
            },
            {
              revisionNumber: 2,
              priceSar: 1980000,
              proposedTruckType: 'قاطرة كبيرة (سطحة مع طربال)',
              notes: 'تم تخفيض السعر لتوفر شاحنة عائدة',
              changeReason: 'مواءمة الميزانية',
              revisedAtUtc: minusHours(1),
            },
          ],
          submittedAtUtc: minusHours(1),
        },
        {
          id: 'off-202',
          loadId: 'ld-1001',
          cycleId: 'cyc-1001-1',
          providerAccountId: 'acc-partner-002',
          providerDisplayName: 'مكتب النخبة للخدمات اللوجستية (الحديدة)',
          providerType: 'TransportPartner',
          priceSar: 2050000,
          commissionRatePercent: 5,
          commissionAmountSar: 102500,
          netPayoutSar: 1947500,
          proposedTruckType: 'قاطرة 40 قدم',
          notes: 'أسطول مجهز وطربال مقاوم للأمطار.',
          status: 'Pending',
          version: 1,
          isModified: false,
          revisions: [],
          submittedAtUtc: minusHours(2),
        },
      ],
      createdAtUtc: minusHours(8),
      updatedAtUtc: minusHours(1),
    },
    {
      id: 'ld-1002',
      code: 'HML-2026-1002',
      ownerAccountId: 'acc-shipper-001',
      actorUserId: 'usr-shipper-001',
      originKind: 'ShipperLoad',
      title: 'ألبان ومنتجات غذائية مبردة — صنعاء إلى عدن',
      categoryCode: 'FoodAndConsumables',
      weightPolicy: 'ItemizedWeightRequired',
      totalWeightKg: 18500,
      isWeightComplete: true,
      items: [
        {
          id: 'itm-3',
          name: 'منتجات ألبان مبردة (+4°)',
          quantity: 620,
          quantityUnit: 'صندوق معزول',
          inputWeightValue: 18.5,
          inputWeightUnit: 'Ton',
          itemTotalWeightKg: 18500,
        },
      ],
      pickup: {
        cityId: 'sanaa',
        cityName: 'صنعاء',
        addressLine: 'المنطقة الصناعية — مجمع التبريد المركزي',
        contactName: 'عبدالله السالمي',
        contactPhone: '+967771112233',
      },
      dropoff: {
        cityId: 'aden',
        cityName: 'عدن',
        addressLine: 'ميناء المعلا — بوابة المستودعات المبردة',
        contactName: 'سعيد باوزير',
        contactPhone: '+967733112299',
      },
      preferredTruckType: 'براد مبرد (+4°)',
      allowCarrierTruckSuggestion: false,
      pickupWindowStartUtc: plusHours(14),
      biddingDeadlineUtc: plusHours(8),
      pricingMode: 'FixedPriceInstantBook',
      fixedPriceSar: 1950000,
      targetAudience: 'AllProviders',
      status: 'Published',
      syncState: 'Synced',
      activeCycleNumber: 1,
      activeCycleId: 'cyc-1002-1',
      activeCycleStatus: 'Active',
      offers: [],
      createdAtUtc: minusHours(5),
      updatedAtUtc: minusHours(5),
    },
    {
      id: 'ld-1003',
      code: 'HML-2026-1003',
      ownerAccountId: 'acc-shipper-002',
      actorUserId: 'usr-shipper-002',
      originKind: 'ShipperLoad',
      title: 'حديد تسليح ومواد بناء — عدن إلى تعز',
      categoryCode: 'ConstructionMaterials',
      weightPolicy: 'ItemizedWeightRequired',
      totalWeightKg: 28000,
      isWeightComplete: true,
      items: [
        {
          id: 'itm-4',
          name: 'حديد تسليح 16 مم',
          quantity: 14,
          quantityUnit: 'ربطة',
          inputWeightValue: 28,
          inputWeightUnit: 'Ton',
          itemTotalWeightKg: 28000,
        },
      ],
      pickup: {
        cityId: 'aden',
        cityName: 'عدن',
        addressLine: 'المنطقة الحرة — مستودع الحديد رقم 7',
        contactName: 'ماهر العدني',
        contactPhone: '+967774455110',
      },
      dropoff: {
        cityId: 'taiz',
        cityName: 'تعز',
        addressLine: 'الحوبان — مستودعات التوريد الإنشائي',
        contactName: 'طارق الشرعبي',
        contactPhone: '+967775566221',
      },
      preferredTruckType: 'تريلا سطحة ثقيلة',
      allowCarrierTruckSuggestion: false,
      pickupWindowStartUtc: plusHours(12),
      pricingMode: 'FixedPriceInstantBook',
      fixedPriceSar: 1750000,
      targetAudience: 'TransportPartnersOnly',
      status: 'Awarded',
      syncState: 'Synced',
      activeCycleNumber: 1,
      activeCycleId: 'cyc-1003-1',
      activeCycleStatus: 'Awarded',
      hasActiveHold: true,
      holdReasonCode: 'ESCROW_CONFIRMATION_PENDING',
      awardedProviderName: 'شركة روافد اليمن للنقل الموحد',
      escrow: {
        status: 'PendingConfirmation',
        ownerAccountId: 'acc-shipper-002',
        grossAmountSar: 1750000,
        commissionAmountSar: 87500,
        netPayoutSar: 1662500,
        availableWalletBalanceSar: 9500000,
        deadlineAtUtc: plusHours(20),
      },
      offers: [
        {
          id: 'off-301',
          loadId: 'ld-1003',
          cycleId: 'cyc-1003-1',
          providerAccountId: 'acc-partner-001',
          providerDisplayName: 'شركة روافد اليمن للنقل الموحد',
          providerType: 'TransportPartner',
          priceSar: 1750000,
          commissionRatePercent: 5,
          commissionAmountSar: 87500,
          netPayoutSar: 1662500,
          proposedTruckType: 'تريلا سطحة 30 طن',
          status: 'Accepted',
          version: 1,
          isModified: false,
          revisions: [],
          submittedAtUtc: minusHours(6),
        },
      ],
      createdAtUtc: minusHours(24),
      updatedAtUtc: minusHours(2),
    },
    {
      id: 'ld-1004',
      code: 'HML-2026-1004',
      ownerAccountId: 'acc-shipper-002',
      actorUserId: 'usr-shipper-002',
      originKind: 'ShipperLoad',
      title: 'مواد طبية ومعدات مخبرية — صنعاء إلى إب',
      categoryCode: 'GeneralCommercialGoods',
      weightPolicy: 'ItemizedWeightRequired',
      totalWeightKg: 8200,
      isWeightComplete: true,
      items: [
        {
          id: 'itm-5',
          name: 'محاليل وأدوية معقمة',
          quantity: 120,
          quantityUnit: 'طرد مغلف',
          inputWeightValue: 8.2,
          inputWeightUnit: 'Ton',
          itemTotalWeightKg: 8200,
        },
      ],
      pickup: {
        cityId: 'sanaa',
        cityName: 'صنعاء',
        addressLine: 'حي حدة — مستودع الإمداد الدوائي',
        contactName: 'د. مازن الصنعاني',
        contactPhone: '+967772200114',
      },
      dropoff: {
        cityId: 'ibb',
        cityName: 'إب',
        addressLine: 'الخط الدائري — المركز الطبي الرئيسي',
        contactName: 'فؤاد الإبي',
        contactPhone: '+967778899002',
      },
      preferredTruckType: 'دينا صندوق مغلق معزول',
      allowCarrierTruckSuggestion: false,
      pickupWindowStartUtc: minusHours(4),
      pricingMode: 'FixedPriceInstantBook',
      fixedPriceSar: 920000,
      targetAudience: 'TransportPartnersOnly',
      status: 'InTransit',
      syncState: 'Synced',
      activeCycleNumber: 1,
      activeCycleId: 'cyc-1004-1',
      activeCycleStatus: 'Awarded',
      awardedProviderName: 'مكتب النخبة للخدمات اللوجستية (الحديدة)',
      assignedDriverName: 'خالد ناصر الوادعي',
      assignedVehiclePlate: '16-3321 يمن',
      escrow: {
        status: 'Reserved',
        ownerAccountId: 'acc-shipper-002',
        grossAmountSar: 920000,
        commissionAmountSar: 46000,
        netPayoutSar: 874000,
        availableWalletBalanceSar: 9500000,
        ledgerReferenceId: 'ESC-YEM-88412',
      },
      offers: [
        {
          id: 'off-401',
          loadId: 'ld-1004',
          cycleId: 'cyc-1004-1',
          providerAccountId: 'acc-partner-002',
          providerDisplayName: 'مكتب النخبة للخدمات اللوجستية (الحديدة)',
          providerType: 'TransportPartner',
          priceSar: 920000,
          commissionRatePercent: 5,
          commissionAmountSar: 46000,
          netPayoutSar: 874000,
          proposedTruckType: 'دينا صندوق مغلق',
          status: 'Accepted',
          version: 1,
          isModified: false,
          revisions: [],
          submittedAtUtc: minusHours(14),
        },
      ],
      createdAtUtc: minusHours(28),
      updatedAtUtc: minusHours(1),
    },
    {
      id: 'ld-2001',
      code: 'HML-OUT-9001',
      ownerAccountId: 'acc-partner-001',
      actorUserId: 'usr-partner-001',
      originKind: 'TransportPartnerOutbound',
      title: 'حمولات تجارية لعميل خارجي — المكلا إلى عدن (للسائقين المستقلين)',
      categoryCode: 'GeneralCommercialGoods',
      weightPolicy: 'ItemizedWeightRequired',
      totalWeightKg: 15000,
      isWeightComplete: true,
      items: [
        {
          id: 'itm-6',
          name: 'معدات كهربائية وتغليف صناعي',
          quantity: 22,
          quantityUnit: 'طبلية',
          inputWeightValue: 15,
          inputWeightUnit: 'Ton',
          itemTotalWeightKg: 15000,
        },
      ],
      pickup: {
        cityId: 'mukalla',
        cityName: 'المكلا',
        addressLine: 'ميناء المكلا — المنطقة التجارية',
        contactName: 'منسق شركة روافد',
        contactPhone: '+967773334455',
      },
      dropoff: {
        cityId: 'aden',
        cityName: 'عدن',
        addressLine: 'عدن — مستودع كريتر التجاري',
        contactName: 'مستلم البضاعة',
        contactPhone: '+967735544332',
      },
      preferredTruckType: 'شاحنة متوسطة مغطاة',
      allowCarrierTruckSuggestion: false,
      pickupWindowStartUtc: plusHours(22),
      pricingMode: 'FixedPriceInstantBook',
      fixedPriceSar: 1850000,
      targetAudience: 'IndependentDriversOnly',
      externalClientName: 'مؤسسة حضرموت للتجهيزات (محجوب عن السائق قبل التسليم)',
      externalReferenceCode: 'EXT-MK-209',
      status: 'Published',
      syncState: 'Synced',
      activeCycleNumber: 1,
      activeCycleId: 'cyc-2001-1',
      activeCycleStatus: 'Active',
      offers: [],
      createdAtUtc: minusHours(3),
      updatedAtUtc: minusHours(3),
    },
  ]
}

function writeMarketplaceLoads(loads: LoadRecord[]): void {
  const ls = getStorage()
  if (!ls) return
  ls.setItem(MARKETPLACE_STORAGE_KEY, JSON.stringify(loads))
  dispatchMarketplaceUpdated()
}

export function listMarketplaceLoads(): LoadRecord[] {
  const ls = getStorage()
  if (!ls) return seedInitialMarketplaceLoads()
  try {
    const raw = ls.getItem(MARKETPLACE_STORAGE_KEY)
    if (!raw) {
      const seeded = seedInitialMarketplaceLoads()
      ls.setItem(MARKETPLACE_STORAGE_KEY, JSON.stringify(seeded))
      return seeded
    }
    return JSON.parse(raw) as LoadRecord[]
  } catch {
    return seedInitialMarketplaceLoads()
  }
}

export function getMarketplaceLoadById(id: string): LoadRecord | null {
  return listMarketplaceLoads().find((l) => l.id === id) ?? null
}

export function getShipperWalletBalance(): number {
  const ls = getStorage()
  if (!ls) return 9500000
  const raw = ls.getItem(SHIPPER_WALLET_STORAGE_KEY)
  const parsed = raw ? Number(raw) : NaN
  if (!Number.isFinite(parsed)) {
    ls.setItem(SHIPPER_WALLET_STORAGE_KEY, '9500000')
    return 9500000
  }
  return parsed
}

export function topUpShipperWallet(amountYer: number): number {
  const next = getShipperWalletBalance() + Math.max(0, Math.round(amountYer))
  const ls = getStorage()
  if (ls) {
    ls.setItem(SHIPPER_WALLET_STORAGE_KEY, String(next))
    dispatchMarketplaceUpdated()
  }
  return next
}

export function getPartnerWalletBalance(): number {
  const ls = getStorage()
  if (!ls) return 14250000
  const raw = ls.getItem(PARTNER_WALLET_STORAGE_KEY)
  const parsed = raw ? Number(raw) : NaN
  if (!Number.isFinite(parsed)) {
    ls.setItem(PARTNER_WALLET_STORAGE_KEY, '14250000')
    return 14250000
  }
  return parsed
}

export function upsertShipperLoadDraft(
  input: MarketplaceLoadDraftInput,
  ownerAccountId: string,
  actorUserId: string
): LoadRecord {
  const policy = resolvePolicyForCategory(input.categoryCode)
  const sanitizedItems: LoadItem[] = input.items.map((item, idx) => {
    const kg =
      item.inputWeightValue && item.inputWeightUnit
        ? convertWeightToKg(item.inputWeightValue, item.inputWeightUnit)
        : 0
    return {
      ...item,
      id: item.id || `itm-${Date.now()}-${idx}`,
      itemTotalWeightKg: kg,
    }
  })

  const itemizedSumKg = sanitizedItems.reduce((sum, it) => sum + (it.itemTotalWeightKg || 0), 0)
  const estimatedKg =
    policy === 'EstimatedTotalWeightAllowed' &&
    input.estimatedInputWeightValue &&
    input.estimatedInputWeightUnit
      ? convertWeightToKg(input.estimatedInputWeightValue, input.estimatedInputWeightUnit)
      : null

  const totalWeightKg =
    policy === 'ItemizedWeightRequired' ? itemizedSumKg : estimatedKg ?? itemizedSumKg

  const isWeightComplete =
    policy === 'ItemizedWeightRequired'
      ? sanitizedItems.length > 0 && sanitizedItems.every((it) => (it.itemTotalWeightKg || 0) > 0)
      : totalWeightKg > 0

  const pickupCity = findYemeniCity(input.pickupCityName || input.pickupCityId)
  const dropoffCity = findYemeniCity(input.dropoffCityName || input.dropoffCityId)
  const nowIso = new Date().toISOString()
  const existing = listMarketplaceLoads()
  const existingLoad = input.id ? existing.find((l) => l.id === input.id) : undefined

  const saved: LoadRecord = {
    id: existingLoad?.id ?? `ld-${Date.now()}`,
    code: existingLoad?.code ?? `HML-2026-${Math.floor(2000 + Math.random() * 7999)}`,
    ownerAccountId: existingLoad?.ownerAccountId ?? ownerAccountId,
    actorUserId,
    originKind: 'ShipperLoad',
    title: input.title.trim(),
    categoryCode: input.categoryCode,
    otherCategoryDescription: input.otherCategoryDescription || null,
    weightPolicy: policy,
    estimatedInputWeightValue: input.estimatedInputWeightValue ?? null,
    estimatedInputWeightUnit: input.estimatedInputWeightUnit ?? null,
    estimatedTotalWeightKg: estimatedKg,
    totalWeightKg,
    isWeightComplete,
    items: sanitizedItems,
    pickup: {
      cityId: pickupCity.id,
      cityName: input.pickupCityName || pickupCity.nameAr,
      addressLine: input.pickupAddressLine,
      contactName: input.pickupContactName,
      contactPhone: input.pickupContactPhone,
    },
    dropoff: {
      cityId: dropoffCity.id,
      cityName: input.dropoffCityName || dropoffCity.nameAr,
      addressLine: input.dropoffAddressLine,
      contactName: input.dropoffContactName,
      contactPhone: input.dropoffContactPhone,
    },
    preferredTruckType: input.preferredTruckType || null,
    allowCarrierTruckSuggestion: input.allowCarrierTruckSuggestion,
    pickupWindowStartUtc: input.pickupWindowStartUtc || null,
    biddingDeadlineUtc: input.biddingDeadlineUtc || null,
    pricingMode: input.pricingMode,
    fixedPriceSar: input.fixedPriceSar ?? null,
    indicativeBudgetSar: input.indicativeBudgetSar ?? null,
    targetAudience: input.targetAudience,
    status: existingLoad?.status ?? 'Draft',
    syncState: 'Synced',
    activeCycleNumber: existingLoad?.activeCycleNumber ?? 0,
    activeCycleId: existingLoad?.activeCycleId ?? null,
    activeCycleStatus: existingLoad?.activeCycleStatus ?? null,
    offers: existingLoad?.offers ?? [],
    escrow: existingLoad?.escrow ?? null,
    createdAtUtc: existingLoad?.createdAtUtc ?? nowIso,
    updatedAtUtc: nowIso,
  }

  const next = existingLoad
    ? existing.map((l) => (l.id === saved.id ? saved : l))
    : [saved, ...existing]
  writeMarketplaceLoads(next)
  return saved
}

export function publishMarketplaceLoad(loadId: string): LoadRecord {
  const loads = listMarketplaceLoads()
  const target = loads.find((l) => l.id === loadId)
  if (!target) {
    throw new Error('لم يتم العثور على الحمولة المطلوب نشرها.')
  }
  const nowIso = new Date().toISOString()
  const nextCycle = (target.activeCycleNumber || 0) + 1
  const updated: LoadRecord = {
    ...target,
    status: 'Published',
    activeCycleNumber: nextCycle,
    activeCycleId: `cyc-${target.id}-${nextCycle}`,
    activeCycleStatus: 'Active',
    updatedAtUtc: nowIso,
  }
  writeMarketplaceLoads(loads.map((l) => (l.id === loadId ? updated : l)))
  return updated
}

export function submitPartnerOffer(loadId: string, input: SubmitPartnerOfferInput): LoadRecord {
  const loads = listMarketplaceLoads()
  const target = loads.find((l) => l.id === loadId)
  if (!target) {
    throw new Error('الحمولة غير موجودة.')
  }
  if (target.status !== 'Published') {
    throw new Error('هذه الحمولة لم تعد متاحة لاستقبال عروض جديدة.')
  }
  if (target.targetAudience === 'IndependentDriversOnly') {
    throw new Error('هذه الحمولة موجهة للسائقين المستقلين فقط.')
  }

  const price =
    target.pricingMode === 'FixedPriceInstantBook' && target.fixedPriceSar
      ? target.fixedPriceSar
      : Math.max(1000, Math.round(input.priceYer))

  const commissionRatePercent = 5
  const commissionAmountSar = Math.round((price * commissionRatePercent) / 100)
  const netPayoutSar = price - commissionAmountSar
  const nowIso = new Date().toISOString()

  const newOffer: LoadOffer = {
    id: `off-${Date.now()}`,
    loadId: target.id,
    cycleId: target.activeCycleId || `cyc-${target.id}-1`,
    providerAccountId: input.providerAccountId,
    providerDisplayName: input.providerDisplayName,
    providerType: input.providerType,
    priceSar: price,
    commissionRatePercent,
    commissionAmountSar,
    netPayoutSar,
    proposedTruckType: input.proposedTruckType || target.preferredTruckType || 'شاحنة نقل مجهزة',
    notes: input.notes || null,
    status: 'Pending',
    version: 1,
    isModified: false,
    revisions: [
      {
        revisionNumber: 1,
        priceSar: price,
        proposedTruckType: input.proposedTruckType || target.preferredTruckType || null,
        notes: input.notes || null,
        revisedAtUtc: nowIso,
      },
    ],
    submittedAtUtc: nowIso,
  }

  const nextOffers = [
    ...target.offers.filter(
      (o) => !(o.providerAccountId === input.providerAccountId && o.status === 'Pending')
    ),
    newOffer,
  ]

  const updated: LoadRecord = {
    ...target,
    offers: nextOffers,
    updatedAtUtc: nowIso,
  }

  writeMarketplaceLoads(loads.map((l) => (l.id === loadId ? updated : l)))
  return updated
}

export function awardMarketplaceOffer(loadId: string, offerId: string): LoadRecord {
  const loads = listMarketplaceLoads()
  const target = loads.find((l) => l.id === loadId)
  if (!target) throw new Error('الحمولة غير موجودة.')
  const offer = target.offers.find((o) => o.id === offerId)
  if (!offer) throw new Error('العرض غير موجود.')

  const now = new Date()
  const wallet = getShipperWalletBalance()
  const updated: LoadRecord = {
    ...target,
    status: 'Awarded',
    activeCycleStatus: 'Awarded',
    hasActiveHold: true,
    holdReasonCode: 'ESCROW_CONFIRMATION_PENDING',
    awardedProviderName: offer.providerDisplayName,
    offers: target.offers.map((o) =>
      o.id === offerId ? { ...o, status: 'Accepted' } : { ...o, status: 'Rejected' }
    ),
    escrow: {
      status: 'PendingConfirmation',
      ownerAccountId: target.ownerAccountId,
      grossAmountSar: offer.priceSar,
      commissionAmountSar: offer.commissionAmountSar,
      netPayoutSar: offer.netPayoutSar,
      availableWalletBalanceSar: wallet,
      deadlineAtUtc: new Date(now.getTime() + 24 * 3600_000).toISOString(),
    },
    updatedAtUtc: now.toISOString(),
  }

  writeMarketplaceLoads(loads.map((l) => (l.id === loadId ? updated : l)))
  return updated
}

export function confirmMarketplaceEscrow(loadId: string): LoadRecord {
  const loads = listMarketplaceLoads()
  const target = loads.find((l) => l.id === loadId)
  if (!target || !target.escrow) {
    throw new Error('لا يوجد ضمان مالي بانتظار التأكيد لهذه الحمولة.')
  }

  const wallet = getShipperWalletBalance()
  const required = target.escrow.grossAmountSar
  if (wallet < required) {
    throw new Error('رصيد المحفظة غير كافٍ لتغطية الضمان الكامل المسبق. يرجى شحن المحفظة أولاً.')
  }

  const nextWallet = wallet - required
  const ls = getStorage()
  if (ls) {
    ls.setItem(SHIPPER_WALLET_STORAGE_KEY, String(nextWallet))
  }

  const updated: LoadRecord = {
    ...target,
    status: 'Assigned',
    hasActiveHold: false,
    holdReasonCode: null,
    escrow: {
      ...target.escrow,
      status: 'Reserved',
      availableWalletBalanceSar: nextWallet,
      ledgerReferenceId: `ESC-YEM-${Math.floor(10000 + Math.random() * 89999)}`,
    },
    updatedAtUtc: new Date().toISOString(),
  }

  writeMarketplaceLoads(loads.map((l) => (l.id === loadId ? updated : l)))
  return updated
}

export function assignFleetToInboundLoad(
  loadId: string,
  driverName: string,
  vehiclePlate: string
): LoadRecord {
  const loads = listMarketplaceLoads()
  const target = loads.find((l) => l.id === loadId)
  if (!target) throw new Error('الحمولة غير موجودة.')

  const updated: LoadRecord = {
    ...target,
    status: target.status === 'Assigned' ? 'EnRouteToPickup' : target.status,
    assignedDriverName: driverName,
    assignedVehiclePlate: vehiclePlate,
    updatedAtUtc: new Date().toISOString(),
  }
  writeMarketplaceLoads(loads.map((l) => (l.id === loadId ? updated : l)))
  return updated
}

export function advanceMarketplaceTripStatus(loadId: string, nextStatus: LoadStatus): LoadRecord {
  const loads = listMarketplaceLoads()
  const target = loads.find((l) => l.id === loadId)
  if (!target) throw new Error('الحمولة غير موجودة.')

  const nextEscrow =
    nextStatus === 'Completed' && target.escrow
      ? { ...target.escrow, status: 'Released' as const }
      : target.escrow

  const updated: LoadRecord = {
    ...target,
    status: nextStatus,
    escrow: nextEscrow,
    updatedAtUtc: new Date().toISOString(),
  }
  writeMarketplaceLoads(loads.map((l) => (l.id === loadId ? updated : l)))
  return updated
}

export function createPartnerOutboundLoad(input: {
  ownerAccountId: string
  actorUserId: string
  title: string
  categoryCode: string
  pickupCityName: string
  dropoffCityName: string
  totalWeightTons: number
  fixedPriceYer: number
  externalClientName: string
}): LoadRecord {
  const pickupCity = findYemeniCity(input.pickupCityName)
  const dropoffCity = findYemeniCity(input.dropoffCityName)
  const nowIso = new Date().toISOString()

  const outboundLoad: LoadRecord = {
    id: `ld-out-${Date.now()}`,
    code: `HML-OUT-${Math.floor(1000 + Math.random() * 8999)}`,
    ownerAccountId: input.ownerAccountId,
    actorUserId: input.actorUserId,
    originKind: 'TransportPartnerOutbound',
    title: input.title,
    categoryCode: input.categoryCode || 'GeneralCommercialGoods',
    weightPolicy: 'ItemizedWeightRequired',
    totalWeightKg: Math.max(1000, Math.round(input.totalWeightTons * 1000)),
    isWeightComplete: true,
    items: [
      {
        id: `itm-out-${Date.now()}`,
        name: input.title,
        quantity: 1,
        quantityUnit: 'شحنة',
        inputWeightValue: input.totalWeightTons,
        inputWeightUnit: 'Ton',
        itemTotalWeightKg: Math.max(1000, Math.round(input.totalWeightTons * 1000)),
      },
    ],
    pickup: {
      cityId: pickupCity.id,
      cityName: pickupCity.nameAr,
      addressLine: `${pickupCity.nameAr} — نقطة التحميل المعتمدة`,
    },
    dropoff: {
      cityId: dropoffCity.id,
      cityName: dropoffCity.nameAr,
      addressLine: `${dropoffCity.nameAr} — نقطة التسليم المعتمدة`,
    },
    pricingMode: 'FixedPriceInstantBook',
    fixedPriceSar: input.fixedPriceYer,
    targetAudience: 'IndependentDriversOnly',
    externalClientName: `${input.externalClientName} (محجوب عن السائق قبل التسليم)`,
    status: 'Published',
    syncState: 'Synced',
    activeCycleNumber: 1,
    activeCycleId: `cyc-out-${Date.now()}`,
    activeCycleStatus: 'Active',
    offers: [],
    createdAtUtc: nowIso,
    updatedAtUtc: nowIso,
  }

  const next = [outboundLoad, ...listMarketplaceLoads()]
  writeMarketplaceLoads(next)
  return outboundLoad
}

export function subscribeMarketplaceUpdates(callback: () => void): () => void {
  if (typeof globalThis === 'undefined' || !('window' in globalThis) || !globalThis.window) {
    return () => {}
  }
  const win = globalThis.window
  const onStorage = (e: StorageEvent) => {
    if (
      !e.key ||
      e.key === MARKETPLACE_STORAGE_KEY ||
      e.key === SHIPPER_WALLET_STORAGE_KEY ||
      e.key === PARTNER_WALLET_STORAGE_KEY
    ) {
      callback()
    }
  }
  win.addEventListener(MARKETPLACE_EVENT_NAME, callback)
  win.addEventListener('storage', onStorage)
  return () => {
    win.removeEventListener(MARKETPLACE_EVENT_NAME, callback)
    win.removeEventListener('storage', onStorage)
  }
}

export function resetMarketplaceDemoData(): void {
  const ls = getStorage()
  if (!ls) return
  ls.setItem(MARKETPLACE_STORAGE_KEY, JSON.stringify(seedInitialMarketplaceLoads()))
  ls.setItem(SHIPPER_WALLET_STORAGE_KEY, '9500000')
  ls.setItem(PARTNER_WALLET_STORAGE_KEY, '14250000')
  dispatchMarketplaceUpdated()
}
