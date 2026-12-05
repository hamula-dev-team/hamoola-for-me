export interface YemeniCitySpec {
  id: string
  nameAr: string
  regionAr: string
  x: number
  y: number
}

export const YEMENI_CITIES: YemeniCitySpec[] = [
  { id: 'sanaa', nameAr: 'صنعاء', regionAr: 'أمانة العاصمة', x: 44, y: 34 },
  { id: 'aden', nameAr: 'عدن', regionAr: 'عدن — الميناء والمنطقة الحرة', x: 49, y: 85 },
  { id: 'hodeidah', nameAr: 'الحديدة', regionAr: 'الحديدة — الميناء الغربي', x: 20, y: 45 },
  { id: 'taiz', nameAr: 'تعز', regionAr: 'تعز — الحوبان والمدينة', x: 35, y: 72 },
  { id: 'ibb', nameAr: 'إب', regionAr: 'إب — الخط الدائري', x: 43, y: 58 },
  { id: 'marib', nameAr: 'مأرب', regionAr: 'مأرب — المدينة والنفط', x: 63, y: 37 },
  { id: 'mukalla', nameAr: 'المكلا', regionAr: 'حضرموت — الساحل والميناء', x: 76, y: 63 },
  { id: 'seiyun', nameAr: 'سيئون', regionAr: 'حضرموت — الوادي', x: 79, y: 51 },
  { id: 'dhamar', nameAr: 'ذمار', regionAr: 'ذمار — المدخل العام', x: 44, y: 47 },
  { id: 'shabwah', nameAr: 'شبوة', regionAr: 'عتق — خط العبر', x: 63, y: 62 },
]

export const APPROVED_LAUNCH_CURRENCY = 'YER' as const

export function findYemeniCity(idOrName: string): YemeniCitySpec {
  const key = idOrName.trim().toLowerCase()
  return (
    YEMENI_CITIES.find((c) => c.id === key || c.nameAr === idOrName.trim()) ??
    YEMENI_CITIES[0]
  )
}

export function estimateYemeniRouteMetrics(
  originCityNameOrId: string,
  destCityNameOrId: string
): { originX: number; originY: number; destX: number; destY: number; distanceKm: number; estimatedDuration: string } {
  const origin = findYemeniCity(originCityNameOrId)
  const dest = findYemeniCity(destCityNameOrId)
  const pair = `${origin.id}-${dest.id}`
  const reversePair = `${dest.id}-${origin.id}`

  const known: Record<string, { distanceKm: number; estimatedDuration: string }> = {
    'hodeidah-sanaa': { distanceKm: 226, estimatedDuration: '4 ساعات و30 دقيقة' },
    'sanaa-aden': { distanceKm: 365, estimatedDuration: '6 ساعات و45 دقيقة' },
    'aden-taiz': { distanceKm: 185, estimatedDuration: '3 ساعات و30 دقيقة' },
    'sanaa-ibb': { distanceKm: 193, estimatedDuration: '3 ساعات و45 دقيقة' },
    'mukalla-seiyun': { distanceKm: 320, estimatedDuration: '5 ساعات و15 دقيقة' },
    'aden-marib': { distanceKm: 430, estimatedDuration: '7 ساعات و20 دقيقة' },
    'sanaa-marib': { distanceKm: 173, estimatedDuration: '3 ساعات و10 دقائق' },
    'mukalla-aden': { distanceKm: 615, estimatedDuration: '9 ساعات و30 دقيقة' },
    'dhamar-aden': { distanceKm: 280, estimatedDuration: '5 ساعات' },
    'taiz-sanaa': { distanceKm: 256, estimatedDuration: '4 ساعات و50 دقيقة' },
    'shabwah-mukalla': { distanceKm: 295, estimatedDuration: '4 ساعات و40 دقيقة' },
  }

  const metric =
    known[pair] ??
    known[reversePair] ?? {
      distanceKm: Math.max(95, Math.round(Math.hypot(dest.x - origin.x, dest.y - origin.y) * 7.4)),
      estimatedDuration: '5 ساعات تقريباً',
    }

  return {
    originX: origin.x,
    originY: origin.y,
    destX: dest.x,
    destY: dest.y,
    ...metric,
  }
}

export function formatYerCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  return `${safe.toLocaleString('en-US')} ر.ي`
}
