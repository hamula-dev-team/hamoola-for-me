import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/config/app_api_config.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/session/secure_token_storage.dart';

/// Account verification lifecycle states for a Driver account.
enum DriverAccountStatus {
  unverified,
  underReview,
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
    Duration timeout = const Duration(seconds: 15),
  }) : this._withFields(
          client: client ?? http.Client(),
          timeout: timeout,
        );

  HttpIdentityAuthTransport._withFields({
    required this._client,
    required this._timeout,
  });

  final http.Client _client;
  final Duration _timeout;

  Map<String, String> _headers(String languageCode, String? deviceId) {
    final normalizedLang = languageCode.trim().toLowerCase() == 'en' ? 'en' : 'ar';
    return <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Accept-Language': normalizedLang,
      'X-Client-Platform': AppApiConfig.clientPlatformHeaderValue,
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
      response = await _client
          .post(
            AppApiConfig.refreshUri(),
            headers: _headers(languageCode, deviceId),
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

    if (response.statusCode == HttpStatus.unauthorized ||
        response.statusCode == HttpStatus.forbidden) {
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
      response = await _client
          .post(
            AppApiConfig.loginUri(),
            headers: _headers(languageCode, deviceId),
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
      await _client
          .post(
            AppApiConfig.logoutUri(),
            headers: _headers(languageCode, deviceId),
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
  SessionAuthStatus _authStatus;
  String? _driverName;
  String? _countryCode;
  String? _phoneNumber;
  String? _deviceId;
  AuthTokenSnapshot? _tokens;
  int _tokenSessionGeneration = 0;
  int _activeWorkScopes = 0;
  bool _hadAuthenticatedSession = false;
  Future<String?>? _inFlightRefresh;

  DriverAccountStatus get accountStatus => _accountStatus;
  SessionAuthStatus get authStatus => _authStatus;
  String? get driverName => _driverName;
  String? get countryCode => _countryCode;
  String? get phoneNumber => _phoneNumber;
  bool get isActive => _accountStatus == DriverAccountStatus.active;
  bool get hasActiveWork => _activeWorkScopes > 0;
  bool get isRestorableSession =>
      _tokens != null && _tokens!.refreshToken.isNotEmpty;

  String get formattedRegisteredPhone {
    final code = (_countryCode ?? '').trim();
    final number = (_phoneNumber ?? '').trim();
    if (number.isEmpty) return '';
    return code.isEmpty ? number : '$code $number';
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
    _accountStatus = _mapVerificationStatus(stored.verificationStatus);
    _authStatus = SessionAuthStatus.authenticated;
    _hadAuthenticatedSession = true;
    notifyListeners();

    await refreshIfExpiringOnResume();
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

  void setAccountStatus(DriverAccountStatus status) {
    if (_accountStatus == status) return;
    _accountStatus = status;
    notifyListeners();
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
    if (envelope.verificationStatus != null) {
      _accountStatus = _mapVerificationStatus(envelope.verificationStatus);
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
        verificationStatus: envelope.verificationStatus,
      ),
    );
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
        if (envelope.verificationStatus != null) {
          _accountStatus = _mapVerificationStatus(envelope.verificationStatus);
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
            verificationStatus: envelope.verificationStatus,
          ),
        );
        notifyListeners();
        return envelope.accessToken;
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
    _tokens = null;
    _activeWorkScopes = 0;
    _hadAuthenticatedSession = false;
    _accountStatus = DriverAccountStatus.unverified;
    _authStatus = SessionAuthStatus.unauthenticated;
    _driverName = null;
    notifyListeners();
  }

  static DriverAccountStatus _mapVerificationStatus(String? raw) {
    return switch ((raw ?? '').trim().toUpperCase()) {
      'VERIFIED' || 'APPROVED' => DriverAccountStatus.active,
      'UNDER_REVIEW' || 'SUBMITTED' => DriverAccountStatus.underReview,
      _ => DriverAccountStatus.unverified,
    };
  }
}
