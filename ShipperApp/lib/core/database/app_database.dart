import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';

/// Non-sensitive returning-user login preferences stored in local SQLite (never tokens).
class AuthDevicePreference {
  const AuthDevicePreference({
    required this.portalCode,
    required this.lastCountryCode,
    this.lastPhoneNumber,
    required this.preferredLocale,
    this.lastLoginAtUtc,
  });

  final String portalCode;
  final String lastCountryCode;
  final String? lastPhoneNumber;
  final String preferredLocale;
  final DateTime? lastLoginAtUtc;

  factory AuthDevicePreference.fromMap(Map<String, Object?> map) {
    final millis = map['last_login_at_utc'] as int?;
    return AuthDevicePreference(
      portalCode: (map['portal_code'] ?? 'SHIPPER_APP').toString(),
      lastCountryCode: (map['last_country_code'] ?? '+967').toString(),
      lastPhoneNumber: map['last_phone_number'] as String?,
      preferredLocale: (map['preferred_locale'] ?? 'ar').toString(),
      lastLoginAtUtc: millis == null
          ? null
          : DateTime.fromMillisecondsSinceEpoch(millis, isUtc: true),
    );
  }
}

/// Offline-first profile summary cache for instant Account/Home rendering (zero KYC images).
class CachedUserProfile {
  const CachedUserProfile({
    required this.userId,
    required this.customerCode,
    required this.firstName,
    required this.lastName,
    required this.accountType,
    required this.verificationStatus,
    required this.accountStatus,
    this.lastRejectionReason,
    required this.updatedAtUtc,
  });

  final String userId;
  final String customerCode;
  final String firstName;
  final String lastName;
  final String accountType;
  final String verificationStatus;
  final String accountStatus;
  final String? lastRejectionReason;
  final DateTime updatedAtUtc;

  factory CachedUserProfile.fromMap(Map<String, Object?> map) {
    final millis = (map['updated_at_utc'] as int?) ?? 0;
    return CachedUserProfile(
      userId: (map['user_id'] ?? '').toString(),
      customerCode: (map['customer_code'] ?? '').toString(),
      firstName: (map['first_name'] ?? '').toString(),
      lastName: (map['last_name'] ?? '').toString(),
      accountType: (map['account_type'] ?? '').toString(),
      verificationStatus: (map['verification_status'] ?? '').toString(),
      accountStatus: (map['account_status'] ?? '').toString(),
      lastRejectionReason: map['last_rejection_reason'] as String?,
      updatedAtUtc: DateTime.fromMillisecondsSinceEpoch(millis, isUtc: true),
    );
  }
}

/// Unified SQLite database powered by `sqflite` (Android system SQLite, zero extra .so).
class AppDatabase {
  AppDatabase({DatabaseFactory? factory, this.dbPath})
      : _factory = factory ?? databaseFactory;

  /// In-memory database constructor for unit/widget tests (`sqflite_common_ffi`).
  AppDatabase.inMemory({DatabaseFactory? factory, String? dbPath})
      : _factory = factory ?? databaseFactory,
        dbPath = dbPath ?? inMemoryDatabasePath;

  final DatabaseFactory _factory;
  final String? dbPath;
  Database? _db;
  Future<Database>? _opening;

  Future<Database> _getDb() async {
    final existing = _db;
    if (existing != null && existing.isOpen) return existing;
    if (_opening != null) return _opening!;

    _opening = () async {
      final path =
          dbPath ?? p.join(await _factory.getDatabasesPath(), 'shipper_auth_cache.db');
      final db = await _factory.openDatabase(
        path,
        options: OpenDatabaseOptions(
          version: 1,
          onConfigure: (db) async {
            await db.execute('PRAGMA foreign_keys = ON;');
          },
          onCreate: (db, version) async {
            await db.execute('''
              CREATE TABLE IF NOT EXISTS auth_device_preferences (
                portal_code TEXT PRIMARY KEY,
                last_country_code TEXT NOT NULL DEFAULT '+967',
                last_phone_number TEXT,
                preferred_locale TEXT NOT NULL DEFAULT 'ar',
                last_login_at_utc INTEGER
              )
            ''');
            await db.execute('''
              CREATE TABLE IF NOT EXISTS cached_user_profiles (
                user_id TEXT PRIMARY KEY,
                customer_code TEXT NOT NULL,
                first_name TEXT NOT NULL,
                last_name TEXT NOT NULL,
                account_type TEXT NOT NULL,
                verification_status TEXT NOT NULL,
                account_status TEXT NOT NULL,
                last_rejection_reason TEXT,
                updated_at_utc INTEGER NOT NULL
              )
            ''');
          },
        ),
      );
      _db = db;
      return db;
    }();

    try {
      return await _opening!;
    } finally {
      _opening = null;
    }
  }

  Future<AuthDevicePreference?> getAuthPreference({
    String portalCode = 'SHIPPER_APP',
  }) async {
    final db = await _getDb();
    final rows = await db.query(
      'auth_device_preferences',
      where: 'portal_code = ?',
      whereArgs: [portalCode],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return AuthDevicePreference.fromMap(rows.first);
  }

  Future<void> saveRememberedPhone({
    required String countryCode,
    required String phoneNumber,
    String? preferredLocale,
    DateTime? loginAtUtc,
    String portalCode = 'SHIPPER_APP',
  }) async {
    final trimmedPhone = phoneNumber.trim();
    if (trimmedPhone.isEmpty) return;

    final db = await _getDb();
    final existing = await getAuthPreference(portalCode: portalCode);
    await db.insert(
      'auth_device_preferences',
      <String, Object?>{
        'portal_code': portalCode,
        'last_country_code': countryCode.trim(),
        'last_phone_number': trimmedPhone,
        'preferred_locale': preferredLocale ?? existing?.preferredLocale ?? 'ar',
        'last_login_at_utc':
            (loginAtUtc ?? DateTime.now().toUtc()).millisecondsSinceEpoch,
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<void> clearRememberedPhone({
    String portalCode = 'SHIPPER_APP',
  }) async {
    final db = await _getDb();
    await db.update(
      'auth_device_preferences',
      <String, Object?>{'last_phone_number': null},
      where: 'portal_code = ?',
      whereArgs: [portalCode],
    );
  }

  Future<void> upsertCachedProfile({
    required String userId,
    required String customerCode,
    required String firstName,
    required String lastName,
    required String accountType,
    required String verificationStatus,
    required String accountStatus,
    String? lastRejectionReason,
    DateTime? updatedAtUtc,
  }) async {
    final db = await _getDb();
    await db.insert(
      'cached_user_profiles',
      <String, Object?>{
        'user_id': userId,
        'customer_code': customerCode,
        'first_name': firstName,
        'last_name': lastName,
        'account_type': accountType,
        'verification_status': verificationStatus,
        'account_status': accountStatus,
        'last_rejection_reason': lastRejectionReason,
        'updated_at_utc':
            (updatedAtUtc ?? DateTime.now().toUtc()).millisecondsSinceEpoch,
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<CachedUserProfile?> getLatestCachedProfile() async {
    final db = await _getDb();
    final rows = await db.query(
      'cached_user_profiles',
      orderBy: 'updated_at_utc DESC',
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return CachedUserProfile.fromMap(rows.first);
  }

  Future<void> clearCachedProfiles() async {
    final db = await _getDb();
    await db.delete('cached_user_profiles');
  }

  Future<void> close() async {
    final existing = _db;
    _db = null;
    if (existing != null && existing.isOpen) {
      await existing.close();
    }
  }
}
