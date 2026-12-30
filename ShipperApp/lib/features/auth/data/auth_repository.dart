import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import 'package:shipper_app/core/config/app_api_config.dart';
import 'package:shipper_app/core/device/device_info_service.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/domain/country_code_option.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';

/// Dynamic OTP and password limits driven by backend system settings (/settings).
class PublicAuthPolicy {
  const PublicAuthPolicy({
    this.otpLength = 6,
    this.otpExpiresInSeconds = 300,
    this.otpResendCooldownSeconds = 60,
    this.passwordMinLength = 8,
    this.maxFailedLoginAttempts = 5,
  });

  final int otpLength;
  final int otpExpiresInSeconds;
  final int otpResendCooldownSeconds;
  final int passwordMinLength;
  final int maxFailedLoginAttempts;

  factory PublicAuthPolicy.fromJson(Map<String, dynamic> json) {
    return PublicAuthPolicy(
      otpLength: (json['otpLength'] as num?)?.toInt() ?? 6,
      otpExpiresInSeconds:
          (json['otpExpiresInSeconds'] as num?)?.toInt() ?? 300,
      otpResendCooldownSeconds:
          (json['otpResendCooldownSeconds'] as num?)?.toInt() ?? 60,
      passwordMinLength: (json['passwordMinLength'] as num?)?.toInt() ?? 8,
      maxFailedLoginAttempts:
          (json['maxFailedLoginAttempts'] as num?)?.toInt() ?? 5,
    );
  }
}

/// Bilingual active terms & conditions version fetched from Identity API.
class ActiveTermsVersion {
  const ActiveTermsVersion({
    required this.id,
    required this.targetRole,
    required this.versionCode,
    required this.titleAr,
    required this.titleEn,
    required this.contentAr,
    required this.contentEn,
  });

  final String id;
  final String targetRole;
  final String versionCode;
  final String titleAr;
  final String titleEn;
  final String contentAr;
  final String contentEn;

  String localizedTitle(String languageCode) =>
      languageCode.toLowerCase() == 'en' && titleEn.trim().isNotEmpty
          ? titleEn
          : titleAr;

  String localizedContent(String languageCode) =>
      languageCode.toLowerCase() == 'en' && contentEn.trim().isNotEmpty
          ? contentEn
          : contentAr;

  factory ActiveTermsVersion.fromJson(Map<String, dynamic> json) {
    return ActiveTermsVersion(
      id: (json['id'] ?? '').toString(),
      targetRole: (json['targetRole'] ?? '').toString(),
      versionCode: (json['versionCode'] ?? '').toString(),
      titleAr: (json['titleAr'] ?? '').toString(),
      titleEn: (json['titleEn'] ?? '').toString(),
      contentAr: (json['contentAr'] ?? '').toString(),
      contentEn: (json['contentEn'] ?? '').toString(),
    );
  }
}

/// Server-driven OTP challenge metadata including active length and cooldowns.
class OtpChallengeResult {
  const OtpChallengeResult({
    required this.portalCode,
    required this.countryCode,
    required this.phoneNumber,
    required this.otpLength,
    required this.otpExpiresInSeconds,
    required this.resendCooldownSeconds,
    required this.deliveryProvider,
    this.devPreviewCode,
  });

  final String portalCode;
  final String countryCode;
  final String phoneNumber;
  final int otpLength;
  final int otpExpiresInSeconds;
  final int resendCooldownSeconds;
  final String deliveryProvider;
  final String? devPreviewCode;

  factory OtpChallengeResult.fromJson(Map<String, dynamic> json) {
    return OtpChallengeResult(
      portalCode: (json['portalCode'] ?? AppApiConfig.portalCode).toString(),
      countryCode: (json['countryCode'] ?? '+967').toString(),
      phoneNumber: (json['phoneNumber'] ?? '').toString(),
      otpLength: (json['otpLength'] as num?)?.toInt() ?? 6,
      otpExpiresInSeconds:
          (json['otpExpiresInSeconds'] as num?)?.toInt() ?? 300,
      resendCooldownSeconds:
          (json['resendCooldownSeconds'] as num?)?.toInt() ?? 60,
      deliveryProvider: (json['deliveryProvider'] ?? 'DEV_PREVIEW').toString(),
      devPreviewCode: json['devPreviewCode'] as String?,
    );
  }
}

/// Post-OTP setup token and live minimum password length from /settings.
class VerifyOtpResult {
  const VerifyOtpResult({
    required this.setupToken,
    required this.setupTokenExpiresAt,
    required this.passwordMinLength,
  });

  final String setupToken;
  final DateTime setupTokenExpiresAt;
  final int passwordMinLength;

  factory VerifyOtpResult.fromJson(Map<String, dynamic> json) {
    return VerifyOtpResult(
      setupToken: (json['setupToken'] ?? '').toString(),
      setupTokenExpiresAt:
          DateTime.tryParse((json['setupTokenExpiresAt'] ?? '').toString())
                  ?.toUtc() ??
              DateTime.now().toUtc().add(const Duration(minutes: 15)),
      passwordMinLength: (json['passwordMinLength'] as num?)?.toInt() ?? 8,
    );
  }
}

/// Trusted device item returned by GET /api/v1/identity/devices.
class UserTrustedDevice {
  const UserTrustedDevice({
    required this.deviceRecordId,
    required this.deviceName,
    this.deviceModel,
    this.osName,
    required this.clientPlatform,
    required this.isPrimary,
    required this.isCurrentDevice,
    required this.hasActiveSession,
    required this.firstTrustedAt,
    this.lastLoginAt,
    this.trustExpiresAt,
  });

  final String deviceRecordId;
  final String deviceName;
  final String? deviceModel;
  final String? osName;
  final String clientPlatform;
  final bool isPrimary;
  final bool isCurrentDevice;
  final bool hasActiveSession;
  final DateTime firstTrustedAt;
  final DateTime? lastLoginAt;
  final DateTime? trustExpiresAt;

  factory UserTrustedDevice.fromJson(Map<String, dynamic> json) {
    final lastLoginRaw = json['lastLoginAt']?.toString();
    final trustExpiresRaw = json['trustExpiresAt']?.toString();
    return UserTrustedDevice(
      deviceRecordId: (json['deviceRecordId'] ?? '').toString(),
      deviceName: (json['deviceName'] ?? '').toString(),
      deviceModel: json['deviceModel']?.toString(),
      osName: json['osName']?.toString(),
      clientPlatform: (json['clientPlatform'] ?? '').toString(),
      isPrimary: json['isPrimary'] == true,
      isCurrentDevice: json['isCurrentDevice'] == true,
      hasActiveSession: json['hasActiveSession'] == true,
      firstTrustedAt:
          DateTime.tryParse((json['firstTrustedAt'] ?? '').toString()) ??
              DateTime.now().toUtc(),
      lastLoginAt:
          lastLoginRaw != null ? DateTime.tryParse(lastLoginRaw) : null,
      trustExpiresAt:
          trustExpiresRaw != null ? DateTime.tryParse(trustExpiresRaw) : null,
    );
  }
}

/// Repository contract for Shipper Identity onboarding, authentication, and password reset.
abstract interface class AuthRepository {
  Future<void> syncCountries({String languageCode = 'ar'});

  Future<ApiResult<PublicAuthPolicy>> fetchAuthPolicy({
    required String languageCode,
  });

  Future<ApiResult<ActiveTermsVersion>> fetchActiveTerms({
    required String targetRole,
    required String languageCode,
  });

  Future<ApiResult<OtpChallengeResult>> startRegistration({
    required String firstName,
    required String secondName,
    required String thirdName,
    required String lastName,
    required String countryCode,
    required String phoneNumber,
    required String termsVersionId,
    required String languageCode,
  });

  Future<ApiResult<OtpChallengeResult>> resendOtp({
    required String countryCode,
    required String phoneNumber,
    required String purpose,
    required String languageCode,
  });

  Future<ApiResult<VerifyOtpResult>> verifyOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String purpose,
    required String languageCode,
  });

  Future<ApiResult<IdentityAuthEnvelope>> setPassword({
    required String setupToken,
    required String password,
    required String confirmPassword,
    required String languageCode,
    String? deviceId,
  });

  Future<ApiResult<OtpChallengeResult>> startForgotPassword({
    required String countryCode,
    required String phoneNumber,
    required String languageCode,
  });

  Future<ApiResult<VerifyOtpResult>> verifyForgotPasswordOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
  });

  Future<ApiResult<void>> resetForgotPassword({
    required String setupToken,
    required String password,
    required String confirmPassword,
    required String languageCode,
  });

  Future<ApiResult<IdentityAuthEnvelope>> loginWithPassword({
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  });

  Future<ApiResult<IdentityAuthEnvelope>> verifyDeviceOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
    String? deviceId,
  });

  Future<ApiResult<List<UserTrustedDevice>>> listDevices({
    required String languageCode,
  });

  Future<ApiResult<void>> promotePrimaryDevice({
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
  });

  Future<ApiResult<void>> removeDevice({
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
  });

  Future<ApiResult<void>> logoutOtherDevices({
    required String languageCode,
  });

  Future<ApiResult<void>> changePassword({
    required String currentPassword,
    required String newPassword,
    required String confirmNewPassword,
    required String languageCode,
  });

  Future<ApiResult<void>> requestAccountDeletion({
    required String currentPassword,
    required String? reason,
    required String languageCode,
  });

  Future<ApiResult<void>> cancelAccountDeletion({
    required String languageCode,
  });

  /// Releases HTTP client resources if owned by this repository.
  void close();
}

/// Production HTTP implementation backed by Hamoola-Backend Identity endpoints.
class HttpAuthRepository implements AuthRepository {
  HttpAuthRepository({
    http.Client? client,
    http.Client? authenticatedClient,
    DeviceInfoService? deviceInfoService,
    AuthTokenSnapshot? Function()? tokenProvider,
    Duration timeout = const Duration(seconds: 15),
  }) : this._withFields(
          client: client ?? http.Client(),
          ownsClient: client == null,
          authenticatedClient: authenticatedClient,
          deviceInfoService: deviceInfoService,
          tokenProvider: tokenProvider,
          timeout: timeout,
        );

  HttpAuthRepository._withFields({
    required this._client,
    required this._ownsClient,
    this._authenticatedClient,
    this._deviceInfoService,
    this._tokenProvider,
    required this._timeout,
  });

  final http.Client _client;
  final bool _ownsClient;
  http.Client? _authenticatedClient;
  final DeviceInfoService? _deviceInfoService;
  AuthTokenSnapshot? Function()? _tokenProvider;
  String? Function()? _deviceIdProvider;
  final Duration _timeout;

  void bindAuthenticatedClient(
    http.Client client, {
    AuthTokenSnapshot? Function()? tokenProvider,
    String? Function()? deviceIdProvider,
  }) {
    _authenticatedClient = client;
    _tokenProvider = tokenProvider;
    _deviceIdProvider = deviceIdProvider;
  }

  @override
  Future<void> syncCountries({String languageCode = 'ar'}) async {
    try {
      final response = await _client
          .get(
            AppApiConfig.countriesUri(),
            headers: <String, String>{
              'Accept-Language': languageCode,
            },
          )
          .timeout(_timeout);
      if (response.statusCode < 200 || response.statusCode >= 300) return;
      final decoded = jsonDecode(response.body);
      if (decoded is! Map<String, dynamic>) return;
      final data = decoded['data'];
      if (data is! List) return;
      final items = data
          .whereType<Map<String, dynamic>>()
          .map(CountryCodeOption.fromJson)
          .where((c) => c.dialCode.isNotEmpty)
          .toList(growable: false);
      CountryCodeOption.setSupported(items);
      unawaited(CountryCodeOption.cacheRawList(data));
    } catch (_) {
      // Keep placeholder/cached list on transient offline errors.
    }
  }

  @override
  void close() {
    if (_ownsClient) {
      _client.close();
    }
  }

  @override
  Future<ApiResult<PublicAuthPolicy>> fetchAuthPolicy({
    required String languageCode,
  }) async {
    return _sendJson<PublicAuthPolicy>(
      method: 'GET',
      uri: AppApiConfig.authPolicyUri(),
      languageCode: languageCode,
      parser: (data, _) => PublicAuthPolicy.fromJson(data),
    );
  }

  @override
  Future<ApiResult<ActiveTermsVersion>> fetchActiveTerms({
    required String targetRole,
    required String languageCode,
  }) async {
    return _sendJson<ActiveTermsVersion>(
      method: 'GET',
      uri: AppApiConfig.termsActiveUri(targetRole: targetRole),
      languageCode: languageCode,
      parser: (data, _) => ActiveTermsVersion.fromJson(data),
    );
  }

  @override
  Future<ApiResult<OtpChallengeResult>> startRegistration({
    required String firstName,
    required String secondName,
    required String thirdName,
    required String lastName,
    required String countryCode,
    required String phoneNumber,
    required String termsVersionId,
    required String languageCode,
  }) {
    return _sendJson<OtpChallengeResult>(
      method: 'POST',
      uri: AppApiConfig.registerUri(),
      languageCode: languageCode,
      deviceId: _deviceIdProvider?.call(),
      body: <String, dynamic>{
        'portalCode': AppApiConfig.portalCode,
        'firstName': firstName.trim(),
        'secondName': secondName.trim(),
        'thirdName': thirdName.trim(),
        'lastName': lastName.trim(),
        'countryCode': countryCode.trim(),
        'phoneNumber': phoneNumber.trim(),
        'termsVersionId': termsVersionId,
        'preferredLanguage': languageCode,
      },
      parser: (data, _) => OtpChallengeResult.fromJson(data),
    );
  }

  @override
  Future<ApiResult<OtpChallengeResult>> resendOtp({
    required String countryCode,
    required String phoneNumber,
    required String purpose,
    required String languageCode,
  }) {
    return _sendJson<OtpChallengeResult>(
      method: 'POST',
      uri: AppApiConfig.resendOtpUri(),
      languageCode: languageCode,
      deviceId: _deviceIdProvider?.call(),
      body: <String, dynamic>{
        'portalCode': AppApiConfig.portalCode,
        'countryCode': countryCode.trim(),
        'phoneNumber': phoneNumber.trim(),
        'purpose': purpose,
      },
      parser: (data, _) => OtpChallengeResult.fromJson(data),
    );
  }

  @override
  Future<ApiResult<VerifyOtpResult>> verifyOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String purpose,
    required String languageCode,
  }) {
    return _sendJson<VerifyOtpResult>(
      method: 'POST',
      uri: AppApiConfig.verifyOtpUri(),
      languageCode: languageCode,
      deviceId: _deviceIdProvider?.call(),
      body: <String, dynamic>{
        'portalCode': AppApiConfig.portalCode,
        'countryCode': countryCode.trim(),
        'phoneNumber': phoneNumber.trim(),
        'code': code.trim(),
        'purpose': purpose,
      },
      parser: (data, _) => VerifyOtpResult.fromJson(data),
    );
  }

  @override
  Future<ApiResult<IdentityAuthEnvelope>> setPassword({
    required String setupToken,
    required String password,
    required String confirmPassword,
    required String languageCode,
    String? deviceId,
  }) {
    return _sendJson<IdentityAuthEnvelope>(
      method: 'POST',
      uri: AppApiConfig.setPasswordUri(),
      languageCode: languageCode,
      deviceId: deviceId,
      body: <String, dynamic>{
        'setupToken': setupToken,
        'password': password,
        'confirmPassword': confirmPassword,
      },
      parser: (_, rawBody) {
        final envelope = IdentityAuthEnvelope.tryParseResponseBody(rawBody);
        if (envelope == null) {
          throw const FormatException('Invalid auth envelope');
        }
        return envelope;
      },
    );
  }

  @override
  Future<ApiResult<OtpChallengeResult>> startForgotPassword({
    required String countryCode,
    required String phoneNumber,
    required String languageCode,
  }) {
    return _sendJson<OtpChallengeResult>(
      method: 'POST',
      uri: AppApiConfig.forgotPasswordStartUri(),
      languageCode: languageCode,
      deviceId: _deviceIdProvider?.call(),
      body: <String, dynamic>{
        'portalCode': AppApiConfig.portalCode,
        'countryCode': countryCode.trim(),
        'phoneNumber': phoneNumber.trim(),
      },
      parser: (data, _) => OtpChallengeResult.fromJson(data),
    );
  }

  @override
  Future<ApiResult<VerifyOtpResult>> verifyForgotPasswordOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
  }) {
    return _sendJson<VerifyOtpResult>(
      method: 'POST',
      uri: AppApiConfig.forgotPasswordVerifyOtpUri(),
      languageCode: languageCode,
      deviceId: _deviceIdProvider?.call(),
      body: <String, dynamic>{
        'portalCode': AppApiConfig.portalCode,
        'countryCode': countryCode.trim(),
        'phoneNumber': phoneNumber.trim(),
        'code': code.trim(),
      },
      parser: (data, _) => VerifyOtpResult.fromJson(data),
    );
  }

  @override
  Future<ApiResult<void>> resetForgotPassword({
    required String setupToken,
    required String password,
    required String confirmPassword,
    required String languageCode,
  }) {
    return _sendJson<void>(
      method: 'POST',
      uri: AppApiConfig.forgotPasswordResetUri(),
      languageCode: languageCode,
      deviceId: _deviceIdProvider?.call(),
      body: <String, dynamic>{
        'setupToken': setupToken,
        'password': password,
        'confirmPassword': confirmPassword,
      },
      parser: (_, _) {},
    );
  }

  @override
  Future<ApiResult<IdentityAuthEnvelope>> loginWithPassword({
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  }) {
    return _sendJson<IdentityAuthEnvelope>(
      method: 'POST',
      uri: AppApiConfig.loginUri(),
      languageCode: languageCode,
      deviceId: deviceId,
      body: <String, dynamic>{
        'portalCode': AppApiConfig.portalCode,
        'countryCode': countryCode.trim(),
        'phoneNumber': phoneNumber.trim(),
        'password': password,
      },
      parser: (_, rawBody) {
        final envelope = IdentityAuthEnvelope.tryParseResponseBody(rawBody);
        if (envelope == null) {
          throw const FormatException('Invalid auth envelope');
        }
        return envelope;
      },
    );
  }

  @override
  Future<ApiResult<IdentityAuthEnvelope>> verifyDeviceOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
    String? deviceId,
  }) {
    return _sendJson<IdentityAuthEnvelope>(
      method: 'POST',
      uri: AppApiConfig.verifyDeviceOtpUri(),
      languageCode: languageCode,
      deviceId: deviceId,
      body: <String, dynamic>{
        'portalCode': AppApiConfig.portalCode,
        'countryCode': countryCode.trim(),
        'phoneNumber': phoneNumber.trim(),
        'code': code.trim(),
      },
      parser: (_, rawBody) {
        final envelope = IdentityAuthEnvelope.tryParseResponseBody(rawBody);
        if (envelope == null) {
          throw const FormatException('Invalid auth envelope');
        }
        return envelope;
      },
    );
  }

  @override
  Future<ApiResult<List<UserTrustedDevice>>> listDevices({
    required String languageCode,
  }) {
    return _sendJson<List<UserTrustedDevice>>(
      method: 'GET',
      uri: AppApiConfig.devicesUri(),
      languageCode: languageCode,
      authenticated: true,
      parser: (_, rawBody) {
        final decoded = jsonDecode(rawBody) as Map<String, dynamic>;
        final list = decoded['data'] as List<dynamic>? ?? const <dynamic>[];
        return list
            .whereType<Map<String, dynamic>>()
            .map(UserTrustedDevice.fromJson)
            .toList(growable: false);
      },
    );
  }

  @override
  Future<ApiResult<void>> promotePrimaryDevice({
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
  }) {
    return _sendJson<void>(
      method: 'POST',
      uri: AppApiConfig.promotePrimaryDeviceUri(deviceRecordId),
      languageCode: languageCode,
      authenticated: true,
      body: <String, dynamic>{
        'currentPassword': currentPassword,
      },
      parser: (_, _) {},
    );
  }

  @override
  Future<ApiResult<void>> removeDevice({
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
  }) {
    return _sendJson<void>(
      method: 'DELETE',
      uri: AppApiConfig.removeDeviceUri(deviceRecordId),
      languageCode: languageCode,
      authenticated: true,
      body: <String, dynamic>{
        'currentPassword': currentPassword,
      },
      parser: (_, _) {},
    );
  }

  @override
  Future<ApiResult<void>> logoutOtherDevices({
    required String languageCode,
  }) {
    return _sendJson<void>(
      method: 'POST',
      uri: AppApiConfig.logoutOtherDevicesUri(),
      languageCode: languageCode,
      authenticated: true,
      parser: (_, _) {},
    );
  }

  @override
  Future<ApiResult<void>> changePassword({
    required String currentPassword,
    required String newPassword,
    required String confirmNewPassword,
    required String languageCode,
  }) {
    final refreshToken = _tokenProvider?.call()?.refreshToken;
    return _sendJson<void>(
      method: 'POST',
      uri: AppApiConfig.changePasswordUri(),
      languageCode: languageCode,
      authenticated: true,
      body: <String, dynamic>{
        'currentPassword': currentPassword,
        'newPassword': newPassword,
        'confirmNewPassword': confirmNewPassword,
        if (refreshToken != null && refreshToken.trim().isNotEmpty)
          'refreshToken': refreshToken.trim(),
      },
      parser: (_, _) {},
    );
  }

  @override
  Future<ApiResult<void>> requestAccountDeletion({
    required String currentPassword,
    required String? reason,
    required String languageCode,
  }) {
    final refreshToken = _tokenProvider?.call()?.refreshToken;
    return _sendJson<void>(
      method: 'POST',
      uri: AppApiConfig.requestDeletionUri(),
      languageCode: languageCode,
      authenticated: true,
      body: <String, dynamic>{
        'currentPassword': currentPassword,
        'reason': reason,
        if (refreshToken != null && refreshToken.trim().isNotEmpty)
          'refreshToken': refreshToken.trim(),
      },
      parser: (_, _) {},
    );
  }

  @override
  Future<ApiResult<void>> cancelAccountDeletion({
    required String languageCode,
  }) {
    return _sendJson<void>(
      method: 'POST',
      uri: AppApiConfig.cancelDeletionUri(),
      languageCode: languageCode,
      authenticated: true,
      parser: (_, _) {},
    );
  }

  Future<ApiResult<T>> _sendJson<T>({
    required String method,
    required Uri uri,
    required String languageCode,
    required T Function(Map<String, dynamic> data, String rawBody) parser,
    Map<String, dynamic>? body,
    String? deviceId,
    bool authenticated = false,
    bool includeRefreshTokenHeader = false,
  }) async {
    final deviceInfo = _deviceInfoService;
    if (deviceInfo != null && !deviceInfo.isResolved) {
      await deviceInfo.resolve();
    }
    final lang = languageCode.trim().toLowerCase() == 'en' ? 'en' : 'ar';
    final tokens = _tokenProvider?.call();
    final activeClient = authenticated ? (_authenticatedClient ?? _client) : _client;
    final resolvedDeviceId = (deviceId != null && deviceId.trim().isNotEmpty)
        ? deviceId.trim()
        : _deviceIdProvider?.call()?.trim();
    final headers = <String, String>{
      'Accept': 'application/json',
      'Accept-Language': lang,
      if (deviceInfo != null)
        ...deviceInfo.current.toHeaders()
      else
        'X-Client-Platform': AppApiConfig.clientPlatformHeaderValue,
      if (resolvedDeviceId != null && resolvedDeviceId.isNotEmpty)
        'X-Device-Id': resolvedDeviceId,
      if (authenticated &&
          _authenticatedClient == null &&
          tokens != null &&
          tokens.accessToken.trim().isNotEmpty)
        'Authorization': 'Bearer ${tokens.accessToken.trim()}',
      if (includeRefreshTokenHeader &&
          tokens != null &&
          tokens.refreshToken.trim().isNotEmpty)
        'X-Refresh-Token': tokens.refreshToken.trim(),
      if (body != null) 'Content-Type': 'application/json',
    };

    late http.Response response;
    try {
      final future = switch (method) {
        'GET' => activeClient.get(uri, headers: headers),
        'DELETE' => activeClient.delete(
            uri,
            headers: headers,
            body: body == null ? null : jsonEncode(body),
          ),
        _ => activeClient.post(
            uri,
            headers: headers,
            body: body == null ? null : jsonEncode(body),
          ),
      };
      response = await future.timeout(_timeout);
    } on TransientNetworkException {
      return ApiResult.error('', code: 'errors.network.offline', isNetworkError: true);
    } on SocketException {
      return ApiResult.error('', code: 'errors.network.offline', isNetworkError: true);
    } on TimeoutException {
      return ApiResult.error('', code: 'errors.network.timeout', isNetworkError: true);
    } on http.ClientException {
      return ApiResult.error('', code: 'errors.network.offline', isNetworkError: true);
    } on SecurityBlockException catch (e) {
      return ApiResult.error(e.message, code: 'http.403');
    } on RevokeTokenException {
      return ApiResult.error('', code: 'http.401');
    }

    if (response.statusCode < 200 || response.statusCode >= 300) {
      return ApiResult.error(
        extractApiMessage(response.body) ?? '',
        code: extractApiErrorCode(response.body) ??
            'http.${response.statusCode}',
      );
    }

    try {
      final decoded = jsonDecode(response.body);
      if (decoded is! Map<String, dynamic> || decoded['success'] == false) {
        return ApiResult.error(
          extractApiMessage(response.body) ?? '',
          code: extractApiErrorCode(response.body) ?? 'errors.unknown',
        );
      }

      final rawData = decoded['data'];
      final dataMap =
          rawData is Map<String, dynamic> ? rawData : <String, dynamic>{};
      return ApiResult.ok(parser(dataMap, response.body));
    } catch (_) {
      return ApiResult.error('', code: 'errors.unknown');
    }
  }
}

/// Resolves server-localized messages or centralized fallback keys (Rule 05).
String resolveAuthFailureMessage(
  AppLocalizations l10n,
  Failure<dynamic> failure,
) {
  final msg = failure.message.trim();
  if (msg.isNotEmpty) return msg;
  return switch (failure.code) {
    'errors.network.offline' => l10n.errorNetworkOffline,
    'errors.network.timeout' => l10n.errorNetworkTimeout,
    'http.401' => l10n.errorHttpUnauthorized,
    'http.403' => l10n.errorHttpForbidden,
    'http.404' => l10n.errorHttpNotFound,
    'http.409' => l10n.errorHttpConflict,
    'http.429' => l10n.errorRateLimited,
    _ when (failure.code ?? '').startsWith('http.5') =>
      l10n.errorHttpServerError,
    _ => l10n.errorUnknown,
  };
}
