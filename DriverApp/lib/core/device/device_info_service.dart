import 'dart:async';
import 'dart:io';

import 'package:device_info_plus/device_info_plus.dart';
import 'package:device_marketing_names/device_marketing_names.dart';
import 'package:flutter/foundation.dart';

import 'package:driver_app/core/config/app_api_config.dart';

/// Immutable snapshot of the current device metadata sent in auth/device headers.
class DeviceMetadata {
  const DeviceMetadata({
    required this.deviceName,
    required this.deviceModel,
    required this.osName,
    required this.clientPlatform,
  });

  final String deviceName;
  final String deviceModel;
  final String osName;
  final String clientPlatform;

  Map<String, String> toHeaders() {
    return <String, String>{
      'X-Client-Platform': clientPlatform,
      if (deviceName.trim().isNotEmpty) 'X-Device-Name': deviceName.trim(),
      if (deviceModel.trim().isNotEmpty) 'X-Device-Model': deviceModel.trim(),
      if (osName.trim().isNotEmpty) 'X-Device-Os': osName.trim(),
    };
  }
}

/// Resolves and caches real device metadata (`deviceName`, `deviceModel`, `osName`, `clientPlatform`)
/// with safe fallbacks for tests and unsupported desktop platforms.
class DeviceInfoService {
  factory DeviceInfoService({
    DeviceInfoPlugin? deviceInfoPlugin,
    DeviceMarketingNames? marketingNames,
    Future<DeviceMetadata> Function()? customResolver,
  }) =>
      DeviceInfoService._(
        deviceInfoPlugin: deviceInfoPlugin,
        marketingNames: marketingNames,
        customResolver: customResolver,
      );

  DeviceInfoService._({
    this.deviceInfoPlugin,
    this.marketingNames,
    this.customResolver,
  });

  static final DeviceInfoService instance = DeviceInfoService();

  final DeviceInfoPlugin? deviceInfoPlugin;
  final DeviceMarketingNames? marketingNames;
  final Future<DeviceMetadata> Function()? customResolver;

  DeviceMetadata? _cached;
  Future<DeviceMetadata>? _inFlight;

  /// Returns cached metadata synchronously if already resolved, otherwise a safe fallback.
  DeviceMetadata get currentMetadataSync => _cached ?? _fallbackMetadata();

  /// Resolves and caches the current device metadata. Concurrent callers share the same future.
  Future<DeviceMetadata> getMetadata() {
    final existing = _cached;
    if (existing != null) {
      return SynchronousFuture<DeviceMetadata>(existing);
    }
    return _inFlight ??= _resolveAndCache();
  }

  /// Clears the cached metadata (useful in tests).
  @visibleForTesting
  void resetCache() {
    _cached = null;
    _inFlight = null;
  }

  Future<DeviceMetadata> _resolveAndCache() async {
    try {
      final resolved = customResolver != null
          ? await customResolver!()
          : await _resolveFromPlatform();
      _cached = resolved;
      return resolved;
    } catch (_) {
      final fallback = _fallbackMetadata();
      _cached = fallback;
      return fallback;
    } finally {
      _inFlight = null;
    }
  }

  Future<DeviceMetadata> _resolveFromPlatform() async {
    final clientPlatform = AppApiConfig.clientPlatformHeaderValue;
    final plugin = deviceInfoPlugin ?? DeviceInfoPlugin();
    final marketing = marketingNames ?? DeviceMarketingNames();

    if (kIsWeb) {
      try {
        final web = await plugin.webBrowserInfo;
        final browser = web.browserName.name.trim();
        final platform = (web.platform ?? '').trim();
        final name = browser.isNotEmpty
            ? (platform.isNotEmpty ? '$browser · $platform' : browser)
            : 'Web Browser';
        return DeviceMetadata(
          deviceName: _truncate(name, 120),
          deviceModel: _truncate(browser, 120),
          osName: _truncate(platform.isNotEmpty ? platform : 'Web', 60),
          clientPlatform: clientPlatform,
        );
      } catch (_) {
        return _fallbackMetadata();
      }
    }

    if (Platform.isAndroid) {
      try {
        final android = await plugin.androidInfo;
        final model = android.model.trim();
        final manufacturer = android.manufacturer.trim();
        final osDeviceName = android.name.trim();
        final release = android.version.release.trim();
        final osName = release.isNotEmpty ? 'Android $release' : 'Android';
        final marketingName = await _safeMarketingName(
          marketing,
          DeviceType.android,
          model,
        );
        final resolvedName = _formatAndroidName(
          osDeviceName: osDeviceName,
          marketingName: marketingName,
          manufacturer: manufacturer,
          model: model,
        );
        return DeviceMetadata(
          deviceName: _truncate(resolvedName, 120),
          deviceModel: _truncate(model, 120),
          osName: _truncate(osName, 60),
          clientPlatform: clientPlatform,
        );
      } catch (_) {
        return _fallbackMetadata();
      }
    }

    if (Platform.isIOS) {
      try {
        final ios = await plugin.iosInfo;
        final machine = ios.utsname.machine.trim();
        final sysVersion = ios.systemVersion.trim();
        final osName = sysVersion.isNotEmpty ? 'iOS $sysVersion' : 'iOS';
        final marketingName = await _safeMarketingName(
          marketing,
          DeviceType.ios,
          machine,
        );
        final fallbackIosName = ios.modelName.trim().isNotEmpty
            ? ios.modelName.trim()
            : (ios.name.trim().isNotEmpty ? ios.name.trim() : ios.model.trim());
        final resolvedName =
            marketingName.isNotEmpty && marketingName != machine
                ? marketingName
                : (fallbackIosName.isNotEmpty ? fallbackIosName : 'iPhone');
        return DeviceMetadata(
          deviceName: _truncate(resolvedName, 120),
          deviceModel: _truncate(
            machine.isNotEmpty ? machine : ios.model.trim(),
            120,
          ),
          osName: _truncate(osName, 60),
          clientPlatform: clientPlatform,
        );
      } catch (_) {
        return _fallbackMetadata();
      }
    }

    return _fallbackMetadata();
  }

  Future<String> _safeMarketingName(
    DeviceMarketingNames marketing,
    DeviceType type,
    String model,
  ) async {
    try {
      if (model.isNotEmpty) {
        final byModel = marketing.getSingleNameFromModel(type, model).trim();
        if (byModel.isNotEmpty && byModel != model) {
          return byModel;
        }
      }
      final current = (await marketing.getSingleName()).trim();
      return current;
    } catch (_) {
      return '';
    }
  }

  String _formatAndroidName({
    required String osDeviceName,
    required String marketingName,
    required String manufacturer,
    required String model,
  }) {
    final normalizedOsName = osDeviceName.trim();
    if (normalizedOsName.isNotEmpty &&
        normalizedOsName.toLowerCase() != model.toLowerCase() &&
        normalizedOsName.toLowerCase() != 'android' &&
        normalizedOsName.toLowerCase() != 'localhost') {
      return normalizedOsName;
    }
    if (marketingName.isNotEmpty && marketingName != model) {
      return marketingName;
    }
    if (manufacturer.isNotEmpty && model.isNotEmpty) {
      final lowerModel = model.toLowerCase();
      final lowerMfg = manufacturer.toLowerCase();
      if (lowerModel.startsWith(lowerMfg)) {
        return model;
      }
      final capitalizedMfg =
          manufacturer[0].toUpperCase() + manufacturer.substring(1);
      return '$capitalizedMfg $model';
    }
    if (model.isNotEmpty) return model;
    if (manufacturer.isNotEmpty) return manufacturer;
    return 'Android Device';
  }

  DeviceMetadata _fallbackMetadata() {
    final platform = AppApiConfig.clientPlatformHeaderValue;
    final osName = kIsWeb
        ? 'Web'
        : Platform.isAndroid
            ? 'Android'
            : Platform.isIOS
                ? 'iOS'
                : Platform.operatingSystem;
    return DeviceMetadata(
      deviceName: kIsWeb ? 'Web Browser' : 'Hamoola Driver ($osName)',
      deviceModel: kIsWeb ? 'Web' : Platform.operatingSystem,
      osName: _truncate(osName, 60),
      clientPlatform: platform,
    );
  }

  static String _truncate(String value, int maxLength) {
    final trimmed = value.trim();
    if (trimmed.length <= maxLength) return trimmed;
    return trimmed.substring(0, maxLength);
  }
}
