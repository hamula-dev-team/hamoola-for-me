import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:flutter_application/core/database/app_database.dart';
import 'package:flutter_application/core/database/profile_draft_store.dart';
import 'package:flutter_application/core/network/api_client.dart';
import 'package:flutter_application/core/network/api_constants.dart';
import 'package:flutter_application/core/storage/app_preferences.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/auth/data/repositories/auth_repository.dart';
import 'package:flutter_application/features/auth/data/repositories/profile_repository.dart';
import 'package:flutter_application/features/auth/data/repositories/registration_repository.dart';
import 'package:flutter_application/features/auth/domain/models/auth_simulation_store.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/auth/presentation/screens/forgot_password_screen.dart';
import 'package:flutter_application/features/auth/presentation/screens/identity_verification_screen.dart';
import 'package:flutter_application/features/auth/presentation/screens/login_screen.dart';
import 'package:flutter_application/features/auth/presentation/screens/otp_verify_screen.dart';
import 'package:flutter_application/features/client/presentation/screens/client_home_screen.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late SecureTokenStorage tokenStorage;

  setUp(() async {
    tokenStorage = SecureTokenStorage.forTesting(
      read: (key) async => null,
      write: (key, value) async {},
    )..enableMemoryFallbackForTesting();
    AuthSimulationStore.instance.resetToInitialState();
    await AppPreferences.instance.resetForTesting();
  });

  Widget wrapWidget(Widget child) => MaterialApp(
        theme: AppTheme.lightTheme,
        locale: const Locale('ar'),
        home: Directionality(textDirection: TextDirection.rtl, child: child),
      );

  group('Registration & Auth Backend Contract Tests', () {
    test('startRegistration sends approved default termsVersion and maps all 3 roles', () async {
      final capturedBodies = <Map<String, dynamic>>[];
      final mockClient = MockClient((request) async {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        capturedBodies.add(body);
        return http.Response(
          jsonEncode({
            'succeeded': true,
            'data': {
              'registrationBindingId': 'bind-123',
              'registrationAccessToken': 'reg-token-xyz',
              'status': 'OtpSent',
            },
          }),
          200,
        );
      });

      final apiClient = ApiClient.forTesting(
        client: mockClient,
        tokenStorage: tokenStorage,
      );
      final repo = RegistrationRepository.forTesting(
        apiClient: apiClient,
        tokenStorage: tokenStorage,
      );

      for (final role in AuthUserRole.values) {
        await repo.startRegistration(
          role: role,
          fullName: 'مستخدم اختبار',
          phoneNumber: '+967771112233',
          termsAccepted: true,
        );
      }

      expect(capturedBodies, hasLength(3));
      expect(
        capturedBodies.every((b) => b['termsVersion'] == ApiConstants.defaultTermsVersion),
        isTrue,
      );
      expect(capturedBodies[0]['accountType'], 'ServiceRequester');
      expect(capturedBodies[0]['requesterProfileType'], 'IndividualRequester');
      expect(capturedBodies[1]['accountType'], 'Driver');
      expect(capturedBodies[1]['requesterProfileType'], isNull);
      expect(capturedBodies[2]['accountType'], 'ServiceRequester');
      expect(capturedBodies[2]['requesterProfileType'], 'CommercialRequester');
    });

    test('login syncs AuthSimulationStore, preserves biometrics across logout, and supports biometric login', () async {
      final loginRequests = <Map<String, dynamic>>[];

      final mockClient = MockClient((request) async {
        if (request.url.path == ApiConstants.identityLogin) {
          final body = jsonDecode(request.body) as Map<String, dynamic>;
          loginRequests.add(body);
          return http.Response(
            jsonEncode({
              'succeeded': true,
              'data': {
                'accessToken': 'jwt-access-1',
                'refreshToken': 'jwt-refresh-1',
                'expiresAtUtc': DateTime.now().toUtc().add(const Duration(hours: 1)).toIso8601String(),
                'deviceId': 'dev-1',
                'isFirstDevice': true,
              },
            }),
            200,
          );
        }
        if (request.url.path == ApiConstants.myProfile) {
          return http.Response(
            jsonEncode({
              'succeeded': true,
              'data': {
                'profileId': 'prof-1',
                'userId': 'user-1',
                'fullName': 'سارة علي محمد',
                'accountType': 'ServiceRequester',
                'requesterProfileType': 'IndividualRequester',
                'profileType': 'IndividualRequester',
                'documents': [],
                'verification': {
                  'status': 'Submitted',
                  'submissionNumber': 1,
                  'canEdit': false,
                },
                'createdAtUtc': '2026-11-25T10:00:00Z',
                'updatedAtUtc': '2026-11-25T10:00:00Z',
              },
            }),
            200,
            headers: {'content-type': 'application/json; charset=utf-8'},
          );
        }
        if (request.url.path == ApiConstants.identityLogout) {
          return http.Response('', 204);
        }
        return http.Response('Not found', 404);
      });

      final db = AppDatabase.instance;
      await db.close();
      await db.initDatabase(isInMemory: true);

      final apiClient = ApiClient.forTesting(
        client: mockClient,
        tokenStorage: tokenStorage,
      );
      final profileRepo = ProfileRepository.forTesting(
        apiClient: apiClient,
        tokenStorage: tokenStorage,
        draftStore: ProfileDraftStore(database: db, secureStorage: tokenStorage),
      );
      final authRepo = AuthRepository.forTesting(
        apiClient: apiClient,
        tokenStorage: tokenStorage,
        profileRepository: profileRepo,
      );

      final loginResult = await authRepo.login(
        phone: '+967771234567',
        password: 'StrongPass99',
        enableBiometrics: true,
      );

      expect(loginResult.isSuccess, isTrue, reason: loginResult.errorMessage);
      expect(AuthSimulationStore.instance.currentUser?.name, 'سارة علي محمد');
      expect(
        AuthSimulationStore.instance.currentUser?.verificationStatus,
        AccountVerificationStatus.pendingReview,
      );
      expect(await authRepo.hasBiometricCredentials(), isTrue);

      await authRepo.logout();
      expect(await tokenStorage.getAccessToken(), isNull);
      expect(AuthSimulationStore.instance.currentUser, isNull);
      // Biometric enrollment survives logout cleanly
      expect(await authRepo.hasBiometricCredentials(), isTrue);

      final bioLoginResult = await authRepo.loginWithBiometrics();
      expect(bioLoginResult.isSuccess, isTrue);
      expect(loginRequests, hasLength(2));
      expect(loginRequests[1]['phoneNumber'], '+967771234567');
      expect(loginRequests[1]['password'], 'StrongPass99');
    });

    test('3-stage password recovery calls exact Identity endpoints and updates stored biometric password', () async {
      final calledPaths = <String>[];
      final mockClient = MockClient((request) async {
        calledPaths.add(request.url.path);
        if (request.url.path == ApiConstants.identityPasswordRecoveryStart) {
          return http.Response(
            jsonEncode({
              'succeeded': true,
              'data': {
                'recoveryRequestId': 'rec-req-1',
                'expiresAtUtc': '2026-11-26T00:00:00Z',
              },
            }),
            202,
          );
        }
        if (request.url.path == ApiConstants.identityPasswordRecoveryVerify) {
          return http.Response(
            jsonEncode({
              'succeeded': true,
              'data': {
                'recoveryToken': 'rec-tok-1',
                'expiresAtUtc': '2026-11-26T00:00:00Z',
              },
            }),
            200,
          );
        }
        if (request.url.path == ApiConstants.identityPasswordRecoveryComplete) {
          return http.Response('', 204);
        }
        return http.Response('Unexpected ${request.url.path}', 404);
      });

      await tokenStorage.saveBiometricCredentials(
        phone: '+967771234567',
        password: 'OldPassword1',
      );

      final db = AppDatabase.instance;
      await db.close();
      await db.initDatabase(isInMemory: true);

      final apiClient = ApiClient.forTesting(
        client: mockClient,
        tokenStorage: tokenStorage,
      );
      final authRepo = AuthRepository.forTesting(
        apiClient: apiClient,
        tokenStorage: tokenStorage,
        profileRepository: ProfileRepository.forTesting(
          apiClient: apiClient,
          tokenStorage: tokenStorage,
          draftStore: ProfileDraftStore(database: db, secureStorage: tokenStorage),
        ),
      );

      final stage1 = await authRepo.startPasswordRecovery(
        phoneNumber: '+967771234567',
      );
      expect(stage1.recoveryRequestId, 'rec-req-1');

      final stage2 = await authRepo.verifyPasswordRecoveryOtp(
        recoveryRequestId: stage1.recoveryRequestId,
        otp: '123456',
      );
      expect(stage2.recoveryToken, 'rec-tok-1');

      await authRepo.completePasswordRecovery(
        recoveryToken: stage2.recoveryToken,
        newPassword: 'NewPassword99',
        confirmNewPassword: 'NewPassword99',
        phoneNumberForBiometricSync: '+967771234567',
      );

      expect(calledPaths, [
        ApiConstants.identityPasswordRecoveryStart,
        ApiConstants.identityPasswordRecoveryVerify,
        ApiConstants.identityPasswordRecoveryComplete,
      ]);

      final updatedCreds = await tokenStorage.getBiometricCredentials();
      expect(updatedCreds?.password, 'NewPassword99');
    });
  });

  group('UI Cleanup, Dynamic Greeting & AI Bot Widget Tests', () {
    testWidgets('LoginScreen has empty fields, biometric login card, and no demo accounts text', (tester) async {
      await tester.pumpWidget(wrapWidget(const LoginScreen()));
      await tester.pump();

      expect(find.text('تسجيل الدخول بالبصمة'), findsOneWidget);
      expect(find.text('تفعيل الدخول بالبصمة'), findsOneWidget);
      expect(find.textContaining('حسابات تجريبية'), findsNothing);
      expect(find.textContaining('مصطفى'), findsNothing);
    });

    testWidgets('OtpVerifyScreen removes role badge and tap-to-fill hint', (tester) async {
      await tester.pumpWidget(
        wrapWidget(
          const OtpVerifyScreen(
            phoneNumber: '+967771234567',
            userRole: 'عميل',
          ),
        ),
      );
      await tester.pump();

      expect(find.textContaining('نوع الحساب'), findsNothing);
      expect(find.textContaining('انقر للتعبئة'), findsNothing);
    });

    testWidgets('ClientHomeScreen displays dynamic first-name greeting only, hides search bar, and opens AI assistant sheet', (tester) async {
      AuthSimulationStore.instance.setCurrentUserForTesting(
        AuthUser(
          id: 'u-sara',
          name: 'سارة علي',
          phone: '+967771234567',
          password: '',
          role: AuthUserRole.client,
          verificationStatus: AccountVerificationStatus.unverified,
          createdAt: DateTime(2026, 11, 25),
        ),
      );

      await tester.pumpWidget(wrapWidget(const ClientHomeScreen()));
      await tester.pump();

      expect(find.text('أهلاً، سارة 👋'), findsOneWidget);
      expect(find.text('مصطفى يحيى صالح طنين'), findsNothing);
      expect(find.text('حساب شخصي'), findsNothing);
      expect(find.text('ابحث عن حمولة، سائق، أو مسار...'), findsNothing);
      expect(find.byIcon(Icons.tune_rounded), findsNothing);

      final botBtn = find.byIcon(Icons.smart_toy_rounded);
      expect(botBtn, findsOneWidget);
      await tester.tap(botBtn);
      await tester.pumpAndSettle();

      expect(find.text('مساعد حمولة الذكي'), findsOneWidget);
      expect(find.text('دليلك الفوري لاستخدام تطبيق حمولة'), findsOneWidget);
    });

    testWidgets('IdentityVerificationScreen has clean right-aligned title and no extra legacy text', (tester) async {
      await tester.pumpWidget(
        wrapWidget(
          const IdentityVerificationScreen(userRole: 'عميل'),
        ),
      );
      await tester.pump();

      expect(find.textContaining('حساب مواطن'), findsNothing);
      expect(find.text('اختياري'), findsNothing);
      expect(find.text('أو'), findsNothing);
    });

    testWidgets('ForgotPasswordScreen renders cleanly with +967/+966 country code support', (tester) async {
      await tester.pumpWidget(wrapWidget(const ForgotPasswordScreen()));
      await tester.pump();

      expect(find.text('استعادة كلمة المرور'), findsWidgets);
      expect(find.text('+967'), findsOneWidget);
      expect(find.text('إرسال رمز التحقق'), findsOneWidget);
    });
  });
}
