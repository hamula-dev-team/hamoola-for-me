import 'package:drift/drift.dart';
import 'package:drift_flutter/drift_flutter.dart';
import 'package:path_provider/path_provider.dart';

part 'app_database.g.dart';

/// Persists non-sensitive returning-user login conveniences on device (never tokens).
class AuthDevicePreferences extends Table {
  TextColumn get portalCode => text()();
  TextColumn get lastCountryCode => text().withDefault(const Constant('+967'))();
  TextColumn get lastPhoneNumber => text().nullable()();
  TextColumn get preferredLocale => text().withDefault(const Constant('ar'))();
  DateTimeColumn get lastLoginAtUtc => dateTime().nullable()();

  @override
  Set<Column<Object>> get primaryKey => {portalCode};
}

/// Offline-first profile summary cache for instant Account/Home rendering (zero KYC images).
class CachedUserProfiles extends Table {
  TextColumn get userId => text()();
  TextColumn get customerCode => text()();
  TextColumn get firstName => text()();
  TextColumn get lastName => text()();
  TextColumn get accountType => text()();
  TextColumn get verificationStatus => text()();
  TextColumn get accountStatus => text()();
  TextColumn get lastRejectionReason => text().nullable()();
  DateTimeColumn get updatedAtUtc => dateTime()();

  @override
  Set<Column<Object>> get primaryKey => {userId};
}

/// Keyset pagination cursor checkpoints for offline cache synchronization.
class SyncCursors extends Table {
  TextColumn get feedKey => text()();
  TextColumn get nextCursor => text().nullable()();
  BoolColumn get hasMore => boolean().withDefault(const Constant(true))();
  DateTimeColumn get lastSyncedAtUtc => dateTime()();

  @override
  Set<Column<Object>> get primaryKey => {feedKey};
}

void _configureSqlite(dynamic db) {
  db.execute('PRAGMA journal_mode = WAL;');
  db.execute('PRAGMA synchronous = NORMAL;');
  db.execute('PRAGMA foreign_keys = ON;');
}

QueryExecutor _openConnection() {
  return driftDatabase(
    name: 'shipper_local_db',
    native: const DriftNativeOptions(
      databaseDirectory: getApplicationSupportDirectory,
      setup: _configureSqlite,
    ),
  );
}

/// Local SQLite database powered by Drift in a background isolate.
@DriftDatabase(
  tables: [
    AuthDevicePreferences,
    CachedUserProfiles,
    SyncCursors,
  ],
)
class AppDatabase extends _$AppDatabase {
  AppDatabase([QueryExecutor? executor]) : super(executor ?? _openConnection());

  @override
  int get schemaVersion => 1;

  /// Returns saved device preferences for [portalCode], if any.
  Future<AuthDevicePreference?> getAuthPreference({
    String portalCode = 'SHIPPER_APP',
  }) {
    return (select(authDevicePreferences)
          ..where((t) => t.portalCode.equals(portalCode)))
        .getSingleOrNull();
  }

  /// Stores or updates the last remembered phone number after login/registration.
  Future<void> saveRememberedPhone({
    required String countryCode,
    required String phoneNumber,
    String? preferredLocale,
    DateTime? loginAtUtc,
    String portalCode = 'SHIPPER_APP',
  }) {
    final trimmedPhone = phoneNumber.trim();
    if (trimmedPhone.isEmpty) {
      return Future.value();
    }

    return into(authDevicePreferences).insertOnConflictUpdate(
      AuthDevicePreferencesCompanion.insert(
        portalCode: portalCode,
        lastCountryCode: Value(countryCode.trim()),
        lastPhoneNumber: Value(trimmedPhone),
        preferredLocale: preferredLocale != null
            ? Value(preferredLocale)
            : const Value.absent(),
        lastLoginAtUtc: Value(loginAtUtc ?? DateTime.now().toUtc()),
      ),
    );
  }

  /// Clears only the remembered phone number when user chooses "Use another number".
  Future<void> clearRememberedPhone({
    String portalCode = 'SHIPPER_APP',
  }) {
    return (update(authDevicePreferences)
          ..where((t) => t.portalCode.equals(portalCode)))
        .write(const AuthDevicePreferencesCompanion(
      lastPhoneNumber: Value(null),
    ));
  }

  /// Saves or refreshes the non-sensitive user profile cache.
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
  }) {
    return into(cachedUserProfiles).insertOnConflictUpdate(
      CachedUserProfilesCompanion.insert(
        userId: userId,
        customerCode: customerCode,
        firstName: firstName,
        lastName: lastName,
        accountType: accountType,
        verificationStatus: verificationStatus,
        accountStatus: accountStatus,
        lastRejectionReason: Value(lastRejectionReason),
        updatedAtUtc: updatedAtUtc ?? DateTime.now().toUtc(),
      ),
    );
  }

  /// Returns the most recently cached user profile for instant startup rendering.
  Future<CachedUserProfile?> getLatestCachedProfile() {
    return (select(cachedUserProfiles)
          ..orderBy([(t) => OrderingTerm.desc(t.updatedAtUtc)])
          ..limit(1))
        .getSingleOrNull();
  }

  /// Clears cached profile entries upon explicit sign-out while preserving phone preference.
  Future<void> clearCachedProfiles() {
    return delete(cachedUserProfiles).go();
  }
}
