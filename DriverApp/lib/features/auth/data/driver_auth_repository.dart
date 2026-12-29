import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:driver_app/core/config/app_api_config.dart';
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
  const DriverAuthFailure(this.message, {this.code, this.isNetworkError = false});
  final String message;
  final String? code;
  final bool isNetworkError;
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

class DriverSessionItem {
  const DriverSessionItem({
    required this.tokenFamilyId,
    required this.deviceName,
    required this.platform,
    required this.isCurrent,
    this.isPrimaryDevice = false,
    this.lastActiveAt,
  });

  final String tokenFamilyId;
  final String deviceName;
  final String platform;
  final bool isCurrent;
  final bool isPrimaryDevice;
  final DateTime? lastActiveAt;

  factory DriverSessionItem.fromJson(Map<String, dynamic> json) {
    return DriverSessionItem(
      tokenFamilyId: (json['tokenFamilyId'] ?? '').toString(),
      deviceName: (json['deviceName'] ?? json['deviceId'] ?? '').toString(),
      platform: (json['clientPlatform'] ?? json['platform'] ?? '').toString(),
      isCurrent: json['isCurrentSession'] as bool? ??
          json['isCurrent'] as bool? ??
          false,
      isPrimaryDevice: json['isPrimaryDevice'] as bool? ?? false,
      lastActiveAt: json['lastActiveAt'] != null
          ? DateTime.tryParse(json['lastActiveAt'].toString())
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
    Duration requestTimeout = const Duration(seconds: 15),
  })  : _client = client ?? http.Client(),
        _timeout = requestTimeout;

  final http.Client _client;
  final Duration _timeout;

  Map<String, String> _headers(String languageCode, String? deviceId) {
    final lang = languageCode.trim().toLowerCase() == 'en' ? 'en' : 'ar';
    return <String, String>{
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Accept-Language': lang,
      'X-Client-Platform': AppApiConfig.clientPlatformHeaderValue,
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
      return DriverAuthFailure(extractApiMessage(res.body) ?? 'Failed');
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Login failed',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'OTP verification failed',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Failed to load terms',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Registration failed',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Failed to resend OTP',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Invalid OTP code',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Failed to set password',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Forgot password request failed',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Invalid OTP code',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Password reset failed',
        code: _extractCode(res.body),
      );
    });
  }

  Future<DriverAuthResult<List<DriverSessionItem>>> listSessions({
    required String accessToken,
    required String languageCode,
    String? refreshToken,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .get(
            AppApiConfig.sessionsUri(),
            headers: <String, String>{
              ..._headers(languageCode, deviceId),
              'Authorization': 'Bearer $accessToken',
              if (refreshToken != null && refreshToken.trim().isNotEmpty)
                'X-Refresh-Token': refreshToken.trim(),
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
              .map(DriverSessionItem.fromJson)
              .toList(growable: false),
        );
      }
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Failed to load sessions',
        code: _extractCode(res.body),
      );
    });
  }

  Future<DriverAuthResult<void>> revokeSession({
    required String accessToken,
    required String tokenFamilyId,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .delete(
            AppApiConfig.sessionRevokeUri(tokenFamilyId),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Failed to revoke session',
        code: _extractCode(res.body),
      );
    });
  }

  Future<DriverAuthResult<void>> revokeOtherSessions({
    required String accessToken,
    required String languageCode,
    String? refreshToken,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .delete(
            AppApiConfig.sessionsRevokeOthersUri(),
            headers: <String, String>{
              ..._headers(languageCode, deviceId),
              'Authorization': 'Bearer $accessToken',
              if (refreshToken != null && refreshToken.trim().isNotEmpty)
                'X-Refresh-Token': refreshToken.trim(),
            },
          )
          .timeout(_timeout);
      final decoded = _tryJson(res.body);
      if (res.statusCode >= 200 &&
          res.statusCode < 300 &&
          decoded?['success'] != false) {
        return const DriverAuthOk(null);
      }
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Failed to revoke other sessions',
        code: _extractCode(res.body),
      );
    });
  }

  Future<DriverAuthResult<void>> setPrimaryDevice({
    required String accessToken,
    required String currentPassword,
    required String languageCode,
    String? deviceId,
  }) {
    return _safe(() async {
      final res = await _client
          .post(
            AppApiConfig.sessionsSetPrimaryUri(),
            headers: <String, String>{
              ..._headers(languageCode, deviceId),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Failed to set primary device',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Password change failed',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Deletion request failed',
        code: _extractCode(res.body),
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
      return DriverAuthFailure(
        extractApiMessage(res.body) ?? 'Cancel deletion request failed',
        code: _extractCode(res.body),
      );
    });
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
      return await fn();
    } on TransientNetworkException {
      return const DriverAuthFailure('Network unreachable', isNetworkError: true);
    } on TimeoutException {
      return const DriverAuthFailure('Request timed out', isNetworkError: true);
    } on SocketException {
      return const DriverAuthFailure('Network unreachable', isNetworkError: true);
    } on http.ClientException {
      return const DriverAuthFailure('Network error', isNetworkError: true);
    } on SecurityBlockException catch (e) {
      return DriverAuthFailure(e.message, code: 'http.403');
    } on RevokeTokenException {
      return const DriverAuthFailure('', code: 'http.401');
    }
  }
}
