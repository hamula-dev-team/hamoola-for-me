import 'dart:io';
import 'dart:math' as math;
import 'dart:convert';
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
            ),
        _strictReadOverride = null,
        _strictWriteOverride = null {
    if (!kIsWeb && Platform.environment.containsKey('FLUTTER_TEST')) {
      _useMemoryFallback = true;
    }
  }

  @visibleForTesting
  SecureTokenStorage.forTesting({
    required Future<String?> Function(String key) read,
    required Future<void> Function(String key, String value) write,
  })  : _storage = const FlutterSecureStorage(),
        _strictReadOverride = read,
        _strictWriteOverride = write {
    if (!kIsWeb && Platform.environment.containsKey('FLUTTER_TEST')) {
      _useMemoryFallback = true;
    }
  }

  final FlutterSecureStorage _storage;
  final Future<String?> Function(String key)? _strictReadOverride;
  final Future<void> Function(String key, String value)? _strictWriteOverride;

  // In-memory test cache/fallback & production read cache
  final Map<String, String> _inMemoryStore = {};
  final Map<String, String?> _readCache = {};
  List<int>? _cachedDraftEncryptionKey;
  bool _useMemoryFallback = false;
  bool _allowDraftKeyMemoryFallbackForTesting = false;

  @visibleForTesting
  void enableMemoryFallbackForTesting() {
    _useMemoryFallback = true;
    _allowDraftKeyMemoryFallbackForTesting = true;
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
  static const String _keyProfileDraftEncryptionKey =
      'hamoola_profile_draft_encryption_key';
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

  /// Returns the device-local AES key used to encrypt profile drafts in SQLite.
  /// The key is kept in platform secure storage and survives account logout so
  /// an account can restore its local draft after signing in again.
  Future<List<int>> getOrCreateProfileDraftEncryptionKey() async {
    if (_strictReadOverride == null && _cachedDraftEncryptionKey != null) {
      return _cachedDraftEncryptionKey!;
    }
    if (_allowDraftKeyMemoryFallbackForTesting && _useMemoryFallback) {
      final existing = _inMemoryStore[_keyProfileDraftEncryptionKey];
      final decoded = _decodeDraftKey(existing);
      if (decoded != null) return decoded;
      final bytes = _generateDraftEncryptionKey();
      _inMemoryStore[_keyProfileDraftEncryptionKey] = base64Url.encode(bytes);
      return bytes;
    }

    final existing = await _readSecurely(_keyProfileDraftEncryptionKey);
    if (existing != null && existing.isNotEmpty) {
      final decoded = _decodeDraftKey(existing);
      if (decoded != null) {
        if (_strictReadOverride == null) {
          _cachedDraftEncryptionKey = decoded;
        }
        return decoded;
      }
      await _deleteSecurely(_keyProfileDraftEncryptionKey);
    }
    final bytes = _generateDraftEncryptionKey();
    final encoded = base64Url.encode(bytes);
    await _writeSecurely(_keyProfileDraftEncryptionKey, encoded);
    if (_strictReadOverride == null) {
      _cachedDraftEncryptionKey = bytes;
    }
    return bytes;
  }

  Future<String?> _readSecurely(String key) =>
      _strictReadOverride?.call(key) ?? _storage.read(key: key);

  Future<void> _writeSecurely(String key, String value) =>
      _strictWriteOverride?.call(key, value) ??
      _storage.write(key: key, value: value);

  Future<void> _deleteSecurely(String key) async {
    if (_strictWriteOverride != null) {
      await _strictWriteOverride(key, '');
      return;
    }
    await _storage.delete(key: key);
  }

  List<int>? _decodeDraftKey(String? encoded) {
    if (encoded == null || encoded.isEmpty) return null;
    try {
      final bytes = base64Url.decode(encoded);
      return bytes.length == 32 ? bytes : null;
    } catch (_) {
      return null;
    }
  }

  List<int> _generateDraftEncryptionKey() {
    final random = math.Random.secure();
    return List<int>.generate(32, (_) => random.nextInt(256));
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
