import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:sqflite/sqflite.dart';
import '../../../features/merchant/domain/models/merchant_order.dart';
import '../../../features/merchant/domain/models/driver_offer.dart';
import '../app_database.dart';
import '../database_tables.dart';

/// Data Access Object for Orders and Offers in SQLite database.
class OrderDao {
  final AppDatabase _dbManager;

  OrderDao({AppDatabase? dbManager}) : _dbManager = dbManager ?? AppDatabase.instance;

  Future<Database> get _db => _dbManager.database;

  Future<void> insertOrUpdateOrder(
    MerchantOrder order, {
    List<DriverOffer>? offers,
    String userId = '',
  }) async {
    final db = await _db;
    final row = _orderToRow(order, offers: offers, userId: userId);
    await db.insert(
      DatabaseTables.tableOrders,
      row,
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<void> insertOrdersBatch(
    List<MerchantOrder> orders, {
    Map<String, List<DriverOffer>>? offersMap,
    String userId = '',
  }) async {
    final db = await _db;
    final batch = db.batch();
    for (final order in orders) {
      final offers = offersMap?[order.id];
      batch.insert(
        DatabaseTables.tableOrders,
        _orderToRow(order, offers: offers, userId: userId),
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  Future<List<MerchantOrder>> getAllOrders({String? userId}) async {
    final db = await _db;
    final List<Map<String, dynamic>> results = await db.query(
      DatabaseTables.tableOrders,
      where: (userId != null && userId.isNotEmpty) ? '${DatabaseTables.colOrderUserId} = ?' : null,
      whereArgs: (userId != null && userId.isNotEmpty) ? [userId] : null,
      orderBy: '${DatabaseTables.colOrderCreatedAt} DESC',
    );

    return results.map(_rowToOrder).toList();
  }

  Future<MerchantOrder?> getOrderById(String id) async {
    final db = await _db;
    final List<Map<String, dynamic>> results = await db.query(
      DatabaseTables.tableOrders,
      where: '${DatabaseTables.colOrderId} = ?',
      whereArgs: [id],
      limit: 1,
    );

    if (results.isEmpty) return null;
    return _rowToOrder(results.first);
  }

  Future<Map<String, List<DriverOffer>>> getAllOffersMap() async {
    final db = await _db;
    final List<Map<String, dynamic>> results = await db.query(DatabaseTables.tableOrders);
    final map = <String, List<DriverOffer>>{};

    for (final row in results) {
      final orderId = row[DatabaseTables.colOrderId] as String;
      if (row[DatabaseTables.colOrderDetailsJson] != null) {
        try {
          final decoded = jsonDecode(row[DatabaseTables.colOrderDetailsJson] as String)
              as Map<String, dynamic>;
          final offersList = decoded['offers'] as List<dynamic>?;
          if (offersList != null && offersList.isNotEmpty) {
            map[orderId] = offersList
                .map((o) => _jsonToOffer(o as Map<String, dynamic>))
                .toList();
          }
        } catch (_) {}
      }
    }
    return map;
  }

  Future<void> saveOfferForOrder(String orderId, DriverOffer offer) async {
    final order = await getOrderById(orderId);
    if (order == null) return;

    final db = await _db;
    final List<Map<String, dynamic>> results = await db.query(
      DatabaseTables.tableOrders,
      where: '${DatabaseTables.colOrderId} = ?',
      whereArgs: [orderId],
      limit: 1,
    );
    if (results.isEmpty) return;

    Map<String, dynamic> details = {};
    if (results.first[DatabaseTables.colOrderDetailsJson] != null) {
      try {
        details = jsonDecode(results.first[DatabaseTables.colOrderDetailsJson] as String)
            as Map<String, dynamic>;
      } catch (_) {}
    }

    final currentOffers = (details['offers'] as List<dynamic>?)
            ?.map((o) => _jsonToOffer(o as Map<String, dynamic>))
            .toList() ??
        [];
    currentOffers.removeWhere((o) => o.id == offer.id);
    currentOffers.add(offer);

    details['offers'] = currentOffers.map(_offerToJson).toList();

    await db.update(
      DatabaseTables.tableOrders,
      {
        DatabaseTables.colOrderOffersCount: currentOffers.length,
        DatabaseTables.colOrderDetailsJson: jsonEncode(details),
      },
      where: '${DatabaseTables.colOrderId} = ?',
      whereArgs: [orderId],
    );
  }

  Future<int> deleteOrder(String id) async {
    final db = await _db;
    return await db.delete(
      DatabaseTables.tableOrders,
      where: '${DatabaseTables.colOrderId} = ?',
      whereArgs: [id],
    );
  }

  Future<int> getOrdersCount() async {
    final db = await _db;
    final count = Sqflite.firstIntValue(
      await db.rawQuery('SELECT COUNT(*) FROM ${DatabaseTables.tableOrders}'),
    );
    return count ?? 0;
  }

  Map<String, dynamic> _orderToRow(
    MerchantOrder order, {
    List<DriverOffer>? offers,
    String userId = '',
  }) {
    final detailsMap = {
      'iconCode': order.iconData.codePoint,
      'offers': offers?.map(_offerToJson).toList() ?? [],
    };

    return {
      DatabaseTables.colOrderId: order.id,
      DatabaseTables.colOrderUserId: userId,
      DatabaseTables.colOrderCargoName: order.cargoName,
      DatabaseTables.colOrderOriginCity: order.originCity,
      DatabaseTables.colOrderDestCity: order.destinationCity,
      DatabaseTables.colOrderStatus: order.status.name,
      DatabaseTables.colOrderOffersCount: offers?.length ?? order.offersCount,
      DatabaseTables.colOrderDriverName: order.driverName,
      DatabaseTables.colOrderTimeAgo: order.timeAgo,
      DatabaseTables.colOrderVehicleType: order.vehicleType,
      DatabaseTables.colOrderBroadcastScope: order.broadcastScope,
      DatabaseTables.colOrderNotes: order.notes,
      DatabaseTables.colOrderExpectedPrice: order.expectedPrice,
      DatabaseTables.colOrderMinBudget: order.minBudget,
      DatabaseTables.colOrderMaxBudget: order.maxBudget,
      DatabaseTables.colOrderAgreedFare: order.agreedFare,
      DatabaseTables.colOrderDirectStatus: order.directStatus,
      DatabaseTables.colOrderIsPaid: order.isPaid ? 1 : 0,
      DatabaseTables.colOrderIsClosed: order.isClosed ? 1 : 0,
      DatabaseTables.colOrderClosedAt: order.closedAt?.toIso8601String(),
      DatabaseTables.colOrderTargetProviderPhone: order.targetProviderPhone,
      DatabaseTables.colOrderTargetProviderId: order.targetProviderId,
      DatabaseTables.colOrderCreatedAt: DateTime.now().toIso8601String(),
      DatabaseTables.colOrderDetailsJson: jsonEncode(detailsMap),
    };
  }

  MerchantOrder _rowToOrder(Map<String, dynamic> row) {
    Map<String, dynamic> details = {};
    if (row[DatabaseTables.colOrderDetailsJson] != null) {
      try {
        details = jsonDecode(row[DatabaseTables.colOrderDetailsJson] as String)
            as Map<String, dynamic>;
      } catch (_) {}
    }

    final statusName = row[DatabaseTables.colOrderStatus] as String;
    final status = MerchantOrderStatus.values.firstWhere(
      (s) => s.name == statusName,
      orElse: () => MerchantOrderStatus.pendingDriver,
    );

    final iconCode = details['iconCode'] as int?;

    return MerchantOrder(
      id: row[DatabaseTables.colOrderId] as String,
      cargoName: row[DatabaseTables.colOrderCargoName] as String,
      originCity: row[DatabaseTables.colOrderOriginCity] as String,
      destinationCity: row[DatabaseTables.colOrderDestCity] as String,
      status: status,
      offersCount: row[DatabaseTables.colOrderOffersCount] as int? ?? 0,
      driverName: row[DatabaseTables.colOrderDriverName] as String?,
      timeAgo: row[DatabaseTables.colOrderTimeAgo] as String? ?? 'الآن',
      iconData: _resolveOrderIcon(iconCode),
      vehicleType: row[DatabaseTables.colOrderVehicleType] as String?,
      broadcastScope: row[DatabaseTables.colOrderBroadcastScope] as String?,
      notes: row[DatabaseTables.colOrderNotes] as String?,
      expectedPrice: (row[DatabaseTables.colOrderExpectedPrice] as num?)?.toDouble(),
      minBudget: (row[DatabaseTables.colOrderMinBudget] as num?)?.toDouble(),
      maxBudget: (row[DatabaseTables.colOrderMaxBudget] as num?)?.toDouble(),
      agreedFare: (row[DatabaseTables.colOrderAgreedFare] as num?)?.toDouble(),
      directStatus: row[DatabaseTables.colOrderDirectStatus] as String?,
      isPaid: (row[DatabaseTables.colOrderIsPaid] as int? ?? 0) == 1,
      isClosed: (row[DatabaseTables.colOrderIsClosed] as int? ?? 0) == 1,
      closedAt: DateTime.tryParse(row[DatabaseTables.colOrderClosedAt] as String? ?? ''),
      targetProviderPhone: row[DatabaseTables.colOrderTargetProviderPhone] as String?,
      targetProviderId: row[DatabaseTables.colOrderTargetProviderId] as String?,
    );
  }

  Map<String, dynamic> _offerToJson(DriverOffer offer) => {
        'id': offer.id,
        'orderId': offer.orderId,
        'driverId': offer.driverId,
        'driverName': offer.driverName,
        'rating': offer.rating,
        'tripsCount': offer.tripsCount,
        'vehicleName': offer.vehicleName,
        'vehiclePlate': offer.vehiclePlate,
        'price': offer.price,
        'currency': offer.currency,
        'pickupTimeText': offer.pickupTimeText,
        'deliveryTimeText': offer.deliveryTimeText,
        'isVerified': offer.isVerified,
        'isBestPrice': offer.isBestPrice,
        'isHighestRated': offer.isHighestRated,
        'isFastest': offer.isFastest,
        'notes': offer.notes,
        'hasInsurance': offer.hasInsurance,
        'hasGpsTracking': offer.hasGpsTracking,
        'driverPhone': offer.driverPhone,
      };

  DriverOffer _jsonToOffer(Map<String, dynamic> json) => DriverOffer(
        id: json['id'] as String,
        orderId: json['orderId'] as String,
        driverId: json['driverId'] as String? ?? 'DRV-UNKNOWN',
        driverName: json['driverName'] as String,
        rating: (json['rating'] as num?)?.toDouble() ?? 4.8,
        tripsCount: json['tripsCount'] as int? ?? 50,
        vehicleName: json['vehicleName'] as String? ?? 'شاحنة نقل',
        vehiclePlate: json['vehiclePlate'] as String? ?? '',
        price: (json['price'] as num).toDouble(),
        currency: json['currency'] as String? ?? 'ر.ي',
        pickupTimeText: json['pickupTimeText'] as String? ?? 'خلال ساعتين',
        deliveryTimeText: json['deliveryTimeText'] as String? ?? 'اليوم التالي',
        isVerified: json['isVerified'] as bool? ?? true,
        isBestPrice: json['isBestPrice'] as bool? ?? false,
        isHighestRated: json['isHighestRated'] as bool? ?? false,
        isFastest: json['isFastest'] as bool? ?? false,
        notes: json['notes'] as String? ?? '',
        hasInsurance: json['hasInsurance'] as bool? ?? true,
        hasGpsTracking: json['hasGpsTracking'] as bool? ?? true,
        driverPhone: json['driverPhone'] as String? ?? '+967 771 234 567',
      );

  static IconData _resolveOrderIcon(int? code) {
    if (code == null) return Icons.inventory_2_outlined;
    if (code == Icons.inventory_2_outlined.codePoint) return Icons.inventory_2_outlined;
    if (code == Icons.inventory_2.codePoint) return Icons.inventory_2;
    if (code == Icons.local_shipping_outlined.codePoint) return Icons.local_shipping_outlined;
    if (code == Icons.medical_services_outlined.codePoint) return Icons.medical_services_outlined;
    if (code == Icons.construction_outlined.codePoint) return Icons.construction_outlined;
    return Icons.inventory_2_outlined;
  }
}

