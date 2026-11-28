import type {
  AgreementRecord,
  AssignmentRecord,
  CargoRecord,
  FacilityOwnedVehicle,
  IndependentDriverBid,
  InternalDriverRecord,
  NetworkEndorsedDriver,
  OfficeMarketOffer,
  PrivateIncomingDispatch,
  PublicationRecord,
  TripRecord,
} from '../../domain'
import type { EntityKind } from '../../features/dashboard/types/dashboard.types'
import type {
  DashboardCalculatedSnapshot,
  ICargoWorkspaceService,
  IDashboardSummaryService,
  IFleetService,
  ITripOperationsService,
} from '../contracts'

interface EntitySeedBundle {
  entityTypeLabel: string
  defaultEntityName: string
  userRoleLabel: string
  summarySubtitle: string
  cargos: CargoRecord[]
  publications: PublicationRecord[]
  officeMarketOffers: OfficeMarketOffer[]
  privateDispatches: PrivateIncomingDispatch[]
  driverBidsOnMyLoads: IndependentDriverBid[]
  agreements: AgreementRecord[]
  assignments: AssignmentRecord[]
  trips: TripRecord[]
  networkDrivers: NetworkEndorsedDriver[]
  internalDrivers: InternalDriverRecord[]
  ownedVehicles: FacilityOwnedVehicle[]
}

const SHARED_NETWORK_DRIVERS: NetworkEndorsedDriver[] = [
  {
    id: 'DRV-NET-1',
    fullName: 'عبدالكريم علي الحاج',
    phone: '+967 771 204 881',
    isEndorsed: true,
    availability: 'Available',
    registeredVehicleSummary: 'قاطرة فولفو FH + براد مبرد',
    vehicleCategoryCode: 'RefrigeratedTruck',
    completedTripsWithFacility: 14,
  },
  {
    id: 'DRV-NET-2',
    fullName: 'ناجي صالح المقطري',
    phone: '+967 733 551 904',
    isEndorsed: true,
    availability: 'OnTrip',
    registeredVehicleSummary: 'شاحنة ثقيلة أكتروس (سطحة)',
    vehicleCategoryCode: 'HeavyTruck',
    completedTripsWithFacility: 9,
  },
  {
    id: 'DRV-NET-3',
    fullName: 'فهد عبدالله الدوسري',
    phone: '+966 50 482 1190',
    isEndorsed: true,
    availability: 'Available',
    registeredVehicleSummary: 'قاطرة ومقطورة ستارة جانبية',
    vehicleCategoryCode: 'TractorWithTrailer',
    completedTripsWithFacility: 7,
  },
]

function buildOfficeBundle(): EntitySeedBundle {
  const cargos: CargoRecord[] = [
    {
      id: 'C-MKT-1',
      cargoCode: 'HML-2412',
      originKind: 'merchant_market',
      createdByLabel: 'تاجر',
      merchantOrOwnerName: 'مؤسسة الأمانة التجارية',
      categoryLabel: 'مواد غذائية',
      cargoTitle: 'مواد غذائية جافة (أرز وسكر)',
      quantity: 480,
      quantityUnit: 'كيس',
      weightTons: 24,
      isWeightEstimated: false,
      packagingType: 'Bags',
      thermalRequirement: 'Standard',
      isHazardous: false,
      handlingMethod: 'Forklift',
      proposedBudgetAmount: 2100000,
      proposedBudgetCurrency: 'YER',
      requiredVehicleTypeLabel: 'قاطرة ومقطورة (سطحة)',
      routeScope: 'domestic',
      pickup: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-hodeidah',
        governorateNameAr: 'الحديدة',
        cityId: 'city-ye-hodeidah',
        cityNameAr: 'الحديدة',
        streetOrAreaDescription: 'صوامع ومخازن الميناء',
        latitude: 14.7979,
        longitude: 42.9545,
      },
      delivery: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-capital',
        governorateNameAr: 'أمانة العاصمة (صنعاء)',
        cityId: 'city-ye-sanaa',
        cityNameAr: 'صنعاء',
        streetOrAreaDescription: 'مخازن شارع الستين الشمالي',
        latitude: 15.3694,
        longitude: 44.191,
      },
      readyDateIso: '2026-11-28',
      loadingDateIso: '2026-11-28',
      deliveryDateIso: '2026-11-29',
      notes: 'يشترط طربال محكم ومقاوم للأمطار.',
      attachments: [],
      status: 'PublishedPublic',
      createdAtLabel: 'منذ 15 دقيقة',
      updatedAtLabel: 'منذ 15 دقيقة',
    },
    {
      id: 'C-MKT-2',
      cargoCode: 'HML-2413',
      originKind: 'merchant_market',
      createdByLabel: 'تاجر',
      merchantOrOwnerName: 'مجموعة الخيرات التجارية',
      categoryLabel: 'مواد بناء',
      cargoTitle: 'حديد تسليح وأسلاك ربط',
      quantity: 14,
      quantityUnit: 'ربطة',
      weightTons: 28,
      isWeightEstimated: true,
      packagingType: 'Bulk',
      thermalRequirement: 'Standard',
      isHazardous: false,
      handlingMethod: 'Crane',
      proposedBudgetAmount: 1950000,
      proposedBudgetCurrency: 'YER',
      requiredVehicleTypeLabel: 'شاحنة ثقيلة بسلاسل',
      routeScope: 'domestic',
      pickup: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-aden',
        governorateNameAr: 'عدن',
        cityId: 'city-ye-aden',
        cityNameAr: 'عدن',
        streetOrAreaDescription: 'المنطقة الحرة',
        latitude: 12.7855,
        longitude: 45.0187,
      },
      delivery: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-taiz',
        governorateNameAr: 'تعز',
        cityId: 'city-ye-taiz',
        cityNameAr: 'تعز',
        streetOrAreaDescription: 'الحوبان — مستودع التوزيع',
        latitude: 13.5779,
        longitude: 44.017,
      },
      readyDateIso: '2026-11-28',
      loadingDateIso: '2026-11-29',
      deliveryDateIso: '2026-11-30',
      attachments: [],
      status: 'ActiveWithOffers',
      createdAtLabel: 'منذ 45 دقيقة',
      updatedAtLabel: 'منذ 30 دقيقة',
    },
    {
      id: 'C-PRV-1',
      cargoCode: 'HML-2411',
      originKind: 'merchant_private',
      createdByLabel: 'تاجر (توجيه خاص)',
      merchantOrOwnerName: 'شركة الرواد للتوريد الطبي',
      categoryLabel: 'أدوية ومبردات',
      cargoTitle: 'محاليل ومستلزمات طبية مبردة',
      quantity: 18,
      quantityUnit: 'طبلية',
      weightTons: 12,
      isWeightEstimated: false,
      packagingType: 'Palletized',
      thermalRequirement: 'Refrigerated',
      isHazardous: false,
      handlingMethod: 'Forklift',
      proposedBudgetAmount: 14500,
      proposedBudgetCurrency: 'SAR',
      requiredVehicleTypeLabel: 'براد مبرد (+4°)',
      routeScope: 'international',
      borderCrossingName: 'منفذ الوديعة البري (تجريبي Mock)',
      pickup: {
        countryCode: 'SA',
        countryNameAr: 'السعودية',
        governorateId: 'gov-sa-riyadh',
        governorateNameAr: 'منطقة الرياض',
        cityId: 'city-sa-riyadh',
        cityNameAr: 'الرياض',
        streetOrAreaDescription: 'مستودعات السلي اللوجستية',
        latitude: 24.7136,
        longitude: 46.6753,
      },
      delivery: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-aden',
        governorateNameAr: 'عدن',
        cityId: 'city-ye-aden',
        cityNameAr: 'عدن',
        streetOrAreaDescription: 'مستودع الإمداد الطبي المركزي',
        latitude: 12.7855,
        longitude: 45.0187,
      },
      readyDateIso: '2026-11-29',
      loadingDateIso: '2026-11-29',
      deliveryDateIso: '2026-12-02',
      notes: 'توجيه مباشر بسعر وشروط ثابتة (القبول أو الاعتذار خلال 24 ساعة).',
      attachments: [],
      status: 'PublishedPrivate',
      createdAtLabel: 'منذ 35 دقيقة',
      updatedAtLabel: 'منذ 35 دقيقة',
    },
    {
      id: 'C-OWN-1',
      cargoCode: 'HML-2409',
      originKind: 'office_self_created',
      createdByLabel: 'حمولاتي (منشأة ذاتيًا)',
      merchantOrOwnerName: 'مكتب النور للنقل البري',
      categoryLabel: 'معدات كهربائية',
      cargoTitle: 'مولدات ولوحات توزيع طاقة',
      quantity: 6,
      quantityUnit: 'وحدة',
      weightTons: 19,
      isWeightEstimated: false,
      packagingType: 'Containers',
      thermalRequirement: 'Standard',
      isHazardous: false,
      handlingMethod: 'Crane',
      proposedBudgetAmount: 1820000,
      proposedBudgetCurrency: 'YER',
      requiredVehicleTypeLabel: 'قاطرة مسطحة',
      routeScope: 'domestic',
      pickup: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-aden',
        governorateNameAr: 'عدن',
        cityId: 'city-ye-aden',
        cityNameAr: 'عدن',
        streetOrAreaDescription: 'ميناء المعلا',
        latitude: 12.7855,
        longitude: 45.0187,
      },
      delivery: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-marib',
        governorateNameAr: 'مأرب',
        cityId: 'city-ye-marib',
        cityNameAr: 'مأرب',
        streetOrAreaDescription: 'المنطقة الصناعية',
        latitude: 15.4622,
        longitude: 45.3258,
      },
      readyDateIso: '2026-11-28',
      loadingDateIso: '2026-11-29',
      deliveryDateIso: '2026-11-30',
      attachments: [],
      status: 'Agreed',
      createdAtLabel: 'منذ ساعتين',
      updatedAtLabel: 'منذ 20 دقيقة',
    },
    {
      id: 'C-TRP-1',
      cargoCode: 'HML-2408',
      originKind: 'merchant_market',
      createdByLabel: 'تاجر',
      merchantOrOwnerName: 'مجموعة هائل التجارية',
      categoryLabel: 'منتجات غذائية',
      cargoTitle: 'منتجات غذائية معبأة (22 طن)',
      quantity: 22,
      quantityUnit: 'طن',
      weightTons: 22,
      isWeightEstimated: false,
      packagingType: 'Cartons',
      thermalRequirement: 'Standard',
      isHazardous: false,
      handlingMethod: 'Forklift',
      proposedBudgetAmount: 2050000,
      proposedBudgetCurrency: 'YER',
      requiredVehicleTypeLabel: 'قاطرة مغلقة',
      routeScope: 'domestic',
      pickup: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-capital',
        governorateNameAr: 'أمانة العاصمة (صنعاء)',
        cityId: 'city-ye-sanaa',
        cityNameAr: 'صنعاء',
        streetOrAreaDescription: 'دوار المطار',
        latitude: 15.3694,
        longitude: 44.191,
      },
      delivery: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-aden',
        governorateNameAr: 'عدن',
        cityId: 'city-ye-aden',
        cityNameAr: 'عدن',
        streetOrAreaDescription: 'المنطقة الحرة',
        latitude: 12.7855,
        longitude: 45.0187,
      },
      readyDateIso: '2026-11-27',
      loadingDateIso: '2026-11-27',
      deliveryDateIso: '2026-11-28',
      attachments: [],
      status: 'Agreed',
      createdAtLabel: 'أمس',
      updatedAtLabel: 'منذ 12 دقيقة',
    },
    {
      id: 'C-TRP-2',
      cargoCode: 'HML-2399',
      originKind: 'office_self_created',
      createdByLabel: 'حمولاتي (منشأة ذاتيًا)',
      merchantOrOwnerName: 'مكتب النور للنقل البري',
      categoryLabel: 'أدوية',
      cargoTitle: 'مستلزمات صيدلانية مبردة',
      quantity: 8,
      quantityUnit: 'طن',
      weightTons: 8,
      isWeightEstimated: false,
      packagingType: 'Cartons',
      thermalRequirement: 'Refrigerated',
      isHazardous: false,
      handlingMethod: 'Manual',
      proposedBudgetAmount: 980000,
      proposedBudgetCurrency: 'YER',
      requiredVehicleTypeLabel: 'دينا صندوق مبرد',
      routeScope: 'domestic',
      pickup: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-capital',
        governorateNameAr: 'أمانة العاصمة (صنعاء)',
        cityId: 'city-ye-sanaa',
        cityNameAr: 'صنعاء',
        streetOrAreaDescription: 'شارع تعز — مستودع الإمداد',
        latitude: 15.3694,
        longitude: 44.191,
      },
      delivery: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-ibb',
        governorateNameAr: 'إب',
        cityId: 'city-ye-ibb',
        cityNameAr: 'إب',
        streetOrAreaDescription: 'المدخل الشمالي',
        latitude: 13.9667,
        longitude: 44.1833,
      },
      readyDateIso: '2026-11-28',
      loadingDateIso: '2026-11-28',
      deliveryDateIso: '2026-11-28',
      attachments: [],
      status: 'Agreed',
      createdAtLabel: 'اليوم • 09:00 ص',
      updatedAtLabel: 'منذ 9 دقائق',
    },
    {
      id: 'C-TRP-3',
      cargoCode: 'HML-2395',
      originKind: 'merchant_private',
      createdByLabel: 'تاجر (توجيه خاص)',
      merchantOrOwnerName: 'شركة يماني للتجارة',
      categoryLabel: 'مواد تعبئة',
      cargoTitle: 'بضائع استهلاكية وتغليف (16 طن)',
      quantity: 16,
      quantityUnit: 'طن',
      weightTons: 16,
      isWeightEstimated: false,
      packagingType: 'Palletized',
      thermalRequirement: 'Standard',
      isHazardous: false,
      handlingMethod: 'Forklift',
      proposedBudgetAmount: 1400000,
      proposedBudgetCurrency: 'YER',
      requiredVehicleTypeLabel: 'شاحنة ثقيلة مغلقة',
      routeScope: 'domestic',
      pickup: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-hodeidah',
        governorateNameAr: 'الحديدة',
        cityId: 'city-ye-hodeidah',
        cityNameAr: 'الحديدة',
        streetOrAreaDescription: 'رصيف الميناء التجاري',
        latitude: 14.7979,
        longitude: 42.9545,
      },
      delivery: {
        countryCode: 'YE',
        countryNameAr: 'اليمن',
        governorateId: 'gov-ye-taiz',
        governorateNameAr: 'تعز',
        cityId: 'city-ye-taiz',
        cityNameAr: 'تعز',
        streetOrAreaDescription: 'المخازن المركزية',
        latitude: 13.5779,
        longitude: 44.017,
      },
      readyDateIso: '2026-11-25',
      loadingDateIso: '2026-11-25',
      deliveryDateIso: '2026-11-26',
      attachments: [],
      status: 'Agreed',
      createdAtLabel: 'منذ يومين',
      updatedAtLabel: 'أمس • 07:45 م',
    },
  ]

  const publications: PublicationRecord[] = [
    { id: 'PUB-1', cargoId: 'C-MKT-1', targetPath: 'AllOffices', status: 'Open', publishedAtLabel: 'منذ 15 دقيقة' },
    { id: 'PUB-2', cargoId: 'C-MKT-2', targetPath: 'AllOffices', status: 'Open', publishedAtLabel: 'منذ 45 دقيقة' },
    {
      id: 'PUB-3',
      cargoId: 'C-PRV-1',
      targetPath: 'SpecificOffice',
      status: 'Open',
      responseTimeoutMinutes: 1440,
      deadlineLabel: 'متبقي 23 ساعة و25 دقيقة',
      publishedAtLabel: 'منذ 35 دقيقة',
    },
    {
      id: 'PUB-4',
      cargoId: 'C-OWN-1',
      targetPath: 'AllDrivers',
      status: 'UnderAgreementReview',
      publishedAtLabel: 'منذ ساعتين',
    },
  ]

  const officeMarketOffers: OfficeMarketOffer[] = [
    {
      id: 'OMF-1',
      cargoId: 'C-MKT-2',
      publicationId: 'PUB-2',
      offeredAmount: 1920000,
      currency: 'YER',
      note: 'شاحنة مملوكة متاحة للتحميل صباح الغد.',
      status: 'Submitted',
      submittedAtLabel: 'منذ 30 دقيقة',
    },
  ]

  const privateDispatches: PrivateIncomingDispatch[] = [
    {
      id: 'PRV-1',
      cargoId: 'C-PRV-1',
      publicationId: 'PUB-3',
      fixedAmount: 14500,
      currency: 'SAR',
      responseState: 'PendingOfficeResponse',
      expiresInLabel: 'متبقي 23 ساعة',
    },
  ]

  const driverBidsOnMyLoads: IndependentDriverBid[] = [
    {
      id: 'DBID-1',
      cargoId: 'C-OWN-1',
      publicationId: 'PUB-4',
      driverId: 'DRV-NET-1',
      driverName: 'عبدالكريم علي الحاج',
      driverPhoneMasked: '+967 771 *** 881',
      isEndorsedInNetwork: true,
      vehicleSummary: 'قاطرة فولفو FH • 11-5520',
      offeredAmount: 1790000,
      currency: 'YER',
      note: 'جاهز للتحميل في عدن خلال ساعتين.',
      status: 'UnderAgreementReview',
      submittedAtLabel: 'منذ 25 دقيقة',
    },
  ]

  const agreements: AgreementRecord[] = [
    {
      id: 'AGR-1',
      cargoId: 'C-TRP-1',
      publicationId: 'PUB-LEGACY-1',
      agreedAmount: 2050000,
      currency: 'YER',
      finalConfirmer: 'CargoOwner',
      status: 'Confirmed',
      confirmedAtLabel: 'أمس • 04:00 م',
    },
    {
      id: 'AGR-2',
      cargoId: 'C-TRP-2',
      publicationId: 'PUB-LEGACY-2',
      agreedAmount: 980000,
      currency: 'YER',
      finalConfirmer: 'FacilityOfficeOrCompany',
      status: 'Confirmed',
      confirmedAtLabel: 'اليوم • 09:30 ص',
    },
    {
      id: 'AGR-3',
      cargoId: 'C-TRP-3',
      publicationId: 'PUB-LEGACY-3',
      agreedAmount: 1400000,
      currency: 'YER',
      finalConfirmer: 'CargoOwner',
      status: 'Confirmed',
      confirmedAtLabel: 'منذ يومين',
    },
  ]

  const assignments: AssignmentRecord[] = [
    {
      id: 'ASN-1',
      cargoId: 'C-TRP-1',
      agreementId: 'AGR-1',
      executorKind: 'internal_driver',
      sourcePath: 'internal_fleet_direct',
      driverId: 'DRV-INT-1',
      driverName: 'أحمد سالم الحاشدي',
      vehicleId: 'VEH-OWN-1',
      vehicleLabel: 'قاطرة فولفو FH (مملوكة)',
      plateNumber: '14-8891',
      status: 'Assigned',
      assignedAtLabel: 'أمس • 05:10 م',
    },
    {
      id: 'ASN-2',
      cargoId: 'C-TRP-2',
      agreementId: 'AGR-2',
      executorKind: 'internal_driver',
      sourcePath: 'internal_fleet_direct',
      driverId: 'DRV-INT-2',
      driverName: 'خالد ناصر الوادعي',
      vehicleId: 'VEH-OWN-2',
      vehicleLabel: 'دينا صندوق مبرد (مملوكة)',
      plateNumber: '16-3321',
      status: 'Assigned',
      assignedAtLabel: 'اليوم • 10:15 ص',
    },
    {
      id: 'ASN-3',
      cargoId: 'C-TRP-3',
      agreementId: 'AGR-3',
      executorKind: 'independent_driver',
      sourcePath: 'endorsed_network_driver_15m',
      driverId: 'DRV-NET-2',
      driverName: 'ناجي صالح المقطري',
      vehicleId: 'VEH-IND-EXT-1',
      vehicleLabel: 'شاحنة أكتروس (مركبة سائق مستقل)',
      plateNumber: '22-4410',
      timeoutMinutesSnapshot: 15,
      status: 'Assigned',
      assignedAtLabel: 'منذ يومين',
    },
  ]

  const trips: TripRecord[] = [
    {
      id: 'TRP-401',
      tripCode: 'TRP-2408',
      cargoId: 'C-TRP-1',
      agreementId: 'AGR-1',
      assignmentId: 'ASN-1',
      executorKind: 'internal_driver',
      driverId: 'DRV-INT-1',
      driverName: 'أحمد سالم الحاشدي',
      vehicleId: 'VEH-OWN-1',
      vehicleLabel: 'قاطرة فولفو FH',
      plateNumber: '14-8891',
      uiStatus: 'in_progress',
      lastCheckpointLabel: 'تعز — الحوبان',
      lastUpdatedLabel: 'منذ 12 دقيقة',
      pickupConfirmation: {
        confirmedByLabel: 'مدير مكتب النور للنقل البري',
        confirmedAtLabel: 'اليوم • 07:30 ص',
      },
      auditTrail: [
        {
          id: 'AUD-1',
          actionLabel: 'إسناد سائق داخلي ومركبة مملوكة',
          actorLabel: 'مكتب النور للنقل البري',
          timestampLabel: 'أمس • 05:10 م',
        },
        {
          id: 'AUD-2',
          actionLabel: 'بدء الرحلة وتأكيد استلام البضاعة',
          actorLabel: 'مكتب النور للنقل البري',
          timestampLabel: 'اليوم • 07:30 ص',
        },
      ],
    },
    {
      id: 'TRP-404',
      tripCode: 'TRP-2399',
      cargoId: 'C-TRP-2',
      agreementId: 'AGR-2',
      assignmentId: 'ASN-2',
      executorKind: 'internal_driver',
      driverId: 'DRV-INT-2',
      driverName: 'خالد ناصر الوادعي',
      vehicleId: 'VEH-OWN-2',
      vehicleLabel: 'دينا صندوق مبرد',
      plateNumber: '16-3321',
      uiStatus: 'ready_to_start',
      lastCheckpointLabel: 'صنعاء — نقطة التحميل',
      lastUpdatedLabel: 'منذ 9 دقائق',
      auditTrail: [
        {
          id: 'AUD-3',
          actionLabel: 'إسناد سائق داخلي ومركبة مملوكة (جاهزة للبدء)',
          actorLabel: 'مكتب النور للنقل البري',
          timestampLabel: 'اليوم • 10:15 ص',
        },
      ],
    },
    {
      id: 'TRP-395',
      tripCode: 'TRP-2395',
      cargoId: 'C-TRP-3',
      agreementId: 'AGR-3',
      assignmentId: 'ASN-3',
      executorKind: 'independent_driver',
      driverId: 'DRV-NET-2',
      driverName: 'ناجي صالح المقطري',
      vehicleId: 'VEH-IND-EXT-1',
      vehicleLabel: 'شاحنة أكتروس (مستقل)',
      plateNumber: '22-4410',
      uiStatus: 'completed',
      lastCheckpointLabel: 'تعز — المخازن المركزية (مكتملة)',
      lastUpdatedLabel: 'أمس • 07:45 م',
      deliveryConfirmation: {
        recipientName: 'محمد ثابت العريقي',
        note: 'تم الاستلام عبر تطبيق السائق وتأكيد المستلم.',
        confirmedByLabel: 'تطبيق السائق المستقل',
        confirmedAtLabel: 'أمس • 07:45 م',
      },
      auditTrail: [
        {
          id: 'AUD-4',
          actionLabel: 'اكتمال التسليم من تطبيق السائق',
          actorLabel: 'ناجي صالح المقطري (سائق مستقل)',
          timestampLabel: 'أمس • 07:45 م',
        },
      ],
    },
  ]

  const internalDrivers: InternalDriverRecord[] = [
    {
      id: 'DRV-INT-1',
      fullName: 'أحمد سالم الحاشدي',
      phone: '+967 770 112 409',
      licenseNumber: 'YE-HV-90124',
      licenseExpiryDate: '2028-04-15',
      availability: 'OnTrip',
      activeTripId: 'TRP-401',
    },
    {
      id: 'DRV-INT-2',
      fullName: 'خالد ناصر الوادعي',
      phone: '+967 734 880 120',
      licenseNumber: 'YE-HV-77412',
      licenseExpiryDate: '2027-11-20',
      availability: 'Available',
      activeTripId: 'TRP-404',
    },
    {
      id: 'DRV-INT-3',
      fullName: 'سالم عوض باوزير',
      phone: '+967 711 405 992',
      licenseNumber: 'YE-HV-64219',
      licenseExpiryDate: '2028-01-30',
      availability: 'Available',
    },
  ]

  const ownedVehicles: FacilityOwnedVehicle[] = [
    {
      id: 'VEH-OWN-1',
      ownershipType: 'Owned',
      vehicleTypeLabel: 'قاطرة ومقطورة',
      bodyTypeLabel: 'مغطاة',
      plateNumber: '14-8891',
      maxLoadTons: 32,
      supportsRefrigeration: false,
      supportsHazardous: false,
      status: 'OnTrip',
      currentAssignedTripId: 'TRP-401',
    },
    {
      id: 'VEH-OWN-2',
      ownershipType: 'Owned',
      vehicleTypeLabel: 'دينا مبردة',
      bodyTypeLabel: 'صندوق مبرد',
      plateNumber: '16-3321',
      maxLoadTons: 10,
      supportsRefrigeration: true,
      supportsHazardous: false,
      status: 'Available',
      currentAssignedTripId: 'TRP-404',
    },
    {
      id: 'VEH-OWN-3',
      ownershipType: 'Owned',
      vehicleTypeLabel: 'شاحنة ثقيلة',
      bodyTypeLabel: 'سطحة مسطحة',
      plateNumber: '18-7740',
      maxLoadTons: 28,
      supportsRefrigeration: false,
      supportsHazardous: false,
      status: 'Available',
    },
  ]

  return {
    entityTypeLabel: 'مكتب نقل',
    defaultEntityName: 'مكتب النور للنقل البري',
    userRoleLabel: 'مالك مكتب النقل',
    summarySubtitle:
      'إدارة الحمولات الواردة، وعروض السوق، وحمولات المكتب، وإسناد السائقين والمركبات المملوكة',
    cargos,
    publications,
    officeMarketOffers,
    privateDispatches,
    driverBidsOnMyLoads,
    agreements,
    assignments,
    trips,
    networkDrivers: SHARED_NETWORK_DRIVERS,
    internalDrivers,
    ownedVehicles,
  }
}

function buildCompanyBundle(): EntitySeedBundle {
  const base = buildOfficeBundle()
  const extraCrossBorderCargo: CargoRecord = {
    id: 'C-COMP-MKT-3',
    cargoCode: 'HML-2416',
    originKind: 'merchant_market',
    createdByLabel: 'تاجر',
    merchantOrOwnerName: 'مصانع الخليج للأغذية',
    categoryLabel: 'مواد مبردة',
    cargoTitle: 'شحنة عصائر ومواد مبردة (الرياض ← عدن)',
    quantity: 22,
    quantityUnit: 'طبلية',
    weightTons: 22,
    isWeightEstimated: false,
    packagingType: 'Palletized',
    thermalRequirement: 'Frozen',
    isHazardous: false,
    handlingMethod: 'Forklift',
    proposedBudgetAmount: 18500,
    proposedBudgetCurrency: 'SAR',
    requiredVehicleTypeLabel: 'براد تجميد (-18°)',
    routeScope: 'international',
    borderCrossingName: 'منفذ الوديعة البري (تجريبي Mock)',
    pickup: {
      countryCode: 'SA',
      countryNameAr: 'السعودية',
      governorateId: 'gov-sa-riyadh',
      governorateNameAr: 'منطقة الرياض',
      cityId: 'city-sa-riyadh',
      cityNameAr: 'الرياض',
      streetOrAreaDescription: 'المنطقة الصناعية الثانية',
      latitude: 24.7136,
      longitude: 46.6753,
    },
    delivery: {
      countryCode: 'YE',
      countryNameAr: 'اليمن',
      governorateId: 'gov-ye-aden',
      governorateNameAr: 'عدن',
      cityId: 'city-ye-aden',
      cityNameAr: 'عدن',
      streetOrAreaDescription: 'مستودعات البريقة',
      latitude: 12.7855,
      longitude: 45.0187,
    },
    readyDateIso: '2026-11-28',
    loadingDateIso: '2026-11-29',
    deliveryDateIso: '2026-12-03',
    attachments: [],
    status: 'PublishedPublic',
    createdAtLabel: 'منذ 8 دقائق',
    updatedAtLabel: 'منذ 8 دقائق',
  }

  const companyInternalTripReady: TripRecord = {
    id: 'TRP-508',
    tripCode: 'TRP-2410',
    cargoId: 'C-OWN-1',
    assignmentId: 'ASN-COMP-4',
    executorKind: 'internal_driver',
    driverId: 'DRV-INT-3',
    driverName: 'سالم عوض باوزير',
    vehicleId: 'VEH-OWN-3',
    vehicleLabel: 'شاحنة مرسيدس أكتروس (مملوكة للشركة)',
    plateNumber: '25-9940',
    uiStatus: 'ready_to_start',
    lastCheckpointLabel: 'عدن — رصيف التحميل',
    lastUpdatedLabel: 'منذ 5 دقائق',
    auditTrail: [
      {
        id: 'AUD-C1',
        actionLabel: 'إسناد سائق الشركة الداخلي ومركبتها المملوكة',
        actorLabel: 'شركة المسار اللوجستي لنقل البضائع',
        timestampLabel: 'اليوم • 11:05 ص',
      },
    ],
  }

  return {
    ...base,
    entityTypeLabel: 'شركة نقل',
    defaultEntityName: 'شركة المسار اللوجستي لنقل البضائع',
    userRoleLabel: 'مدير حساب شركة النقل',
    summarySubtitle:
      'إدارة أسطول الشركة المملوك، والحمولات الدولية والمحلية، وشبكة السائقين المزكّين',
    cargos: [extraCrossBorderCargo, ...base.cargos],
    publications: [
      {
        id: 'PUB-COMP-3',
        cargoId: 'C-COMP-MKT-3',
        targetPath: 'AllOffices',
        status: 'Open',
        publishedAtLabel: 'منذ 8 دقائق',
      },
      ...base.publications,
    ],
    trips: [...base.trips, companyInternalTripReady],
    ownedVehicles: [
      ...base.ownedVehicles,
      {
        id: 'VEH-OWN-4',
        ownershipType: 'Owned',
        vehicleTypeLabel: 'براد تجميد',
        bodyTypeLabel: 'صندوق مبرد -18°',
        plateNumber: '25-9940',
        maxLoadTons: 26,
        supportsRefrigeration: true,
        supportsHazardous: false,
        status: 'Available',
        currentAssignedTripId: 'TRP-508',
      },
    ],
  }
}

export function computeDashboardSnapshot(entityKind: EntityKind): DashboardCalculatedSnapshot {
  const bundle = entityKind === 'TransportCompany' ? buildCompanyBundle() : buildOfficeBundle()

  const marketOpenCount = bundle.cargos.filter(
    (c) => c.originKind === 'merchant_market' && (c.status === 'PublishedPublic' || c.status === 'ActiveWithOffers')
  ).length

  const privatePendingCount = bundle.privateDispatches.filter(
    (d) => d.responseState === 'PendingOfficeResponse'
  ).length

  const assignedCargoIds = new Set(bundle.assignments.map((a) => a.cargoId))
  const awaitingAssignmentCount = bundle.cargos.filter(
    (c) => c.status === 'Agreed' && !assignedCargoIds.has(c.id)
  ).length

  const readyTripsCount = bundle.trips.filter((t) => t.uiStatus === 'ready_to_start').length
  const inProgressTripsCount = bundle.trips.filter((t) => t.uiStatus === 'in_progress').length
  const completedTripsCount = bundle.trips.filter((t) => t.uiStatus === 'completed').length

  return {
    entityKind,
    entityTypeLabel: bundle.entityTypeLabel,
    defaultEntityName: bundle.defaultEntityName,
    userRoleLabel: bundle.userRoleLabel,
    summarySubtitle: bundle.summarySubtitle,
    isMockData: true,
    counts: {
      marketOpenCount,
      privatePendingCount,
      awaitingAssignmentCount,
      readyTripsCount,
      inProgressTripsCount,
      completedTripsCount,
      ownedVehiclesAvailableCount: bundle.ownedVehicles.filter((v) => v.status === 'Available').length,
      internalDriversAvailableCount: bundle.internalDrivers.filter((d) => d.availability === 'Available').length,
      networkDriversCount: bundle.networkDrivers.length,
    },
    cargos: bundle.cargos,
    publications: bundle.publications,
    officeMarketOffers: bundle.officeMarketOffers,
    privateDispatches: bundle.privateDispatches,
    driverBidsOnMyLoads: bundle.driverBidsOnMyLoads,
    agreements: bundle.agreements,
    assignments: bundle.assignments,
    trips: bundle.trips,
    networkDrivers: bundle.networkDrivers,
    internalDrivers: bundle.internalDrivers,
    ownedVehicles: bundle.ownedVehicles,
  }
}

export class MockOfficeWorkspaceService
  implements
    IDashboardSummaryService,
    ICargoWorkspaceService,
    IFleetService,
    ITripOperationsService
{
  async getWorkspaceSnapshot(entityKind: EntityKind): Promise<DashboardCalculatedSnapshot> {
    return computeDashboardSnapshot(entityKind)
  }

  async listCargos(entityKind: EntityKind): Promise<CargoRecord[]> {
    return computeDashboardSnapshot(entityKind).cargos
  }

  async listNetworkDrivers(entityKind: EntityKind): Promise<NetworkEndorsedDriver[]> {
    return computeDashboardSnapshot(entityKind).networkDrivers
  }

  async listInternalDrivers(entityKind: EntityKind): Promise<InternalDriverRecord[]> {
    return computeDashboardSnapshot(entityKind).internalDrivers
  }

  async listOwnedVehicles(entityKind: EntityKind): Promise<FacilityOwnedVehicle[]> {
    return computeDashboardSnapshot(entityKind).ownedVehicles
  }

  async listTrips(entityKind: EntityKind): Promise<TripRecord[]> {
    return computeDashboardSnapshot(entityKind).trips
  }
}

export const mockOfficeWorkspaceService = new MockOfficeWorkspaceService()
