import 'dart:convert';
import 'dart:math';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:shipper_app/core/config/app_api_config.dart';

/// Persisted mobile authentication credentials and lightweight identity snapshot.
class StoredAuthSession {
  const StoredAuthSession({
    required this.accessToken,
    required this.expiresAt,
    required this.refreshToken,
    this.refreshExpiresAt,
    this.userId,
    this.portalAccountId,
    this.customerCode,
    this.firstName,
    this.lastName,
    this.fullName,
    this.countryCode,
    this.phoneNumber,
    this.accountType,
    this.accountStatus,
    this.globalStatus,
    this.verificationStatus,
  });

  final String accessToken;
  final DateTime expiresAt;
  final String refreshToken;
  final DateTime? refreshExpiresAt;
  final String? userId;
  final String? portalAccountId;
  final String? customerCode;
  final String? firstName;
  final String? lastName;
  final String? fullName;
  final String? countryCode;
  final String? phoneNumber;
  final String? accountType;
  final String? accountStatus;
  final String? globalStatus;
  final String? verificationStatus;

  Map<String, dynamic> toJson() => <String, dynamic>{
        'accessToken': accessToken,
        'expiresAt': expiresAt.toUtc().toIso8601String(),
        'refreshToken': refreshToken,
        'refreshExpiresAt': refreshExpiresAt?.toUtc().toIso8601String(),
        'userId': userId,
        'portalAccountId': portalAccountId,
        'customerCode': customerCode,
        'firstName': firstName,
        'lastName': lastName,
        'fullName': fullName,
        'countryCode': countryCode,
        'phoneNumber': phoneNumber,
        'accountType': accountType,
        'accountStatus': accountStatus,
        'globalStatus': globalStatus,
        'verificationStatus': verificationStatus,
      };

  static StoredAuthSession? fromJsonString(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is! Map<String, dynamic>) return null;
      final accessToken = decoded['accessToken'] as String?;
      final refreshToken = decoded['refreshToken'] as String?;
      final expiresRaw = decoded['expiresAt'] as String?;
      if (accessToken == null ||
          accessToken.isEmpty ||
          refreshToken == null ||
          refreshToken.isEmpty ||
          expiresRaw == null) {
        return null;
      }
      final expiresAt = DateTime.tryParse(expiresRaw)?.toUtc();
      if (expiresAt == null) return null;
      final refreshExpiresRaw = decoded['refreshExpiresAt'] as String?;
      return StoredAuthSession(
        accessToken: accessToken,
        expiresAt: expiresAt,
        refreshToken: refreshToken,
        refreshExpiresAt: refreshExpiresRaw != null
            ? DateTime.tryParse(refreshExpiresRaw)?.toUtc()
            : null,
        userId: decoded['userId'] as String?,
        portalAccountId: decoded['portalAccountId'] as String?,
        customerCode: decoded['customerCode'] as String?,
        firstName: decoded['firstName'] as String?,
        lastName: decoded['lastName'] as String?,
        fullName: decoded['fullName'] as String?,
        countryCode: decoded['countryCode'] as String?,
        phoneNumber: decoded['phoneNumber'] as String?,
        accountType: decoded['accountType'] as String?,
        accountStatus: decoded['accountStatus'] as String?,
        globalStatus: decoded['globalStatus'] as String?,
        verificationStatus: decoded['verificationStatus'] as String?,
      );
    } catch (_) {
      return null;
    }
  }
}

/// Abstract encrypted key-value adapter so storage can be faked cleanly in tests.
abstract interface class SecureKeyValueStore {
  Future<String?> read({required String key});
  Future<void> write({required String key, required String? value});
  Future<void> delete({required String key});
  Future<void> deleteAll();
}

/// Hardware-backed Keystore/Keychain store powered by flutter_secure_storage.
class FlutterSecureKeyValueStore implements SecureKeyValueStore {
  FlutterSecureKeyValueStore([FlutterSecureStorage? storage])
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(),
              iOptions: IOSOptions(
                accessibility: KeychainAccessibility.first_unlock_this_device,
              ),
            );

  final FlutterSecureStorage _storage;

  @override
  Future<String?> read({required String key}) => _storage.read(key: key);

  @override
  Future<void> write({required String key, required String? value}) =>
      _storage.write(key: key, value: value);

  @override
  Future<void> delete({required String key}) => _storage.delete(key: key);

  @override
  Future<void> deleteAll() => _storage.deleteAll();
}

/// Encrypted token & device storage with iOS Keychain reinstall cleanup guard.
class SecureTokenStorage {
  SecureTokenStorage({SecureKeyValueStore? store})
      : _store = store ?? FlutterSecureKeyValueStore();

  static const String _sessionKey = 'hamoola.shipper.auth_session';
  static const String _deviceIdKey = 'hamoola.shipper.device_id';

  final SecureKeyValueStore _store;

  /// Clears lingering iOS Keychain entries on first launch after clean install (flutter_secure_storage#88).
  Future<void> ensureCleanInstallOnFirstRun([SharedPreferences? prefs]) async {
    final preferences = prefs ?? await SharedPreferences.getInstance();
    final hasRunBefore =
        preferences.getBool(AppApiConfig.hasRunBeforePrefKey) ?? false;
    if (!hasRunBefore) {
      await _store.deleteAll();
      await preferences.setBool(AppApiConfig.hasRunBeforePrefKey, true);
    }
  }

  /// Loads or creates a persistent cryptographic device identifier for X-Device-Id isolation.
  Future<String> loadOrCreateDeviceId() async {
    final existing = await _store.read(key: _deviceIdKey);
    if (existing != null && existing.trim().isNotEmpty) {
      return existing.trim();
    }

    final random = Random.secure();
    final bytes = List<int>.generate(16, (_) => random.nextInt(256));
    final generated = bytes
        .map((byte) => byte.toRadixString(16).padLeft(2, '0'))
        .join();
    await _store.write(key: _deviceIdKey, value: generated);
    return generated;
  }

  Future<StoredAuthSession?> readSession() async {
    final raw = await _store.read(key: _sessionKey);
    return StoredAuthSession.fromJsonString(raw);
  }

  Future<void> writeSession(StoredAuthSession session) async {
    await _store.write(
      key: _sessionKey,
      value: jsonEncode(session.toJson()),
    );
  }

  Future<void> clearSession() async {
    await _store.delete(key: _sessionKey);
  }
}
