import 'dart:math' as math;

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

/// Lightweight SDK-agnostic coordinate point for domain calculations.
class GeoPoint {
  const GeoPoint(this.latitude, this.longitude);

  final double latitude;
  final double longitude;

  /// Great-circle Haversine distance in kilometers.
  static double haversineKm(GeoPoint a, GeoPoint b) {
    const earthRadiusKm = 6371.0;
    final dLat = _toRadians(b.latitude - a.latitude);
    final dLon = _toRadians(b.longitude - a.longitude);
    final lat1 = _toRadians(a.latitude);
    final lat2 = _toRadians(b.latitude);
    final sinLat = math.sin(dLat / 2);
    final sinLon = math.sin(dLon / 2);
    final h = sinLat * sinLat + math.cos(lat1) * math.cos(lat2) * sinLon * sinLon;
    return earthRadiusKm * 2 * math.atan2(math.sqrt(h), math.sqrt(1 - h));
  }

  static double _toRadians(double degrees) => degrees * math.pi / 180.0;
}

/// Synced active country stored in `ShipperLocalDb` with localized admin-level labels.
class CatalogCountry {
  const CatalogCountry({
    required this.countryId,
    required this.isoAlpha2,
    required this.isoAlpha3,
    required this.dialCode,
    required this.nameAr,
    required this.nameEn,
    required this.sortOrder,
    this.primaryRegionLabelAr = 'المنطقة الإدارية',
    this.primaryRegionLabelEn = 'Administrative Region',
    this.secondaryRegionLabelAr,
    this.secondaryRegionLabelEn,
  });

  final String countryId;
  final String isoAlpha2;
  final String isoAlpha3;
  final String dialCode;
  final String nameAr;
  final String nameEn;
  final int sortOrder;
  final String primaryRegionLabelAr;
  final String primaryRegionLabelEn;
  final String? secondaryRegionLabelAr;
  final String? secondaryRegionLabelEn;

  String label(bool isArabic) => isArabic ? nameAr : nameEn;
  String primaryRegionLabel(bool isArabic) =>
      isArabic ? primaryRegionLabelAr : primaryRegionLabelEn;
  String? secondaryRegionLabel(bool isArabic) =>
      isArabic ? secondaryRegionLabelAr : secondaryRegionLabelEn;

  factory CatalogCountry.fromSqlRow(Map<String, Object?> row) => CatalogCountry(
        countryId: row['country_id'] as String? ?? '',
        isoAlpha2: row['iso_alpha2'] as String? ?? '',
        isoAlpha3: row['iso_alpha3'] as String? ?? '',
        dialCode: row['dial_code'] as String? ?? '',
        nameAr: row['name_ar'] as String? ?? '',
        nameEn: row['name_en'] as String? ?? '',
        sortOrder: (row['sort_order'] as num?)?.toInt() ?? 0,
        primaryRegionLabelAr:
            row['primary_region_label_ar'] as String? ?? 'المنطقة الإدارية',
        primaryRegionLabelEn:
            row['primary_region_label_en'] as String? ?? 'Administrative Region',
        secondaryRegionLabelAr: row['secondary_region_label_ar'] as String?,
        secondaryRegionLabelEn: row['secondary_region_label_en'] as String?,
      );

  static const CatalogCountry baselineYemen = CatalogCountry(
    countryId: '10000000-0000-0000-0000-000000000001',
    isoAlpha2: 'YE',
    isoAlpha3: 'YEM',
    dialCode: '+967',
    nameAr: 'اليمن',
    nameEn: 'Yemen',
    sortOrder: 1,
    primaryRegionLabelAr: 'المحافظة',
    primaryRegionLabelEn: 'Governorate',
    secondaryRegionLabelAr: 'المديرية',
    secondaryRegionLabelEn: 'Directorate',
  );
}

/// Synced administrative region/governorate or level-2 sub-region stored in `ShipperLocalDb`.
class CatalogRegion {
  const CatalogRegion({
    required this.regionId,
    required this.countryId,
    required this.nameAr,
    required this.nameEn,
    required this.normalizedSearchText,
    required this.sortOrder,
    this.parentRegionId,
    this.adminLevel = 1,
  });

  final String regionId;
  final String countryId;
  final String nameAr;
  final String nameEn;
  final String normalizedSearchText;
  final int sortOrder;
  final String? parentRegionId;
  final int adminLevel;

  bool get isLevel1 => adminLevel == 1;
  bool get isLevel2 => adminLevel == 2;
  String label(bool isArabic) => isArabic ? nameAr : nameEn;

  factory CatalogRegion.fromSqlRow(Map<String, Object?> row) => CatalogRegion(
        regionId: row['region_id'] as String? ?? '',
        countryId: row['country_id'] as String? ?? '',
        nameAr: row['name_ar'] as String? ?? '',
        nameEn: row['name_en'] as String? ?? '',
        normalizedSearchText: row['normalized_search_text'] as String? ?? '',
        sortOrder: (row['sort_order'] as num?)?.toInt() ?? 0,
        parentRegionId: row['parent_region_id'] as String?,
        adminLevel: (row['admin_level'] as num?)?.toInt() ?? 1,
      );
}

/// Synced city or town/village stored in `ShipperLocalDb` with GIS coordinates.
class CatalogCity {
  const CatalogCity({
    required this.cityId,
    required this.regionId,
    required this.nameAr,
    required this.nameEn,
    required this.normalizedSearchText,
    required this.centerLatitude,
    required this.centerLongitude,
    required this.geofenceRadiusKm,
    required this.isOtherOption,
    required this.sortOrder,
    this.settlementKind = 'City',
  });

  final String cityId;
  final String regionId;
  final String nameAr;
  final String nameEn;
  final String normalizedSearchText;
  final double centerLatitude;
  final double centerLongitude;
  final double geofenceRadiusKm;
  final bool isOtherOption;
  final int sortOrder;
  final String settlementKind;

  GeoPoint get geoPoint => GeoPoint(centerLatitude, centerLongitude);

  String label(bool isArabic) => isArabic ? nameAr : nameEn;

  String defaultAddress(bool isArabic) => label(isArabic);

  factory CatalogCity.fromSqlRow(Map<String, Object?> row) => CatalogCity(
        cityId: row['city_id'] as String? ?? '',
        regionId: row['region_id'] as String? ?? '',
        nameAr: row['name_ar'] as String? ?? '',
        nameEn: row['name_en'] as String? ?? '',
        normalizedSearchText: row['normalized_search_text'] as String? ?? '',
        centerLatitude: (row['center_latitude'] as num?)?.toDouble() ?? 15.369445,
        centerLongitude: (row['center_longitude'] as num?)?.toDouble() ?? 44.191006,
        geofenceRadiusKm: (row['geofence_radius_km'] as num?)?.toDouble() ?? 20.0,
        isOtherOption: ((row['is_other_option'] as num?)?.toInt() ?? 0) == 1,
        sortOrder: (row['sort_order'] as num?)?.toInt() ?? 0,
        settlementKind: row['settlement_kind'] as String? ?? 'City',
      );

  /// Fallback baseline city objects aligned with `hamoola_db_test` UUIDs for offline initial draft seeding.
  static const CatalogCity baselineSanaa = CatalogCity(
    cityId: '30000000-0000-0000-0000-000000000001',
    regionId: '20000000-0000-0000-0000-000000000001',
    nameAr: 'صنعاء',
    nameEn: 'Sana\'a',
    normalizedSearchText: 'صنعاء sanaa sana\'a',
    centerLatitude: 15.369445,
    centerLongitude: 44.191006,
    geofenceRadiusKm: 20.0,
    isOtherOption: false,
    sortOrder: 1,
  );

  static const CatalogCity baselineAden = CatalogCity(
    cityId: '30000000-0000-0000-0000-000000000002',
    regionId: '20000000-0000-0000-0000-000000000002',
    nameAr: 'عدن',
    nameEn: 'Aden',
    normalizedSearchText: 'عدن aden',
    centerLatitude: 12.785497,
    centerLongitude: 45.018654,
    geofenceRadiusKm: 18.0,
    isOtherOption: false,
    sortOrder: 1,
  );

  static const CatalogCity baselineMukalla = CatalogCity(
    cityId: '30000000-0000-0000-0000-000000000003',
    regionId: '20000000-0000-0000-0000-000000000003',
    nameAr: 'المكلا',
    nameEn: 'Mukalla',
    normalizedSearchText: 'المكلا mukalla',
    centerLatitude: 14.542480,
    centerLongitude: 49.124241,
    geofenceRadiusKm: 20.0,
    isOtherOption: false,
    sortOrder: 1,
  );

  static const CatalogCity baselineTaiz = CatalogCity(
    cityId: '30000000-0000-0000-0000-000000000004',
    regionId: '20000000-0000-0000-0000-000000000004',
    nameAr: 'تعز',
    nameEn: 'Taiz',
    normalizedSearchText: 'تعز taiz',
    centerLatitude: 13.579520,
    centerLongitude: 44.020910,
    geofenceRadiusKm: 15.0,
    isOtherOption: false,
    sortOrder: 1,
  );
}

/// Synced sub-city neighborhood or sector stored in `ShipperLocalDb` with optional GIS override.
class CatalogDistrict {
  const CatalogDistrict({
    required this.districtId,
    required this.cityId,
    required this.nameAr,
    required this.nameEn,
    required this.normalizedSearchText,
    required this.isOtherOption,
    required this.sortOrder,
    this.centerLatitude,
    this.centerLongitude,
    this.geofenceRadiusKm,
    this.localUnitKind = 'Neighborhood',
  });

  final String districtId;
  final String cityId;
  final String nameAr;
  final String nameEn;
  final String normalizedSearchText;
  final double? centerLatitude;
  final double? centerLongitude;
  final double? geofenceRadiusKm;
  final bool isOtherOption;
  final int sortOrder;
  final String localUnitKind;

  String label(bool isArabic) => isArabic ? nameAr : nameEn;

  factory CatalogDistrict.fromSqlRow(Map<String, Object?> row) => CatalogDistrict(
        districtId: row['district_id'] as String? ?? '',
        cityId: row['city_id'] as String? ?? '',
        nameAr: row['name_ar'] as String? ?? '',
        nameEn: row['name_en'] as String? ?? '',
        normalizedSearchText: row['normalized_search_text'] as String? ?? '',
        centerLatitude: (row['center_latitude'] as num?)?.toDouble(),
        centerLongitude: (row['center_longitude'] as num?)?.toDouble(),
        geofenceRadiusKm: (row['geofence_radius_km'] as num?)?.toDouble(),
        isOtherOption: ((row['is_other_option'] as num?)?.toInt() ?? 0) == 1,
        sortOrder: (row['sort_order'] as num?)?.toInt() ?? 0,
        localUnitKind: row['local_unit_kind'] as String? ?? 'Neighborhood',
      );
}

/// Synced major Logistics Hub (`Port`, `BorderCrossing`, `IndustrialZone`) in `ShipperLocalDb`.
class CatalogLogisticsHub {
  const CatalogLogisticsHub({
    required this.hubId,
    required this.regionId,
    required this.hubKind,
    required this.nameAr,
    required this.nameEn,
    required this.normalizedSearchText,
    required this.centerLatitude,
    required this.centerLongitude,
    required this.geofenceRadiusKm,
    required this.sortOrder,
    this.cityId,
  });

  final String hubId;
  final String regionId;
  final String? cityId;
  final String hubKind;
  final String nameAr;
  final String nameEn;
  final String normalizedSearchText;
  final double centerLatitude;
  final double centerLongitude;
  final double geofenceRadiusKm;
  final int sortOrder;

  GeoPoint get geoPoint => GeoPoint(centerLatitude, centerLongitude);
  String label(bool isArabic) => isArabic ? nameAr : nameEn;

  factory CatalogLogisticsHub.fromSqlRow(Map<String, Object?> row) =>
      CatalogLogisticsHub(
        hubId: row['hub_id'] as String? ?? '',
        regionId: row['region_id'] as String? ?? '',
        cityId: row['city_id'] as String?,
        hubKind: row['hub_kind'] as String? ?? 'Port',
        nameAr: row['name_ar'] as String? ?? '',
        nameEn: row['name_en'] as String? ?? '',
        normalizedSearchText: row['normalized_search_text'] as String? ?? '',
        centerLatitude: (row['center_latitude'] as num?)?.toDouble() ?? 12.7885,
        centerLongitude: (row['center_longitude'] as num?)?.toDouble() ?? 44.9917,
        geofenceRadiusKm: (row['geofence_radius_km'] as num?)?.toDouble() ?? 8.0,
        sortOrder: (row['sort_order'] as num?)?.toInt() ?? 0,
      );
}

/// Full local snapshot of active & verified geography catalogs for hierarchical selection.
class GeographyCatalogSnapshot {
  const GeographyCatalogSnapshot({
    this.countries = const <CatalogCountry>[],
    this.regions = const <CatalogRegion>[],
    this.cities = const <CatalogCity>[],
    this.districts = const <CatalogDistrict>[],
    this.logisticsHubs = const <CatalogLogisticsHub>[],
  });

  final List<CatalogCountry> countries;
  final List<CatalogRegion> regions;
  final List<CatalogCity> cities;
  final List<CatalogDistrict> districts;
  final List<CatalogLogisticsHub> logisticsHubs;

  static const GeographyCatalogSnapshot baselineFallback = GeographyCatalogSnapshot(
    countries: <CatalogCountry>[CatalogCountry.baselineYemen],
    regions: <CatalogRegion>[
      CatalogRegion(
        regionId: '20000000-0000-0000-0000-000000000001',
        countryId: '10000000-0000-0000-0000-000000000001',
        nameAr: 'أمانة العاصمة',
        nameEn: 'Amanat Al Asimah',
        normalizedSearchText: 'امانه العاصمه amanat al asimah',
        sortOrder: 1,
      ),
      CatalogRegion(
        regionId: '20000000-0000-0000-0000-000000000002',
        countryId: '10000000-0000-0000-0000-000000000001',
        nameAr: 'عدن',
        nameEn: 'Aden',
        normalizedSearchText: 'عدن aden',
        sortOrder: 2,
      ),
      CatalogRegion(
        regionId: '20000000-0000-0000-0000-000000000003',
        countryId: '10000000-0000-0000-0000-000000000001',
        nameAr: 'حضرموت',
        nameEn: 'Hadramaut',
        normalizedSearchText: 'حضرموت hadramaut',
        sortOrder: 3,
      ),
      CatalogRegion(
        regionId: '20000000-0000-0000-0000-000000000004',
        countryId: '10000000-0000-0000-0000-000000000001',
        nameAr: 'تعز',
        nameEn: 'Taiz',
        normalizedSearchText: 'تعز taiz',
        sortOrder: 4,
      ),
    ],
    cities: <CatalogCity>[
      CatalogCity.baselineSanaa,
      CatalogCity.baselineAden,
      CatalogCity.baselineMukalla,
      CatalogCity.baselineTaiz,
    ],
  );
}

/// Location stop details stored inside a shipment draft (supports City/District and Logistics Hub).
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
    this.countryId,
    this.regionId,
    this.districtId,
    this.districtNameAr,
    this.districtNameEn,
    this.logisticsHubId,
    this.hubKind,
    this.hubNameAr,
    this.hubNameEn,
    this.customCityName,
    this.customDistrictName,
  });

  final String cityId;
  final String cityNameAr;
  final String cityNameEn;
  final String address;
  final String contactName;
  final String contactPhone;
  final double latitude;
  final double longitude;
  final String? countryId;
  final String? regionId;
  final String? districtId;
  final String? districtNameAr;
  final String? districtNameEn;
  final String? logisticsHubId;
  final String? hubKind;
  final String? hubNameAr;
  final String? hubNameEn;
  final String? customCityName;
  final String? customDistrictName;

  GeoPoint get geoPoint => GeoPoint(latitude, longitude);
  bool get isLogisticsHub =>
      logisticsHubId != null && logisticsHubId!.trim().isNotEmpty;

  String cityName(bool isArabic) {
    if (isLogisticsHub) {
      final hubLabel = isArabic ? (hubNameAr ?? '') : (hubNameEn ?? '');
      if (hubLabel.trim().isNotEmpty) return hubLabel;
    }
    final customCity = customCityName?.trim() ?? '';
    if (customCity.isNotEmpty) return customCity;
    final base = isArabic ? cityNameAr : cityNameEn;
    final customDist = customDistrictName?.trim() ?? '';
    if (customDist.isNotEmpty) return '$base - $customDist';
    final distLabel = isArabic ? (districtNameAr ?? '') : (districtNameEn ?? '');
    if (distLabel.trim().isNotEmpty) return '$base - $distLabel';
    return base;
  }

  bool get isPopulated =>
      ((hubNameAr ?? '').trim().isNotEmpty || cityNameAr.trim().isNotEmpty) &&
      address.trim().isNotEmpty;

  LocationStopDraft copyWith({
    String? cityId,
    String? cityNameAr,
    String? cityNameEn,
    String? address,
    String? contactName,
    String? contactPhone,
    double? latitude,
    double? longitude,
    String? countryId,
    String? regionId,
    String? districtId,
    bool clearDistrict = false,
    String? districtNameAr,
    String? districtNameEn,
    String? logisticsHubId,
    bool clearLogisticsHub = false,
    String? hubKind,
    String? hubNameAr,
    String? hubNameEn,
    String? customCityName,
    bool clearCustomCity = false,
    String? customDistrictName,
    bool clearCustomDistrict = false,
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
      countryId: countryId ?? this.countryId,
      regionId: regionId ?? this.regionId,
      districtId: clearDistrict ? null : (districtId ?? this.districtId),
      districtNameAr:
          clearDistrict ? null : (districtNameAr ?? this.districtNameAr),
      districtNameEn:
          clearDistrict ? null : (districtNameEn ?? this.districtNameEn),
      logisticsHubId:
          clearLogisticsHub ? null : (logisticsHubId ?? this.logisticsHubId),
      hubKind: clearLogisticsHub ? null : (hubKind ?? this.hubKind),
      hubNameAr: clearLogisticsHub ? null : (hubNameAr ?? this.hubNameAr),
      hubNameEn: clearLogisticsHub ? null : (hubNameEn ?? this.hubNameEn),
      customCityName:
          clearCustomCity ? null : (customCityName ?? this.customCityName),
      customDistrictName: clearCustomDistrict
          ? null
          : (customDistrictName ?? this.customDistrictName),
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
        if (countryId != null) 'countryId': countryId,
        if (regionId != null) 'regionId': regionId,
        if (districtId != null) 'districtId': districtId,
        if (districtNameAr != null) 'districtNameAr': districtNameAr,
        if (districtNameEn != null) 'districtNameEn': districtNameEn,
        if (logisticsHubId != null) 'logisticsHubId': logisticsHubId,
        if (hubKind != null) 'hubKind': hubKind,
        if (hubNameAr != null) 'hubNameAr': hubNameAr,
        if (hubNameEn != null) 'hubNameEn': hubNameEn,
        if (customCityName != null) 'customCityName': customCityName,
        if (customDistrictName != null)
          'customDistrictName': customDistrictName,
      };

  factory LocationStopDraft.fromJson(Map<String, dynamic> json) {
    return LocationStopDraft(
      cityId: json['cityId'] as String? ?? '',
      cityNameAr: json['cityNameAr'] as String? ?? '',
      cityNameEn: json['cityNameEn'] as String? ?? '',
      address: json['address'] as String? ?? '',
      contactName: json['contactName'] as String? ?? '',
      contactPhone: json['contactPhone'] as String? ?? '',
      latitude: (json['latitude'] as num?)?.toDouble() ?? 15.369445,
      longitude: (json['longitude'] as num?)?.toDouble() ?? 44.191006,
      countryId: json['countryId'] as String?,
      regionId: json['regionId'] as String?,
      districtId: json['districtId'] as String?,
      districtNameAr: json['districtNameAr'] as String?,
      districtNameEn: json['districtNameEn'] as String?,
      logisticsHubId: json['logisticsHubId'] as String?,
      hubKind: json['hubKind'] as String?,
      hubNameAr: json['hubNameAr'] as String?,
      hubNameEn: json['hubNameEn'] as String?,
      customCityName: json['customCityName'] as String?,
      customDistrictName: json['customDistrictName'] as String?,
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
    return GeoPoint.haversineKm(origin.geoPoint, dest.geoPoint).round();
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
