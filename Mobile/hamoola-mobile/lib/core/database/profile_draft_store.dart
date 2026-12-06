import 'dart:convert';

import 'package:cryptography/cryptography.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import '../storage/secure_token_storage.dart';
import 'app_database.dart';
import 'database_tables.dart';

class LocalProfileDraft {
  final String userId;
  final Map<String, dynamic> payload;
  final int serverRevision;
  final String syncState;
  final DateTime updatedAt;

  const LocalProfileDraft({
    required this.userId,
    required this.payload,
    required this.serverRevision,
    required this.syncState,
    required this.updatedAt,
  });
}

/// Stores profile form data as authenticated AES-GCM ciphertext in SQLite.
/// User identity and sync metadata remain queryable; names, identity values, and
/// document references are encrypted and authenticated against that identity.
class ProfileDraftStore {
  ProfileDraftStore({
    AppDatabase? database,
    SecureTokenStorage? secureStorage,
    AesGcm? cipher,
  }) : _database = database ?? AppDatabase.instance,
       _secureStorage = secureStorage ?? SecureTokenStorage.instance,
       _cipher = cipher ?? AesGcm.with256bits();

  final AppDatabase _database;
  final SecureTokenStorage _secureStorage;
  final AesGcm _cipher;

  Future<void> save({
    required String userId,
    required Map<String, dynamic> payload,
    required int serverRevision,
    String syncState = 'pending',
  }) async {
    final encrypted = await _encrypt(userId, payload);
    final db = await _database.database;
    await db.insert(
      DatabaseTables.tableProfileDrafts,
      {
        DatabaseTables.colDraftUserId: userId,
        DatabaseTables.colDraftEncryptedPayload: encrypted,
        DatabaseTables.colDraftServerRevision: serverRevision,
        DatabaseTables.colDraftSyncState: syncState,
        DatabaseTables.colDraftUpdatedAt: DateTime.now()
            .toUtc()
            .toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<LocalProfileDraft?> read(String userId) async {
    final db = await _database.database;
    final rows = await db.query(
      DatabaseTables.tableProfileDrafts,
      where: '${DatabaseTables.colDraftUserId} = ?',
      whereArgs: [userId],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    final row = rows.single;
    final encrypted = row[DatabaseTables.colDraftEncryptedPayload] as String;
    return LocalProfileDraft(
      userId: userId,
      payload: await _decrypt(userId, encrypted),
      serverRevision: row[DatabaseTables.colDraftServerRevision] as int,
      syncState: row[DatabaseTables.colDraftSyncState] as String,
      updatedAt: DateTime.parse(
        row[DatabaseTables.colDraftUpdatedAt] as String,
      ),
    );
  }

  Future<void> updateSyncState(String userId, String syncState) async {
    final db = await _database.database;
    await db.update(
      DatabaseTables.tableProfileDrafts,
      {
        DatabaseTables.colDraftSyncState: syncState,
        DatabaseTables.colDraftUpdatedAt: DateTime.now()
            .toUtc()
            .toIso8601String(),
      },
      where: '${DatabaseTables.colDraftUserId} = ?',
      whereArgs: [userId],
    );
  }

  Future<void> delete(String userId) async {
    final db = await _database.database;
    await db.delete(
      DatabaseTables.tableProfileDrafts,
      where: '${DatabaseTables.colDraftUserId} = ?',
      whereArgs: [userId],
    );
  }

  /// Encrypts a payload for transactional updates inside the same SQLite transaction.
  Future<String> encryptPayload(String userId, Map<String, dynamic> payload) =>
      _encrypt(userId, payload);

  /// Decrypts a raw serialized envelope read inside a transaction.
  Future<Map<String, dynamic>> decryptPayload(
    String userId,
    String serialized,
  ) =>
      _decrypt(userId, serialized);

  /// Exposes database instance for transactional migration checks.
  Future<Database> openDatabaseForMigration() => _database.database;

  Future<String> _encrypt(String userId, Map<String, dynamic> payload) async {
    final keyBytes = await _secureStorage
        .getOrCreateProfileDraftEncryptionKey();
    final box = await _cipher.encrypt(
      utf8.encode(jsonEncode(payload)),
      secretKey: SecretKey(keyBytes),
      aad: utf8.encode(userId),
    );
    return jsonEncode({
      'version': 1,
      'nonce': base64UrlEncode(box.nonce),
      'ciphertext': base64UrlEncode(box.cipherText),
      'mac': base64UrlEncode(box.mac.bytes),
    });
  }

  Future<Map<String, dynamic>> _decrypt(
    String userId,
    String serialized,
  ) async {
    final envelope = jsonDecode(serialized) as Map<String, dynamic>;
    if (envelope['version'] != 1) {
      throw const FormatException(
        'Unsupported encrypted profile draft version.',
      );
    }
    final keyBytes = await _secureStorage
        .getOrCreateProfileDraftEncryptionKey();
    final clearText = await _cipher.decrypt(
      SecretBox(
        _decodeBase64Url(envelope['ciphertext'] as String),
        nonce: _decodeBase64Url(envelope['nonce'] as String),
        mac: Mac(_decodeBase64Url(envelope['mac'] as String)),
      ),
      secretKey: SecretKey(keyBytes),
      aad: utf8.encode(userId),
    );
    return jsonDecode(utf8.decode(clearText)) as Map<String, dynamic>;
  }

  List<int> _decodeBase64Url(String value) =>
      base64Url.decode(base64Url.normalize(value));
}
