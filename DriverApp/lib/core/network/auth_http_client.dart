import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import 'package:driver_app/core/config/app_api_config.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';

/// Exception indicating the server explicitly rejected the refresh/access credentials (401).
class RevokeTokenException implements Exception {
  const RevokeTokenException([this.message = 'Refresh token revoked or invalid.']);
  final String message;

  @override
  String toString() => 'RevokeTokenException: $message';
}

/// Exception indicating the user/account is security-blocked (403: locked, banned, suspended, revoked, deleted).
class SecurityBlockException extends RevokeTokenException {
  const SecurityBlockException([super.message = 'Account access blocked.']);

  @override
  String toString() => 'SecurityBlockException: $message';
}

/// Exception indicating a transient network, timeout, or gateway unavailability (never clears session).
class TransientNetworkException implements Exception {
  const TransientNetworkException(this.message, {this.statusCode});
  final String message;
  final int? statusCode;

  @override
  String toString() => 'TransientNetworkException($statusCode): $message';
}

/// Lightweight token snapshot exposed to AuthHttpClient without tight UI coupling.
class AuthTokenSnapshot {
  const AuthTokenSnapshot({
    required this.accessToken,
    required this.expiresAt,
    required this.refreshToken,
  });

  final String accessToken;
  final DateTime expiresAt;
  final String refreshToken;
}

/// Factory returning a fresh MultipartRequest on every attempt (required when retrying after 401).
typedef MultipartRequestFactory = FutureOr<http.MultipartRequest> Function();

/// Adapter connecting AuthHttpClient to the active session state (Single-Flight + generation guard).
abstract interface class SessionTokenDelegate {
  AuthTokenSnapshot? get currentTokens;
  int get tokenSessionGeneration;
  String? get deviceId;
  Future<String?> refreshAccessTokenSingleFlight({String? failedWithToken});
  void handleTerminalUnauthorized();
}

/// Serializes HTTP requests cleanly while supporting Single-Flight 401 refresh,
/// Accept-Language / mobile headers, proactive < 60s renewal, and Multipart retries.
class AuthHttpClient extends http.BaseClient {
  AuthHttpClient({
    required SessionTokenDelegate tokenDelegate,
    required String Function() languageCodeProvider,
    http.Client? innerClient,
    Duration requestTimeout = const Duration(seconds: 20),
    DateTime Function()? nowUtc,
  })  : this._withFields(
          tokenDelegate: tokenDelegate,
          languageCodeProvider: languageCodeProvider,
          innerClient: innerClient ?? http.Client(),
          requestTimeout: requestTimeout,
          nowUtc: nowUtc ?? (() => DateTime.now().toUtc()),
        );

  AuthHttpClient._withFields({
    required this._tokenDelegate,
    required this._languageCodeProvider,
    required this._innerClient,
    required this._requestTimeout,
    required this._nowUtc,
  });

  static const Duration proactiveRefreshThreshold = Duration(seconds: 60);

  final SessionTokenDelegate _tokenDelegate;
  final String Function() _languageCodeProvider;
  final http.Client _innerClient;
  final Duration _requestTimeout;
  final DateTime Function() _nowUtc;

  /// Sends a standard request (GET/POST/PUT/DELETE with buffered body), handling 401 Single-Flight retry.
  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    return _sendWithRetry(
      buildRequest: () => _cloneRequest(request),
    );
  }

  /// Sends a Multipart upload cleanly with proactive refresh and fresh-file rebuild on 401 retry.
  Future<http.StreamedResponse> sendMultipart(
    MultipartRequestFactory requestFactory,
  ) async {
    return _sendWithRetry(
      buildRequest: () async => await requestFactory(),
    );
  }

  /// Fetches protected binary content (e.g. verification document stream) with auth headers.
  Future<http.Response> getBytes(Uri url) => get(url);

  Future<http.StreamedResponse> _sendWithRetry({
    required Future<http.BaseRequest> Function() buildRequest,
  }) async {
    await _ensureFreshTokenIfExpiring();

    final attemptRequest = await buildRequest();
    final sentTokens = _tokenDelegate.currentTokens;
    final sentGeneration = _tokenDelegate.tokenSessionGeneration;
    _attachStandardHeaders(attemptRequest, sentTokens?.accessToken);

    final response = await _sendSafely(attemptRequest);
    if (response.statusCode != HttpStatus.unauthorized) {
      return response;
    }

    // Drain failed response stream before retrying.
    await response.stream.drain<void>();

    if (sentTokens == null || sentTokens.refreshToken.isEmpty) {
      if (_tokenDelegate.tokenSessionGeneration == sentGeneration) {
        _tokenDelegate.handleTerminalUnauthorized();
      }
      return response;
    }

    try {
      final refreshedToken =
          await _tokenDelegate.refreshAccessTokenSingleFlight(
        failedWithToken: sentTokens.accessToken,
      );
      if (refreshedToken == null ||
          refreshedToken.isEmpty ||
          _tokenDelegate.tokenSessionGeneration != sentGeneration &&
              _tokenDelegate.currentTokens == null) {
        return response;
      }

      final retryRequest = await buildRequest();
      _attachStandardHeaders(retryRequest, refreshedToken);
      return await _sendSafely(retryRequest);
    } on SecurityBlockException {
      return response;
    } on RevokeTokenException {
      if (_tokenDelegate.tokenSessionGeneration == sentGeneration) {
        _tokenDelegate.handleTerminalUnauthorized();
      }
      return response;
    }
  }

  Future<void> _ensureFreshTokenIfExpiring() async {
    final snapshot = _tokenDelegate.currentTokens;
    if (snapshot == null || snapshot.refreshToken.isEmpty) return;

    final remaining = snapshot.expiresAt.difference(_nowUtc());
    if (remaining <= proactiveRefreshThreshold) {
      try {
        await _tokenDelegate.refreshAccessTokenSingleFlight(
          failedWithToken: snapshot.accessToken,
        );
      } on SecurityBlockException {
        // Security block transition already cleared session.
      } on RevokeTokenException {
        _tokenDelegate.handleTerminalUnauthorized();
      } on TransientNetworkException {
        // Offline or temporary outage: let the request run/fail without logging out.
      }
    }
  }

  Future<http.StreamedResponse> _sendSafely(http.BaseRequest request) async {
    try {
      return await _innerClient.send(request).timeout(_requestTimeout);
    } on SocketException catch (error) {
      throw TransientNetworkException(error.message);
    } on TimeoutException catch (error) {
      throw TransientNetworkException(error.message ?? 'Request timed out');
    } on http.ClientException catch (error) {
      throw TransientNetworkException(error.message);
    }
  }

  void _attachStandardHeaders(http.BaseRequest request, String? accessToken) {
    final lang = _languageCodeProvider().trim().toLowerCase();
    request.headers['Accept-Language'] = lang == 'en' ? 'en' : 'ar';
    request.headers['X-Client-Platform'] =
        AppApiConfig.clientPlatformHeaderValue;
    final deviceId = _tokenDelegate.deviceId;
    if (deviceId != null && deviceId.isNotEmpty) {
      request.headers['X-Device-Id'] = deviceId;
    }
    if (accessToken != null && accessToken.isNotEmpty) {
      request.headers['Authorization'] = 'Bearer $accessToken';
    }
  }

  Future<http.BaseRequest> _cloneRequest(http.BaseRequest original) async {
    if (original is http.Request) {
      final copy = http.Request(original.method, original.url)
        ..followRedirects = original.followRedirects
        ..maxRedirects = original.maxRedirects
        ..persistentConnection = original.persistentConnection
        ..headers.addAll(original.headers)
        ..encoding = original.encoding
        ..bodyBytes = original.bodyBytes;
      return copy;
    }

    final bytes = await original.finalize().toBytes();
    final copy = http.Request(original.method, original.url)
      ..followRedirects = original.followRedirects
      ..maxRedirects = original.maxRedirects
      ..persistentConnection = original.persistentConnection
      ..headers.addAll(original.headers)
      ..bodyBytes = bytes;
    return copy;
  }

  @override
  void close() {
    _innerClient.close();
    super.close();
  }
}

/// Pure JSON payload parser helper for Identity /login and /refresh envelopes.
/// Snapshot of authenticated driver identity returned by GET /api/v1/identity/auth/me.
class DriverIdentityUserSnapshot {
  const DriverIdentityUserSnapshot({
    this.userId,
    this.portalAccountId,
    this.fullName,
    this.countryCode,
    this.phoneNumber,
    this.accountType,
    this.verificationStatus,
    this.accountStatus,
    this.globalStatus,
    this.rejectionReason,
    this.driverType,
    this.isAlreadyVerified,
    this.expiryStatus,
    this.verificationSections,
  });

  final String? userId;
  final String? portalAccountId;
  final String? fullName;
  final String? countryCode;
  final String? phoneNumber;
  final String? accountType;
  final String? verificationStatus;
  final String? accountStatus;
  final String? globalStatus;
  final String? rejectionReason;
  final String? driverType;
  final bool? isAlreadyVerified;
  final String? expiryStatus;
  final List<DriverVerificationSectionStatus>? verificationSections;

  DriverIdentityUserSnapshot copyWith({
    String? rejectionReason,
    String? driverType,
    bool? isAlreadyVerified,
    String? expiryStatus,
    List<DriverVerificationSectionStatus>? verificationSections,
  }) {
    return DriverIdentityUserSnapshot(
      userId: userId,
      portalAccountId: portalAccountId,
      fullName: fullName,
      countryCode: countryCode,
      phoneNumber: phoneNumber,
      accountType: accountType,
      verificationStatus: verificationStatus,
      accountStatus: accountStatus,
      globalStatus: globalStatus,
      rejectionReason: rejectionReason ?? this.rejectionReason,
      driverType: driverType ?? this.driverType,
      isAlreadyVerified: isAlreadyVerified ?? this.isAlreadyVerified,
      expiryStatus: expiryStatus ?? this.expiryStatus,
      verificationSections: verificationSections ?? this.verificationSections,
    );
  }

  static DriverIdentityUserSnapshot? tryParseResponseBody(String body) {
    if (body.trim().isEmpty) return null;
    try {
      final decoded = jsonDecode(body);
      if (decoded is! Map<String, dynamic> || decoded['success'] == false) {
        return null;
      }
      final data = decoded['data'];
      if (data is! Map<String, dynamic>) return null;
      return DriverIdentityUserSnapshot(
        userId: data['userId']?.toString(),
        portalAccountId: data['portalAccountId']?.toString(),
        fullName: data['fullName'] as String?,
        countryCode: data['countryCode'] as String?,
        phoneNumber: data['phoneNumber'] as String?,
        accountType: data['accountType'] as String?,
        verificationStatus: data['verificationStatus'] as String?,
        accountStatus: data['accountStatus'] as String?,
        globalStatus: data['globalStatus'] as String?,
      );
    } catch (_) {
      return null;
    }
  }
}

/// Authenticated token and user metadata payload returned by /login and /refresh.
class IdentityAuthEnvelope {
  const IdentityAuthEnvelope({
    required this.accessToken,
    required this.expiresAt,
    required this.refreshToken,
    this.refreshExpiresAt,
    this.userId,
    this.portalAccountId,
    this.fullName,
    this.countryCode,
    this.phoneNumber,
    this.accountType,
    this.verificationStatus,
    this.globalStatus,
  });

  final String accessToken;
  final DateTime expiresAt;
  final String refreshToken;
  final DateTime? refreshExpiresAt;
  final String? userId;
  final String? portalAccountId;
  final String? fullName;
  final String? countryCode;
  final String? phoneNumber;
  final String? accountType;
  final String? verificationStatus;
  final String? globalStatus;

  static IdentityAuthEnvelope? tryParseResponseBody(String body) {
    if (body.trim().isEmpty) return null;
    try {
      final json = jsonDecode(body);
      if (json is! Map<String, dynamic>) return null;
      final success = json['success'] as bool?;
      if (success == false) return null;
      final data = json['data'];
      if (data is! Map<String, dynamic>) return null;

      final accessToken = data['accessToken'] as String?;
      final expiresRaw = data['expiresAt'] as String?;
      final refreshToken = data['refreshToken'] as String? ?? '';
      if (accessToken == null || accessToken.isEmpty || expiresRaw == null) {
        return null;
      }

      final expiresAt = DateTime.tryParse(expiresRaw)?.toUtc();
      if (expiresAt == null) return null;
      final refreshExpiresRaw = data['refreshExpiresAt'] as String?;
      final user = data['user'] as Map<String, dynamic>?;

      return IdentityAuthEnvelope(
        accessToken: accessToken,
        expiresAt: expiresAt,
        refreshToken: refreshToken,
        refreshExpiresAt: refreshExpiresRaw != null
            ? DateTime.tryParse(refreshExpiresRaw)?.toUtc()
            : null,
        userId: user?['userId']?.toString(),
        portalAccountId: user?['portalAccountId']?.toString(),
        fullName: user?['fullName'] as String?,
        countryCode: user?['countryCode'] as String?,
        phoneNumber: user?['phoneNumber'] as String?,
        accountType: user?['accountType'] as String?,
        verificationStatus: user?['verificationStatus'] as String?,
        globalStatus: user?['globalStatus'] as String?,
      );
    } catch (_) {
      return null;
    }
  }
}

String? extractApiMessage(String body) {
  if (body.trim().isEmpty) return null;
  try {
    final decoded = jsonDecode(body);
    if (decoded is Map<String, dynamic>) {
      final message = decoded['message'];
      if (message is String && message.trim().isNotEmpty) {
        return message.trim();
      }
    }
  } catch (_) {}
  return null;
}
