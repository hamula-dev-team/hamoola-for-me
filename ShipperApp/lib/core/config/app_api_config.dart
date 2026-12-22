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
    if (apiBaseUrlDefine.isNotEmpty) {
      return apiBaseUrlDefine.endsWith('/')
          ? apiBaseUrlDefine.substring(0, apiBaseUrlDefine.length - 1)
          : apiBaseUrlDefine;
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
  static Uri sessionsUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/sessions');
  static Uri revokeSessionUri(String tokenFamilyId) => Uri.parse(
        '$baseUrl/api/v1/identity/auth/sessions/${Uri.encodeComponent(tokenFamilyId)}',
      );
  static Uri primaryDeviceUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/primary-device');
  static Uri changePasswordUri() =>
      Uri.parse('$baseUrl/api/v1/identity/auth/change-password');
  static Uri requestDeletionUri() =>
      Uri.parse('$baseUrl/api/v1/identity/account/deletion/request');
  static Uri cancelDeletionUri() =>
      Uri.parse('$baseUrl/api/v1/identity/account/deletion/cancel');
  static Uri refreshUri() => Uri.parse('$baseUrl/api/v1/identity/auth/refresh');
  static Uri logoutUri() => Uri.parse('$baseUrl/api/v1/identity/auth/logout');
  static Uri meUri() => Uri.parse('$baseUrl/api/v1/identity/auth/me');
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
