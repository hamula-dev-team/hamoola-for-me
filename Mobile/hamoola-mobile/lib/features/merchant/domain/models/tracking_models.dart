/// Models for Merchant Map and Live Trip Tracking
library;

enum TripStage { toLoading, loaded, inTransit, arrived }

/// Filter criteria for drivers on the map and search list (Image 1)
class DriverFilterCriteria {
  final String
  vehicleCategory; // 'all', 'شاحنات', 'قاطرات', 'دينات', 'تبريد', 'أخرى'
  final String availabilityStatus; // 'all', 'available', 'busy', 'offline'
  final String governorate;
  final String cityOrDistrict;
  final String cargoType;

  const DriverFilterCriteria({
    this.vehicleCategory = 'all',
    this.availabilityStatus = 'all',
    this.governorate = 'all',
    this.cityOrDistrict = 'all',
    this.cargoType = 'all',
  });

  bool get isDefault =>
      vehicleCategory == 'all' &&
      availabilityStatus == 'all' &&
      governorate == 'all' &&
      cityOrDistrict == 'all' &&
      cargoType == 'all';

  DriverFilterCriteria copyWith({
    String? vehicleCategory,
    String? availabilityStatus,
    String? governorate,
    String? cityOrDistrict,
    String? cargoType,
  }) {
    return DriverFilterCriteria(
      vehicleCategory: vehicleCategory ?? this.vehicleCategory,
      availabilityStatus: availabilityStatus ?? this.availabilityStatus,
      governorate: governorate ?? this.governorate,
      cityOrDistrict: cityOrDistrict ?? this.cityOrDistrict,
      cargoType: cargoType ?? this.cargoType,
    );
  }
}

/// A location result supplied by a location provider or user selection.
class LocationSearchResult {
  final String name;
  final String subtitle;
  final String governorate;
  final String country;
  final double latitude;
  final double longitude;
  final double xRatio;
  final double yRatio;
  final double? xRatioYemen;
  final double? yRatioYemen;
  final bool isMajor;

  const LocationSearchResult({
    required this.name,
    required this.subtitle,
    required this.governorate,
    required this.country,
    required this.latitude,
    required this.longitude,
    required this.xRatio,
    required this.yRatio,
    this.xRatioYemen,
    this.yRatioYemen,
    this.isMajor = false,
  });
}

class AvailableTruckMarker {
  final String id;
  final String driverName;
  final String driverId;
  final String vehicleType;
  final String vehicleCategory;
  final String vehicleModel;
  final String plateNumber;
  final String capacity;
  final double rating;
  final int reviewsCount;
  final String currentCountry;
  final String currentCity;
  final String city; // for backward compatibility
  final String governorate;
  final String? district;
  final int distanceKm;
  final String avatarAsset;
  final String vehicleAsset;
  final double latitude;
  final double longitude;
  final double xRatio; // Relative X on regional canvas (0.0 to 1.0)
  final double yRatio; // Relative Y on regional canvas (0.0 to 1.0)
  final double? xRatioYemen; // Relative X when zoomed into Yemen
  final double? yRatioYemen; // Relative Y when zoomed into Yemen
  final bool isVerified;
  final String phone;
  final String availabilityStatus; // 'available', 'busy', 'offline'
  final bool returnToYemenAvailable;
  final String? preferredReturnDestination;
  final List<String> supportedCargoTypes;
  final bool isRefrigerated;

  const AvailableTruckMarker({
    required this.id,
    required this.driverName,
    required this.driverId,
    required this.vehicleType,
    this.vehicleCategory = '',
    this.vehicleModel = '',
    this.plateNumber = '',
    required this.capacity,
    required this.rating,
    this.reviewsCount = 0,
    required this.currentCountry,
    required this.currentCity,
    String? city,
    String? governorate,
    this.district,
    this.distanceKm = 0,
    this.avatarAsset = '',
    this.vehicleAsset = '',
    required this.latitude,
    required this.longitude,
    required this.xRatio,
    required this.yRatio,
    this.xRatioYemen,
    this.yRatioYemen,
    this.isVerified = false,
    this.phone = '',
    this.availabilityStatus = '',
    this.returnToYemenAvailable = false,
    this.preferredReturnDestination,
    this.supportedCargoTypes = const [],
    this.isRefrigerated = false,
  }) : city = city ?? currentCity,
       governorate = governorate ?? currentCity;

  bool get isAvailable => availabilityStatus == 'available';
  bool get isBusy => availabilityStatus == 'busy';
}

class TripMilestone {
  final String title;
  final String time;
  final String subtitle;
  final bool isCompleted;
  final bool isCurrent;

  const TripMilestone({
    required this.title,
    required this.time,
    required this.subtitle,
    this.isCompleted = false,
    this.isCurrent = false,
  });
}

class LiveTripTrackingData {
  final String orderId;
  final String cargoTitle;
  final String originCity;
  final String originLocation;
  final String destCity;
  final String destLocation;
  final String driverName;
  final String driverPhone;
  final String vehicleName;
  final String plateNumber;
  final TripStage currentStage;
  final double progressPercent;
  final String remainingDistance;
  final String remainingTimeEta;
  final String currentStatusText;
  final double temperatureReading;
  final List<TripMilestone> milestones;

  const LiveTripTrackingData({
    required this.orderId,
    required this.cargoTitle,
    required this.originCity,
    required this.originLocation,
    required this.destCity,
    required this.destLocation,
    required this.driverName,
    required this.driverPhone,
    required this.vehicleName,
    required this.plateNumber,
    required this.currentStage,
    required this.progressPercent,
    required this.remainingDistance,
    required this.remainingTimeEta,
    required this.currentStatusText,
    required this.temperatureReading,
    required this.milestones,
  });
}
