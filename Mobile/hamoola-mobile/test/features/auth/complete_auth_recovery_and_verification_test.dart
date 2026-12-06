import 'dart:convert';

import 'package:material_ui/material_ui.dart';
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
import 'package:flutter_application/features/auth/data/models/profile_dtos.dart';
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
    test('startRegistration sends approved default termsVersion, X-Hamoola-Client-Channel Mobile, and Customer for client role', () async {
      final capturedBodies = <Map<String, dynamic>>[];
      final capturedHeaders = <Map<String, String>>[];
      final mockClient = MockClient((request) async {
        capturedHeaders.add(Map<String, String>.from(request.headers));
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
      expect(
        capturedHeaders.every((h) => h[ApiConstants.headerClientChannel] == ApiConstants.clientChannelMobile),
        isTrue,
      );
      expect(capturedBodies[0]['accountType'], 'Customer');
      expect(capturedBodies[0].containsKey('requesterProfileType'), isFalse);
      expect(capturedBodies[1]['accountType'], 'Driver');
      expect(capturedBodies[1].containsKey('requesterProfileType'), isFalse);
      expect(capturedBodies[2]['accountType'], 'IndividualMerchant');
      expect(capturedBodies[2].containsKey('requesterProfileType'), isFalse);
    });

    test('Customer end-to-end mocked registration flow validates phone, starts Customer registration, verifies OTP, completes, and logs in cleanly', () async {
      final capturedRequests = <({String method, String path, Map<String, String> headers, Map<String, dynamic>? body})>[];

      final mockClient = MockClient((request) async {
        final decodedBody = request.body.isNotEmpty
            ? jsonDecode(request.body) as Map<String, dynamic>
            : null;
        capturedRequests.add((
          method: request.method,
          path: request.url.path,
          headers: Map<String, String>.from(request.headers),
          body: decodedBody,
        ));

        if (request.url.path == ApiConstants.registrationValidatePhone) {
          return http.Response(
            jsonEncode({'isValid': true, 'isAvailable': true, 'phoneNumberE164': '+967771234500'}),
            200,
          );
        }
        if (request.url.path == ApiConstants.startRegistration) {
          return http.Response(
            jsonEncode({
              'registrationBindingId': '11111111-1111-1111-1111-111111111111',
              'registrationAccessToken': 'reg-access-customer-1',
              'status': 'PendingVerification',
              'maskedPhoneNumber': '+967 77 *** 500',
            }),
            200,
          );
        }
        if (request.url.path == ApiConstants.verifyRegistrationOtp('11111111-1111-1111-1111-111111111111')) {
          return http.Response(
            jsonEncode({
              'registrationBindingId': '11111111-1111-1111-1111-111111111111',
              'status': 'Verified',
              'maskedPhoneNumber': '+967 77 *** 500',
              'failedAttempts': 0,
            }),
            200,
          );
        }
        if (request.url.path == ApiConstants.completeRegistration('11111111-1111-1111-1111-111111111111')) {
          return http.Response(
            jsonEncode({
              'registrationBindingId': '11111111-1111-1111-1111-111111111111',
              'status': 'Completed',
              'identityUserId': '22222222-2222-2222-2222-222222222222',
              'retryCount': 0,
            }),
            200,
          );
        }
        if (request.url.path == ApiConstants.identityLogin) {
          return http.Response(
            jsonEncode({
              'succeeded': true,
              'data': {
                'accessToken': 'jwt-customer-access',
                'refreshToken': 'jwt-customer-refresh',
                'expiresAtUtc': DateTime.now().toUtc().add(const Duration(minutes: 15)).toIso8601String(),
                'deviceId': 'dev-cust-1',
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
                'profileId': '33333333-3333-3333-3333-333333333333',
                'userId': '22222222-2222-2222-2222-222222222222',
                'fullName': 'أحمد صالح العميل',
                'accountType': 'Customer',
                'profileType': 'Customer',
                'documents': [],
                'verification': {
                  'status': null,
                  'submissionNumber': 0,
                  'canEdit': true,
                },
                'createdAtUtc': '2026-11-29T00:00:00Z',
                'updatedAtUtc': '2026-11-29T00:00:00Z',
              },
            }),
            200,
            headers: {'content-type': 'application/json; charset=utf-8'},
          );
        }
        return http.Response('Unexpected ${request.url.path}', 404);
      });

      final db = AppDatabase.instance;
      await db.close();
      await db.initDatabase(isInMemory: true);

      final apiClient = ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage);
      final regRepo = RegistrationRepository.forTesting(apiClient: apiClient, tokenStorage: tokenStorage);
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

      final phoneCheck = await regRepo.validatePhone('+967771234500');
      expect(phoneCheck.isValid, isTrue);
      expect(phoneCheck.isAvailable, isTrue);

      final started = await regRepo.startRegistration(
        role: AuthUserRole.client,
        fullName: 'أحمد صالح العميل',
        phoneNumber: '+967771234500',
        termsAccepted: true,
      );
      expect(started.registrationBindingId, '11111111-1111-1111-1111-111111111111');

      final otpRes = await regRepo.verifyOtp('123456');
      expect(otpRes.status, 'Verified');

      final completed = await regRepo.completeRegistration('StrongCustomer123!');
      expect(completed.status, 'Completed');
      expect(completed.identityUserId, '22222222-2222-2222-2222-222222222222');

      final loginRes = await authRepo.login(phone: '+967771234500', password: 'StrongCustomer123!');
      expect(loginRes.isSuccess, isTrue);
      expect(loginRes.user?.role, AuthUserRole.client);
      expect(loginRes.user?.name, 'أحمد صالح العميل');
      expect(await tokenStorage.getAccessToken(), 'jwt-customer-access');

      final loadedProfile = await profileRepo.getMyProfile();
      expect(loadedProfile?.isClient, isTrue);
      expect(loadedProfile?.authRole, AuthUserRole.client);

      expect(
        capturedRequests.every((r) => r.headers[ApiConstants.headerClientChannel] == ApiConstants.clientChannelMobile),
        isTrue,
      );
      final startReq = capturedRequests.firstWhere((r) => r.path == ApiConstants.startRegistration);
      expect(startReq.body?['accountType'], 'Customer');
      expect(startReq.body?.containsKey('requesterProfileType'), isFalse);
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

    testWidgets('IdentityVerificationScreen Skip navigates to ClientHomeScreen without saving draft or throwing exception and preserves Unverified status', (tester) async {
      AuthSimulationStore.instance.setCurrentUser(
        AuthUser(
          id: 'cust-skip-1',
          name: 'فهد صالح',
          phone: '774123456',
          password: '',
          role: AuthUserRole.client,
          accountType: 'حساب شخصي',
          verificationStatus: AccountVerificationStatus.unverified,
          createdAt: DateTime(2026, 11, 29),
        ),
      );

      var skipCalled = false;
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.lightTheme,
          locale: const Locale('ar'),
          home: Builder(
            builder: (ctx) => Directionality(
              textDirection: TextDirection.rtl,
              child: IdentityVerificationScreen(
                userRole: 'عميل',
                userName: 'فهد صالح',
                userPhone: '774123456',
                onSkip: () {
                  skipCalled = true;
                  Navigator.of(ctx).pushReplacement(
                    MaterialPageRoute<void>(
                      builder: (_) => const Directionality(
                        textDirection: TextDirection.rtl,
                        child: ClientHomeScreen(autoScrollBanner: false),
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      final skipBtn = find.text('تخطي الآن');
      expect(skipBtn, findsOneWidget);
      await tester.ensureVisible(skipBtn);
      await tester.tap(skipBtn);
      await tester.pumpAndSettle();

      expect(skipCalled, isTrue);
      expect(find.byType(ClientHomeScreen), findsOneWidget);
      expect(find.textContaining('ApiException'), findsNothing);
      expect(find.textContaining('NetworkException'), findsNothing);
      expect(find.text('حسابك غير موثق حالياً'), findsOneWidget);
      expect(
        AuthSimulationStore.instance.currentUser?.verificationStatus,
        AccountVerificationStatus.unverified,
      );
    });

    test('ProfileDraftDto parses Backend UserProfileDraftViewDto empty and populated shapes safely', () {
      final emptyDraft = ProfileDraftDto.fromJson({
        'draftId': 'draft-empty-1',
        'draftStatus': 'Draft',
        'accountType': 'Customer',
        'fullName': 'أحمد صالح',
        'editVersion': 1,
        'lastActivityAtUtc': '2026-11-29T00:00:00Z',
        'frozenAtUtc': null,
        'resumedAtUtc': null,
        'commonIdentity': null,
        'specializedData': null,
        'rejectionInfo': null,
        'documents': <dynamic>[],
      });

      expect(emptyDraft.draftId, 'draft-empty-1');
      expect(emptyDraft.draftStatus, 'Draft');
      expect(emptyDraft.accountType, 'Customer');
      expect(emptyDraft.revision, 1);
      expect(emptyDraft.fullName, 'أحمد صالح');
      expect(emptyDraft.identityData, isNull);
      expect(emptyDraft.specializedData, isNull);
      expect(emptyDraft.rejectionInfo, isNull);
      expect(emptyDraft.documents, isEmpty);

      final populated = ProfileDraftDto.fromJson({
        'draftId': 'draft-full-1',
        'draftStatus': 'Draft',
        'accountType': 'Customer',
        'fullName': 'سالم محمد علي باحميد',
        'editVersion': 3,
        'lastActivityAtUtc': '2026-11-29T01:00:00Z',
        'commonIdentity': {
          'firstName': 'سالم',
          'fatherName': 'محمد',
          'grandfatherName': 'علي',
          'familyName': 'باحميد',
          'identityType': 'NationalIdCard',
          'nationality': 'Yemeni',
          'nationalId': '01010123456',
          'issuingAuthority': 'أمانة العاصمة',
          'issueDate': '2023-01-10',
          'expiryDate': null,
          'placeOfBirth': 'صنعاء',
          'dateOfBirth': '1995-04-20',
        },
        'specializedData': {'note': 'optional'},
        'rejectionInfo': {
          'rejectedAtUtc': '2026-11-28T12:00:00Z',
          'rejectionReasonSummary': 'صورة غير واضحة',
          'submissionNumber': 1,
        },
        'documents': [
          {
            'documentId': 'doc-photo-1',
            'documentType': 'PersonalPhoto',
            'fileName': 'photo.jpg',
            'mimeType': 'image/jpeg',
            'fileSizeBytes': 12345,
            'documentStatus': 'Active',
            'uploadedAtUtc': '2026-11-29T00:50:00Z',
          },
        ],
      });

      expect(populated.revision, 3);
      expect(populated.identityData?.fullName, 'سالم محمد علي باحميد');
      expect(populated.identityData?.documentType, 'NationalIdCard');
      expect(populated.identityData?.nationality, 'Yemeni');
      expect(populated.identityData?.documentNumber, '01010123456');
      expect(populated.identityData?.issuingAuthority, 'أمانة العاصمة');
      expect(populated.identityData?.expiryDate, isNull);
      expect(populated.identityData?.birthPlace, 'صنعاء');
      expect(populated.identityData?.birthDate, '1995-04-20');
      expect(populated.specializedData?['note'], 'optional');
      expect(populated.rejectionInfo?.submissionNumber, 1);
      expect(populated.documents, hasLength(1));
      expect(populated.documents.first.id, 'doc-photo-1');
      expect(populated.documents.first.type, 'PersonalPhoto');
      expect(populated.documents.first.contentType, 'image/jpeg');
      expect(populated.documents.first.length, 12345);
    });

    testWidgets('IdentityVerificationScreen loads empty draft from /api/user-management/profiles/me/draft for new Customer without error', (tester) async {
      final localStorage = SecureTokenStorage.forTesting(
        read: (key) async => null,
        write: (key, value) async {},
      )..enableMemoryFallbackForTesting();
      await localStorage.saveAuthTokens(
        accessToken: 'jwt-customer-1',
        refreshToken: 'refresh-customer-1',
        userId: 'user-cust-new-1',
      );

      final requestedPaths = <String>[];
      final mockClient = MockClient((request) async {
        requestedPaths.add('${request.method} ${request.url.path}');
        if (request.url.path == ApiConstants.myProfileDraft) {
          return http.Response(
            jsonEncode({
              'succeeded': true,
              'data': {
                'draftId': 'draft-new-1',
                'draftStatus': 'Draft',
                'accountType': 'Customer',
                'fullName': 'عبدالله ناصر',
                'editVersion': 1,
                'lastActivityAtUtc': '2026-11-29T02:00:00Z',
                'commonIdentity': null,
                'specializedData': null,
                'rejectionInfo': null,
                'documents': <dynamic>[],
              },
            }),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        return http.Response('{}', 404);
      });
      addTearDown(mockClient.close);

      final profileRepo = ProfileRepository.forTesting(
        apiClient: ApiClient.forTesting(
          client: mockClient,
          tokenStorage: localStorage,
        ),
        tokenStorage: localStorage,
        draftStore: _InMemoryProfileDraftStore(),
      );

      await tester.pumpWidget(
        wrapWidget(
          IdentityVerificationScreen(
            userRole: 'عميل',
            userName: 'عبدالله ناصر',
            profileRepository: profileRepo,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(requestedPaths, contains('GET /api/user-management/profiles/me/draft'));
      expect(requestedPaths, isNot(contains('GET /api/user-management/profile-drafts/me')));
      expect(find.textContaining('تعذر تحميل بيانات الهوية'), findsNothing);
      expect(find.text('عبدالله ناصر'), findsOneWidget);
      expect(find.text('توثيق الحساب'), findsOneWidget);
    });

    testWidgets('IdentityVerificationScreen populates existing Backend draft commonIdentity and documents without error', (tester) async {
      final localStorage = SecureTokenStorage.forTesting(
        read: (key) async => null,
        write: (key, value) async {},
      )..enableMemoryFallbackForTesting();
      await localStorage.saveAuthTokens(
        accessToken: 'jwt-customer-2',
        refreshToken: 'refresh-customer-2',
        userId: 'user-cust-existing-1',
      );

      final requestedPaths = <String>[];
      final mockClient = MockClient((request) async {
        requestedPaths.add('${request.method} ${request.url.path}');
        if (request.url.path == ApiConstants.myProfileDraft) {
          return http.Response(
            jsonEncode({
              'succeeded': true,
              'data': {
                'draftId': 'draft-existing-1',
                'draftStatus': 'Draft',
                'accountType': 'Customer',
                'fullName': 'سالم محمد علي باحميد',
                'editVersion': 2,
                'lastActivityAtUtc': '2026-11-29T02:10:00Z',
                'commonIdentity': {
                  'firstName': 'سالم',
                  'fatherName': 'محمد',
                  'grandfatherName': 'علي',
                  'familyName': 'باحميد',
                  'identityType': 'NationalIdCard',
                  'nationality': 'Yemeni',
                  'nationalId': '01010998877',
                  'issuingAuthority': 'صنعاء',
                  'issueDate': '2022-05-01',
                  'expiryDate': '2032-05-01',
                  'placeOfBirth': 'عدن',
                  'dateOfBirth': '1994-03-15',
                },
                'specializedData': null,
                'rejectionInfo': null,
                'documents': [
                  {
                    'documentId': 'doc-front-1',
                    'documentType': 'IdentityFront',
                    'fileName': 'front.png',
                    'mimeType': 'image/png',
                    'fileSizeBytes': 68,
                    'documentStatus': 'Active',
                    'uploadedAtUtc': '2026-11-29T02:05:00Z',
                  },
                ],
              },
            }),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        return http.Response('{}', 404);
      });
      addTearDown(mockClient.close);

      final profileRepo = ProfileRepository.forTesting(
        apiClient: ApiClient.forTesting(
          client: mockClient,
          tokenStorage: localStorage,
        ),
        tokenStorage: localStorage,
        draftStore: _InMemoryProfileDraftStore(),
      );

      await tester.pumpWidget(
        wrapWidget(
          IdentityVerificationScreen(
            userRole: 'عميل',
            profileRepository: profileRepo,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(
        requestedPaths,
        contains('GET /api/user-management/profiles/me/draft/documents/doc-front-1/stream'),
      );
      expect(find.textContaining('تعذر تحميل بيانات الهوية'), findsNothing);
      expect(find.text('سالم محمد علي باحميد'), findsOneWidget);
      expect(find.text('01010998877'), findsOneWidget);
      expect(find.text('صنعاء'), findsOneWidget);
      expect(find.text('يمني'), findsOneWidget);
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

class _InMemoryProfileDraftStore extends ProfileDraftStore {
  _InMemoryProfileDraftStore();

  final Map<String, LocalProfileDraft> _items = {};

  @override
  Future<void> save({
    required String userId,
    required Map<String, dynamic> payload,
    required int serverRevision,
    String syncState = 'pending',
  }) async {
    _items[userId] = LocalProfileDraft(
      userId: userId,
      payload: Map<String, dynamic>.from(payload),
      serverRevision: serverRevision,
      syncState: syncState,
      updatedAt: DateTime.now().toUtc(),
    );
  }

  @override
  Future<LocalProfileDraft?> read(String userId) async => _items[userId];

  @override
  Future<void> updateSyncState(String userId, String syncState) async {
    final existing = _items[userId];
    if (existing != null) {
      _items[userId] = LocalProfileDraft(
        userId: existing.userId,
        payload: existing.payload,
        serverRevision: existing.serverRevision,
        syncState: syncState,
        updatedAt: DateTime.now().toUtc(),
      );
    }
  }

  @override
  Future<void> delete(String userId) async {
    _items.remove(userId);
  }
}
