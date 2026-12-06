import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_colors.dart';

import 'cargo_bid_opportunity.dart';
import '../../../../core/database/daos/trip_dao.dart';

/// Milestone definition for driver trip execution
class DriverTripMilestone {
  final int stageNumber;
  final String title;
  final String description;
  final String actionButtonLabel;
  final String confirmationPrompt;
  final bool isConfirmationRequired;

  const DriverTripMilestone({
    required this.stageNumber,
    required this.title,
    required this.description,
    required this.actionButtonLabel,
    required this.confirmationPrompt,
    this.isConfirmationRequired = false,
  });

  static const List<DriverTripMilestone> allMilestones = [
    DriverTripMilestone(
      stageNumber: 1,
      title: 'قبول الطلب وتأكيد الدفع',
      description:
          'تم توثيق الاتفاق مع التاجر وتأمين المقابل المالي عبر المنصة.',
      actionButtonLabel: 'بدء الاستعداد والتوجه للتحميل',
      confirmationPrompt: 'هل أنت مستعد للانطلاق إلى موقع التحميل الآن؟',
    ),
    DriverTripMilestone(
      stageNumber: 2,
      title: 'التوجه إلى موقع التحميل',
      description: 'الشاحنة في طريقها إلى مستودع التاجر لاستلام الحمولة.',
      actionButtonLabel: 'تأكيد الوصول لموقع التحميل',
      confirmationPrompt: 'هل وصلت فعلياً إلى بوابة مستودع التحميل؟',
    ),
    DriverTripMilestone(
      stageNumber: 3,
      title: 'الوصول إلى موقع التحميل',
      description: 'وصلت الشاحنة إلى الموقع وبانتظار بدء التحميل والتستيف.',
      actionButtonLabel: 'بدء عملية التحميل والتستيف',
      confirmationPrompt: 'هل بدأ عمال المستودع في تحميل البضاعة على الشاحنة؟',
    ),
    DriverTripMilestone(
      stageNumber: 4,
      title: 'عملية التحميل والتستيف',
      description:
          'جاري تحميل وتثبيت الحمولات والتأكد من أجهزة التبريد والأربطة.',
      actionButtonLabel: 'تأكيد استلام الحمولة وبدء النقل',
      confirmationPrompt:
          'تأكيد: هل تم فحص الحمولة واستلام البوليصة وجاهز للانطلاق؟',
      isConfirmationRequired: true,
    ),
    DriverTripMilestone(
      stageNumber: 5,
      title: 'انطلاق الرحلة وبدء النقل',
      description: 'تم استلام الشحنة رسمياً وبدأت الرحلة على الطريق السريع.',
      actionButtonLabel: 'متابعة السير عبر نقاط الطريق',
      confirmationPrompt: 'هل تريد تحديث نقطة العبور الحالية للشاحنة؟',
    ),
    DriverTripMilestone(
      stageNumber: 6,
      title: 'متابعة الرحلة (في الطريق)',
      description: 'الشاحنة تعبر ممر النقل السريع نحو مدينة التسليم.',
      actionButtonLabel: 'تأكيد الوصول إلى موقع التسليم',
      confirmationPrompt: 'تأكيد: هل وصلت الشاحنة إلى رصيف التسليم النهائي؟',
      isConfirmationRequired: true,
    ),
    DriverTripMilestone(
      stageNumber: 7,
      title: 'الوصول إلى موقع التسليم',
      description: 'وصلت الشاحنة إلى مستودع التسليم وبدأت معاينة الطرود.',
      actionButtonLabel: 'تأكيد تسليم الشحنة للعميل',
      confirmationPrompt: 'هل تم تفريغ الشحنة بالكامل وتوقيع سند الاستلام؟',
      isConfirmationRequired: true,
    ),
    DriverTripMilestone(
      stageNumber: 8,
      title: 'تأكيد التسليم بنجاح',
      description: 'تم تسليم الشحنة وفحصها وتوقيع الاستلام من المستلم.',
      actionButtonLabel: 'إغلاق الرحلة وتحصيل الأرباح',
      confirmationPrompt: 'هل تود إنهاء الرحلة رسميًا وإيداع الأجر في محفظتك؟',
      isConfirmationRequired: true,
    ),
    DriverTripMilestone(
      stageNumber: 9,
      title: 'اكتملت الرحلة وتمت التسوية',
      description: 'تم إغلاق الرحلة وإيداع المستحقات في محفظتك بنجاح.',
      actionButtonLabel: 'عرض إيصال التسوية',
      confirmationPrompt: '',
    ),
  ];

  static DriverTripMilestone forStage(int stage) {
    return allMilestones.firstWhere(
      (m) => m.stageNumber == stage,
      orElse: () => allMilestones.first,
    );
  }
}

/// Model representing a driver trip with complete execution lifecycle
class DriverTrip {
  final String id;
  final String orderId;
  final String cargoTitle;
  final String merchantName;
  final String merchantPhone;
  final String originCity;
  final String destinationCity;
  final int distanceKm;
  final int payoutYmr;
  final String currentCheckpoint;
  final int stage; // 1 to 9
  final bool isCompleted;
  final bool isCancelled;
  final DateTime createdAt;
  final DateTime? completedAt;
  final String cargoDetails;
  final double weightTons;
  final String truckType;
  final String pickupLocation;
  final String dropoffLocation;
  final String loadingWindow;
  final String notes;

  const DriverTrip({
    required this.id,
    required this.orderId,
    required this.cargoTitle,
    required this.merchantName,
    required this.merchantPhone,
    required this.originCity,
    required this.destinationCity,
    required this.distanceKm,
    required this.payoutYmr,
    required this.currentCheckpoint,
    required this.stage,
    this.isCompleted = false,
    this.isCancelled = false,
    required this.createdAt,
    this.completedAt,
    required this.cargoDetails,
    required this.weightTons,
    required this.truckType,
    required this.pickupLocation,
    required this.dropoffLocation,
    required this.loadingWindow,
    required this.notes,
  });

  DriverTrip copyWith({
    String? id,
    String? orderId,
    String? cargoTitle,
    String? merchantName,
    String? merchantPhone,
    String? originCity,
    String? destinationCity,
    int? distanceKm,
    int? payoutYmr,
    String? currentCheckpoint,
    int? stage,
    bool? isCompleted,
    bool? isCancelled,
    DateTime? createdAt,
    DateTime? completedAt,
    String? cargoDetails,
    double? weightTons,
    String? truckType,
    String? pickupLocation,
    String? dropoffLocation,
    String? loadingWindow,
    String? notes,
  }) {
    return DriverTrip(
      id: id ?? this.id,
      orderId: orderId ?? this.orderId,
      cargoTitle: cargoTitle ?? this.cargoTitle,
      merchantName: merchantName ?? this.merchantName,
      merchantPhone: merchantPhone ?? this.merchantPhone,
      originCity: originCity ?? this.originCity,
      destinationCity: destinationCity ?? this.destinationCity,
      distanceKm: distanceKm ?? this.distanceKm,
      payoutYmr: payoutYmr ?? this.payoutYmr,
      currentCheckpoint: currentCheckpoint ?? this.currentCheckpoint,
      stage: stage ?? this.stage,
      isCompleted: isCompleted ?? this.isCompleted,
      isCancelled: isCancelled ?? this.isCancelled,
      createdAt: createdAt ?? this.createdAt,
      completedAt: completedAt ?? this.completedAt,
      cargoDetails: cargoDetails ?? this.cargoDetails,
      weightTons: weightTons ?? this.weightTons,
      truckType: truckType ?? this.truckType,
      pickupLocation: pickupLocation ?? this.pickupLocation,
      dropoffLocation: dropoffLocation ?? this.dropoffLocation,
      loadingWindow: loadingWindow ?? this.loadingWindow,
      notes: notes ?? this.notes,
    );
  }

  String get stageTitle => DriverTripMilestone.forStage(stage).title;
  String get stageDescription =>
      DriverTripMilestone.forStage(stage).description;

  double get progressRatio {
    if (isCompleted) return 1.0;
    return (stage.clamp(1, 9) - 1) / 8.0;
  }

  String get routeLabel => '$originCity ← $destinationCity';

  DriverActiveTrip toActiveTrip() {
    return DriverActiveTrip(
      tripId: id,
      cargoTitle: cargoTitle,
      merchantName: merchantName,
      merchantPhone: merchantPhone,
      originCity: originCity,
      destinationCity: destinationCity,
      currentCheckpoint: currentCheckpoint,
      progressRatio: progressRatio,
      payoutYmr: payoutYmr,
      estimatedArrival: stage >= 7 ? 'وصلت للشحنة' : 'ساعتان و 15 دقيقة',
      currentStatusText: stageTitle,
    );
  }
}

/// Bid placed by driver on an open marketplace cargo
class DriverBidItem {
  final String id;
  final String cargoId;
  final String cargoTitle;
  final String originCity;
  final String destinationCity;
  final int distanceKm;
  final int bidAmount;
  final int targetBudget;
  final String status; // 'pending', 'accepted', 'rejected'
  final DateTime submittedAt;
  final String cargoType;
  final bool isPrivate;
  final String truckType;
  final String currencyCode; // 'YER', 'SAR', 'USD'
  final String? notes;

  const DriverBidItem({
    required this.id,
    required this.cargoId,
    required this.cargoTitle,
    required this.originCity,
    required this.destinationCity,
    required this.distanceKm,
    required this.bidAmount,
    required this.targetBudget,
    required this.status,
    required this.submittedAt,
    required this.cargoType,
    this.isPrivate = false,
    required this.truckType,
    this.currencyCode = 'YER',
    this.notes,
  });

  String get currencyLabel {
    switch (currencyCode) {
      case 'SAR':
        return 'ريال سعودي';
      case 'USD':
        return 'دولار أمريكي';
      case 'YER':
      default:
        return 'ريال يمني';
    }
  }

  String get currencySymbol {
    switch (currencyCode) {
      case 'SAR':
        return 'ر.س';
      case 'USD':
        return '\$';
      case 'YER':
      default:
        return 'ر.ي';
    }
  }

  String get statusLabel {
    switch (status) {
      case 'accepted':
        return 'مقبول';
      case 'rejected':
        return 'مرفوض';
      case 'pending':
      default:
        return 'قيد الانتظار';
    }
  }

  Color get statusColor {
    switch (status) {
      case 'accepted':
        return AppColors.successDark;
      case 'rejected':
        return AppColors.statusNeutralText;
      case 'pending':
      default:
        return AppColors.info;
    }
  }
}

/// Direct transport request sent exclusively to the driver
class DriverDirectRequestItem {
  final String id;
  final String cargoTitle;
  final String merchantName;
  final String merchantPhone;
  final String originCity;
  final String destinationCity;
  final int offeredFare;
  final String status; // 'pending', 'accepted', 'declined'
  final String loadingWindow;
  final String truckType;
  final String notes;
  final DateTime receivedAt;

  const DriverDirectRequestItem({
    required this.id,
    required this.cargoTitle,
    required this.merchantName,
    required this.merchantPhone,
    required this.originCity,
    required this.destinationCity,
    required this.offeredFare,
    required this.status,
    required this.loadingWindow,
    required this.truckType,
    required this.notes,
    required this.receivedAt,
  });

  DriverDirectRequestItem copyWith({String? status}) {
    return DriverDirectRequestItem(
      id: id,
      cargoTitle: cargoTitle,
      merchantName: merchantName,
      merchantPhone: merchantPhone,
      originCity: originCity,
      destinationCity: destinationCity,
      offeredFare: offeredFare,
      status: status ?? this.status,
      loadingWindow: loadingWindow,
      truckType: truckType,
      notes: notes,
      receivedAt: receivedAt,
    );
  }
}

/// In-memory driver state used by screens while their APIs are unavailable.
class DriverSimulationStore extends ChangeNotifier {
  static final DriverSimulationStore instance =
      DriverSimulationStore._internal();
  factory DriverSimulationStore() => instance;

  DriverSimulationStore._internal() {
    resetToInitialState();
  }

  late List<CargoBidOpportunity> _opportunities;
  late List<DriverBidItem> _bids;
  late List<DriverDirectRequestItem> _directRequests;
  DriverTrip? _activeTrip;
  late List<DriverTrip> _completedTrips;
  late List<DriverTrip> _upcomingTrips;

  final TripDao _tripDao = TripDao();

  /// Loads trips from SQLite database into memory
  Future<void> loadFromDatabase() async {
    try {
      final storedTrips = await _tripDao.getAllDriverTrips();
      if (storedTrips.isNotEmpty) {
        final completed = storedTrips.where((t) => t.isCompleted).toList();
        final uncompleted = storedTrips.where((t) => !t.isCompleted).toList();
        _completedTrips = completed;
        if (uncompleted.isNotEmpty) {
          _activeTrip = uncompleted.firstWhere(
            (t) => t.stage > 1,
            orElse: () => uncompleted.first,
          );
          _upcomingTrips = uncompleted
              .where((t) => t.id != _activeTrip?.id)
              .toList();
        }
        notifyListeners();
      }
    } catch (e) {
      debugPrint('DriverSimulationStore loadFromDatabase warning: $e');
    }
  }

  // Getters
  List<CargoBidOpportunity> get opportunities =>
      List.unmodifiable(_opportunities);
  List<DriverBidItem> get bids => List.unmodifiable(_bids);
  List<DriverDirectRequestItem> get directRequests =>
      List.unmodifiable(_directRequests);
  DriverTrip? get activeTrip => _activeTrip;
  List<DriverTrip> get completedTrips => List.unmodifiable(_completedTrips);
  List<DriverTrip> get upcomingTrips => List.unmodifiable(_upcomingTrips);

  int get completedTripsCount => _completedTrips.length;
  int get activeOrdersCount =>
      _bids.where((b) => b.status == 'pending').length +
      _directRequests.where((d) => d.status == 'pending').length;
  int get availableOpportunitiesCount => _opportunities.length;

  void resetToInitialState() {
    _opportunities = [];
    _bids = [];
    _directRequests = [];
    _activeTrip = null;
    _completedTrips = [];
    _upcomingTrips = [];
    _favoriteCargoIds.clear();
    notifyListeners();
  }

  final Set<String> _favoriteCargoIds = {};

  // Favorites
  bool isFavorite(String cargoId) => _favoriteCargoIds.contains(cargoId);
  void toggleFavorite(String cargoId) {
    if (_favoriteCargoIds.contains(cargoId)) {
      _favoriteCargoIds.remove(cargoId);
    } else {
      _favoriteCargoIds.add(cargoId);
    }
    notifyListeners();
  }

  // Duplicate bid check
  bool hasBidOnCargo(String cargoId) =>
      _bids.any((b) => b.cargoId == cargoId && b.status != 'rejected');

  DriverBidItem? getBidForCargo(String cargoId) {
    for (final b in _bids) {
      if (b.cargoId == cargoId && b.status != 'rejected') return b;
    }
    return null;
  }

  CargoBidOpportunity? findOpportunityById(String id) {
    for (final opp in _opportunities) {
      if (opp.id == id) return opp;
    }
    return null;
  }
}
