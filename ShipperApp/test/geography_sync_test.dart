import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:path/path.dart' as p;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import 'package:shipper_app/core/storage/database/shipper_local_db.dart';
import 'package:shipper_app/features/shipments/data/device_location_service.dart';
import 'package:shipper_app/features/shipments/data/geography_sync_repository.dart';
import 'package:shipper_app/features/shipments/data/local_shipments_repository.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';

class _FakeDeviceLocationService extends DeviceLocationService {
  const _FakeDeviceLocationService(this.outcome);

  final DeviceLocationOutcome outcome;

  @override
  Future<DeviceLocationOutcome> getCurrentPosition() async => outcome;
}

void main() {
  late Directory tempDir;
  late ShipperLocalDb localDb;

  setUpAll(() {
    sqfliteFfiInit();
  });

  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    tempDir = await Directory.systemTemp.createTemp('shipper_geo_sync_');
    localDb = ShipperLocalDb(
      databaseFactoryOverride: databaseFactoryFfiNoIsolate,
      databasePathOverride: p.join(tempDir.path, 'shipper_geo_sync.db'),
      mediaRootPathOverride: p.join(tempDir.path, 'app_drafts_media'),
    );
  });

  tearDown(() async {
    await localDb.close();
    if (await tempDir.exists()) {
      await tempDir.delete(recursive: true);
    }
  });

  test(
    'ShipperLocalDb v3 seeds baseline geography and applies v1 delta sync including L2 regions & logistics hubs',
    () async {
      final mockClient = MockClient((http.Request request) async {
        expect(request.url.path, '/api/v1/public/catalogs/geography/sync');
        expect(request.headers['Accept-Language'], 'ar');
        expect(request.url.queryParameters['citiesVersion'], '0');
        expect(request.url.queryParameters['logisticsHubsVersion'], '0');

        return http.Response(
          jsonEncode(<String, Object?>{
            'success': true,
            'data': <String, Object?>{
              'upToDate': false,
              'versions': <String, int>{
                'COUNTRIES': 4,
                'REGIONS': 3,
                'CITIES': 10,
                'DISTRICTS': 2,
                'LOGISTICS_HUBS': 26,
              },
              'countries': <Map<String, Object?>>[
                <String, Object?>{
                  'countryId': '10000000-0000-0000-0000-000000000001',
                  'isoAlpha2': 'YE',
                  'isoAlpha3': 'YEM',
                  'dialCode': '+967',
                  'nameAr': 'اليمن',
                  'nameEn': 'Yemen',
                  'primaryRegionLabelAr': 'المحافظة',
                  'primaryRegionLabelEn': 'Governorate',
                  'secondaryRegionLabelAr': 'المديرية',
                  'secondaryRegionLabelEn': 'Directorate',
                  'sortOrder': 1,
                },
              ],
              'regions': <Map<String, Object?>>[
                <String, Object?>{
                  'regionId': '20000000-0000-0000-0000-000000000001',
                  'countryId': '10000000-0000-0000-0000-000000000001',
                  'parentRegionId': null,
                  'adminLevel': 1,
                  'nameAr': 'أمانة العاصمة',
                  'nameEn': 'Amanat Al Asimah',
                  'normalizedSearchText': 'امانه العاصمه amanat al asimah',
                  'sortOrder': 1,
                },
                <String, Object?>{
                  'regionId': '20000000-0000-0000-0000-000000000101',
                  'countryId': '10000000-0000-0000-0000-000000000001',
                  'parentRegionId': '20000000-0000-0000-0000-000000000001',
                  'adminLevel': 2,
                  'nameAr': 'مديرية الثورة',
                  'nameEn': 'Al Thawra Directorate',
                  'normalizedSearchText': 'مديريه الثوره al thawra',
                  'sortOrder': 1,
                },
              ],
              'cities': <Map<String, Object?>>[
                <String, Object?>{
                  'cityId': '30000000-0000-0000-0000-000000000001',
                  'regionId': '20000000-0000-0000-0000-000000000001',
                  'settlementKind': 'City',
                  'nameAr': 'صنعاء',
                  'nameEn': 'Sana\'a',
                  'normalizedSearchText': 'صنعاء sanaa',
                  'centerLatitude': 15.369445,
                  'centerLongitude': 44.191006,
                  'geofenceRadiusKm': 20.0,
                  'isOtherOption': false,
                  'sortOrder': 1,
                },
                <String, Object?>{
                  'cityId': '30000000-0000-0000-0000-000000000005',
                  'regionId': '20000000-0000-0000-0000-000000000001',
                  'settlementKind': 'TownOrVillage',
                  'nameAr': 'همدان',
                  'nameEn': 'Hamdan',
                  'normalizedSearchText': 'همدان hamdan',
                  'centerLatitude': 15.48,
                  'centerLongitude': 44.08,
                  'geofenceRadiusKm': 12.0,
                  'isOtherOption': false,
                  'sortOrder': 2,
                },
              ],
              'districts': <Map<String, Object?>>[
                <String, Object?>{
                  'districtId': '40000000-0000-0000-0000-000000000001',
                  'cityId': '30000000-0000-0000-0000-000000000001',
                  'localUnitKind': 'Neighborhood',
                  'nameAr': 'السبعين',
                  'nameEn': 'Al Sabeen',
                  'normalizedSearchText': 'السبعين al sabeen',
                  'centerLatitude': 15.323,
                  'centerLongitude': 44.205,
                  'geofenceRadiusKm': 6.0,
                  'isOtherOption': false,
                  'sortOrder': 1,
                },
              ],
              'logisticsHubs': <Map<String, Object?>>[
                <String, Object?>{
                  'hubId': '50000000-0000-0000-0000-000000000001',
                  'regionId': '20000000-0000-0000-0000-000000000001',
                  'cityId': null,
                  'hubKind': 'Port',
                  'nameAr': 'ميناء عدن',
                  'nameEn': 'Port of Aden',
                  'normalizedSearchText': 'ميناء عدن port of aden',
                  'centerLatitude': 12.7885,
                  'centerLongitude': 44.9917,
                  'geofenceRadiusKm': 8.0,
                  'sortOrder': 1,
                },
              ],
            },
          }),
          200,
          headers: <String, String>{'content-type': 'application/json'},
        );
      });

      final repo = GeographySyncRepository(
        localDb: localDb,
        httpClient: mockClient,
        baseUrlOverride: 'http://localhost:5232',
      );

      final baseline = await repo.loadCachedCatalog();
      expect(baseline.countries.length, 3);
      expect(baseline.countries.first.secondaryRegionLabelAr, 'المديرية');
      expect(baseline.regions.length, 4);
      expect(baseline.cities.length, 8);
      expect(baseline.districts.length, 5);
      expect(baseline.logisticsHubs, isEmpty);

      final synced = await repo.syncFromServer(languageCode: 'ar');
      expect(synced, isTrue);

      final updated = await repo.loadCachedCatalog();
      expect(updated.countries.single.isoAlpha2, 'YE');
      expect(updated.regions.length, 2);
      expect(updated.regions.where((r) => r.isLevel2).single.nameEn, 'Al Thawra Directorate');
      expect(updated.cities.any((c) => c.nameEn == 'Hamdan' && c.settlementKind == 'TownOrVillage'), isTrue);
      expect(updated.districts.length, 1);
      expect(updated.logisticsHubs.single.nameAr, 'ميناء عدن');
      expect(updated.logisticsHubs.single.hubKind, 'Port');
    },
  );

  test(
    'ShipperLocalDb upgrades existing v2 database to v3 cleanly with new columns and hubs table',
    () async {
      final v2Path = p.join(tempDir.path, 'legacy_v2.db');
      final legacyDb = await databaseFactoryFfiNoIsolate.openDatabase(
        v2Path,
        options: OpenDatabaseOptions(
          version: 2,
          onCreate: (db, version) async {
            await db.execute('''
              CREATE TABLE cached_catalog_versions (
                catalog_key TEXT PRIMARY KEY,
                current_version INTEGER NOT NULL DEFAULT 0,
                updated_at_utc TEXT NOT NULL
              );
            ''');
            await db.execute('''
              CREATE TABLE cached_countries (
                country_id TEXT PRIMARY KEY,
                iso_alpha2 TEXT NOT NULL,
                iso_alpha3 TEXT NOT NULL,
                dial_code TEXT NOT NULL,
                name_ar TEXT NOT NULL,
                name_en TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0
              );
            ''');
            await db.execute('''
              CREATE TABLE cached_regions (
                region_id TEXT PRIMARY KEY,
                country_id TEXT NOT NULL,
                name_ar TEXT NOT NULL,
                name_en TEXT NOT NULL,
                normalized_search_text TEXT NOT NULL,
                sort_order INTEGER NOT NULL DEFAULT 0
              );
            ''');
            await db.execute('''
              CREATE TABLE cached_cities (
                city_id TEXT PRIMARY KEY,
                region_id TEXT NOT NULL,
                name_ar TEXT NOT NULL,
                name_en TEXT NOT NULL,
                normalized_search_text TEXT NOT NULL,
                center_latitude REAL NOT NULL,
                center_longitude REAL NOT NULL,
                geofence_radius_km REAL NOT NULL,
                is_other_option INTEGER NOT NULL DEFAULT 0,
                sort_order INTEGER NOT NULL DEFAULT 0
              );
            ''');
            await db.execute('''
              CREATE TABLE cached_districts (
                district_id TEXT PRIMARY KEY,
                city_id TEXT NOT NULL,
                name_ar TEXT NOT NULL,
                name_en TEXT NOT NULL,
                normalized_search_text TEXT NOT NULL,
                center_latitude REAL NULL,
                center_longitude REAL NULL,
                geofence_radius_km REAL NULL,
                is_other_option INTEGER NOT NULL DEFAULT 0,
                sort_order INTEGER NOT NULL DEFAULT 0
              );
            ''');
            await db.insert('cached_catalog_versions', <String, Object?>{
              'catalog_key': 'COUNTRIES',
              'current_version': 9,
              'updated_at_utc': '2026-01-01T00:00:00Z',
            });
          },
        ),
      );
      await legacyDb.close();

      final upgradedHelper = ShipperLocalDb(
        databaseFactoryOverride: databaseFactoryFfiNoIsolate,
        databasePathOverride: v2Path,
        mediaRootPathOverride: p.join(tempDir.path, 'app_drafts_media_v2'),
      );
      final db = await upgradedHelper.database;
      final tables = await db.rawQuery(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='cached_logistics_hubs';",
      );
      expect(tables.length, 1);
      final regionCols = await db.rawQuery('PRAGMA table_info(cached_regions);');
      expect(regionCols.any((c) => c['name'] == 'admin_level'), isTrue);
      expect(regionCols.any((c) => c['name'] == 'parent_region_id'), isTrue);

      final versions = await db.query('cached_catalog_versions');
      expect(
        versions.firstWhere((v) => v['catalog_key'] == 'COUNTRIES')['current_version'],
        0,
      );
      await upgradedHelper.close();
    },
  );

  test('GeographySyncRepository fails gracefully when offline without throwing', () async {
    final offlineClient = MockClient((_) async {
      throw const SocketException('Offline');
    });

    final repo = GeographySyncRepository(
      localDb: localDb,
      httpClient: offlineClient,
      baseUrlOverride: 'http://localhost:5232',
    );

    final synced = await repo.syncFromServer();
    expect(synced, isFalse);

    final fallback = await repo.loadCachedCatalog();
    expect(fallback.cities.length, 8);
  });

  test('CreateShipmentController supports Logistics Hub selection and real GPS locateCurrentStop', () async {
    final prefs = await SharedPreferences.getInstance();
    final shipmentsRepo = LocalShipmentsRepository(
      preferences: prefs,
      localDb: localDb,
    );
    final syncRepo = GeographySyncRepository(
      localDb: localDb,
      httpClient: MockClient((_) async => http.Response('{"success":false}', 503)),
      baseUrlOverride: 'http://localhost:5232',
    );
    const fakeGps = _FakeDeviceLocationService(
      DeviceLocationOutcome(
        status: DeviceLocationStatus.granted,
        point: GeoPoint(14.54, 49.12),
      ),
    );
    final controller = CreateShipmentController(
      repository: shipmentsRepo,
      geographyRepository: syncRepo,
      deviceLocationService: fakeGps,
    );
    await controller.initialize();

    const hub = CatalogLogisticsHub(
      hubId: '50000000-0000-0000-0000-000000000001',
      regionId: '20000000-0000-0000-0000-000000000002',
      cityId: '30000000-0000-0000-0000-000000000002',
      hubKind: 'Port',
      nameAr: 'ميناء عدن',
      nameEn: 'Port of Aden',
      normalizedSearchText: 'ميناء عدن port of aden',
      centerLatitude: 12.7885,
      centerLongitude: 44.9917,
      geofenceRadiusKm: 8.0,
      sortOrder: 1,
    );
    controller.selectQuickHub(hub: hub, isArabic: true, asOrigin: true);
    expect(controller.draft.originStop?.isLogisticsHub, isTrue);
    expect(controller.draft.originStop?.logisticsHubId, hub.hubId);
    expect(controller.draft.originStop?.cityName(true), 'ميناء عدن');

    final outcome = await controller.locateCurrentStop(isArabic: true, asOrigin: false);
    expect(outcome.status, DeviceLocationStatus.granted);
    expect(controller.draft.destinationStop?.cityId, CatalogCity.baselineMukalla.cityId);
    expect(controller.draft.destinationStop?.latitude, closeTo(14.54, 0.001));
    controller.dispose();
  });
}
