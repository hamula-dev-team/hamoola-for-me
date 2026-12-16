import 'package:latlong2/latlong.dart';

/// Filter tabs displayed on the My Shipments screen.
enum ShipmentStatusFilter {
  all,
  inMarket,
  awaitingEscrow,
  preparing,
  inTransit,
  completed,
}

/// Operational lifecycle states displayed on shipment cards.
enum ShipmentOperationalState {
  inMarket,
  awaitingEscrow,
  preparing,
  inTransit,
  completed,
}

/// Filter tabs displayed on the Shipment Drafts screen.
enum DraftStatusFilter {
  all,
  savedLocally,
  officialDrafts,
  pendingEdits,
}

/// Weight unit options supported in the shipment creation wizard.
enum WeightUnit {
  ton,
  kg,
}

/// Weight precision mode toggle options.
enum WeightPrecisionMode {
  estimated,
  exact,
}

/// Supported cargo categories.
enum CargoCategory {
  foodAndBeverage,
  constructionMaterials,
  generalCommercial,
  equipmentAndMachinery,
  other,
}

/// Quantity unit options for cargo items.
enum CargoItemUnit {
  carton,
  pallet,
  bag,
  barrel,
  piece,
  other,
}

/// Supported truck types for progressive vehicle disclosure.
enum TruckTypeOption {
  pickup,
  dyna,
  mediumLorry,
  heavySixWheel,
  tractorTrailer,
  other,
}

/// Conditional trailer or body configurations matching selected truck type.
enum TrailerOrBodyOption {
  flatbed136,
  reefer,
  curtainSider,
  tipper,
  tanker,
  lowbed,
  closedBox,
  openBox,
  refrigeratedBody,
}

/// Supported pricing modes.
enum PricingModeOption {
  openBidding,
  fixedPrice,
}

/// Supported currencies.
enum CurrencyOption {
  yer,
  sar,
  usd,
}

/// Steps in the 4-step flexible shipment creation wizard.
enum CreateShipmentStep {
  cargo,
  locations,
  operations,
  attachments,
}

/// Privacy-safe summary model for adaptive cards in My Shipments.
class ShipmentSummary {
  const ShipmentSummary({
    required this.id,
    required this.referenceNumber,
    required this.originCityAr,
    required this.originCityEn,
    required this.destinationCityAr,
    required this.destinationCityEn,
    required this.distanceKm,
    required this.cargoCategoryAr,
    required this.cargoCategoryEn,
    required this.weightTons,
    required this.truckTypeAr,
    required this.truckTypeEn,
    required this.state,
    this.offerCount = 0,
    this.escrowRemainingHours,
    this.transitRemainingKm,
  });

  final String id;
  final String referenceNumber;
  final String originCityAr;
  final String originCityEn;
  final String destinationCityAr;
  final String destinationCityEn;
  final int distanceKm;
  final String cargoCategoryAr;
  final String cargoCategoryEn;
  final double weightTons;
  final String truckTypeAr;
  final String truckTypeEn;
  final ShipmentOperationalState state;
  final int offerCount;
  final String? escrowRemainingHours;
  final int? transitRemainingKm;

  String originCity(bool isArabic) => isArabic ? originCityAr : originCityEn;
  String destinationCity(bool isArabic) =>
      isArabic ? destinationCityAr : destinationCityEn;
  String cargoCategory(bool isArabic) =>
      isArabic ? cargoCategoryAr : cargoCategoryEn;
  String truckType(bool isArabic) => isArabic ? truckTypeAr : truckTypeEn;
}

/// Single itemized cargo line inside a shipment draft.
class CargoItemDraft {
  const CargoItemDraft({
    required this.id,
    required this.name,
    required this.quantity,
    required this.unit,
    this.serverLoadItemId,
    this.itemOrder,
    this.weightValue,
    this.weightUnit,
    this.notes,
  });

  final String id;
  final String name;
  final int quantity;
  final CargoItemUnit unit;
  final String? serverLoadItemId;
  final int? itemOrder;
  final String? weightValue;
  final String? weightUnit;
  final String? notes;

  CargoItemDraft copyWith({
    String? id,
    String? name,
    int? quantity,
    CargoItemUnit? unit,
    String? serverLoadItemId,
    int? itemOrder,
    String? weightValue,
    String? weightUnit,
    String? notes,
  }) {
    return CargoItemDraft(
      id: id ?? this.id,
      name: name ?? this.name,
      quantity: quantity ?? this.quantity,
      unit: unit ?? this.unit,
      serverLoadItemId: serverLoadItemId ?? this.serverLoadItemId,
      itemOrder: itemOrder ?? this.itemOrder,
      weightValue: weightValue ?? this.weightValue,
      weightUnit: weightUnit ?? this.weightUnit,
      notes: notes ?? this.notes,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'name': name,
        'quantity': quantity,
        'unit': unit.name,
      };

  factory CargoItemDraft.fromJson(Map<String, dynamic> json) {
    return CargoItemDraft(
      id: json['id'] as String? ?? '',
      name: json['name'] as String? ?? '',
      quantity: (json['quantity'] as num?)?.toInt() ?? 1,
      unit: CargoItemUnit.values.firstWhere(
        (e) => e.name == json['unit'],
        orElse: () => CargoItemUnit.carton,
      ),
    );
  }
}

/// Predefined Yemeni logistics city anchor for quick map selection.
class YemeniCityOption {
  const YemeniCityOption({
    required this.id,
    required this.nameAr,
    required this.nameEn,
    required this.coordinates,
    required this.defaultAddressAr,
    required this.defaultAddressEn,
  });

  final String id;
  final String nameAr;
  final String nameEn;
  final LatLng coordinates;
  final String defaultAddressAr;
  final String defaultAddressEn;

  String label(bool isArabic) => isArabic ? nameAr : nameEn;
  String defaultAddress(bool isArabic) =>
      isArabic ? defaultAddressAr : defaultAddressEn;

  static const List<YemeniCityOption> presets = <YemeniCityOption>[
    YemeniCityOption(
      id: 'sanaa',
      nameAr: 'صنعاء',
      nameEn: 'Sana\'a',
      coordinates: LatLng(15.3694, 44.1910),
      defaultAddressAr: 'المنطقة الصناعية - شارع تعز، صنعاء',
      defaultAddressEn: 'Industrial Zone - Taiz St, Sana\'a',
    ),
    YemeniCityOption(
      id: 'aden',
      nameAr: 'عدن',
      nameEn: 'Aden',
      coordinates: LatLng(12.7855, 45.0187),
      defaultAddressAr: 'منطقة كالتكس اللوجستية - المنصورة، عدن',
      defaultAddressEn: 'Caltex Logistics Area - Al Mansoura, Aden',
    ),
    YemeniCityOption(
      id: 'hudaydah',
      nameAr: 'الحديدة',
      nameEn: 'Al Hudaydah',
      coordinates: LatLng(14.7979, 42.9540),
      defaultAddressAr: 'ميناء الحديدة - البوابة الشرقية',
      defaultAddressEn: 'Al Hudaydah Port - East Gate',
    ),
    YemeniCityOption(
      id: 'taiz',
      nameAr: 'تعز',
      nameEn: 'Taiz',
      coordinates: LatLng(13.5795, 44.0209),
      defaultAddressAr: 'الحوبان - المنطقة التجارية، تعز',
      defaultAddressEn: 'Al Hawban Commercial Area, Taiz',
    ),
    YemeniCityOption(
      id: 'mukalla',
      nameAr: 'المكلا',
      nameEn: 'Al Mukalla',
      coordinates: LatLng(14.5425, 49.1242),
      defaultAddressAr: 'منطقة فوة الصناعية، المكلا',
      defaultAddressEn: 'Fuwa Industrial Area, Al Mukalla',
    ),
    YemeniCityOption(
      id: 'ibb',
      nameAr: 'إب',
      nameEn: 'Ibb',
      coordinates: LatLng(13.9667, 44.1833),
      defaultAddressAr: 'الخط الدائري الجنوبي، إب',
      defaultAddressEn: 'South Ring Road, Ibb',
    ),
  ];

  static YemeniCityOption? byId(String? id) {
    if (id == null) return null;
    for (final city in presets) {
      if (city.id == id) return city;
    }
    return null;
  }
}

/// Location stop details stored inside a shipment draft.
class LocationStopDraft {
  const LocationStopDraft({
    required this.cityId,
    required this.cityNameAr,
    required this.cityNameEn,
    required this.address,
    required this.contactName,
    required this.contactPhone,
    required this.latitude,
    required this.longitude,
  });

  final String cityId;
  final String cityNameAr;
  final String cityNameEn;
  final String address;
  final String contactName;
  final String contactPhone;
  final double latitude;
  final double longitude;

  LatLng get latLng => LatLng(latitude, longitude);

  String cityName(bool isArabic) => isArabic ? cityNameAr : cityNameEn;

  bool get isPopulated =>
      cityNameAr.trim().isNotEmpty && address.trim().isNotEmpty;

  LocationStopDraft copyWith({
    String? cityId,
    String? cityNameAr,
    String? cityNameEn,
    String? address,
    String? contactName,
    String? contactPhone,
    double? latitude,
    double? longitude,
  }) {
    return LocationStopDraft(
      cityId: cityId ?? this.cityId,
      cityNameAr: cityNameAr ?? this.cityNameAr,
      cityNameEn: cityNameEn ?? this.cityNameEn,
      address: address ?? this.address,
      contactName: contactName ?? this.contactName,
      contactPhone: contactPhone ?? this.contactPhone,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'cityId': cityId,
        'cityNameAr': cityNameAr,
        'cityNameEn': cityNameEn,
        'address': address,
        'contactName': contactName,
        'contactPhone': contactPhone,
        'latitude': latitude,
        'longitude': longitude,
      };

  factory LocationStopDraft.fromJson(Map<String, dynamic> json) {
    return LocationStopDraft(
      cityId: json['cityId'] as String? ?? '',
      cityNameAr: json['cityNameAr'] as String? ?? '',
      cityNameEn: json['cityNameEn'] as String? ?? '',
      address: json['address'] as String? ?? '',
      contactName: json['contactName'] as String? ?? '',
      contactPhone: json['contactPhone'] as String? ?? '',
      latitude: (json['latitude'] as num?)?.toDouble() ?? 15.3694,
      longitude: (json['longitude'] as num?)?.toDouble() ?? 44.1910,
    );
  }
}

/// Photo attachment entry in a draft.
class DraftPhotoAttachment {
  const DraftPhotoAttachment({
    required this.id,
    required this.label,
    required this.sizeLabel,
    this.isUploaded = true,
    this.serverAttachmentId,
    this.currentFileId,
    this.localFilePath,
    this.contentType,
    this.sizeBytes,
  });

  final String id;
  final String label;
  final String sizeLabel;
  final bool isUploaded;
  final String? serverAttachmentId;
  final String? currentFileId;
  final String? localFilePath;
  final String? contentType;
  final int? sizeBytes;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'label': label,
        'sizeLabel': sizeLabel,
        'isUploaded': isUploaded,
      };

  factory DraftPhotoAttachment.fromJson(Map<String, dynamic> json) {
    return DraftPhotoAttachment(
      id: json['id'] as String? ?? '',
      label: json['label'] as String? ?? '',
      sizeLabel: json['sizeLabel'] as String? ?? '',
      isUploaded: json['isUploaded'] as bool? ?? true,
    );
  }
}

/// Supporting document entry in a draft.
class DraftDocumentAttachment {
  const DraftDocumentAttachment({
    required this.id,
    required this.fileName,
    required this.sizeLabel,
    this.serverAttachmentId,
    this.currentFileId,
    this.localFilePath,
    this.contentType,
    this.sizeBytes,
  });

  final String id;
  final String fileName;
  final String sizeLabel;
  final String? serverAttachmentId;
  final String? currentFileId;
  final String? localFilePath;
  final String? contentType;
  final int? sizeBytes;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'fileName': fileName,
        'sizeLabel': sizeLabel,
      };

  factory DraftDocumentAttachment.fromJson(Map<String, dynamic> json) {
    return DraftDocumentAttachment(
      id: json['id'] as String? ?? '',
      fileName: json['fileName'] as String? ?? '',
      sizeLabel: json['sizeLabel'] as String? ?? '',
    );
  }
}

/// Full local/official shipment draft edited in the 4-step wizard.
class ShipmentDraft {
  const ShipmentDraft({
    required this.id,
    required this.isOfficial,
    required this.revisionNumber,
    required this.updatedAtEpochMs,
    this.localRevision = 1,
    this.linkedLoadId,
    this.referenceNumber,
    this.isCategoryDisabled = false,
    this.hasUnsentLocalChanges = false,
    this.category,
    this.cargoDescription = '',
    this.items = const <CargoItemDraft>[],
    this.weightInput = '',
    this.weightUnit = WeightUnit.ton,
    this.weightPrecisionMode = WeightPrecisionMode.estimated,
    this.originStop,
    this.destinationStop,
    this.extraStops = const <LocationStopDraft>[],
    this.truckType,
    this.trailerOrBodyType,
    this.customVehicleDescription = '',
    this.allowAlternativeVehicle = true,
    this.loadingDateTimeIso,
    this.deliveryDeadlineIso,
    this.currency = CurrencyOption.yer,
    this.pricingMode = PricingModeOption.openBidding,
    this.declaredCargoValue = '',
    this.photos = const <DraftPhotoAttachment>[],
    this.documents = const <DraftDocumentAttachment>[],
  });

  final String id;
  final bool isOfficial;
  final int revisionNumber;
  final int updatedAtEpochMs;
  final int localRevision;
  final String? linkedLoadId;
  final String? referenceNumber;
  final bool isCategoryDisabled;
  final bool hasUnsentLocalChanges;

  // Step 1: Cargo & Items
  final CargoCategory? category;
  final String cargoDescription;
  final List<CargoItemDraft> items;
  final String weightInput;
  final WeightUnit weightUnit;
  final WeightPrecisionMode weightPrecisionMode;

  // Step 2: Locations & Route
  final LocationStopDraft? originStop;
  final LocationStopDraft? destinationStop;
  final List<LocationStopDraft> extraStops;

  // Step 3: Operations, Truck & Pricing
  final TruckTypeOption? truckType;
  final TrailerOrBodyOption? trailerOrBodyType;
  final String customVehicleDescription;
  final bool allowAlternativeVehicle;
  final String? loadingDateTimeIso;
  final String? deliveryDeadlineIso;
  final CurrencyOption currency;
  final PricingModeOption pricingMode;
  final String declaredCargoValue;

  // Step 4: Attachments
  final List<DraftPhotoAttachment> photos;
  final List<DraftDocumentAttachment> documents;

  /// Returns conditional trailer/body options matching the chosen truck type.
  static List<TrailerOrBodyOption> allowedBodiesForTruck(
    TruckTypeOption? truckType,
  ) {
    return switch (truckType) {
      TruckTypeOption.tractorTrailer || TruckTypeOption.heavySixWheel => const [
          TrailerOrBodyOption.flatbed136,
          TrailerOrBodyOption.reefer,
          TrailerOrBodyOption.curtainSider,
          TrailerOrBodyOption.tipper,
          TrailerOrBodyOption.tanker,
          TrailerOrBodyOption.lowbed,
        ],
      TruckTypeOption.dyna || TruckTypeOption.pickup => const [
          TrailerOrBodyOption.closedBox,
          TrailerOrBodyOption.openBox,
          TrailerOrBodyOption.refrigeratedBody,
        ],
      TruckTypeOption.mediumLorry => const [
          TrailerOrBodyOption.closedBox,
          TrailerOrBodyOption.openBox,
          TrailerOrBodyOption.refrigeratedBody,
          TrailerOrBodyOption.curtainSider,
        ],
      TruckTypeOption.other || null => const [],
    };
  }

  static bool showsTrailerDropdown(TruckTypeOption? truckType) =>
      truckType == TruckTypeOption.tractorTrailer ||
      truckType == TruckTypeOption.heavySixWheel;

  static bool showsMatchingBodyDropdown(TruckTypeOption? truckType) =>
      truckType == TruckTypeOption.dyna ||
      truckType == TruckTypeOption.pickup ||
      truckType == TruckTypeOption.mediumLorry;

  static bool showsCustomVehicleInput(TruckTypeOption? truckType) =>
      truckType == TruckTypeOption.other;

  bool get isCargoReady {
    final parsedWeight = double.tryParse(weightInput.trim());
    return category != null &&
        (cargoDescription.trim().isNotEmpty || items.isNotEmpty) &&
        parsedWeight != null &&
        parsedWeight > 0;
  }

  bool get isLocationsReady =>
      (originStop?.isPopulated ?? false) &&
      (destinationStop?.isPopulated ?? false);

  bool get isOperationsReady {
    if (truckType == null) return false;
    if (truckType == TruckTypeOption.other &&
        customVehicleDescription.trim().isEmpty) {
      return false;
    }
    if ((showsTrailerDropdown(truckType) ||
            showsMatchingBodyDropdown(truckType)) &&
        trailerOrBodyType == null) {
      return false;
    }
    return loadingDateTimeIso != null && deliveryDeadlineIso != null;
  }

  bool get isAttachmentsReady => photos.isNotEmpty;

  bool get isEmptyDraft =>
      category == null &&
      cargoDescription.trim().isEmpty &&
      items.isEmpty &&
      weightInput.trim().isEmpty &&
      originStop == null &&
      destinationStop == null &&
      truckType == null;

  int approximateDistanceKm() {
    final origin = originStop;
    final dest = destinationStop;
    if (origin == null || dest == null) return 0;
    const distance = Distance();
    final meters = distance.as(
      LengthUnit.Meter,
      origin.latLng,
      dest.latLng,
    );
    return (meters / 1000).round();
  }

  ShipmentDraft copyWith({
    String? id,
    bool? isOfficial,
    int? revisionNumber,
    int? updatedAtEpochMs,
    int? localRevision,
    String? linkedLoadId,
    String? referenceNumber,
    bool? isCategoryDisabled,
    bool? hasUnsentLocalChanges,
    CargoCategory? category,
    bool clearCategory = false,
    String? cargoDescription,
    List<CargoItemDraft>? items,
    String? weightInput,
    WeightUnit? weightUnit,
    WeightPrecisionMode? weightPrecisionMode,
    LocationStopDraft? originStop,
    bool clearOriginStop = false,
    LocationStopDraft? destinationStop,
    bool clearDestinationStop = false,
    List<LocationStopDraft>? extraStops,
    TruckTypeOption? truckType,
    bool clearTruckType = false,
    TrailerOrBodyOption? trailerOrBodyType,
    bool clearTrailerOrBodyType = false,
    String? customVehicleDescription,
    bool? allowAlternativeVehicle,
    String? loadingDateTimeIso,
    String? deliveryDeadlineIso,
    CurrencyOption? currency,
    PricingModeOption? pricingMode,
    String? declaredCargoValue,
    List<DraftPhotoAttachment>? photos,
    List<DraftDocumentAttachment>? documents,
  }) {
    return ShipmentDraft(
      id: id ?? this.id,
      isOfficial: isOfficial ?? this.isOfficial,
      revisionNumber: revisionNumber ?? this.revisionNumber,
      updatedAtEpochMs: updatedAtEpochMs ?? this.updatedAtEpochMs,
      localRevision: localRevision ?? this.localRevision,
      linkedLoadId: linkedLoadId ?? this.linkedLoadId,
      referenceNumber: referenceNumber ?? this.referenceNumber,
      isCategoryDisabled: isCategoryDisabled ?? this.isCategoryDisabled,
      hasUnsentLocalChanges:
          hasUnsentLocalChanges ?? this.hasUnsentLocalChanges,
      category: clearCategory ? null : (category ?? this.category),
      cargoDescription: cargoDescription ?? this.cargoDescription,
      items: items ?? this.items,
      weightInput: weightInput ?? this.weightInput,
      weightUnit: weightUnit ?? this.weightUnit,
      weightPrecisionMode: weightPrecisionMode ?? this.weightPrecisionMode,
      originStop: clearOriginStop ? null : (originStop ?? this.originStop),
      destinationStop: clearDestinationStop
          ? null
          : (destinationStop ?? this.destinationStop),
      extraStops: extraStops ?? this.extraStops,
      truckType: clearTruckType ? null : (truckType ?? this.truckType),
      trailerOrBodyType: clearTrailerOrBodyType
          ? null
          : (trailerOrBodyType ?? this.trailerOrBodyType),
      customVehicleDescription:
          customVehicleDescription ?? this.customVehicleDescription,
      allowAlternativeVehicle:
          allowAlternativeVehicle ?? this.allowAlternativeVehicle,
      loadingDateTimeIso: loadingDateTimeIso ?? this.loadingDateTimeIso,
      deliveryDeadlineIso: deliveryDeadlineIso ?? this.deliveryDeadlineIso,
      currency: currency ?? this.currency,
      pricingMode: pricingMode ?? this.pricingMode,
      declaredCargoValue: declaredCargoValue ?? this.declaredCargoValue,
      photos: photos ?? this.photos,
      documents: documents ?? this.documents,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'isOfficial': isOfficial,
        'revisionNumber': revisionNumber,
        'updatedAtEpochMs': updatedAtEpochMs,
        'referenceNumber': referenceNumber,
        'isCategoryDisabled': isCategoryDisabled,
        'hasUnsentLocalChanges': hasUnsentLocalChanges,
        'category': category?.name,
        'cargoDescription': cargoDescription,
        'items': items.map((e) => e.toJson()).toList(),
        'weightInput': weightInput,
        'weightUnit': weightUnit.name,
        'weightPrecisionMode': weightPrecisionMode.name,
        'originStop': originStop?.toJson(),
        'destinationStop': destinationStop?.toJson(),
        'extraStops': extraStops.map((e) => e.toJson()).toList(),
        'truckType': truckType?.name,
        'trailerOrBodyType': trailerOrBodyType?.name,
        'customVehicleDescription': customVehicleDescription,
        'allowAlternativeVehicle': allowAlternativeVehicle,
        'loadingDateTimeIso': loadingDateTimeIso,
        'deliveryDeadlineIso': deliveryDeadlineIso,
        'currency': currency.name,
        'pricingMode': pricingMode.name,
        'declaredCargoValue': declaredCargoValue,
        'photos': photos.map((e) => e.toJson()).toList(),
        'documents': documents.map((e) => e.toJson()).toList(),
      };

  factory ShipmentDraft.fromJson(Map<String, dynamic> json) {
    return ShipmentDraft(
      id: json['id'] as String? ?? '',
      isOfficial: json['isOfficial'] as bool? ?? false,
      revisionNumber: (json['revisionNumber'] as num?)?.toInt() ?? 1,
      updatedAtEpochMs: (json['updatedAtEpochMs'] as num?)?.toInt() ?? 0,
      referenceNumber: json['referenceNumber'] as String?,
      isCategoryDisabled: json['isCategoryDisabled'] as bool? ?? false,
      hasUnsentLocalChanges: json['hasUnsentLocalChanges'] as bool? ?? false,
      category: CargoCategory.values.cast<CargoCategory?>().firstWhere(
            (e) => e?.name == json['category'],
            orElse: () => null,
          ),
      cargoDescription: json['cargoDescription'] as String? ?? '',
      items: (json['items'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(CargoItemDraft.fromJson)
          .toList(),
      weightInput: json['weightInput'] as String? ?? '',
      weightUnit: WeightUnit.values.firstWhere(
        (e) => e.name == json['weightUnit'],
        orElse: () => WeightUnit.ton,
      ),
      weightPrecisionMode: WeightPrecisionMode.values.firstWhere(
        (e) => e.name == json['weightPrecisionMode'],
        orElse: () => WeightPrecisionMode.estimated,
      ),
      originStop: json['originStop'] is Map<String, dynamic>
          ? LocationStopDraft.fromJson(
              json['originStop'] as Map<String, dynamic>,
            )
          : null,
      destinationStop: json['destinationStop'] is Map<String, dynamic>
          ? LocationStopDraft.fromJson(
              json['destinationStop'] as Map<String, dynamic>,
            )
          : null,
      extraStops: (json['extraStops'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(LocationStopDraft.fromJson)
          .toList(),
      truckType: TruckTypeOption.values.cast<TruckTypeOption?>().firstWhere(
            (e) => e?.name == json['truckType'],
            orElse: () => null,
          ),
      trailerOrBodyType:
          TrailerOrBodyOption.values.cast<TrailerOrBodyOption?>().firstWhere(
                (e) => e?.name == json['trailerOrBodyType'],
                orElse: () => null,
              ),
      customVehicleDescription:
          json['customVehicleDescription'] as String? ?? '',
      allowAlternativeVehicle:
          json['allowAlternativeVehicle'] as bool? ?? true,
      loadingDateTimeIso: json['loadingDateTimeIso'] as String?,
      deliveryDeadlineIso: json['deliveryDeadlineIso'] as String?,
      currency: CurrencyOption.values.firstWhere(
        (e) => e.name == json['currency'],
        orElse: () => CurrencyOption.yer,
      ),
      pricingMode: PricingModeOption.values.firstWhere(
        (e) => e.name == json['pricingMode'],
        orElse: () => PricingModeOption.openBidding,
      ),
      declaredCargoValue: json['declaredCargoValue'] as String? ?? '',
      photos: (json['photos'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(DraftPhotoAttachment.fromJson)
          .toList(),
      documents: (json['documents'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(DraftDocumentAttachment.fromJson)
          .toList(),
    );
  }
}
