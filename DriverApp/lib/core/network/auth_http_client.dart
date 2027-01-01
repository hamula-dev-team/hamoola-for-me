import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/widgets.dart';
import 'package:http/http.dart' as http;

import 'package:driver_app/core/device/device_info_service.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';

/// Exception indicating the server explicitly rejected the refresh/access credentials (401).
class RevokeTokenException implements Exception {
  const RevokeTokenException([this.message = 'Refresh token revoked or invalid.']);
  final String message;

  @override
  String toString() => 'RevokeTokenException: $message';
}

/// Exception indicating an operation was aborted because interactive re-auth is required
/// or the user explicitly chose to sign out from SessionExpiredReauthSheet.
class SessionReauthRequiredException implements Exception {
  const SessionReauthRequiredException([
    this.message = 'Session re-authentication required.',
    this.code,
  ]);
  final String message;
  final String? code;

  @override
  String toString() => 'SessionReauthRequiredException($code): $message';
}

/// Exception indicating the user/account is security-blocked (403: locked, banned, suspended, revoked, deleted).
class SecurityBlockException extends RevokeTokenException {
  const SecurityBlockException([
    super.message = 'Account access blocked.',
    this.reason = 'locked',
    this.minutes = 0,
  ]);
  final String reason;
  final int minutes;

  @override
  String toString() => 'SecurityBlockException($reason, $minutes): $message';
}

/// Exception indicating a transient network, timeout, or gateway unavailability (never clears session).
class TransientNetworkException implements Exception {
  const TransientNetworkException(this.message, {this.statusCode});
  final String message;
  final int? statusCode;

  @override
  String toString() => 'TransientNetworkException($statusCode): $message';
}

/// Per-attempt HTTP timeout client so queued requests waiting on interactive re-auth
/// in SessionExpiredReauthSheet never time out while awaiting user input.
class TimeoutClient extends http.BaseClient {
  TimeoutClient({
    http.Client? inner,
    this.timeout = const Duration(seconds: 20),
  }) : _inner = inner ?? http.Client();

  final http.Client _inner;
  final Duration timeout;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    final abortCompleter = Completer<void>();
    final cloned = await _cloneHttpRequest(
      request,
      abortTrigger: abortCompleter.future,
    );
    final timer = Timer(timeout, () {
      if (!abortCompleter.isCompleted) {
        abortCompleter.complete();
      }
    });
    try {
      return await _inner.send(cloned).timeout(timeout);
    } on SocketException catch (error) {
      throw TransientNetworkException(error.message);
    } on TimeoutException catch (error) {
      throw TransientNetworkException(error.message ?? 'Request timed out');
    } on http.ClientException catch (error) {
      throw TransientNetworkException(error.message);
    } finally {
      timer.cancel();
    }
  }

  @override
  void close() {
    _inner.close();
    super.close();
  }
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
  Future<bool> waitForReauthCompletion();
  void handleTerminalUnauthorized({
    String? code,
    bool requiresDeviceOtp = false,
  });
  void handleSecurityBlock({required String reason, int minutes = 0});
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
          deviceInfoService: deviceInfoService ?? DeviceInfoService.instance,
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
  final DeviceInfoService _deviceInfoService;
  final TimeoutClient _innerClient;
  final DateTime Function() _nowUtc;

  String get languageCode => _languageCodeProvider();

  /// Sends a standard request (GET/POST/PUT/DELETE with buffered body), handling 401 Single-Flight retry.
  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    return _sendWithRetry(
      buildRequest: () => _cloneHttpRequest(request),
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
    if (_tokenDelegate.isReauthRequired) {
      final restored = await _tokenDelegate.waitForReauthCompletion();
      if (!restored) {
        throw const SessionReauthRequiredException();
      }
    }

    await _ensureFreshTokenIfExpiring();

    final deviceMetadata = await _deviceInfoService.getMetadata();
    final attemptRequest = await buildRequest();
    final sentTokens = _tokenDelegate.currentTokens;
    final sentGeneration = _tokenDelegate.tokenSessionGeneration;
    _attachStandardHeaders(
      attemptRequest,
      sentTokens?.accessToken,
      deviceMetadata,
    );

    final response = await _innerClient.send(attemptRequest);
    if (response.statusCode == HttpStatus.forbidden) {
      return _handleForbiddenResponse(
        response: response,
        buildRequest: buildRequest,
        deviceMetadata: deviceMetadata,
      );
    }

    if (response.statusCode != HttpStatus.unauthorized) {
      return response;
    }

    final bodyBytes = await response.stream.toBytes();
    final body = utf8.decode(bodyBytes, allowMalformed: true);
    final code = _extractApiCode(body);

    if (_isTerminalSessionCode(code)) {
      if (_tokenDelegate.tokenSessionGeneration == sentGeneration) {
        _tokenDelegate.handleTerminalUnauthorized(
          code: code,
          requiresDeviceOtp: false,
        );
      }
      if (_tokenDelegate.isReauthRequired) {
        final restored = await _tokenDelegate.waitForReauthCompletion();
        if (restored) {
          final retryRequest = await buildRequest();
          _attachStandardHeaders(
            retryRequest,
            _tokenDelegate.currentTokens?.accessToken,
            deviceMetadata,
          );
          return _innerClient.send(retryRequest);
        }
      }
      throw SessionReauthRequiredException(
        extractApiMessage(body) ?? 'Session revoked.',
        code,
      );
    }

    if (sentTokens == null || sentTokens.refreshToken.isEmpty) {
      if (_tokenDelegate.tokenSessionGeneration == sentGeneration) {
        _tokenDelegate.handleTerminalUnauthorized(code: code);
      }
      if (_tokenDelegate.isReauthRequired) {
        final restored = await _tokenDelegate.waitForReauthCompletion();
        if (restored) {
          final retryRequest = await buildRequest();
          _attachStandardHeaders(
            retryRequest,
            _tokenDelegate.currentTokens?.accessToken,
            deviceMetadata,
          );
          return _innerClient.send(retryRequest);
        }
      }
      throw SessionReauthRequiredException(
        extractApiMessage(body) ?? 'Unauthorized.',
        code,
      );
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
        if (_tokenDelegate.isReauthRequired) {
          final restored = await _tokenDelegate.waitForReauthCompletion();
          if (restored) {
            final retryRequest = await buildRequest();
            _attachStandardHeaders(
              retryRequest,
              _tokenDelegate.currentTokens?.accessToken,
              deviceMetadata,
            );
            return await _innerClient.send(retryRequest);
          }
        }
        throw SessionReauthRequiredException(
          extractApiMessage(body) ?? 'Unauthorized.',
          code,
        );
      }

      final retryRequest = await buildRequest();
      _attachStandardHeaders(retryRequest, refreshedToken, deviceMetadata);
      return await _innerClient.send(retryRequest);
    } on SecurityBlockException {
      rethrow;
    } on RevokeTokenException {
      if (_tokenDelegate.tokenSessionGeneration == sentGeneration) {
        _tokenDelegate.handleTerminalUnauthorized(code: code);
      }
      if (_tokenDelegate.isReauthRequired) {
        final restored = await _tokenDelegate.waitForReauthCompletion();
        if (restored) {
          final retryRequest = await buildRequest();
          _attachStandardHeaders(
            retryRequest,
            _tokenDelegate.currentTokens?.accessToken,
            deviceMetadata,
          );
          return _innerClient.send(retryRequest);
        }
      }
      throw SessionReauthRequiredException(
        extractApiMessage(body) ?? 'Session revoked.',
        code,
      );
    }
  }

  Future<http.StreamedResponse> _handleForbiddenResponse({
    required http.StreamedResponse response,
    required Future<http.BaseRequest> Function() buildRequest,
    required DeviceMetadata deviceMetadata,
  }) async {
    final bodyBytes = await response.stream.toBytes();
    final body = utf8.decode(bodyBytes, allowMalformed: true);
    final decoded = _tryDecodeJson(body);
    final code = decoded?['code']?.toString();

    if (_isDeviceUntrustedCode(code)) {
      _tokenDelegate.handleTerminalUnauthorized(
        code: code,
        requiresDeviceOtp: true,
      );
      if (_tokenDelegate.isReauthRequired) {
        final restored = await _tokenDelegate.waitForReauthCompletion();
        if (restored) {
          final retryRequest = await buildRequest();
          _attachStandardHeaders(
            retryRequest,
            _tokenDelegate.currentTokens?.accessToken,
            deviceMetadata,
          );
          return _innerClient.send(retryRequest);
        }
      }
      throw SessionReauthRequiredException(
        extractApiMessage(body) ?? 'Device untrusted.',
        code,
      );
    }

    final securityBlock = _tryParseSecurityBlock(code, decoded?['data']);
    if (securityBlock != null) {
      _tokenDelegate.handleSecurityBlock(
        reason: securityBlock.reason,
        minutes: securityBlock.minutes,
      );
      throw SecurityBlockException(
        extractApiMessage(body) ?? 'Account access blocked.',
        securityBlock.reason,
        securityBlock.minutes,
      );
    }

    return http.StreamedResponse(
      Stream<List<int>>.value(bodyBytes),
      response.statusCode,
      contentLength: bodyBytes.length,
      request: response.request,
      headers: response.headers,
      isRedirect: response.isRedirect,
      persistentConnection: response.persistentConnection,
      reasonPhrase: response.reasonPhrase,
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
        // Security block transition already cleared session.
      } on RevokeTokenException {
        _tokenDelegate.handleTerminalUnauthorized();
        if (_tokenDelegate.isReauthRequired) {
          final restored = await _tokenDelegate.waitForReauthCompletion();
          if (!restored) {
            throw const SessionReauthRequiredException();
          }
        }
      } on TransientNetworkException {
        // Offline or temporary outage: let the request run/fail without logging out.
      }
    }
  }

  void _attachStandardHeaders(
    http.BaseRequest request,
    String? accessToken,
    DeviceMetadata deviceMetadata,
  ) {
    final lang = _languageCodeProvider().trim().toLowerCase();
    request.headers['Accept-Language'] = lang == 'en' ? 'en' : 'ar';
    request.headers.addAll(deviceMetadata.toHeaders());
    final deviceId = _tokenDelegate.deviceId;
    if (deviceId != null && deviceId.isNotEmpty) {
      request.headers['X-Device-Id'] = deviceId;
    }
    if (accessToken != null && accessToken.isNotEmpty) {
      request.headers['Authorization'] = 'Bearer $accessToken';
    }
  }

  static Map<String, dynamic>? _tryDecodeJson(String body) {
    if (body.trim().isEmpty) return null;
    try {
      final decoded = jsonDecode(body);
      return decoded is Map<String, dynamic> ? decoded : null;
    } catch (_) {
      return null;
    }
  }

  static String? _extractApiCode(String body) =>
      _tryDecodeJson(body)?['code']?.toString();

  static bool _isTerminalSessionCode(String? code) {
    final upper = (code ?? '').trim().toUpperCase();
    return upper == 'SESSION_REVOKED' ||
        upper == 'REFRESH_FAILED' ||
        upper == 'IDENTITY.AUTH.SESSIONREVOKED' ||
        upper == 'IDENTITY.AUTH.SESSION_REVOKED' ||
        upper == 'IDENTITY.AUTH.REFRESHFAILED' ||
        upper == 'IDENTITY.AUTH.REFRESH_FAILED';
  }

  static bool _isDeviceUntrustedCode(String? code) {
    final upper = (code ?? '').trim().toUpperCase();
    return upper == 'DEVICE_UNTRUSTED' ||
        upper == 'DEVICE_REVOKED' ||
        upper == 'IDENTITY.AUTH.DEVICEUNTRUSTED' ||
        upper == 'IDENTITY.AUTH.DEVICE_UNTRUSTED' ||
        upper == 'IDENTITY.AUTH.DEVICEREVOKED' ||
        upper == 'IDENTITY.AUTH.DEVICE_REVOKED';
  }

  static ({String reason, int minutes})? _tryParseSecurityBlock(
    String? code,
    dynamic data,
  ) {
    final upper = (code ?? '').trim().toUpperCase();
    final reason = switch (upper) {
      'ACCOUNT_LOCKED' ||
      'IDENTITY.AUTH.ACCOUNTLOCKED' ||
      'IDENTITY.AUTH.ACCOUNT_LOCKED' ||
      'LOCKED' =>
        'locked',
      'ACCOUNTBANNED' ||
      'ACCOUNT_BANNED' ||
      'IDENTITY.AUTH.ACCOUNTBANNED' ||
      'BANNED' =>
        'banned',
      'PORTAL_SUSPENDED' ||
      'ACCOUNTSUSPENDED' ||
      'ACCOUNT_SUSPENDED' ||
      'IDENTITY.AUTH.PORTALSUSPENDED' ||
      'IDENTITY.AUTH.ACCOUNTSUSPENDED' ||
      'SUSPENDED' =>
        'suspended',
      'ACCOUNTDELETED' ||
      'ACCOUNT_DELETED' ||
      'IDENTITY.AUTH.ACCOUNTDELETED' ||
      'DELETED' =>
        'deleted',
      'PORTAL_REVOKED' ||
      'ACCOUNT_REVOKED' ||
      'REVOKED' =>
        'revoked',
      _ => null,
    };
    if (reason == null) return null;
    var minutes = 0;
    if (data is Map<String, dynamic>) {
      minutes = int.tryParse(
            (data['minutes'] ??
                    data['lockoutMinutes'] ??
                    data['remainingMinutes'] ??
                    '')
                .toString(),
          ) ??
          0;
    }
    return (reason: reason, minutes: minutes);
  }

  @override
  void close() {
    _innerClient.close();
    super.close();
  }
}

Future<http.BaseRequest> _cloneHttpRequest(
  http.BaseRequest original, {
  Future<void>? abortTrigger,
}) async {
  if (original is http.Request) {
    final copy = http.AbortableRequest(
      original.method,
      original.url,
      abortTrigger: abortTrigger,
    )
      ..followRedirects = original.followRedirects
      ..maxRedirects = original.maxRedirects
      ..persistentConnection = original.persistentConnection
      ..headers.addAll(original.headers)
      ..encoding = original.encoding
      ..bodyBytes = original.bodyBytes;
    return copy;
  }

  final bytes = await original.finalize().toBytes();
  final copy = http.AbortableRequest(
    original.method,
    original.url,
    abortTrigger: abortTrigger,
  )
    ..followRedirects = original.followRedirects
    ..maxRedirects = original.maxRedirects
    ..persistentConnection = original.persistentConnection
    ..headers.addAll(original.headers)
    ..bodyBytes = bytes;
  return copy;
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

/// Parses the HTTP `Retry-After` header (integer seconds or HTTP-date) into positive seconds.
int? parseRetryAfterSeconds(Map<String, String> headers) {
  String? raw;
  for (final entry in headers.entries) {
    if (entry.key.toLowerCase() == 'retry-after') {
      raw = entry.value.trim();
      break;
    }
  }
  if (raw == null || raw.isEmpty) return null;
  final asInt = int.tryParse(raw);
  if (asInt != null) {
    return asInt > 0 ? asInt : 1;
  }
  try {
    final targetUtc = HttpDate.parse(raw).toUtc();
    final diff = targetUtc.difference(DateTime.now().toUtc()).inSeconds;
    return diff > 0 ? diff : 1;
  } catch (_) {
    return null;
  }
}

/// Formats localized rate-limit guidance for HTTP 429 responses using generated AppLocalizations.
String resolveRateLimitMessage({
  required String languageCode,
  int? retryAfterSeconds,
}) {
  final normalized = languageCode.trim().toLowerCase() == 'en' ? 'en' : 'ar';
  final l10n = lookupAppLocalizations(Locale(normalized));
  if (retryAfterSeconds != null && retryAfterSeconds > 0) {
    return l10n.errorRateLimitWithSeconds(retryAfterSeconds);
  }
  return l10n.errorRateLimitGeneric;
}
