import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'dart:typed_data';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:shipper_app/core/config/app_api_config.dart';
import 'package:shipper_app/core/database/app_database.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/network/connectivity_service.dart';
import 'package:shipper_app/core/session/secure_token_storage.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/presentation/screens/login_screen.dart';
import 'package:shipper_app/features/verification/data/verification_repository.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';
import 'package:shipper_app/features/verification/presentation/screens/verify_identity_screen.dart';
import 'package:shipper_app/main.dart';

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
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 60)),
      refreshToken: 'rotated-refresh-$refreshCalls',
      fullName: 'شركة النور للتجارة',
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
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 60)),
      refreshToken: 'reauth-refresh-$loginCalls',
      fullName: 'شركة النور للتجارة',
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
    return IdentityAuthEnvelope(
      accessToken: 'device-otp-access',
      expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 60)),
      refreshToken: 'device-otp-refresh',
      fullName: 'شركة النور للتجارة',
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
  }) async => 60;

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

  group('ShipperApp SecureTokenStorage iOS Keychain Guard', () {
    test('purges lingering iOS Keychain data on fresh install and persists afterwards', () async {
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

      await storage.ensureCleanInstallOnFirstRun(prefs);
      expect(await storage.readSession(), isNull);

      await storage.writeSession(
        StoredAuthSession(
          accessToken: 'active-access',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 10)),
          refreshToken: 'active-refresh',
        ),
      );
      await storage.ensureCleanInstallOnFirstRun(prefs);
      expect((await storage.readSession())?.accessToken, 'active-access');
    });
  });

  group('ShipperApp AuthHttpClient Single-Flight & Resilience', () {
    test('deduplicates 8 parallel 401 responses into 1 /refresh call', () async {
      final storage = SecureTokenStorage(store: _InMemorySecureStore());
      final transport = _FakeAuthTransport()
        ..onRefresh = (rt) async {
          await Future<void>.delayed(const Duration(milliseconds: 25));
          return IdentityAuthEnvelope(
            accessToken: 'new-jwt-token',
            expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 60)),
            refreshToken: 'new-rt',
          );
        };

      final session = ShipperSessionController(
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
          (i) => client.get(Uri.parse('https://api.hamoola.test/shipments/$i')),
        ),
      );

      expect(transport.refreshCalls, 1);
      expect(responses.every((r) => r.statusCode == 200), isTrue);
      client.close();
      session.dispose();
    });

    test('SocketException on refresh preserves stored tokens without logout', () async {
      final storage = SecureTokenStorage(store: _InMemorySecureStore());
      final transport = _FakeAuthTransport()
        ..onRefresh = (_) async => throw const TransientNetworkException('offline');

      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: transport,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'expiring-jwt',
          expiresAt: DateTime.now().toUtc().add(const Duration(seconds: 20)),
          refreshToken: 'keep-me-rt',
        ),
      );

      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'en',
        innerClient: MockClient((_) async => throw const SocketException('No internet')),
      );

      await expectLater(
        client.get(Uri.parse('https://api.hamoola.test/shipments')),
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
      final session = ShipperSessionController(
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
          expect(utf8.decode(request.bodyBytes), contains('shipper-id-front'));
          return http.Response('{"success":true}', 200);
        }),
      );

      final response = await client.sendMultipart(() {
        final req = http.MultipartRequest(
          'POST',
          Uri.parse('https://api.hamoola.test/kyc/upload'),
        );
        req.files.add(
          http.MultipartFile.fromBytes(
            'frontImage',
            utf8.encode('shipper-id-front'),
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

    test('HttpVerificationRepository submits multipart KYC photos cleanly even across 401 refresh', () async {
      final storage = SecureTokenStorage(store: _InMemorySecureStore());
      final transport = _FakeAuthTransport();
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: transport,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'stale-jwt',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 10)),
          refreshToken: 'rt-kyc',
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
          final bodyText = utf8.decode(request.bodyBytes, allowMalformed: true);
          expect(request.headers['Authorization'], 'Bearer rotated-access-1');
          expect(bodyText, contains('name="idFront"'));
          expect(bodyText, contains('name="idBack"'));
          expect(bodyText, contains('name="selfieWithId"'));
          expect(bodyText, contains('name="idIssueDate"'));
          return http.Response(
            jsonEncode(<String, dynamic>{
              'success': true,
              'data': <String, dynamic>{
                'requestId': 'req-kyc-9',
                'status': 'SUBMITTED',
                'attemptNumber': 1,
                'isLockedForReview': true,
                'canEdit': false,
                'documents': <dynamic>[],
              },
            }),
            200,
          );
        }),
      );

      final repo = HttpVerificationRepository(httpClient: client);
      final jpegStub = Uint8List.fromList(<int>[0xFF, 0xD8, 0xFF, 0xD9]);
      final result = await repo.submitPersonalIdVerification(
        firstName: 'أحمد',
        secondName: 'علي',
        thirdName: 'صالح',
        lastName: 'الشميري',
        nationalityCode: 'YE',
        idNumber: '01010123456',
        idIssuingAuthority: 'صنعاء',
        idIssueDate: '2020-01-01',
        idExpiryDate: '2030-01-01',
        placeOfBirth: 'صنعاء',
        dateOfBirth: '1995-05-05',
        photos: <IdentityPhotoSlot, CapturedIdentityPhoto>{
          IdentityPhotoSlot.front: CapturedIdentityPhoto(
            slot: IdentityPhotoSlot.front,
            bytes: jpegStub,
            fileName: 'idFront.jpg',
          ),
          IdentityPhotoSlot.back: CapturedIdentityPhoto(
            slot: IdentityPhotoSlot.back,
            bytes: jpegStub,
            fileName: 'idBack.jpg',
          ),
          IdentityPhotoSlot.selfie: CapturedIdentityPhoto(
            slot: IdentityPhotoSlot.selfie,
            bytes: jpegStub,
            fileName: 'selfieWithId.jpg',
          ),
        },
        languageCode: 'ar',
      );

      expect(attempts, 2);
      expect(result, isA<Ok<PersonalIdVerificationState>>());
      final state = (result as Ok<PersonalIdVerificationState>).value;
      expect(state.status, 'SUBMITTED');
      expect(state.isLockedForReview, isTrue);

      client.close();
      session.dispose();
    });
  });

  group('ShipperApp ConnectivityBanner & 3-state ReauthSheet', () {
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
      final session = ShipperSessionController(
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
          fullName: 'محمد الشاحن',
          countryCode: '+967',
          phoneNumber: '771234567',
          verificationStatus: 'VERIFIED',
        ),
      );

      await tester.pumpWidget(
        ShipperApp(
          initialLocation: '/home',
          sessionController: session,
          connectivityService: connectivity,
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('لا يوجد اتصال بالإنترنت'), findsNothing);
      expect(find.text('أهلاً، محمد'), findsOneWidget);
      expect(tester.takeException(), isNull);

      session.handleTerminalUnauthorized();
      await tester.pumpAndSettle();

      expect(find.text('أهلاً، محمد'), findsOneWidget);
      expect(find.text('انتهت صلاحية الجلسة'), findsOneWidget);
      expect(find.text('+967 771234567'), findsOneWidget);

      final verifyBtn = find.widgetWithText(ElevatedButton, 'تأكيد ومتابعة');
      await tester.tap(verifyBtn);
      await tester.pumpAndSettle();
      expect(find.text('يرجى إدخال كلمة المرور.'), findsOneWidget);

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
      expect(find.text('أهلاً، شركة'), findsOneWidget);

      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
      await probe.dispose();
    });

    testWidgets(
        'terminal unauthorized without active session redirects to /login with reason=session_expired and returnTo',
        (WidgetTester tester) async {
      SharedPreferences.setMockInitialValues(<String, Object>{});
      final storage = SecureTokenStorage(store: _InMemorySecureStore());
      final transport = _FakeAuthTransport();
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: transport,
        enforceAuthRedirect: true,
        initialAuthStatus: SessionAuthStatus.authenticated,
      );
      final fakeRepo = _RedirectMockAuthRepository();

      session.handleTerminalUnauthorized();

      expect(session.authStatus, SessionAuthStatus.unauthenticated);
      expect(session.sessionExpiredRedirect, isTrue);

      await tester.pumpWidget(
        ShipperApp(
          initialLocation: '/verify-identity',
          sessionController: session,
          authRepository: fakeRepo,
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(LoginScreen), findsOneWidget);
      expect(
        find.text('انتهت صلاحية جلستك. يرجى تسجيل الدخول مجدداً للمتابعة.'),
        findsOneWidget,
      );
      await tester.tap(find.text('حسنا'));
      await tester.pumpAndSettle();

      final fields = find.byType(TextField);
      await tester.enterText(fields.at(0), '771234567');
      await tester.enterText(fields.at(1), 'Secret123');
      final loginBtn = find.widgetWithText(ElevatedButton, 'تسجيل الدخول');
      await tester.ensureVisible(loginBtn);
      await tester.tap(loginBtn);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      expect(session.sessionExpiredRedirect, isFalse);
      expect(find.byType(VerifyIdentityScreen), findsOneWidget);
      expect(fakeRepo.closed, isFalse);
      fakeRepo.close();
      expect(fakeRepo.closed, isTrue);
    });
  });

  group('ShipperSessionController automatic /auth/me profile sync', () {
    test('restoreSession syncs live VERIFIED status into session, storage, and Drift even when token is fresh', () async {
      sqfliteFfiInit();
      SharedPreferences.setMockInitialValues(<String, Object>{
        AppApiConfig.hasRunBeforePrefKey: true,
      });
      final storage = SecureTokenStorage(store: _InMemorySecureStore());
      final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
      await storage.writeSession(
        StoredAuthSession(
          accessToken: 'fresh-jwt',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 25)),
          refreshToken: 'fresh-rt',
          userId: 'user-sync-1',
          portalAccountId: 'portal-sync-1',
          customerCode: 'HML-CUS-00054',
          firstName: 'أحمد',
          lastName: 'اليمني',
          fullName: 'أحمد اليمني',
          countryCode: '+967',
          phoneNumber: '779911223',
          accountType: 'SHIPPER_INDIVIDUAL',
          accountStatus: 'ACTIVE',
          verificationStatus: 'UNVERIFIED',
        ),
      );

      var meCalls = 0;
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: _FakeAuthTransport(),
        database: db,
        profileSynchronizer: () async {
          meCalls++;
          return const IdentityUserSnapshot(
            userId: 'user-sync-1',
            portalAccountId: 'portal-sync-1',
            customerCode: 'HML-CUS-00054',
            firstName: 'أحمد',
            secondName: 'محمد',
            thirdName: 'علي',
            lastName: 'اليمني',
            fullName: 'أحمد اليمني',
            countryCode: '+967',
            phoneNumber: '779911223',
            accountType: 'SHIPPER_INDIVIDUAL',
            accountStatus: 'ACTIVE',
            verificationStatus: 'VERIFIED',
          );
        },
      );

      await session.restoreSession();

      expect(meCalls, 1);
      expect(session.accountStatus, ShipperAccountStatus.active);
      expect(session.secondName, 'محمد');
      expect(session.thirdName, 'علي');

      final persisted = await storage.readSession();
      expect(persisted?.verificationStatus, 'VERIFIED');
      final cached = await db.getLatestCachedProfile();
      expect(cached?.verificationStatus, 'VERIFIED');

      session.dispose();
      await db.close();
    });

    test('syncCurrentUserProfile preserves session on TransientNetworkException and ignores stale result after signOut', () async {
      final storage = SecureTokenStorage(store: _InMemorySecureStore());
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: _FakeAuthTransport(),
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'active-jwt',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 20)),
          refreshToken: 'active-rt',
          userId: 'user-sync-2',
          verificationStatus: 'UNDER_REVIEW',
        ),
      );

      session.setProfileSynchronizer(() async {
        throw const TransientNetworkException('Offline');
      });
      await session.syncCurrentUserProfile();
      expect(session.authStatus, SessionAuthStatus.authenticated);
      expect(session.accountStatus, ShipperAccountStatus.underReview);

      final gate = Completer<IdentityUserSnapshot?>();
      session.setProfileSynchronizer(() => gate.future);
      final inFlight = session.syncCurrentUserProfile();
      await session.signOut();
      gate.complete(
        const IdentityUserSnapshot(
          userId: 'user-sync-2',
          verificationStatus: 'VERIFIED',
        ),
      );
      await inFlight;

      expect(session.authStatus, SessionAuthStatus.unauthenticated);
      expect(session.accountStatus, ShipperAccountStatus.unverified);
      session.dispose();
    });

    testWidgets('AppLifecycleState.resumed and connectivity recovery sync /auth/me through 401 refresh and update HomeTabView', (WidgetTester tester) async {
      SharedPreferences.setMockInitialValues(<String, Object>{});
      final probe = _FakeConnectivityProbe([ConnectivityResult.none]);
      final connectivity = ConnectivityService(
        probe: probe,
        debounceDuration: Duration.zero,
      );
      await connectivity.start();

      final storage = SecureTokenStorage(store: _InMemorySecureStore());
      final transport = _FakeAuthTransport();
      final session = ShipperSessionController(
        tokenStorage: storage,
        transport: transport,
        enforceAuthRedirect: true,
        initialAuthStatus: SessionAuthStatus.authenticated,
      );
      await session.applyAuthenticatedEnvelope(
        IdentityAuthEnvelope(
          accessToken: 'stale-access',
          expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 10)),
          refreshToken: 'rt-sync',
          userId: 'user-sync-3',
          firstName: 'أحمد',
          lastName: 'اليمني',
          fullName: 'أحمد اليمني',
          countryCode: '+967',
          phoneNumber: '779911223',
          verificationStatus: 'UNDER_REVIEW',
        ),
      );

      var meCalls = 0;
      final client = AuthHttpClient(
        tokenDelegate: session,
        languageCodeProvider: () => 'ar',
        innerClient: MockClient((request) async {
          if (request.url.path == AppApiConfig.meUri().path) {
            meCalls++;
            if (meCalls == 1) {
              return http.Response('{"success":false}', 401);
            }
            return http.Response(
              jsonEncode(<String, dynamic>{
                'success': true,
                'data': <String, dynamic>{
                  'userId': 'user-sync-3',
                  'customerCode': 'HML-CUS-00054',
                  'firstName': 'أحمد',
                  'lastName': 'اليمني',
                  'fullName': 'أحمد اليمني',
                  'countryCode': '+967',
                  'phoneNumber': '779911223',
                  'accountType': 'SHIPPER_INDIVIDUAL',
                  'accountStatus': 'ACTIVE',
                  'verificationStatus': 'VERIFIED',
                },
              }),
              200,
              headers: const {'content-type': 'application/json; charset=utf-8'},
            );
          }
          return http.Response('{"success":true}', 200);
        }),
      );
      session.setProfileSynchronizer(() async {
        final res = await client.get(AppApiConfig.meUri());
        return IdentityUserSnapshot.tryParseResponseBody(res.body);
      });

      await tester.pumpWidget(
        ShipperApp(
          initialLocation: '/home',
          sessionController: session,
          connectivityService: connectivity,
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('طلب التوثيق قيد المراجعة'), findsOneWidget);

      // Network recovers -> ShipperApp connectivity listener runs syncCurrentUserProfile()
      probe.emit([ConnectivityResult.wifi]);
      await tester.pumpAndSettle();

      expect(meCalls, 2);
      expect(transport.refreshCalls, 1);
      expect(session.accountStatus, ShipperAccountStatus.active);
      expect(find.text('طلب التوثيق قيد المراجعة'), findsNothing);

      client.close();
      await probe.dispose();
    });
  });
}

class _RedirectMockAuthRepository implements AuthRepository {
  bool closed = false;

  @override
  Future<void> syncCountries({String languageCode = 'ar'}) async {}

  @override
  void close() {
    closed = true;
  }

  @override
  Future<ApiResult<PublicAuthPolicy>> fetchAuthPolicy({
    required String languageCode,
  }) async =>
      const Ok(PublicAuthPolicy());

  @override
  Future<ApiResult<ActiveTermsVersion>> fetchActiveTerms({
    required String targetRole,
    required String languageCode,
  }) async =>
      const Failure<ActiveTermsVersion>('');

  @override
  Future<ApiResult<OtpChallengeResult>> startRegistration({
    required String firstName,
    required String secondName,
    required String thirdName,
    required String lastName,
    required String countryCode,
    required String phoneNumber,
    required String termsVersionId,
    required String languageCode,
  }) async =>
      const Failure<OtpChallengeResult>('');

  @override
  Future<ApiResult<OtpChallengeResult>> resendOtp({
    required String countryCode,
    required String phoneNumber,
    required String purpose,
    required String languageCode,
  }) async =>
      const Failure<OtpChallengeResult>('');

  @override
  Future<ApiResult<VerifyOtpResult>> verifyOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String purpose,
    required String languageCode,
  }) async =>
      const Failure<VerifyOtpResult>('');

  @override
  Future<ApiResult<IdentityAuthEnvelope>> setPassword({
    required String setupToken,
    required String password,
    required String confirmPassword,
    required String languageCode,
    String? deviceId,
  }) async =>
      const Failure<IdentityAuthEnvelope>('');

  @override
  Future<ApiResult<OtpChallengeResult>> startForgotPassword({
    required String countryCode,
    required String phoneNumber,
    required String languageCode,
  }) async =>
      const Failure<OtpChallengeResult>('');

  @override
  Future<ApiResult<VerifyOtpResult>> verifyForgotPasswordOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
  }) async =>
      const Failure<VerifyOtpResult>('');

  @override
  Future<ApiResult<void>> resetForgotPassword({
    required String setupToken,
    required String password,
    required String confirmPassword,
    required String languageCode,
  }) async =>
      const Ok<void>(null);

  @override
  Future<ApiResult<IdentityAuthEnvelope>> loginWithPassword({
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  }) async {
    return Ok(
      IdentityAuthEnvelope(
        accessToken: 'jwt-restored',
        expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
        refreshToken: 'rt-restored',
        firstName: 'أحمد',
        lastName: 'الشميري',
        countryCode: countryCode,
        phoneNumber: phoneNumber,
        verificationStatus: 'UNVERIFIED',
      ),
    );
  }

  @override
  Future<ApiResult<IdentityAuthEnvelope>> verifyDeviceOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
    String? deviceId,
  }) async =>
      const Failure<IdentityAuthEnvelope>('');

  @override
  Future<ApiResult<List<UserTrustedDevice>>> listDevices({
    required String languageCode,
  }) async =>
      const Ok<List<UserTrustedDevice>>(<UserTrustedDevice>[]);

  @override
  Future<ApiResult<void>> promotePrimaryDevice({
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
  }) async =>
      const Ok<void>(null);

  @override
  Future<ApiResult<void>> removeDevice({
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
  }) async =>
      const Ok<void>(null);

  @override
  Future<ApiResult<void>> logoutOtherDevices({
    required String languageCode,
  }) async =>
      const Ok<void>(null);

  @override
  Future<ApiResult<void>> changePassword({
    required String currentPassword,
    required String newPassword,
    required String confirmNewPassword,
    required String languageCode,
  }) async =>
      const Ok<void>(null);

  @override
  Future<ApiResult<void>> requestAccountDeletion({
    required String currentPassword,
    required String? reason,
    required String languageCode,
  }) async =>
      const Ok<void>(null);

  @override
  Future<ApiResult<void>> cancelAccountDeletion({
    required String languageCode,
  }) async =>
      const Ok<void>(null);
}
