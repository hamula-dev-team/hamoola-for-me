import 'package:sqflite/sqflite.dart';
import '../../../features/driver/domain/models/driver_simulation_store.dart';
import '../app_database.dart';
import '../database_tables.dart';

/// Data Access Object for Driver Trips in SQLite database.
class TripDao {
  final AppDatabase _dbManager;

  TripDao({AppDatabase? dbManager}) : _dbManager = dbManager ?? AppDatabase.instance;

  Future<Database> get _db => _dbManager.database;

  // ===========================================================================
  // Driver Trips
  // ===========================================================================
  Future<void> insertOrUpdateDriverTrip(DriverTrip trip) async {
    final db = await _db;
    await db.insert(
      DatabaseTables.tableTrips,
      _driverTripToRow(trip),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<void> insertDriverTripsBatch(List<DriverTrip> trips) async {
    final db = await _db;
    final batch = db.batch();
    for (final trip in trips) {
      batch.insert(
        DatabaseTables.tableTrips,
        _driverTripToRow(trip),
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  Future<List<DriverTrip>> getAllDriverTrips() async {
    final db = await _db;
    final List<Map<String, dynamic>> results = await db.query(
      DatabaseTables.tableTrips,
      orderBy: '${DatabaseTables.colTripCreatedAt} DESC',
    );

    return results.map(_rowToDriverTrip).toList();
  }

  Future<DriverTrip?> getDriverTripById(String id) async {
    final db = await _db;
    final List<Map<String, dynamic>> results = await db.query(
      DatabaseTables.tableTrips,
      where: '${DatabaseTables.colTripId} = ?',
      whereArgs: [id],
      limit: 1,
    );

    if (results.isEmpty) return null;
    return _rowToDriverTrip(results.first);
  }

  Future<void> updateDriverTripStage(String id, int stage, {String? checkpoint, bool isCompleted = false}) async {
    final db = await _db;
    final Map<String, dynamic> updates = {
      DatabaseTables.colTripStage: stage,
      DatabaseTables.colTripIsCompleted: isCompleted ? 1 : 0,
    };
    if (checkpoint != null) {
      updates[DatabaseTables.colTripCurrentCheckpoint] = checkpoint;
    }
    if (isCompleted) {
      updates[DatabaseTables.colTripCompletedAt] = DateTime.now().toIso8601String();
    }
    await db.update(
      DatabaseTables.tableTrips,
      updates,
      where: '${DatabaseTables.colTripId} = ?',
      whereArgs: [id],
    );
  }

  // ---------------------------------------------------------------------------
  // Serialization Helpers
  // ---------------------------------------------------------------------------
  Map<String, dynamic> _driverTripToRow(DriverTrip trip) => {
        DatabaseTables.colTripId: trip.id,
        DatabaseTables.colTripOrderId: trip.orderId,
        DatabaseTables.colTripCargoTitle: trip.cargoTitle,
        DatabaseTables.colTripMerchantName: trip.merchantName,
        DatabaseTables.colTripMerchantPhone: trip.merchantPhone,
        DatabaseTables.colTripOriginCity: trip.originCity,
        DatabaseTables.colTripDestCity: trip.destinationCity,
        DatabaseTables.colTripDistanceKm: trip.distanceKm,
        DatabaseTables.colTripPayoutYmr: trip.payoutYmr,
        DatabaseTables.colTripCurrentCheckpoint: trip.currentCheckpoint,
        DatabaseTables.colTripStage: trip.stage,
        DatabaseTables.colTripIsCompleted: trip.isCompleted ? 1 : 0,
        DatabaseTables.colTripIsCancelled: trip.isCancelled ? 1 : 0,
        DatabaseTables.colTripCreatedAt: trip.createdAt.toIso8601String(),
        DatabaseTables.colTripCompletedAt: trip.completedAt?.toIso8601String(),
        DatabaseTables.colTripCargoDetails: trip.cargoDetails,
        DatabaseTables.colTripWeightTons: trip.weightTons,
        DatabaseTables.colTripTruckType: trip.truckType,
        DatabaseTables.colTripPickupLocation: trip.pickupLocation,
        DatabaseTables.colTripDropoffLocation: trip.dropoffLocation,
        DatabaseTables.colTripLoadingWindow: trip.loadingWindow,
        DatabaseTables.colTripNotes: trip.notes,
      };

  DriverTrip _rowToDriverTrip(Map<String, dynamic> row) => DriverTrip(
        id: row[DatabaseTables.colTripId] as String,
        orderId: row[DatabaseTables.colTripOrderId] as String,
        cargoTitle: row[DatabaseTables.colTripCargoTitle] as String,
        merchantName: row[DatabaseTables.colTripMerchantName] as String,
        merchantPhone: row[DatabaseTables.colTripMerchantPhone] as String,
        originCity: row[DatabaseTables.colTripOriginCity] as String,
        destinationCity: row[DatabaseTables.colTripDestCity] as String,
        distanceKm: row[DatabaseTables.colTripDistanceKm] as int,
        payoutYmr: row[DatabaseTables.colTripPayoutYmr] as int,
        currentCheckpoint: row[DatabaseTables.colTripCurrentCheckpoint] as String? ?? 'نقطة الانطلاق',
        stage: row[DatabaseTables.colTripStage] as int? ?? 1,
        isCompleted: (row[DatabaseTables.colTripIsCompleted] as int? ?? 0) == 1,
        isCancelled: (row[DatabaseTables.colTripIsCancelled] as int? ?? 0) == 1,
        createdAt: DateTime.tryParse(row[DatabaseTables.colTripCreatedAt] as String? ?? '') ??
            DateTime.now(),
        completedAt:
            DateTime.tryParse(row[DatabaseTables.colTripCompletedAt] as String? ?? ''),
        cargoDetails: row[DatabaseTables.colTripCargoDetails] as String? ?? '',
        weightTons: (row[DatabaseTables.colTripWeightTons] as num?)?.toDouble() ?? 25.0,
        truckType: row[DatabaseTables.colTripTruckType] as String? ?? 'شاحنة نقل',
        pickupLocation: row[DatabaseTables.colTripPickupLocation] as String? ?? '',
        dropoffLocation: row[DatabaseTables.colTripDropoffLocation] as String? ?? '',
        loadingWindow: row[DatabaseTables.colTripLoadingWindow] as String? ?? 'خلال اليوم',
        notes: row[DatabaseTables.colTripNotes] as String? ?? '',
      );
}

