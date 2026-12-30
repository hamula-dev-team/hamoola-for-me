import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/config/app_api_config.dart';
import 'package:driver_app/core/device/device_info_service.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/features/auth/domain/country_code_option.dart';
import 'package:http/http.dart' as http;

sealed class DriverAuthResult<T> {
  const DriverAuthResult();
}

final class DriverAuthOk<T> extends DriverAuthResult<T> {
  const DriverAuthOk(this.value);
  final T value;
}

final class DriverAuthFailure<T> extends DriverAuthResult<T> {
  const DriverAuthFailure(
    this.message, {
    this.code,
    this.isNetworkError = false,
    this.retryAfterSeconds,
  });
  final String message;
  final String? code;
  final bool isNetworkError;
  final int? retryAfterSeconds;
}

class DriverOtpChallenge {
  const DriverOtpChallenge({
    required this.challengeId,
    this.otpLength = 6,
    this.resendCooldownSeconds = 60,
    this.devPreviewCode,
  });

  final String challengeId;
  final int otpLength;
  final int resendCooldownSeconds;
  final String? devPreviewCode;
}

class DriverVerifyOtpResult {
  const DriverVerifyOtpResult({
    this.resetToken,
    this.registrationToken,
    this.setupToken,
    this.passwordMinLength = 8,
  });
  final String? resetToken;
  final String? registrationToken;
  final String? setupToken;
  final int passwordMinLength;
}

/// Trusted device record returned by `GET /api/v1/identity/devices`.
class DriverTrustedDevice {
  const DriverTrustedDevice({
    required this.deviceRecordId,
    required this.deviceName,
    required this.deviceModel,
    required this.osName,
    required this.clientPlatform,
    required this.isPrimary,
    required this.isCurrentDevice,
    required this.hasActiveSession,
    this.firstTrustedAt,
    this.lastLoginAt,
    this.trustExpiresAt,
  });

  final String deviceRecordId;
  final String deviceName;
  final String deviceModel;
  final String osName;
  final String clientPlatform;
  final bool isPrimary;
  final bool isCurrentDevice;
  final bool hasActiveSession;
  final DateTime? firstTrustedAt;
  final DateTime? lastLoginAt;
  final DateTime? trustExpiresAt;

  factory DriverTrustedDevice.fromJson(Map<String, dynamic> json) {
    return DriverTrustedDevice(
      deviceRecordId: (json['deviceRecordId'] ?? '').toString(),
      deviceName: (json['deviceName'] ?? '').toString(),
      deviceModel: (json['deviceModel'] ?? '').toString(),
      osName: (json['osName'] ?? '').toString(),
      clientPlatform: (json['clientPlatform'] ?? '').toString(),
      isPrimary: json['isPrimary'] as bool? ?? false,
      isCurrentDevice: json['isCurrentDevice'] as bool? ?? false,
      hasActiveSession: json['hasActiveSession'] as bool? ?? false,
      firstTrustedAt: json['firstTrustedAt'] != null
          ? DateTime.tryParse(json['firstTrustedAt'].toString())
          : null,
      lastLoginAt: json['lastLoginAt'] != null
          ? DateTime.tryParse(json['lastLoginAt'].toString())
          : null,
      trustExpiresAt: json['trustExpiresAt'] != null
          ? DateTime.tryParse(json['trustExpiresAt'].toString())
          : null,
    );
  }
}

class DriverLoginOutcome {
  const DriverLoginOutcome({
    this.envelope,
    this.requiresDeviceOtp = false,
    this.challengeId,
  });

  final IdentityAuthEnvelope? envelope;
  final bool requiresDeviceOtp;
  final String? challengeId;
}

class DriverActiveTerms {
  const DriverActiveTerms({
    required this.id,
    required this.versionCode,
    required this.titleAr,
    required this.titleEn,
    required this.contentAr,
    required this.contentEn,
  });

  final String id;
  final String versionCode;
  final String titleAr;
  final String titleEn;
  final String contentAr;
  final String contentEn;

  String localizedTitle(String languageCode) {
    final isAr = languageCode.trim().toLowerCase() != 'en';
    final primary = isAr ? titleAr : titleEn;
    return primary.trim().isNotEmpty ? primary.trim() : (isAr ? titleEn : titleAr).trim();
  }

  String localizedContent(String languageCode) {
    final isAr = languageCode.trim().toLowerCase() != 'en';
    final primary = isAr ? contentAr : contentEn;
    return primary.trim().isNotEmpty ? primary.trim() : (isAr ? contentEn : contentAr).trim();
  }
}

/// Real HTTP authentication repository for DriverApp (`DRIVER_APP` portal).
class DriverAuthRepository {
  DriverAuthRepository({
    http.Client? client,
    DeviceInfoService? deviceInfoService,
    Duration requestTimeout = const Duration(seconds: 15),
  })  : _client = client ?? http.Client(),
        _deviceInfoService = deviceInfoService ?? DeviceInfoService.instance,
        _timeout = requestTimeout;

  final http.Client _client;
  final DeviceInfoService _deviceInfoService;
  final Duration _timeout;

  Map<String, String> _headers(String languageCode, String? deviceId) {
    final lang = languageCode.trim().toLowerCase() == 'en' ? 'en' : 'ar';
    return <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Accept-Language': lang,
      ..._deviceInfoService.currentMetadataSync.toHeaders(),
      if (deviceId != null && deviceId.trim().isNotEmpty)
        'X-Device-Id': deviceId.trim(),
    };
  }

  Future<DriverAuthResult<List<CountryCodeOption>>> syncCountries({
    required String languageCode,
  }) async {
    return _safe(() async {
      final res = await _client
          .get(AppApiConfig.countriesUri(), headers: _headers(languageCode, null))
          .timeout(_timeout);
      if (res.statusCode >= 200 && res.statusCode < 300) {
        final decoded = jsonDecode(res.body);
        if (decoded is Map<String, dynamic> && decoded['data'] is List) {
          final rawList = decoded['data'] as List;
          final list = rawList
              .whereType<Map<String, dynamic>>()
              .map(CountryCodeOption.fromJson)
              .toList();
          CountryCodeOption.setSupported(list);
          unawaited(CountryCodeOption.cacheRawList(rawList));
          return DriverAuthOk(list);
        }
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Failed',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<DriverLoginOutcome>> loginWithPassword({
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.loginUri(),
            headers: _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'portalCode': AppApiConfig.portalCode,
              'countryCode': countryCode,
              'phoneNumber': phoneNumber,
              'password': password,
            }),
          )
          .timeout(_timeout);

      final decoded = _tryJson(res.body);
      final data = decoded?['data'];
      if (decoded?['code']?.toString() ==
          'Identity.Auth.Login.DeviceOtpRequired') {
        return DriverAuthOk(
          DriverLoginOutcome(
            requiresDeviceOtp: true,
            challengeId: data is Map<String, dynamic>
                ? data['challengeId']?.toString()
                : null,
          ),
        );
      }
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false &&
          data is Map<String, dynamic>) {
        if (data['requiresDeviceOtp'] == true) {
          return DriverAuthOk(
            DriverLoginOutcome(
              requiresDeviceOtp: true,
              challengeId: data['challengeId']?.toString(),
            ),
          );
        }
        final env = IdentityAuthEnvelope.tryParseResponseBody(res.body);
        if (env != null) {
          return DriverAuthOk(DriverLoginOutcome(envelope: env));
        }
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Login failed',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<IdentityAuthEnvelope>> verifyDeviceOtp({
    required String countryCode,
    required String phoneNumber,
    required String otpCode,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.verifyDeviceOtpUri(),
            headers: _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'portalCode': AppApiConfig.portalCode,
              'countryCode': countryCode.trim(),
              'phoneNumber': phoneNumber.trim(),
              'code': otpCode.trim(),
            }),
          )
          .timeout(_timeout);
      final env = IdentityAuthEnvelope.tryParseResponseBody(res.body);
      if (res.statusCode >= 200 && res.statusCode < 300 && env != null) {
        return DriverAuthOk(env);
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'OTP verification failed',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<DriverActiveTerms>> fetchActiveTerms({
    String targetRole = 'DRIVER',
    required String languageCode,
  }) {
    return _safe(() async {
      final res = await _client
          .get(
            AppApiConfig.termsActiveUri(targetRole: targetRole),
            headers: _headers(languageCode, null),
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      final data = decoded?['data'];
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false &&
          data is Map<String, dynamic>) {
        final id = (data['id'] ?? '').toString();
        if (id.isNotEmpty) {
          return DriverAuthOk(
            DriverActiveTerms(
              id: id,
              versionCode: (data['versionCode'] ?? '').toString(),
              titleAr: (data['titleAr'] ?? '').toString(),
              titleEn: (data['titleEn'] ?? '').toString(),
              contentAr: (data['contentAr'] ?? '').toString(),
              contentEn: (data['contentEn'] ?? '').toString(),
            ),
          );
        }
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Failed to load terms',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<String>> fetchActiveTermsId({
    String targetRole = 'DRIVER',
    required String languageCode,
  }) async {
    final res = await fetchActiveTerms(
      targetRole: targetRole,
      languageCode: languageCode,
    );
    return switch (res) {
      DriverAuthOk<DriverActiveTerms>(:final value) => DriverAuthOk(value.id),
      DriverAuthFailure<DriverActiveTerms>(
        :final message,
        :final code,
        :final isNetworkError,
      ) =>
        DriverAuthFailure(
          message,
          code: code,
          isNetworkError: isNetworkError,
        ),
    };
  }

  Future<DriverAuthResult<DriverOtpChallenge>> startRegistration({
    required String firstName,
    required String secondName,
    required String thirdName,
    required String lastName,
    required String countryCode,
    required String phoneNumber,
    required String termsVersionId,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.registerUri(),
            headers: _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'portalCode': AppApiConfig.portalCode,
              'firstName': firstName.trim(),
              'secondName': secondName.trim(),
              'thirdName': thirdName.trim(),
              'lastName': lastName.trim(),
              'countryCode': countryCode.trim(),
              'phoneNumber': phoneNumber.trim(),
              'termsVersionId': termsVersionId,
              'preferredLanguage': languageCode,
            }),
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      final data = decoded?['data'];
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false &&
          data is Map<String, dynamic>) {
        return DriverAuthOk(
          DriverOtpChallenge(
            challengeId: (data['challengeId'] ?? '').toString(),
            otpLength: (data['otpLength'] as num?)?.toInt() ?? 6,
            resendCooldownSeconds:
                (data['resendCooldownSeconds'] as num?)?.toInt() ?? 60,
            devPreviewCode: data['devPreviewCode'] as String?,
          ),
        );
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Registration failed',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<DriverOtpChallenge>> resendOtp({
    required String countryCode,
    required String phoneNumber,
    required String purpose,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.resendOtpUri(),
            headers: _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'portalCode': AppApiConfig.portalCode,
              'countryCode': countryCode.trim(),
              'phoneNumber': phoneNumber.trim(),
              'purpose': purpose,
            }),
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      final data = decoded?['data'];
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false &&
          data is Map<String, dynamic>) {
        return DriverAuthOk(
          DriverOtpChallenge(
            challengeId: (data['challengeId'] ?? '').toString(),
            otpLength: (data['otpLength'] as num?)?.toInt() ?? 6,
            resendCooldownSeconds:
                (data['resendCooldownSeconds'] as num?)?.toInt() ?? 60,
            devPreviewCode: data['devPreviewCode'] as String?,
          ),
        );
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Failed to resend OTP',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<DriverVerifyOtpResult>> verifyOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String purpose,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.verifyOtpUri(),
            headers: _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'portalCode': AppApiConfig.portalCode,
              'countryCode': countryCode.trim(),
              'phoneNumber': phoneNumber.trim(),
              'code': code.trim(),
              'purpose': purpose,
            }),
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      final data = decoded?['data'];
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false &&
          data is Map<String, dynamic>) {
        return DriverAuthOk(
          DriverVerifyOtpResult(
            setupToken: data['setupToken']?.toString(),
            passwordMinLength:
                (data['passwordMinLength'] as num?)?.toInt() ?? 8,
          ),
        );
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Invalid OTP code',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<IdentityAuthEnvelope>> setPassword({
    required String setupToken,
    required String password,
    required String confirmPassword,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.setPasswordUri(),
            headers: _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'setupToken': setupToken,
              'password': password,
              'confirmPassword': confirmPassword,
            }),
          )
          .timeout(_timeout);
      final env = IdentityAuthEnvelope.tryParseResponseBody(res.body);
      if (res.statusCode >= 200 && res.statusCode < 300 && env != null) {
        return DriverAuthOk(env);
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Failed to set password',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<DriverOtpChallenge>> startForgotPassword({
    required String countryCode,
    required String phoneNumber,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.forgotPasswordStartUri(),
            headers: _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'portalCode': AppApiConfig.portalCode,
              'countryCode': countryCode,
              'phoneNumber': phoneNumber,
            }),
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      final data = decoded?['data'];
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false &&
          data is Map<String, dynamic>) {
        return DriverAuthOk(
          DriverOtpChallenge(
            challengeId: (data['challengeId'] ?? '').toString(),
            otpLength: (data['otpLength'] as num?)?.toInt() ?? 6,
            resendCooldownSeconds:
                (data['resendCooldownSeconds'] as num?)?.toInt() ?? 60,
          ),
        );
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Forgot password request failed',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<DriverVerifyOtpResult>> verifyForgotPasswordOtp({
    required String countryCode,
    required String phoneNumber,
    required String otpCode,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.forgotPasswordVerifyOtpUri(),
            headers: _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'portalCode': AppApiConfig.portalCode,
              'countryCode': countryCode.trim(),
              'phoneNumber': phoneNumber.trim(),
              'code': otpCode.trim(),
            }),
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      final data = decoded?['data'];
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false &&
          data is Map<String, dynamic>) {
        final setupToken = (data['setupToken'] ?? data['resetToken'])?.toString();
        return DriverAuthOk(
          DriverVerifyOtpResult(
            resetToken: setupToken,
            setupToken: setupToken,
          ),
        );
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Invalid OTP code',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<void>> resetForgotPassword({
    required String resetToken,
    required String newPassword,
    String? confirmPassword,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.forgotPasswordResetUri(),
            headers: _headers(languageCode, deviceId),
            body: jsonEncode(<String, dynamic>{
              'setupToken': resetToken,
              'password': newPassword,
              'confirmPassword': confirmPassword ?? newPassword,
            }),
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false) {
        return const DriverAuthOk(null);
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Password reset failed',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<List<DriverTrustedDevice>>> listTrustedDevices({
    required String accessToken,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .get(
            AppApiConfig.devicesUri(),
            headers: <String, String>{
              ..._headers(languageCode, deviceId),
              if (accessToken.isNotEmpty)
                'Authorization': 'Bearer $accessToken',
            },
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false) {
        final rawList = decoded?['data'] as List<dynamic>? ?? const <dynamic>[];
        return DriverAuthOk(
          rawList
              .whereType<Map<String, dynamic>>()
              .map(DriverTrustedDevice.fromJson)
              .toList(growable: false),
        );
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Failed to load trusted devices',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<void>> promotePrimaryDevice({
    required String accessToken,
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.devicePromotePrimaryUri(deviceRecordId),
            headers: <String, String>{
              ..._headers(languageCode, deviceId),
              if (accessToken.isNotEmpty)
                'Authorization': 'Bearer $accessToken',
            },
            body: jsonEncode(<String, dynamic>{
              'currentPassword': currentPassword,
            }),
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false) {
        return const DriverAuthOk(null);
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Failed to promote primary device',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<void>> removeTrustedDevice({
    required String accessToken,
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .delete(
            AppApiConfig.deviceRemoveUri(deviceRecordId),
            headers: <String, String>{
              ..._headers(languageCode, deviceId),
              if (accessToken.isNotEmpty)
                'Authorization': 'Bearer $accessToken',
            },
            body: jsonEncode(<String, dynamic>{
              'currentPassword': currentPassword,
            }),
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false) {
        return const DriverAuthOk(null);
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Failed to remove trusted device',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<void>> logoutOtherDevices({
    required String accessToken,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.devicesLogoutOthersUri(),
            headers: <String, String>{
              ..._headers(languageCode, deviceId),
              if (accessToken.isNotEmpty)
                'Authorization': 'Bearer $accessToken',
            },
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false) {
        return const DriverAuthOk(null);
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Failed to sign out of other devices',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<void>> changePassword({
    required String accessToken,
    required String currentPassword,
    required String newPassword,
    required String confirmNewPassword,
    required String languageCode,
    String? deviceId,
    String? refreshToken,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.changePasswordUri(),
            headers: <String, String>{
              ..._headers(languageCode, deviceId),
              'Authorization': 'Bearer $accessToken',
            },
            body: jsonEncode(<String, dynamic>{
              'currentPassword': currentPassword,
              'newPassword': newPassword,
              'confirmNewPassword': confirmNewPassword,
              if (refreshToken != null && refreshToken.isNotEmpty)
                'refreshToken': refreshToken,
            }),
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false) {
        return const DriverAuthOk(null);
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Password change failed',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<void>> requestAccountDeletion({
    required String accessToken,
    required String currentPassword,
    required String? reason,
    required String languageCode,
    String? deviceId,
    String? refreshToken,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.requestDeletionUri(),
            headers: <String, String>{
              ..._headers(languageCode, deviceId),
              'Authorization': 'Bearer $accessToken',
            },
            body: jsonEncode(<String, dynamic>{
              'currentPassword': currentPassword,
              'reason': reason,
              if (refreshToken != null && refreshToken.isNotEmpty)
                'refreshToken': refreshToken,
            }),
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false) {
        return const DriverAuthOk(null);
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Deletion request failed',
        languageCode: languageCode,
      );
    });
  }

  Future<DriverAuthResult<void>> cancelAccountDeletion({
    required String accessToken,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.cancelDeletionUri(),
            headers: <String, String>{
              ..._headers(languageCode, deviceId),
              'Authorization': 'Bearer $accessToken',
            },
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false) {
        return const DriverAuthOk(null);
      }
      return _failureFromResponse(
        res,
        fallbackMessage: 'Cancel deletion request failed',
        languageCode: languageCode,
      );
    });
  }

  DriverAuthFailure<T> _failureFromResponse<T>(
    http.Response res, {
    required String fallbackMessage,
    required String languageCode,
  }) {
    final code = _extractCode(res.body) ??
        (res.statusCode == 429 ? 'http.429' : null);
    if (res.statusCode == 429) {
      final retryAfter = parseRetryAfterSeconds(res.headers);
      return DriverAuthFailure<T>(
        resolveRateLimitMessage(
          languageCode: languageCode,
          retryAfterSeconds: retryAfter,
        ),
        code: code,
        retryAfterSeconds: retryAfter,
      );
    }
    return DriverAuthFailure<T>(
      extractApiMessage(res.body) ?? fallbackMessage,
      code: code,
    );
  }

  String? _extractCode(String body) {
    return _tryJson(body)?['code']?.toString();
  }

  Map<String, dynamic>? _tryJson(String body) {
    if (body.trim().isEmpty) return null;
    try {
      final decoded = jsonDecode(body);
      return decoded is Map<String, dynamic> ? decoded : null;
    } catch (_) {
      return null;
    }
  }

  Future<DriverAuthResult<T>> _safe<T>(
    Future<DriverAuthResult<T>> Function() fn,
  ) async {
    try {
      await _deviceInfoService.getMetadata();
      return await fn();
    } on TransientNetworkException {
      return const DriverAuthFailure('Network unreachable', isNetworkError: true);
    } on TimeoutException {
      return const DriverAuthFailure('Request timed out', isNetworkError: true);
    } on SocketException {
      return const DriverAuthFailure('Network unreachable', isNetworkError: true);
    } on http.ClientException {
      return const DriverAuthFailure('Network error', isNetworkError: true);
    } on SessionReauthRequiredException catch (e) {
      return DriverAuthFailure(e.message, code: 'reauth.required');
    } on SecurityBlockException catch (e) {
      return DriverAuthFailure(e.message, code: 'http.403');
    } on RevokeTokenException {
      return const DriverAuthFailure('', code: 'http.401');
    }
  }
}
