/// Represents a cargo transport request available in the marketplace for drivers to bid on.
class CargoBidOpportunity {
  final String id;
  final String title;
  final String merchantName;
  final double merchantRating;
  final String originCity;
  final String destinationCity;
  final int distanceKm;
  final double durationHours;
  final double weightTons;
  final String requiredTruckType;
  final String? temperatureSpec;
  final String urgencyLabel;
  final bool isUrgent;
  final int targetBudgetYmr;
  final int offersCount;
  final String loadingWindow;
  final String paymentTerms;
  final bool isInsuranceRequired;
  final String notes;
  final bool isPrivate;
  final String? imageAsset;
  final String? pickupArea;
  final String? dropoffArea;
  final String? cargoCategory;
  final String? cargoSubCategory;
  final String? packagingType;
  final String? loadingMethod;
  final String? truckRequirements;
  final String? additionalDetails;
  final List<String>? galleryImages;
  final List<String>? terms;
  final double? pickupLat;
  final double? pickupLng;
  final double? dropoffLat;
  final double? dropoffLng;
  final bool isExpiredOrClosed;

  const CargoBidOpportunity({
    required this.id,
    required this.title,
    required this.merchantName,
    required this.merchantRating,
    required this.originCity,
    required this.destinationCity,
    required this.distanceKm,
    required this.durationHours,
    required this.weightTons,
    required this.requiredTruckType,
    this.temperatureSpec,
    required this.urgencyLabel,
    required this.isUrgent,
    required this.targetBudgetYmr,
    required this.offersCount,
    required this.loadingWindow,
    required this.paymentTerms,
    required this.isInsuranceRequired,
    required this.notes,
    this.isPrivate = false,
    this.imageAsset,
    this.pickupArea,
    this.dropoffArea,
    this.cargoCategory,
    this.cargoSubCategory,
    this.packagingType,
    this.loadingMethod,
    this.truckRequirements,
    this.additionalDetails,
    this.galleryImages,
    this.terms,
    this.pickupLat,
    this.pickupLng,
    this.dropoffLat,
    this.dropoffLng,
    this.isExpiredOrClosed = false,
  });

  String get pickupLocationDisplay => pickupArea ?? originCity;
  String get dropoffLocationDisplay => dropoffArea ?? destinationCity;
  String get packagingDisplay => packagingType ?? 'غير محدد';
  String get loadingMethodDisplay => loadingMethod ?? 'غير محدد';
  String get truckRequirementsDisplay => truckRequirements ?? requiredTruckType;
  String get cargoCategoryDisplay => cargoCategory ?? 'غير محدد';
  String get cargoSubCategoryDisplay => cargoSubCategory ?? 'غير محدد';
  String get weightDisplay =>
      '${weightTons % 1 == 0 ? weightTons.toInt() : weightTons} طن';
  String get additionalDetailsDisplay =>
      additionalDetails ??
      (notes.isNotEmpty ? notes : 'لا توجد تفاصيل إضافية.');

  List<String> get imagesList {
    if (galleryImages != null && galleryImages!.isNotEmpty) {
      return galleryImages!;
    }
    if (imageAsset != null && imageAsset!.isNotEmpty) {
      return [imageAsset!];
    }
    return const [];
  }

  List<String> get termsList {
    if (terms != null && terms!.isNotEmpty) {
      return terms!;
    }
    return const [
      'الالتزام بموعد التحميل والتسليم.',
      'الحفاظ على سلامة الحمولة.',
      'أي تكاليف إضافية يجب أن تكون واضحة في العرض.',
    ];
  }
}

class DriverActiveTrip {
  final String tripId;
  final String cargoTitle;
  final String merchantName;
  final String merchantPhone;
  final String originCity;
  final String destinationCity;
  final String currentCheckpoint;
  final double progressRatio;
  final int payoutYmr;
  final String estimatedArrival;
  final String currentStatusText;

  const DriverActiveTrip({
    required this.tripId,
    required this.cargoTitle,
    required this.merchantName,
    required this.merchantPhone,
    required this.originCity,
    required this.destinationCity,
    required this.currentCheckpoint,
    required this.progressRatio,
    required this.payoutYmr,
    required this.estimatedArrival,
    required this.currentStatusText,
  });
}
