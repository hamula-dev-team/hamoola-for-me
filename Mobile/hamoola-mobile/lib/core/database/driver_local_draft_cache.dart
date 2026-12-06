import 'dart:async';
import 'dart:convert';

import 'package:cryptography/cryptography.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import '../storage/secure_token_storage.dart';
import 'app_database.dart';
import 'database_tables.dart';

class LocalDriverDraft {
  final String userId;
  final String sectionType;
  final String draftScopeId;
  final Map<String, dynamic> payload;
  final int serverRevision;
  final String syncState;
  final DateTime updatedAt;

  const LocalDriverDraft({
    required this.userId,
    required this.sectionType,
    required this.draftScopeId,
    required this.payload,
    required this.serverRevision,
    required this.syncState,
    required this.updatedAt,
  });
}

/// Encrypted isolated local cache for driver sections (`driver_license` and `driver_vehicle`).
/// Derives per-scope AES-256-GCM keys via HKDF-SHA256 using explicit `salt` (via `nonce:`)
/// separated from `info:` and binds envelope format version `v2` inside AES-GCM `AAD`.
class DriverLocalDraftCache {
  DriverLocalDraftCache({
    AppDatabase? database,
    SecureTokenStorage? secureStorage,
    AesGcm? cipher,
    Hkdf? hkdf,
  }) : _database = database ?? AppDatabase.instance,
       _secureStorage = secureStorage ?? SecureTokenStorage.instance,
       _cipher = cipher ?? AesGcm.with256bits(),
       _hkdf = hkdf ?? Hkdf(hmac: Hmac.sha256(), outputLength: 32);

  static const String sectionDriverLicense = 'driver_license';
  static const String sectionDriverVehicle = 'driver_vehicle';
  static const String sectionMerchantCommercial = 'merchant_commercial';
  static const String defaultLicenseScope = 'default';
  static const String defaultMerchantCommercialScope = 'default';
  static const String legacyMigratedVehicleScope = 'legacy_migrated_v1';

  static const int formatVersion = 2;
  static final List<int> _hkdfSalt = utf8.encode(
    'hamoola.driver_drafts.hkdf_salt.v2',
  );

  static final Map<String, Future<void>> _userMutexTails = {};

  final AppDatabase _database;
  final SecureTokenStorage _secureStorage;
  final AesGcm _cipher;
  final Hkdf _hkdf;

  /// Serializes async read/write/migration operations per `userId` to prevent
  /// concurrent overwrites across auto-save, sync, and `Write -> Verify -> Strip`.
  static Future<T> runSerializedForUser<T>(
    String userId,
    Future<T> Function() action,
  ) {
    final previous = _userMutexTails[userId] ?? Future<void>.value();
    final completer = Completer<void>();
    final nextTail = previous.whenComplete(() => completer.future);
    _userMutexTails[userId] = nextTail;

    return previous.then((_) async {
      try {
        return await action();
      } finally {
        if (identical(_userMutexTails[userId], nextTail)) {
          _userMutexTails.remove(userId);
        }
        completer.complete();
      }
    });
  }

  Future<void> save({
    required String userId,
    required String sectionType,
    required String draftScopeId,
    required Map<String, dynamic> payload,
    required int serverRevision,
    String syncState = 'pending',
    DateTime? updatedAtUtc,
  }) {
    return runSerializedForUser(userId, () async {
      final db = await _database.database;
      await _saveOnExecutor(
        db,
        userId: userId,
        sectionType: sectionType,
        draftScopeId: draftScopeId,
        payload: payload,
        serverRevision: serverRevision,
        syncState: syncState,
        updatedAtUtc: updatedAtUtc,
      );
    });
  }

  Future<void> saveInTransaction(
    DatabaseExecutor executor, {
    required String userId,
    required String sectionType,
    required String draftScopeId,
    required Map<String, dynamic> payload,
    required int serverRevision,
    String syncState = 'pending',
    DateTime? updatedAtUtc,
  }) =>
      _saveOnExecutor(
        executor,
        userId: userId,
        sectionType: sectionType,
        draftScopeId: draftScopeId,
        payload: payload,
        serverRevision: serverRevision,
        syncState: syncState,
        updatedAtUtc: updatedAtUtc,
      );

  Future<void> _saveOnExecutor(
    DatabaseExecutor executor, {
    required String userId,
    required String sectionType,
    required String draftScopeId,
    required Map<String, dynamic> payload,
    required int serverRevision,
    required String syncState,
    DateTime? updatedAtUtc,
  }) async {
    final encrypted = await _encrypt(
      userId: userId,
      sectionType: sectionType,
      draftScopeId: draftScopeId,
      payload: payload,
    );
    await executor.insert(
      DatabaseTables.tableDriverDrafts,
      {
        DatabaseTables.colDriverDraftUserId: userId,
        DatabaseTables.colDriverDraftSectionType: sectionType,
        DatabaseTables.colDriverDraftScopeId: draftScopeId,
        DatabaseTables.colDriverDraftEncryptedPayload: encrypted,
        DatabaseTables.colDriverDraftServerRevision: serverRevision,
        DatabaseTables.colDriverDraftSyncState: syncState,
        DatabaseTables.colDriverDraftUpdatedAt: (updatedAtUtc ?? DateTime.now())
            .toUtc()
            .toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<LocalDriverDraft?> read({
    required String userId,
    required String sectionType,
    required String draftScopeId,
  }) async {
    final db = await _database.database;
    return _readOnExecutor(
      db,
      userId: userId,
      sectionType: sectionType,
      draftScopeId: draftScopeId,
    );
  }

  Future<LocalDriverDraft?> _readOnExecutor(
    DatabaseExecutor executor, {
    required String userId,
    required String sectionType,
    required String draftScopeId,
  }) async {
    final rows = await executor.query(
      DatabaseTables.tableDriverDrafts,
      where:
          '${DatabaseTables.colDriverDraftUserId} = ? AND '
          '${DatabaseTables.colDriverDraftSectionType} = ? AND '
          '${DatabaseTables.colDriverDraftScopeId} = ?',
      whereArgs: [userId, sectionType, draftScopeId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final row = rows.single;
    final payload = await _decrypt(
      userId: userId,
      sectionType: sectionType,
      draftScopeId: draftScopeId,
      serialized: row[DatabaseTables.colDriverDraftEncryptedPayload] as String,
    );
    return LocalDriverDraft(
      userId: userId,
      sectionType: sectionType,
      draftScopeId: draftScopeId,
      payload: payload,
      serverRevision: row[DatabaseTables.colDriverDraftServerRevision] as int,
      syncState: row[DatabaseTables.colDriverDraftSyncState] as String,
      updatedAt: DateTime.parse(
        row[DatabaseTables.colDriverDraftUpdatedAt] as String,
      ).toUtc(),
    );
  }

  Future<List<LocalDriverDraft>> listSection({
    required String userId,
    required String sectionType,
  }) async {
    final db = await _database.database;
    final rows = await db.query(
      DatabaseTables.tableDriverDrafts,
      where:
          '${DatabaseTables.colDriverDraftUserId} = ? AND '
          '${DatabaseTables.colDriverDraftSectionType} = ?',
      whereArgs: [userId, sectionType],
      orderBy: '${DatabaseTables.colDriverDraftUpdatedAt} DESC',
    );
    final result = <LocalDriverDraft>[];
    for (final row in rows) {
      final scopeId = row[DatabaseTables.colDriverDraftScopeId] as String;
      final payload = await _decrypt(
        userId: userId,
        sectionType: sectionType,
        draftScopeId: scopeId,
        serialized: row[DatabaseTables.colDriverDraftEncryptedPayload] as String,
      );
      result.add(
        LocalDriverDraft(
          userId: userId,
          sectionType: sectionType,
          draftScopeId: scopeId,
          payload: payload,
          serverRevision: row[DatabaseTables.colDriverDraftServerRevision] as int,
          syncState: row[DatabaseTables.colDriverDraftSyncState] as String,
          updatedAt: DateTime.parse(
            row[DatabaseTables.colDriverDraftUpdatedAt] as String,
          ).toUtc(),
        ),
      );
    }
    return result;
  }

  /// Atomically replaces a temporary `localSlotId` scope with the server-assigned `serverDraftId`
  /// inside a SQLite transaction, re-encrypting under the new scope's derived key and `AAD`.
  Future<void> replaceScopeId({
    required String userId,
    required String sectionType,
    required String oldScopeId,
    required String newScopeId,
    Map<String, dynamic>? updatedPayload,
    int? serverRevision,
    String syncState = 'synced',
  }) {
    return runSerializedForUser(userId, () async {
      final db = await _database.database;
      await db.transaction((txn) async {
        final existing = await _readOnExecutor(
          txn,
          userId: userId,
          sectionType: sectionType,
          draftScopeId: oldScopeId,
        );
        final payloadToStore = updatedPayload ?? existing?.payload;
        if (payloadToStore != null) {
          await _saveOnExecutor(
            txn,
            userId: userId,
            sectionType: sectionType,
            draftScopeId: newScopeId,
            payload: payloadToStore,
            serverRevision: serverRevision ?? existing?.serverRevision ?? 1,
            syncState: syncState,
          );
        }
        await txn.delete(
          DatabaseTables.tableDriverDrafts,
          where:
              '${DatabaseTables.colDriverDraftUserId} = ? AND '
              '${DatabaseTables.colDriverDraftSectionType} = ? AND '
              '${DatabaseTables.colDriverDraftScopeId} = ?',
          whereArgs: [userId, sectionType, oldScopeId],
        );
      });
    });
  }

  Future<void> delete({
    required String userId,
    required String sectionType,
    required String draftScopeId,
  }) {
    return runSerializedForUser(userId, () async {
      final db = await _database.database;
      await db.delete(
        DatabaseTables.tableDriverDrafts,
        where:
            '${DatabaseTables.colDriverDraftUserId} = ? AND '
            '${DatabaseTables.colDriverDraftSectionType} = ? AND '
            '${DatabaseTables.colDriverDraftScopeId} = ?',
        whereArgs: [userId, sectionType, draftScopeId],
      );
    });
  }

  Future<SecretKey> deriveScopeKey({
    required String userId,
    required String sectionType,
    required String draftScopeId,
  }) async {
    final rootKeyBytes =
        await _secureStorage.getOrCreateProfileDraftEncryptionKey();
    final info = utf8.encode(
      'hamoola:driver-draft:v$formatVersion:$userId:$sectionType:$draftScopeId',
    );
    return _hkdf.deriveKey(
      secretKey: SecretKey(rootKeyBytes),
      nonce: _hkdfSalt,
      info: info,
    );
  }

  List<int> _buildAad({
    required int version,
    required String userId,
    required String sectionType,
    required String draftScopeId,
  }) =>
      utf8.encode('v$version|$userId|$sectionType|$draftScopeId');

  Future<String> _encrypt({
    required String userId,
    required String sectionType,
    required String draftScopeId,
    required Map<String, dynamic> payload,
  }) async {
    final scopeKey = await deriveScopeKey(
      userId: userId,
      sectionType: sectionType,
      draftScopeId: draftScopeId,
    );
    final box = await _cipher.encrypt(
      utf8.encode(jsonEncode(payload)),
      secretKey: scopeKey,
      aad: _buildAad(
        version: formatVersion,
        userId: userId,
        sectionType: sectionType,
        draftScopeId: draftScopeId,
      ),
    );
    return jsonEncode({
      'version': formatVersion,
      'nonce': base64UrlEncode(box.nonce),
      'ciphertext': base64UrlEncode(box.cipherText),
      'mac': base64UrlEncode(box.mac.bytes),
    });
  }

  Future<Map<String, dynamic>> _decrypt({
    required String userId,
    required String sectionType,
    required String draftScopeId,
    required String serialized,
  }) async {
    final envelope = jsonDecode(serialized) as Map<String, dynamic>;
    final envelopeVersion = envelope['version'];
    if (envelopeVersion is! int || envelopeVersion != formatVersion) {
      throw FormatException(
        'Unsupported encrypted driver draft version: $envelopeVersion.',
      );
    }
    final scopeKey = await deriveScopeKey(
      userId: userId,
      sectionType: sectionType,
      draftScopeId: draftScopeId,
    );
    final clearText = await _cipher.decrypt(
      SecretBox(
        _decodeBase64Url(envelope['ciphertext'] as String),
        nonce: _decodeBase64Url(envelope['nonce'] as String),
        mac: Mac(_decodeBase64Url(envelope['mac'] as String)),
      ),
      secretKey: scopeKey,
      aad: _buildAad(
        version: envelopeVersion,
        userId: userId,
        sectionType: sectionType,
        draftScopeId: draftScopeId,
      ),
    );
    return jsonDecode(utf8.decode(clearText)) as Map<String, dynamic>;
  }

  List<int> _decodeBase64Url(String value) =>
      base64Url.decode(base64Url.normalize(value));
}
