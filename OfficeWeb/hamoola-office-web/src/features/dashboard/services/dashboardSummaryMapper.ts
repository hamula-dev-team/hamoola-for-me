import type { DashboardCalculatedSnapshot } from '../../../services/contracts'
import type {
  ActiveOperationPin,
  AttentionItem,
  AttentionSummaryCounter,
  DashboardKpiMetric,
  DashboardNotificationItem,
  EntityDashboardDataset,
  LoadOperationalStatus,
  RecentLoadItem,
} from '../types/dashboard.types'

interface CityPoint {
  x: number
  y: number
}

const CITY_CANVAS_COORDS: Record<string, CityPoint> = {
  'الحديدة': { x: 20, y: 45 },
  'صنعاء': { x: 44, y: 34 },
  'إب': { x: 43, y: 58 },
  'تعز': { x: 35, y: 72 },
  'عدن': { x: 49, y: 85 },
  'مأرب': { x: 63, y: 37 },
  'حضرموت': { x: 79, y: 55 },
  'المكلا': { x: 79, y: 55 },
  'الرياض': { x: 52, y: 16 },
  'جدة': { x: 22, y: 20 },
  'الدمام': { x: 76, y: 18 },
}

function getCanvasPoint(cityName: string, fallback: CityPoint): CityPoint {
  const exact = CITY_CANVAS_COORDS[cityName.trim()]
  if (exact) return exact
  for (const [key, point] of Object.entries(CITY_CANVAS_COORDS)) {
    if (cityName.includes(key)) return point
  }
  return fallback
}

function formatBudgetAmount(amount?: number, currency?: string): string {
  if (typeof amount !== 'number') return 'حسب العرض'
  const formatted = amount.toLocaleString('en-US')
  if (currency === 'SAR') return `${formatted} ر.س`
  if (currency === 'USD') return `${formatted} $`
  return `${formatted} ر.ي`
}

export function mapSnapshotToDashboardDataset(
  snapshot: DashboardCalculatedSnapshot
): EntityDashboardDataset {
  const { counts } = snapshot
  const activeReviewCount = counts.awaitingAssignmentCount + counts.privatePendingCount
  const ongoingTripsCount = counts.inProgressTripsCount + counts.readyTripsCount

  const kpis: DashboardKpiMetric[] = [
    {
      id: 'available_loads',
      label: 'سوق الحمولات المتاحة',
      value: counts.marketOpenCount,
      deltaText:
        counts.privatePendingCount > 0
          ? `${counts.privatePendingCount} توجيه خاص بانتظار الرد`
          : 'محدثة من سجل السوق',
      tone: 'info',
      filterTarget: 'available',
    },
    {
      id: 'active_requests',
      label: 'طلبات ومهام للمتابعة',
      value: activeReviewCount,
      deltaText:
        counts.awaitingAssignmentCount > 0
          ? `${counts.awaitingAssignmentCount} متفق عليها بانتظار الإسناد`
          : 'لا توجد مهام معلقة',
      tone: 'warning',
      filterTarget: 'offer_review',
    },
    {
      id: 'ongoing_operations',
      label: 'رحلات قيد التشغيل',
      value: ongoingTripsCount,
      deltaText: `${counts.inProgressTripsCount} جاري التنفيذ · ${counts.readyTripsCount} جاهزة للبدء`,
      tone: 'active',
      filterTarget: 'in_transit',
    },
    {
      id: 'completed_operations',
      label: 'رحلات مكتملة',
      value: counts.completedTripsCount,
      deltaText: `أسطول متاح: ${counts.ownedVehiclesAvailableCount} مركبة مملوكة`,
      tone: 'success',
      filterTarget: 'completed',
    },
  ]

  const cargoById = new Map(snapshot.cargos.map((c) => [c.id, c]))
  const assignedCargoIds = new Set(snapshot.assignments.map((a) => a.cargoId))
  const tripByCargoId = new Map(snapshot.trips.map((t) => [t.cargoId, t]))
  const offerByCargoId = new Map(snapshot.officeMarketOffers.map((o) => [o.cargoId, o]))
  const privateDispatchByCargoId = new Map(snapshot.privateDispatches.map((d) => [d.cargoId, d]))

  const attentionItems: AttentionItem[] = []

  // 1) Pending private direct dispatches (Accept/Decline 24h)
  for (const dispatch of snapshot.privateDispatches) {
    if (dispatch.responseState !== 'PendingOfficeResponse') continue
    const cargo = cargoById.get(dispatch.cargoId)
    if (!cargo) continue
    attentionItems.push({
      id: `att-prv-${dispatch.id}`,
      title: `حمولة خاصة مباشرة (${cargo.cargoCode})`,
      description: `${cargo.merchantOrOwnerName} — ${cargo.pickup.cityNameAr} ← ${cargo.delivery.cityNameAr} · قبول أو اعتذار فقط`,
      badgeText: dispatch.expiresInLabel,
      severity: 'new',
      ctaLabel: 'مراجعة التوجيه',
      relatedLoadId: cargo.id,
      timestamp: cargo.createdAtLabel,
    })
  }

  // 2) Agreed cargos awaiting driver/vehicle assignment
  for (const cargo of snapshot.cargos) {
    if (cargo.status !== 'Agreed' || assignedCargoIds.has(cargo.id)) continue
    attentionItems.push({
      id: `att-asg-${cargo.id}`,
      title: `متفق عليها وبانتظار الإسناد (${cargo.cargoCode})`,
      description: `${cargo.cargoTitle} · ${cargo.pickup.cityNameAr} ← ${cargo.delivery.cityNameAr}`,
      badgeText: 'تتطلب إسناد',
      severity: 'review',
      ctaLabel: 'إسناد سائق',
      relatedLoadId: cargo.id,
      timestamp: cargo.updatedAtLabel,
    })
  }

  // 3) Trips ready to start or active on road
  for (const trip of snapshot.trips) {
    if (trip.uiStatus === 'completed') continue
    const cargo = cargoById.get(trip.cargoId)
    attentionItems.push({
      id: `att-trp-${trip.id}`,
      title:
        trip.uiStatus === 'ready_to_start'
          ? `رحلة جاهزة للبدء (${trip.tripCode})`
          : `رحلة جاري تنفيذها (${trip.tripCode})`,
      description: `${trip.driverName} · ${cargo ? `${cargo.pickup.cityNameAr} ← ${cargo.delivery.cityNameAr}` : trip.vehicleLabel}`,
      badgeText: trip.uiStatus === 'ready_to_start' ? 'جاهزة للبدء' : 'على الطريق',
      severity: 'active',
      ctaLabel: trip.uiStatus === 'ready_to_start' ? 'بدء ومتابعة' : 'تتبع الرحلة',
      relatedLoadId: trip.cargoId,
      timestamp: trip.lastUpdatedLabel,
    })
  }

  const attentionCounters: AttentionSummaryCounter[] = [
    {
      id: 'cnt-prv',
      label: 'حمولات خاصة',
      countLabel: `${counts.privatePendingCount} معلقة`,
      tone: 'new',
    },
    {
      id: 'cnt-asg',
      label: 'بانتظار الإسناد',
      countLabel: `${counts.awaitingAssignmentCount} مهام`,
      tone: 'review',
    },
    {
      id: 'cnt-trp',
      label: 'رحلات نشطة',
      countLabel: `${ongoingTripsCount} رحلات`,
      tone: 'active',
    },
  ]

  const activeOperations: ActiveOperationPin[] = snapshot.trips
    .filter((trip) => trip.uiStatus !== 'completed')
    .map((trip, index) => {
      const cargo = cargoById.get(trip.cargoId)
      const originCity = cargo?.pickup.cityNameAr ?? 'الحديدة'
      const destinationCity = cargo?.delivery.cityNameAr ?? 'صنعاء'
      const originPoint = getCanvasPoint(originCity, { x: 24, y: 50 })
      const destPoint = getCanvasPoint(destinationCity, { x: 56, y: 42 })

      const isReady = trip.uiStatus === 'ready_to_start'
      const progress = isReady ? 0.14 : 0.56 + (index % 2) * 0.12
      const pinX = Math.round(originPoint.x + (destPoint.x - originPoint.x) * progress)
      const pinY = Math.round(originPoint.y + (destPoint.y - originPoint.y) * progress)

      return {
        id: trip.id,
        loadCode: cargo?.cargoCode ?? trip.tripCode,
        routeLabel: `${originCity} ← ${destinationCity}`,
        originCity,
        destinationCity,
        driverName: trip.driverName,
        vehicleLabel: `${trip.vehicleLabel} (${trip.plateNumber})`,
        cargoSummary: cargo?.cargoTitle ?? 'شحنة نشطة',
        lastCheckpoint: trip.lastCheckpointLabel ?? `موقع التحميل — ${originCity}`,
        lastUpdated: trip.lastUpdatedLabel,
        etaText: isReady ? 'بانتظار بدء الرحلة (Mock)' : 'نقطة محاكاة تجريبية (Mock)',
        status: isReady ? 'awaiting_pickup' : index % 2 === 0 ? 'in_transit' : 'at_checkpoint',
        statusLabel: isReady ? 'جاهزة للبدء' : 'جاري التنفيذ',
        x: Math.max(8, Math.min(92, pinX)),
        y: Math.max(12, Math.min(88, pinY)),
        originX: originPoint.x,
        originY: originPoint.y,
        destX: destPoint.x,
        destY: destPoint.y,
      }
    })

  const recentLoads: RecentLoadItem[] = snapshot.cargos.map((cargo) => {
    const trip = tripByCargoId.get(cargo.id)
    const offer = offerByCargoId.get(cargo.id)
    const dispatch = privateDispatchByCargoId.get(cargo.id)

    let status: LoadOperationalStatus = 'available'
    let statusLabel = 'متاحة في السوق'

    if (trip) {
      if (trip.uiStatus === 'completed') {
        status = 'completed'
        statusLabel = 'مكتملة'
      } else if (trip.uiStatus === 'ready_to_start') {
        status = 'awaiting_pickup'
        statusLabel = 'جاهزة للبدء'
      } else {
        status = 'in_transit'
        statusLabel = 'جاري التنفيذ'
      }
    } else if (cargo.status === 'Agreed') {
      status = 'offer_review'
      statusLabel = 'متفق عليها — بانتظار الإسناد'
    } else if (dispatch?.responseState === 'PendingOfficeResponse') {
      status = 'offer_review'
      statusLabel = 'توجيه خاص — بانتظار الرد'
    } else if (offer) {
      status = 'offer_review'
      statusLabel = 'عرض مقدّم قيد المراجعة'
    } else if (cargo.originKind === 'office_self_created') {
      status = 'offer_review'
      statusLabel = 'منشورة في حمولاتي'
    }

    return {
      id: cargo.id,
      loadNumber: cargo.cargoCode,
      pickupPoint: cargo.pickup.streetOrAreaDescription ?? cargo.pickup.cityNameAr,
      pickupCity: cargo.pickup.cityNameAr,
      dropoffPoint: cargo.delivery.streetOrAreaDescription ?? cargo.delivery.cityNameAr,
      dropoffCity: cargo.delivery.cityNameAr,
      cargoType: cargo.cargoTitle,
      cargoWeight: `${cargo.weightTons} طن`,
      vehicleRequired: cargo.requiredVehicleTypeLabel,
      merchantName: cargo.merchantOrOwnerName,
      status,
      statusLabel,
      publishedAt: cargo.loadingDateIso,
      publishedRelative: cargo.createdAtLabel,
      estimatedRate: formatBudgetAmount(cargo.proposedBudgetAmount, cargo.proposedBudgetCurrency),
      notes:
        cargo.notes ??
        (cargo.borderCrossingName
          ? `عبور دولي مقترح عبر ${cargo.borderCrossingName}`
          : `الكمية: ${cargo.quantity} ${cargo.quantityUnit}`),
    }
  })

  const notifications: DashboardNotificationItem[] = attentionItems.slice(0, 4).map((item, idx) => ({
    id: `notif-${item.id}`,
    title: item.title,
    description: item.description,
    time: item.timestamp,
    unread: idx < 2,
    tone: item.severity === 'new' ? 'info' : item.severity === 'review' ? 'warning' : 'success',
  }))

  return {
    entityKind: snapshot.entityKind,
    entityTypeLabel: snapshot.entityTypeLabel,
    defaultEntityName: snapshot.defaultEntityName,
    userRoleLabel: snapshot.userRoleLabel,
    summarySubtitle: snapshot.summarySubtitle,
    kpis,
    attentionCounters,
    attentionItems,
    activeOperations,
    recentLoads,
    notifications,
  }
}
