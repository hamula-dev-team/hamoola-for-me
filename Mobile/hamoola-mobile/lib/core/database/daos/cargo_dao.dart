import 'dart:convert';
import 'package:material_ui/material_ui.dart';
import 'package:sqflite/sqflite.dart';
import '../../../features/merchant/domain/models/cargo_card_item.dart';
import '../app_database.dart';
import '../database_tables.dart';

/// Data Access Object for Cargos in SQLite database.
class CargoDao {
  final AppDatabase _dbManager;

  CargoDao({AppDatabase? dbManager}) : _dbManager = dbManager ?? AppDatabase.instance;

  Future<Database> get _db => _dbManager.database;

  Future<void> insertOrUpdateCargo(CargoCardItem cargo, {String userId = ''}) async {
    final db = await _db;
    await db.insert(
      DatabaseTables.tableCargos,
      _cargoToRow(cargo, userId: userId),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<void> insertCargosBatch(List<CargoCardItem> cargos, {String userId = ''}) async {
    final db = await _db;
    final batch = db.batch();
    for (final cargo in cargos) {
      batch.insert(
        DatabaseTables.tableCargos,
        _cargoToRow(cargo, userId: userId),
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
    }
    await batch.commit(noResult: true);
  }

  Future<List<CargoCardItem>> getAllCargos({String? userId}) async {
    final db = await _db;
    final List<Map<String, dynamic>> results = await db.query(
      DatabaseTables.tableCargos,
      where: (userId != null && userId.isNotEmpty) ? '${DatabaseTables.colCargoUserId} = ?' : null,
      whereArgs: (userId != null && userId.isNotEmpty) ? [userId] : null,
      orderBy: '${DatabaseTables.colCargoCreatedAt} DESC',
    );

    return results.map(_rowToCargo).toList();
  }

  Future<CargoCardItem?> getCargoById(String id) async {
    final db = await _db;
    final List<Map<String, dynamic>> results = await db.query(
      DatabaseTables.tableCargos,
      where: '${DatabaseTables.colCargoId} = ?',
      whereArgs: [id],
      limit: 1,
    );

    if (results.isEmpty) return null;
    return _rowToCargo(results.first);
  }

  Future<int> deleteCargo(String id) async {
    final db = await _db;
    return await db.delete(
      DatabaseTables.tableCargos,
      where: '${DatabaseTables.colCargoId} = ?',
      whereArgs: [id],
    );
  }

  Future<int> getCargosCount() async {
    final db = await _db;
    final count = Sqflite.firstIntValue(
      await db.rawQuery('SELECT COUNT(*) FROM ${DatabaseTables.tableCargos}'),
    );
    return count ?? 0;
  }

  Map<String, dynamic> _cargoToRow(CargoCardItem cargo, {String userId = ''}) {
    final detailsMap = {
      'categoryIconCode': cargo.categoryIcon.codePoint,
      'handlingIconCode': cargo.handlingIcon?.codePoint,
      'description': cargo.description,
      'photos': cargo.photos,
      'documents': cargo.documents,
      'volume': cargo.volume,
      'linkedOrderIds': cargo.linkedOrderIds,
      'subCategory': cargo.subCategory,
      'notes': cargo.notes,
      'createdAtFormatted': cargo.createdAtFormatted,
      'usageCount': cargo.usageCount,
    };

    return {
      DatabaseTables.colCargoId: cargo.id,
      DatabaseTables.colCargoUserId: userId,
      DatabaseTables.colCargoName: cargo.name,
      DatabaseTables.colCargoCategory: cargo.category,
      DatabaseTables.colCargoWeight: cargo.weight,
      DatabaseTables.colCargoQuantity: cargo.quantity,
      DatabaseTables.colCargoHandlingReq: cargo.handlingRequirement,
      DatabaseTables.colCargoImageAsset: cargo.imageAsset,
      DatabaseTables.colCargoIsSpecialHandling: cargo.isSpecialHandling ? 1 : 0,
      DatabaseTables.colCargoPackagingType: cargo.packagingType,
      DatabaseTables.colCargoIsPerishable: cargo.isPerishable ? 1 : 0,
      DatabaseTables.colCargoStatus: cargo.status,
      DatabaseTables.colCargoCreatedAt: DateTime.now().toIso8601String(),
      DatabaseTables.colCargoDetailsJson: jsonEncode(detailsMap),
    };
  }

  CargoCardItem _rowToCargo(Map<String, dynamic> row) {
    Map<String, dynamic> details = {};
    if (row[DatabaseTables.colCargoDetailsJson] != null) {
      try {
        details = jsonDecode(row[DatabaseTables.colCargoDetailsJson] as String)
            as Map<String, dynamic>;
      } catch (_) {}
    }

    final categoryIconCode = details['categoryIconCode'] as int?;
    final handlingIconCode = details['handlingIconCode'] as int?;

    return CargoCardItem(
      id: row[DatabaseTables.colCargoId] as String,
      name: row[DatabaseTables.colCargoName] as String,
      category: row[DatabaseTables.colCargoCategory] as String,
      weight: row[DatabaseTables.colCargoWeight] as String,
      quantity: row[DatabaseTables.colCargoQuantity] as String? ?? '1',
      handlingRequirement: row[DatabaseTables.colCargoHandlingReq] as String? ?? 'عادي',
      imageAsset: row[DatabaseTables.colCargoImageAsset] as String?,
      isSpecialHandling: (row[DatabaseTables.colCargoIsSpecialHandling] as int? ?? 1) == 1,
      packagingType: row[DatabaseTables.colCargoPackagingType] as String? ?? 'طبالي خشبية',
      isPerishable: (row[DatabaseTables.colCargoIsPerishable] as int? ?? 0) == 1,
      status: row[DatabaseTables.colCargoStatus] as String? ?? 'متاحة للاستخدام',
      categoryIcon: _resolveIcon(categoryIconCode, Icons.inventory_2_outlined),
      handlingIcon: handlingIconCode != null
          ? _resolveIcon(handlingIconCode, Icons.info_outline)
          : null,
      description: details['description'] as String?,
      photos: (details['photos'] as List<dynamic>?)?.map((e) => e.toString()).toList() ?? const [],
      documents: (details['documents'] as List<dynamic>?)?.map((e) => e.toString()).toList() ?? const [],
      volume: details['volume'] as String?,
      linkedOrderIds: (details['linkedOrderIds'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          const [],
      subCategory: details['subCategory'] as String?,
      notes: details['notes'] as String?,
      createdAtFormatted: details['createdAtFormatted'] as String?,
      usageCount: details['usageCount'] as int? ?? 0,
    );
  }

  static IconData _resolveIcon(int? code, IconData defaultIcon) {
    if (code == null) return defaultIcon;
    if (code == Icons.inventory_2_outlined.codePoint) return Icons.inventory_2_outlined;
    if (code == Icons.inventory_2.codePoint) return Icons.inventory_2;
    if (code == Icons.local_shipping_outlined.codePoint) return Icons.local_shipping_outlined;
    if (code == Icons.medical_services_outlined.codePoint) return Icons.medical_services_outlined;
    if (code == Icons.construction_outlined.codePoint) return Icons.construction_outlined;
    if (code == Icons.warning_amber_rounded.codePoint) return Icons.warning_amber_rounded;
    if (code == Icons.ac_unit_outlined.codePoint) return Icons.ac_unit_outlined;
    return defaultIcon;
  }
}

