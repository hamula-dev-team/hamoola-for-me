import { useState, useEffect, useCallback } from 'react'
import { INITIAL_ORDERS } from '../../features/orders/data/mockOrdersData'
import type { TransportOrder } from '../../features/orders/types/order.types'
import {
  DEFAULT_DEV_OFFICE_NAME,
  DEFAULT_OFFICE_LOGO_DATA_URL,
} from '../utils/officeDisplay'

// ─── Types ────────────────────────────────────────────────────────────────────

export type DriverStatus = 'available' | 'on_trip' | 'offline'

export interface OfficeDriver {
  id: string
  name: string
  phone: string
  vehicleType: string
  vehicleModel: string
  plateNumber: string
  capacity: string
  bodyType: string
  status: DriverStatus
  currentTripId?: string
  rating: number
  completedTrips: number
  location: string
  city: string
  governorate: string
  lastLocationUpdate: string
  inMyNetwork: boolean
  vouchedByOffice: boolean
  vouchCount: number
  joinedNetwork: string | null
  mapX: number
  mapY: number
}

export type TripStatus =
  | 'waiting_loading'
  | 'loaded'
  | 'in_transit'
  | 'at_checkpoint'
  | 'at_destination'
  | 'delivered'
  | 'completed'
  | 'cancelled'

export interface TripCheckpoint {
  name: string
  role: string
  location: string
  time: string
  status: 'completed' | 'current' | 'pending'
  note: string
}

export interface OfficeTrip {
  id: string
  requestId: string
  merchantName: string
  cargo: string
  cargoType: string
  weight: string
  origin: string
  pickup: string
  destination: string
  dropoff: string
  driverId: string
  driverName: string
  driverPhone: string
  driverRating: number
  vehicleType: string
  vehicleModel: string
  plateNumber: string
  date: string
  startedAt: string
  estimatedArrival: string
  agreedPrice: number
  currency: string
  status: TripStatus
  lastKnownLocation: string
  lastLocationUpdate: string
  checkpoints: TripCheckpoint[]
}

export interface WalletProvider {
  id: string
  name: string
  accountNumber: string
  type: 'electronic_wallet' | 'bank_account'
}

export type TopupRequestStatus = 'pending_review' | 'approved' | 'rejected'

export interface TopupRequest {
  id: string
  walletProviderId: string
  providerName: string
  accountNumber: string
  amount: number
  currency: string
  referenceNumber: string
  status: TopupRequestStatus
  createdAt: string
  reviewedAt?: string | null
  rejectionReason?: string | null
}

export type TransactionType = 'deposit' | 'driver_payment' | 'withdrawal' | 'refund'
export type TransactionStatus = 'completed' | 'pending' | 'rejected'

export interface WalletTransaction {
  id: string
  type: TransactionType
  title: string
  relatedTrip?: string | null
  relatedRequest?: string | null
  payer: string
  beneficiary: string
  channel: string
  amount: number
  currency: string
  status: TransactionStatus
  date: string
  time: string
  referenceNo: string
  description: string
}

export type NotificationType = 'offer' | 'wallet' | 'trip' | 'order' | 'network'

export interface OfficeNotification {
  id: string
  title: string
  message: string
  type: NotificationType
  time: string
  unread: boolean
  targetPath?: string
}

export interface OfficeSettingsPreferences {
  officeName: string
  officeLogoUrl: string
  city: string
  branches: string
  operationalNotes: string
  notifyNewOffers: boolean
  notifyTripUpdates: boolean
  notifyWalletChanges: boolean
}

export interface OfficePreviewData {
  drivers: OfficeDriver[]
  trips: OfficeTrip[]
  walletBalance: number
  heldDeposits: number
  walletCurrency: string
  walletProviders: WalletProvider[]
  topupRequests: TopupRequest[]
  transactions: WalletTransaction[]
  notifications: OfficeNotification[]
  preferences: OfficeSettingsPreferences
}

// ─── Initial Seed Data (Unified Preview Store) ───────────────────────────────

const INITIAL_DRIVERS: OfficeDriver[] = [
  {
    id: 'DRV-201',
    name: 'أحمد سالم الحاشدي',
    phone: '+967 777 890 123',
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'فولفو FH540 — 2022',
    plateNumber: '14-8891 نقل',
    capacity: '30 طن',
    bodyType: 'سطحة بجوانب',
    status: 'available',
    rating: 4.9,
    completedTrips: 48,
    location: 'صنعاء — ذهبان',
    city: 'ذهبان',
    governorate: 'صنعاء',
    lastLocationUpdate: 'منذ 25 دقيقة',
    inMyNetwork: true,
    vouchedByOffice: true,
    vouchCount: 4,
    joinedNetwork: '2026-04-10',
    mapX: 42,
    mapY: 36,
  },
  {
    id: 'DRV-202',
    name: 'محمد عبدالله الشرعبي',
    phone: '+967 771 234 567',
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'مان TGS — 2021',
    plateNumber: '22-4410 نقل',
    capacity: '28 طن',
    bodyType: 'سطحة مفتوحة',
    status: 'on_trip',
    currentTripId: 'TRIP-002',
    rating: 4.7,
    completedTrips: 62,
    location: 'الحديدة — باجل',
    city: 'باجل',
    governorate: 'الحديدة',
    lastLocationUpdate: 'منذ 18 دقيقة',
    inMyNetwork: true,
    vouchedByOffice: true,
    vouchCount: 5,
    joinedNetwork: '2026-03-20',
    mapX: 24,
    mapY: 44,
  },
  {
    id: 'DRV-203',
    name: 'علي حسن المقطري',
    phone: '+967 775 112 233',
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'مرسيدس أكتروس — 2020',
    plateNumber: '11-5567 نقل',
    capacity: '32 طن',
    bodyType: 'سطحة بجوانب',
    status: 'available',
    rating: 4.8,
    completedTrips: 55,
    location: 'عدن — دار سعد',
    city: 'دار سعد',
    governorate: 'عدن',
    lastLocationUpdate: 'منذ 45 دقيقة',
    inMyNetwork: true,
    vouchedByOffice: true,
    vouchCount: 6,
    joinedNetwork: '2026-03-22',
    mapX: 47,
    mapY: 82,
  },
  {
    id: 'DRV-204',
    name: 'خالد ناصر الوادعي',
    phone: '+967 773 998 877',
    vehicleType: 'دينا (شاحنة صغيرة)',
    vehicleModel: 'إيسوزو NPR — 2023',
    plateNumber: '16-3321 نقل',
    capacity: '8 طن',
    bodyType: 'صندوق مغلق',
    status: 'on_trip',
    currentTripId: 'TRIP-004',
    rating: 4.6,
    completedTrips: 34,
    location: 'إب — يريم',
    city: 'يريم',
    governorate: 'إب',
    lastLocationUpdate: 'منذ 35 دقيقة',
    inMyNetwork: true,
    vouchedByOffice: true,
    vouchCount: 3,
    joinedNetwork: '2026-05-01',
    mapX: 42,
    mapY: 58,
  },
  {
    id: 'DRV-205',
    name: 'فهد صالح العمري',
    phone: '+967 770 445 566',
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'سكانيا R450 — 2019',
    plateNumber: '18-7743 نقل',
    capacity: '30 طن',
    bodyType: 'سطحة بشبك',
    status: 'available',
    rating: 4.5,
    completedTrips: 41,
    location: 'صنعاء — الستين الجنوبي',
    city: 'الستين',
    governorate: 'صنعاء',
    lastLocationUpdate: 'منذ 20 دقيقة',
    inMyNetwork: true,
    vouchedByOffice: false,
    vouchCount: 2,
    joinedNetwork: '2026-06-15',
    mapX: 41,
    mapY: 41,
  },
  {
    id: 'DRV-206',
    name: 'سامي أحمد بن حيدر',
    phone: '+967 772 334 455',
    vehicleType: 'صهريج وقود',
    vehicleModel: 'مرسيدس أكتروس صهريج — 2021',
    plateNumber: '19-6620 نقل',
    capacity: '32 طن',
    bodyType: 'صهريج',
    status: 'on_trip',
    currentTripId: 'TRIP-005',
    rating: 4.8,
    completedTrips: 52,
    location: 'مأرب — العبر',
    city: 'العبر',
    governorate: 'مأرب',
    lastLocationUpdate: 'منذ 45 دقيقة',
    inMyNetwork: true,
    vouchedByOffice: true,
    vouchCount: 4,
    joinedNetwork: '2026-04-18',
    mapX: 60,
    mapY: 41,
  },
  {
    id: 'DRV-207',
    name: 'عبدالرحمن قاسم الصبري',
    phone: '+967 774 667 788',
    vehicleType: 'براد مبرد',
    vehicleModel: 'فولفو FM400 — 2020',
    plateNumber: '15-9932 نقل',
    capacity: '24 طن',
    bodyType: 'براد',
    status: 'offline',
    rating: 4.4,
    completedTrips: 29,
    location: 'الحديدة — الحوك',
    city: 'الحوك',
    governorate: 'الحديدة',
    lastLocationUpdate: 'أمس 18:00',
    inMyNetwork: true,
    vouchedByOffice: false,
    vouchCount: 1,
    joinedNetwork: '2026-07-20',
    mapX: 20,
    mapY: 46,
  },
  {
    id: 'DRV-208',
    name: 'ياسر محمد الجبري',
    phone: '+967 776 554 433',
    vehicleType: 'دينا (شاحنة صغيرة)',
    vehicleModel: 'ميتسوبيشي كانتر — 2022',
    plateNumber: '33-8845 نقل',
    capacity: '6 طن',
    bodyType: 'سطحة صغيرة',
    status: 'available',
    rating: 4.2,
    completedTrips: 15,
    location: 'صنعاء — الحصبة',
    city: 'الحصبة',
    governorate: 'صنعاء',
    lastLocationUpdate: 'منذ 3 ساعات',
    inMyNetwork: true,
    vouchedByOffice: true,
    vouchCount: 2,
    joinedNetwork: '2026-09-01',
    mapX: 43,
    mapY: 37,
  },
  {
    id: 'DRV-209',
    name: 'توفيق عبدالله العولقي',
    phone: '+967 779 110 220',
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'مان TGX — 2023',
    plateNumber: '21-7788 نقل',
    capacity: '28 طن',
    bodyType: 'سطحة بجوانب',
    status: 'on_trip',
    currentTripId: 'TRIP-006',
    rating: 4.9,
    completedTrips: 71,
    location: 'ذمار — معبر',
    city: 'معبر',
    governorate: 'ذمار',
    lastLocationUpdate: 'منذ 15 دقيقة',
    inMyNetwork: true,
    vouchedByOffice: true,
    vouchCount: 5,
    joinedNetwork: '2026-02-14',
    mapX: 43,
    mapY: 51,
  },
  {
    id: 'DRV-210',
    name: 'منير سيف العديني',
    phone: '+967 773 224 466',
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'مرسيدس أكتروس — 2022',
    plateNumber: '14-1122 نقل',
    capacity: '30 طن',
    bodyType: 'سطحة مفتوحة',
    status: 'available',
    rating: 4.7,
    completedTrips: 39,
    location: 'صنعاء — شملان',
    city: 'شملان',
    governorate: 'صنعاء',
    lastLocationUpdate: 'منذ 40 دقيقة',
    inMyNetwork: true,
    vouchedByOffice: true,
    vouchCount: 3,
    joinedNetwork: '2026-05-20',
    mapX: 39,
    mapY: 37,
  },
  {
    id: 'DRV-211',
    name: 'بلال نبيل الزبيري',
    phone: '+967 778 443 322',
    vehicleType: 'براد مبرد',
    vehicleModel: 'سكانيا P380 — 2021',
    plateNumber: '17-6655 نقل',
    capacity: '26 طن',
    bodyType: 'براد',
    status: 'available',
    rating: 4.8,
    completedTrips: 44,
    location: 'تعز — الحوبان',
    city: 'الحوبان',
    governorate: 'تعز',
    lastLocationUpdate: 'منذ 50 دقيقة',
    inMyNetwork: true,
    vouchedByOffice: true,
    vouchCount: 4,
    joinedNetwork: '2026-04-05',
    mapX: 38,
    mapY: 71,
  },
  {
    id: 'DRV-212',
    name: 'هشام عمر باوزير',
    phone: '+967 770 889 900',
    vehicleType: 'صهريج وقود',
    vehicleModel: 'فولفو FMX — 2020',
    plateNumber: '29-4433 نقل',
    capacity: '34 طن',
    bodyType: 'صهريج',
    status: 'offline',
    rating: 4.5,
    completedTrips: 30,
    location: 'حضرموت — المكلا',
    city: 'المكلا',
    governorate: 'حضرموت',
    lastLocationUpdate: 'منذ 5 ساعات',
    inMyNetwork: true,
    vouchedByOffice: true,
    vouchCount: 3,
    joinedNetwork: '2026-06-01',
    mapX: 74,
    mapY: 59,
  },
  {
    id: 'DRV-213',
    name: 'مروان سعيد الأهدل',
    phone: '+967 771 998 811',
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'فولفو FH — 2021',
    plateNumber: '12-9901 نقل',
    capacity: '30 طن',
    bodyType: 'سطحة بجوانب',
    status: 'available',
    rating: 4.8,
    completedTrips: 58,
    location: 'صنعاء — جولة آية',
    city: 'جولة آية',
    governorate: 'صنعاء',
    lastLocationUpdate: 'منذ 10 دقائق',
    inMyNetwork: false,
    vouchedByOffice: false,
    vouchCount: 3,
    joinedNetwork: null,
    mapX: 44,
    mapY: 38,
  },
  {
    id: 'DRV-216',
    name: 'صلاح مهدي القطيبي',
    phone: '+967 777 339 911',
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'سكانيا R500 — 2023',
    plateNumber: '28-1155 نقل',
    capacity: '32 طن',
    bodyType: 'سطحة مفتوحة',
    status: 'on_trip',
    currentTripId: 'TRIP-007',
    rating: 4.9,
    completedTrips: 66,
    location: 'عدن — الشيخ عثمان',
    city: 'الشيخ عثمان',
    governorate: 'عدن',
    lastLocationUpdate: 'منذ 20 دقيقة',
    inMyNetwork: false,
    vouchedByOffice: false,
    vouchCount: 5,
    joinedNetwork: null,
    mapX: 49,
    mapY: 81,
  },
  {
    id: 'DRV-226',
    name: 'طارق فؤاد الكثيري',
    phone: '+967 771 440 099',
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'فولفو FH — 2020',
    plateNumber: '29-1100 نقل',
    capacity: '30 طن',
    bodyType: 'سطحة مفتوحة',
    status: 'available',
    rating: 4.8,
    completedTrips: 54,
    location: 'حضرموت — سيئون',
    city: 'سيئون',
    governorate: 'حضرموت',
    lastLocationUpdate: 'منذ ساعة',
    inMyNetwork: false,
    vouchedByOffice: false,
    vouchCount: 3,
    joinedNetwork: null,
    mapX: 78,
    mapY: 52,
  },
  {
    id: 'DRV-223',
    name: 'أمين يحيى الماوري',
    phone: '+967 772 447 711',
    vehicleType: 'صهريج وقود',
    vehicleModel: 'مرسيدس أكتروس — 2020',
    plateNumber: '25-9966 نقل',
    capacity: '32 طن',
    bodyType: 'صهريج',
    status: 'available',
    rating: 4.7,
    completedTrips: 48,
    location: 'مأرب — المدينة',
    city: 'المدينة',
    governorate: 'مأرب',
    lastLocationUpdate: 'منذ 40 دقيقة',
    inMyNetwork: false,
    vouchedByOffice: false,
    vouchCount: 3,
    joinedNetwork: null,
    mapX: 58,
    mapY: 37,
  },
]

const INITIAL_TRIPS: OfficeTrip[] = [
  {
    id: 'TRIP-001',
    requestId: 'REQ-3021',
    merchantName: 'مؤسسة الأمانة للتجارة الغذائية',
    cargo: 'مواد غذائية (أرز وسكر ودقيق)',
    cargoType: 'مواد غذائية',
    weight: '22 طن',
    origin: 'صنعاء',
    pickup: 'صنعاء — المنطقة الصناعية',
    destination: 'عدن',
    dropoff: 'عدن — ميناء المعلا',
    driverId: 'DRV-201',
    driverName: 'أحمد سالم الحاشدي',
    driverPhone: '+967 777 890 123',
    driverRating: 4.9,
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'فولفو FH540 — 2022',
    plateNumber: '14-8891 نقل',
    date: '20 سبتمبر 2026',
    startedAt: '20 سبتمبر — 08:00',
    estimatedArrival: '20 سبتمبر — 20:00',
    agreedPrice: 145000,
    currency: 'ريال',
    status: 'in_transit',
    lastKnownLocation: 'تعز — الحوبان',
    lastLocationUpdate: 'منذ 18 دقيقة',
    checkpoints: [
      {
        name: 'صنعاء',
        role: 'نقطة الانطلاق',
        location: 'المنطقة الصناعية',
        time: '20 سبتمبر — 09:40',
        status: 'completed',
        note: 'اكتمال التحميل والوزن وإصدار إذن المرور.',
      },
      {
        name: 'ذمار',
        role: 'نقطة توقف وتفتيش',
        location: 'المدخل الشمالي — معبر',
        time: '20 سبتمبر — 10:45',
        status: 'completed',
        note: 'مطابقة أوراق الحمولة والمرور السلس.',
      },
      {
        name: 'إب',
        role: 'نقطة توقف',
        location: 'نقيل سمارة',
        time: '20 سبتمبر — 11:35',
        status: 'completed',
        note: 'استراحة قصيرة وتفقد أحزمة الربط.',
      },
      {
        name: 'تعز',
        role: 'آخر موقع مسجل',
        location: 'الحوبان',
        time: '20 سبتمبر — 12:15',
        status: 'current',
        note: 'إفادة السائق: حركة السير اعتيادية والمسير مستمر.',
      },
      {
        name: 'عدن',
        role: 'الوجهة النهائية',
        location: 'ميناء المعلا — مخازن رقم 3',
        time: 'متوقع 20:00',
        status: 'pending',
        note: 'بانتظار التفريغ وتوقيع سند التسليم.',
      },
    ],
  },
  {
    id: 'TRIP-002',
    requestId: 'REQ-3022',
    merchantName: 'شركة بازرعة لمواد البناء',
    cargo: 'حديد تسليح وإسمنت مقاوم',
    cargoType: 'مواد بناء',
    weight: '28 طن',
    origin: 'مأرب',
    pickup: 'مأرب — المدينة الصناعية',
    destination: 'الحديدة',
    dropoff: 'الحديدة — مخازن الكيلو 7',
    driverId: 'DRV-202',
    driverName: 'محمد عبدالله الشرعبي',
    driverPhone: '+967 771 234 567',
    driverRating: 4.7,
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'مان TGS — 2021',
    plateNumber: '22-4410 نقل',
    date: '20 سبتمبر 2026',
    startedAt: '20 سبتمبر — 10:00',
    estimatedArrival: '21 سبتمبر — 15:00',
    agreedPrice: 178000,
    currency: 'ريال',
    status: 'waiting_loading',
    lastKnownLocation: 'مأرب — ساحة انتظار الشاحنات',
    lastLocationUpdate: 'منذ 30 دقيقة',
    checkpoints: [
      {
        name: 'مأرب',
        role: 'نقطة الانطلاق',
        location: 'ساحة الانتظار',
        time: '20 سبتمبر — 10:15',
        status: 'current',
        note: 'الشاحنة جاهزة للدخول إلى خط التحميل.',
      },
      {
        name: 'صنعاء',
        role: 'نقطة مسار',
        location: 'بني حشيش',
        time: 'متوقع اليوم 17:00',
        status: 'pending',
        note: 'محطة استراحة وتفقد.',
      },
      {
        name: 'الحديدة',
        role: 'الوجهة النهائية',
        location: 'الكيلو 7',
        time: 'متوقع غداً 15:00',
        status: 'pending',
        note: 'التفريغ وتوقيع سند التسليم.',
      },
    ],
  },
  {
    id: 'TRIP-003',
    requestId: 'REQ-3027',
    merchantName: 'مؤسسة السلام للملابس والأقمشة',
    cargo: 'أقمشة ومنسوجات مستوردة',
    cargoType: 'بضائع تجارية',
    weight: '12 طن',
    origin: 'عدن',
    pickup: 'عدن — ميناء المعلا',
    destination: 'صنعاء',
    dropoff: 'صنعاء — باب اليمن',
    driverId: 'DRV-203',
    driverName: 'علي حسن المقطري',
    driverPhone: '+967 775 112 233',
    driverRating: 4.8,
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'مرسيدس أكتروس — 2020',
    plateNumber: '11-5567 نقل',
    date: '19 سبتمبر 2026',
    startedAt: '19 سبتمبر — 07:00',
    estimatedArrival: '20 سبتمبر — 10:30',
    agreedPrice: 135000,
    currency: 'ريال',
    status: 'delivered',
    lastKnownLocation: 'صنعاء — باب اليمن',
    lastLocationUpdate: 'منذ ساعتين',
    checkpoints: [
      {
        name: 'عدن',
        role: 'نقطة الانطلاق',
        location: 'ميناء المعلا',
        time: '19 سبتمبر — 08:15',
        status: 'completed',
        note: 'اكتمال التحميل وإغلاق الطربال.',
      },
      {
        name: 'تعز',
        role: 'نقطة تفتيش',
        location: 'الحوبان',
        time: '19 سبتمبر — 14:30',
        status: 'completed',
        note: 'مرور اعتيادي.',
      },
      {
        name: 'صنعاء',
        role: 'الوجهة والتسليم',
        location: 'باب اليمن',
        time: '20 سبتمبر — 10:30',
        status: 'completed',
        note: 'تم التفريغ الكامل وتوقيع سند الاستلام.',
      },
    ],
  },
  {
    id: 'TRIP-004',
    requestId: 'REQ-3026',
    merchantName: 'شركة الوحدة للأجهزة التجارية',
    cargo: 'أجهزة كهربائية وتجهيزات مكتبية',
    cargoType: 'بضائع تجارية',
    weight: '8 طن',
    origin: 'تعز',
    pickup: 'تعز — الحوبان',
    destination: 'صنعاء',
    dropoff: 'صنعاء — شارع خولان',
    driverId: 'DRV-204',
    driverName: 'خالد ناصر الوادعي',
    driverPhone: '+967 773 998 877',
    driverRating: 4.6,
    vehicleType: 'دينا (شاحنة صغيرة)',
    vehicleModel: 'إيسوزو NPR — 2023',
    plateNumber: '16-3321 نقل',
    date: '20 سبتمبر 2026',
    startedAt: '20 سبتمبر — 07:30',
    estimatedArrival: '20 سبتمبر — 18:30',
    agreedPrice: 85000,
    currency: 'ريال',
    status: 'at_checkpoint',
    lastKnownLocation: 'يريم — نقيل سمارة',
    lastLocationUpdate: 'منذ 22 دقيقة',
    checkpoints: [
      {
        name: 'تعز',
        role: 'نقطة الانطلاق',
        location: 'الحوبان',
        time: '20 سبتمبر — 07:45',
        status: 'completed',
        note: 'اكتمال التحميل وتثبيت الصندوق.',
      },
      {
        name: 'إب',
        role: 'نقطة عبور',
        location: 'الدائري الغربي',
        time: '20 سبتمبر — 09:30',
        status: 'completed',
        note: 'مرور سلس.',
      },
      {
        name: 'يريم',
        role: 'نقطة توقف حالية',
        location: 'نقيل سمارة',
        time: '20 سبتمبر — 12:05',
        status: 'current',
        note: 'توقف مؤقت بسبب الضباب في النقيل.',
      },
      {
        name: 'صنعاء',
        role: 'الوجهة النهائية',
        location: 'شارع خولان',
        time: 'متوقع 18:30',
        status: 'pending',
        note: 'التفريغ والتسليم.',
      },
    ],
  },
  {
    id: 'TRIP-005',
    requestId: 'REQ-3028',
    merchantName: 'شركة مأرب للطاقة والخدمات',
    cargo: 'مشتقات نفطية وديزل صناعي',
    cargoType: 'مشتقات نفطية',
    weight: '30 طن',
    origin: 'عدن',
    pickup: 'عدن — مصافي البريقة',
    destination: 'مأرب',
    dropoff: 'مأرب — المحطة المركزية',
    driverId: 'DRV-206',
    driverName: 'سامي أحمد بن حيدر',
    driverPhone: '+967 772 334 455',
    driverRating: 4.8,
    vehicleType: 'صهريج وقود',
    vehicleModel: 'مرسيدس أكتروس صهريج — 2021',
    plateNumber: '19-6620 نقل',
    date: '20 سبتمبر 2026',
    startedAt: '20 سبتمبر — 06:00',
    estimatedArrival: '21 سبتمبر — 08:00',
    agreedPrice: 2900000,
    currency: 'ريال',
    status: 'in_transit',
    lastKnownLocation: 'شبوة — نقطة العبر',
    lastLocationUpdate: 'منذ 45 دقيقة',
    checkpoints: [
      {
        name: 'عدن',
        role: 'نقطة الانطلاق',
        location: 'مصافي البريقة',
        time: '20 سبتمبر — 06:30',
        status: 'completed',
        note: 'تعبئة وختم الصهريج رسمياً.',
      },
      {
        name: 'العبر',
        role: 'آخر موقع مسجل',
        location: 'الخط الدولي',
        time: '20 سبتمبر — 13:10',
        status: 'current',
        note: 'حركة السير منتظمة باتجاه مأرب.',
      },
      {
        name: 'مأرب',
        role: 'الوجهة النهائية',
        location: 'المحطة الكهروغازية',
        time: 'متوقع غداً 08:00',
        status: 'pending',
        note: 'بانتظار التفريغ.',
      },
    ],
  },
  {
    id: 'TRIP-006',
    requestId: 'REQ-1042',
    merchantName: 'شركة الوادي للتجهيزات الزراعية',
    cargo: 'أنابيب مياه ومضخات غاطسة',
    cargoType: 'معدات زراعية',
    weight: '14 طن',
    origin: 'المكلا',
    pickup: 'حضرموت — ميناء المكلا',
    destination: 'سيئون',
    dropoff: 'حضرموت — وادي سيئون',
    driverId: 'DRV-209',
    driverName: 'توفيق عبدالله العولقي',
    driverPhone: '+967 779 110 220',
    driverRating: 4.9,
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'مان TGX — 2023',
    plateNumber: '21-7788 نقل',
    date: '19 سبتمبر 2026',
    startedAt: '19 سبتمبر — 09:00',
    estimatedArrival: '19 سبتمبر — 18:00',
    agreedPrice: 180000,
    currency: 'ريال',
    status: 'completed',
    lastKnownLocation: 'سيئون — شارع المطار',
    lastLocationUpdate: 'أمس 18:00',
    checkpoints: [
      {
        name: 'المكلا',
        role: 'نقطة الانطلاق',
        location: 'ميناء المكلا',
        time: '19 سبتمبر — 09:30',
        status: 'completed',
        note: 'التحميل والتثبيت.',
      },
      {
        name: 'سيئون',
        role: 'الوجهة النهائية',
        location: 'شارع المطار',
        time: '19 سبتمبر — 17:45',
        status: 'completed',
        note: 'تم التسليم وإقفال الرحلة.',
      },
    ],
  },
  {
    id: 'TRIP-007',
    requestId: 'REQ-1043',
    merchantName: 'مؤسسة السعيد للتجارة والمقاولات',
    cargo: 'حديد تسليح وأسياخ مجلفنة',
    cargoType: 'مواد بناء',
    weight: '24 طن',
    origin: 'الحديدة',
    pickup: 'الحديدة — رصيف الميناء',
    destination: 'صنعاء',
    dropoff: 'صنعاء — نقم',
    driverId: 'DRV-216',
    driverName: 'صلاح مهدي القطيبي',
    driverPhone: '+967 777 339 911',
    driverRating: 4.9,
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'سكانيا R500 — 2023',
    plateNumber: '28-1155 نقل',
    date: '20 سبتمبر 2026',
    startedAt: '20 سبتمبر — 11:00',
    estimatedArrival: '20 سبتمبر — 19:00',
    agreedPrice: 175000,
    currency: 'ريال',
    status: 'loaded',
    lastKnownLocation: 'الحديدة — بوابة الخروج',
    lastLocationUpdate: 'منذ 15 دقيقة',
    checkpoints: [
      {
        name: 'الحديدة',
        role: 'نقطة الانطلاق',
        location: 'رصيف الميناء',
        time: '20 سبتمبر — 11:30',
        status: 'current',
        note: 'تم التحميل وتثبيت السلاسل وجارٍ الانطلاق.',
      },
      {
        name: 'مناخة',
        role: 'نقطة عبور',
        location: 'الطريق الجبلي',
        time: 'متوقع 15:30',
        status: 'pending',
        note: 'نقطة مراقبة.',
      },
      {
        name: 'صنعاء',
        role: 'الوجهة النهائية',
        location: 'مخازن السعيد',
        time: 'متوقع 19:00',
        status: 'pending',
        note: 'التفريغ.',
      },
    ],
  },
  {
    id: 'TRIP-008',
    requestId: 'REQ-3029',
    merchantName: 'مصنع النخبة للبلاستيك',
    cargo: 'حبيبات بلاستيكية وبوليمر خام',
    cargoType: 'مواد أولية',
    weight: '16 طن',
    origin: 'صنعاء',
    pickup: 'صنعاء — الروضة',
    destination: 'ذمار',
    dropoff: 'ذمار — المدينة الصناعية',
    driverId: 'DRV-210',
    driverName: 'منير سيف العديني',
    driverPhone: '+967 773 224 466',
    driverRating: 4.7,
    vehicleType: 'قاطرة كبيرة (سطحة)',
    vehicleModel: 'مرسيدس أكتروس — 2022',
    plateNumber: '14-1122 نقل',
    date: '18 سبتمبر 2026',
    startedAt: '18 سبتمبر — 08:00',
    estimatedArrival: '18 سبتمبر — 12:00',
    agreedPrice: 95000,
    currency: 'ريال',
    status: 'at_destination',
    lastKnownLocation: 'ذمار — المدينة الصناعية',
    lastLocationUpdate: 'منذ 10 دقائق',
    checkpoints: [
      {
        name: 'صنعاء',
        role: 'نقطة الانطلاق',
        location: 'الروضة',
        time: '18 سبتمبر — 08:15',
        status: 'completed',
        note: 'تم التحميل.',
      },
      {
        name: 'ذمار',
        role: 'الوجهة النهائية',
        location: 'المدينة الصناعية',
        time: '18 سبتمبر — 11:45',
        status: 'current',
        note: 'وصلت الشاحنة وتنتظر التفريغ.',
      },
    ],
  },
]

const INITIAL_WALLET_PROVIDERS: WalletProvider[] = [
  { id: 'wallet-1', name: 'محفظة جيب', accountNumber: '777724125', type: 'electronic_wallet' },
  { id: 'wallet-2', name: 'محفظة جوالي', accountNumber: '771234567', type: 'electronic_wallet' },
  { id: 'wallet-3', name: 'بنك التضامن الإسلامي', accountNumber: '102938475', type: 'bank_account' },
  { id: 'wallet-4', name: 'بنك الكريمي للتمويل الأصغر', accountNumber: '300412891', type: 'bank_account' },
]

const INITIAL_TOPUP_REQUESTS: TopupRequest[] = [
  {
    id: 'TOPUP-2026-00018',
    walletProviderId: 'wallet-1',
    providerName: 'محفظة جيب',
    accountNumber: '777724125',
    amount: 20000,
    currency: 'ريال',
    referenceNumber: '991820411',
    status: 'pending_review',
    createdAt: '20 سبتمبر 2026 — 11:30',
    reviewedAt: null,
    rejectionReason: null,
  },
  {
    id: 'TOPUP-2026-00017',
    walletProviderId: 'wallet-1',
    providerName: 'محفظة جيب',
    accountNumber: '777724125',
    amount: 100000,
    currency: 'ريال',
    referenceNumber: '884910293',
    status: 'approved',
    createdAt: '19 سبتمبر 2026 — 10:45',
    reviewedAt: '19 سبتمبر 2026 — 11:00',
    rejectionReason: null,
  },
  {
    id: 'TOPUP-2026-00016',
    walletProviderId: 'wallet-2',
    providerName: 'محفظة جوالي',
    accountNumber: '771234567',
    amount: 30000,
    currency: 'ريال',
    referenceNumber: '771920194',
    status: 'rejected',
    createdAt: '18 سبتمبر 2026 — 14:20',
    reviewedAt: '18 سبتمبر 2026 — 15:10',
    rejectionReason: 'رقم مرجع العملية غير صحيح ولا يطابق كشف حساب المحفظة.',
  },
]

const INITIAL_TRANSACTIONS: WalletTransaction[] = [
  {
    id: 'TX-2026-000125',
    type: 'driver_payment',
    title: 'تحويل للسائق',
    relatedTrip: 'TRIP-001',
    relatedRequest: 'REQ-3021',
    payer: 'مكتب النقل',
    beneficiary: 'أحمد سالم الحاشدي',
    channel: 'المحافظ الإلكترونية المعتمدة',
    amount: -15000,
    currency: 'ريال',
    status: 'completed',
    date: '20 سبتمبر 2026',
    time: '08:45',
    referenceNo: 'REF-2026-98214',
    description: 'دفعة أجرة نقل حمولة مواد غذائية (صنعاء ← عدن) — TRIP-001',
  },
  {
    id: 'TX-2026-000126',
    type: 'deposit',
    title: 'إيداع للمحفظة',
    relatedTrip: null,
    relatedRequest: null,
    payer: 'المحافظ الإلكترونية المعتمدة',
    beneficiary: 'مكتب النقل',
    channel: 'المحافظ الإلكترونية المعتمدة',
    amount: 50000,
    currency: 'ريال',
    status: 'completed',
    date: '20 سبتمبر 2026',
    time: '07:15',
    referenceNo: 'REF-2026-98102',
    description: 'شحن رصيد المحفظة عبر إحدى المحافظ الإلكترونية المعتمدة',
  },
  {
    id: 'TX-2026-000127',
    type: 'withdrawal',
    title: 'سحب من المحفظة',
    relatedTrip: null,
    relatedRequest: null,
    payer: 'مكتب النقل',
    beneficiary: 'حساب مصرفي محلي معتمد',
    channel: 'التحويلات المصرفية المحلية',
    amount: -30000,
    currency: 'ريال',
    status: 'pending',
    date: '19 سبتمبر 2026',
    time: '18:20',
    referenceNo: 'REF-2026-97843',
    description: 'طلب تحويل رصيد نقدي إلى الحساب المصرفي المعتمد للمكتب',
  },
  {
    id: 'TX-2026-000128',
    type: 'deposit',
    title: 'إيداع للمحفظة',
    relatedTrip: null,
    relatedRequest: null,
    payer: 'التحويلات المصرفية المحلية',
    beneficiary: 'مكتب النقل',
    channel: 'التحويلات المصرفية المحلية',
    amount: 100000,
    currency: 'ريال',
    status: 'completed',
    date: '19 سبتمبر 2026',
    time: '11:00',
    referenceNo: 'REF-2026-97621',
    description: 'إيداع نقدي مباشر بحساب المحفظة لتمويل أجور النقل',
  },
  {
    id: 'TX-2026-000129',
    type: 'driver_payment',
    title: 'تحويل للسائق',
    relatedTrip: 'TRIP-002',
    relatedRequest: 'REQ-3022',
    payer: 'مكتب النقل',
    beneficiary: 'محمد عبدالله الشرعبي',
    channel: 'المحافظ الإلكترونية المعتمدة',
    amount: -40000,
    currency: 'ريال',
    status: 'completed',
    date: '18 سبتمبر 2026',
    time: '16:30',
    referenceNo: 'REF-2026-96512',
    description: 'تسوية أجرة نقل حديد تسليح بعد استلام سند التسليم (REQ-3022)',
  },
  {
    id: 'TX-2026-000130',
    type: 'refund',
    title: 'استرداد مبلغ',
    relatedTrip: 'TRIP-006',
    relatedRequest: 'REQ-1042',
    payer: 'حساب التسويات المالية',
    beneficiary: 'مكتب النقل',
    channel: 'المحافظ الإلكترونية المعتمدة',
    amount: 35000,
    currency: 'ريال',
    status: 'completed',
    date: '15 سبتمبر 2026',
    time: '17:00',
    referenceNo: 'REF-2026-93210',
    description: 'استرداد تأمين رحلة مكتملة وإغلاق التسوية المالية (TRIP-006)',
  },
]

const INITIAL_NOTIFICATIONS: OfficeNotification[] = [
  {
    id: 'NTF-01',
    title: 'تم استلام عروض سائقين جديدة',
    message: 'توفرت 5 عروض من السائقين على الطلب REQ-3021 (صنعاء إلى عدن).',
    type: 'offer',
    time: 'منذ 15 دقيقة',
    unread: true,
    targetPath: '/orders/outgoing',
  },
  {
    id: 'NTF-02',
    title: 'طلب تمويل قيد المراجعة',
    message: 'تم تسجيل طلب تمويل المحفظة بقيمة 20,000 ريال وبانتظار المطابقة البنكية.',
    type: 'wallet',
    time: 'منذ ساعتين',
    unread: true,
    targetPath: '/wallet',
  },
  {
    id: 'NTF-03',
    title: 'تحديث موقع الرحلة TRIP-001',
    message: 'وصل السائق أحمد سالم الحاشدي إلى نقطة تعز — الحوبان بنجاح.',
    type: 'trip',
    time: 'منذ 3 ساعات',
    unread: true,
    targetPath: '/trips',
  },
  {
    id: 'NTF-04',
    title: 'موافقة التاجر على عرض المكتب',
    message: 'وافق التاجر على عرض المكتب للطلب REQ-1043؛ يرجى إسناد سائق.',
    type: 'order',
    time: 'اليوم 09:30',
    unread: false,
    targetPath: '/orders/incoming',
  },
  {
    id: 'NTF-05',
    title: 'انضمام سائق لشبكة المكتب',
    message: 'قبل السائق ياسر محمد الجبري الانضمام إلى شبكة مكتبكم المفضلة.',
    type: 'network',
    time: 'أمس',
    unread: false,
    targetPath: '/drivers',
  },
]

const INITIAL_PREFERENCES: OfficeSettingsPreferences = {
  officeName: DEFAULT_DEV_OFFICE_NAME,
  officeLogoUrl: DEFAULT_OFFICE_LOGO_DATA_URL,
  city: 'صنعاء',
  branches: 'صنعاء، عدن، الحديدة',
  operationalNotes: 'تشغيل خط صنعاء – عدن – الحديدة على مدار الأسبوع.',
  notifyNewOffers: true,
  notifyTripUpdates: true,
  notifyWalletChanges: true,
}

const PREVIEW_STORAGE_KEY = 'hamoola_office_preview_state_v1'
const ORDERS_STORAGE_KEY = 'hamoola_office_orders_v1'
const STATE_CHANGE_EVENT = 'hamoola:preview-state-changed'

function createDefaultState(): OfficePreviewData {
  return {
    drivers: INITIAL_DRIVERS,
    trips: INITIAL_TRIPS,
    walletBalance: 125000,
    heldDeposits: 20000,
    walletCurrency: 'ريال',
    walletProviders: INITIAL_WALLET_PROVIDERS,
    topupRequests: INITIAL_TOPUP_REQUESTS,
    transactions: INITIAL_TRANSACTIONS,
    notifications: INITIAL_NOTIFICATIONS,
    preferences: INITIAL_PREFERENCES,
  }
}

function loadState(): OfficePreviewData {
  const defaults = createDefaultState()
  try {
    const raw = localStorage.getItem(PREVIEW_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<OfficePreviewData>
      const parsedPrefs = (parsed.preferences ?? {}) as Partial<OfficeSettingsPreferences>
      return {
        ...defaults,
        ...parsed,
        preferences: {
          ...INITIAL_PREFERENCES,
          ...parsedPrefs,
          officeName: parsedPrefs.officeName?.trim() ? parsedPrefs.officeName : INITIAL_PREFERENCES.officeName,
          officeLogoUrl:
            parsedPrefs.officeLogoUrl !== undefined
              ? parsedPrefs.officeLogoUrl
              : INITIAL_PREFERENCES.officeLogoUrl,
        },
      }
    }
  } catch {
    // Fallback to initial seed state
  }
  saveState(defaults)
  return defaults
}

function saveState(next: OfficePreviewData): void {
  try {
    localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Ignore storage quota issues
  }
  window.dispatchEvent(new CustomEvent(STATE_CHANGE_EVENT))
}

export function loadOrdersSnapshot(): TransportOrder[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY)
    if (raw) {
      return JSON.parse(raw) as TransportOrder[]
    }
  } catch {
    // Ignore parse errors
  }
  return INITIAL_ORDERS
}

export function notifyOrdersUpdated(): void {
  window.dispatchEvent(new CustomEvent(STATE_CHANGE_EVENT))
}

// ─── Store Mutation Helpers ──────────────────────────────────────────────────

export const officePreviewStore = {
  getState: loadState,

  updateDrivers(updater: (prev: OfficeDriver[]) => OfficeDriver[]): void {
    const current = loadState()
    saveState({ ...current, drivers: updater(current.drivers) })
  },

  toggleDriverVouch(driverId: string): void {
    const current = loadState()
    saveState({
      ...current,
      drivers: current.drivers.map((d) =>
        d.id === driverId
          ? {
              ...d,
              vouchedByOffice: !d.vouchedByOffice,
              vouchCount: d.vouchedByOffice ? Math.max(0, d.vouchCount - 1) : d.vouchCount + 1,
            }
          : d
      ),
    })
  },

  inviteDriver(driver: { name: string; phone: string; vehicleType: string; plateNumber: string; vouch: boolean }): void {
    const current = loadState()
    const newDriver: OfficeDriver = {
      id: `DRV-${250 + current.drivers.length}`,
      name: driver.name,
      phone: driver.phone,
      vehicleType: driver.vehicleType,
      vehicleModel: driver.vehicleType,
      plateNumber: driver.plateNumber,
      capacity: '24 طن',
      bodyType: 'سطحة بجوانب',
      status: 'available',
      rating: 4.7,
      completedTrips: 12,
      location: 'صنعاء — المركز الرئيسي',
      city: 'صنعاء',
      governorate: 'صنعاء',
      lastLocationUpdate: 'الآن',
      inMyNetwork: true,
      vouchedByOffice: driver.vouch,
      vouchCount: driver.vouch ? 1 : 0,
      joinedNetwork: 'اليوم',
      mapX: 43,
      mapY: 40,
    }
    saveState({ ...current, drivers: [newDriver, ...current.drivers] })
  },

  advanceTripStage(tripId: string, nextStatus: TripStatus): void {
    const current = loadState()
    saveState({
      ...current,
      trips: current.trips.map((trip) =>
        trip.id === tripId
          ? {
              ...trip,
              status: nextStatus,
              lastLocationUpdate: 'الآن',
            }
          : trip
      ),
    })
  },

  submitTopupRequest(input: { providerId: string; amount: number; referenceNumber: string }): void {
    const current = loadState()
    const provider = current.walletProviders.find((p) => p.id === input.providerId) || current.walletProviders[0]
    const req: TopupRequest = {
      id: `TOPUP-2026-${String(current.topupRequests.length + 19).padStart(5, '0')}`,
      walletProviderId: provider.id,
      providerName: provider.name,
      accountNumber: provider.accountNumber,
      amount: input.amount,
      currency: current.walletCurrency,
      referenceNumber: input.referenceNumber,
      status: 'pending_review',
      createdAt: 'الآن',
      reviewedAt: null,
      rejectionReason: null,
    }
    saveState({
      ...current,
      heldDeposits: current.heldDeposits + input.amount,
      topupRequests: [req, ...current.topupRequests],
    })
  },

  submitWithdrawalRequest(input: { amount: number; bankAccount: string }): boolean {
    const current = loadState()
    if (input.amount <= 0 || input.amount > current.walletBalance) return false
    const tx: WalletTransaction = {
      id: `TX-2026-${String(current.transactions.length + 131).padStart(6, '0')}`,
      type: 'withdrawal',
      title: 'سحب من المحفظة',
      relatedTrip: null,
      relatedRequest: null,
      payer: current.preferences.officeName || DEFAULT_DEV_OFFICE_NAME,
      beneficiary: input.bankAccount,
      channel: 'التحويلات المصرفية المحلية',
      amount: -input.amount,
      currency: current.walletCurrency,
      status: 'pending',
      date: 'اليوم',
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
      referenceNo: `REF-2026-${Math.floor(10000 + Math.random() * 89999)}`,
      description: `طلب سحب إلى الحساب البنكي: ${input.bankAccount}`,
    }
    saveState({
      ...current,
      walletBalance: current.walletBalance - input.amount,
      transactions: [tx, ...current.transactions],
    })
    return true
  },

  markNotificationRead(notificationId: string): void {
    const current = loadState()
    saveState({
      ...current,
      notifications: current.notifications.map((n) => (n.id === notificationId ? { ...n, unread: false } : n)),
    })
  },

  markAllNotificationsRead(): void {
    const current = loadState()
    saveState({
      ...current,
      notifications: current.notifications.map((n) => ({ ...n, unread: false })),
    })
  },

  updatePreferences(prefs: OfficeSettingsPreferences): void {
    const current = loadState()
    saveState({
      ...current,
      preferences: prefs,
    })
  },
}

// ─── React Hook ───────────────────────────────────────────────────────────────

export function useOfficePreviewState() {
  const [state, setState] = useState<OfficePreviewData>(() => loadState())
  const [orders, setOrders] = useState<TransportOrder[]>(() => loadOrdersSnapshot())

  const refresh = useCallback(() => {
    setState(loadState())
    setOrders(loadOrdersSnapshot())
  }, [])

  useEffect(() => {
    const handler = () => refresh()
    window.addEventListener(STATE_CHANGE_EVENT, handler)
    window.addEventListener('storage', handler)
    return () => {
      window.removeEventListener(STATE_CHANGE_EVENT, handler)
      window.removeEventListener('storage', handler)
    }
  }, [refresh])

  const outgoingCount = orders.filter((o) => o.orderType === 'my_requests').length
  const incomingCount = orders.filter((o) => o.orderType === 'available_requests').length
  const draftsCount = orders.filter((o) => o.orderType === 'drafts').length
  const totalOrdersCount = orders.length
  const activeTripsCount = state.trips.filter((t) =>
    ['waiting_loading', 'loaded', 'in_transit', 'at_checkpoint', 'at_destination'].includes(t.status)
  ).length
  const unreadNotificationsCount = state.notifications.filter((n) => n.unread).length

  return {
    ...state,
    orders,
    counts: {
      outgoingCount,
      incomingCount,
      draftsCount,
      totalOrdersCount,
      activeTripsCount,
      unreadNotificationsCount,
    },
    refresh,
  }
}
