import 'package:flutter/foundation.dart';

/// Environment-aware API and client metadata configuration for ShipperApp.
abstract final class AppApiConfig {
  static const String portalCode = 'SHIPPER_APP';
  static const String hasRunBeforePrefKey = 'hamoola_shipper_has_run_before';
  static const String apiBaseUrlDefine = String.fromEnvironment(
    'HAMOOLA_API_BASE_URL',
  );

  /// Base HTTP URL targeting the Hamoola-Backend host for mobile clients.
  static String get baseUrl {
    final defined = apiBaseUrlDefine.trim();
    if (defined.isNotEmpty) {
      return defined.endsWith('/')
          ? defined.substring(0, defined.length - 1)
          : defined;
    }

    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:5232';
    }

    return 'http://localhost:5232';
  }

  static Uri authPolicyUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/policy');
  static Uri termsActiveUri({String targetRole = 'SHIPPER'}) =>
      Uri.parse('$baseUrl/api/v1/identity/terms/active?targetRole=$targetRole');
  static Uri registerUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/register');
  static Uri resendOtpUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/resend-otp');
  static Uri verifyOtpUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/verify-otp');
  static Uri setPasswordUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/set-password');
  static Uri loginUri() => Uri.parse('$baseUrl/api/v1/identity/auth/login');
  static Uri verifyDeviceOtpUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/verify-device-otp');
  static Uri devicesUri() => Uri.parse('$baseUrl/api/v1/identity/devices');
  static Uri promotePrimaryDeviceUri(String deviceRecordId) => Uri.parse(
        '$baseUrl/api/v1/identity/devices/${Uri.encodeComponent(deviceRecordId)}/promote-primary',
      );
  static Uri removeDeviceUri(String deviceRecordId) => Uri.parse(
        '$baseUrl/api/v1/identity/devices/${Uri.encodeComponent(deviceRecordId)}',
      );
  static Uri logoutOtherDevicesUri() =>
      Uri.parse('$baseUrl/api/v1/identity/devices/logout-others');
  static Uri changePasswordUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/change-password');
  static Uri requestDeletionUri() =>
      Uri.parse('$baseUrl/api/v1/identity/account/deletion/request');
  static Uri cancelDeletionUri() =>
      Uri.parse('$baseUrl/api/v1/identity/account/deletion/cancel');
  static Uri refreshUri() => Uri.parse('$baseUrl/api/v1/identity/auth/refresh');
  static Uri logoutUri() => Uri.parse('$baseUrl/api/v1/identity/auth/logout');
  static Uri meUri() => Uri.parse('$baseUrl/api/v1/identity/auth/me');
  static Uri portalEventsHubUri() => Uri.parse('$baseUrl/hubs/portal-events');
  static Uri forgotPasswordStartUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/forgot-password/start');
  static Uri forgotPasswordVerifyOtpUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/forgot-password/verify-otp');
  static Uri forgotPasswordResetUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/forgot-password/reset');
  static Uri nationalitiesUri({bool includeInactive = false}) => Uri.parse(
        '$baseUrl/api/v1/identity/nationalities'
        '${includeInactive ? '?includeInactive=true' : ''}',
      );
  static Uri countriesUri() => Uri.parse('$baseUrl/api/v1/identity/countries');
  static Uri verificationPersonalIdMeUri() =>
      Uri.parse('$baseUrl/api/v1/verification/personal-id/me');
  static Uri verificationPersonalIdSubmitUri() =>
      Uri.parse('$baseUrl/api/v1/verification/personal-id/submit');
  static Uri verificationCompanyMeUri() =>
      Uri.parse('$baseUrl/api/v1/verification/company/me');
  static Uri verificationCompanySubmitUri() =>
      Uri.parse('$baseUrl/api/v1/verification/company/submit');
  static Uri verificationDocumentStreamUri(String attachmentId) => Uri.parse(
        '$baseUrl/api/v1/verification/documents/${Uri.encodeComponent(attachmentId)}/stream',
      );

  static Uri resolveUri(String pathOrUrl) {
    final trimmed = pathOrUrl.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      final parsed = Uri.parse(trimmed);
      final base = Uri.parse(baseUrl);
      if (base.scheme == 'https' &&
          parsed.scheme == 'http' &&
          parsed.host == base.host) {
        return parsed.replace(
          scheme: 'https',
          port: base.hasPort ? base.port : null,
        );
      }
      return parsed;
    }
    final normalized = trimmed.startsWith('/') ? trimmed : '/$trimmed';
    return Uri.parse('$baseUrl$normalized');
  }

  /// Canonical X-Client-Platform header expected by Hamoola-Backend RefreshTokenCrypto.
  static String get clientPlatformHeaderValue {
    if (kIsWeb) return 'WEB';
    return switch (defaultTargetPlatform) {
      TargetPlatform.android => 'MOBILE_ANDROID',
      TargetPlatform.iOS => 'MOBILE_IOS',
      _ => 'MOBILE',
    };
  }
}
