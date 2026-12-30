import 'dart:convert';

import 'package:driver_app/core/device/device_info_service.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/session/secure_token_storage.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/features/auth/presentation/screens/manage_devices_screen.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _InMemorySecureStore implements SecureKeyValueStore {
  final Map<String, String> values = <String, String>{};

  @override
  Future<void> delete({required String key}) async => values.remove(key);

  @override
  Future<void> deleteAll() async => values.clear();

  @override
  Future<String?> read({required String key}) async => values[key];

  @override
  Future<void> write({required String key, required String? value}) async {
    if (value == null) {
      values.remove(key);
    } else {
      values[key] = value;
    }
  }
}

class _StubAuthRepo extends DriverAuthRepository {
  _StubAuthRepo(this._devices);

  final List<DriverTrustedDevice> _devices;
  String? lastPromotedId;
  String? lastPromotedPassword;
  String? lastRemovedId;
  String? lastRemovedPassword;
  int logoutOthersCalls = 0;

  @override
  Future<DriverAuthResult<List<DriverTrustedDevice>>> listTrustedDevices({
    required String accessToken,
    required String languageCode,
    String? deviceId,
  }) async {
    return DriverAuthOk<List<DriverTrustedDevice>>(_devices);
  }

  @override
  Future<DriverAuthResult<void>> promotePrimaryDevice({
    required String accessToken,
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
    String? deviceId,
  }) async {
    lastPromotedId = deviceRecordId;
    lastPromotedPassword = currentPassword;
    return const DriverAuthOk<void>(null);
  }

  @override
  Future<DriverAuthResult<void>> removeTrustedDevice({
    required String accessToken,
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
    String? deviceId,
  }) async {
    lastRemovedId = deviceRecordId;
    lastRemovedPassword = currentPassword;
    return const DriverAuthOk<void>(null);
  }

  @override
  Future<DriverAuthResult<void>> logoutOtherDevices({
    required String accessToken,
    required String languageCode,
    String? deviceId,
  }) async {
    logoutOthersCalls++;
    return const DriverAuthOk<void>(null);
  }
}

Widget _wrapApp({
  required LocaleController localeController,
  required Widget home,
}) {
  return MaterialApp(
    locale: localeController.locale,
    theme: DriverTheme.light(),
    darkTheme: DriverTheme.dark(),
    localizationsDelegates: const [
      AppLocalizations.delegate,
      ...GlobalMaterialLocalizations.delegates,
    ],
    supportedLocales: AppLocalizations.supportedLocales,
    home: home,
  );
}

void main() {
  setUp(() {
    TestWidgetsFlutterBinding.ensureInitialized();
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  test('DeviceInfoService resolves, caches, and falls back safely on error',
      () async {
    var calls = 0;
    final service = DeviceInfoService(
      customResolver: () async {
        calls++;
        return const DeviceMetadata(
          deviceName: 'LG Stylo 6',
          deviceModel: 'LM-Q730',
          osName: 'Android 11',
          clientPlatform: 'MOBILE_ANDROID',
        );
      },
    );

    final first = await service.getMetadata();
    final second = await service.getMetadata();
    expect(calls, 1);
    expect(first.deviceName, 'LG Stylo 6');
    expect(second.deviceModel, 'LM-Q730');
    expect(first.toHeaders(), <String, String>{
      'X-Client-Platform': 'MOBILE_ANDROID',
      'X-Device-Name': 'LG Stylo 6',
      'X-Device-Model': 'LM-Q730',
      'X-Device-Os': 'Android 11',
    });

    final failingService = DeviceInfoService(
      customResolver: () async => throw StateError('platform error'),
    );
    final fallback = await failingService.getMetadata();
    expect(fallback.deviceName, isNotEmpty);
    expect(fallback.clientPlatform, isNotEmpty);
  });

  test('AuthHttpClient attaches X-Device-Id and X-Device-* headers', () async {
    final sessionController = DriverSessionController(
      enforceAuthRedirect: false,
      tokenStorage: SecureTokenStorage(store: _InMemorySecureStore()),
    );
    addTearDown(sessionController.dispose);
    await sessionController.restoreSession();
    await sessionController.applyAuthenticatedEnvelope(
      IdentityAuthEnvelope(
        accessToken: 'acc-1',
        expiresAt: DateTime.now().toUtc().add(const Duration(hours: 1)),
        refreshToken: 'ref-1',
      ),
    );

    late http.BaseRequest captured;
    final mockClient = MockClient((req) async {
      captured = req;
      return http.Response('{"success":true,"data":[]}', 200);
    });

    final deviceService = DeviceInfoService(
      customResolver: () async => const DeviceMetadata(
        deviceName: 'Galaxy A54',
        deviceModel: 'SM-A546E',
        osName: 'Android 14',
        clientPlatform: 'MOBILE_ANDROID',
      ),
    );

    final authClient = AuthHttpClient(
      tokenDelegate: sessionController,
      languageCodeProvider: () => 'ar',
      deviceInfoService: deviceService,
      innerClient: mockClient,
    );

    await authClient.get(Uri.parse('http://localhost:5232/api/v1/identity/devices'));

    expect(captured.headers['X-Client-Platform'], 'MOBILE_ANDROID');
    expect(captured.headers['X-Device-Name'], 'Galaxy A54');
    expect(captured.headers['X-Device-Model'], 'SM-A546E');
    expect(captured.headers['X-Device-Os'], 'Android 14');
    expect(captured.headers['X-Device-Id'], isNotEmpty);
  });

  test('DriverAuthRepository calls /api/v1/identity/devices* contracts',
      () async {
    final calls = <({String method, String path, String body})>[];
    final mockClient = MockClient((req) async {
      calls.add((method: req.method, path: req.url.path, body: req.body));
      if (req.method == 'GET') {
        return http.Response(
          jsonEncode(<String, dynamic>{
            'success': true,
            'data': <Map<String, dynamic>>[
              <String, dynamic>{
                'deviceRecordId': 'rec-1',
                'deviceName': 'LG Stylo 6',
                'deviceModel': 'LM-Q730',
                'osName': 'Android 11',
                'clientPlatform': 'MOBILE_ANDROID',
                'isPrimary': true,
                'isCurrentDevice': true,
                'hasActiveSession': true,
                'lastLoginAt': '2026-12-01T10:00:00Z',
              },
            ],
          }),
          200,
        );
      }
      return http.Response('{"success":true}', 200);
    });

    final repo = DriverAuthRepository(
      client: mockClient,
      deviceInfoService: DeviceInfoService(
        customResolver: () async => const DeviceMetadata(
          deviceName: 'LG Stylo 6',
          deviceModel: 'LM-Q730',
          osName: 'Android 11',
          clientPlatform: 'MOBILE_ANDROID',
        ),
      ),
    );

    final listRes = await repo.listTrustedDevices(
      accessToken: 'tok',
      languageCode: 'ar',
      deviceId: 'dev-id-1',
    );
    expect(listRes, isA<DriverAuthOk<List<DriverTrustedDevice>>>());
    final devices = (listRes as DriverAuthOk<List<DriverTrustedDevice>>).value;
    expect(devices.single.deviceRecordId, 'rec-1');
    expect(devices.single.hasActiveSession, isTrue);

    await repo.promotePrimaryDevice(
      accessToken: 'tok',
      deviceRecordId: 'rec-2',
      currentPassword: 'Pass123!',
      languageCode: 'ar',
    );
    await repo.removeTrustedDevice(
      accessToken: 'tok',
      deviceRecordId: 'rec-2',
      currentPassword: 'Pass123!',
      languageCode: 'ar',
    );
    await repo.logoutOtherDevices(
      accessToken: 'tok',
      languageCode: 'ar',
    );

    expect(calls[0].method, 'GET');
    expect(calls[0].path, '/api/v1/identity/devices');
    expect(calls[1].method, 'POST');
    expect(calls[1].path, '/api/v1/identity/devices/rec-2/promote-primary');
    expect(jsonDecode(calls[1].body)['currentPassword'], 'Pass123!');
    expect(calls[2].method, 'DELETE');
    expect(calls[2].path, '/api/v1/identity/devices/rec-2');
    expect(jsonDecode(calls[2].body)['currentPassword'], 'Pass123!');
    expect(calls[3].method, 'POST');
    expect(calls[3].path, '/api/v1/identity/devices/logout-others');
  });

  testWidgets(
      'Manage Devices screen renders badges, ordering, promote-primary, remove, and logout-others',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(
      enforceAuthRedirect: false,
      tokenStorage: SecureTokenStorage(store: _InMemorySecureStore()),
    );
    addTearDown(sessionController.dispose);
    await sessionController.restoreSession();
    await sessionController.applyAuthenticatedEnvelope(
      IdentityAuthEnvelope(
        accessToken: 'tok',
        expiresAt: DateTime.now().toUtc().add(const Duration(hours: 1)),
        refreshToken: 'ref',
      ),
    );

    final repo = _StubAuthRepo(<DriverTrustedDevice>[
      DriverTrustedDevice(
        deviceRecordId: 'dev-sec-current',
        deviceName: 'iPhone 15 Pro',
        deviceModel: 'iPhone16,1',
        osName: 'iOS 18',
        clientPlatform: 'MOBILE_IOS',
        isPrimary: false,
        isCurrentDevice: true,
        hasActiveSession: true,
        lastLoginAt: DateTime.utc(2026, 12, 2, 14, 0),
      ),
      DriverTrustedDevice(
        deviceRecordId: 'dev-primary',
        deviceName: 'LG Stylo 6',
        deviceModel: 'LM-Q730',
        osName: 'Android 11',
        clientPlatform: 'MOBILE_ANDROID',
        isPrimary: true,
        isCurrentDevice: false,
        hasActiveSession: false,
        lastLoginAt: DateTime.utc(2026, 12, 1, 9, 0),
      ),
    ]);

    await tester.pumpWidget(
      _wrapApp(
        localeController: localeController,
        home: ManageDevicesScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: repo,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('إدارة الأجهزة'), findsOneWidget);
    expect(find.text('LG Stylo 6'), findsOneWidget);
    expect(find.text('iPhone 15 Pro'), findsOneWidget);
    expect(find.text('أندرويد'), findsOneWidget);
    expect(find.text('آيفون'), findsOneWidget);
    expect(find.text('الجهاز الرئيسي'), findsOneWidget);
    expect(find.text('الجهاز الحالي'), findsOneWidget);
    expect(find.text('نشط'), findsOneWidget);
    // Primary device has NO 3-dots menu; only secondary device has 3-dots menu
    expect(find.byKey(const ValueKey('device-menu-dev-primary')), findsNothing);
    expect(find.byKey(const ValueKey('device-menu-dev-sec-current')), findsOneWidget);
    expect(find.text('تسجيل الخروج من جميع الأجهزة الأخرى'), findsOneWidget);

    // Promote current secondary device to primary via 3-dots menu
    await tester.tap(find.byKey(const ValueKey('device-menu-dev-sec-current')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('تعيين كجهاز رئيسي'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'MySecret1!');
    await tester.tap(find.widgetWithText(ElevatedButton, 'تأكيد'));
    await tester.pumpAndSettle();
    expect(repo.lastPromotedId, 'dev-sec-current');
    expect(repo.lastPromotedPassword, 'MySecret1!');
    await tester.tap(find.text('حسنا'));
    await tester.pumpAndSettle();

    // Logout other devices
    await tester.tap(find.text('تسجيل الخروج من جميع الأجهزة الأخرى'));
    await tester.pumpAndSettle();
    expect(repo.logoutOthersCalls, 1);
    await tester.tap(find.text('حسنا'));
    await tester.pumpAndSettle();

    // Remove secondary device via 3-dots menu
    await tester.tap(find.byKey(const ValueKey('device-menu-dev-sec-current')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('إزالة الجهاز'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'MySecret1!');
    await tester.tap(find.widgetWithText(ElevatedButton, 'إزالة الجهاز'));
    await tester.pumpAndSettle();
    expect(repo.lastRemovedId, 'dev-sec-current');
    expect(repo.lastRemovedPassword, 'MySecret1!');
  });
}
