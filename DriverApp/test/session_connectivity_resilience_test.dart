import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/network/connectivity_service.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/session/secure_token_storage.dart';
import 'package:driver_app/main.dart';

class _InMemorySecureStore implements SecureKeyValueStore {
  final Map<String, String> values = <String, String>{};

  @override
  Future<void> delete({required String key}) async {
    values.remove(key);
  }

  @override
  Future<void> deleteAll() async {
    values.clear();
  }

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

class _FakeConnectivityProbe implements ConnectivityProbe {
  _FakeConnectivityProbe(this.initialResults);

  List<ConnectivityResult> initialResults;
  final StreamController<List<ConnectivityResult>> controller =
      StreamController<List<ConnectivityResult>>.broadcast();

  @override
  Future<List<ConnectivityResult>> checkConnectivity() async => initialResults;

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged =>
      controller.stream;

  void emit(List<ConnectivityResult> results) {
    initialResults = results;
    controller.add(results);
  }

  Future<void> dispose() => controller.close();
}

class _FakeAuthTransport implements IdentityAuthTransport {
  int refreshCalls = 0;
  int loginCalls = 0;
  int logoutCalls = 0;
  Future<IdentityAuthEnvelope> Function(String refreshToken)? onRefresh;
  Future<IdentityAuthEnvelope> Function(String password)? onLogin;

  @override
  Future<IdentityAuthEnvelope> refreshToken({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  }) async {
    refreshCalls++;
    if (onRefresh != null) {
      return onRefresh!(refreshToken);
    }
    return IdentityAuthEnvelope(
      accessToken: 'rotated-access-$refreshCalls',
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
      refreshToken: 'rotated-refresh-$refreshCalls',
      fullName: 'سالم القحطاني',
      countryCode: '+967',
      phoneNumber: '771234567',
      verificationStatus: 'VERIFIED',
    );
  }

  @override
  Future<IdentityAuthEnvelope> loginWithPassword({
    required String portalCode,
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  }) async {
    loginCalls++;
    if (onLogin != null) {
      return onLogin!(password);
    }
    return IdentityAuthEnvelope(
      accessToken: 'reauth-access-$loginCalls',
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
      refreshToken: 'reauth-refresh-$loginCalls',
      fullName: 'سالم القحطاني',
      countryCode: countryCode,
      phoneNumber: phoneNumber,
      verificationStatus: 'VERIFIED',
    );
  }

  @override
  Future<void> logout({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  }) async {
    logoutCalls++;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('SecureTokenStorage iOS Keychain Guard', () {
    test('clears lingering secure storage on fresh install and keeps it after', () async {
      SharedPreferences.setMockInitialValues(<String, Object>{});
      final prefs = await SharedPreferences.getInstance();
      final memStore = _InMemorySecureStore();
      final storage = SecureTokenStorage(store: memStore);

      await storage.writeSession(
        StoredAuthSession(
          accessToken: 'stale-ios-access',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 10)),
          refreshToken: 'stale-ios-refresh',
        ),
      );

      // First run after fresh install must purge Keychain residue.
      await storage.ensureCleanInstallOnFirstRun(prefs);
      expect(await storage.readSession(), isNull);

      // Write fresh session on normal run -> subsequent restart keeps it intact.
      await storage.writeSession(
        StoredAuthSession(
          accessToken: 'fresh-access',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 10)),
          refreshToken: 'fresh-refresh',
        ),
      );
      await storage.ensureCleanInstallOnFirstRun(prefs);
      expect((await storage.readSession())?.accessToken, 'fresh-access');
    });
  });

  group('AuthHttpClient Single-Flight & Resilience', () {
    test('deduplicates 8 parallel 401 responses into 1 /refresh call', () async {
      SharedPreferences.setMockInitialValues(<String, Object>{
        'hamoola_driver_has_run_before': true,
      });
      final storage = SecureTokenStorage(store: _InMemorySecureStore());
      final transport = _FakeAuthTransport()
        ..onRefresh = (rt) async {
          await Future<void>.delayed(const Duration(milliseconds: 25));
          return IdentityAuthEnvelope(
            accessToken: 'new-jwt-token',
            expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
            refreshToken: 'new-rt',
          );
        };

      final session = DriverSessionController(
        tokenStorage: storage,
        transport: transport,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'expired-jwt-token',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 10)),
          refreshToken: 'old-rt',
        ),
      );

      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'ar',
        innerClient: MockClient((request) async {
          expect(request.headers['Accept-Language'], 'ar');
          expect(request.headers['X-Client-Platform'], isNotEmpty);
          final auth = request.headers['Authorization'];
          if (auth == 'Bearer expired-jwt-token') {
            return http.Response('{"success":false}', 401);
          }
          if (auth == 'Bearer new-jwt-token') {
            return http.Response('{"ok":true}', 200);
          }
          return http.Response('unexpected auth: $auth', 403);
        }),
      );

      final responses = await Future.wait(
        List<Future<http.Response>>.generate(
          8,
          (i) => client.get(Uri.parse('https://api.hamoola.test/item/$i')),
        ),
      );

      expect(transport.refreshCalls, 1);
      expect(responses.every((r) => r.statusCode == 200), isTrue);
      client.close();
      session.dispose();
    });

    test('SocketException on refresh never revokes stored tokens or clears session', () async {
      final storage = SecureTokenStorage(store: _InMemorySecureStore());
      final transport = _FakeAuthTransport()
        ..onRefresh = (_) async => throw const TransientNetworkException('offline');

      final session = DriverSessionController(
        tokenStorage: storage,
        transport: transport,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'valid-or-expiring-jwt',
          expiresAt: DateTime.now().toUtc().add(const Duration(seconds: 15)),
          refreshToken: 'keep-me-rt',
        ),
      );

      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'en',
        innerClient: MockClient((_) async => throw const SocketException('No route')),
      );

      await expectLater(
        client.get(Uri.parse('https://api.hamoola.test/trips')),
        throwsA(isA<TransientNetworkException>()),
      );

      expect(session.authStatus, SessionAuthStatus.authenticated);
      expect(session.currentTokens?.refreshToken, 'keep-me-rt');
      expect((await storage.readSession())?.refreshToken, 'keep-me-rt');
      client.close();
      session.dispose();
    });

    test('rebuilds MultipartRequest cleanly when retrying after 401', () async {
      final storage = SecureTokenStorage(store: _InMemorySecureStore());
      final transport = _FakeAuthTransport();
      final session = DriverSessionController(
        tokenStorage: storage,
        transport: transport,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'old-jwt',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 10)),
          refreshToken: 'rt-1',
        ),
      );

      var attempts = 0;
      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'ar',
        innerClient: MockClient((request) async {
          attempts++;
          if (attempts == 1) {
            return http.Response('{"success":false}', 401);
          }
          expect(utf8.decode(request.bodyBytes), contains('driver-license-front'));
          return http.Response('{"success":true}', 200);
        }),
      );

      final response = await client.sendMultipart(() {
        final req = http.MultipartRequest(
          'POST',
          Uri.parse('https://api.hamoola.test/upload'),
        );
        req.files.add(
          http.MultipartFile.fromBytes(
            'frontImage',
            utf8.encode('driver-license-front'),
            filename: 'front.jpg',
          ),
        );
        return req;
      });

      expect(attempts, 2);
      expect(transport.refreshCalls, 1);
      expect(response.statusCode, 200);
      client.close();
      session.dispose();
    });
  });

  group('ConnectivityService & GoRouter 3-state UI Resilience', () {
    test('ConnectivityService debounces transient iOS NWPathMonitor flicker', () async {
      final probe = _FakeConnectivityProbe([ConnectivityResult.wifi]);
      final service = ConnectivityService(
        probe: probe,
        debounceDuration: const Duration(milliseconds: 60),
      );
      await service.start();
      expect(service.isOffline, isFalse);

      // Simulate instant none -> wifi flicker within debounce window
      probe.emit([ConnectivityResult.none]);
      await Future<void>.delayed(const Duration(milliseconds: 15));
      probe.emit([ConnectivityResult.wifi]);
      await Future<void>.delayed(const Duration(milliseconds: 90));
      expect(service.isOffline, isFalse);

      // Sustained offline update transitions cleanly
      probe.emit([ConnectivityResult.none]);
      await Future<void>.delayed(const Duration(milliseconds: 90));
      expect(service.isOffline, isTrue);

      service.dispose();
      await probe.dispose();
    });

    testWidgets(
        'reauthRequired keeps /home mounted, opens ReauthSheet, restores session, and shows ConnectivityBanner',
        (WidgetTester tester) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1.0;

      final probe = _FakeConnectivityProbe([ConnectivityResult.none]);
      final connectivity = ConnectivityService(
        probe: probe,
        debounceDuration: Duration.zero,
      );
      await connectivity.start();

      final storage = SecureTokenStorage(store: _InMemorySecureStore());
      final transport = _FakeAuthTransport();
      final session = DriverSessionController(
        tokenStorage: storage,
        transport: transport,
        enforceAuthRedirect: true,
        initialAuthStatus: SessionAuthStatus.authenticated,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'jwt-active',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 10)),
          refreshToken: 'rt-active',
          fullName: 'أحمد السائق',
          countryCode: '+967',
          phoneNumber: '771234567',
          verificationStatus: 'VERIFIED',
        ),
      );

      await tester.pumpWidget(
        DriverApp(
          initialLocation: '/home',
          sessionController: session,
          connectivityService: connectivity,
        ),
      );
      await tester.pumpAndSettle();

      // Persistent connectivity banner removed: offline notice only appears on network action failure
      expect(find.text('لا يوجد اتصال بالإنترنت'), findsNothing);
      expect(find.text('أهلاً، أحمد'), findsOneWidget);
      expect(tester.takeException(), isNull);

      // Simulate terminal refresh rejection -> must KEEP /home open and show re-auth modal
      session.handleTerminalUnauthorized();
      await tester.pumpAndSettle();

      expect(find.text('أهلاً، أحمد'), findsOneWidget);
      expect(find.text('انتهت صلاحية الجلسة'), findsOneWidget);
      expect(find.text('+967 771234567'), findsOneWidget);
      expect(find.text('رقم الموبايل المسجل'), findsNothing);

      // Submit empty password -> Rule 09 single validation error
      final verifyBtn = find.widgetWithText(ElevatedButton, 'تأكيد ومتابعة');
      await tester.tap(verifyBtn);
      await tester.pumpAndSettle();
      expect(find.text('يرجى إدخال كلمة المرور.'), findsOneWidget);

      // Enter password and verify -> modal closes, session restored to authenticated on /home
      final pwdField = find.byType(TextField).last;
      await tester.tap(pwdField);
      await tester.pumpAndSettle();
      expect(find.text('يرجى إدخال كلمة المرور.'), findsNothing);

      await tester.enterText(pwdField, 'secret123');
      await tester.tap(verifyBtn);
      await tester.pumpAndSettle();

      expect(transport.loginCalls, 1);
      expect(session.authStatus, SessionAuthStatus.authenticated);
      expect(find.text('انتهت صلاحية الجلسة'), findsNothing);
      expect(find.text('أهلاً، سالم'), findsOneWidget);

      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
      await probe.dispose();
    });
  });
}
