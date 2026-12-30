import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:shipper_app/core/config/app_api_config.dart';
import 'package:shipper_app/core/database/app_database.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/session/secure_token_storage.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/presentation/controllers/otp_controller.dart';
import 'package:shipper_app/features/auth/presentation/screens/login_screen.dart';
import 'package:shipper_app/main.dart';

class _MemoryKeyValueStore implements SecureKeyValueStore {
  final Map<String, String?> _store = <String, String?>{};

  @override
  Future<void> delete({required String key}) async {
    _store.remove(key);
  }

  @override
  Future<void> deleteAll() async {
    _store.clear();
  }

  @override
  Future<String?> read({required String key}) async => _store[key];

  @override
  Future<void> write({required String key, required String? value}) async {
    _store[key] = value;
  }
}

class _NoopIdentityAuthTransport implements IdentityAuthTransport {
  @override
  Future<IdentityAuthEnvelope> loginWithPassword({
    required String portalCode,
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  }) {
    throw UnimplementedError();
  }

  @override
  Future<IdentityAuthEnvelope> verifyDeviceOtp({
    required String portalCode,
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
    String? deviceId,
  }) {
    throw UnimplementedError();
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
  }) async {}

  @override
  Future<IdentityAuthEnvelope> refreshToken({
    required String refreshToken,
    required String languageCode,
    String? deviceId,
  }) {
    throw UnimplementedError();
  }
}

class _Phase1MockAuthRepository implements AuthRepository {
  _Phase1MockAuthRepository({this.otpLength = 4, this.passwordMinLength = 10});

  @override
  Future<void> syncCountries({String languageCode = 'ar'}) async {}

  final int otpLength;
  final int passwordMinLength;

  String? lastForgotCountryCode;
  String? lastForgotPhone;
  String? lastResetSetupToken;
  String? lastResetPassword;

  @override
  Future<ApiResult<PublicAuthPolicy>> fetchAuthPolicy({
    required String languageCode,
  }) async {
    return Ok(
      PublicAuthPolicy(
        otpLength: otpLength,
        otpExpiresInSeconds: 300,
        otpResendCooldownSeconds: 45,
        passwordMinLength: passwordMinLength,
        maxFailedLoginAttempts: 5,
      ),
    );
  }

  @override
  Future<ApiResult<ActiveTermsVersion>> fetchActiveTerms({
    required String targetRole,
    required String languageCode,
  }) async {
    return const Ok(
      ActiveTermsVersion(
        id: 'terms-1',
        targetRole: 'SHIPPER',
        versionCode: 'v1',
        titleAr: 'الشروط',
        titleEn: 'Terms',
        contentAr: 'النص',
        contentEn: 'Body',
      ),
    );
  }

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
  }) async {
    return Ok(
      OtpChallengeResult(
        portalCode: 'SHIPPER',
        countryCode: countryCode,
        phoneNumber: phoneNumber,
        otpLength: otpLength,
        otpExpiresInSeconds: 300,
        resendCooldownSeconds: 45,
        deliveryProvider: 'DEV_PREVIEW',
        devPreviewCode: '1234',
      ),
    );
  }

  @override
  Future<ApiResult<OtpChallengeResult>> resendOtp({
    required String countryCode,
    required String phoneNumber,
    required String purpose,
    required String languageCode,
  }) async {
    return Ok(
      OtpChallengeResult(
        portalCode: 'SHIPPER',
        countryCode: countryCode,
        phoneNumber: phoneNumber,
        otpLength: otpLength,
        otpExpiresInSeconds: 300,
        resendCooldownSeconds: 45,
        deliveryProvider: 'DEV_PREVIEW',
        devPreviewCode: '1234',
      ),
    );
  }

  @override
  Future<ApiResult<VerifyOtpResult>> verifyOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String purpose,
    required String languageCode,
  }) async {
    return Ok(
      VerifyOtpResult(
        setupToken: 'setup-1',
        setupTokenExpiresAt:
            DateTime.now().toUtc().add(const Duration(minutes: 15)),
        passwordMinLength: passwordMinLength,
      ),
    );
  }

  @override
  Future<ApiResult<IdentityAuthEnvelope>> setPassword({
    required String setupToken,
    required String password,
    required String confirmPassword,
    required String languageCode,
    String? deviceId,
  }) async {
    return const Failure<IdentityAuthEnvelope>(
      '',
      code: 'errors.http.unauthorized',
    );
  }

  @override
  Future<ApiResult<OtpChallengeResult>> startForgotPassword({
    required String countryCode,
    required String phoneNumber,
    required String languageCode,
  }) async {
    lastForgotCountryCode = countryCode;
    lastForgotPhone = phoneNumber;
    return Ok(
      OtpChallengeResult(
        portalCode: 'SHIPPER',
        countryCode: countryCode,
        phoneNumber: phoneNumber,
        otpLength: otpLength,
        otpExpiresInSeconds: 300,
        resendCooldownSeconds: 45,
        deliveryProvider: 'DEV_PREVIEW',
        devPreviewCode: '4321',
      ),
    );
  }

  @override
  Future<ApiResult<VerifyOtpResult>> verifyForgotPasswordOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
  }) async {
    return Ok(
      VerifyOtpResult(
        setupToken: 'reset-tok-xyz',
        setupTokenExpiresAt:
            DateTime.now().toUtc().add(const Duration(minutes: 15)),
        passwordMinLength: passwordMinLength,
      ),
    );
  }

  @override
  Future<ApiResult<void>> resetForgotPassword({
    required String setupToken,
    required String password,
    required String confirmPassword,
    required String languageCode,
  }) async {
    lastResetSetupToken = setupToken;
    lastResetPassword = password;
    return const Ok<void>(null);
  }

  @override
  Future<ApiResult<IdentityAuthEnvelope>> loginWithPassword({
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  }) async {
    return const Failure<IdentityAuthEnvelope>(
      '',
      code: 'errors.http.unauthorized',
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

  @override
  void close() {}
}

void main() {
  sqfliteFfiInit();

  test(
      'Drift persists remembered phone across signOut, restores cached profile, and clears on explicit clearRememberedPhone',
      () async {
    SharedPreferences.setMockInitialValues(<String, Object>{
      AppApiConfig.hasRunBeforePrefKey: true,
    });
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    final tokenStorage = SecureTokenStorage(store: _MemoryKeyValueStore());
    final transport = _NoopIdentityAuthTransport();

    final controller1 = ShipperSessionController(
      tokenStorage: tokenStorage,
      transport: transport,
      database: db,
    );

    await controller1.applyAuthenticatedEnvelope(
      IdentityAuthEnvelope(
        accessToken: 'acc-1',
        expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
        refreshToken: 'ref-1',
        refreshExpiresAt: DateTime.now().toUtc().add(const Duration(days: 30)),
        userId: 'usr-100',
        portalAccountId: 'prt-100',
        customerCode: 'HML-CUS-00042',
        firstName: 'شهاب',
        lastName: 'الحميري',
        fullName: 'شهاب الحميري',
        countryCode: '+967',
        phoneNumber: '771234567',
        accountType: 'SHIPPER_INDIVIDUAL',
        accountStatus: 'ACTIVE',
        verificationStatus: 'UNVERIFIED',
      ),
    );

    // Check Drift rows directly after sign-in
    final prefAfterLogin = await db.getAuthPreference(
      portalCode: AppApiConfig.portalCode,
    );
    expect(prefAfterLogin?.lastCountryCode, '+967');
    expect(prefAfterLogin?.lastPhoneNumber, '771234567');

    final cachedAfterLogin = await db.getLatestCachedProfile();
    expect(cachedAfterLogin?.customerCode, 'HML-CUS-00042');
    expect(cachedAfterLogin?.firstName, 'شهاب');
    expect(cachedAfterLogin?.lastName, 'الحميري');

    // New controller simulates app relaunch restoring session + Drift cache
    final controller2 = ShipperSessionController(
      tokenStorage: tokenStorage,
      transport: transport,
      database: db,
    );
    await controller2.restoreSession();
    expect(controller2.authStatus, SessionAuthStatus.authenticated);
    expect(controller2.customerCode, 'HML-CUS-00042');
    expect(controller2.displayFirstAndLastName, 'شهاب الحميري');

    // signOut clears cached profile & session tokens, but preserves remembered phone
    await controller2.signOut();
    await testerPumpZeroWait();
    expect(controller2.authStatus, SessionAuthStatus.unauthenticated);
    expect(await db.getLatestCachedProfile(), isNull);
    final prefAfterSignOut = await controller2.loadRememberedPhone();
    expect(prefAfterSignOut?.phoneNumber, '771234567');

    // Explicit clearRememberedPhone removes saved phone
    await controller2.clearRememberedPhone();
    final prefAfterClear = await controller2.loadRememberedPhone();
    expect(prefAfterClear, isNull);

    controller1.dispose();
    controller2.dispose();
    await db.close();
  });

  test('OtpController adapts dynamically to otpLength = 4 and 8', () {
    final otp4 = OtpController(otpLength: 4, initialCooldownSeconds: 30);
    expect(otp4.digitControllers.length, 4);
    expect(otp4.focusNodes.length, 4);
    otp4.handleDigitChanged(0, '4829');
    expect(otp4.code, '4829');
    expect(otp4.submit(), isTrue);
    otp4.dispose();

    final otp8 = OtpController(otpLength: 8, initialCooldownSeconds: 90);
    expect(otp8.digitControllers.length, 8);
    expect(otp8.focusNodes.length, 8);
    otp8.handleDigitChanged(0, '12345678');
    expect(otp8.code, '12345678');
    expect(otp8.submit(), isTrue);
    otp8.dispose();
  });

  testWidgets(
      'LoginScreen hydrates Drift remembered phone without Use another number button',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{
      AppApiConfig.hasRunBeforePrefKey: true,
    });
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    await db.saveRememberedPhone(
      countryCode: '+967',
      phoneNumber: '771234567',
      portalCode: AppApiConfig.portalCode,
    );
    final sessionController = ShipperSessionController(
      tokenStorage: SecureTokenStorage(store: _MemoryKeyValueStore()),
      transport: _NoopIdentityAuthTransport(),
      database: db,
    );

    await tester.pumpWidget(
      ShipperApp(
        initialLocation: '/login',
        sessionController: sessionController,
        authRepository: _Phase1MockAuthRepository(),
        database: db,
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(LoginScreen), findsOneWidget);
    expect(find.text('771234567'), findsOneWidget);
    expect(find.text('الدخول برقم آخر'), findsNothing);

    sessionController.dispose();
    await db.close();
  });

  testWidgets(
      'PasswordResetScreen flows through dynamic 4-digit OTP and password reset to Login',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    final authRepo = _Phase1MockAuthRepository(
      otpLength: 4,
      passwordMinLength: 10,
    );

    await tester.pumpWidget(
      ShipperApp(
        initialLocation: '/password-reset',
        authRepository: authRepo,
        database: db,
      ),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).first, '771234567');
    final sendOtpBtn = find.widgetWithText(ElevatedButton, 'إرسال رمز التحقق');
    await tester.ensureVisible(sendOtpBtn);
    await tester.tap(sendOtpBtn);
    await tester.pumpAndSettle();

    expect(authRepo.lastForgotCountryCode, '+967');
    expect(authRepo.lastForgotPhone, '771234567');
    expect(find.text('استعادة كلمة المرور'), findsOneWidget);
    expect(find.text('رمز المعاينة التطويري: \u20664321\u2069'), findsOneWidget);

    final otpFields = find.byType(TextField);
    expect(otpFields, findsNWidgets(4));
    for (var i = 0; i < 4; i++) {
      await tester.enterText(otpFields.at(i), '${4 - i}');
    }
    await tester.pumpAndSettle();

    final verifyBtn = find.widgetWithText(ElevatedButton, 'تحقق ومتابعة');
    await tester.ensureVisible(verifyBtn);
    await tester.tap(verifyBtn);
    await tester.pumpAndSettle();

    expect(find.text('تعيين كلمة مرور جديدة'), findsOneWidget);
    final pwdFields = find.byType(TextField);
    await tester.enterText(pwdFields.at(0), 'NewPass1234');
    await tester.enterText(pwdFields.at(1), 'NewPass1234');
    await tester.pumpAndSettle();

    final saveBtn = find.widgetWithText(ElevatedButton, 'حفظ كلمة المرور الجديدة');
    await tester.ensureVisible(saveBtn);
    await tester.tap(saveBtn);
    await tester.pumpAndSettle();

    expect(find.text('تم حفظ كلمة المرور الجديدة بنجاح. يمكنك تسجيل الدخول الآن.'), findsOneWidget);
    await tester.tap(find.text('حسنا'));
    await tester.pumpAndSettle();

    expect(authRepo.lastResetSetupToken, 'reset-tok-xyz');
    expect(authRepo.lastResetPassword, 'NewPass1234');
    expect(find.byType(LoginScreen), findsOneWidget);

    await db.close();
  });

  testWidgets(
      'PasswordResetScreen validates phone only on submit and dismisses on field focus',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    final authRepo = _Phase1MockAuthRepository();

    await tester.pumpWidget(
      ShipperApp(
        initialLocation: '/password-reset',
        authRepository: authRepo,
        database: db,
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);

    final sendOtpBtn = find.widgetWithText(ElevatedButton, 'إرسال رمز التحقق');
    await tester.ensureVisible(sendOtpBtn);
    await tester.tap(sendOtpBtn);
    await tester.pumpAndSettle();

    expect(find.text('يرجى إدخال رقم الموبايل.'), findsOneWidget);

    await tester.tap(find.byType(TextField).first);
    await tester.pumpAndSettle();

    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);

    await db.close();
  });
}

Future<void> testerPumpZeroWait() => Future<void>.delayed(Duration.zero);
