import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/device/device_info_service.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/presentation/screens/manage_devices_screen.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';

class _FakeTokenDelegate implements SessionTokenDelegate {
  @override
  AuthTokenSnapshot? get currentTokens => AuthTokenSnapshot(
        accessToken: 'access-123',
        expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 10)),
        refreshToken: 'refresh-123',
      );

  @override
  String? get deviceId => 'dev-uuid-999';

  @override
  bool get isReauthRequired => false;

  @override
  void handleTerminalUnauthorized({bool requiresDeviceOtp = false}) {}

  @override
  Future<bool> waitForReauthResolution() async => false;

  @override
  Future<void> handleSecurityBlockFromCode(
    String? code, {
    int minutes = 0,
  }) async {}

  @override
  Future<String?> refreshAccessTokenSingleFlight({
    String? failedWithToken,
  }) async =>
      'access-123';

  @override
  int get tokenSessionGeneration => 1;
}

class _FakeDeviceAuthRepo implements AuthRepository {
  List<UserTrustedDevice> devices = const [];
  String? promotedId;
  String? promotedPassword;
  String? removedId;
  String? removedPassword;
  bool logoutOthersCalled = false;

  @override
  Future<ApiResult<List<UserTrustedDevice>>> listDevices({
    required String languageCode,
  }) async =>
      Ok(devices);

  @override
  Future<ApiResult<void>> promotePrimaryDevice({
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
  }) async {
    promotedId = deviceRecordId;
    promotedPassword = currentPassword;
    return const Ok<void>(null);
  }

  @override
  Future<ApiResult<void>> removeDevice({
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
  }) async {
    removedId = deviceRecordId;
    removedPassword = currentPassword;
    return const Ok<void>(null);
  }

  @override
  Future<ApiResult<void>> logoutOtherDevices({
    required String languageCode,
  }) async {
    logoutOthersCalled = true;
    return const Ok<void>(null);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Widget _wrapScreen(Widget child, LocaleController localeController) {
  return MaterialApp(
    locale: localeController.locale,
    localizationsDelegates: const [
      AppLocalizations.delegate,
      ...GlobalMaterialLocalizations.delegates,
    ],
    supportedLocales: AppLocalizations.supportedLocales,
    theme: ShipperTheme.light(),
    home: child,
  );
}

void main() {
  group('DeviceInfoService & AuthHttpClient headers', () {
    test('resolves once, caches metadata, and injects headers into AuthHttpClient', () async {
      var resolveCalls = 0;
      final deviceInfoService = DeviceInfoService(
        resolver: () async {
          resolveCalls++;
          return const DeviceMetadata(
            deviceName: 'LG Stylo 6',
            deviceModel: 'LM-Q730',
            osName: 'Android 11',
            clientPlatform: 'MOBILE_ANDROID',
          );
        },
      );

      final first = await deviceInfoService.resolve();
      final second = await deviceInfoService.resolve();
      expect(resolveCalls, 1);
      expect(first.deviceName, 'LG Stylo 6');
      expect(second.osName, 'Android 11');

      Map<String, String>? capturedHeaders;
      final mockInner = MockClient((request) async {
        capturedHeaders = request.headers;
        return http.Response('{"success":true}', 200);
      });

      final client = AuthHttpClient(
        tokenDelegate: _FakeTokenDelegate(),
        languageCodeProvider: () => 'ar',
        deviceInfoService: deviceInfoService,
        innerClient: mockInner,
      );

      await client.get(Uri.parse('http://localhost:5232/api/v1/identity/devices'));
      expect(capturedHeaders?['X-Device-Id'], 'dev-uuid-999');
      expect(capturedHeaders?['X-Device-Name'], 'LG Stylo 6');
      expect(capturedHeaders?['X-Device-Model'], 'LM-Q730');
      expect(capturedHeaders?['X-Device-Os'], 'Android 11');
      expect(capturedHeaders?['X-Client-Platform'], 'MOBILE_ANDROID');
    });

    test('falls back safely when platform resolver throws', () async {
      final deviceInfoService = DeviceInfoService(
        platformOverride: TargetPlatform.android,
        isWebOverride: false,
        resolver: () async => throw StateError('Plugin unavailable'),
      );

      final resolved = await deviceInfoService.resolve();
      expect(resolved.clientPlatform, 'MOBILE_ANDROID');
      expect(resolved.deviceName, 'Android Device');
      expect(resolved.osName, 'Android');
    });
  });

  group('HttpAuthRepository trusted device endpoints', () {
    test('calls list, promote-primary, remove, and logout-others contracts', () async {
      final calls = <({String method, String path, String body})>[];
      final mockClient = MockClient((request) async {
        calls.add((
          method: request.method,
          path: request.url.path,
          body: request.body,
        ));
        if (request.method == 'GET') {
          return http.Response(
            jsonEncode({
              'success': true,
              'data': [
                {
                  'deviceRecordId': 'rec-1',
                  'deviceName': 'LG Stylo 6',
                  'deviceModel': 'LM-Q730',
                  'osName': 'Android 11',
                  'clientPlatform': 'MOBILE_ANDROID',
                  'isPrimary': true,
                  'isCurrentDevice': true,
                  'hasActiveSession': true,
                  'firstTrustedAt': '2026-01-01T00:00:00Z',
                  'lastLoginAt': '2026-02-01T10:30:00Z',
                },
              ],
            }),
            200,
          );
        }
        return http.Response(jsonEncode({'success': true, 'data': null}), 200);
      });

      final repo = HttpAuthRepository(
        authenticatedClient: mockClient,
        deviceInfoService: DeviceInfoService(
          resolver: () async => const DeviceMetadata(
            deviceName: 'LG Stylo 6',
            deviceModel: 'LM-Q730',
            osName: 'Android 11',
            clientPlatform: 'MOBILE_ANDROID',
          ),
        ),
      );

      final listRes = await repo.listDevices(languageCode: 'ar');
      expect(listRes, isA<Ok<List<UserTrustedDevice>>>());
      final list = (listRes as Ok<List<UserTrustedDevice>>).value;
      expect(list, hasLength(1));
      expect(list.first.deviceName, 'LG Stylo 6');
      expect(list.first.hasActiveSession, isTrue);

      await repo.promotePrimaryDevice(
        deviceRecordId: 'rec-2',
        currentPassword: 'Secret123',
        languageCode: 'ar',
      );
      await repo.removeDevice(
        deviceRecordId: 'rec-3',
        currentPassword: 'Secret123',
        languageCode: 'ar',
      );
      await repo.logoutOtherDevices(languageCode: 'ar');

      expect(calls[0].method, 'GET');
      expect(calls[0].path, '/api/v1/identity/devices');
      expect(calls[1].method, 'POST');
      expect(calls[1].path, '/api/v1/identity/devices/rec-2/promote-primary');
      expect(jsonDecode(calls[1].body)['currentPassword'], 'Secret123');
      expect(calls[2].method, 'DELETE');
      expect(calls[2].path, '/api/v1/identity/devices/rec-3');
      expect(jsonDecode(calls[2].body)['currentPassword'], 'Secret123');
      expect(calls[3].method, 'POST');
      expect(calls[3].path, '/api/v1/identity/devices/logout-others');
    });
  });

  group('ManageDevicesScreen (Manage Devices)', () {
    testWidgets('orders devices, hides raw IDs, and executes promote, remove, logout-others', (tester) async {
      final localeController = LocaleController(initialLocale: const Locale('ar'));
      final sessionController = ShipperSessionController(
        initialAuthStatus: SessionAuthStatus.authenticated,
      );
      final repo = _FakeDeviceAuthRepo()
        ..devices = [
          UserTrustedDevice(
            deviceRecordId: 'raw-id-other',
            deviceName: 'iPhone 15 Pro',
            deviceModel: 'iPhone16,1',
            osName: 'iOS 17.5',
            clientPlatform: 'MOBILE_IOS',
            isPrimary: false,
            isCurrentDevice: false,
            hasActiveSession: false,
            firstTrustedAt: DateTime.utc(2026, 1, 1),
            lastLoginAt: DateTime.utc(2026, 2, 1, 12, 0),
          ),
          UserTrustedDevice(
            deviceRecordId: 'raw-id-current',
            deviceName: 'LG Stylo 6',
            deviceModel: 'LM-Q730',
            osName: 'Android 11',
            clientPlatform: 'MOBILE_ANDROID',
            isPrimary: false,
            isCurrentDevice: true,
            hasActiveSession: true,
            firstTrustedAt: DateTime.utc(2026, 1, 2),
            lastLoginAt: DateTime.utc(2026, 2, 2, 12, 0),
          ),
          UserTrustedDevice(
            deviceRecordId: 'raw-id-primary',
            deviceName: 'Galaxy S24',
            deviceModel: 'SM-S921B',
            osName: 'Android 14',
            clientPlatform: 'MOBILE_ANDROID',
            isPrimary: true,
            isCurrentDevice: false,
            hasActiveSession: true,
            firstTrustedAt: DateTime.utc(2026, 1, 3),
            lastLoginAt: DateTime.utc(2026, 2, 3, 12, 0),
          ),
        ];

      await tester.pumpWidget(
        _wrapScreen(
          ManageDevicesScreen(
            localeController: localeController,
            sessionController: sessionController,
            authRepository: repo,
          ),
          localeController,
        ),
      );
      await tester.pumpAndSettle();

      // Screen title & localized platforms & badges
      expect(find.text('إدارة الأجهزة'), findsOneWidget);
      expect(find.text('الجهاز الرئيسي'), findsOneWidget);
      expect(find.text('الجهاز الحالي'), findsOneWidget);
      expect(find.text('نشط'), findsNWidgets(2));
      expect(find.textContaining('أندرويد'), findsNWidgets(2));
      expect(find.textContaining('آيفون'), findsOneWidget);
      expect(find.textContaining('آخر تسجيل دخول'), findsNWidgets(3));

      // Raw deviceRecordIds must never be shown
      expect(find.textContaining('raw-id-'), findsNothing);

      // Verify ordering: Primary ('Galaxy S24') above Current ('LG Stylo 6') above Other ('iPhone 15 Pro')
      final primaryY = tester.getTopLeft(find.text('Galaxy S24')).dy;
      final currentY = tester.getTopLeft(find.text('LG Stylo 6')).dy;
      final otherY = tester.getTopLeft(find.text('iPhone 15 Pro')).dy;
      expect(primaryY, lessThan(currentY));
      expect(currentY, lessThan(otherY));

      // Primary device has NO 3-dots menu; secondary devices DO have 3-dots menu
      expect(find.byKey(const ValueKey('device-menu-raw-id-primary')), findsNothing);
      expect(find.byKey(const ValueKey('device-menu-raw-id-current')), findsOneWidget);

      // Promote current non-primary device via 3-dots menu
      await tester.tap(find.byKey(const ValueKey('device-menu-raw-id-current')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('تعيين كجهاز رئيسي'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'Pass1234');
      await tester.tap(find.text('تأكيد'));
      await tester.pumpAndSettle();
      expect(repo.promotedId, 'raw-id-current');
      expect(repo.promotedPassword, 'Pass1234');
      await tester.tap(find.text('حسنا'));
      await tester.pumpAndSettle();

      // Remove a non-primary device via 3-dots menu
      await tester.tap(find.byKey(const ValueKey('device-menu-raw-id-current')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('إزالة الجهاز'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'Pass1234');
      await tester.tap(find.text('تأكيد'));
      await tester.pumpAndSettle();
      expect(repo.removedId, isNotNull);
      await tester.tap(find.text('حسنا'));
      await tester.pumpAndSettle();

      // Logout other devices
      await tester.tap(find.text('تسجيل الخروج من جميع الأجهزة الأخرى'));
      await tester.pumpAndSettle();
      expect(repo.logoutOthersCalled, isTrue);
    });
  });
}
