import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import 'package:shipper_app/core/config/app_api_config.dart';
import 'package:shipper_app/core/device/device_info_service.dart';

/// Exception indicating the server explicitly rejected the refresh/access credentials (401).
class RevokeTokenException implements Exception {
  const RevokeTokenException([this.message = 'Refresh token revoked or invalid.']);
  final String message;

  @override
  String toString() => 'RevokeTokenException: $message';
}

/// Exception indicating the user/account is security-blocked (403: locked, banned, suspended, revoked, deleted).
class SecurityBlockException extends RevokeTokenException {
  const SecurityBlockException(
    super.message, {
    required this.reason,
    this.minutes = 0,
  });

  final String reason;
  final int minutes;

  @override
  String toString() => 'SecurityBlockException($reason, minutes: $minutes): $message';
}

/// Exception indicating the session requires interactive re-authentication (401/403 device untrusted).
class SessionReauthRequiredException extends RevokeTokenException {
  const SessionReauthRequiredException([
    super.message = 'Session re-authentication required.',
    this.requiresDeviceOtp = false,
  ]);

  final bool requiresDeviceOtp;

  @override
  String toString() =>
      'SessionReauthRequiredException(requiresDeviceOtp: $requiresDeviceOtp): $message';
}

/// Maps backend Identity error codes to `/security-block` route reasons.
String mapSecurityBlockReasonFromCode(String? code) {
  final normalized = (code ?? '').trim().toUpperCase();
  if (normalized.contains('ACCOUNTLOCKED') ||
      normalized.contains('ACCOUNT_LOCKED')) {
    return 'locked';
  }
  if (normalized.contains('ACCOUNTBANNED') ||
      normalized.contains('ACCOUNT_BANNED')) {
    return 'banned';
  }
  if (normalized.contains('ACCOUNTSUSPENDED') ||
      normalized.contains('ACCOUNT_SUSPENDED') ||
      normalized.contains('PORTAL_SUSPENDED') ||
      normalized.contains('PORTALSUSPENDED')) {
    return 'suspended';
  }
  if (normalized.contains('REVOKED')) return 'revoked';
  if (normalized.contains('ACCOUNTDELETED') ||
      normalized.contains('ACCOUNT_DELETED')) {
    return 'deleted';
  }
  return 'suspended';
}

/// Returns true when a 403 error code represents an account/portal security block.
bool isSecurityBlockErrorCode(String? code) {
  final normalized = (code ?? '').trim().toUpperCase();
  if (normalized.isEmpty) return false;
  return normalized.contains('ACCOUNT_LOCKED') ||
      normalized.contains('ACCOUNTLOCKED') ||
      normalized.contains('ACCOUNT_BANNED') ||
      normalized.contains('ACCOUNTBANNED') ||
      normalized.contains('ACCOUNT_SUSPENDED') ||
      normalized.contains('ACCOUNTSUSPENDED') ||
      normalized.contains('PORTAL_SUSPENDED') ||
      normalized.contains('PORTALSUSPENDED') ||
      normalized.contains('ACCOUNT_DELETED') ||
      normalized.contains('ACCOUNTDELETED') ||
      normalized.contains('ACCOUNT_REVOKED') ||
      normalized.contains('ACCOUNTREVOKED');
}

/// Returns true when a 403 error code indicates the current device is untrusted/revoked.
bool isDeviceUntrustedErrorCode(String? code) {
  final normalized = (code ?? '').trim().toUpperCase();
  if (normalized.isEmpty) return false;
  return normalized.contains('DEVICE_UNTRUSTED') ||
      normalized.contains('DEVICEUNTRUSTED') ||
      normalized.contains('DEVICE_REVOKED') ||
      normalized.contains('DEVICEREVOKED');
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
  bool get isReauthRequired;
  Future<String?> refreshAccessTokenSingleFlight({String? failedWithToken});
  void handleTerminalUnauthorized({bool requiresDeviceOtp = false});
  Future<bool> waitForReauthResolution();
  Future<void> handleSecurityBlockFromCode(String? code, {int minutes = 0});
}

/// Per-attempt HTTP timeout decorator so queued requests waiting on interactive
/// re-authentication (`SessionExpiredReauthSheet`) never time out.
class TimeoutClient extends http.BaseClient {
  TimeoutClient({
    http.Client? inner,
    this.timeout = const Duration(seconds: 20),
  }) : _inner = inner ?? http.Client();

  final http.Client _inner;
  final Duration timeout;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    try {
      return await _inner.send(request).timeout(timeout);
    } on SocketException catch (error) {
      throw TransientNetworkException(error.message);
    } on TimeoutException catch (error) {
      throw TransientNetworkException(error.message ?? 'Request timed out');
    } on http.RequestAbortedException {
      rethrow;
    } on http.ClientException catch (error) {
      throw TransientNetworkException(error.message);
    }
  }

  @override
  void close() {
    _inner.close();
    super.close();
  }
}

/// Serializes HTTP requests cleanly while supporting Single-Flight 401 refresh,
/// Accept-Language / mobile headers, proactive < 60s renewal, and Multipart retries.
class AuthHttpClient extends http.BaseClient {
  AuthHttpClient({
    required SessionTokenDelegate tokenDelegate,
    required String Function() languageCodeProvider,
    DeviceInfoService? deviceInfoService,
    http.Client? innerClient,
    Duration requestTimeout = const Duration(seconds: 20),
    DateTime Function()? nowUtc,
  }) : this._withFields(
          tokenDelegate: tokenDelegate,
          languageCodeProvider: languageCodeProvider,
          deviceInfoService: deviceInfoService,
          innerClient: innerClient is TimeoutClient
              ? innerClient
              : TimeoutClient(
                  inner: innerClient ?? http.Client(),
                  timeout: requestTimeout,
                ),
          nowUtc: nowUtc ?? (() => DateTime.now().toUtc()),
        );

  AuthHttpClient._withFields({
    required this._tokenDelegate,
    required this._languageCodeProvider,
    required this._deviceInfoService,
    required this._innerClient,
    required this._nowUtc,
  });

  static const Duration proactiveRefreshThreshold = Duration(seconds: 60);

  final SessionTokenDelegate _tokenDelegate;
  final String Function() _languageCodeProvider;
  final DeviceInfoService? _deviceInfoService;
  final TimeoutClient _innerClient;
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

  Future<http.StreamedResponse> _sendWithRetry({
    required Future<http.BaseRequest> Function() buildRequest,
  }) async {
    final deviceInfo = _deviceInfoService;
    if (deviceInfo != null && !deviceInfo.isResolved) {
      await deviceInfo.resolve();
    }
    await _ensureFreshTokenIfExpiring();

    final attemptRequest = await buildRequest();
    final sentTokens = _tokenDelegate.currentTokens;
    final sentGeneration = _tokenDelegate.tokenSessionGeneration;
    _attachStandardHeaders(attemptRequest, sentTokens?.accessToken);

    final response = await _sendSafely(attemptRequest);
    if (response.statusCode == HttpStatus.forbidden) {
      return _handleForbiddenResponse(
        response: response,
        buildRequest: buildRequest,
        sentGeneration: sentGeneration,
      );
    }
    if (response.statusCode != HttpStatus.unauthorized) {
      return response;
    }

    final bodyBytes = await response.stream.toBytes();
    final body = utf8.decode(bodyBytes, allowMalformed: true);
    final errorCode = extractApiErrorCode(body)?.trim().toUpperCase();

    if (errorCode == 'SESSION_REVOKED' || errorCode == 'TOKEN_REVOKED') {
      if (_tokenDelegate.tokenSessionGeneration == sentGeneration) {
        _tokenDelegate.handleTerminalUnauthorized();
      }
      return _awaitReauthAndRetry(buildRequest: buildRequest);
    }

    if (sentTokens == null || sentTokens.refreshToken.isEmpty) {
      if (_tokenDelegate.tokenSessionGeneration == sentGeneration) {
        _tokenDelegate.handleTerminalUnauthorized();
      }
      return _awaitReauthAndRetry(buildRequest: buildRequest);
    }

    try {
      final refreshedToken =
          await _tokenDelegate.refreshAccessTokenSingleFlight(
        failedWithToken: sentTokens.accessToken,
      );
      if (refreshedToken == null ||
          refreshedToken.isEmpty ||
          (_tokenDelegate.tokenSessionGeneration != sentGeneration &&
              _tokenDelegate.currentTokens == null)) {
        return await _awaitReauthAndRetry(buildRequest: buildRequest);
      }

      final retryRequest = await buildRequest();
      _attachStandardHeaders(retryRequest, refreshedToken);
      final retryResponse = await _sendSafely(retryRequest);
      if (retryResponse.statusCode == HttpStatus.forbidden) {
        return await _handleForbiddenResponse(
          response: retryResponse,
          buildRequest: buildRequest,
          sentGeneration: _tokenDelegate.tokenSessionGeneration,
        );
      }
      if (retryResponse.statusCode == HttpStatus.unauthorized) {
        await retryResponse.stream.drain<void>();
        _tokenDelegate.handleTerminalUnauthorized();
        return await _awaitReauthAndRetry(buildRequest: buildRequest);
      }
      return retryResponse;
    } on SecurityBlockException {
      return _cloneStreamedResponse(response, bodyBytes);
    } on RevokeTokenException {
      if (_tokenDelegate.tokenSessionGeneration == sentGeneration) {
        _tokenDelegate.handleTerminalUnauthorized();
      }
      return _awaitReauthAndRetry(buildRequest: buildRequest);
    }
  }

  Future<http.StreamedResponse> _handleForbiddenResponse({
    required http.StreamedResponse response,
    required Future<http.BaseRequest> Function() buildRequest,
    required int sentGeneration,
  }) async {
    final bodyBytes = await response.stream.toBytes();
    final body = utf8.decode(bodyBytes, allowMalformed: true);
    final code = extractApiErrorCode(body);

    if (isDeviceUntrustedErrorCode(code)) {
      if (_tokenDelegate.tokenSessionGeneration == sentGeneration) {
        _tokenDelegate.handleTerminalUnauthorized(requiresDeviceOtp: true);
      }
      return _awaitReauthAndRetry(
        buildRequest: buildRequest,
        requiresDeviceOtp: true,
      );
    }

    if (isSecurityBlockErrorCode(code)) {
      final msg = extractApiMessage(body) ?? '';
      final match = RegExp(r'(\d+)').firstMatch(msg);
      final minutes = match != null ? int.tryParse(match.group(1) ?? '') ?? 0 : 0;
      await _tokenDelegate.handleSecurityBlockFromCode(code, minutes: minutes);
      return _cloneStreamedResponse(response, bodyBytes);
    }

    return _cloneStreamedResponse(response, bodyBytes);
  }

  Future<http.StreamedResponse> _awaitReauthAndRetry({
    required Future<http.BaseRequest> Function() buildRequest,
    bool requiresDeviceOtp = false,
  }) async {
    if (_tokenDelegate.isReauthRequired) {
      final recovered = await _tokenDelegate.waitForReauthResolution();
      if (recovered) {
        final newToken = _tokenDelegate.currentTokens?.accessToken;
        final retryRequest = await buildRequest();
        _attachStandardHeaders(retryRequest, newToken);
        return _sendSafely(retryRequest);
      }
    }
    throw SessionReauthRequiredException(
      requiresDeviceOtp
          ? 'Device verification required.'
          : 'Session re-authentication required.',
      requiresDeviceOtp,
    );
  }

  http.StreamedResponse _cloneStreamedResponse(
    http.StreamedResponse original,
    Uint8List bodyBytes,
  ) {
    return http.StreamedResponse(
      Stream<List<int>>.value(bodyBytes),
      original.statusCode,
      contentLength: bodyBytes.length,
      request: original.request,
      headers: original.headers,
      isRedirect: original.isRedirect,
      persistentConnection: original.persistentConnection,
      reasonPhrase: original.reasonPhrase,
    );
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
        // Security block transition already dispatched by ShipperSessionController.
      } on RevokeTokenException {
        _tokenDelegate.handleTerminalUnauthorized();
      } on TransientNetworkException {
        // Offline or temporary outage: keep user session intact.
      }
    }
  }

  Future<http.StreamedResponse> _sendSafely(http.BaseRequest request) {
    return _innerClient.send(request);
  }

  void _attachStandardHeaders(http.BaseRequest request, String? accessToken) {
    final lang = _languageCodeProvider().trim().toLowerCase();
    request.headers['Accept-Language'] = lang == 'en' ? 'en' : 'ar';
    final deviceHeaders = _deviceInfoService?.current.toHeaders();
    if (deviceHeaders != null) {
      request.headers.addAll(deviceHeaders);
    } else {
      request.headers['X-Client-Platform'] =
          AppApiConfig.clientPlatformHeaderValue;
    }
    final deviceId = _tokenDelegate.deviceId;
    if (deviceId != null && deviceId.isNotEmpty) {
      request.headers['X-Device-Id'] = deviceId;
    }
    if (accessToken != null && accessToken.isNotEmpty) {
      request.headers['Authorization'] = 'Bearer $accessToken';
    }
  }

  Future<http.BaseRequest> _cloneRequest(http.BaseRequest original) async {
    final abortTrigger =
        original is http.Abortable ? original.abortTrigger : null;
    if (original is http.Request) {
      final copy = abortTrigger != null
          ? http.AbortableRequest(
              original.method,
              original.url,
              abortTrigger: abortTrigger,
            )
          : http.Request(original.method, original.url);
      copy
        ..followRedirects = original.followRedirects
        ..maxRedirects = original.maxRedirects
        ..persistentConnection = original.persistentConnection
        ..headers.addAll(original.headers)
        ..encoding = original.encoding
        ..bodyBytes = original.bodyBytes;
      return copy;
    }

    final bytes = await original.finalize().toBytes();
    final copy = abortTrigger != null
        ? http.AbortableRequest(
            original.method,
            original.url,
            abortTrigger: abortTrigger,
          )
        : http.Request(original.method, original.url);
    copy
      ..followRedirects = original.followRedirects
      ..maxRedirects = original.maxRedirects
      ..persistentConnection = original.persistentConnection
      ..headers.addAll(original.headers)
      ..bodyBytes = bytes;
    return copy;
  }

  /// Fetches protected binary content (e.g. verification document stream) with auth headers.
  Future<Uint8List?> getBytes(Uri url) async {
    final response = await get(url);
    if (response.statusCode >= 200 && response.statusCode < 300) {
      return response.bodyBytes;
    }
    return null;
  }

  @override
  void close() {
    _innerClient.close();
    super.close();
  }
}

/// Pure JSON payload parser for `/api/v1/identity/auth/me` and nested `user` objects.
class IdentityUserSnapshot {
  const IdentityUserSnapshot({
    this.userId,
    this.portalAccountId,
    this.customerCode,
    this.firstName,
    this.secondName,
    this.thirdName,
    this.lastName,
    this.fullName,
    this.countryCode,
    this.phoneNumber,
    this.accountType,
    this.accountStatus,
    this.verificationStatus,
    this.globalStatus,
  });

  final String? userId;
  final String? portalAccountId;
  final String? customerCode;
  final String? firstName;
  final String? secondName;
  final String? thirdName;
  final String? lastName;
  final String? fullName;
  final String? countryCode;
  final String? phoneNumber;
  final String? accountType;
  final String? accountStatus;
  final String? verificationStatus;
  final String? globalStatus;

  factory IdentityUserSnapshot.fromJson(Map<String, dynamic> user) {
    return IdentityUserSnapshot(
      userId: user['userId']?.toString(),
      portalAccountId: user['portalAccountId']?.toString(),
      customerCode: user['customerCode'] as String?,
      firstName: user['firstName'] as String?,
      secondName: user['secondName'] as String?,
      thirdName: user['thirdName'] as String?,
      lastName: user['lastName'] as String?,
      fullName: user['fullName'] as String?,
      countryCode: user['countryCode'] as String?,
      phoneNumber: user['phoneNumber'] as String?,
      accountType: user['accountType'] as String?,
      accountStatus: user['accountStatus'] as String?,
      verificationStatus: user['verificationStatus'] as String?,
      globalStatus: user['globalStatus'] as String?,
    );
  }

  static IdentityUserSnapshot? tryParseResponseBody(String body) {
    if (body.trim().isEmpty) return null;
    try {
      final decoded = jsonDecode(body);
      if (decoded is! Map<String, dynamic>) return null;
      if (decoded['success'] == false) return null;
      final data = decoded['data'];
      if (data is! Map<String, dynamic>) return null;
      return IdentityUserSnapshot.fromJson(data);
    } catch (_) {
      return null;
    }
  }
}

/// Pure JSON payload parser helper for Identity /login and /refresh envelopes.
class IdentityAuthEnvelope {
  const IdentityAuthEnvelope({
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
    this.verificationStatus,
    this.globalStatus,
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
      final userJson = data['user'] as Map<String, dynamic>?;
      final user = userJson != null ? IdentityUserSnapshot.fromJson(userJson) : null;

      return IdentityAuthEnvelope(
        accessToken: accessToken,
        expiresAt: expiresAt,
        refreshToken: refreshToken,
        refreshExpiresAt: refreshExpiresRaw != null
            ? DateTime.tryParse(refreshExpiresRaw)?.toUtc()
            : null,
        userId: user?.userId,
        portalAccountId: user?.portalAccountId,
        customerCode: user?.customerCode,
        firstName: user?.firstName,
        lastName: user?.lastName,
        fullName: user?.fullName,
        countryCode: user?.countryCode,
        phoneNumber: user?.phoneNumber,
        accountType: user?.accountType,
        accountStatus: user?.accountStatus,
        verificationStatus: user?.verificationStatus,
        globalStatus: user?.globalStatus,
      );
    } catch (_) {
      return null;
    }
  }
}

String? extractApiErrorCode(String body) {
  if (body.trim().isEmpty) return null;
  try {
    final decoded = jsonDecode(body);
    if (decoded is Map<String, dynamic>) {
      final code = decoded['code'];
      if (code is String && code.trim().isNotEmpty) {
        return code.trim();
      }
    }
  } catch (_) {}
  return null;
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
