import 'cargo_card_item.dart';

/// Models representing transport order creation and driver profile.

enum PublishTarget { allDrivers, specificDriver }

enum ContactMethod { whatsapp, call }

enum ScheduleFlexibility { exact, plusMinus6Hours, plusMinus12Hours }

class DriverProfile {
  final String id;
  final String name;
  final String profession;
  final double rating;
  final int reviewsCount;
  final bool isVerified;
  final bool isOnline;
  final String city;
  final String distance;
  final String vehicleType;
  final String vehicleModel;
  final String capacity;
  final String plateNumber;
  final String vehicleYear;
  final String vehicleCondition;
  final String vehicleBoxType;
  final int completedTrips;
  final String onTimeRate;
  final int yearsExperience;
  final String yearsOnPlatform;
  final String phone;
  final String avatarAsset;
  final String heroTruckAsset;
  final String bio;
  final String serviceRoutes;
  final List<String> supportedCargoTypes;
  final String selectedCargoType;
  final String latestReviewer;
  final String latestReviewDate;
  final String latestReviewText;
  final double latestReviewRating;

  const DriverProfile({
    required this.id,
    required this.name,
    this.profession = '',
    this.rating = 0,
    this.reviewsCount = 0,
    this.isVerified = false,
    this.isOnline = false,
    this.city = '',
    this.distance = '',
    this.vehicleType = '',
    this.vehicleModel = '',
    this.capacity = '',
    this.plateNumber = '',
    this.vehicleYear = '',
    this.vehicleCondition = '',
    this.vehicleBoxType = '',
    this.completedTrips = 0,
    this.onTimeRate = '',
    this.yearsExperience = 0,
    this.yearsOnPlatform = '',
    this.phone = '',
    this.avatarAsset = '',
    this.heroTruckAsset = '',
    this.bio = '',
    this.serviceRoutes = '',
    this.supportedCargoTypes = const [],
    this.selectedCargoType = '',
    this.latestReviewer = '',
    this.latestReviewDate = '',
    this.latestReviewText = '',
    this.latestReviewRating = 0,
  });
}

class TransportOrderDraft {
  static const Map<String, String> vehicleTypeLabels = {
    'Tractor': 'جرار',
    'TractorWithTrailer': 'جرار مع مقطورة',
    'HeavyTruck': 'شاحنة ثقيلة',
    'DumpTruck': 'شاحنة قلابة',
    'RefrigeratedTruck': 'شاحنة مبردة',
    'Dyna': 'دينا',
    'TankerTruck': 'شاحنة صهريجية',
    'HeavyEquipmentTransportTruck': 'شاحنة نقل معدات ثقيلة',
  };

  static String vehicleTypeLabelFor(String code) =>
      vehicleTypeLabels[code] ?? (code.isEmpty ? 'غير محدد' : code);

  static String? vehicleTypeCodeFor(String value) {
    if (vehicleTypeLabels.containsKey(value)) return value;
    for (final entry in vehicleTypeLabels.entries) {
      if (entry.value == value) return entry.key;
    }
    return null;
  }

  final String originCity;
  final String destCity;
  final String originAddressDetail;
  final String destAddressDetail;
  final double? originLatitude;
  final double? originLongitude;
  final double? destLatitude;
  final double? destLongitude;
  final CargoCardItem? cargo;
  final String vehicleType;
  final String loadingDate;
  final String loadingTime;
  final ScheduleFlexibility flexibility;
  final String minBudget;
  final String maxBudget;
  final bool isBudgetNegotiable;
  final PublishTarget target;
  final DriverProfile? selectedDriver;
  final String notes;
  final ContactMethod contactMethod;
  final String phone;

  const TransportOrderDraft({
    required this.originCity,
    required this.destCity,
    this.originAddressDetail = '',
    this.destAddressDetail = '',
    this.originLatitude,
    this.originLongitude,
    this.destLatitude,
    this.destLongitude,
    this.cargo,
    required this.vehicleType,
    required this.loadingDate,
    required this.loadingTime,
    required this.flexibility,
    required this.minBudget,
    required this.maxBudget,
    required this.isBudgetNegotiable,
    required this.target,
    this.selectedDriver,
    this.notes = '',
    this.contactMethod = ContactMethod.whatsapp,
    this.phone = '',
  });
}
