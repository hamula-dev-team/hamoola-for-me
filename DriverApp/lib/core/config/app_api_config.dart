import 'package:flutter/foundation.dart';

/// Environment-aware API and client metadata configuration for DriverApp.
abstract final class AppApiConfig {
  static const String portalCode = 'DRIVER_APP';
  static const String hasRunBeforePrefKey = 'hamoola_driver_has_run_before';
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
      return 'http://10.0.2.2:5246';
    }

    return 'http://localhost:5246';
  }

  static Uri loginUri() => Uri.parse('$baseUrl/api/v1/identity/auth/login');
  static Uri refreshUri() => Uri.parse('$baseUrl/api/v1/identity/auth/refresh');
  static Uri logoutUri() => Uri.parse('$baseUrl/api/v1/identity/auth/logout');
  static Uri countriesUri() => Uri.parse('$baseUrl/api/v1/identity/countries');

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
