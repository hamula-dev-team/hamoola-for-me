import 'dart:typed_data';

import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:shipper_app/core/database/app_database.dart';
import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/session/secure_token_storage.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/domain/country_code_option.dart';
import 'package:shipper_app/features/auth/presentation/screens/login_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/register_screen.dart';
import 'package:shipper_app/features/home/presentation/widgets/account_verification_banner.dart';
import 'package:shipper_app/features/home/presentation/widgets/home_tab_view.dart';
import 'package:shipper_app/features/verification/data/identity_photo_capture_service.dart';
import 'package:shipper_app/features/verification/data/verification_repository.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';
import 'package:shipper_app/features/verification/presentation/screens/verify_identity_screen.dart';
import 'package:shipper_app/main.dart';

class _FakeAuthRepository implements AuthRepository {
  @override
  Future<void> syncCountries({String languageCode = 'ar'}) async {
    CountryCodeOption.setSupported(const [
      CountryCodeOption.yemen,
      CountryCodeOption(
        isoCode: 'SA',
        dialCode: '+966',
        iconName: AppIconName.flagSaudi,
        minLength: 9,
        maxLength: 9,
        countryNameAr: 'السعودية',
        countryNameEn: 'Saudi Arabia',
      ),
    ]);
  }

  String _firstName = 'شهاب';
  String _lastName = 'الحميري';
  String _countryCode = '+967';
  String _phoneNumber = '771234567';

  @override
  Future<ApiResult<PublicAuthPolicy>> fetchAuthPolicy({
    required String languageCode,
  }) async {
    return const Ok(
      PublicAuthPolicy(
        otpLength: 6,
        otpExpiresInSeconds: 300,
        otpResendCooldownSeconds: 60,
        passwordMinLength: 8,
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
        id: 'terms-shipper-v1',
        targetRole: 'SHIPPER',
        versionCode: 'v1.0',
        titleAr: 'الشروط والأحكام',
        titleEn: 'Terms & Conditions',
        contentAr: 'الشروط والأحكام المعتمدة لحسابات الشاحنين في منصة حمولة.',
        contentEn: 'Approved Shipper Terms and Conditions on Hamoola.',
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
    _firstName = firstName;
    _lastName = lastName;
    _countryCode = countryCode;
    _phoneNumber = phoneNumber;
    return Ok(
      OtpChallengeResult(
        portalCode: 'SHIPPER',
        countryCode: countryCode,
        phoneNumber: phoneNumber,
        otpLength: 6,
        otpExpiresInSeconds: 300,
        resendCooldownSeconds: 60,
        deliveryProvider: 'DEV_PREVIEW',
        devPreviewCode: '123456',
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
        otpLength: 6,
        otpExpiresInSeconds: 300,
        resendCooldownSeconds: 60,
        deliveryProvider: 'DEV_PREVIEW',
        devPreviewCode: '123456',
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
        setupToken: 'setup-token-test',
        setupTokenExpiresAt:
            DateTime.now().toUtc().add(const Duration(minutes: 15)),
        passwordMinLength: 8,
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
    return Ok(
      IdentityAuthEnvelope(
        accessToken: 'access-token-test',
        expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
        refreshToken: 'refresh-token-test',
        refreshExpiresAt: DateTime.now().toUtc().add(const Duration(days: 30)),
        userId: 'user-1',
        portalAccountId: 'portal-1',
        customerCode: 'HML-CUS-00001',
        firstName: _firstName,
        lastName: _lastName,
        fullName: '$_firstName $_lastName',
        countryCode: _countryCode,
        phoneNumber: _phoneNumber,
        accountType: 'INDIVIDUAL',
        accountStatus: 'UNVERIFIED',
        verificationStatus: 'UNVERIFIED',
      ),
    );
  }

  @override
  Future<ApiResult<OtpChallengeResult>> startForgotPassword({
    required String countryCode,
    required String phoneNumber,
    required String languageCode,
  }) async {
    return Ok(
      OtpChallengeResult(
        portalCode: 'SHIPPER',
        countryCode: countryCode,
        phoneNumber: phoneNumber,
        otpLength: 6,
        otpExpiresInSeconds: 300,
        resendCooldownSeconds: 60,
        deliveryProvider: 'DEV_PREVIEW',
        devPreviewCode: '654321',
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
        setupToken: 'reset-token-test',
        setupTokenExpiresAt:
            DateTime.now().toUtc().add(const Duration(minutes: 15)),
        passwordMinLength: 8,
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
    return Ok(
      IdentityAuthEnvelope(
        accessToken: 'access-token-login',
        expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
        refreshToken: 'refresh-token-login',
        refreshExpiresAt: DateTime.now().toUtc().add(const Duration(days: 30)),
        userId: 'user-1',
        portalAccountId: 'portal-1',
        customerCode: 'HML-CUS-00001',
        firstName: _firstName,
        lastName: _lastName,
        fullName: '$_firstName $_lastName',
        countryCode: countryCode,
        phoneNumber: phoneNumber,
        accountType: 'INDIVIDUAL',
        accountStatus: 'UNVERIFIED',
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

  @override
  void close() {}
}

class _FakeVerificationRepository implements VerificationRepository {
  int submitCalls = 0;
  Map<IdentityPhotoSlot, CapturedIdentityPhoto>? lastPhotos;
  String? lastIdNumber;

  @override
  Future<ApiResult<List<NationalityCatalogItem>>> fetchNationalities({
    required String languageCode,
  }) async {
    return const Ok(<NationalityCatalogItem>[
      NationalityCatalogItem(code: 'YE', nameAr: 'اليمن', nameEn: 'Yemen'),
      NationalityCatalogItem(code: 'SA', nameAr: 'السعودية', nameEn: 'Saudi Arabia'),
      NationalityCatalogItem(code: 'EG', nameAr: 'مصر', nameEn: 'Egypt'),
    ]);
  }

  @override
  Future<ApiResult<PersonalIdVerificationState>> fetchMyPersonalIdVerification({
    required String languageCode,
  }) async {
    return const Ok(PersonalIdVerificationState(status: 'NOT_SUBMITTED'));
  }

  @override
  Future<ApiResult<PersonalIdVerificationState>> submitPersonalIdVerification({
    required String firstName,
    required String secondName,
    required String thirdName,
    required String lastName,
    required String nationalityCode,
    required String idNumber,
    required String idIssuingAuthority,
    required String idIssueDate,
    required String idExpiryDate,
    required String placeOfBirth,
    required String dateOfBirth,
    required Map<IdentityPhotoSlot, CapturedIdentityPhoto> photos,
    required String languageCode,
  }) async {
    submitCalls++;
    lastPhotos = photos;
    lastIdNumber = idNumber;
    return const Ok(
      PersonalIdVerificationState(
        requestId: 'req-1',
        status: 'SUBMITTED',
        attemptNumber: 1,
        isLockedForReview: true,
        canEdit: false,
      ),
    );
  }

  @override
  Future<ApiResult<CompanyVerificationState>> fetchMyCompanyVerification({
    required String languageCode,
  }) async {
    return const Ok(CompanyVerificationState(status: 'NOT_SUBMITTED'));
  }

  @override
  Future<ApiResult<CompanyVerificationState>> submitCompanyVerification({
    required String enterpriseName,
    required String commercialRegistrationNumber,
    required String crExpiryDate,
    required Map<CompanyPhotoSlot, CapturedCompanyDocument> documents,
    required String languageCode,
  }) async {
    return const Ok(
      CompanyVerificationState(
        requestId: 'cmp-req-1',
        status: 'SUBMITTED',
        attemptNumber: 1,
        isLockedForReview: true,
        canEdit: false,
      ),
    );
  }

  @override
  Future<ApiResult<Uint8List>> fetchDocumentBytes({
    required String attachmentIdOrUrl,
  }) async {
    return Failure<Uint8List>('', code: 'http.404');
  }
}

class _FakePhotoCaptureService implements IdentityPhotoCaptureService {
  @override
  Future<CapturedIdentityPhoto?> capturePhoto({
    required IdentityPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async {
    return CapturedIdentityPhoto(
      slot: slot,
      bytes: Uint8List.fromList(<int>[0xFF, 0xD8, 0xFF, 0xD9]),
      fileName: '${slot.formFieldName}.jpg',
    );
  }

  @override
  Future<CapturedCompanyDocument?> captureCompanyPhoto({
    required CompanyPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async {
    return CapturedCompanyDocument(
      slot: slot,
      bytes: Uint8List.fromList(<int>[0xFF, 0xD8, 0xFF, 0xD9]),
      fileName: '${slot.formFieldName}.jpg',
    );
  }

  @override
  Future<CapturedIdentityPhoto?> recoverLostPhoto(
    IdentityPhotoSlot slot,
  ) async => null;

  @override
  Future<CapturedCompanyDocument?> recoverLostCompanyPhoto(
    CompanyPhotoSlot slot,
  ) async => null;
}

class _MemoryKeyValueStore implements SecureKeyValueStore {
  final Map<String, String?> _store = <String, String?>{};

  @override
  Future<void> delete({required String key}) async => _store.remove(key);

  @override
  Future<void> deleteAll() async => _store.clear();

  @override
  Future<String?> read({required String key}) async => _store[key];

  @override
  Future<void> write({required String key, required String? value}) async {
    _store[key] = value;
  }
}

void main() {
  sqfliteFfiInit();

  testWidgets(
      'RegisterScreen renders in Arabic RTL with Cairo font and zero initial errors',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    await tester.pumpWidget(
      ShipperApp(
        initialLocation: '/register',
        authRepository: _FakeAuthRepository(),
        database: db,
      ),
    );
    await tester.pumpAndSettle();

    final screenContext = tester.element(find.byType(RegisterScreen));
    expect(Directionality.of(screenContext), TextDirection.rtl);
    expect(
      Theme.of(screenContext).textTheme.headlineSmall?.fontFamily,
      ShipperTheme.fontFamily,
    );

    expect(find.text('حمولة'), findsOneWidget);
    expect(find.text('عربي / EN'), findsOneWidget);
    expect(find.text('مرحباً بك في حمولة'), findsOneWidget);
    expect(find.text('قم بإنشاء حسابك الآن'), findsOneWidget);
    expect(find.text('قم بإدخال الاسم كما في الهوية'), findsOneWidget);
    expect(find.text('هذا الحقل مطلوب.'), findsNothing);
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);
    expect(find.text('يرجى الموافقة على الشروط والأحكام للمتابعة.'), findsNothing);
    expect(find.byType(AppIcon), findsAtLeastNWidgets(5));
    await db.close();
  });

  testWidgets(
      'Language toggle switches live between Arabic RTL and English LTR while preserving inputs',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    await tester.pumpWidget(
      ShipperApp(
        initialLocation: '/register',
        authRepository: _FakeAuthRepository(),
        database: db,
      ),
    );
    await tester.pumpAndSettle();

    final firstField = find.byType(TextField).first;
    await tester.enterText(firstField, 'أحمد');
    await tester.pump();

    await tester.tap(find.text('عربي / EN'));
    await tester.pumpAndSettle();

    final screenContext = tester.element(find.byType(RegisterScreen));
    expect(Directionality.of(screenContext), TextDirection.ltr);
    expect(find.text('Welcome to Hamoula'), findsOneWidget);
    expect(find.text('Create Account'), findsOneWidget);
    expect(find.text('أحمد'), findsOneWidget);
    await db.close();
  });

  testWidgets(
      'Enforces sequential single-error validation in visual order and dismisses immediately on focus/interaction',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    await tester.pumpWidget(
      ShipperApp(
        initialLocation: '/register',
        authRepository: _FakeAuthRepository(),
        database: db,
      ),
    );
    await tester.pumpAndSettle();

    final fields = find.byType(TextField);
    final submitBtn = find.widgetWithText(ElevatedButton, 'إنشاء الحساب');

    // 1. Submit with all fields empty -> ONLY first error (firstName) appears
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();

    expect(find.text('هذا الحقل مطلوب.'), findsOneWidget);
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);
    expect(find.text('يرجى الموافقة على الشروط والأحكام للمتابعة.'), findsNothing);

    // 2. Tap inside alerted firstName field -> error disappears immediately and stays hidden on blur
    await tester.ensureVisible(fields.at(0));
    await tester.tap(fields.at(0));
    await tester.pumpAndSettle();
    expect(find.text('هذا الحقل مطلوب.'), findsNothing);

    // Blur by tapping secondName while firstName is still empty -> error stays hidden
    await tester.tap(fields.at(1));
    await tester.pumpAndSettle();
    expect(find.text('هذا الحقل مطلوب.'), findsNothing);

    // 3. Fill firstName, submit -> ONLY secondName error appears
    await tester.enterText(fields.at(0), 'أحمد');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('هذا الحقل مطلوب.'), findsOneWidget);

    // 4. Fill remaining name fields, submit -> ONLY phone required error appears
    await tester.enterText(fields.at(1), 'محمد');
    await tester.enterText(fields.at(2), 'علي');
    await tester.enterText(fields.at(3), 'العامري');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('هذا الحقل مطلوب.'), findsNothing);
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsOneWidget);

    // 5. Enter invalid Yemeni prefix 79, submit -> Yemeni phone error appears, dismissed on focus
    await tester.enterText(fields.at(4), '791234567');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(
      find.text(
        'أدخل رقم موبايل يمني صحيح مكوّن من 9 أرقام يبدأ بـ 70 أو 71 أو 73 أو 77 أو 78.',
      ),
      findsOneWidget,
    );

    await tester.ensureVisible(fields.at(4));
    await tester.tap(fields.at(4));
    await tester.pumpAndSettle();
    expect(
      find.text(
        'أدخل رقم موبايل يمني صحيح مكوّن من 9 أرقام يبدأ بـ 70 أو 71 أو 73 أو 77 أو 78.',
      ),
      findsNothing,
    );

    // 6. Enter valid Yemeni phone, submit without terms -> ONLY terms error appears
    await tester.enterText(fields.at(4), '771234567');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(
      find.text('يرجى الموافقة على الشروط والأحكام للمتابعة.'),
      findsOneWidget,
    );

    // 7. Tap Terms toggle -> terms error disappears immediately
    final termsToggle = find.bySemanticsLabel('الموافقة على الشروط والأحكام');
    await tester.ensureVisible(termsToggle);
    await tester.tap(termsToggle);
    await tester.pumpAndSettle();
    expect(
      find.text('يرجى الموافقة على الشروط والأحكام للمتابعة.'),
      findsNothing,
    );

    // 8. Submit with all valid -> navigates to OTP verification screen
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('تأكيد رقم الموبايل'), findsOneWidget);
    await db.close();
  });

  testWidgets('Country selector sheet updates selected code cleanly',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    await tester.pumpWidget(
      ShipperApp(
        initialLocation: '/register',
        authRepository: _FakeAuthRepository(),
        database: db,
      ),
    );
    await tester.pumpAndSettle();

    final countrySelector = find.text('+967');
    await tester.ensureVisible(countrySelector);
    await tester.tap(countrySelector);
    await tester.pumpAndSettle();

    expect(find.text('اختر رمز الدولة'), findsOneWidget);
    await tester.tap(find.text('+966'));
    await tester.pumpAndSettle();
    expect(find.text('+966'), findsOneWidget);
    await db.close();
  });

  testWidgets('Terms modal preserves inputs and Login link navigates to Login route',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    await tester.pumpWidget(
      ShipperApp(
        initialLocation: '/register',
        authRepository: _FakeAuthRepository(),
        database: db,
      ),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).first, 'خالد');
    await tester.pump();

    final termsRichText = find.byWidgetPredicate(
      (widget) =>
          widget is RichText &&
          widget.text.toPlainText().contains('الشروط والأحكام'),
    );
    await tester.ensureVisible(termsRichText);
    await tester.tap(termsRichText);
    await tester.pumpAndSettle();

    if (find.text('موافق وإغلاق').evaluate().isEmpty) {
      final box = tester.getRect(termsRichText);
      await tester.tapAt(Offset(box.left + 20, box.center.dy));
      await tester.pumpAndSettle();
    }

    expect(find.text('موافق وإغلاق'), findsOneWidget);
    await tester.tap(find.text('موافق وإغلاق'));
    await tester.pumpAndSettle();

    expect(find.text('خالد'), findsOneWidget);

    final loginRichText = find.byWidgetPredicate(
      (widget) =>
          widget is RichText &&
          widget.text.toPlainText().contains('تسجيل الدخول'),
    );
    await tester.ensureVisible(loginRichText);
    final loginBox = tester.getRect(loginRichText);
    await tester.tapAt(Offset(loginBox.left + 20, loginBox.center.dy));
    await tester.pumpAndSettle();

    expect(find.text('مرحباً بعودتك إلى حمولة'), findsOneWidget);
    expect(find.text('ليس لديك حساب؟ إنشاء حساب جديد'), findsOneWidget);

    // Navigate back to RegisterScreen via inline link
    final registerRichText = find.byWidgetPredicate(
      (widget) =>
          widget is RichText &&
          widget.text.toPlainText().contains('إنشاء حساب جديد'),
    );
    await tester.ensureVisible(registerRichText);
    final registerBox = tester.getRect(registerRichText);
    await tester.tapAt(Offset(registerBox.left + 20, registerBox.center.dy));
    await tester.pumpAndSettle();

    expect(find.text('مرحباً بك في حمولة'), findsOneWidget);
    await db.close();
  });

  testWidgets(
      'LoginScreen renders Arabic RTL, toggles password visibility, enforces sequential validation, and passes phone to PasswordReset',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    final sessionController = ShipperSessionController(
      tokenStorage: SecureTokenStorage(store: _MemoryKeyValueStore()),
      database: db,
      enforceAuthRedirect: false,
    );
    await tester.pumpWidget(
      ShipperApp(
        sessionController: sessionController,
        authRepository: _FakeAuthRepository(),
        database: db,
      ),
    );
    await tester.pumpAndSettle();

    final screenContext = tester.element(find.byType(LoginScreen));
    expect(Directionality.of(screenContext), TextDirection.rtl);
    expect(
      Theme.of(screenContext).textTheme.headlineSmall?.fontFamily,
      ShipperTheme.fontFamily,
    );

    final forgotAlign = tester.widget<Align>(
      find
          .ancestor(
            of: find.widgetWithText(TextButton, 'نسيت كلمة المرور؟'),
            matching: find.byType(Align),
          )
          .first,
    );
    expect(forgotAlign.alignment, AlignmentDirectional.centerStart);

    expect(find.text('حمولة'), findsOneWidget);
    expect(find.text('عربي / EN'), findsOneWidget);
    expect(find.text('مرحباً بعودتك إلى حمولة'), findsOneWidget);
    expect(find.text('سجّل الدخول للمتابعة وإدارة شحناتك'), findsOneWidget);
    expect(find.text('رقم الموبايل'), findsOneWidget);
    expect(find.text('+967'), findsOneWidget);
    expect(find.text('كلمة المرور'), findsOneWidget);
    expect(find.text('نسيت كلمة المرور؟'), findsOneWidget);
    expect(find.text('أو تواصل مع الدعم'), findsOneWidget);

    // No premature errors on load
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);
    expect(find.text('يرجى إدخال كلمة المرور.'), findsNothing);

    final fields = find.byType(TextField);
    final submitBtn = find.widgetWithText(ElevatedButton, 'تسجيل الدخول');

    // 1. Submit empty -> ONLY phone error appears
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsOneWidget);
    expect(find.text('يرجى إدخال كلمة المرور.'), findsNothing);

    // 2. Focus phone field -> phone error disappears immediately
    await tester.ensureVisible(fields.at(0));
    await tester.tap(fields.at(0));
    await tester.pumpAndSettle();
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);

    // 3. Enter valid Yemeni phone, submit with empty password -> ONLY password error appears
    await tester.enterText(fields.at(0), '771234567');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);
    expect(find.text('يرجى إدخال كلمة المرور.'), findsOneWidget);

    // 4. Focus password field -> password error disappears immediately
    await tester.ensureVisible(fields.at(1));
    await tester.tap(fields.at(1));
    await tester.pumpAndSettle();
    expect(find.text('يرجى إدخال كلمة المرور.'), findsNothing);

    // 5. Toggle password visibility eye/eyeOff
    expect(tester.widget<TextField>(fields.at(1)).obscureText, isTrue);
    await tester.tap(find.bySemanticsLabel('إظهار كلمة المرور'));
    await tester.pumpAndSettle();
    expect(tester.widget<TextField>(fields.at(1)).obscureText, isFalse);
    await tester.tap(find.bySemanticsLabel('إخفاء كلمة المرور'));
    await tester.pumpAndSettle();
    expect(tester.widget<TextField>(fields.at(1)).obscureText, isTrue);

    // 6. Short password -> minimum length error
    await tester.enterText(fields.at(1), '123');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(
      find.text('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.'),
      findsOneWidget,
    );

    // 7. Forgot password passes entered phone to PasswordResetScreen
    await tester.tap(find.text('نسيت كلمة المرور؟'));
    await tester.pumpAndSettle();
    expect(find.text('استعادة كلمة المرور'), findsOneWidget);
    expect(find.textContaining('+967771234567'), findsOneWidget);

    final backToLoginBtn = find.text('العودة إلى تسجيل الدخول');
    await tester.ensureVisible(backToLoginBtn);
    await tester.tap(backToLoginBtn);
    await tester.pumpAndSettle();

    // 8. Valid password signs in via AuthRepository and navigates to Home
    await tester.enterText(fields.at(1), 'secret123');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.byType(HomeTabView), findsOneWidget);
    expect(find.text('أهلاً، شهاب'), findsOneWidget);
    sessionController.dispose();
    await db.close();
  });

  testWidgets(
      'Zero RenderFlex overflow on RegisterScreen and LoginScreen across viewports',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    const viewports = <Size>[
      Size(320, 568),
      Size(375, 812),
      Size(412, 915),
      Size(667, 375),
      Size(768, 1024),
    ];

    for (final location in ['/register', '/login']) {
      for (final size in viewports) {
        tester.view.physicalSize = size;
        tester.view.devicePixelRatio = 1.0;

        if (size.width == 667) {
          tester.view.viewInsets = const FakeViewPadding(bottom: 200);
        } else {
          tester.view.viewInsets = FakeViewPadding.zero;
        }

        await tester.pumpWidget(
          ShipperApp(
            initialLocation: location,
            authRepository: _FakeAuthRepository(),
            database: db,
          ),
        );
        await tester.pumpAndSettle();

        expect(
          tester.takeException(),
          isNull,
          reason: 'Overflow on $location at viewport $size',
        );
      }
    }

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
    tester.view.resetViewInsets();
    await db.close();
  });

  testWidgets(
      'Registration flows First+Last name to Home & Account, banner is blue, and Account controls work',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    final sessionController = ShipperSessionController(
      tokenStorage: SecureTokenStorage(store: _MemoryKeyValueStore()),
      database: db,
      enforceAuthRedirect: false,
    );

    await tester.pumpWidget(
      ShipperApp(
        initialLocation: '/register',
        sessionController: sessionController,
        authRepository: _FakeAuthRepository(),
        database: db,
      ),
    );
    await tester.pumpAndSettle();

    final fields = find.byType(TextField);
    await tester.enterText(fields.at(0), 'شهاب');
    await tester.enterText(fields.at(1), 'علي');
    await tester.enterText(fields.at(2), 'قاسم');
    await tester.enterText(fields.at(3), 'الحميري');
    await tester.enterText(fields.at(4), '771234567');

    final termsToggle = find.bySemanticsLabel('الموافقة على الشروط والأحكام');
    await tester.ensureVisible(termsToggle);
    await tester.tap(termsToggle);
    await tester.pumpAndSettle();

    final registerBtn = find.widgetWithText(ElevatedButton, 'إنشاء الحساب');
    await tester.ensureVisible(registerBtn);
    await tester.tap(registerBtn);
    await tester.pumpAndSettle();

    expect(find.text('تأكيد رقم الموبايل'), findsOneWidget);
    final otpFields = find.byType(TextField);
    for (var i = 0; i < 6; i++) {
      await tester.enterText(otpFields.at(i), '${i + 1}');
    }
    await tester.pumpAndSettle();

    final otpSubmitBtn = find.widgetWithText(ElevatedButton, 'تأكيد الرمز');
    await tester.ensureVisible(otpSubmitBtn);
    await tester.tap(otpSubmitBtn);
    await tester.pumpAndSettle();

    expect(find.text('تعيين كلمة المرور'), findsOneWidget);
    final pwdFields = find.byType(TextField);
    await tester.enterText(pwdFields.at(0), 'Hamoola123');
    await tester.enterText(pwdFields.at(1), 'Hamoola123');
    await tester.pumpAndSettle();

    final savePwdBtn = find.widgetWithText(ElevatedButton, 'حفظ ومتابعة');
    await tester.ensureVisible(savePwdBtn);
    await tester.tap(savePwdBtn);
    await tester.pumpAndSettle();

    // Home greeting uses strictly First name only (Story 16)
    expect(find.text('أهلاً، شهاب'), findsOneWidget);
    expect(find.textContaining('علي'), findsNothing);

    // Unverified banner uses soft blue styling rather than amber/yellow
    final bannerContainer = tester.widget<Container>(
      find
          .descendant(
            of: find.byType(AccountVerificationBanner),
            matching: find.byType(Container),
          )
          .first,
    );
    final bannerDecoration = bannerContainer.decoration! as BoxDecoration;
    expect(bannerDecoration.color, ShipperColors.softBlueBadgeBg);
    expect(bannerDecoration.border?.top.color, ShipperColors.primary);
    expect(
      find.byWidgetPredicate(
        (w) => w is AppIcon && w.name == AppIconName.shieldAlert,
      ),
      findsOneWidget,
    );

    // Open Account tab and verify all approved OpenPencil controls
    await tester.tap(find.text('حسابي').last);
    await tester.pumpAndSettle();

    expect(find.text('HML-CUS-00001'), findsNothing);
    expect(find.text('شهاب الحميري'), findsOneWidget);
    expect(find.text('شاحن عادي'), findsNothing);
    expect(find.text('+967 771234567'), findsOneWidget);
    expect(find.text('ملف الشاحن'), findsNothing);
    expect(find.text('البطاقة الشخصية'), findsNothing);
    expect(find.text('وثائق النشاط التجاري'), findsNothing);
    expect(find.text('الترقية إلى شاحن تجاري'), findsNothing);
    expect(find.text('العنوان والموقع'), findsNothing);
    expect(find.text('عمليات حمولة'), findsNothing);
    expect(find.text('حمولاتي'), findsNothing);
    expect(find.text('محفظتي'), findsNothing);
    expect(find.text('الخصوصية والأمان'), findsOneWidget);
    expect(find.text('حذف الحساب'), findsNothing);
    expect(find.text('تغيير رمز التأكيد'), findsNothing);
    expect(find.text('الدعم والمساعدة'), findsOneWidget);
    expect(find.text('تخصيص التطبيق'), findsOneWidget);
    expect(find.text('مشاركة تطبيق حمولة'), findsOneWidget);
    expect(find.text('تسجيل الخروج'), findsOneWidget);
    expect(find.text('طلب حذف الحساب'), findsOneWidget);

    // Customization accordion starts collapsed; expanding reveals language toggle
    expect(find.text('لغة التطبيق'), findsNothing);
    await tester.ensureVisible(find.text('تخصيص التطبيق'));
    await tester.tap(find.text('تخصيص التطبيق'));
    await tester.pumpAndSettle();
    expect(find.text('لغة التطبيق'), findsOneWidget);
    expect(find.text('عربي / EN'), findsOneWidget);
    expect(find.byType(Switch), findsNothing);

    sessionController.dispose();
    await db.close();
  });

  testWidgets(
      'VerifyIdentityScreen enforces Rule 09 validation, submits valid data, and moves status to underReview',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    final sessionController = ShipperSessionController(
      tokenStorage: SecureTokenStorage(store: _MemoryKeyValueStore()),
      database: db,
      enforceAuthRedirect: false,
    );
    sessionController.completeAccountCreation(
      shipperName: 'شهاب الحميري',
      formattedPhone: '+967 771234567',
      firstName: 'شهاب',
      secondName: 'علي',
      thirdName: 'قاسم',
      lastName: 'الحميري',
    );

    final verificationRepo = _FakeVerificationRepository();
    final captureService = _FakePhotoCaptureService();

    await tester.pumpWidget(
      ShipperApp(
        initialLocation: '/home',
        sessionController: sessionController,
        authRepository: _FakeAuthRepository(),
        verificationRepository: verificationRepo,
        photoCaptureService: captureService,
        database: db,
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('قم بتوثيق حسابك الآن'));
    await tester.pumpAndSettle();

    expect(find.text('توثيق الحساب'), findsOneWidget);
    expect(find.text('شهاب'), findsOneWidget);
    expect(find.text('الحميري'), findsOneWidget);

    // Submit immediately without nationality -> single error on nationality selector
    final submitBtn = find.widgetWithText(ElevatedButton, 'إرسال');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('هذا الحقل مطلوب.'), findsOneWidget);

    // Tapping nationality dismisses error immediately and lets user pick Yemen
    await tester.ensureVisible(find.text('اختر الجنسية'));
    await tester.tap(find.text('اختر الجنسية'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('اليمن'));
    await tester.pumpAndSettle();
    expect(find.text('هذا الحقل مطلوب.'), findsNothing);

    // Enter remaining text inputs (4 names pre-filled: at(4)=ID number, at(5)=issuing authority, at(6)=place of birth)
    final fields = find.byType(TextField);
    await tester.enterText(fields.at(4), '01010123456');
    await tester.enterText(fields.at(5), 'أمانة العاصمة');
    await tester.enterText(fields.at(6), 'صنعاء');

    // Select Issue Date, Expiry Date, Birth Date via 3-wheel numeric date picker
    for (final dateLabel in ['تاريخ الإصدار', 'تاريخ الانتهاء', 'تاريخ الميلاد']) {
      final dateField = find.text(dateLabel).last;
      await tester.ensureVisible(dateField);
      await tester.tap(dateField);
      await tester.pumpAndSettle();
      await tester.tap(find.text('تأكيد'));
      await tester.pumpAndSettle();
    }

    // Submit before photos -> photo error appears
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('يرجى إرفاق هذه الصورة للمتابعة.'), findsOneWidget);

    // Tap each photo card -> select Camera from sheet -> attaches EXIF-stripped JPEG
    for (final photoTitle in [
      'صورة البطاقة الامامية',
      'صورة البطاقة الخلفية',
      'صورة شخصية مع البطاقة',
    ]) {
      final card = find.text(photoTitle);
      await tester.ensureVisible(card);
      await tester.tap(card);
      await tester.pumpAndSettle();
      await tester.tap(find.text('التقاط بالكاميرا'));
      await tester.pumpAndSettle();
    }
    expect(find.text('يرجى إرفاق هذه الصورة للمتابعة.'), findsNothing);

    // Final valid submit uploads via VerificationRepository, moves session to underReview and returns Home via success dialog
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();

    expect(find.text('الرجوع للصفحة الرئيسية'), findsOneWidget);
    await tester.tap(find.text('الرجوع للصفحة الرئيسية'));
    await tester.pumpAndSettle();

    expect(verificationRepo.submitCalls, 1);
    expect(verificationRepo.lastIdNumber, '01010123456');
    expect(verificationRepo.lastPhotos?.length, 3);
    expect(sessionController.accountStatus, ShipperAccountStatus.underReview);
    expect(find.byType(VerifyIdentityScreen), findsNothing);
    expect(find.byType(HomeTabView), findsOneWidget);
    expect(find.byType(AccountVerificationBanner), findsOneWidget);
    expect(find.text('طلب التوثيق قيد المراجعة'), findsOneWidget);

    sessionController.dispose();
    await db.close();
  });

  testWidgets(
      'Zero RenderFlex overflow on Home, Account, and VerifyIdentityScreen across viewports',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    final db = AppDatabase.inMemory(factory: databaseFactoryFfiNoIsolate);
    final sessionController = ShipperSessionController(
      tokenStorage: SecureTokenStorage(store: _MemoryKeyValueStore()),
      database: db,
      enforceAuthRedirect: false,
    );
    sessionController.completeAccountCreation(
      shipperName: 'شهاب الحميري',
      formattedPhone: '+967 771234567',
      customerCode: 'HML-CUS-00001',
      firstName: 'شهاب',
      lastName: 'الحميري',
    );

    const viewports = <Size>[
      Size(320, 568),
      Size(375, 812),
      Size(412, 915),
      Size(667, 375),
      Size(768, 1024),
    ];

    for (final size in viewports) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;
      tester.view.viewInsets = FakeViewPadding.zero;

      for (final location in ['/home', '/verify-identity']) {
        await tester.pumpWidget(
          ShipperApp(
            initialLocation: location,
            sessionController: sessionController,
            authRepository: _FakeAuthRepository(),
            database: db,
          ),
        );
        await tester.pumpAndSettle();
        expect(
          tester.takeException(),
          isNull,
          reason: 'Overflow on $location at viewport $size',
        );

        if (location == '/home') {
          await tester.tap(find.text('حسابي').last);
          await tester.pumpAndSettle();
          expect(
            tester.takeException(),
            isNull,
            reason: 'Overflow on Account tab at viewport $size',
          );
        }
      }
    }

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
    tester.view.resetViewInsets();
    sessionController.dispose();
    await db.close();
  });
}
