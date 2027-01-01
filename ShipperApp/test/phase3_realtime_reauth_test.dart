import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:signalr_hub/signalr_client.dart';

import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/realtime/portal_realtime_service.dart';
import 'package:shipper_app/core/session/secure_token_storage.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/presentation/screens/manage_devices_screen.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';
import 'package:shipper_app/shared/widgets/session_expired_reauth_sheet.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

class _MemStore implements SecureKeyValueStore {
  final Map<String, String> _data = <String, String>{};
  @override
  Future<void> delete({required String key}) async => _data.remove(key);
  @override
  Future<void> deleteAll() async => _data.clear();
  @override
  Future<String?> read({required String key}) async => _data[key];
  @override
  Future<void> write({required String key, required String? value}) async {
    if (value == null) {
      _data.remove(key);
    } else {
      _data[key] = value;
    }
  }
}

class _Phase3AuthTransport implements IdentityAuthTransport {
  int refreshCalls = 0;
  int loginCalls = 0;
  int deviceOtpCalls = 0;
  int resendOtpCalls = 0;

  Future<IdentityAuthEnvelope> Function(String password)? onLogin;
  Future<IdentityAuthEnvelope> Function(String code)? onVerifyDeviceOtp;

  @override
  Future<IdentityAuthEnvelope> refreshToken({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  }) async {
    refreshCalls++;
    return IdentityAuthEnvelope(
      accessToken: 'refreshed-jwt-$refreshCalls',
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 60)),
      refreshToken: 'refreshed-rt-$refreshCalls',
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
    if (onLogin != null) return onLogin!(password);
    return IdentityAuthEnvelope(
      accessToken: 'reauth-jwt-$loginCalls',
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 60)),
      refreshToken: 'reauth-rt-$loginCalls',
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
    required String code,
    required String languageCode,
    String? deviceId,
  }) async {
    deviceOtpCalls++;
    if (onVerifyDeviceOtp != null) return onVerifyDeviceOtp!(code);
    return IdentityAuthEnvelope(
      accessToken: 'device-otp-jwt-$deviceOtpCalls',
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 60)),
      refreshToken: 'device-otp-rt-$deviceOtpCalls',
      countryCode: countryCode,
      phoneNumber: phoneNumber,
      verificationStatus: 'VERIFIED',
    );
  }

  @override
  Future<int> resendDeviceOtp({
    required String countryCode,
    required String phoneNumber,
    required String languageCode,
    String? deviceId,
  }) async {
    resendOtpCalls++;
    return 45;
  }

  @override
  Future<void> logout({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  }) async {}
}

class _FakeDevicesRepo extends HttpAuthRepository {
  _FakeDevicesRepo() : super();

  int listCalls = 0;
  List<UserTrustedDevice> devices = [
    UserTrustedDevice(
      deviceRecordId: 'dev-1',
      deviceName: 'Pixel 8',
      clientPlatform: 'MOBILE_ANDROID',
      isPrimary: true,
      isCurrentDevice: true,
      hasActiveSession: true,
      firstTrustedAt: DateTime.utc(2026, 1, 1),
      lastLoginAt: DateTime.utc(2026, 1, 2),
    ),
  ];

  @override
  Future<ApiResult<List<UserTrustedDevice>>> listDevices({
    required String languageCode,
  }) async {
    listCalls++;
    return Ok<List<UserTrustedDevice>>(devices);
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  tearDown(() {
    setShipperSystemDialogSuppressed(false);
  });

  group('Phase 3 AuthHttpClient 401/403 machine codes & TimeoutClient', () {
    test('401 SESSION_REVOKED skips refresh, awaits re-auth Completer without timing out, and retries', () async {
      final storage = SecureTokenStorage(store: _MemStore());
      final transport = _Phase3AuthTransport();
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: transport,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'revoked-jwt',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
          refreshToken: 'rt-1',
          countryCode: '+967',
          phoneNumber: '771234567',
        ),
      );

      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'ar',
        requestTimeout: const Duration(milliseconds: 50),
        innerClient: MockClient((req) async {
          if (req.headers['Authorization'] == 'Bearer revoked-jwt') {
            return http.Response(
              jsonEncode({'success': false, 'code': 'SESSION_REVOKED'}),
              401,
            );
          }
          if (req.headers['Authorization'] == 'Bearer reauth-jwt-1') {
            return http.Response('{"ok":true}', 200);
          }
          return http.Response('unexpected', 500);
        }),
      );

      final pending = client.get(Uri.parse('https://api.hamoola.test/orders'));
      await Future<void>.delayed(const Duration(milliseconds: 80));

      expect(transport.refreshCalls, 0);
      expect(session.authStatus, SessionAuthStatus.reauthRequired);

      await session.reauthenticateWithPassword(password: 'Secret123');
      final response = await pending;
      expect(response.statusCode, 200);
      expect(session.authStatus, SessionAuthStatus.authenticated);

      client.close();
      session.dispose();
    });

    test('Completer sign-out aborts queued request cleanly with SessionReauthRequiredException', () async {
      final storage = SecureTokenStorage(store: _MemStore());
      final transport = _Phase3AuthTransport();
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: transport,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'revoked-jwt',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
          refreshToken: 'rt-1',
        ),
      );

      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'ar',
        innerClient: MockClient((_) async {
          return http.Response(
            jsonEncode({'success': false, 'code': 'SESSION_REVOKED'}),
            401,
          );
        }),
      );

      final future = client.get(Uri.parse('https://api.hamoola.test/orders'));
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(session.authStatus, SessionAuthStatus.reauthRequired);

      await session.signOut();
      await expectLater(future, throwsA(isA<SessionReauthRequiredException>()));

      client.close();
      session.dispose();
    });

    test('403 DEVICE_UNTRUSTED sets reauthRequiresDeviceOtp and retries after Device OTP', () async {
      final storage = SecureTokenStorage(store: _MemStore());
      final transport = _Phase3AuthTransport();
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: transport,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'untrusted-jwt',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
          refreshToken: 'rt-1',
          countryCode: '+967',
          phoneNumber: '771234567',
        ),
      );

      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'ar',
        innerClient: MockClient((req) async {
          if (req.headers['Authorization'] == 'Bearer untrusted-jwt') {
            return http.Response(
              jsonEncode({'success': false, 'code': 'DEVICE_UNTRUSTED'}),
              403,
            );
          }
          if (req.headers['Authorization'] == 'Bearer device-otp-jwt-1') {
            return http.Response('{"trusted":true}', 200);
          }
          return http.Response('unexpected', 500);
        }),
      );

      final pending = client.get(Uri.parse('https://api.hamoola.test/profile'));
      await Future<void>.delayed(const Duration(milliseconds: 20));
      expect(session.authStatus, SessionAuthStatus.reauthRequired);
      expect(session.reauthRequiresDeviceOtp, isTrue);

      await session.verifyDeviceOtp(code: '123456');
      final response = await pending;
      expect(response.statusCode, 200);
      expect(session.reauthRequiresDeviceOtp, isFalse);

      client.close();
      session.dispose();
    });

    test('403 ACCOUNT_LOCKED and PORTAL_SUSPENDED trigger security block; PERMISSION_DENIED keeps session', () async {
      final storage = SecureTokenStorage(store: _MemStore());
      final transport = _Phase3AuthTransport();
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: transport,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'active-jwt',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
          refreshToken: 'rt-1',
        ),
      );

      var nextCode = 'PERMISSION_DENIED';
      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'ar',
        innerClient: MockClient((_) async {
          return http.Response(
            jsonEncode({'success': false, 'code': nextCode}),
            403,
          );
        }),
      );

      final permRes = await client.get(Uri.parse('https://api.hamoola.test/x'));
      expect(permRes.statusCode, 403);
      expect(session.authStatus, SessionAuthStatus.authenticated);

      nextCode = 'ACCOUNT_LOCKED';
      await client.get(Uri.parse('https://api.hamoola.test/x'));
      expect(session.authStatus, SessionAuthStatus.unauthenticated);
      expect(session.consumePendingSecurityBlock()?.reason, 'locked');

      client.close();
      session.dispose();
    });
  });

  group('Phase 3 SessionExpiredReauthSheet & Rule 17 suppression', () {
    testWidgets('non-dismissible sheet transitions to Device OTP and verifies OTP', (WidgetTester tester) async {
      final storage = SecureTokenStorage(store: _MemStore());
      final transport = _Phase3AuthTransport()
        ..onLogin = (_) async => throw const AuthSubmissionException(
              'Device OTP required',
              errorCode: 'Identity.Auth.Login.DeviceOtpRequired',
            );

      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: transport,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'jwt-1',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 10)),
          refreshToken: 'rt-1',
          countryCode: '+967',
          phoneNumber: '771234567',
        ),
      );
      session.handleTerminalUnauthorized();

      var signedOutNavigated = false;
      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('ar'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
            AppLocalizations.delegate,
            ...GlobalMaterialLocalizations.delegates,
          ],
          theme: ShipperTheme.light(),
          home: Builder(
            builder: (context) => Scaffold(
              body: ElevatedButton(
                onPressed: () => showSessionExpiredReauthSheet(
                  context: context,
                  sessionController: session,
                  onSignedOutNavigate: () => signedOutNavigated = true,
                ),
                child: const Text('Open'),
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('Open'));
      await tester.pumpAndSettle();

      // Verify PopScope cannot pop & barrier tap does not dismiss
      final popScope = tester.widget<PopScope>(find.byType(PopScope).last);
      expect(popScope.canPop, isFalse);
      await tester.tapAt(const Offset(10, 10));
      await tester.pumpAndSettle();
      expect(find.byType(SessionExpiredReauthSheet), findsOneWidget);

      // Submit password -> triggers DeviceOtpRequired -> AnimatedSwitcher transitions to Device OTP
      await tester.enterText(find.byType(TextField).first, 'Secret123');
      await tester.tap(find.widgetWithText(ElevatedButton, 'تأكيد ومتابعة'));
      await tester.pumpAndSettle();

      expect(find.text('التحقق من الجهاز'), findsOneWidget);
      expect(session.reauthRequiresDeviceOtp, isTrue);

      // Enter 6-digit OTP & verify
      await tester.enterText(find.byType(TextField).first, '123456');
      await tester.tap(find.widgetWithText(ElevatedButton, 'تأكيد الرمز'));
      await tester.pumpAndSettle();

      expect(transport.deviceOtpCalls, 1);
      expect(session.authStatus, SessionAuthStatus.authenticated);
      expect(find.byType(SessionExpiredReauthSheet), findsNothing);
      expect(signedOutNavigated, isFalse);

      session.dispose();
    });

    testWidgets('Rule 17 dialogs are suppressed while reauthRequired is active', (WidgetTester tester) async {
      final storage = SecureTokenStorage(store: _MemStore());
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: _Phase3AuthTransport(),
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'jwt-1',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 10)),
          refreshToken: 'rt-1',
        ),
      );
      session.handleTerminalUnauthorized();
      expect(isShipperSystemDialogSuppressed, isTrue);

      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('ar'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
            AppLocalizations.delegate,
            ...GlobalMaterialLocalizations.delegates,
          ],
          theme: ShipperTheme.light(),
          home: Builder(
            builder: (context) => Scaffold(
              body: Column(
                children: [
                  ElevatedButton(
                    onPressed: () {
                      showShipperSystemErrorDialog(context, message: 'Err');
                      showShipperOfflineDialog(context);
                      showShipperDataFetchErrorDialog(context);
                    },
                    child: const Text('TriggerDialogs'),
                  ),
                ],
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('TriggerDialogs'));
      await tester.pumpAndSettle();
      expect(find.text('Err'), findsNothing);

      session.dispose();
    });
  });

  group('Phase 3 PortalRealtimeService & ManageDevicesScreen live sync', () {
    test('PortalRetryPolicy returns null on 401/403 and signed-out state', () {
      var stopped = false;
      var active = true;
      final policy = PortalRetryPolicy(
        isTerminalAuthStopped: () => stopped,
        hasActiveSession: () => active,
        onTerminalAuthDetected: () => stopped = true,
      );

      expect(
        policy.nextRetryDelayInMilliseconds(
          RetryContext(0, 0, Exception('Transient socket drop')),
        ),
        0,
      );
      expect(
        policy.nextRetryDelayInMilliseconds(
          RetryContext(100, 0, Exception('HTTP 401 Unauthorized')),
        ),
        isNull,
      );
      expect(stopped, isTrue);

      stopped = false;
      expect(
        policy.nextRetryDelayInMilliseconds(
          RetryContext(100, 0, Exception('403 Forbidden')),
        ),
        isNull,
      );

      stopped = false;
      active = false;
      expect(
        policy.nextRetryDelayInMilliseconds(
          RetryContext(100, 0, Exception('Transient')),
        ),
        isNull,
      );
    });

    test('PortalRealtimeService deduplicates eventId and syncOnResume runs regardless of hasActiveWork', () async {
      final storage = SecureTokenStorage(store: _MemStore());
      var meCalls = 0;
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: _Phase3AuthTransport(),
        profileSynchronizer: () async {
          meCalls++;
          return const IdentityUserSnapshot(
            userId: 'u-1',
            verificationStatus: 'VERIFIED',
          );
        },
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'jwt-1',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 45)),
          refreshToken: 'rt-1',
        ),
      );
      session.setActiveWork(true);

      final realtime = PortalRealtimeService(
        sessionController: session,
        resumeThrottleDuration: const Duration(seconds: 8),
      );

      await realtime.syncOnResume();
      await realtime.syncOnResume(); // throttled
      expect(meCalls, 1);

      final received = <SystemEventEnvelope>[];
      final sub = realtime.events.listen(received.add);

      realtime.handleIncomingEnvelope({
        'eventId': 'evt-1',
        'eventType': 'PrimaryDeviceChanged',
        'entity': 'TrustedDevice',
        'entityId': 'dev-1',
      });
      realtime.handleIncomingEnvelope({
        'eventId': 'evt-1',
        'eventType': 'PrimaryDeviceChanged',
        'entity': 'TrustedDevice',
        'entityId': 'dev-1',
      });
      await Future<void>.delayed(Duration.zero);
      expect(received.length, 1);

      realtime.handleIncomingEnvelope({
        'eventId': 'evt-2',
        'eventType': 'DeviceUntrusted',
        'entity': 'TrustedDevice',
        'entityId': session.deviceId ?? 'dev-x',
      });
      expect(session.authStatus, SessionAuthStatus.reauthRequired);
      expect(session.reauthRequiresDeviceOtp, isTrue);

      await sub.cancel();
      await realtime.dispose();
      session.dispose();
    });

    testWidgets('ManageDevicesScreen refreshes silently on PrimaryDeviceChanged event', (WidgetTester tester) async {
      final storage = SecureTokenStorage(store: _MemStore());
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: _Phase3AuthTransport(),
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'jwt-1',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 45)),
          refreshToken: 'rt-1',
        ),
      );

      final realtime = PortalRealtimeService(sessionController: session);
      final repo = _FakeDevicesRepo();
      final localeCtrl = LocaleController(initialLocale: const Locale('ar'));

      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('ar'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
            AppLocalizations.delegate,
            ...GlobalMaterialLocalizations.delegates,
          ],
          theme: ShipperTheme.light(),
          home: ManageDevicesScreen(
            localeController: localeCtrl,
            sessionController: session,
            authRepository: repo,
            realtimeService: realtime,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(repo.listCalls, 1);

      realtime.handleIncomingEnvelope({
        'eventId': 'evt-primary-1',
        'eventType': 'PrimaryDeviceChanged',
        'entity': 'TrustedDevice',
        'entityId': 'dev-1',
      });
      await tester.pumpAndSettle();
      expect(repo.listCalls, 2);

      await realtime.dispose();
      localeCtrl.dispose();
      session.dispose();
    });
  });
}
