import type { EntityKind, LoadOperationalStatus } from '../../dashboard/types/dashboard.types'
import { DASHBOARD_DATASETS } from '../../dashboard/data/mockDashboardData'
import type {
  EntityLoadsDataset,
  LoadAttachment,
  LoadListItem,
  LoadRouteCoordinates,
  LoadsSummaryCounts,
} from '../types/loads.types'
import {
  CARGO_PHOTO_COLD_CHAIN,
  CARGO_PHOTO_DRY_FOOD,
  CARGO_PHOTO_PACKAGING,
  CARGO_PHOTO_STEEL_LOAD,
} from './loadAttachmentSvgs'

const CITY_POINTS: Record<string, { x: number; y: number }> = {
  الحديدة: { x: 20, y: 45 },
  صنعاء: { x: 44, y: 34 },
  إب: { x: 43, y: 58 },
  تعز: { x: 35, y: 72 },
  عدن: { x: 49, y: 85 },
  مأرب: { x: 63, y: 37 },
  المكلا: { x: 76, y: 63 },
  سيئون: { x: 79, y: 51 },
  ذمار: { x: 44, y: 47 },
  شبوة: { x: 63, y: 62 },
}

const ROUTE_METRICS: Record<string, { distanceKm: number; estimatedDuration: string }> = {
  'الحديدة-صنعاء': { distanceKm: 226, estimatedDuration: '4 ساعات و30 دقيقة' },
  'صنعاء-عدن': { distanceKm: 365, estimatedDuration: '6 ساعات و45 دقيقة' },
  'عدن-تعز': { distanceKm: 185, estimatedDuration: '3 ساعات و30 دقيقة' },
  'صنعاء-إب': { distanceKm: 193, estimatedDuration: '3 ساعات و45 دقيقة' },
  'المكلا-سيئون': { distanceKm: 320, estimatedDuration: '5 ساعات و15 دقيقة' },
  'عدن-مأرب': { distanceKm: 430, estimatedDuration: '7 ساعات و20 دقيقة' },
  'صنعاء-مأرب': { distanceKm: 173, estimatedDuration: '3 ساعات و10 دقائق' },
  'المكلا-عدن': { distanceKm: 615, estimatedDuration: '9 ساعات و30 دقيقة' },
  'ذمار-عدن': { distanceKm: 280, estimatedDuration: '5 ساعات' },
  'تعز-صنعاء': { distanceKm: 256, estimatedDuration: '4 ساعات و50 دقيقة' },
  'شبوة-المكلا': { distanceKm: 295, estimatedDuration: '4 ساعات و40 دقيقة' },
}

function buildCoordinates(originCity: string, destCity: string): LoadRouteCoordinates | undefined {
  const origin = CITY_POINTS[originCity]
  const dest = CITY_POINTS[destCity]
  if (!origin || !dest) return undefined

  const metric =
    ROUTE_METRICS[`${originCity}-${destCity}`] ??
    ROUTE_METRICS[`${destCity}-${originCity}`] ?? {
      distanceKm: Math.round(Math.hypot(dest.x - origin.x, dest.y - origin.y) * 7.4),
      estimatedDuration: '5 ساعات تقريباً',
    }

  return {
    originX: origin.x,
    originY: origin.y,
    destX: dest.x,
    destY: dest.y,
    distanceKm: metric.distanceKm,
    estimatedDuration: metric.estimatedDuration,
  }
}

const STATUS_LABEL_MAP: Record<LoadOperationalStatus, string> = {
  available: 'متاحة',
  offer_review: 'بانتظار مراجعة العروض',
  awaiting_pickup: 'بانتظار التحميل',
  in_transit: 'جاري النقل',
  completed: 'مكتملة',
}

interface RouteTemplate {
  pickupCity: string
  pickupRegion: string
  dropoffCity: string
  dropoffRegion: string
  cargoType: string
  cargoDescription: string
  cargoWeightTons: number
  vehicleRequired: string
  merchantName: string
  merchantCity: string
  estimatedRate: string
  specialRequirements: string[]
  attachments: LoadAttachment[]
}

const CORE_LOADS: LoadListItem[] = [
  {
    id: 'LOAD-1',
    loadNumber: 'HML-2412',
    cargoType: 'مواد غذائية جافة',
    cargoDescription:
      'أكياس دقيق وحبوب معبأة على طبليات خشبية مغلفة حرارياً جاهزة للتحميل الفوري من صوامع الميناء.',
    cargoWeight: '24 طن',
    cargoWeightTons: 24,
    pickupCity: 'الحديدة',
    pickupRegion: 'صوامع الميناء',
    pickupPoint: 'الحديدة — صوامع الميناء',
    dropoffCity: 'صنعاء',
    dropoffRegion: 'شارع الستين',
    dropoffPoint: 'صنعاء — شارع الستين',
    loadingDateLabel: '28 نوفمبر 2026 — 08:00 ص',
    publishedAt: '27 نوفمبر 2026',
    publishedDateIso: '2026-11-27',
    publishedRelative: 'منذ 15 دقيقة',
    status: 'available',
    statusLabel: STATUS_LABEL_MAP.available,
    vehicleRequired: 'قاطرة كبيرة (سطحة)',
    merchantName: 'مؤسسة الأمانة التجارية',
    merchantCity: 'الحديدة',
    merchantVerified: true,
    estimatedRate: '2,100,000 ر.ي',
    notes: 'يشترط طربال محكم ومقاوم للأمطار مع تسليم فوري في مستودع الستين.',
    specialRequirements: ['طربال محكم ومقاوم للأمطار', 'توثيق سند التسليم الإلكتروني'],
    coordinates: buildCoordinates('الحديدة', 'صنعاء'),
    attachments: [
      {
        id: 'ATT-2412-1',
        title: 'تغليف الطبليات قبل التحميل',
        caption: '48 طبلية مغلفة جاهزة في رصيف الصوامع',
        type: 'image',
        url: CARGO_PHOTO_DRY_FOOD,
      },
      {
        id: 'ATT-2412-2',
        title: 'بطاقة التحميل والتوزيع',
        caption: 'ترتيب الصناديق والأكياس حسب الوزن',
        type: 'image',
        url: CARGO_PHOTO_PACKAGING,
      },
    ],
  },
  {
    id: 'LOAD-2',
    loadNumber: 'HML-2411',
    cargoType: 'مواد غذائية مبردة',
    cargoDescription:
      'ألبان ومنتجات غذائية مبردة محفوظة في صناديق معزولة تتطلب ثبات درجة الحرارة عند +4 درجات.',
    cargoWeight: '22 طن',
    cargoWeightTons: 22,
    pickupCity: 'صنعاء',
    pickupRegion: 'المنطقة الصناعية',
    pickupPoint: 'صنعاء — المنطقة الصناعية',
    dropoffCity: 'عدن',
    dropoffRegion: 'ميناء المعلا',
    dropoffPoint: 'عدن — ميناء المعلا',
    loadingDateLabel: '28 نوفمبر 2026 — 10:30 ص',
    publishedAt: '27 نوفمبر 2026',
    publishedDateIso: '2026-11-27',
    publishedRelative: 'منذ 40 دقيقة',
    status: 'offer_review',
    statusLabel: STATUS_LABEL_MAP.offer_review,
    vehicleRequired: 'براد مبرد (+4°)',
    merchantName: 'شركة الرواد للتوريد',
    merchantCity: 'صنعاء',
    merchantVerified: true,
    estimatedRate: '1,950,000 ر.ي',
    notes: 'تم استلام 3 عروض من السائقين بانتظار اختيار العرض الأنسب وإتمام الإسناد.',
    specialRequirements: ['تبريد مستمر (+4° مئوية)', 'سجل قراءة الحرارة عند التسليم'],
    coordinates: buildCoordinates('صنعاء', 'عدن'),
    attachments: [
      {
        id: 'ATT-2411-1',
        title: 'حاويات التبريد المجهزة',
        caption: 'فحص جاهزية الصناديق قبل دخول البراد',
        type: 'image',
        url: CARGO_PHOTO_COLD_CHAIN,
      },
    ],
  },
  {
    id: 'LOAD-3',
    loadNumber: 'HML-2408',
    cargoType: 'منتجات غذائية معبأة',
    cargoDescription:
      'كراتين زيوت ومعلبات غذائية مغلفة على قواعد خشبية موجهة للتوزيع في المنطقة الحرة.',
    cargoWeight: '22 طن',
    cargoWeightTons: 22,
    pickupCity: 'صنعاء',
    pickupRegion: 'دوار المطار',
    pickupPoint: 'صنعاء — دوار المطار',
    dropoffCity: 'عدن',
    dropoffRegion: 'المنطقة الحرة',
    dropoffPoint: 'عدن — المنطقة الحرة',
    loadingDateLabel: '27 نوفمبر 2026 — 07:15 ص',
    publishedAt: '27 نوفمبر 2026',
    publishedDateIso: '2026-11-27',
    publishedRelative: 'منذ 3 ساعات',
    status: 'in_transit',
    statusLabel: STATUS_LABEL_MAP.in_transit,
    vehicleRequired: 'قاطرة بجوانب مغطاة',
    merchantName: 'مجموعة هائل التجارية',
    merchantCity: 'صنعاء',
    merchantVerified: true,
    estimatedRate: '2,050,000 ر.ي',
    notes: 'الشحنة في المسار عبر تعز الحوبان بقيادة السائق أحمد سالم الحاشدي.',
    specialRequirements: ['إغلاق الجوانب أثناء العبور', 'تحديث نقاط التفتيش'],
    coordinates: buildCoordinates('صنعاء', 'عدن'),
    attachments: [
      {
        id: 'ATT-2408-1',
        title: 'صورة التحميل في مستودع المطار',
        caption: 'تثبيت الحمولة داخل القاطرة',
        type: 'image',
        url: CARGO_PHOTO_DRY_FOOD,
      },
      {
        id: 'ATT-2408-2',
        title: 'ترتيب الكراتين والطبليات',
        caption: 'توزيع الحمولة على المحاور قبل الإغلاق',
        type: 'image',
        url: CARGO_PHOTO_PACKAGING,
      },
      {
        id: 'ATT-2408-3',
        title: 'فحص ختم الحماية والتبريد',
        caption: 'مراجعة سلامة التغليف قبل الانطلاق',
        type: 'image',
        url: CARGO_PHOTO_COLD_CHAIN,
      },
    ],
  },
  {
    id: 'LOAD-4',
    loadNumber: 'HML-2405',
    cargoType: 'حديد تسليح ومواد بناء',
    cargoDescription:
      'ربطات حديد تسليح بأطوال 12 متر ومستلزمات إنشائية مثبتة بسلاسل شد معتمدة.',
    cargoWeight: '28 طن',
    cargoWeightTons: 28,
    pickupCity: 'الحديدة',
    pickupRegion: 'رصيف 4',
    pickupPoint: 'الحديدة — رصيف 4',
    dropoffCity: 'صنعاء',
    dropoffRegion: 'مخازن السبعين',
    dropoffPoint: 'صنعاء — مخازن السبعين',
    loadingDateLabel: '26 نوفمبر 2026 — 09:00 ص',
    publishedAt: '26 نوفمبر 2026',
    publishedDateIso: '2026-11-26',
    publishedRelative: 'أمس • 04:15 م',
    status: 'in_transit',
    statusLabel: STATUS_LABEL_MAP.in_transit,
    vehicleRequired: 'قاطرة مفتوحة بسلاسل',
    merchantName: 'شركة بازرعة للمقاولات',
    merchantCity: 'صنعاء',
    merchantVerified: true,
    estimatedRate: '1,850,000 ر.ي',
    notes: 'عبرت نقطة مناخة وتواصل السير نحو صنعاء.',
    specialRequirements: ['سلاسل ربط فولاذية', 'فحص الأوزان المحورية'],
    coordinates: buildCoordinates('الحديدة', 'صنعاء'),
    attachments: [
      {
        id: 'ATT-2405-1',
        title: 'ربط الحديد على المقطورة',
        caption: 'فحص نقاط التثبيت قبل الانطلاق من الميناء',
        type: 'image',
        url: CARGO_PHOTO_STEEL_LOAD,
      },
    ],
  },
  {
    id: 'LOAD-5',
    loadNumber: 'HML-2399',
    cargoType: 'أدوية ومستلزمات طبية',
    cargoDescription:
      'محاليل وريدية وأدوية محفوظة في عبوات مبردة مختومة بشريط أمان المستودع الدوائي.',
    cargoWeight: '8 طن',
    cargoWeightTons: 8,
    pickupCity: 'صنعاء',
    pickupRegion: 'حي الصافية',
    pickupPoint: 'صنعاء — حي الصافية',
    dropoffCity: 'إب',
    dropoffRegion: 'المستودع الطبي',
    dropoffPoint: 'إب — المستودع الطبي',
    loadingDateLabel: '27 نوفمبر 2026 — 03:30 م',
    publishedAt: '26 نوفمبر 2026',
    publishedDateIso: '2026-11-26',
    publishedRelative: 'أمس • 01:30 م',
    status: 'awaiting_pickup',
    statusLabel: STATUS_LABEL_MAP.awaiting_pickup,
    vehicleRequired: 'دينا مبردة مغلقة',
    merchantName: 'الدولية للمستحضرات',
    merchantCity: 'صنعاء',
    merchantVerified: true,
    estimatedRate: '920,000 ر.ي',
    notes: 'تم إسناد السائق خالد الوادعي وجارٍ تجهيز بوابة التحميل.',
    specialRequirements: ['صندوق معزول ومختوم', 'أولوية التفريغ في بوابة المستودع'],
    coordinates: buildCoordinates('صنعاء', 'إب'),
    attachments: [
      {
        id: 'ATT-2399-1',
        title: 'عبوات المستلزمات الطبية',
        caption: 'تجهيز الصناديق المبردة في مستودع الصافية',
        type: 'image',
        url: CARGO_PHOTO_COLD_CHAIN,
      },
    ],
  },
  {
    id: 'LOAD-6',
    loadNumber: 'HML-2394',
    cargoType: 'أجهزة ومعدات تجارية',
    cargoDescription:
      'أجهزة تبريد ومعدات تجارية مغلفة في كراتين مقواة وحواجز حماية داخلية.',
    cargoWeight: '15 طن',
    cargoWeightTons: 15,
    pickupCity: 'عدن',
    pickupRegion: 'ميناء المعلا',
    pickupPoint: 'عدن — ميناء المعلا',
    dropoffCity: 'تعز',
    dropoffRegion: 'الحوبان',
    dropoffPoint: 'تعز — الحوبان',
    loadingDateLabel: '28 نوفمبر 2026 — 09:30 ص',
    publishedAt: '26 نوفمبر 2026',
    publishedDateIso: '2026-11-26',
    publishedRelative: 'أمس • 10:00 ص',
    status: 'available',
    statusLabel: STATUS_LABEL_MAP.available,
    vehicleRequired: 'شاحنة صندوق مغلق',
    merchantName: 'مؤسسة السلام للتجارة',
    merchantCity: 'عدن',
    merchantVerified: true,
    estimatedRate: '1,250,000 ر.ي',
    notes: 'شحنة مؤمنة في كراتين مقواة وجاهزة للتنافس.',
    specialRequirements: ['صندوق مغلق مقاوم للرطوبة', 'منع تكديس أكثر من طبقتين'],
    coordinates: buildCoordinates('عدن', 'تعز'),
    attachments: [],
  },
  {
    id: 'LOAD-7',
    loadNumber: 'HML-2388',
    cargoType: 'معدات ومضخات ري',
    cargoDescription:
      'مضخات مياه زراعية وأنابيب نقل مع ملحقات التركيب في صناديق خشبية.',
    cargoWeight: '14 طن',
    cargoWeightTons: 14,
    pickupCity: 'المكلا',
    pickupRegion: 'الميناء التجاري',
    pickupPoint: 'المكلا — الميناء التجاري',
    dropoffCity: 'سيئون',
    dropoffRegion: 'شارع المطار',
    dropoffPoint: 'سيئون — شارع المطار',
    loadingDateLabel: '25 نوفمبر 2026 — 08:30 ص',
    publishedAt: '25 نوفمبر 2026',
    publishedDateIso: '2026-11-25',
    publishedRelative: 'قبل يومين',
    status: 'completed',
    statusLabel: STATUS_LABEL_MAP.completed,
    vehicleRequired: 'سطحة متوسطة',
    merchantName: 'شركة الوادي الزراعية',
    merchantCity: 'حضرموت',
    merchantVerified: true,
    estimatedRate: '1,180,000 ر.ي',
    notes: 'تم التفريغ وتأكيد سند الاستلام الإلكتروني بنجاح.',
    specialRequirements: ['تثبيت القواعد الخشبية'],
    coordinates: buildCoordinates('المكلا', 'سيئون'),
    attachments: [
      {
        id: 'ATT-2388-1',
        title: 'حالة الشحنة عند التسليم',
        caption: 'توثيق الاستلام في مستودع سيئون',
        type: 'image',
        url: CARGO_PHOTO_PACKAGING,
      },
    ],
  },
]

const EXTRA_ROUTE_TEMPLATES: RouteTemplate[] = [
  {
    pickupCity: 'عدن',
    pickupRegion: 'المنطقة الحرة',
    dropoffCity: 'صنعاء',
    dropoffRegion: 'مخازن الحصبة',
    cargoType: 'مواد غذائية جافة',
    cargoDescription: 'شحنة سكر وأرز معبأة في أكياس قياسية ومغطاة بطربال واقٍ.',
    cargoWeightTons: 26,
    vehicleRequired: 'قاطرة كبيرة (سطحة)',
    merchantName: 'شركة النخبة للاستيراد',
    merchantCity: 'عدن',
    estimatedRate: '2,150,000 ر.ي',
    specialRequirements: ['تغطية محكمة طوال المسار'],
    attachments: [
      {
        id: 'ATT-TPL-1',
        title: 'معاينة الأكياس والطبليات',
        caption: 'رصّ منتظم في ساحة التحميل',
        type: 'image',
        url: CARGO_PHOTO_DRY_FOOD,
      },
    ],
  },
  {
    pickupCity: 'الحديدة',
    pickupRegion: 'حي الميناء',
    dropoffCity: 'إب',
    dropoffRegion: 'المدخل الشمالي',
    cargoType: 'حديد تسليح ومواد بناء',
    cargoDescription: 'أسمنت وحديد تسليح ومواد تشطيب مخصصة لمشاريع البنية التحتية.',
    cargoWeightTons: 30,
    vehicleRequired: 'قاطرة مفتوحة بسلاسل',
    merchantName: 'مؤسسة البناء الحديث',
    merchantCity: 'الحديدة',
    estimatedRate: '1,780,000 ر.ي',
    specialRequirements: ['توزيع متوازن للحمولة', 'سلاسل شد مزدوجة'],
    attachments: [
      {
        id: 'ATT-TPL-2',
        title: 'تجهيز ربطات الحديد',
        caption: 'فحص السلامة قبل الخروج من الساحة',
        type: 'image',
        url: CARGO_PHOTO_STEEL_LOAD,
      },
    ],
  },
  {
    pickupCity: 'صنعاء',
    pickupRegion: 'عصر — المنطقة الصناعية',
    dropoffCity: 'مأرب',
    dropoffRegion: 'المدينة التجارية',
    cargoType: 'أجهزة ومعدات تجارية',
    cargoDescription: 'منظومات طاقة شمسية وألواح مجمعة داخل هياكل خشبية مبطنة.',
    cargoWeightTons: 12,
    vehicleRequired: 'شاحنة صندوق مغلق',
    merchantName: 'رواد الطاقة المستدامة',
    merchantCity: 'صنعاء',
    estimatedRate: '1,340,000 ر.ي',
    specialRequirements: ['حماية ضد الاهتزاز', 'تخزين جاف تماماً'],
    attachments: [
      {
        id: 'ATT-TPL-3',
        title: 'صناديق الحماية الخشبية',
        caption: 'تغليف مقاوم للصدمات',
        type: 'image',
        url: CARGO_PHOTO_PACKAGING,
      },
    ],
  },
  {
    pickupCity: 'المكلا',
    pickupRegion: 'فوة الصناعية',
    dropoffCity: 'عدن',
    dropoffRegion: 'خور مكسر',
    cargoType: 'مواد غذائية مبردة',
    cargoDescription: 'أسماك ومنتجات بحرية مجمدة تتطلب وحدة تبريد عميق (-18°).',
    cargoWeightTons: 18,
    vehicleRequired: 'براد تجميد (-18°)',
    merchantName: 'شركة حضرموت للثروة البحرية',
    merchantCity: 'المكلا',
    estimatedRate: '2,400,000 ر.ي',
    specialRequirements: ['تجميد مستمر -18°', 'متابعة فورية لدرجة التبريد'],
    attachments: [
      {
        id: 'ATT-TPL-4',
        title: 'صناديق التجميد المعزولة',
        caption: 'جاهزة للنقل المبرد',
        type: 'image',
        url: CARGO_PHOTO_COLD_CHAIN,
      },
    ],
  },
  {
    pickupCity: 'تعز',
    pickupRegion: 'منطقة الحوبان',
    dropoffCity: 'صنعاء',
    dropoffRegion: 'شارع الخمسين',
    cargoType: 'منتجات غذائية معبأة',
    cargoDescription: 'بسكويت ومشروبات وعصائر معبأة في كراتين متراصة.',
    cargoWeightTons: 20,
    vehicleRequired: 'قاطرة بجوانب مغطاة',
    merchantName: 'مجموعة الصناعات الوطنية',
    merchantCity: 'تعز',
    estimatedRate: '1,620,000 ر.ي',
    specialRequirements: ['حماية من أشعة الشمس المباشرة'],
    attachments: [],
  },
  {
    pickupCity: 'ذمار',
    pickupRegion: 'السوق المركزي',
    dropoffCity: 'عدن',
    dropoffRegion: 'سوق المنصورة',
    cargoType: 'محاصيل زراعية ومعدات',
    cargoDescription: 'بطاطس وبصل ومحاصيل موسمية في صناديق مهواة للتسويق.',
    cargoWeightTons: 16,
    vehicleRequired: 'دينا مفتوحة مهواة',
    merchantName: 'تعاونية المرتفعات الزراعية',
    merchantCity: 'ذمار',
    estimatedRate: '1,420,000 ر.ي',
    specialRequirements: ['تهوية جيدة أثناء الرحلة'],
    attachments: [],
  },
  {
    pickupCity: 'صنعاء',
    pickupRegion: 'حدة — المستودع المركزي',
    dropoffCity: 'تعز',
    dropoffRegion: 'المدينة',
    cargoType: 'أدوية ومستلزمات طبية',
    cargoDescription: 'مستلزمات مخبرية وأدوية حساسة للحرارة مع جهاز تتبع حراري.',
    cargoWeightTons: 9,
    vehicleRequired: 'دينا مبردة مغلقة',
    merchantName: 'الشركة اليمنية للأدوية',
    merchantCity: 'صنعاء',
    estimatedRate: '1,100,000 ر.ي',
    specialRequirements: ['حفظ بين +2° و+8°', 'إشعار وصول مسبق'],
    attachments: [
      {
        id: 'ATT-TPL-5',
        title: 'تجهيز الصناديق الدوائية',
        caption: 'مغلفة بملصقات التتبع الحراري',
        type: 'image',
        url: CARGO_PHOTO_COLD_CHAIN,
      },
    ],
  },
  {
    pickupCity: 'شبوة',
    pickupRegion: 'عتق الصناعية',
    dropoffCity: 'المكلا',
    dropoffRegion: 'ميناء المكلا',
    cargoType: 'معدات ومضخات ري',
    cargoDescription: 'مولدات ومضخات ثقيلة مغلفة على زلاجات معدنية.',
    cargoWeightTons: 19,
    vehicleRequired: 'سطحة متوسطة',
    merchantName: 'مؤسسة الشرق للتوريدات',
    merchantCity: 'شبوة',
    estimatedRate: '1,580,000 ر.ي',
    specialRequirements: ['رافعة متوفرة في نقطة التفريغ'],
    attachments: [
      {
        id: 'ATT-TPL-6',
        title: 'تثبيت المعدات على السطحة',
        caption: 'تأمين الأربطة الجانبية',
        type: 'image',
        url: CARGO_PHOTO_STEEL_LOAD,
      },
    ],
  },
]

const DATE_SLOTS: {
  publishedAt: string
  publishedDateIso: string
  publishedRelative: string
  loadingDateLabel: string
}[] = [
  {
    publishedAt: '25 نوفمبر 2026',
    publishedDateIso: '2026-11-25',
    publishedRelative: 'قبل يومين',
    loadingDateLabel: '26 نوفمبر 2026 — 08:30 ص',
  },
  {
    publishedAt: '24 نوفمبر 2026',
    publishedDateIso: '2026-11-24',
    publishedRelative: 'قبل 3 أيام',
    loadingDateLabel: '25 نوفمبر 2026 — 11:00 ص',
  },
  {
    publishedAt: '23 نوفمبر 2026',
    publishedDateIso: '2026-11-23',
    publishedRelative: 'قبل 4 أيام',
    loadingDateLabel: '24 نوفمبر 2026 — 02:00 م',
  },
  {
    publishedAt: '21 نوفمبر 2026',
    publishedDateIso: '2026-11-21',
    publishedRelative: 'قبل 6 أيام',
    loadingDateLabel: '22 نوفمبر 2026 — 07:30 ص',
  },
  {
    publishedAt: '19 نوفمبر 2026',
    publishedDateIso: '2026-11-19',
    publishedRelative: 'قبل 8 أيام',
    loadingDateLabel: '20 نوفمبر 2026 — 09:00 ص',
  },
  {
    publishedAt: '15 نوفمبر 2026',
    publishedDateIso: '2026-11-15',
    publishedRelative: 'قبل 12 يوماً',
    loadingDateLabel: '16 نوفمبر 2026 — 10:00 ص',
  },
  {
    publishedAt: '11 نوفمبر 2026',
    publishedDateIso: '2026-11-11',
    publishedRelative: 'قبل 16 يوماً',
    loadingDateLabel: '12 نوفمبر 2026 — 08:00 ص',
  },
]

/**
 * Generates an exact dataset whose status distribution matches the Dashboard KPIs 1-to-1:
 * - TransportOffice: available=24, offer_review=12, awaiting_pickup=4, in_transit=8, completed=36 (Total = 84)
 * - TransportCompany: available=31, offer_review=16, awaiting_pickup=5, in_transit=11, completed=54 (Total = 117)
 */
function buildLoadsForEntity(entityKind: EntityKind): EntityLoadsDataset {
  const dash = DASHBOARD_DATASETS[entityKind]
  const targetCounts: Record<LoadOperationalStatus, number> = {
    available: dash.kpis.find((k) => k.id === 'available_loads')?.value ?? 24,
    offer_review: dash.kpis.find((k) => k.id === 'active_requests')?.value ?? 12,
    awaiting_pickup: entityKind === 'TransportCompany' ? 5 : 4,
    in_transit: dash.kpis.find((k) => k.id === 'ongoing_operations')?.value ?? 8,
    completed: dash.kpis.find((k) => k.id === 'completed_operations')?.value ?? 36,
  }

  const remaining: Record<LoadOperationalStatus, number> = { ...targetCounts }
  const loads: LoadListItem[] = CORE_LOADS.map((item) => {
    remaining[item.status] = Math.max(0, remaining[item.status] - 1)
    return item
  })

  const statusOrder: LoadOperationalStatus[] = [
    'available',
    'offer_review',
    'awaiting_pickup',
    'in_transit',
    'completed',
  ]

  let seqNumber = 2387
  let indexCounter = 0

  // Interleave statuses deterministically so initial pages show diverse realistic rows
  while (Object.values(remaining).some((count) => count > 0)) {
    for (const status of statusOrder) {
      if (remaining[status] <= 0) continue

      remaining[status] -= 1
      const tpl = EXTRA_ROUTE_TEMPLATES[indexCounter % EXTRA_ROUTE_TEMPLATES.length]
      const dateSlot = DATE_SLOTS[indexCounter % DATE_SLOTS.length]
      const loadCode = `HML-${seqNumber}`
      const hasCoordinates = indexCounter % 6 !== 5

      loads.push({
        id: `LOAD-${indexCounter + 100}`,
        loadNumber: loadCode,
        cargoType: tpl.cargoType,
        cargoDescription: tpl.cargoDescription,
        cargoWeight: `${tpl.cargoWeightTons} طن`,
        cargoWeightTons: tpl.cargoWeightTons,
        pickupCity: tpl.pickupCity,
        pickupRegion: tpl.pickupRegion,
        pickupPoint: `${tpl.pickupCity} — ${tpl.pickupRegion}`,
        dropoffCity: tpl.dropoffCity,
        dropoffRegion: tpl.dropoffRegion,
        dropoffPoint: `${tpl.dropoffCity} — ${tpl.dropoffRegion}`,
        loadingDateLabel: dateSlot.loadingDateLabel,
        publishedAt: dateSlot.publishedAt,
        publishedDateIso: dateSlot.publishedDateIso,
        publishedRelative: dateSlot.publishedRelative,
        status,
        statusLabel: STATUS_LABEL_MAP[status],
        vehicleRequired: tpl.vehicleRequired,
        merchantName: tpl.merchantName,
        merchantCity: tpl.merchantCity,
        merchantVerified: true,
        estimatedRate: tpl.estimatedRate,
        notes: `${tpl.cargoDescription} مسار النقل: ${tpl.pickupCity} ← ${tpl.dropoffCity}.`,
        specialRequirements: tpl.specialRequirements,
        coordinates: hasCoordinates ? buildCoordinates(tpl.pickupCity, tpl.dropoffCity) : undefined,
        attachments: tpl.attachments.map((att, attIdx) => ({
          ...att,
          id: `${loadCode}-ATT-${attIdx + 1}`,
        })),
      })

      seqNumber -= 1
      indexCounter += 1
    }
  }

  const summaryCounts: LoadsSummaryCounts = {
    total: loads.length,
    available: targetCounts.available,
    offerReview: targetCounts.offer_review,
    awaitingPickup: targetCounts.awaiting_pickup,
    inTransit: targetCounts.in_transit,
    completed: targetCounts.completed,
  }

  const pickupCities = Array.from(new Set(loads.map((l) => l.pickupCity)))
  const dropoffCities = Array.from(new Set(loads.map((l) => l.dropoffCity)))
  const cargoTypes = Array.from(new Set(loads.map((l) => l.cargoType)))

  return {
    entityKind,
    summaryCounts,
    loads,
    pickupCities,
    dropoffCities,
    cargoTypes,
  }
}

const DATASET_CACHE: Record<EntityKind, EntityLoadsDataset> = {
  TransportOffice: buildLoadsForEntity('TransportOffice'),
  TransportCompany: buildLoadsForEntity('TransportCompany'),
}

export function getLoadsDataset(entityKind: EntityKind): EntityLoadsDataset {
  return DATASET_CACHE[entityKind]
}
