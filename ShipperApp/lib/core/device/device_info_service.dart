import 'dart:async';

import 'package:device_info_plus/device_info_plus.dart';
import 'package:device_marketing_names/device_marketing_names.dart';
import 'package:flutter/foundation.dart';

import 'package:shipper_app/core/config/app_api_config.dart';

/// Resolved hardware & OS metadata attached to ShipperApp auth and device requests.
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

/// Resolves and caches device marketing name, model, OS version, and client platform
/// using `device_info_plus` and `device_marketing_names` with safe test/unsupported fallbacks.
class DeviceInfoService {
  DeviceInfoService({
    DeviceInfoPlugin? deviceInfoPlugin,
    DeviceMarketingNames? marketingNames,
    Future<DeviceMetadata> Function()? resolver,
    TargetPlatform? platformOverride,
    bool? isWebOverride,
  })  : _deviceInfoPlugin = deviceInfoPlugin ?? DeviceInfoPlugin(),
        _marketingNames = marketingNames ?? DeviceMarketingNames(),
        _customResolver = resolver,
        _targetPlatformOverride = platformOverride,
        _webModeOverride = isWebOverride;

  final DeviceInfoPlugin _deviceInfoPlugin;
  final DeviceMarketingNames _marketingNames;
  final Future<DeviceMetadata> Function()? _customResolver;
  final TargetPlatform? _targetPlatformOverride;
  final bool? _webModeOverride;

  DeviceMetadata? _cached;
  Future<DeviceMetadata>? _inFlight;

  bool get isResolved => _cached != null;

  DeviceMetadata get current => _cached ?? _fallbackMetadata();

  Future<DeviceMetadata> resolve() {
    final cached = _cached;
    if (cached != null) return Future<DeviceMetadata>.value(cached);
    final inFlight = _inFlight;
    if (inFlight != null) return inFlight;

    final future = _resolveInternal().then((value) {
      _cached = value;
      return value;
    }).whenComplete(() {
      _inFlight = null;
    });
    _inFlight = future;
    return future;
  }

  Future<DeviceMetadata> _resolveInternal() async {
    final custom = _customResolver;
    if (custom != null) {
      try {
        return await custom();
      } catch (_) {
        return _fallbackMetadata();
      }
    }

    final isWeb = _webModeOverride ?? kIsWeb;
    final platform = _targetPlatformOverride ?? defaultTargetPlatform;

    if (isWeb) {
      try {
        final web = await _deviceInfoPlugin.webBrowserInfo;
        final browserName = web.browserName.name.trim();
        final platformName = (web.platform ?? '').trim();
        return DeviceMetadata(
          deviceName: browserName.isNotEmpty ? browserName : 'Web Browser',
          deviceModel: platformName.isNotEmpty ? platformName : 'Web',
          osName: platformName.isNotEmpty ? platformName : 'Web',
          clientPlatform: 'WEB',
        );
      } catch (_) {
        return const DeviceMetadata(
          deviceName: 'Web Browser',
          deviceModel: 'Web',
          osName: 'Web',
          clientPlatform: 'WEB',
        );
      }
    }

    if (platform == TargetPlatform.android) {
      try {
        final android = await _deviceInfoPlugin.androidInfo;
        final rawModel = android.model.trim();
        final rawBrand = android.brand.trim();
        final osDeviceName = android.name.trim();
        final marketing = _safeLookupMarketingName(DeviceType.android, rawModel);
        final resolvedName = _resolveAndroidName(
          osDeviceName: osDeviceName,
          marketingName: marketing,
          brand: rawBrand,
          model: rawModel,
        );
        final release = android.version.release.trim();
        return DeviceMetadata(
          deviceName: resolvedName,
          deviceModel: rawModel.isNotEmpty ? rawModel : 'Android',
          osName: release.isNotEmpty ? 'Android $release' : 'Android',
          clientPlatform: 'MOBILE_ANDROID',
        );
      } catch (_) {
        return _fallbackMetadata(platformOverride: TargetPlatform.android);
      }
    }

    if (platform == TargetPlatform.iOS) {
      try {
        final ios = await _deviceInfoPlugin.iosInfo;
        final machine = ios.utsname.machine.trim();
        final rawModel = machine.isNotEmpty ? machine : ios.model.trim();
        final marketing = _safeLookupMarketingName(DeviceType.ios, rawModel);
        final resolvedName = marketing.isNotEmpty
            ? marketing
            : (ios.name.trim().isNotEmpty ? ios.name.trim() : 'iPhone');
        final sysVersion = ios.systemVersion.trim();
        return DeviceMetadata(
          deviceName: resolvedName,
          deviceModel: rawModel.isNotEmpty ? rawModel : 'iPhone',
          osName: sysVersion.isNotEmpty ? 'iOS $sysVersion' : 'iOS',
          clientPlatform: 'MOBILE_IOS',
        );
      } catch (_) {
        return _fallbackMetadata(platformOverride: TargetPlatform.iOS);
      }
    }

    return _fallbackMetadata(platformOverride: platform);
  }

  String _safeLookupMarketingName(DeviceType type, String model) {
    if (model.trim().isEmpty) return '';
    try {
      return _marketingNames.getSingleNameFromModel(type, model).trim();
    } catch (_) {
      return '';
    }
  }

  String _resolveAndroidName({
    required String osDeviceName,
    required String marketingName,
    required String brand,
    required String model,
  }) {
    final normalizedOsName = osDeviceName.trim();
    if (normalizedOsName.isNotEmpty &&
        normalizedOsName.toLowerCase() != model.toLowerCase() &&
        normalizedOsName.toLowerCase() != 'android' &&
        normalizedOsName.toLowerCase() != 'localhost') {
      return normalizedOsName;
    }
    if (marketingName.isNotEmpty &&
        marketingName.toLowerCase() != model.toLowerCase()) {
      return marketingName;
    }
    if (brand.isNotEmpty && model.isNotEmpty) {
      final lowerModel = model.toLowerCase();
      final lowerBrand = brand.toLowerCase();
      return lowerModel.startsWith(lowerBrand) ? model : '$brand $model';
    }
    if (marketingName.isNotEmpty) return marketingName;
    if (model.isNotEmpty) return model;
    if (brand.isNotEmpty) return brand;
    return 'Android Device';
  }

  DeviceMetadata _fallbackMetadata({TargetPlatform? platformOverride}) {
    final isWeb = _webModeOverride ?? kIsWeb;
    if (isWeb) {
      return const DeviceMetadata(
        deviceName: 'Web Browser',
        deviceModel: 'Web',
        osName: 'Web',
        clientPlatform: 'WEB',
      );
    }
    final platform =
        platformOverride ?? _targetPlatformOverride ?? defaultTargetPlatform;
    return switch (platform) {
      TargetPlatform.android => const DeviceMetadata(
          deviceName: 'Android Device',
          deviceModel: 'Android',
          osName: 'Android',
          clientPlatform: 'MOBILE_ANDROID',
        ),
      TargetPlatform.iOS => const DeviceMetadata(
          deviceName: 'iPhone',
          deviceModel: 'iPhone',
          osName: 'iOS',
          clientPlatform: 'MOBILE_IOS',
        ),
      _ => DeviceMetadata(
          deviceName: 'Mobile Device',
          deviceModel: 'Unknown',
          osName: platform.name,
          clientPlatform: AppApiConfig.clientPlatformHeaderValue,
        ),
    };
  }
}
