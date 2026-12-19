import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:sqflite/sqflite.dart';

import 'package:shipper_app/core/storage/database/shipper_local_db.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';

/// Reads locally cached Geography v1 catalogs from [ShipperLocalDb] and performs
/// version-based delta synchronization against `GET /api/v1/public/catalogs/geography/sync`.
class GeographySyncRepository {
  GeographySyncRepository({
    ShipperLocalDb? localDb,
    http.Client? httpClient,
    this.baseUrlOverride,
  })  : _localDb = localDb ?? ShipperLocalDb.instance,
        _httpClient = httpClient ?? http.Client();

  final ShipperLocalDb _localDb;
  final http.Client _httpClient;
  final String? baseUrlOverride;

  static const String _envBaseUrl = String.fromEnvironment(
    'HAMOOLA_API_BASE_URL',
    defaultValue: '',
  );

  static const List<String> _catalogKeys = <String>[
    'COUNTRIES',
    'REGIONS',
    'CITIES',
    'DISTRICTS',
    'LOGISTICS_HUBS',
  ];

  String resolveBaseUrl() {
    if (baseUrlOverride != null && baseUrlOverride!.trim().isNotEmpty) {
      return baseUrlOverride!.trim();
    }
    if (_envBaseUrl.trim().isNotEmpty) {
      return _envBaseUrl.trim();
    }
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:5232';
    }
    return 'http://localhost:5232';
  }

  /// Loads active & verified countries, regions (L1/L2), cities, districts, and logistics hubs.
  Future<GeographyCatalogSnapshot> loadCachedCatalog() async {
    final db = await _localDb.database;
    final countryRows = await db.query(
      'cached_countries',
      orderBy: 'sort_order ASC, name_ar ASC',
    );
    final regionRows = await db.query(
      'cached_regions',
      orderBy: 'admin_level ASC, sort_order ASC, name_ar ASC',
    );
    final cityRows = await db.query(
      'cached_cities',
      orderBy: 'is_other_option ASC, sort_order ASC, name_ar ASC',
    );
    final districtRows = await db.query(
      'cached_districts',
      orderBy: 'is_other_option ASC, sort_order ASC, name_ar ASC',
    );
    final hubRows = await db.query(
      'cached_logistics_hubs',
      orderBy: 'sort_order ASC, name_ar ASC',
    );

    return GeographyCatalogSnapshot(
      countries: countryRows.map(CatalogCountry.fromSqlRow).toList(),
      regions: regionRows.map(CatalogRegion.fromSqlRow).toList(),
      cities: cityRows.map(CatalogCity.fromSqlRow).toList(),
      districts: districtRows.map(CatalogDistrict.fromSqlRow).toList(),
      logisticsHubs: hubRows.map(CatalogLogisticsHub.fromSqlRow).toList(),
    );
  }

  /// Synchronizes updated geography levels from Hamoola.API when server versions increase.
  /// Returns `true` when new data was applied locally; stays safe and non-throwing offline.
  Future<bool> syncFromServer({String languageCode = 'ar'}) async {
    try {
      final db = await _localDb.database;
      final versionRows = await db.query('cached_catalog_versions');
      final versions = <String, int>{
        for (final row in versionRows)
          row['catalog_key'] as String:
              (row['current_version'] as num?)?.toInt() ?? 0,
      };

      final uri = Uri.parse(
        '${resolveBaseUrl()}/api/v1/public/catalogs/geography/sync',
      ).replace(
        queryParameters: <String, String>{
          'countriesVersion': '${versions['COUNTRIES'] ?? 0}',
          'regionsVersion': '${versions['REGIONS'] ?? 0}',
          'citiesVersion': '${versions['CITIES'] ?? 0}',
          'districtsVersion': '${versions['DISTRICTS'] ?? 0}',
          'logisticsHubsVersion': '${versions['LOGISTICS_HUBS'] ?? 0}',
        },
      );

      final response = await _httpClient
          .get(
            uri,
            headers: <String, String>{
              'Accept': 'application/json',
              'Accept-Language': languageCode == 'en' ? 'en' : 'ar',
            },
          )
          .timeout(const Duration(seconds: 4));

      if (response.statusCode != 200) return false;

      final decoded = jsonDecode(response.body);
      if (decoded is! Map<String, dynamic> || decoded['success'] != true) {
        return false;
      }

      final data = decoded['data'];
      if (data is! Map<String, dynamic>) return false;
      if (data['upToDate'] as bool? ?? false) return false;

      final serverVersions =
          data['versions'] as Map<String, dynamic>? ?? const <String, dynamic>{};
      await _applyDeltaTransaction(db, data, serverVersions);
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> _applyDeltaTransaction(
    Database db,
    Map<String, dynamic> data,
    Map<String, dynamic> serverVersions,
  ) async {
    final countriesJson = data['countries'] as List<dynamic>?;
    final regionsJson = data['regions'] as List<dynamic>?;
    final citiesJson = data['cities'] as List<dynamic>?;
    final districtsJson = data['districts'] as List<dynamic>?;
    final hubsJson = data['logisticsHubs'] as List<dynamic>?;
    final nowUtc = ShipperLocalDb.formatUtcIso();

    await db.transaction((txn) async {
      // Defer FK cascade while replacing parent catalog tables inside the atomic batch.
      await txn.execute('PRAGMA defer_foreign_keys = ON;');

      if (countriesJson != null) {
        await txn.delete('cached_countries');
        for (final raw in countriesJson.whereType<Map<String, dynamic>>()) {
          await txn.insert('cached_countries', <String, Object?>{
            'country_id': raw['countryId'] as String,
            'iso_alpha2': raw['isoAlpha2'] as String,
            'iso_alpha3': raw['isoAlpha3'] as String,
            'dial_code': raw['dialCode'] as String,
            'name_ar': raw['nameAr'] as String,
            'name_en': raw['nameEn'] as String,
            'primary_region_label_ar':
                raw['primaryRegionLabelAr'] as String? ?? 'المنطقة الإدارية',
            'primary_region_label_en':
                raw['primaryRegionLabelEn'] as String? ?? 'Administrative Region',
            'secondary_region_label_ar': raw['secondaryRegionLabelAr'] as String?,
            'secondary_region_label_en': raw['secondaryRegionLabelEn'] as String?,
            'sort_order': (raw['sortOrder'] as num?)?.toInt() ?? 0,
          });
        }
      }

      if (regionsJson != null) {
        await txn.delete('cached_regions');
        for (final raw in regionsJson.whereType<Map<String, dynamic>>()) {
          await txn.insert('cached_regions', <String, Object?>{
            'region_id': raw['regionId'] as String,
            'country_id': raw['countryId'] as String,
            'parent_region_id': raw['parentRegionId'] as String?,
            'admin_level': (raw['adminLevel'] as num?)?.toInt() ?? 1,
            'name_ar': raw['nameAr'] as String,
            'name_en': raw['nameEn'] as String,
            'normalized_search_text': raw['normalizedSearchText'] as String? ?? '',
            'sort_order': (raw['sortOrder'] as num?)?.toInt() ?? 0,
          });
        }
      }

      if (citiesJson != null) {
        await txn.delete('cached_cities');
        for (final raw in citiesJson.whereType<Map<String, dynamic>>()) {
          await txn.insert('cached_cities', <String, Object?>{
            'city_id': raw['cityId'] as String,
            'region_id': raw['regionId'] as String,
            'settlement_kind': raw['settlementKind'] as String? ?? 'City',
            'name_ar': raw['nameAr'] as String,
            'name_en': raw['nameEn'] as String,
            'normalized_search_text': raw['normalizedSearchText'] as String? ?? '',
            'center_latitude': (raw['centerLatitude'] as num).toDouble(),
            'center_longitude': (raw['centerLongitude'] as num).toDouble(),
            'geofence_radius_km': (raw['geofenceRadiusKm'] as num).toDouble(),
            'is_other_option': (raw['isOtherOption'] as bool? ?? false) ? 1 : 0,
            'sort_order': (raw['sortOrder'] as num?)?.toInt() ?? 0,
          });
        }
      }

      if (districtsJson != null) {
        await txn.delete('cached_districts');
        for (final raw in districtsJson.whereType<Map<String, dynamic>>()) {
          await txn.insert('cached_districts', <String, Object?>{
            'district_id': raw['districtId'] as String,
            'city_id': raw['cityId'] as String,
            'local_unit_kind': raw['localUnitKind'] as String? ?? 'Neighborhood',
            'name_ar': raw['nameAr'] as String,
            'name_en': raw['nameEn'] as String,
            'normalized_search_text': raw['normalizedSearchText'] as String? ?? '',
            'center_latitude': (raw['centerLatitude'] as num?)?.toDouble(),
            'center_longitude': (raw['centerLongitude'] as num?)?.toDouble(),
            'geofence_radius_km': (raw['geofenceRadiusKm'] as num?)?.toDouble(),
            'is_other_option': (raw['isOtherOption'] as bool? ?? false) ? 1 : 0,
            'sort_order': (raw['sortOrder'] as num?)?.toInt() ?? 0,
          });
        }
      }

      if (hubsJson != null) {
        await txn.delete('cached_logistics_hubs');
        for (final raw in hubsJson.whereType<Map<String, dynamic>>()) {
          await txn.insert('cached_logistics_hubs', <String, Object?>{
            'hub_id': raw['hubId'] as String,
            'region_id': raw['regionId'] as String,
            'city_id': raw['cityId'] as String?,
            'hub_kind': raw['hubKind'] as String? ?? 'Port',
            'name_ar': raw['nameAr'] as String,
            'name_en': raw['nameEn'] as String,
            'normalized_search_text': raw['normalizedSearchText'] as String? ?? '',
            'center_latitude': (raw['centerLatitude'] as num).toDouble(),
            'center_longitude': (raw['centerLongitude'] as num).toDouble(),
            'geofence_radius_km': (raw['geofenceRadiusKm'] as num).toDouble(),
            'sort_order': (raw['sortOrder'] as num?)?.toInt() ?? 0,
          });
        }
      }

      for (final key in _catalogKeys) {
        final nextVer = (serverVersions[key] as num?)?.toInt();
        if (nextVer != null) {
          await txn.insert(
            'cached_catalog_versions',
            <String, Object?>{
              'catalog_key': key,
              'current_version': nextVer,
              'updated_at_utc': nowUtc,
            },
            conflictAlgorithm: ConflictAlgorithm.replace,
          );
        }
      }
    });
  }
}
