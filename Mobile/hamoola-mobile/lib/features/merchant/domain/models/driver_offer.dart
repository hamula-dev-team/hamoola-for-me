/// Domain model representing a competitive transport offer submitted by a truck driver.
class DriverOffer {
  final String id;
  final String orderId;
  final String driverId;
  final String driverName;
  final double rating;
  final int tripsCount;
  final String vehicleName;
  final String vehiclePlate;
  final double price;
  final String currency;
  final String pickupTimeText;
  final String deliveryTimeText;
  final bool isVerified;
  final bool isBestPrice;
  final bool isHighestRated;
  final bool isFastest;
  final String notes;
  final bool hasInsurance;
  final bool hasGpsTracking;
  final String driverPhone;

  const DriverOffer({
    required this.id,
    required this.orderId,
    required this.driverId,
    required this.driverName,
    required this.rating,
    required this.tripsCount,
    required this.vehicleName,
    required this.vehiclePlate,
    required this.price,
    this.currency = 'ر.ي',
    required this.pickupTimeText,
    required this.deliveryTimeText,
    this.isVerified = false,
    this.isBestPrice = false,
    this.isHighestRated = false,
    this.isFastest = false,
    required this.notes,
    this.hasInsurance = false,
    this.hasGpsTracking = false,
    this.driverPhone = '',
  });

  /// Formatted price with commas (e.g. 420,000)
  String get formattedPrice {
    final intPrice = price.toInt();
    final str = intPrice.toString();
    final reg = RegExp(r'\B(?=(\d{3})+(?!\d))');
    return str.replaceAllMapped(reg, (match) => ',');
  }
}
