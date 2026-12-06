import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:path/path.dart' as p;
import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:flutter_application/core/database/app_database.dart';
import 'package:flutter_application/core/database/database_tables.dart';
import 'package:flutter_application/core/database/driver_draft_migrator.dart';
import 'package:flutter_application/core/database/driver_local_draft_cache.dart';
import 'package:flutter_application/core/database/profile_draft_store.dart';
import 'package:flutter_application/core/network/api_client.dart';
import 'package:flutter_application/core/network/api_constants.dart';
import 'package:flutter_application/core/network/api_exceptions.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/features/driver/data/models/driver_license_draft_dtos.dart';
import 'package:flutter_application/features/driver/data/models/driver_operational_eligibility_dto.dart';
import 'package:flutter_application/features/driver/data/models/driver_verification_enums.dart';
import 'package:flutter_application/features/driver/data/models/vehicle_draft_dtos.dart';
import 'package:flutter_application/features/driver/data/repositories/driver_license_repository.dart';
import 'package:flutter_application/features/driver/data/repositories/driver_vehicle_repository.dart';

http.Response _jsonResponse(
  Map<String, dynamic> body, [
  int statusCode = 200,
]) =>
    http.Response.bytes(
      utf8.encode(jsonEncode(body)),
      statusCode,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );

class _ConcurrentRaceHookCache extends DriverLocalDraftCache {
  _ConcurrentRaceHookCache({
    required super.database,
    required super.secureStorage,
    required this.onReadVerify,
  });

  final Future<void> Function(int readCount) onReadVerify;
  int _readCount = 0;

  @override
  Future<LocalDriverDraft?> read({
    required String userId,
    required String sectionType,
    required String draftScopeId,
  }) async {
    final res = await super.read(
      userId: userId,
      sectionType: sectionType,
      draftScopeId: draftScopeId,
    );
    _readCount++;
    await onReadVerify(_readCount);
    return res;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late SecureTokenStorage tokenStorage;
  late AppDatabase appDb;
  late ProfileDraftStore profileStore;
  late DriverLocalDraftCache driverCache;

  setUp(() async {
    final mem = <String, String>{};
    tokenStorage = SecureTokenStorage.forTesting(
      read: (k) async => mem[k],
      write: (k, v) async => mem[k] = v,
    )..enableMemoryFallbackForTesting();
    await tokenStorage.saveAuthTokens(
      accessToken: 'jwt-drv',
      refreshToken: 'ref-drv',
      userId: 'driver-user-1',
    );
    appDb = AppDatabase.instance;
    await appDb.close();
    await appDb.initDatabase(isInMemory: true);
    profileStore = ProfileDraftStore(
      database: appDb,
      secureStorage: tokenStorage,
    );
    driverCache = DriverLocalDraftCache(
      database: appDb,
      secureStorage: tokenStorage,
    );
  });

  tearDown(() async {
    await appDb.close();
  });

  group('Phase 1 Driver DTOs, Eligibility & Combination Guards', () {
    test('DriverLicenseDraftViewDto parses PendingUploadOperations, RejectionReasonSummary and OfficialLicense', () {
      final dto = DriverLicenseDraftViewDto.fromJson({
        'draftId': 'lic-d1',
        'userProfileId': 'prof-1',
        'draftStatus': 'ActionRequired',
        'licenseNumber': 'DL-998877',
        'licenseType': 'HeavyTransport',
        'issueDate': '2023-01-10',
        'expiryDate': '2028-01-10',
        'issuingAuthority': 'صنعاء',
        'editVersion': 4,
        'lastActivityAtUtc': '2026-11-29T10:00:00Z',
        'rejectionReasonSummary': 'صورة الوجه الأمامي غير واضحة',
        'officialLicense': {
          'isDriverLicenseApproved': true,
          'driverLicenseNumber': 'DL-OFFICIAL',
          'licenseType': 'HeavyTransport',
          'officialLicenseVersion': 1,
        },
        'pendingUploadOperations': [
          {
            'operationId': 'op-1',
            'documentType': 'DriverLicenseFront',
            'status': 'DatabaseCommitted',
            'isPendingPromotion': true,
            'isPermanentFailure': false,
            'isExhausted': false,
            'updatedAtUtc': '2026-11-29T10:01:00Z',
          },
          {
            'operationId': 'op-2',
            'documentType': 'DriverLicenseBack',
            'status': 'Compensated',
            'isPendingPromotion': false,
            'isPermanentFailure': true,
            'isExhausted': false,
            'failureReason': 'CORRUPTED_FILE',
            'updatedAtUtc': '2026-11-29T09:55:00Z',
          },
        ],
        'documents': [],
      });

      expect(dto.isActionRequired, isTrue);
      expect(dto.isEditable, isTrue);
      expect(dto.licenseType, DriverLicenseType.heavyTransport);
      expect(dto.rejectionReasonSummary, 'صورة الوجه الأمامي غير واضحة');
      expect(dto.officialLicense?.isDriverLicenseApproved, isTrue);
      expect(dto.officialLicense?.officialLicenseVersion, 1);

      expect(dto.pendingUploadOperations.length, 2);
      final pending = dto.pendingUploadOperations[0];
      expect(pending.isPendingPromotion, isTrue);
      expect(pending.isCompensated, isFalse);
      final comp = dto.pendingUploadOperations[1];
      expect(comp.isCompensated, isTrue);
      expect(comp.isTerminalFailure, isTrue);
      expect(comp.failureReason, 'CORRUPTED_FILE');
    });

    test('canAddTrailerToCombination enforces all 4 approved preconditions strictly', () {
      const tractorOnlyNoTrailer = VehicleCombinationDto(
        id: 'combo-1',
        ownerUserProfileId: 'prof-1',
        tractorVehicleId: 'trac-1',
        trailerVehicleId: VehicleCombinationDto.emptyGuid,
        compatibilityStatus: 'PendingReview',
        isActive: false,
        officialVersion: 0,
      );

      const activeCombo = VehicleCombinationDto(
        id: 'combo-2',
        ownerUserProfileId: 'prof-1',
        tractorVehicleId: 'trac-1',
        trailerVehicleId: VehicleCombinationDto.emptyGuid,
        compatibilityStatus: 'Compatible',
        isActive: true,
        officialVersion: 0,
      );

      const officialVersionedCombo = VehicleCombinationDto(
        id: 'combo-3',
        ownerUserProfileId: 'prof-1',
        tractorVehicleId: 'trac-1',
        trailerVehicleId: VehicleCombinationDto.emptyGuid,
        compatibilityStatus: 'PendingReview',
        isActive: false,
        officialVersion: 1,
      );

      const linkedCombo = VehicleCombinationDto(
        id: 'combo-4',
        ownerUserProfileId: 'prof-1',
        tractorVehicleId: 'trac-1',
        trailerVehicleId: 'trailer-99',
        compatibilityStatus: 'PendingReview',
        isActive: false,
        officialVersion: 0,
      );

      final existingTrailerForCombo1 = VehicleDraftViewDto(
        draftId: 'vd-1',
        ownerUserProfileId: 'prof-1',
        draftSubjectType: DraftSubjectType.vehicleTrailer,
        targetCombinationId: 'combo-1',
        draftStatus: 'Draft',
        editVersion: 1,
      );

      expect(
        DriverVehicleRepository.canAddTrailerToCombination(
          tractorOnlyNoTrailer,
          const [],
        ),
        isTrue,
      );
      expect(
        DriverVehicleRepository.canAddTrailerToCombination(
          activeCombo,
          const [],
        ),
        isFalse,
      );
      expect(
        DriverVehicleRepository.canAddTrailerToCombination(
          officialVersionedCombo,
          const [],
        ),
        isFalse,
      );
      expect(
        DriverVehicleRepository.canAddTrailerToCombination(
          linkedCombo,
          const [],
        ),
        isFalse,
      );
      expect(
        DriverVehicleRepository.canAddTrailerToCombination(
          tractorOnlyNoTrailer,
          [existingTrailerForCombo1],
        ),
        isFalse,
      );
    });

    test('DriverOperationalEligibilityDto translates Backend blocking reasons', () {
      final dto = DriverOperationalEligibilityDto.fromJson({
        'isEligible': false,
        'isDriverVerified': false,
        'isIdentityApproved': true,
        'isDriverLicenseValid': false,
        'hasAtLeastOneValidVehicle': false,
        'blockingReasons': ['DRIVER_LICENSE_EXPIRED', 'NO_APPROVED_VALID_VEHICLE'],
      });
      expect(dto.isEligible, isFalse);
      expect(
        DriverOperationalEligibilityDto.localizedReason(dto.blockingReasons[0]),
        contains('رخصة القيادة'),
      );
      expect(
        DriverOperationalEligibilityDto.localizedReason(dto.blockingReasons[1]),
        contains('لا توجد مركبة'),
      );
    });
  });

  group('Phase 1 ApiClient uploadMultipart Content-Type & Repositories', () {
    test('ApiClient.uploadMultipart explicitly sets part Content-Type (png & pdf)', () async {
      final capturedRawBodies = <String>[];
      final mockClient = MockClient((request) async {
        capturedRawBodies.add(utf8.decode(request.bodyBytes, allowMalformed: true));
        return _jsonResponse({'succeeded': true, 'data': {'ok': true}});
      });
      addTearDown(mockClient.close);

      final apiClient = ApiClient.forTesting(
        client: mockClient,
        tokenStorage: tokenStorage,
      );

      await apiClient.uploadMultipart(
        '/api/test/png',
        fileField: 'file',
        fileBytes: [0x89, 0x50, 0x4E, 0x47],
        fileName: 'front.png',
        contentType: 'image/png',
      );
      await apiClient.uploadMultipart(
        '/api/test/pdf',
        fileField: 'file',
        fileBytes: [0x25, 0x50, 0x44, 0x46],
        fileName: 'reg.pdf',
        contentType: 'application/pdf',
      );

      expect(capturedRawBodies[0].toLowerCase(), contains('content-type: image/png'));
      expect(capturedRawBodies[1].toLowerCase(), contains('content-type: application/pdf'));
    });

    test('DriverLicenseRepository handles POST->DOCUMENT_ALREADY_EXISTS->PUT, PendingPromotion recovery, and 409 DRAFT_APPROVED', () async {
      var version = 1;
      var status = 'Draft';
      var returnPending = false;
      final calls = <String>[];

      final mockClient = MockClient((request) async {
        calls.add('${request.method} ${request.url.path}');
        if (request.method == 'GET' && request.url.path == ApiConstants.driverLicenseDraft) {
          return _jsonResponse({
            'succeeded': true,
            'data': {
              'draftId': 'lic-1',
              'userProfileId': 'prof-1',
              'draftStatus': status,
              'licenseNumber': 'DL-1122',
              'licenseType': 'HeavyTransport',
              'editVersion': version,
              'lastActivityAtUtc': '2026-11-29T12:00:00Z',
              'documents': [
                {
                  'documentId': 'ldoc-1',
                  'documentType': DriverLicenseDraftServiceDocTypes.front,
                  'fileName': 'front.png',
                  'mimeType': 'image/png',
                  'fileSizeBytes': 128,
                  'documentStatus': 'Uploaded',
                  'uploadedAtUtc': '2026-11-29T12:00:00Z',
                },
              ],
              'pendingUploadOperations': returnPending
                  ? [
                      {
                        'operationId': 'op-99',
                        'documentType': DriverLicenseDraftServiceDocTypes.back,
                        'status': 'DatabaseCommitted',
                        'isPendingPromotion': true,
                        'isPermanentFailure': false,
                        'isExhausted': false,
                        'updatedAtUtc': '2026-11-29T12:02:00Z',
                      },
                    ]
                  : [],
            },
          });
        }

        if (request.method == 'POST' &&
            request.url.path == ApiConstants.driverLicenseDocuments) {
          return _jsonResponse({
            'succeeded': false,
            'message': 'Already exists',
            'errors': ['DOCUMENT_ALREADY_EXISTS'],
          }, 409);
        }

        if (request.method == 'PUT' &&
            request.url.path == ApiConstants.replaceDriverLicenseDocument('ldoc-1')) {
          version++;
          return _jsonResponse({
            'succeeded': true,
            'data': {
              'documentId': 'ldoc-2',
              'documentType': DriverLicenseDraftServiceDocTypes.front,
              'fileName': 'front_v2.png',
              'mimeType': 'image/png',
              'fileSizeBytes': 128,
              'documentStatus': 'Uploaded',
              'uploadedAtUtc': '2026-11-29T12:01:00Z',
            },
          });
        }

        if (request.method == 'PUT' && request.url.path == ApiConstants.driverLicenseDraft) {
          return _jsonResponse({
            'succeeded': false,
            'message': 'Approved draft locked.',
            'errors': ['DRAFT_APPROVED'],
          }, 409);
        }

        return _jsonResponse({'succeeded': true, 'data': {}});
      });
      addTearDown(mockClient.close);

      final apiClient = ApiClient.forTesting(
        client: mockClient,
        tokenStorage: tokenStorage,
      );
      final repo = DriverLicenseRepository.forTesting(
        apiClient: apiClient,
        tokenStorage: tokenStorage,
        localCache: driverCache,
      );

      final uploadRes = await repo.uploadOrReplaceDocument(
        documentType: DriverLicenseDraftServiceDocTypes.front,
        fileBytes: [1, 2, 3, 4],
        fileName: 'front.png',
        contentType: 'image/png',
        expectedEditVersion: 1,
      );
      expect(uploadRes.document.id, 'ldoc-2');
      expect(calls, [
        'POST ${ApiConstants.driverLicenseDocuments}',
        'GET ${ApiConstants.driverLicenseDraft}',
        'PUT ${ApiConstants.replaceDriverLicenseDocument('ldoc-1')}',
        'GET ${ApiConstants.driverLicenseDraft}',
      ]);

      returnPending = true;
      final reFetched = await repo.getDraft(forceRefresh: true);
      expect(reFetched.pendingUploadOperations.single.isPendingPromotion, isTrue);

      status = 'Approved';
      await expectLater(
        repo.saveDraft(
          const UpdateDriverLicenseDraftRequestDto(
            expectedEditVersion: 2,
            licenseNumber: 'HACK',
          ),
        ),
        throwsA(isA<ConflictException>().having((e) => e.code, 'code', 'DRAFT_APPROVED')),
      );
    });

    test('DriverVehicleRepository atomically swaps localSlotId to serverDraftId on createDraft', () async {
      final slotId = DriverVehicleRepository.generateLocalSlotId();
      await driverCache.save(
        userId: 'driver-user-1',
        sectionType: DriverLocalDraftCache.sectionDriverVehicle,
        draftScopeId: slotId,
        payload: {'localPlatePreview': 'أ ب ج 123'},
        serverRevision: 1,
      );

      final mockClient = MockClient((request) async {
        if (request.method == 'POST' && request.url.path == ApiConstants.driverVehicleDrafts) {
          return _jsonResponse({
            'succeeded': true,
            'data': {
              'draftId': 'srv-veh-42',
              'ownerUserProfileId': 'prof-1',
              'draftSubjectType': 'VehicleTractor',
              'draftStatus': 'Draft',
              'editVersion': 1,
              'documents': [],
            },
          }, 201);
        }
        return _jsonResponse({'succeeded': true, 'data': {}});
      });
      addTearDown(mockClient.close);

      final apiClient = ApiClient.forTesting(
        client: mockClient,
        tokenStorage: tokenStorage,
      );
      final repo = DriverVehicleRepository.forTesting(
        apiClient: apiClient,
        tokenStorage: tokenStorage,
        localCache: driverCache,
      );

      final created = await repo.createDraft(
        subjectType: DraftSubjectType.vehicleTractor,
        localSlotId: slotId,
      );
      expect(created.draftId, 'srv-veh-42');

      expect(
        await driverCache.read(
          userId: 'driver-user-1',
          sectionType: DriverLocalDraftCache.sectionDriverVehicle,
          draftScopeId: slotId,
        ),
        isNull,
      );
      final persisted = await driverCache.read(
        userId: 'driver-user-1',
        sectionType: DriverLocalDraftCache.sectionDriverVehicle,
        draftScopeId: 'srv-veh-42',
      );
      expect(persisted, isNotNull);
      expect(persisted!.payload['draftId'], 'srv-veh-42');
    });
  });

  group('Phase 1 AppDatabase v3->v4, HKDF-SHA256 & AAD v2 Security', () {
    test('DatabaseTables.databaseVersion is 4 and v3->v4 upgrade preserves profile_drafts_local & creates driver_drafts_local', () async {
      expect(DatabaseTables.databaseVersion, 4);
      final tempDir = await Directory.systemTemp.createTemp('hamoola_v3_v4_');
      addTearDown(() async {
        await appDb.close();
        if (await tempDir.exists()) {
          await tempDir.delete(recursive: true);
        }
      });
      final dbPath = p.join(tempDir.path, 'legacy_v3.db');

      await appDb.close();
      sqfliteFfiInit();
      databaseFactory = databaseFactoryFfi;
      final v3Db = await databaseFactory.openDatabase(
        dbPath,
        options: OpenDatabaseOptions(
          version: 3,
          onCreate: (db, version) async {
            await db.execute(DatabaseTables.createUsersTable);
            await db.execute(DatabaseTables.createCargosTable);
            await db.execute(DatabaseTables.createOrdersTable);
            await db.execute(DatabaseTables.createTripsTable);
            await db.execute(DatabaseTables.createWalletTransactionsTable);
            await db.execute(DatabaseTables.createRoleWalletsTable);
            await db.execute(DatabaseTables.createProfileDraftsTable);
          },
        ),
      );
      await v3Db.insert(DatabaseTables.tableProfileDrafts, {
        DatabaseTables.colDraftUserId: 'driver-v3',
        DatabaseTables.colDraftEncryptedPayload: 'v3-cipher-blob',
        DatabaseTables.colDraftServerRevision: 5,
        DatabaseTables.colDraftSyncState: 'synced',
        DatabaseTables.colDraftUpdatedAt: '2026-11-28T00:00:00Z',
      });
      await v3Db.close();

      // Now upgrade via AppDatabase (v3 -> v4)
      final upgradedDb = await appDb.initDatabase(customPath: dbPath);
      expect(await upgradedDb.getVersion(), 4);

      final preserved = await upgradedDb.query(
        DatabaseTables.tableProfileDrafts,
        where: '${DatabaseTables.colDraftUserId} = ?',
        whereArgs: ['driver-v3'],
      );
      expect(preserved.single[DatabaseTables.colDraftEncryptedPayload], 'v3-cipher-blob');

      final driverTableCheck = await upgradedDb.rawQuery(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='${DatabaseTables.tableDriverDrafts}'",
      );
      expect(driverTableCheck, isNotEmpty);
    });

    test('HKDF derives unique keys per (userId, sectionType, draftScopeId) and AAD rejects version tampering & cross-scope reads', () async {
      final kLic = await (await driverCache.deriveScopeKey(
        userId: 'u1',
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: 'default',
      )).extractBytes();
      final kVehA = await (await driverCache.deriveScopeKey(
        userId: 'u1',
        sectionType: DriverLocalDraftCache.sectionDriverVehicle,
        draftScopeId: 'veh-a',
      )).extractBytes();
      final kVehB = await (await driverCache.deriveScopeKey(
        userId: 'u1',
        sectionType: DriverLocalDraftCache.sectionDriverVehicle,
        draftScopeId: 'veh-b',
      )).extractBytes();
      final kOtherUser = await (await driverCache.deriveScopeKey(
        userId: 'u2',
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: 'default',
      )).extractBytes();

      expect(kLic, isNot(equals(kVehA)));
      expect(kVehA, isNot(equals(kVehB)));
      expect(kLic, isNot(equals(kOtherUser)));

      await driverCache.save(
        userId: 'driver-user-1',
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
        payload: {'licenseNumber': 'DL-SECRET'},
        serverRevision: 2,
      );

      final rawDb = await appDb.database;
      final row = (await rawDb.query(DatabaseTables.tableDriverDrafts)).single;
      final rawBlob = row[DatabaseTables.colDriverDraftEncryptedPayload] as String;
      final decoded = jsonDecode(rawBlob) as Map<String, dynamic>;
      expect(decoded['version'], 2);

      // Tampering with envelope version (e.g. 2 -> 1) MUST be rejected
      decoded['version'] = 1;
      await rawDb.update(
        DatabaseTables.tableDriverDrafts,
        {DatabaseTables.colDriverDraftEncryptedPayload: jsonEncode(decoded)},
      );
      await expectLater(
        driverCache.read(
          userId: 'driver-user-1',
          sectionType: DriverLocalDraftCache.sectionDriverLicense,
          draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
        ),
        throwsA(isA<FormatException>()),
      );

      // Copy legitimate ciphertext across scopes -> key+AAD mismatch rejects decryption
      await driverCache.save(
        userId: 'driver-user-1',
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
        payload: {'licenseNumber': 'DL-LEGIT'},
        serverRevision: 3,
      );
      final legitRow = (await rawDb.query(
        DatabaseTables.tableDriverDrafts,
        where: '${DatabaseTables.colDriverDraftSectionType} = ?',
        whereArgs: [DriverLocalDraftCache.sectionDriverLicense],
      )).single;

      await rawDb.insert(DatabaseTables.tableDriverDrafts, {
        DatabaseTables.colDriverDraftUserId: 'driver-user-1',
        DatabaseTables.colDriverDraftSectionType:
            DriverLocalDraftCache.sectionDriverVehicle,
        DatabaseTables.colDriverDraftScopeId: 'tampered-scope',
        DatabaseTables.colDriverDraftEncryptedPayload:
            legitRow[DatabaseTables.colDriverDraftEncryptedPayload],
        DatabaseTables.colDriverDraftServerRevision: 3,
        DatabaseTables.colDriverDraftSyncState: 'pending',
        DatabaseTables.colDriverDraftUpdatedAt: '2026-11-29T12:00:00Z',
      });

      await expectLater(
        driverCache.read(
          userId: 'driver-user-1',
          sectionType: DriverLocalDraftCache.sectionDriverVehicle,
          draftScopeId: 'tampered-scope',
        ),
        throwsA(anything),
      );
    });
  });

  group('Phase 1 DriverDraftMigrator (Write -> Verify -> Strip & Concurrent Change Guard)', () {
    test('migrates driverLicenseData & vehicleData cleanly, strips only those keys, preserves identityData, and is idempotent', () async {
      await profileStore.save(
        userId: 'driver-user-1',
        serverRevision: 3,
        syncState: 'pending',
        payload: {
          'identityData': {'firstName': 'سالم'},
          'documents': [{'documentType': 'PersonalPhoto'}],
          'driverLicenseData': {'licenseNumber': 'DL-777'},
          'vehicleData': {'plateNumber': '12345-أ'},
        },
      );

      final migrator = DriverDraftMigrator(
        profileDraftStore: profileStore,
        driverLocalDraftCache: driverCache,
      );

      final res1 = await migrator.migrateLegacySections('driver-user-1');
      expect(res1.status, DriverMigrationStatus.migratedAndStripped);
      expect(res1.strippedSource, isTrue);
      expect(res1.migratedLicense, isTrue);
      expect(res1.migratedVehicle, isTrue);

      final postSource = await profileStore.read('driver-user-1');
      expect(postSource, isNotNull);
      expect(postSource!.payload.containsKey('driverLicenseData'), isFalse);
      expect(postSource.payload.containsKey('vehicleData'), isFalse);
      expect(postSource.payload['identityData'], {'firstName': 'سالم'});
      expect(postSource.serverRevision, 3);
      expect(postSource.syncState, 'pending');

      final lic = await driverCache.read(
        userId: 'driver-user-1',
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
      );
      expect(lic!.payload['licenseData']['licenseNumber'], 'DL-777');

      final veh = await driverCache.read(
        userId: 'driver-user-1',
        sectionType: DriverLocalDraftCache.sectionDriverVehicle,
        draftScopeId: DriverLocalDraftCache.legacyMigratedVehicleScope,
      );
      expect(veh!.payload['vehicleData']['plateNumber'], '12345-أ');
      expect(
        veh.payload['localSlotId'],
        DriverLocalDraftCache.legacyMigratedVehicleScope,
      );

      // Re-running is idempotent and does not duplicate or overwrite direct edits
      await driverCache.save(
        userId: 'driver-user-1',
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
        payload: {
          'licenseData': {'licenseNumber': 'DL-NEWER-DIRECT'},
          '_editedDirectly': true,
        },
        serverRevision: 4,
      );
      final res2 = await migrator.migrateLegacySections('driver-user-1');
      expect(res2.status, DriverMigrationStatus.nothingToMigrate);
      final afterDirect = await driverCache.read(
        userId: 'driver-user-1',
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
      );
      expect(afterDirect!.payload['licenseData']['licenseNumber'], 'DL-NEWER-DIRECT');
    });

    test('aborts strip without data loss if source ProfileDraftStore changes concurrently between verify and strip', () async {
      await profileStore.save(
        userId: 'driver-user-1',
        serverRevision: 1,
        payload: {
          'identityData': {'firstName': 'صالح'},
          'driverLicenseData': {'licenseNumber': 'DL-STALE'},
        },
      );

      var rev = 1;
      final racingCache = _ConcurrentRaceHookCache(
        database: appDb,
        secureStorage: tokenStorage,
        onReadVerify: (readCount) async {
          // Simulate an interleaved concurrent update right after read-back verify in Step 3
          if (readCount % 2 == 0) {
            rev++;
            await profileStore.save(
              userId: 'driver-user-1',
              serverRevision: rev,
              payload: {
                'identityData': {'firstName': 'صالح'},
                'driverLicenseData': {'licenseNumber': 'DL-FRESH-$rev'},
              },
            );
          }
        },
      );

      final migrator = DriverDraftMigrator(
        profileDraftStore: profileStore,
        driverLocalDraftCache: racingCache,
      );

      final result = await migrator.migrateLegacySections('driver-user-1');
      expect(result.status, DriverMigrationStatus.abortedDueToConcurrentChange);
      expect(result.strippedSource, isFalse);
      expect(result.attempts, DriverDraftMigrator.maxConcurrentRetries);

      // Latest source data MUST remain intact and unstripped!
      final survivingSource = await profileStore.read('driver-user-1');
      expect(survivingSource!.serverRevision, rev);
      expect(
        survivingSource.payload['driverLicenseData']['licenseNumber'],
        'DL-FRESH-$rev',
      );
    });
  });
}

class DriverLicenseDraftServiceDocTypes {
  static const String front = 'DriverLicenseFront';
  static const String back = 'DriverLicenseBack';
}
