import 'dart:convert';

import 'database_tables.dart';
import 'driver_local_draft_cache.dart';
import 'profile_draft_store.dart';

enum DriverMigrationStatus {
  migratedAndStripped,
  noSourceData,
  nothingToMigrate,
  abortedDueToConcurrentChange,
  verificationFailed,
}

class DriverDraftMigrationResult {
  final DriverMigrationStatus status;
  final bool strippedSource;
  final bool migratedLicense;
  final bool migratedVehicle;
  final int attempts;

  const DriverDraftMigrationResult({
    required this.status,
    required this.strippedSource,
    this.migratedLicense = false,
    this.migratedVehicle = false,
    this.attempts = 0,
  });
}

/// Safely migrates legacy `driverLicenseData` and `vehicleData` from `ProfileDraftStore`
/// into `DriverLocalDraftCache` using `Write -> Verify -> Strip` with:
/// - Per-user async mutex serialization,
/// - `Read-Back Decrypt` verification,
/// - SQLite transaction re-read of `serverRevision`, `updatedAt`, `syncState`, and payload match
///   prior to stripping so concurrent source modifications abort stripping without data loss.
class DriverDraftMigrator {
  DriverDraftMigrator({
    ProfileDraftStore? profileDraftStore,
    DriverLocalDraftCache? driverLocalDraftCache,
  }) : _profileDraftStore = profileDraftStore ?? ProfileDraftStore(),
       _driverCache = driverLocalDraftCache ?? DriverLocalDraftCache();

  static const int maxConcurrentRetries = 3;
  static final Set<String> _sessionMigratedUsers = <String>{};

  final ProfileDraftStore _profileDraftStore;
  final DriverLocalDraftCache _driverCache;

  /// Runs [migrateLegacySections] at most once per [userId] per app session
  /// so repeated screen transitions do not re-open & decrypt `ProfileDraftStore`.
  static Future<DriverDraftMigrationResult> migrateIfNeeded(String userId) async {
    if (_sessionMigratedUsers.contains(userId)) {
      return const DriverDraftMigrationResult(
        status: DriverMigrationStatus.nothingToMigrate,
        strippedSource: false,
        attempts: 0,
      );
    }
    final result = await DriverDraftMigrator().migrateLegacySections(userId);
    if (result.status == DriverMigrationStatus.noSourceData ||
        result.status == DriverMigrationStatus.nothingToMigrate ||
        result.status == DriverMigrationStatus.migratedAndStripped) {
      _sessionMigratedUsers.add(userId);
    }
    return result;
  }

  Future<DriverDraftMigrationResult> migrateLegacySections(String userId) {
    return DriverLocalDraftCache.runSerializedForUser(userId, () async {
      for (var attempt = 1; attempt <= maxConcurrentRetries; attempt++) {
        // Step 1: Non-destructive snapshot read
        final source = await _profileDraftStore.read(userId);
        if (source == null) {
          return DriverDraftMigrationResult(
            status: DriverMigrationStatus.noSourceData,
            strippedSource: false,
            attempts: attempt,
          );
        }

        final licenseRaw = _extractMap(source.payload['driverLicenseData']);
        final vehicleRaw = _extractMap(source.payload['vehicleData']);
        if (licenseRaw == null && vehicleRaw == null) {
          return DriverDraftMigrationResult(
            status: DriverMigrationStatus.nothingToMigrate,
            strippedSource: false,
            attempts: attempt,
          );
        }

        final initialServerRevision = source.serverRevision;
        final initialSyncState = source.syncState;
        final initialUpdatedAtIso = source.updatedAt.toUtc().toIso8601String();
        final initialLicenseCanonical = _canonicalJsonOrNull(licenseRaw);
        final initialVehicleCanonical = _canonicalJsonOrNull(vehicleRaw);

        // Step 2: Idempotent isolated write to driver_drafts_local (preserving newer direct edits)
        var wroteLicense = false;
        if (licenseRaw != null) {
          final existingLic = await _driverCache.read(
            userId: userId,
            sectionType: DriverLocalDraftCache.sectionDriverLicense,
            draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
          );
          final canWriteLic = existingLic == null ||
              (existingLic.payload['_editedDirectly'] != true &&
                  existingLic.serverRevision <= initialServerRevision);
          if (canWriteLic) {
            await _driverCache.saveInTransaction(
              await _profileDraftStore.openDatabaseForMigration(),
              userId: userId,
              sectionType: DriverLocalDraftCache.sectionDriverLicense,
              draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
              payload: {
                'licenseData': licenseRaw,
                '_migratedFromProfileDraft': true,
                '_sourceServerRevision': initialServerRevision,
              },
              serverRevision: initialServerRevision,
              syncState: 'pending',
            );
            wroteLicense = true;
          }
        }

        var wroteVehicle = false;
        if (vehicleRaw != null) {
          final existingVeh = await _driverCache.read(
            userId: userId,
            sectionType: DriverLocalDraftCache.sectionDriverVehicle,
            draftScopeId: DriverLocalDraftCache.legacyMigratedVehicleScope,
          );
          final canWriteVeh = existingVeh == null ||
              (existingVeh.payload['_editedDirectly'] != true &&
                  existingVeh.serverRevision <= initialServerRevision);
          if (canWriteVeh) {
            await _driverCache.saveInTransaction(
              await _profileDraftStore.openDatabaseForMigration(),
              userId: userId,
              sectionType: DriverLocalDraftCache.sectionDriverVehicle,
              draftScopeId: DriverLocalDraftCache.legacyMigratedVehicleScope,
              payload: {
                'vehicleData': vehicleRaw,
                'localSlotId':
                    DriverLocalDraftCache.legacyMigratedVehicleScope,
                '_migratedFromProfileDraft': true,
                '_sourceServerRevision': initialServerRevision,
              },
              serverRevision: initialServerRevision,
              syncState: 'pending',
            );
            wroteVehicle = true;
          }
        }

        // Step 3: Read-back decrypt verification
        var verifyOk = true;
        if (licenseRaw != null) {
          final verifiedLic = await _driverCache.read(
            userId: userId,
            sectionType: DriverLocalDraftCache.sectionDriverLicense,
            draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
          );
          if (verifiedLic == null) {
            verifyOk = false;
          } else if (wroteLicense &&
              _canonicalJsonOrNull(_extractMap(verifiedLic.payload['licenseData'])) !=
                  initialLicenseCanonical) {
            verifyOk = false;
          }
        }

        if (verifyOk && vehicleRaw != null) {
          final verifiedVeh = await _driverCache.read(
            userId: userId,
            sectionType: DriverLocalDraftCache.sectionDriverVehicle,
            draftScopeId: DriverLocalDraftCache.legacyMigratedVehicleScope,
          );
          if (verifiedVeh == null) {
            verifyOk = false;
          } else if (wroteVehicle &&
              _canonicalJsonOrNull(_extractMap(verifiedVeh.payload['vehicleData'])) !=
                  initialVehicleCanonical) {
            verifyOk = false;
          }
        }

        if (!verifyOk) {
          return DriverDraftMigrationResult(
            status: DriverMigrationStatus.verificationFailed,
            strippedSource: false,
            attempts: attempt,
          );
        }

        // Step 4: Transactional re-read & verify source before stripping
        final db = await _profileDraftStore.openDatabaseForMigration();
        final stripOutcome = await db.transaction<_StripTxOutcome>((txn) async {
          final rows = await txn.query(
            DatabaseTables.tableProfileDrafts,
            where: '${DatabaseTables.colDraftUserId} = ?',
            whereArgs: [userId],
            limit: 1,
          );
          if (rows.isEmpty) {
            return _StripTxOutcome.concurrentChange;
          }

          final row = rows.single;
          final currentRev = row[DatabaseTables.colDraftServerRevision] as int;
          final currentSync = row[DatabaseTables.colDraftSyncState] as String;
          final currentUpdatedIso = DateTime.parse(
            row[DatabaseTables.colDraftUpdatedAt] as String,
          ).toUtc().toIso8601String();

          if (currentRev != initialServerRevision ||
              currentSync != initialSyncState ||
              currentUpdatedIso != initialUpdatedAtIso) {
            return _StripTxOutcome.concurrentChange;
          }

          final freshPayload = await _profileDraftStore.decryptPayload(
            userId,
            row[DatabaseTables.colDraftEncryptedPayload] as String,
          );
          final freshLicCanonical = _canonicalJsonOrNull(
            _extractMap(freshPayload['driverLicenseData']),
          );
          final freshVehCanonical = _canonicalJsonOrNull(
            _extractMap(freshPayload['vehicleData']),
          );

          if (freshLicCanonical != initialLicenseCanonical ||
              freshVehCanonical != initialVehicleCanonical) {
            return _StripTxOutcome.concurrentChange;
          }

          final strippedPayload = Map<String, dynamic>.from(freshPayload)
            ..remove('driverLicenseData')
            ..remove('vehicleData');

          final reEncrypted = await _profileDraftStore.encryptPayload(
            userId,
            strippedPayload,
          );

          await txn.update(
            DatabaseTables.tableProfileDrafts,
            {
              DatabaseTables.colDraftEncryptedPayload: reEncrypted,
              DatabaseTables.colDraftUpdatedAt: DateTime.now()
                  .toUtc()
                  .toIso8601String(),
            },
            where:
                '${DatabaseTables.colDraftUserId} = ? AND '
                '${DatabaseTables.colDraftServerRevision} = ? AND '
                '${DatabaseTables.colDraftUpdatedAt} = ?',
            whereArgs: [
              userId,
              initialServerRevision,
              row[DatabaseTables.colDraftUpdatedAt] as String,
            ],
          );

          return _StripTxOutcome.stripped;
        });

        if (stripOutcome == _StripTxOutcome.stripped) {
          return DriverDraftMigrationResult(
            status: DriverMigrationStatus.migratedAndStripped,
            strippedSource: true,
            migratedLicense: licenseRaw != null,
            migratedVehicle: vehicleRaw != null,
            attempts: attempt,
          );
        }
      }

      return DriverDraftMigrationResult(
        status: DriverMigrationStatus.abortedDueToConcurrentChange,
        strippedSource: false,
        attempts: maxConcurrentRetries,
      );
    });
  }

  static Map<String, dynamic>? _extractMap(dynamic value) {
    if (value is Map<String, dynamic> && value.isNotEmpty) {
      return Map<String, dynamic>.from(value);
    }
    if (value is Map && value.isNotEmpty) {
      return value.map((k, v) => MapEntry(k.toString(), v));
    }
    return null;
  }

  static String? _canonicalJsonOrNull(Map<String, dynamic>? map) {
    if (map == null || map.isEmpty) return null;
    final sorted = _sortValue(map);
    return jsonEncode(sorted);
  }

  static dynamic _sortValue(dynamic value) {
    if (value is Map) {
      final keys = value.keys.map((k) => k.toString()).toList()..sort();
      return {
        for (final key in keys) key: _sortValue(value[key]),
      };
    }
    if (value is List) {
      return value.map(_sortValue).toList();
    }
    return value;
  }
}

enum _StripTxOutcome { stripped, concurrentChange }
