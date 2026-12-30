import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/presentation/screens/account_deletion_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/change_password_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/pending_deletion_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/security_block_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/manage_devices_screen.dart';
import 'package:shipper_app/main.dart';

class _Wave5AuthFake implements AuthRepository {
  @override
  Future<void> syncCountries({String languageCode = 'ar'}) async {}

  Failure<IdentityAuthEnvelope>? nextLoginFailure;
  bool changePasswordCalled = false;
  bool removeDeviceCalled = false;
  bool setPrimaryCalled = false;
  bool requestDeletionCalled = false;
  bool cancelDeletionCalled = false;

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
      const Ok(
        ActiveTermsVersion(
          id: 'terms-1',
          targetRole: 'SHIPPER',
          versionCode: 'v1.0',
          titleAr: 'الشروط',
          titleEn: 'Terms',
          contentAr: 'محتوى',
          contentEn: 'Content',
        ),
      );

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
    if (nextLoginFailure != null) {
      return nextLoginFailure!;
    }
    return Ok(
      IdentityAuthEnvelope(
        accessToken: 'jwt-1',
        expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
        refreshToken: 'rt-1',
        firstName: 'أحمد',
        lastName: 'الحميري',
        countryCode: countryCode,
        phoneNumber: phoneNumber,
        verificationStatus: 'UNVERIFIED',
        globalStatus: 'ACTIVE',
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
  }) async {
    return Ok(
      IdentityAuthEnvelope(
        accessToken: 'jwt-device-2',
        expiresAt: DateTime.now().toUtc().add(const Duration(minutes: 30)),
        refreshToken: 'rt-device-2',
        firstName: 'أحمد',
        lastName: 'الحميري',
        countryCode: countryCode,
        phoneNumber: phoneNumber,
        verificationStatus: 'UNVERIFIED',
        globalStatus: 'ACTIVE',
      ),
    );
  }

  @override
  Future<ApiResult<List<UserTrustedDevice>>> listDevices({
    required String languageCode,
  }) async {
    return Ok([
      UserTrustedDevice(
        deviceRecordId: 'dev-primary',
        deviceName: 'Samsung Galaxy S23',
        deviceModel: 'SM-S911B',
        osName: 'Android 14',
        clientPlatform: 'MOBILE_ANDROID',
        isPrimary: true,
        isCurrentDevice: false,
        hasActiveSession: false,
        firstTrustedAt: DateTime.now().toUtc(),
        lastLoginAt: DateTime.now().toUtc(),
      ),
      UserTrustedDevice(
        deviceRecordId: 'dev-secondary',
        deviceName: 'LG Stylo 6',
        deviceModel: 'LM-Q730',
        osName: 'Android 11',
        clientPlatform: 'MOBILE_ANDROID',
        isPrimary: false,
        isCurrentDevice: true,
        hasActiveSession: true,
        firstTrustedAt: DateTime.now().toUtc(),
        lastLoginAt: DateTime.now().toUtc(),
      ),
      UserTrustedDevice(
        deviceRecordId: 'dev-secondary-2',
        deviceName: 'iPhone 15',
        deviceModel: 'iPhone15,4',
        osName: 'iOS 17.5',
        clientPlatform: 'MOBILE_IOS',
        isPrimary: false,
        isCurrentDevice: false,
        hasActiveSession: true,
        firstTrustedAt: DateTime.now().toUtc(),
        lastLoginAt: DateTime.now().toUtc(),
      ),
    ]);
  }

  @override
  Future<ApiResult<void>> promotePrimaryDevice({
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
  }) async {
    setPrimaryCalled = true;
    return const Ok<void>(null);
  }

  @override
  Future<ApiResult<void>> removeDevice({
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
  }) async {
    removeDeviceCalled = true;
    return const Ok<void>(null);
  }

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
  }) async {
    changePasswordCalled = true;
    return const Ok<void>(null);
  }

  @override
  Future<ApiResult<void>> requestAccountDeletion({
    required String currentPassword,
    required String? reason,
    required String languageCode,
  }) async {
    requestDeletionCalled = true;
    return const Ok<void>(null);
  }

  @override
  Future<ApiResult<void>> cancelAccountDeletion({
    required String languageCode,
  }) async {
    cancelDeletionCalled = true;
    return const Ok<void>(null);
  }

  @override
  void close() {}
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  testWidgets(
    'Login handles DeviceOtpRequired -> VerifyDeviceOtp and AccountBanned -> SecurityBlock',
    (tester) async {
      final authRepo = _Wave5AuthFake()
        ..nextLoginFailure = const Failure<IdentityAuthEnvelope>(
          'OTP sent',
          code: 'Identity.Auth.Login.DeviceOtpRequired',
        );

      await tester.pumpWidget(
        ShipperApp(authRepository: authRepo),
      );
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextField).at(0), '779384721');
      await tester.enterText(find.byType(TextField).at(1), 'HamoolaNew2026');
      await tester.tap(find.byType(ElevatedButton).first);
      await tester.pumpAndSettle();

      expect(find.text('التحقق من الجهاز الجديد'), findsOneWidget);

      // Go back and test AccountBanned -> SecurityBlockScreen
      final navState = tester.state<NavigatorState>(find.byType(Navigator));
      navState.pop();
      await tester.pumpAndSettle();

      authRepo.nextLoginFailure = const Failure<IdentityAuthEnvelope>(
        'Banned',
        code: 'Identity.Auth.Login.AccountBanned',
      );
      await tester.tap(find.byType(ElevatedButton).first);
      await tester.pumpAndSettle();

      expect(find.byType(SecurityBlockScreen), findsOneWidget);
      expect(find.text('الحساب محظور'), findsOneWidget);
    },
  );

  testWidgets(
    'ChangePassword, Sessions (Primary vs Secondary), AccountDeletion & PendingDeletion work end-to-end',
    (tester) async {
      final authRepo = _Wave5AuthFake();
      final session = ShipperSessionController(
        initialAuthStatus: SessionAuthStatus.authenticated,
        enforceAuthRedirect: true,
      );

      await tester.pumpWidget(
        ShipperApp(
          authRepository: authRepo,
          sessionController: session,
          initialLocation: '/devices',
        ),
      );
      await tester.pumpAndSettle();

      // ManageDevicesScreen (Manage Devices): Primary has no menu; 2 secondary devices have 3-dots menus
      expect(find.byType(ManageDevicesScreen), findsOneWidget);
      expect(find.text('الجهاز الرئيسي'), findsOneWidget);
      expect(find.text('الجهاز الحالي'), findsOneWidget);
      expect(find.byType(PopupMenuButton<String>), findsNWidgets(2));

      await tester.tap(find.byType(PopupMenuButton<String>).first);
      await tester.pumpAndSettle();
      expect(find.text('تعيين كجهاز رئيسي'), findsOneWidget);
      expect(find.text('إزالة الجهاز'), findsOneWidget);
      await tester.tap(find.text('إزالة الجهاز'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'Pass1234');
      await tester.tap(find.text('تأكيد'));
      await tester.pumpAndSettle();
      expect(authRepo.removeDeviceCalled, isTrue);
      await tester.tap(find.text('حسنا'));
      await tester.pumpAndSettle();

      // Navigate to ChangePasswordScreen and verify Rule 09 validation + submit
      GoRouter.of(tester.element(find.byType(ManageDevicesScreen)))
          .push('/change-password');
      await tester.pumpAndSettle();
      expect(find.byType(ChangePasswordScreen), findsOneWidget);

      await tester.tap(find.text('حفظ كلمة المرور الجديدة'));
      await tester.pump();
      expect(find.textContaining('كلمة المرور'), findsWidgets);

      // Focusing first field clears validation error
      await tester.tap(find.byType(TextField).at(0));
      await tester.pump();
      expect(find.textContaining('يرجى إدخال'), findsNothing);

      await tester.enterText(find.byType(TextField).at(0), 'Hamoola2026');
      await tester.enterText(find.byType(TextField).at(1), 'HamoolaNew2026');
      await tester.enterText(find.byType(TextField).at(2), 'HamoolaNew2026');
      await tester.tap(find.text('حفظ كلمة المرور الجديدة'));
      await tester.pumpAndSettle();
      expect(authRepo.changePasswordCalled, isTrue);
      await tester.tap(find.text('حسنا'));
      await tester.pumpAndSettle();

      // Navigate to AccountDeletionScreen -> submits -> PendingDeletionScreen -> Cancel -> /home
      GoRouter.of(tester.element(find.byType(ManageDevicesScreen)))
          .go('/account-deletion');
      await tester.pumpAndSettle();
      expect(find.byType(AccountDeletionScreen), findsOneWidget);

      await tester.enterText(find.byType(TextField).at(1), 'HamoolaNew2026');
      await tester.tap(find.text('إرسال طلب حذف الحساب'));
      await tester.pumpAndSettle();

      expect(authRepo.requestDeletionCalled, isTrue);
      await tester.tap(find.text('حسنا'));
      await tester.pumpAndSettle();
      expect(find.byType(PendingDeletionScreen), findsOneWidget);
      expect(find.text('بانتظار الحذف'), findsOneWidget);

      await tester.tap(find.text('التراجع وإلغاء طلب الحذف'));
      await tester.pumpAndSettle();
      expect(authRepo.cancelDeletionCalled, isTrue);
      expect(session.isPendingDeletion, isFalse);
    },
  );
}
