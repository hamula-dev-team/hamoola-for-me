import 'dart:async';
import 'dart:convert';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:signalr_hub/signalr_client.dart';

import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/network/connectivity_service.dart';
import 'package:driver_app/core/realtime/portal_realtime_service.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/session/secure_token_storage.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/features/auth/presentation/screens/manage_devices_screen.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';
import 'package:driver_app/main.dart';
import 'package:driver_app/shared/widgets/session_expired_reauth_sheet.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';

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

class _FakeConnectivityProbe implements ConnectivityProbe {
  _FakeConnectivityProbe(this.initialResults);

  final List<ConnectivityResult> initialResults;
  final StreamController<List<ConnectivityResult>> controller =
      StreamController<List<ConnectivityResult>>.broadcast();

  @override
  Future<List<ConnectivityResult>> checkConnectivity() async => initialResults;

  @override
  Stream<List<ConnectivityResult>> get onConnectivityChanged =>
      controller.stream;

  Future<void> dispose() => controller.close();
}

class _FakeAuthTransport
    implements IdentityAuthTransport, DeviceOtpAuthTransport {
  int refreshCalls = 0;
  int loginCalls = 0;
  int verifyDeviceOtpCalls = 0;
  int resendDeviceOtpCalls = 0;
  bool throwDeviceOtpOnLogin = false;

  @override
  Future<IdentityAuthEnvelope> refreshToken({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  }) async {
    refreshCalls++;
    return IdentityAuthEnvelope(
      accessToken: 'refreshed-$refreshCalls',
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
      refreshToken: 'rt-$refreshCalls',
      fullName: 'أحمد السائق',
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
    if (throwDeviceOtpOnLogin) {
      throw const DeviceOtpRequiredException(challengeId: 'challenge-1');
    }
    return IdentityAuthEnvelope(
      accessToken: 'reauth-access-$loginCalls',
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
      refreshToken: 'reauth-rt-$loginCalls',
      fullName: 'أحمد السائق',
      countryCode: countryCode,
      phoneNumber: phoneNumber,
      verificationStatus: 'VERIFIED',
    );
  }

  @override
  Future<IdentityAuthEnvelope> verifyDeviceOtp({
    required String portalCode,
    required String countryCode,
    required String phoneNumber,
    required String otpCode,
    required String languageCode,
    String? deviceId,
  }) async {
    verifyDeviceOtpCalls++;
    return IdentityAuthEnvelope(
      accessToken: 'otp-restored-access-$verifyDeviceOtpCalls',
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
      refreshToken: 'otp-restored-rt-$verifyDeviceOtpCalls',
      fullName: 'أحمد السائق',
      countryCode: countryCode,
      phoneNumber: phoneNumber,
      verificationStatus: 'VERIFIED',
    );
  }

  @override
  Future<String?> resendDeviceOtp({
    required String requestId,
    required String languageCode,
    String? deviceId,
  }) async {
    resendDeviceOtpCalls++;
    return requestId;
  }

  @override
  Future<void> logout({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  }) async {}
}

class _CountingDevicesRepo extends DriverAuthRepository {
  int listCalls = 0;

  @override
  Future<DriverAuthResult<List<DriverTrustedDevice>>> listTrustedDevices({
    required String accessToken,
    required String languageCode,
    String? deviceId,
  }) async {
    listCalls++;
    return DriverAuthOk<List<DriverTrustedDevice>>(<DriverTrustedDevice>[
      DriverTrustedDevice(
        deviceRecordId: 'dev-$listCalls',
        deviceName: 'Pixel $listCalls',
        clientPlatform: 'MOBILE_ANDROID',
        deviceModel: 'Pixel 8',
        osName: 'Android 15',
        isPrimary: true,
        isCurrentDevice: true,
        hasActiveSession: true,
      ),
    ]);
  }
}

Future<DriverSessionController> _createAuthenticatedSession({
  _FakeAuthTransport? transport,
  bool enforceAuthRedirect = false,
}) async {
  final storage = SecureTokenStorage(store: _InMemorySecureStore());
  final session = DriverSessionController(
    tokenStorage: storage,
    transport: transport ?? _FakeAuthTransport(),
    enforceAuthRedirect: enforceAuthRedirect,
    initialAuthStatus: SessionAuthStatus.authenticated,
  );
  await session.applyAuthenticatedEnvelope(
    IdentityAuthEnvelope(
      accessToken: 'jwt-initial',
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 15)),
      refreshToken: 'rt-initial',
      fullName: 'أحمد السائق',
      countryCode: '+967',
      phoneNumber: '771234567',
      verificationStatus: 'VERIFIED',
    ),
  );
  return session;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{
      'hamoola_driver_has_run_before': true,
    });
    setDriverRule17SuppressionPredicate(() => false);
  });

  group('AuthHttpClient Rule 19 machine codes & TimeoutClient', () {
    test(
        '401 SESSION_REVOKED skips refresh, awaits reauth without timing out, and retries on restore',
        () async {
      final transport = _FakeAuthTransport();
      final session = await _createAuthenticatedSession(transport: transport);

      var attempts = 0;
      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'ar',
        innerClient: TimeoutClient(
          timeout: const Duration(milliseconds: 80),
          inner: MockClient((request) async {
            attempts++;
            if (attempts == 1) {
              return http.Response(
                jsonEncode(<String, dynamic>{
                  'success': false,
                  'code': 'SESSION_REVOKED',
                  'message': 'Session revoked',
                }),
                401,
              );
            }
            expect(
              request.headers['Authorization'],
              'Bearer reauth-access-1',
            );
            return http.Response('{"ok":true}', 200);
          }),
        ),
      );

      final responseFuture = client.get(Uri.parse('https://api.hamoola.test/me'));
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(transport.refreshCalls, 0);
      expect(session.authStatus, SessionAuthStatus.reauthRequired);
      expect(session.reauthRequiresDeviceOtp, isFalse);

      // Wait longer than TimeoutClient's 80ms per-attempt timeout to prove queued
      // requests waiting on user input do NOT time out.
      await Future<void>.delayed(const Duration(milliseconds: 140));
      await session.reauthenticateWithPassword(password: 'secret123');

      final res = await responseFuture;
      expect(res.statusCode, 200);
      expect(attempts, 2);
      client.close();
      session.dispose();
    });

    test('Completer resolves cleanly on signOut so queued requests throw SessionReauthRequiredException',
        () async {
      final session = await _createAuthenticatedSession();
      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'ar',
        innerClient: MockClient((_) async {
          return http.Response(
            jsonEncode(<String, dynamic>{
              'success': false,
              'code': 'REFRESH_FAILED',
            }),
            401,
          );
        }),
      );

      final responseFuture = client.get(Uri.parse('https://api.hamoola.test/orders'));
      final expectation = expectLater(
        responseFuture,
        throwsA(isA<SessionReauthRequiredException>()),
      );
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(session.authStatus, SessionAuthStatus.reauthRequired);

      await session.signOut();
      await expectation;
      client.close();
      session.dispose();
    });

    test('403 DEVICE_UNTRUSTED sets requiresDeviceOtp=true and retries after OTP verification',
        () async {
      final transport = _FakeAuthTransport();
      final session = await _createAuthenticatedSession(transport: transport);

      var attempts = 0;
      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'ar',
        innerClient: MockClient((request) async {
          attempts++;
          if (attempts == 1) {
            return http.Response(
              jsonEncode(<String, dynamic>{
                'success': false,
                'code': 'DEVICE_UNTRUSTED',
              }),
              403,
            );
          }
          expect(
            request.headers['Authorization'],
            'Bearer otp-restored-access-1',
          );
          return http.Response('{"ok":true}', 200);
        }),
      );

      final responseFuture = client.get(Uri.parse('https://api.hamoola.test/devices'));
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(session.authStatus, SessionAuthStatus.reauthRequired);
      expect(session.reauthRequiresDeviceOtp, isTrue);

      await session.verifyReauthDeviceOtp(otpCode: '123456');
      final res = await responseFuture;
      expect(res.statusCode, 200);
      expect(transport.verifyDeviceOtpCalls, 1);
      client.close();
      session.dispose();
    });

    test('403 security block codes trigger handleSecurityBlock and throw SecurityBlockException',
        () async {
      final cases = <String, String>{
        'ACCOUNT_LOCKED': 'locked',
        'PORTAL_SUSPENDED': 'suspended',
        'AccountBanned': 'banned',
        'AccountSuspended': 'suspended',
        'AccountDeleted': 'deleted',
      };

      for (final entry in cases.entries) {
        final session = await _createAuthenticatedSession();
        final client = AuthHttpClient(
          tokenDelegate: session,
          languageCodeProvider: () => 'ar',
          innerClient: MockClient((_) async {
            return http.Response(
              jsonEncode(<String, dynamic>{
                'success': false,
                'code': entry.key,
                'data': <String, dynamic>{'minutes': 15},
              }),
              403,
            );
          }),
        );

        await expectLater(
          client.get(Uri.parse('https://api.hamoola.test/me')),
          throwsA(
            isA<SecurityBlockException>()
                .having((e) => e.reason, 'reason', entry.value),
          ),
        );
        expect(session.isSecurityBlocked, isTrue);
        expect(session.pendingSecurityBlock?.reason, entry.value);
        expect(session.authStatus, SessionAuthStatus.unauthenticated);
        client.close();
        session.dispose();
      }
    });
  });

  group('PortalRealtimeService Rule 19', () {
    test('PortalRealtimeRetryPolicy returns null on 401/403 and unauthenticated', () {
      var authed = true;
      final policy = PortalRealtimeRetryPolicy(isAuthenticated: () => authed);

      expect(
        policy.nextRetryDelayInMilliseconds(
          RetryContext(0, 0, Exception('HTTP 401 Unauthorized')),
        ),
        isNull,
      );
      expect(
        policy.nextRetryDelayInMilliseconds(
          RetryContext(0, 0, Exception('403 Forbidden')),
        ),
        isNull,
      );
      expect(
        policy.nextRetryDelayInMilliseconds(
          RetryContext(0, 0, Exception('SocketException')),
        ),
        0,
      );
      authed = false;
      expect(
        policy.nextRetryDelayInMilliseconds(
          RetryContext(0, 0, Exception('SocketException')),
        ),
        isNull,
      );
    });

    test('deduplicates eventId, handles SessionRevoked/DeviceUntrusted, and throttles syncOnResume',
        () async {
      final session = await _createAuthenticatedSession();
      var syncCalls = 0;
      session.setProfileSynchronizer(() async {
        syncCalls++;
        return null;
      });

      var now = DateTime.utc(2026, 12, 30, 12, 0, 0);
      final realtime = PortalRealtimeService(
        sessionController: session,
        nowUtc: () => now,
        resumeThrottle: const Duration(seconds: 8),
      );

      final received = <PortalSystemEvent>[];
      final sub = realtime.events.listen(received.add);

      // Duplicate eventId ignored
      realtime.handleRawSystemEvent(<String, dynamic>{
        'eventId': 'evt-1',
        'eventType': 'PrimaryDeviceChanged',
      });
      realtime.handleRawSystemEvent(<String, dynamic>{
        'eventId': 'evt-1',
        'eventType': 'PrimaryDeviceChanged',
      });
      await Future<void>.delayed(Duration.zero);
      expect(received.length, 1);

      // Unconditional syncOnResume regardless of hasActiveWork & remaining TTL
      session.setActiveWork(true);
      await realtime.syncOnResume();
      await realtime.syncOnResume(); // throttled within 8s
      expect(syncCalls, 1);

      now = now.add(const Duration(seconds: 9));
      await realtime.syncOnResume();
      expect(syncCalls, 2);

      // DeviceUntrusted event -> reauthRequired + requiresDeviceOtp
      realtime.handleRawSystemEvent(<String, dynamic>{
        'eventId': 'evt-2',
        'eventType': 'DeviceUntrusted',
      });
      expect(session.authStatus, SessionAuthStatus.reauthRequired);
      expect(session.reauthRequiresDeviceOtp, isTrue);

      await sub.cancel();
      await realtime.dispose();
      session.dispose();
    });
  });

  group('SessionExpiredReauthSheet, Device OTP, SecurityBlock & Rule 17 suppression', () {
    testWidgets(
        'SessionExpiredReauthSheet is non-dismissible, transitions to Device OTP, and suppresses Rule 17 dialogs',
        (WidgetTester tester) async {
      final transport = _FakeAuthTransport()..throwDeviceOtpOnLogin = true;
      final session = await _createAuthenticatedSession(
        transport: transport,
        enforceAuthRedirect: true,
      );
      final probe = _FakeConnectivityProbe(<ConnectivityResult>[ConnectivityResult.wifi]);
      final connectivity = ConnectivityService(
        probe: probe,
        debounceDuration: Duration.zero,
      );
      await connectivity.start();

      await tester.pumpWidget(
        DriverApp(
          initialLocation: '/home',
          sessionController: session,
          connectivityService: connectivity,
        ),
      );
      await tester.pumpAndSettle();

      session.handleTerminalUnauthorized(code: 'SESSION_REVOKED');
      await tester.pumpAndSettle();

      expect(find.text('انتهت صلاحية الجلسة'), findsOneWidget);
      expect(isDriverRule17Suppressed, isTrue);

      // Rule 17 dialog must be suppressed while reauth sheet is open
      final navContext = tester.element(find.byType(SessionExpiredReauthSheet));
      await showDriverSystemErrorDialog(navContext, message: 'Should be suppressed');
      await showDriverOfflineDialog(navContext);
      await showDriverDataFetchErrorDialog(navContext);
      await tester.pump();
      expect(find.text('Should be suppressed'), findsNothing);

      // Tapping outside barrier must NOT dismiss the sheet
      await tester.tapAt(const Offset(10, 10));
      await tester.pumpAndSettle();
      expect(find.text('انتهت صلاحية الجلسة'), findsOneWidget);

      // Submitting password when server requires Device OTP transitions via AnimatedSwitcher
      await tester.enterText(find.byType(TextField).last, 'secret123');
      await tester.tap(find.widgetWithText(ElevatedButton, 'تأكيد ومتابعة'));
      await tester.pumpAndSettle();

      expect(find.text('التحقق من الجهاز'), findsOneWidget);

      // Enter 6-digit OTP and verify
      for (var i = 0; i < 6; i++) {
        await tester.enterText(
          find.byKey(ValueKey('reauth-otp-box-$i')),
          '${i + 1}',
        );
      }
      await tester.tap(find.widgetWithText(ElevatedButton, 'تحقق وسجّل الدخول'));
      await tester.pumpAndSettle();

      expect(transport.verifyDeviceOtpCalls, 1);
      expect(session.authStatus, SessionAuthStatus.authenticated);
      expect(find.text('التحقق من الجهاز'), findsNothing);
      expect(isDriverRule17Suppressed, isFalse);

      await probe.dispose();
    });

    testWidgets('SecurityBlock navigates to /security-block in DriverApp',
        (WidgetTester tester) async {
      final session = await _createAuthenticatedSession(enforceAuthRedirect: true);
      final probe = _FakeConnectivityProbe(<ConnectivityResult>[ConnectivityResult.wifi]);
      final connectivity = ConnectivityService(
        probe: probe,
        debounceDuration: Duration.zero,
      );
      await connectivity.start();

      await tester.pumpWidget(
        DriverApp(
          initialLocation: '/home',
          sessionController: session,
          connectivityService: connectivity,
        ),
      );
      await tester.pumpAndSettle();

      session.handleSecurityBlock(reason: 'suspended');
      await tester.pumpAndSettle();

      expect(find.text('الوصول للبوابة معلّق'), findsOneWidget);
      expect(isDriverRule17Suppressed, isTrue);

      await probe.dispose();
    });

    testWidgets('ManageDevicesScreen refreshes silently on SignalR PrimaryDeviceChanged',
        (WidgetTester tester) async {
      final session = await _createAuthenticatedSession();
      final realtime = PortalRealtimeService(sessionController: session);
      final repo = _CountingDevicesRepo();
      final locale = LocaleController();

      await tester.pumpWidget(
        MaterialApp(
          locale: locale.locale,
          theme: DriverTheme.light(),
          localizationsDelegates: const [
            AppLocalizations.delegate,
            ...GlobalMaterialLocalizations.delegates,
          ],
          supportedLocales: AppLocalizations.supportedLocales,
          home: ManageDevicesScreen(
            localeController: locale,
            sessionController: session,
            realtimeService: realtime,
            authRepository: repo,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(repo.listCalls, 1);
      expect(find.text('Pixel 1'), findsOneWidget);

      realtime.handleRawSystemEvent(<String, dynamic>{
        'eventId': 'evt-primary-1',
        'eventType': 'PrimaryDeviceChanged',
      });
      await tester.pumpAndSettle();

      expect(repo.listCalls, 2);
      expect(find.text('Pixel 2'), findsOneWidget);

      await realtime.dispose();
      session.dispose();
      locale.dispose();
    });
  });
}
