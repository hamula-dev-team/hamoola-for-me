import 'package:material_ui/material_ui.dart';

/// Status of a merchant freight order
enum MerchantOrderStatus {
  draft,
  pendingDriver,
  assignedDriver,
  inTransit,
  completed,
}

/// Domain model representing a merchant's freight order
class MerchantOrder {
  final String id;
  final String cargoName;
  final String originCity;
  final String destinationCity;
  final MerchantOrderStatus status;
  final int offersCount;
  final String? driverName;
  final String timeAgo;
  final IconData iconData;
  final String? vehicleType;
  final String? broadcastScope;
  final String? notes;
  final double? expectedPrice;
  final double? minBudget;
  final double? maxBudget;
  final double? agreedFare;
  final String? directStatus; // null, 'pending', 'accepted', 'rejected'
  final bool isPaid;
  final bool isClosed;
  final DateTime? closedAt;
  final String? targetProviderPhone;
  final String? targetProviderId;

  const MerchantOrder({
    required this.id,
    required this.cargoName,
    required this.originCity,
    required this.destinationCity,
    required this.status,
    this.offersCount = 0,
    this.driverName,
    required this.timeAgo,
    this.iconData = Icons.inventory_2_outlined,
    this.vehicleType,
    this.broadcastScope,
    this.notes,
    this.expectedPrice,
    this.minBudget,
    this.maxBudget,
    this.agreedFare,
    this.directStatus,
    this.isPaid = false,
    this.isClosed = false,
    this.closedAt,
    this.targetProviderPhone,
    this.targetProviderId,
  });

  String get orderNumber => id;
  String get cargoTitle => cargoName;
  double? get budget => expectedPrice ?? maxBudget ?? minBudget;
  String? get assignedDriverName => driverName;
  String? get assignedDriverPhone => targetProviderPhone;
  double? get directFee => agreedFare ?? expectedPrice ?? maxBudget;

  bool get isDirectOrder =>
      broadcastScope == 'driver' || broadcastScope == 'office';

  bool get isContactRevealed => isPaid;

  String get maskedTargetPhone {
    return 'محجوب حتى تأكيد الدفع';
  }

  bool get isEditable =>
      status == MerchantOrderStatus.draft ||
      status == MerchantOrderStatus.pendingDriver;

  String get statusLabel {
    if (status == MerchantOrderStatus.draft) {
      return 'مسودة';
    }
    if (isDirectOrder) {
      if (status == MerchantOrderStatus.assignedDriver) {
        return 'مسند للسائق';
      }
      if (directStatus == 'accepted') {
        return 'تم قبول الطلب (بانتظار الدفع)';
      }
      if (directStatus == 'rejected') {
        return 'اعتذر السائق';
      }
      if (directStatus == 'pending') {
        return 'بانتظار قبول السائق';
      }
    }
    switch (status) {
      case MerchantOrderStatus.draft:
        return 'مسودة';
      case MerchantOrderStatus.pendingDriver:
        return 'بانتظار اختيار سائق';
      case MerchantOrderStatus.assignedDriver:
        return 'مسند للسائق';
      case MerchantOrderStatus.inTransit:
        return 'قيد النقل';
      case MerchantOrderStatus.completed:
        return 'مكتمل';
    }
  }

  MerchantOrder copyWith({
    String? id,
    String? cargoName,
    String? originCity,
    String? destinationCity,
    MerchantOrderStatus? status,
    int? offersCount,
    String? driverName,
    String? timeAgo,
    IconData? iconData,
    String? vehicleType,
    String? broadcastScope,
    String? notes,
    double? expectedPrice,
    double? minBudget,
    double? maxBudget,
    double? agreedFare,
    String? directStatus,
    bool? isPaid,
    bool? isClosed,
    DateTime? closedAt,
    String? targetProviderPhone,
    String? targetProviderId,
  }) {
    return MerchantOrder(
      id: id ?? this.id,
      cargoName: cargoName ?? this.cargoName,
      originCity: originCity ?? this.originCity,
      destinationCity: destinationCity ?? this.destinationCity,
      status: status ?? this.status,
      offersCount: offersCount ?? this.offersCount,
      driverName: driverName ?? this.driverName,
      timeAgo: timeAgo ?? this.timeAgo,
      iconData: iconData ?? this.iconData,
      vehicleType: vehicleType ?? this.vehicleType,
      broadcastScope: broadcastScope ?? this.broadcastScope,
      notes: notes ?? this.notes,
      expectedPrice: expectedPrice ?? this.expectedPrice,
      minBudget: minBudget ?? this.minBudget,
      maxBudget: maxBudget ?? this.maxBudget,
      agreedFare: agreedFare ?? this.agreedFare,
      directStatus: directStatus ?? this.directStatus,
      isPaid: isPaid ?? this.isPaid,
      isClosed: isClosed ?? this.isClosed,
      closedAt: closedAt ?? this.closedAt,
      targetProviderPhone: targetProviderPhone ?? this.targetProviderPhone,
      targetProviderId: targetProviderId ?? this.targetProviderId,
    );
  }
}

class MerchantAttentionItem {
  final String id;
  final String orderId;
  final String title;
  final String description;
  final String timeAgo;
  final bool isOffers;
  final String actionText;

  const MerchantAttentionItem({
    required this.id,
    required this.orderId,
    required this.title,
    required this.description,
    required this.timeAgo,
    required this.isOffers,
    required this.actionText,
  });
}
