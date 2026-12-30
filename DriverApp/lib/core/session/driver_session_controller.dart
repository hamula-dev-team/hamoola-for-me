import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/config/app_api_config.dart';
import 'package:driver_app/core/device/device_info_service.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/session/secure_token_storage.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Account verification lifecycle states for a Driver account.
enum DriverAccountStatus {
  unverified,
  underReview,
  rejected,
  active,
}

/// Centralized 3-state authentication lifecycle keeping GoRouter from discarding active forms.
enum SessionAuthStatus {
  unauthenticated,
  authenticated,
  reauthRequired,
}

/// Exception thrown when an interactive sign-in / re-auth request fails with a server message.
class AuthSubmissionException implements Exception {
  const AuthSubmissionException(this.message, {this.isNetworkError = false});

  final String message;
  final bool isNetworkError;

  @override
  String toString() => message;
}

/// Isolated direct transport used exclusively for /login, /refresh, and /logout
/// without looping back through AuthHttpClient (Queued/Cycle prevention pattern).
abstract interface class IdentityAuthTransport {
  Future<IdentityAuthEnvelope> refreshToken({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  });

  Future<IdentityAuthEnvelope> loginWithPassword({
    required String portalCode,
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  });

  Future<void> logout({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  });
}

/// Production HTTP transport backed by a dedicated plain http.Client (never intercepted).
class HttpIdentityAuthTransport implements IdentityAuthTransport {
  HttpIdentityAuthTransport({
    http.Client? client,
    DeviceInfoService? deviceInfoService,
    Duration timeout = const Duration(seconds: 15),
  }) : this._withFields(
          client: client ?? http.Client(),
          deviceInfoService: deviceInfoService ?? DeviceInfoService.instance,
          timeout: timeout,
        );

  HttpIdentityAuthTransport._withFields({
    required this._client,
    required this._deviceInfoService,
    required this._timeout,
  });

  final http.Client _client;
  final DeviceInfoService _deviceInfoService;
  final Duration _timeout;

  Future<Map<String, String>> _headers(
    String languageCode,
    String? deviceId,
  ) async {
    final normalizedLang = languageCode.trim().toLowerCase() == 'en' ? 'en' : 'ar';
    final deviceMetadata = await _deviceInfoService.getMetadata();
    return <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Accept-Language': normalizedLang,
      ...deviceMetadata.toHeaders(),
      if (deviceId != null && deviceId.isNotEmpty) 'X-Device-Id': deviceId,
    };
  }

  @override
  Future<IdentityAuthEnvelope> refreshToken({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  }) async {
    late http.Response response;
    try {
      final headers = await _headers(languageCode, deviceId);
      response = await _client
          .post(
            AppApiConfig.refreshUri(),
            headers: headers,
            body: jsonEncode(<String, dynamic>{'refreshToken': refreshToken}),
          )
          .timeout(_timeout);
    } on SocketException catch (error) {
      throw TransientNetworkException(error.message);
    } on TimeoutException catch (error) {
      throw TransientNetworkException(error.message ?? 'Refresh timed out');
    } on http.ClientException catch (error) {
      throw TransientNetworkException(error.message);
    }

    if (response.statusCode == HttpStatus.forbidden) {
      throw SecurityBlockException(
        extractApiMessage(response.body) ?? 'Account access blocked',
      );
    }

    if (response.statusCode == HttpStatus.unauthorized) {
      throw RevokeTokenException(
        extractApiMessage(response.body) ?? 'Refresh token rejected',
      );
    }

    if (response.statusCode >= 500) {
      throw TransientNetworkException(
        'Server error during refresh',
        statusCode: response.statusCode,
      );
    }

    final envelope = IdentityAuthEnvelope.tryParseResponseBody(response.body);
    if (response.statusCode < 200 ||
        response.statusCode >= 300 ||
        envelope == null ||
        envelope.refreshToken.isEmpty) {
      throw const RevokeTokenException('Malformed refresh payload');
    }

    return envelope;
  }

  @override
  Future<IdentityAuthEnvelope> loginWithPassword({
    required String portalCode,
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  }) async {
    late http.Response response;
    try {
      final headers = await _headers(languageCode, deviceId);
      response = await _client
          .post(
            AppApiConfig.loginUri(),
            headers: headers,
            body: jsonEncode(<String, dynamic>{
              'portalCode': portalCode,
              'countryCode': countryCode,
              'phoneNumber': phoneNumber,
              'password': password,
            }),
          )
          .timeout(_timeout);
    } on SocketException catch (error) {
      throw AuthSubmissionException(error.message, isNetworkError: true);
    } on TimeoutException catch (error) {
      throw AuthSubmissionException(
        error.message ?? 'Request timed out',
        isNetworkError: true,
      );
    } on http.ClientException catch (error) {
      throw AuthSubmissionException(error.message, isNetworkError: true);
    }

    final envelope = IdentityAuthEnvelope.tryParseResponseBody(response.body);
    if (response.statusCode < 200 ||
        response.statusCode >= 300 ||
        envelope == null) {
      throw AuthSubmissionException(
        extractApiMessage(response.body) ?? 'Authentication failed',
      );
    }

    return envelope;
  }

  @override
  Future<void> logout({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  }) async {
    try {
      final headers = await _headers(languageCode, deviceId);
      await _client
          .post(
            AppApiConfig.logoutUri(),
            headers: headers,
            body: jsonEncode(<String, dynamic>{'refreshToken': refreshToken}),
          )
          .timeout(const Duration(seconds: 6));
    } catch (_) {
      // Non-blocking logout: ignore connectivity failures once local credentials are cleared.
    }
  }
}

/// Holds driver account & resilient 3-state token session across auth and home flows.
class DriverSessionController extends ChangeNotifier
    implements SessionTokenDelegate {
  DriverSessionController({
    SecureTokenStorage? tokenStorage,
    IdentityAuthTransport? transport,
    String Function()? languageCodeProvider,
    DateTime Function()? nowUtc,
    this.enforceAuthRedirect = false,
    SessionAuthStatus initialAuthStatus = SessionAuthStatus.unauthenticated,
  })  : _tokenStorage = tokenStorage ?? SecureTokenStorage(),
        _transport = transport ?? HttpIdentityAuthTransport(),
        _languageCodeProvider = languageCodeProvider ?? (() => 'ar'),
        _nowUtc = nowUtc ?? (() => DateTime.now().toUtc()),
        _authStatus = initialAuthStatus;

  final SecureTokenStorage _tokenStorage;
  final IdentityAuthTransport _transport;
  final String Function() _languageCodeProvider;
  final DateTime Function() _nowUtc;

  /// Enables GoRouter redirect checks (used in live app bootstrap & route guard tests).
  final bool enforceAuthRedirect;

  DriverAccountStatus _accountStatus = DriverAccountStatus.unverified;
  bool _hasVerifiedBefore = false;
  SessionAuthStatus _authStatus;
  String? _driverName;
  String? _countryCode;
  String? _phoneNumber;
  String? _driverType;
  String? _globalStatus;
  String? _rejectionReason;
  String _expiryStatus = 'VALID';
  List<DriverVerificationSectionStatus> _verificationSections = const [];
  String? _deviceId;
  AuthTokenSnapshot? _tokens;
  int _tokenSessionGeneration = 0;
  int _activeWorkScopes = 0;
  bool _hadAuthenticatedSession = false;
  Future<String?>? _inFlightRefresh;
  Future<DriverIdentityUserSnapshot?> Function()? _profileSynchronizer;
  Future<void>? _inFlightProfileSync;

  void setProfileSynchronizer(
    Future<DriverIdentityUserSnapshot?> Function()? synchronizer,
  ) {
    _profileSynchronizer = synchronizer;
  }

  DriverAccountStatus get accountStatus => _accountStatus;
  SessionAuthStatus get authStatus => _authStatus;
  String? get driverName => _driverName;
  String? get countryCode => _countryCode;
  String? get phoneNumber => _phoneNumber;
  String? get driverType => _driverType;
  String? get globalStatus => _globalStatus;
  bool get isPendingDeletion =>
      (_globalStatus ?? '').trim().toUpperCase() == 'PENDING_DELETION';
  bool get isIndependentDriver =>
      (_driverType ?? 'INDEPENDENT').trim().toUpperCase() == 'INDEPENDENT';
  String? get rejectionReason => _rejectionReason;
  String get expiryStatus => _expiryStatus;
  bool get isExpiringSoon => _expiryStatus.toUpperCase() == 'EXPIRING_SOON';
  bool get isExpired => _expiryStatus.toUpperCase() == 'EXPIRED';
  List<DriverVerificationSectionStatus> get verificationSections =>
      _verificationSections;
  DriverVerificationSectionStatus? sectionStatusFor(String sectionType) {
    final upper = sectionType.trim().toUpperCase();
    for (final s in _verificationSections) {
      if (s.sectionType == upper) return s;
    }
    return null;
  }
  List<DriverVerificationSectionStatus> get rejectedVerificationSections =>
      _verificationSections.where((s) => s.isRejected).toList(growable: false);
  bool get isActive => _accountStatus == DriverAccountStatus.active;
  bool get hasVerifiedBefore =>
      _hasVerifiedBefore || _accountStatus == DriverAccountStatus.active;
  bool get hasActiveWork => _activeWorkScopes > 0;
  bool get isRestorableSession =>
      _tokens != null && _tokens!.refreshToken.isNotEmpty;

  String get formattedRegisteredPhone {
    final code = (_countryCode ?? '').trim();
    final number = (_phoneNumber ?? '').trim();
    if (number.isEmpty) return '';
    return code.isEmpty ? number : '$code $number';
  }

  /// Returns the driver's first and last name for greetings and account display.
  String get displayFirstAndLastName {
    final full = (_driverName ?? '').trim();
    if (full.isEmpty) return '';
    final parts =
        full.split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    if (parts.length <= 2) return parts.join(' ');
    return '${parts.first} ${parts.last}';
  }

  /// Returns only the driver's first name for concise welcome alerts.
  String get firstNameForGreeting {
    final display = displayFirstAndLastName;
    if (display.isEmpty) return '';
    return display.split(RegExp(r'\s+')).first;
  }

  @override
  AuthTokenSnapshot? get currentTokens => _tokens;

  @override
  int get tokenSessionGeneration => _tokenSessionGeneration;

  @override
  String? get deviceId => _deviceId;

  /// Restores encrypted tokens on app launch after cleaning any stale iOS Keychain residue.
  Future<void> restoreSession() async {
    await _tokenStorage.ensureCleanInstallOnFirstRun();
    _deviceId = await _tokenStorage.loadOrCreateDeviceId();

    final stored = await _tokenStorage.readSession();
    if (stored == null) return;

    _tokens = AuthTokenSnapshot(
      accessToken: stored.accessToken,
      expiresAt: stored.expiresAt,
      refreshToken: stored.refreshToken,
    );
    _driverName = stored.fullName ?? _driverName;
    _countryCode = stored.countryCode ?? _countryCode;
    _phoneNumber = stored.phoneNumber ?? _phoneNumber;
    if (stored.globalStatus != null && stored.globalStatus!.trim().isNotEmpty) {
      _globalStatus = stored.globalStatus!.trim().toUpperCase();
    }
    _accountStatus = _mapVerificationStatus(stored.verificationStatus);
    if (_accountStatus == DriverAccountStatus.active) {
      _hasVerifiedBefore = true;
    }
    _authStatus = SessionAuthStatus.authenticated;
    _hadAuthenticatedSession = true;
    notifyListeners();

    unawaited(refreshIfExpiringOnResume());
  }

  /// Tracks active user forms or home workspaces so expiry triggers reauthRequired instead of wiping state.
  void setActiveWork(bool active) {
    if (active) {
      _activeWorkScopes++;
    } else if (_activeWorkScopes > 0) {
      _activeWorkScopes--;
    }
  }

  /// Marks driver account creation as complete and starts in [DriverAccountStatus.unverified].
  void completeAccountCreation({String? driverName}) {
    final trimmed = driverName?.trim();
    if (trimmed != null && trimmed.isNotEmpty) {
      _driverName = trimmed;
    }
    _accountStatus = DriverAccountStatus.unverified;
    _authStatus = SessionAuthStatus.authenticated;
    _hadAuthenticatedSession = true;
    notifyListeners();
  }

  void setDriverType(String? driverType) {
    final normalized = driverType?.trim().toUpperCase();
    if (normalized == null || normalized.isEmpty || _driverType == normalized) {
      return;
    }
    _driverType = normalized;
    notifyListeners();
  }

  void setRejectionReason(String? reason) {
    final trimmed = reason?.trim();
    final next = (trimmed == null || trimmed.isEmpty) ? null : trimmed;
    if (_rejectionReason == next) return;
    _rejectionReason = next;
    notifyListeners();
  }

  void setAccountStatus(DriverAccountStatus status) {
    final becameVerified =
        status == DriverAccountStatus.active && !_hasVerifiedBefore;
    if (status == DriverAccountStatus.active) {
      _hasVerifiedBefore = true;
    }
    if (_accountStatus == status && !becameVerified) return;
    _accountStatus = status;
    notifyListeners();
    unawaited(_persistUpdatedStatus(status));
  }

  void markPendingDeletion() {
    if (isPendingDeletion) return;
    _globalStatus = 'PENDING_DELETION';
    notifyListeners();
  }

  void clearPendingDeletion() {
    if (!isPendingDeletion) return;
    _globalStatus = 'ACTIVE';
    notifyListeners();
  }

  static const String _rememberedCountryPrefKey =
      'hamoola_driver_last_country_code';
  static const String _rememberedPhonePrefKey =
      'hamoola_driver_last_phone_number';

  Future<void> saveRememberedPhone({
    required String countryCode,
    required String phoneNumber,
  }) async {
    final trimmedPhone = phoneNumber.trim();
    if (trimmedPhone.isEmpty) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_rememberedCountryPrefKey, countryCode.trim());
      await prefs.setString(_rememberedPhonePrefKey, trimmedPhone);
    } catch (_) {}
  }

  Future<({String countryCode, String phoneNumber})?>
      loadRememberedPhone() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final phone = prefs.getString(_rememberedPhonePrefKey)?.trim() ?? '';
      if (phone.isEmpty) return null;
      final country =
          prefs.getString(_rememberedCountryPrefKey)?.trim() ?? '+967';
      return (
        countryCode: country.isEmpty ? '+967' : country,
        phoneNumber: phone,
      );
    } catch (_) {
      return null;
    }
  }

  Future<void> _persistUpdatedStatus(DriverAccountStatus status) async {
    final tokens = _tokens;
    if (tokens == null) return;
    final stored = await _tokenStorage.readSession();
    if (stored == null) return;
    final statusStr = switch (status) {
      DriverAccountStatus.active => 'VERIFIED',
      DriverAccountStatus.underReview => 'UNDER_REVIEW',
      DriverAccountStatus.rejected => 'REJECTED',
      DriverAccountStatus.unverified => 'UNVERIFIED',
    };
    await _tokenStorage.writeSession(
      StoredAuthSession(
        accessToken: stored.accessToken,
        expiresAt: stored.expiresAt,
        refreshToken: stored.refreshToken,
        refreshExpiresAt: stored.refreshExpiresAt,
        userId: stored.userId,
        portalAccountId: stored.portalAccountId,
        fullName: _driverName ?? stored.fullName,
        countryCode: _countryCode ?? stored.countryCode,
        phoneNumber: _phoneNumber ?? stored.phoneNumber,
        verificationStatus: statusStr,
        globalStatus: _globalStatus ?? stored.globalStatus,
      ),
    );
  }

  Future<void> syncCurrentUserProfile() {
    if (_profileSynchronizer == null ||
        _tokens == null ||
        _authStatus != SessionAuthStatus.authenticated) {
      return Future<void>.value();
    }
    if (_inFlightProfileSync != null) return _inFlightProfileSync!;

    final capturedGeneration = _tokenSessionGeneration;
    late final Future<void> syncFuture;
    syncFuture = () async {
      try {
        final snapshot = await _profileSynchronizer?.call();
        if (snapshot == null ||
            _tokenSessionGeneration != capturedGeneration) {
          return;
        }
        final gStatus = snapshot.globalStatus?.trim().toUpperCase();
        final aStatus = snapshot.accountStatus?.trim().toUpperCase();
        if (gStatus == 'LOCKED' ||
            gStatus == 'BANNED' ||
            gStatus == 'DELETED' ||
            aStatus == 'SUSPENDED' ||
            aStatus == 'REVOKED') {
          await signOut();
          return;
        }
        var changed = false;
        if (snapshot.globalStatus != null &&
            snapshot.globalStatus!.trim().isNotEmpty &&
            snapshot.globalStatus != _globalStatus) {
          _globalStatus = snapshot.globalStatus!.trim().toUpperCase();
          changed = true;
        }
        if (snapshot.fullName != null &&
            snapshot.fullName!.trim().isNotEmpty &&
            snapshot.fullName != _driverName) {
          _driverName = snapshot.fullName!.trim();
          changed = true;
        }
        if (snapshot.countryCode != null &&
            snapshot.countryCode != _countryCode) {
          _countryCode = snapshot.countryCode;
          changed = true;
        }
        if (snapshot.phoneNumber != null &&
            snapshot.phoneNumber != _phoneNumber) {
          _phoneNumber = snapshot.phoneNumber;
          changed = true;
        }
        if (snapshot.driverType != null &&
            snapshot.driverType!.trim().isNotEmpty &&
            snapshot.driverType != _driverType) {
          _driverType = snapshot.driverType!.trim().toUpperCase();
          changed = true;
        } else if (snapshot.accountType == 'DRIVER_INDEPENDENT' &&
            _driverType != 'INDEPENDENT') {
          _driverType = 'INDEPENDENT';
          changed = true;
        } else if (snapshot.accountType == 'DRIVER_FLEET' &&
            _driverType != 'FLEET') {
          _driverType = 'FLEET';
          changed = true;
        }
        if (snapshot.verificationStatus != null) {
          final nextStatus =
              _mapVerificationStatus(snapshot.verificationStatus);
          if (nextStatus == DriverAccountStatus.active && !_hasVerifiedBefore) {
            _hasVerifiedBefore = true;
            changed = true;
          }
          if (nextStatus != _accountStatus) {
            _accountStatus = nextStatus;
            changed = true;
          }
        }
        if (snapshot.isAlreadyVerified == true && !_hasVerifiedBefore) {
          _hasVerifiedBefore = true;
          changed = true;
        }
        if (snapshot.rejectionReason != _rejectionReason) {
          _rejectionReason = snapshot.rejectionReason;
          changed = true;
        } else if (_accountStatus != DriverAccountStatus.rejected &&
            _rejectionReason != null) {
          _rejectionReason = null;
          changed = true;
        }
        if (snapshot.expiryStatus != null &&
            snapshot.expiryStatus!.trim().isNotEmpty) {
          final normalizedExpiry = snapshot.expiryStatus!.trim().toUpperCase();
          if (normalizedExpiry != _expiryStatus) {
            _expiryStatus = normalizedExpiry;
            changed = true;
          }
        }
        if (snapshot.verificationSections != null &&
            !_sectionsEqual(_verificationSections, snapshot.verificationSections!)) {
          _verificationSections = snapshot.verificationSections!;
          changed = true;
        }
        if (changed) {
          notifyListeners();
          await _persistUpdatedStatus(_accountStatus);
        }
      } catch (_) {
        // Best-effort background sync; keep active UI & cached session intact.
      } finally {
        if (identical(_inFlightProfileSync, syncFuture)) {
          _inFlightProfileSync = null;
        }
      }
    }();
    _inFlightProfileSync = syncFuture;
    return syncFuture;
  }

  Future<void> applyAuthenticatedEnvelope(IdentityAuthEnvelope envelope) async {
    _tokenSessionGeneration++;
    _tokens = AuthTokenSnapshot(
      accessToken: envelope.accessToken,
      expiresAt: envelope.expiresAt,
      refreshToken: envelope.refreshToken,
    );
    _driverName = envelope.fullName ?? _driverName;
    _countryCode = envelope.countryCode ?? _countryCode;
    _phoneNumber = envelope.phoneNumber ?? _phoneNumber;
    if (envelope.globalStatus != null &&
        envelope.globalStatus!.trim().isNotEmpty) {
      _globalStatus = envelope.globalStatus!.trim().toUpperCase();
    }
    if (envelope.verificationStatus != null) {
      _accountStatus = _mapVerificationStatus(envelope.verificationStatus);
      if (_accountStatus == DriverAccountStatus.active) {
        _hasVerifiedBefore = true;
      }
    }
    _authStatus = SessionAuthStatus.authenticated;
    _hadAuthenticatedSession = true;

    await _tokenStorage.writeSession(
      StoredAuthSession(
        accessToken: envelope.accessToken,
        expiresAt: envelope.expiresAt,
        refreshToken: envelope.refreshToken,
        refreshExpiresAt: envelope.refreshExpiresAt,
        userId: envelope.userId,
        portalAccountId: envelope.portalAccountId,
        fullName: _driverName,
        countryCode: _countryCode,
        phoneNumber: _phoneNumber,
        globalStatus: _globalStatus,
        verificationStatus: envelope.verificationStatus,
      ),
    );
    if ((_countryCode ?? '').isNotEmpty && (_phoneNumber ?? '').isNotEmpty) {
      await saveRememberedPhone(
        countryCode: _countryCode!,
        phoneNumber: _phoneNumber!,
      );
    }
    notifyListeners();
  }

  /// Deduplicates concurrent token refreshes into a single network round-trip.
  @override
  Future<String?> refreshAccessTokenSingleFlight({String? failedWithToken}) {
    final existingTokens = _tokens;
    if (existingTokens != null &&
        failedWithToken != null &&
        existingTokens.accessToken != failedWithToken &&
        existingTokens.accessToken.isNotEmpty) {
      return Future<String?>.value(existingTokens.accessToken);
    }

    if (_inFlightRefresh != null) {
      return _inFlightRefresh!;
    }

    final refreshToken = existingTokens?.refreshToken ?? '';
    if (refreshToken.isEmpty) {
      handleTerminalUnauthorized();
      return Future<String?>.value(null);
    }

    final capturedGeneration = _tokenSessionGeneration;
    late final Future<String?> sharedFuture;
    sharedFuture = () async {
      try {
        final envelope = await _transport.refreshToken(
          refreshToken: refreshToken,
          languageCode: _languageCodeProvider(),
          deviceId: _deviceId,
        );

        // Discard late response if user signed out/in while refresh was in flight.
        if (_tokenSessionGeneration != capturedGeneration) {
          return _tokens?.accessToken;
        }

        _tokens = AuthTokenSnapshot(
          accessToken: envelope.accessToken,
          expiresAt: envelope.expiresAt,
          refreshToken: envelope.refreshToken,
        );
        _driverName = envelope.fullName ?? _driverName;
        _countryCode = envelope.countryCode ?? _countryCode;
        _phoneNumber = envelope.phoneNumber ?? _phoneNumber;
        if (envelope.globalStatus != null &&
            envelope.globalStatus!.trim().isNotEmpty) {
          _globalStatus = envelope.globalStatus!.trim().toUpperCase();
        }
        if (envelope.verificationStatus != null) {
          _accountStatus = _mapVerificationStatus(envelope.verificationStatus);
          if (_accountStatus == DriverAccountStatus.active) {
            _hasVerifiedBefore = true;
          }
        }
        _authStatus = SessionAuthStatus.authenticated;

        await _tokenStorage.writeSession(
          StoredAuthSession(
            accessToken: envelope.accessToken,
            expiresAt: envelope.expiresAt,
            refreshToken: envelope.refreshToken,
            refreshExpiresAt: envelope.refreshExpiresAt,
            userId: envelope.userId,
            portalAccountId: envelope.portalAccountId,
            fullName: _driverName,
            countryCode: _countryCode,
            phoneNumber: _phoneNumber,
            globalStatus: _globalStatus,
            verificationStatus: envelope.verificationStatus,
          ),
        );
        notifyListeners();
        return envelope.accessToken;
      } on SecurityBlockException {
        if (_tokenSessionGeneration == capturedGeneration) {
          resetSession();
        }
        rethrow;
      } on RevokeTokenException {
        if (_tokenSessionGeneration == capturedGeneration) {
          handleTerminalUnauthorized();
        }
        rethrow;
      } finally {
        if (identical(_inFlightRefresh, sharedFuture)) {
          _inFlightRefresh = null;
        }
      }
    }();

    _inFlightRefresh = sharedFuture;
    return sharedFuture;
  }

  /// Refreshes silently upon AppLifecycleState.resumed if access token is expired or within 60s.
  Future<void> refreshIfExpiringOnResume() async {
    final snapshot = _tokens;
    if (snapshot == null || snapshot.refreshToken.isEmpty) return;
    if (_authStatus != SessionAuthStatus.authenticated) return;

    final remaining = snapshot.expiresAt.difference(_nowUtc());
    if (remaining <= const Duration(seconds: 60)) {
      try {
        await refreshAccessTokenSingleFlight(
          failedWithToken: snapshot.accessToken,
        );
      } on RevokeTokenException {
        // State already transitioned by refreshAccessTokenSingleFlight.
      } on TransientNetworkException {
        // Keep user signed in when offline on resume.
      }
    }
  }

  @override
  void handleTerminalUnauthorized() {
    _tokens = null;
    unawaited(_tokenStorage.clearSession());
    final nextState = (_activeWorkScopes > 0 || _hadAuthenticatedSession)
        ? SessionAuthStatus.reauthRequired
        : SessionAuthStatus.unauthenticated;
    if (_authStatus != nextState) {
      _authStatus = nextState;
      notifyListeners();
    }
  }

  /// Re-authenticates in place from SessionExpiredReauthSheet without closing open forms.
  Future<void> reauthenticateWithPassword({
    required String password,
    String? countryCodeOverride,
    String? phoneNumberOverride,
  }) async {
    final code = (countryCodeOverride ?? _countryCode ?? '+967').trim();
    final phone = (phoneNumberOverride ?? _phoneNumber ?? '').trim();
    final envelope = await _transport.loginWithPassword(
      portalCode: AppApiConfig.portalCode,
      countryCode: code,
      phoneNumber: phone,
      password: password,
      languageCode: _languageCodeProvider(),
      deviceId: _deviceId,
    );
    await applyAuthenticatedEnvelope(envelope);
  }

  /// Non-blocking sign-out: clears local tokens immediately and revokes refresh token in background.
  Future<void> signOut() async {
    final pendingRefreshToken = _tokens?.refreshToken;
    final currentLang = _languageCodeProvider();
    final currentDevice = _deviceId;

    resetSession();
    unawaited(_tokenStorage.clearSession());
    unawaited(
      SharedPreferences.getInstance().then((prefs) async {
        await prefs.remove('hamoola_driver_pending_photo_slot');
        await prefs.remove('hamoola_driver_pending_verify_step');
        await prefs.remove('hamoola_driver_pending_verify_draft');
      }),
    );

    if (pendingRefreshToken != null && pendingRefreshToken.isNotEmpty) {
      unawaited(
        _transport.logout(
          refreshToken: pendingRefreshToken,
          languageCode: currentLang,
          deviceId: currentDevice,
        ),
      );
    }
  }

  void resetSession() {
    _tokenSessionGeneration++;
    _inFlightRefresh = null;
    _inFlightProfileSync = null;
    _tokens = null;
    _activeWorkScopes = 0;
    _hadAuthenticatedSession = false;
    _accountStatus = DriverAccountStatus.unverified;
    _hasVerifiedBefore = false;
    _authStatus = SessionAuthStatus.unauthenticated;
    _globalStatus = null;
    _rejectionReason = null;
    _expiryStatus = 'VALID';
    _verificationSections = const [];
    _driverName = null;
    _driverType = null;
    _countryCode = null;
    _phoneNumber = null;
    notifyListeners();
  }

  static bool _sectionsEqual(
    List<DriverVerificationSectionStatus> a,
    List<DriverVerificationSectionStatus> b,
  ) {
    if (a.length != b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i].sectionType != b[i].sectionType ||
          a[i].status != b[i].status ||
          a[i].rejectType != b[i].rejectType ||
          a[i].expiryStatus != b[i].expiryStatus ||
          a[i].canUpdate != b[i].canUpdate ||
          a[i].rejectionReason != b[i].rejectionReason ||
          a[i].reviewedAt != b[i].reviewedAt ||
          a[i].canEdit != b[i].canEdit) {
        return false;
      }
    }
    return true;
  }

  static DriverAccountStatus _mapVerificationStatus(String? raw) {
    return switch ((raw ?? '').trim().toUpperCase()) {
      'VERIFIED' || 'APPROVED' => DriverAccountStatus.active,
      'UNDER_REVIEW' || 'SUBMITTED' => DriverAccountStatus.underReview,
      'REJECTED' => DriverAccountStatus.rejected,
      _ => DriverAccountStatus.unverified,
    };
  }
}
