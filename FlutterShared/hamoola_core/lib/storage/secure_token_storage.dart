import 'dart:io';
import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Secure Token and Secret Storage Manager for Hamoola Mobile Platform.
/// Stores sensitive JWT Access Tokens, Refresh Tokens, and Registration Tokens.
/// In-memory storage is enabled only in the explicit Flutter test environment.
class SecureTokenStorage {
  static final SecureTokenStorage instance = SecureTokenStorage._internal();
  factory SecureTokenStorage() => instance;

  SecureTokenStorage._internal({FlutterSecureStorage? storage})
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(encryptedSharedPreferences: true),
              iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
            ) {
    if (!kIsWeb && Platform.environment.containsKey('FLUTTER_TEST')) {
      _useMemoryFallback = true;
    }
  }

  final FlutterSecureStorage _storage;

  // In-memory test cache/fallback & production read cache
  final Map<String, String> _inMemoryStore = {};
  final Map<String, String?> _readCache = {};
  bool _useMemoryFallback = false;

  @visibleForTesting
  void enableMemoryFallbackForTesting() {
    _useMemoryFallback = true;
  }

  // --- Storage Keys ---
  static const String _keyAccessToken = 'hamoola_access_token';
  static const String _keyRefreshToken = 'hamoola_refresh_token';
  static const String _keyAccessTokenExpiry = 'hamoola_access_token_expiry';
  static const String _keyRegistrationAccessToken = 'hamoola_reg_access_token';
  static const String _keyRegistrationBindingId = 'hamoola_reg_binding_id';
  static const String _keyUserId = 'hamoola_user_id';
  static const String _keyDeviceId = 'hamoola_device_id';
  static const String _keyDeviceSecretToken = 'hamoola_device_secret_token';
  static const String _keyDeviceName = 'hamoola_device_name';
  static const String _keyBiometricEnabled = 'hamoola_biometric_enabled';
  static const String _keyBiometricPhone = 'hamoola_biometric_phone';
  static const String _keyBiometricPassword = 'hamoola_biometric_password';

  Future<void> _write(String key, String? value) async {
    if (value == null) {
      await _delete(key);
      return;
    }
    if (_useMemoryFallback) {
      _inMemoryStore[key] = value;
      return;
    }
    await _storage.write(key: key, value: value);
    _readCache[key] = value;
  }

  Future<String?> _read(String key) async {
    if (_useMemoryFallback) {
      return _inMemoryStore[key];
    }
    if (_readCache.containsKey(key)) {
      return _readCache[key];
    }
    final value = await _storage.read(key: key);
    _readCache[key] = value;
    return value;
  }

  Future<void> _delete(String key) async {
    if (_useMemoryFallback) {
      _inMemoryStore.remove(key);
      return;
    }
    await _storage.delete(key: key);
    _readCache.remove(key);
  }

  // --- Auth Session Tokens ---

  Future<void> saveAuthTokens({
    required String accessToken,
    required String refreshToken,
    DateTime? expiresAt,
    String? userId,
  }) async {
    await _write(_keyAccessToken, accessToken);
    await _write(_keyRefreshToken, refreshToken);
    if (expiresAt != null) {
      await _write(_keyAccessTokenExpiry, expiresAt.toIso8601String());
    }
    if (userId != null) {
      await _write(_keyUserId, userId);
    }
  }

  Future<String?> getAccessToken() => _read(_keyAccessToken);

  Future<String?> getRefreshToken() => _read(_keyRefreshToken);

  Future<DateTime?> getAccessTokenExpiry() async {
    final expStr = await _read(_keyAccessTokenExpiry);
    if (expStr == null) return null;
    return DateTime.tryParse(expStr);
  }

  Future<String?> getUserId() => _read(_keyUserId);

  Future<void> saveUserId(String userId) => _write(_keyUserId, userId);

  Future<bool> hasValidSession() async {
    final token = await getAccessToken();
    return token != null && token.isNotEmpty;
  }

  Future<void> clearAuthSession() async {
    await _delete(_keyAccessToken);
    await _delete(_keyRefreshToken);
    await _delete(_keyAccessTokenExpiry);
    await _delete(_keyUserId);
  }

  // --- Device Identity & Trust Tokens ---

  Future<String> getOrCreateDeviceId() async {
    final existing = await _read(_keyDeviceId);
    if (existing != null && existing.isNotEmpty) {
      return existing;
    }
    final newId = _generateUuidV4();
    await _write(_keyDeviceId, newId);
    return newId;
  }

  Future<String?> getDeviceSecretToken() => _read(_keyDeviceSecretToken);

  Future<void> saveDeviceSecretToken(String token) => _write(_keyDeviceSecretToken, token);

  Future<void> clearDeviceSecretToken() => _delete(_keyDeviceSecretToken);

  Future<String> getDeviceName() async {
    final name = await _read(_keyDeviceName);
    if (name != null && name.isNotEmpty) return name;
    if (kIsWeb) return 'Web Browser';
    if (Platform.isAndroid) return 'Android Phone';
    if (Platform.isIOS) return 'iPhone';
    return 'Hamoola Client Device';
  }

  Future<void> saveDeviceName(String name) => _write(_keyDeviceName, name);

  String getPlatformName() {
    if (kIsWeb) return 'Web';
    if (Platform.isAndroid) return 'MobileAndroid';
    if (Platform.isIOS) return 'MobileIOS';
    if (Platform.isWindows) return 'Windows';
    return 'Mobile';
  }

  static String _generateUuidV4() {
    final rnd = math.Random.secure();
    final bytes = List<int>.generate(16, (_) => rnd.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }

  // --- Registration Flow Tokens ---

  Future<void> saveRegistrationSession({
    required String registrationBindingId,
    required String registrationAccessToken,
  }) async {
    await _write(_keyRegistrationBindingId, registrationBindingId);
    await _write(_keyRegistrationAccessToken, registrationAccessToken);
  }

  Future<String?> getRegistrationAccessToken() => _read(_keyRegistrationAccessToken);

  Future<String?> getRegistrationBindingId() => _read(_keyRegistrationBindingId);

  Future<void> clearRegistrationSession() async {
    await _delete(_keyRegistrationBindingId);
    await _delete(_keyRegistrationAccessToken);
  }

  /// Clear all sensitive tokens and cached data
  Future<void> clearAll() async {
    await clearAuthSession();
    await clearRegistrationSession();
  }

  // --- Biometric Quick Login Credentials (kept in keystore across logout) ---

  Future<void> saveBiometricCredentials({
    required String phone,
    required String password,
  }) async {
    await _write(_keyBiometricPhone, phone.trim());
    await _write(_keyBiometricPassword, password);
    await _write(_keyBiometricEnabled, 'true');
  }

  Future<({String phone, String password})?> getBiometricCredentials() async {
    final enabled = await _read(_keyBiometricEnabled);
    if (enabled != 'true') return null;
    final phone = await _read(_keyBiometricPhone);
    final password = await _read(_keyBiometricPassword);
    if (phone == null || phone.isEmpty || password == null || password.isEmpty) {
      return null;
    }
    return (phone: phone, password: password);
  }

  Future<bool> hasBiometricCredentials() async =>
      (await getBiometricCredentials()) != null;

  Future<void> updateBiometricPasswordIfMatching({
    required String phone,
    required String newPassword,
  }) async {
    final existingPhone = await _read(_keyBiometricPhone);
    final enabled = await _read(_keyBiometricEnabled);
    if (enabled == 'true' && existingPhone == phone.trim()) {
      await _write(_keyBiometricPassword, newPassword);
    }
  }

  Future<void> clearBiometricCredentials() async {
    await _delete(_keyBiometricEnabled);
    await _delete(_keyBiometricPhone);
    await _delete(_keyBiometricPassword);
  }
}
