import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/session/secure_token_storage.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/presentation/screens/manage_devices_screen.dart';
import 'package:shipper_app/features/home/presentation/widgets/account_tab_view.dart';
import 'package:shipper_app/features/home/presentation/widgets/account_verification_banner.dart';
import 'package:shipper_app/features/home/presentation/widgets/home_tab_view.dart';
import 'package:shipper_app/features/verification/data/identity_photo_capture_service.dart';
import 'package:shipper_app/features/verification/data/verification_repository.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';
import 'package:shipper_app/features/verification/presentation/controllers/upgrade_business_controller.dart';
import 'package:shipper_app/features/verification/presentation/controllers/verify_identity_controller.dart';
import 'package:shipper_app/features/verification/presentation/screens/profile_documents_screen.dart';
import 'package:shipper_app/features/verification/presentation/screens/upgrade_business_screen.dart';
import 'package:shipper_app/features/verification/presentation/screens/verify_identity_screen.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';
import 'package:shipper_app/shared/widgets/approval_toast_overlay.dart';
import 'package:shipper_app/shared/widgets/language_switcher_pill.dart';

// 1x1 transparent PNG bytes for mock document/image responses.
final Uint8List _kTestPngBytes = Uint8List.fromList(<int>[
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
  0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
  0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
  0x42, 0x60, 0x82,
]);

class _MemoryTokenStorage extends SecureTokenStorage {
  StoredAuthSession? _session;
  @override
  Future<void> ensureCleanInstallOnFirstRun([SharedPreferences? prefs]) async {}
  @override
  Future<String> loadOrCreateDeviceId() async => 'test-device-1';
  @override
  Future<StoredAuthSession?> readSession() async => _session;
  @override
  Future<void> writeSession(StoredAuthSession session) async {
    _session = session;
  }

  @override
  Future<void> clearSession() async {
    _session = null;
  }
}

Future<ShipperSessionController> _createAuthenticatedSession({
  String firstName = 'أحمد',
  String secondName = 'علي',
  String thirdName = 'حسن',
  String lastName = 'صالح',
  String countryCode = '+967',
  String phoneNumber = '771234567',
  String accountType = 'SHIPPER_INDIVIDUAL',
  String accountStatus = 'ACTIVE',
  String verificationStatus = 'APPROVED',
  List<VerificationSectionStatus> sections = const [],
  IdentityProfileSynchronizer? profileSynchronizer,
}) async {
  final controller = ShipperSessionController(
    tokenStorage: _MemoryTokenStorage(),
    profileSynchronizer: profileSynchronizer,
  );
  await controller.applyAuthenticatedEnvelope(
    IdentityAuthEnvelope(
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      expiresAt: DateTime.now().toUtc().add(const Duration(hours: 1)),
      userId: 'usr-1',
      portalAccountId: 'acc-1',
      customerCode: 'SHP-001',
      firstName: firstName,
      lastName: lastName,
      fullName: [firstName, secondName, thirdName, lastName]
          .where((e) => e.isNotEmpty)
          .join(' '),
      countryCode: countryCode,
      phoneNumber: phoneNumber,
      accountType: accountType,
      accountStatus: accountStatus,
      verificationStatus: verificationStatus,
    ),
  );
  if (sections.isNotEmpty) {
    controller.setVerificationSections(sections);
  }
  return controller;
}

class _MatrixVerificationRepo implements VerificationRepository {
  int fetchPersonalIdCalls = 0;
  int submitPersonalIdCalls = 0;
  int fetchCompanyCalls = 0;
  int submitCompanyCalls = 0;
  int fetchDocCalls = 0;

  ApiResult<PersonalIdVerificationState>? personalIdResult;
  ApiResult<PersonalIdVerificationState>? submitPersonalIdResult;
  ApiResult<CompanyVerificationState>? companyResult;
  ApiResult<CompanyVerificationState>? submitCompanyResult;

  @override
  Future<ApiResult<List<NationalityCatalogItem>>> fetchNationalities({
    required String languageCode,
  }) async =>
      const Ok(<NationalityCatalogItem>[
        NationalityCatalogItem(code: 'YE', nameAr: 'اليمن', nameEn: 'Yemen'),
      ]);

  @override
  Future<ApiResult<PersonalIdVerificationState>> fetchMyPersonalIdVerification({
    required String languageCode,
  }) async {
    fetchPersonalIdCalls++;
    return personalIdResult ??
        const Ok(PersonalIdVerificationState(status: 'NOT_SUBMITTED'));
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
    submitPersonalIdCalls++;
    return submitPersonalIdResult ??
        const Ok(PersonalIdVerificationState(status: 'SUBMITTED'));
  }

  @override
  Future<ApiResult<CompanyVerificationState>> fetchMyCompanyVerification({
    required String languageCode,
  }) async {
    fetchCompanyCalls++;
    return companyResult ??
        const Ok(CompanyVerificationState(status: 'NOT_SUBMITTED'));
  }

  @override
  Future<ApiResult<CompanyVerificationState>> submitCompanyVerification({
    required String enterpriseName,
    required String commercialRegistrationNumber,
    required String crExpiryDate,
    required Map<CompanyPhotoSlot, CapturedCompanyDocument> documents,
    required String languageCode,
  }) async {
    submitCompanyCalls++;
    return submitCompanyResult ??
        const Ok(CompanyVerificationState(status: 'SUBMITTED'));
  }

  @override
  Future<ApiResult<Uint8List>> fetchDocumentBytes({
    required String attachmentIdOrUrl,
  }) async {
    fetchDocCalls++;
    return Ok(_kTestPngBytes);
  }
}

class _MatrixCaptureService implements IdentityPhotoCaptureService {
  CapturedIdentityPhoto? nextCapturedId;
  CapturedCompanyDocument? nextCapturedCompany;
  CapturedIdentityPhoto? lostIdPhoto;
  CapturedCompanyDocument? lostCompanyPhoto;

  @override
  Future<CapturedIdentityPhoto?> capturePhoto({
    required IdentityPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async =>
      nextCapturedId ??
      CapturedIdentityPhoto(
        slot: slot,
        bytes: _kTestPngBytes,
        fileName: '${slot.formFieldName}.jpg',
      );

  @override
  Future<CapturedCompanyDocument?> captureCompanyPhoto({
    required CompanyPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async =>
      nextCapturedCompany ??
      CapturedCompanyDocument(
        slot: slot,
        bytes: _kTestPngBytes,
        fileName: '${slot.formFieldName}.jpg',
      );

  @override
  Future<CapturedIdentityPhoto?> recoverLostPhoto(
    IdentityPhotoSlot slot,
  ) async =>
      lostIdPhoto;

  @override
  Future<CapturedCompanyDocument?> recoverLostCompanyPhoto(
    CompanyPhotoSlot slot,
  ) async =>
      lostCompanyPhoto;
}

class _FakeLostImagePicker extends ImagePicker {
  _FakeLostImagePicker(this.lostFilePath);
  final String lostFilePath;

  @override
  Future<LostDataResponse> retrieveLostData() async {
    return LostDataResponse(
      file: XFile(lostFilePath),
      type: RetrieveType.image,
    );
  }
}

class _MatrixAuthRepo implements AuthRepository {
  int listDevicesCalls = 0;
  int removeDeviceCalls = 0;
  ApiResult<List<UserTrustedDevice>>? listDevicesResult;
  ApiResult<void>? removeDeviceResult;

  @override
  Future<ApiResult<List<UserTrustedDevice>>> listDevices({
    required String languageCode,
  }) async {
    listDevicesCalls++;
    return listDevicesResult ?? const Ok(<UserTrustedDevice>[]);
  }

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
  }) async {
    removeDeviceCalls++;
    return removeDeviceResult ?? const Ok<void>(null);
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
  Future<ApiResult<IdentityAuthEnvelope>> verifyDeviceOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
    String? deviceId,
  }) async =>
      const Failure<IdentityAuthEnvelope>('');

  @override
  void close() {}

  @override
  Future<ApiResult<void>> cancelAccountDeletion({
    required String languageCode,
  }) async =>
      const Ok<void>(null);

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
  Future<ApiResult<IdentityAuthEnvelope>> loginWithPassword({
    required String countryCode,
    required String phoneNumber,
    required String password,
    required String languageCode,
    String? deviceId,
  }) async =>
      const Failure<IdentityAuthEnvelope>('');

  @override
  Future<ApiResult<OtpChallengeResult>> resendOtp({
    required String countryCode,
    required String phoneNumber,
    required String purpose,
    required String languageCode,
  }) async =>
      const Failure<OtpChallengeResult>('');

  @override
  Future<ApiResult<void>> resetForgotPassword({
    required String setupToken,
    required String password,
    required String confirmPassword,
    required String languageCode,
  }) async =>
      const Ok<void>(null);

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
  Future<void> syncCountries({String languageCode = 'ar'}) async {}

  @override
  Future<ApiResult<VerifyOtpResult>> verifyForgotPasswordOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String languageCode,
  }) async =>
      const Failure<VerifyOtpResult>('');

  @override
  Future<ApiResult<VerifyOtpResult>> verifyOtp({
    required String countryCode,
    required String phoneNumber,
    required String code,
    required String purpose,
    required String languageCode,
  }) async =>
      const Failure<VerifyOtpResult>('');
}

Widget _wrapApp(
  Widget child, {
  Locale locale = const Locale('ar'),
  ThemeMode themeMode = ThemeMode.light,
}) {
  return MaterialApp(
    locale: locale,
    theme: ShipperTheme.light(),
    darkTheme: ShipperTheme.dark(),
    themeMode: themeMode,
    localizationsDelegates: const [
      AppLocalizations.delegate,
      ...GlobalMaterialLocalizations.delegates,
    ],
    supportedLocales: AppLocalizations.supportedLocales,
    home: child,
  );
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  // 1. MOB-HOME-01
  testWidgets(
    'MOB-HOME-01: HomeTabView displays 1 name only (firstNameForGreeting) and falls back to screenHomeDefaultShipperName when empty',
    (tester) async {
      final session = await _createAuthenticatedSession(
        firstName: 'أحمد',
        secondName: 'علي',
        thirdName: 'حسن',
        lastName: 'صالح',
      );
      expect(session.firstNameForGreeting, 'أحمد');

      await tester.pumpWidget(
        _wrapApp(
          Scaffold(
            body: HomeTabView(
              sessionController: session,
              onOpenShipmentsTab: () {},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('أهلاً، أحمد'), findsOneWidget);
      expect(find.textContaining('أحمد صالح'), findsNothing);
      expect(find.textContaining('أحمد علي'), findsNothing);

      final emptySession = await _createAuthenticatedSession(
        firstName: '',
        secondName: '',
        thirdName: '',
        lastName: '',
      );
      expect(emptySession.firstNameForGreeting, isEmpty);

      await tester.pumpWidget(
        _wrapApp(
          Scaffold(
            body: HomeTabView(
              sessionController: emptySession,
              onOpenShipmentsTab: () {},
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.textContaining('شاحن'), findsWidgets);
    },
  );

  // 2. MOB-HOME-02
  testWidgets(
    'MOB-HOME-02: AccountVerificationBanner in NOT_SUBMITTED (unverified) displays card and taps through to /verify-identity',
    (tester) async {
      var navigatedToVerify = false;
      final router = GoRouter(
        initialLocation: '/home',
        routes: [
          GoRoute(
            path: '/home',
            builder: (ctx, _) => Scaffold(
              body: AccountVerificationBanner(
                status: ShipperAccountStatus.unverified,
                onVerifyTap: () => ctx.push('/verify-identity'),
              ),
            ),
          ),
          GoRoute(
            path: '/verify-identity',
            builder: (_, _) {
              navigatedToVerify = true;
              return const Scaffold(body: Text('VERIFY_TARGET'));
            },
          ),
        ],
      );

      await tester.pumpWidget(
        MaterialApp.router(
          locale: const Locale('ar'),
          localizationsDelegates: const [
            AppLocalizations.delegate,
            ...GlobalMaterialLocalizations.delegates,
          ],
          supportedLocales: AppLocalizations.supportedLocales,
          routerConfig: router,
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('قم بتوثيق حسابك الآن'), findsOneWidget);
      await tester.tap(find.text('قم بتوثيق حسابك الآن'));
      await tester.pumpAndSettle();

      expect(navigatedToVerify, isTrue);
      expect(find.text('VERIFY_TARGET'), findsOneWidget);
    },
  );

  // 3a. MOB-HOME-05
  testWidgets(
    'MOB-HOME-05: ShipperApprovalToastTrigger fires one-time initial approval toast and does NOT repeat on post-approval renewal/upgrade',
    (tester) async {
      final reviewedAt = DateTime.utc(2026, 1, 10, 12);
      final initialSections = [
        VerificationSectionStatus(
          sectionType: 'PERSONAL_ID',
          status: 'APPROVED',
          reviewedAt: reviewedAt,
        ),
      ];

      await tester.pumpWidget(
        _wrapApp(
          Scaffold(
            body: ShipperApprovalToastTrigger(
              isActive: true,
              accountStatus: ShipperAccountStatus.active,
              accountKey: '+967771234567',
              message: 'أهلاً، تم توثيق حسابك بنجاح',
              sections: initialSections,
            ),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.text('أهلاً، تم توثيق حسابك بنجاح'), findsOneWidget);

      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();

      // Re-mount after post-approval upgrade/renewal with same recorded signature -> does NOT repeat initial toast.
      await tester.pumpWidget(
        _wrapApp(
          Scaffold(
            key: UniqueKey(),
            body: ShipperApprovalToastTrigger(
              isActive: true,
              accountStatus: ShipperAccountStatus.active,
              accountKey: '+967771234567',
              message: 'أهلاً، تم توثيق حسابك بنجاح',
              sections: initialSections,
            ),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.text('أهلاً، تم توثيق حسابك بنجاح'), findsNothing);
    },
  );

  // 3b. MOB-HOME-06
  testWidgets(
    'MOB-HOME-06: ShipperApprovalToastTrigger fires one-time EXPIRED general toast and does NOT repeat',
    (tester) async {
      SharedPreferences.setMockInitialValues(<String, Object>{
        'hamoola_shipper_approval_toast_shown_+967779999999': true,
      });
      await tester.pumpWidget(
        _wrapApp(
          const Scaffold(
            body: ShipperApprovalToastTrigger(
              isActive: true,
              accountStatus: ShipperAccountStatus.active,
              accountKey: '+967779999999',
              message: 'أهلاً، تم توثيق حسابك بنجاح',
              sections: [
                VerificationSectionStatus(
                  sectionType: 'PERSONAL_ID',
                  status: 'APPROVED',
                  expiryStatus: 'EXPIRED',
                ),
              ],
            ),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(
        find.text('انتهت صلاحية إحدى وثائقك — يرجى التحديث'),
        findsOneWidget,
      );

      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();

      // Second mount in EXPIRED state -> does NOT repeat EXPIRED toast.
      await tester.pumpWidget(
        _wrapApp(
          Scaffold(
            key: UniqueKey(),
            body: const ShipperApprovalToastTrigger(
              isActive: true,
              accountStatus: ShipperAccountStatus.active,
              accountKey: '+967779999999',
              message: 'أهلاً، تم توثيق حسابك بنجاح',
              sections: [
                VerificationSectionStatus(
                  sectionType: 'PERSONAL_ID',
                  status: 'APPROVED',
                  expiryStatus: 'EXPIRED',
                ),
              ],
            ),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));

      expect(
        find.text('انتهت صلاحية إحدى وثائقك — يرجى التحديث'),
        findsNothing,
      );
    },
  );

  // 4. MOB-SHP-01
  testWidgets(
    'MOB-SHP-01: VerifyIdentityScreen birth date enforces lastDate <= now.year-18, Rule 09, REJECTED RETRY, EXPIRED renewal, ZERO banners & rejectionReason',
    (tester) async {
      final session = await _createAuthenticatedSession(
        accountStatus: 'PENDING_VERIFICATION',
        verificationStatus: 'NOT_SUBMITTED',
      );
      final locale = LocaleController(initialLocale: const Locale('ar'));
      final repo = _MatrixVerificationRepo()
        ..personalIdResult = const Ok(
          PersonalIdVerificationState(status: 'NOT_SUBMITTED'),
        );

      await tester.pumpWidget(
        _wrapApp(
          VerifyIdentityScreen(
            localeController: locale,
            sessionController: session,
            verificationRepository: repo,
            photoCaptureService: _MatrixCaptureService(),
            loadRemoteOnInit: true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Scroll to birth date field and open NumericWheelDatePicker.
      final birthLabel = find.text('تاريخ الميلاد').first;
      await tester.ensureVisible(birthLabel);
      await tester.pumpAndSettle();
      await tester.tap(birthLabel);
      await tester.pumpAndSettle();

      final initialYear = DateTime.now().year - 25;
      final maxAllowedYear = DateTime.now().year - 18;
      // Scroll the year wheel from initialYear (now - 25) down to the end (now - 18).
      await tester.drag(find.text('$initialYear'), const Offset(0, -350));
      await tester.pumpAndSettle();

      expect(find.text('$maxAllowedYear'), findsWidgets);
      expect(find.text('${maxAllowedYear + 1}'), findsNothing);

      // Dismiss bottom sheet.
      await tester.tap(find.text('تأكيد'));
      await tester.pumpAndSettle();

      // Rule 09 sequential validation on empty submit.
      final ctrl = VerifyIdentityController();
      expect(ctrl.submit(), isFalse);
      expect(ctrl.activeErrorField, VerifyIdentityField.firstName);
      ctrl.clearErrorIfField(VerifyIdentityField.firstName);
      expect(ctrl.activeErrorField, isNull);
      ctrl.dispose();

      // REJECTED RETRY + EXPIRED renewal: ZERO banners and ZERO rejection reasons.
      repo.personalIdResult = const Ok(
        PersonalIdVerificationState(
          requestId: 'pid-retry',
          status: 'REJECTED',
          rejectionReason: 'السبب السري للرفض',
          canEdit: true,
          sections: [
            VerificationSectionStatus(
              sectionType: 'PERSONAL_ID',
              status: 'REJECTED',
              rejectType: 'RETRY',
              rejectionReason: 'السبب السري للرفض',
            ),
          ],
        ),
      );

      await tester.pumpWidget(
        _wrapApp(
          VerifyIdentityScreen(
            key: UniqueKey(),
            localeController: locale,
            sessionController: session,
            verificationRepository: repo,
            photoCaptureService: _MatrixCaptureService(),
            loadRemoteOnInit: true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('السبب السري للرفض'), findsNothing);
      expect(find.byType(MaterialBanner), findsNothing);
      expect(find.text('تحديث البيانات'), findsOneWidget);

      // EXPIRED renewal -> photos section visible, submit visible, ZERO banners.
      repo.personalIdResult = const Ok(
        PersonalIdVerificationState(
          requestId: 'pid-exp',
          status: 'APPROVED',
          expiryStatus: 'EXPIRED',
          canEdit: true,
        ),
      );

      await tester.pumpWidget(
        _wrapApp(
          VerifyIdentityScreen(
            key: UniqueKey(),
            localeController: locale,
            sessionController: session,
            verificationRepository: repo,
            photoCaptureService: _MatrixCaptureService(),
            loadRemoteOnInit: true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('صور البطاقة الشخصية'), findsOneWidget);
      expect(find.text('تحديث البيانات'), findsOneWidget);
      expect(find.byType(MaterialBanner), findsNothing);
    },
  );

  // 5. MOB-SHP-02
  testWidgets(
    'MOB-SHP-02: UpgradeBusinessScreen handles VERIFIED+VALID (text-only), REJECTED RETRY/FINAL, EXPIRING_SOON/EXPIRED, ZERO TRANSPORT_LICENSE, ZERO banners',
    (tester) async {
      final session = await _createAuthenticatedSession(
        accountStatus: 'ACTIVE',
        verificationStatus: 'APPROVED',
      );
      final locale = LocaleController(initialLocale: const Locale('ar'));
      final repo = _MatrixVerificationRepo();

      void assertNoTransportLicenseOrBanners() {
        expect(find.textContaining('TRANSPORT_LICENSE'), findsNothing);
        expect(find.textContaining('رخصة نقل'), findsNothing);
        expect(find.textContaining('رخصة النقل'), findsNothing);
        expect(find.byType(MaterialBanner), findsNothing);
      }

      // 1) VERIFIED+VALID -> text-only without photos or submit button.
      repo.companyResult = const Ok(
        CompanyVerificationState(
          requestId: 'cmp-valid',
          status: 'APPROVED',
          expiryStatus: 'VALID',
          isPersonalIdVerified: true,
          canEdit: false,
          draft: CompanyDraft(
            enterpriseName: 'شركة حمولة',
            commercialRegistrationNumber: 'CR-999',
          ),
        ),
      );

      await tester.pumpWidget(
        _wrapApp(
          UpgradeBusinessScreen(
            localeController: locale,
            sessionController: session,
            verificationRepository: repo,
            photoCaptureService: _MatrixCaptureService(),
            loadRemoteOnInit: true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('شركة حمولة'), findsOneWidget);
      expect(find.text('السجل التجاري (أمامي)'), findsNothing);
      expect(find.text('إرسال طلب الترقية'), findsNothing);
      assertNoTransportLicenseOrBanners();

      // 2) REJECTED RETRY -> editable + photos + submit, ZERO rejectionReason.
      repo.companyResult = const Ok(
        CompanyVerificationState(
          requestId: 'cmp-retry',
          status: 'REJECTED',
          rejectionReason: 'السجل غير واضح',
          isPersonalIdVerified: true,
          canEdit: true,
          sections: [
            VerificationSectionStatus(
              sectionType: 'COMPANY_DOCS',
              status: 'REJECTED',
              rejectType: 'RETRY',
              rejectionReason: 'السجل غير واضح',
            ),
          ],
        ),
      );

      await tester.pumpWidget(
        _wrapApp(
          UpgradeBusinessScreen(
            key: UniqueKey(),
            localeController: locale,
            sessionController: session,
            verificationRepository: repo,
            photoCaptureService: _MatrixCaptureService(),
            loadRemoteOnInit: true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('السجل غير واضح'), findsNothing);
      expect(find.text('السجل التجاري (أمامي)'), findsOneWidget);
      expect(find.text('تحديث البيانات'), findsOneWidget);
      assertNoTransportLicenseOrBanners();

      // 3) REJECTED FINAL -> locked, no submit, ZERO rejectionReason.
      repo.companyResult = const Ok(
        CompanyVerificationState(
          requestId: 'cmp-final',
          status: 'REJECTED',
          rejectionReason: 'رفض نهائي للوثيقة',
          isPersonalIdVerified: true,
          canEdit: false,
          sections: [
            VerificationSectionStatus(
              sectionType: 'COMPANY_DOCS',
              status: 'REJECTED',
              rejectType: 'FINAL',
              rejectionReason: 'رفض نهائي للوثيقة',
              canEdit: false,
            ),
          ],
        ),
      );

      await tester.pumpWidget(
        _wrapApp(
          UpgradeBusinessScreen(
            key: UniqueKey(),
            localeController: locale,
            sessionController: session,
            verificationRepository: repo,
            photoCaptureService: _MatrixCaptureService(),
            loadRemoteOnInit: true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('رفض نهائي للوثيقة'), findsNothing);
      expect(find.text('تحديث البيانات'), findsNothing);
      expect(find.text('إرسال طلب الترقية'), findsNothing);
      assertNoTransportLicenseOrBanners();

      // 4) EXPIRING_SOON & EXPIRED -> editable renewal with photos.
      for (final exp in ['EXPIRING_SOON', 'EXPIRED']) {
        repo.companyResult = Ok(
          CompanyVerificationState(
            requestId: 'cmp-$exp',
            status: 'APPROVED',
            expiryStatus: exp,
            isPersonalIdVerified: true,
            canEdit: true,
          ),
        );

        await tester.pumpWidget(
          _wrapApp(
            UpgradeBusinessScreen(
              key: UniqueKey(),
              localeController: locale,
              sessionController: session,
              verificationRepository: repo,
              photoCaptureService: _MatrixCaptureService(),
              loadRemoteOnInit: true,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('السجل التجاري (أمامي)'), findsOneWidget);
        expect(find.text('تحديث البيانات'), findsOneWidget);
        assertNoTransportLicenseOrBanners();
      }
    },
  );

  // 6. MOB-SHP-03
  testWidgets(
    'MOB-SHP-03: AccountTabView hides Shipper Profile before first submission, shows 4 concise badges, and shows Upgrade to Business for verified SHIPPER_INDIVIDUAL',
    (tester) async {
      final locale = LocaleController(initialLocale: const Locale('ar'));

      // Before first submission: NOT_SUBMITTED -> Shipper Profile hidden.
      final unverifiedSession = await _createAuthenticatedSession(
        accountStatus: 'PENDING_VERIFICATION',
        verificationStatus: 'NOT_SUBMITTED',
      );
      await tester.pumpWidget(
        _wrapApp(
          Scaffold(
            body: AccountTabView(
              localeController: locale,
              sessionController: unverifiedSession,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('ملف الشاحن'), findsNothing);

      // Verified SHIPPER_INDIVIDUAL -> Shipper Profile visible + Upgrade Business + concise badges.
      final verifiedSession = await _createAuthenticatedSession(
        accountType: 'SHIPPER_INDIVIDUAL',
        accountStatus: 'ACTIVE',
        verificationStatus: 'APPROVED',
        sections: const [
          VerificationSectionStatus(
            sectionType: 'PERSONAL_ID',
            status: 'APPROVED',
            expiryStatus: 'VALID',
          ),
        ],
      );
      await tester.pumpWidget(
        _wrapApp(
          Scaffold(
            body: AccountTabView(
              localeController: locale,
              sessionController: verifiedSession,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('ملف الشاحن'), findsOneWidget);
      await tester.tap(find.text('ملف الشاحن'));
      await tester.pumpAndSettle();

      expect(find.text('معتمد'), findsOneWidget);
      expect(find.text('الترقية إلى شاحن تجاري'), findsOneWidget);

      // Check remaining 3 concise badges (تنتهي قريباً، منتهي، مرفوض).
      verifiedSession.setVerificationSections(const [
        VerificationSectionStatus(
          sectionType: 'PERSONAL_ID',
          status: 'APPROVED',
          expiryStatus: 'EXPIRING_SOON',
        ),
        VerificationSectionStatus(
          sectionType: 'COMPANY_DOCS',
          status: 'APPROVED',
          expiryStatus: 'EXPIRED',
        ),
      ]);
      await tester.pumpAndSettle();
      expect(find.text('تنتهي قريباً'), findsOneWidget);
      expect(find.text('منتهي'), findsOneWidget);

      verifiedSession.setVerificationSections(const [
        VerificationSectionStatus(
          sectionType: 'PERSONAL_ID',
          status: 'REJECTED',
          rejectType: 'RETRY',
        ),
      ]);
      await tester.pumpAndSettle();
      expect(find.text('مرفوض'), findsOneWidget);
    },
  );

  // 7. MOB-COM-01
  testWidgets(
    'MOB-COM-01: AccountTabView displays displayFirstAndLastName and phone copy button copies to Clipboard + shows SnackBar',
    (tester) async {
      final copiedTexts = <String>[];
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (call) async {
        if (call.method == 'Clipboard.setData') {
          final args = call.arguments as Map<dynamic, dynamic>;
          copiedTexts.add(args['text']?.toString() ?? '');
        }
        return null;
      });
      addTearDown(() {
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
            .setMockMethodCallHandler(SystemChannels.platform, null);
      });

      final session = await _createAuthenticatedSession(
        firstName: 'أحمد',
        secondName: 'علي',
        thirdName: 'حسن',
        lastName: 'صالح',
        countryCode: '+967',
        phoneNumber: '771234567',
      );
      expect(session.displayFirstAndLastName, 'أحمد صالح');
      final locale = LocaleController(initialLocale: const Locale('ar'));

      await tester.pumpWidget(
        _wrapApp(
          Scaffold(
            body: AccountTabView(
              localeController: locale,
              sessionController: session,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('أحمد صالح'), findsOneWidget);
      expect(find.text('أحمد علي حسن صالح'), findsNothing);

      await tester.tap(find.text('+967 771234567'));
      await tester.pumpAndSettle();

      expect(copiedTexts, contains('+967 771234567'));
      expect(find.text('تم نسخ رقم الهاتف'), findsOneWidget);
    },
  );

  // 8. MOB-COM-02, 05
  testWidgets(
    'MOB-COM-02, 05: Rule 17 shows DataFetchError on GET failure and Offline on write failure with 0 network calls on Retry tap across 4 screens',
    (tester) async {
      final locale = LocaleController(initialLocale: const Locale('ar'));

      // A) VerifyIdentityScreen: GET network failure -> "تعذر جلب البيانات" + 0 calls on retry.
      final verifyRepo = _MatrixVerificationRepo()
        ..personalIdResult = const Failure<PersonalIdVerificationState>(
          'No internet',
          isNetworkError: true,
        );
      final session = await _createAuthenticatedSession(
        accountStatus: 'PENDING_VERIFICATION',
        verificationStatus: 'NOT_SUBMITTED',
      );

      await tester.pumpWidget(
        _wrapApp(
          VerifyIdentityScreen(
            localeController: locale,
            sessionController: session,
            verificationRepository: verifyRepo,
            photoCaptureService: _MatrixCaptureService(),
            loadRemoteOnInit: true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('تعذر جلب البيانات'), findsOneWidget);
      final beforePidCalls = verifyRepo.fetchPersonalIdCalls;
      await tester.tap(find.text('حاول مرة أخرى'));
      await tester.pumpAndSettle();
      expect(verifyRepo.fetchPersonalIdCalls, beforePidCalls);

      // B) UpgradeBusinessScreen: GET network failure & write submit network failure.
      final upgradeRepo = _MatrixVerificationRepo()
        ..companyResult = const Failure<CompanyVerificationState>(
          'No internet',
          isNetworkError: true,
        );

      await tester.pumpWidget(
        _wrapApp(
          UpgradeBusinessScreen(
            localeController: locale,
            sessionController: session,
            verificationRepository: upgradeRepo,
            photoCaptureService: _MatrixCaptureService(),
            loadRemoteOnInit: true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('تعذر جلب البيانات'), findsOneWidget);
      final beforeCmpGetCalls = upgradeRepo.fetchCompanyCalls;
      await tester.tap(find.text('حاول مرة أخرى'));
      await tester.pumpAndSettle();
      expect(upgradeRepo.fetchCompanyCalls, beforeCmpGetCalls);

      // Now test write failure ("انت غير متصل بالانترنت") on UpgradeBusinessScreen submit.
      final activeSession = await _createAuthenticatedSession(
        accountStatus: 'ACTIVE',
        verificationStatus: 'APPROVED',
      );
      final writeUpgradeRepo = _MatrixVerificationRepo()
        ..companyResult = Ok(
          CompanyVerificationState(
            status: 'NOT_SUBMITTED',
            isPersonalIdVerified: true,
            draft: CompanyDraft(
              enterpriseName: 'شركة النور',
              commercialRegistrationNumber: 'CR-777',
              crExpiryDate: DateTime.now().toUtc().add(const Duration(days: 365)),
            ),
          ),
        )
        ..submitCompanyResult = const Failure<CompanyVerificationState>(
          'Offline',
          isNetworkError: true,
        );

      await tester.pumpWidget(
        _wrapApp(
          UpgradeBusinessScreen(
            key: UniqueKey(),
            localeController: locale,
            sessionController: activeSession,
            verificationRepository: writeUpgradeRepo,
            photoCaptureService: _MatrixCaptureService(),
            loadRemoteOnInit: true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Attach the 3 required photos via camera/gallery sheet -> mock capture returns immediately.
      for (final slotLabel in [
        'السجل التجاري (أمامي)',
        'السجل التجاري (خلفي)',
        'البطاقة الضريبية',
      ]) {
        final slotFinder = find.text(slotLabel);
        await tester.ensureVisible(slotFinder);
        await tester.pumpAndSettle();
        await tester.tap(slotFinder);
        await tester.pumpAndSettle();
        await tester.tap(find.text('اختيار من المعرض'));
        await tester.pumpAndSettle();
      }

      final submitBtn = find.text('إرسال طلب الترقية');
      await tester.ensureVisible(submitBtn);
      await tester.pumpAndSettle();
      await tester.tap(submitBtn);
      await tester.pumpAndSettle();

      expect(find.text('انت غير متصل بالانترنت'), findsOneWidget);
      final beforeCmpSubmitCalls = writeUpgradeRepo.submitCompanyCalls;
      await tester.tap(find.text('حاول مرة أخرى'));
      await tester.pumpAndSettle();
      expect(writeUpgradeRepo.submitCompanyCalls, beforeCmpSubmitCalls);

      // C) ProfileDocumentsScreen: GET failure via profileSynchronizer -> "تعذر جلب البيانات" + 0 calls on retry.
      var syncCalls = 0;
      final profileFailSession = await _createAuthenticatedSession(
        profileSynchronizer: () async {
          syncCalls++;
          throw const TransientNetworkException('Network failed');
        },
      );

      await tester.pumpWidget(
        _wrapApp(ProfileDocumentsScreen(sessionController: profileFailSession)),
      );
      await tester.pumpAndSettle();

      expect(find.text('تعذر جلب البيانات'), findsOneWidget);
      final beforeProfileSyncCalls = syncCalls;
      await tester.tap(find.text('حاول مرة أخرى'));
      await tester.pumpAndSettle();
      expect(syncCalls, beforeProfileSyncCalls);

      // D) ManageDevicesScreen (Manage Devices): GET failure ("تعذر جلب البيانات") and write remove failure ("انت غير متصل بالانترنت").
      final sessionsFailRepo = _MatrixAuthRepo()
        ..listDevicesResult = const Failure<List<UserTrustedDevice>>(
          'No internet',
          isNetworkError: true,
        );

      await tester.pumpWidget(
        _wrapApp(
          ManageDevicesScreen(
            localeController: locale,
            sessionController: activeSession,
            authRepository: sessionsFailRepo,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('تعذر جلب البيانات'), findsOneWidget);
      final beforeListCalls = sessionsFailRepo.listDevicesCalls;
      await tester.tap(find.text('حاول مرة أخرى'));
      await tester.pumpAndSettle();
      expect(sessionsFailRepo.listDevicesCalls, beforeListCalls);

      final sessionsWriteFailRepo = _MatrixAuthRepo()
        ..listDevicesResult = Ok([
          UserTrustedDevice(
            deviceRecordId: 'dev-rec-1',
            deviceName: 'Samsung Galaxy S23',
            deviceModel: 'SM-S911B',
            osName: 'Android 14',
            clientPlatform: 'MOBILE_ANDROID',
            isPrimary: true,
            isCurrentDevice: true,
            hasActiveSession: true,
            firstTrustedAt: DateTime.utc(2026, 1, 1),
            lastLoginAt: DateTime.utc(2026, 2, 1),
          ),
          UserTrustedDevice(
            deviceRecordId: 'dev-rec-2',
            deviceName: 'LG Stylo 6',
            deviceModel: 'LM-Q730',
            osName: 'Android 11',
            clientPlatform: 'MOBILE_ANDROID',
            isPrimary: false,
            isCurrentDevice: false,
            hasActiveSession: false,
            firstTrustedAt: DateTime.utc(2026, 1, 2),
            lastLoginAt: DateTime.utc(2026, 2, 2),
          ),
        ])
        ..removeDeviceResult = const Failure<void>(
          'Offline',
          isNetworkError: true,
        );

      await tester.pumpWidget(
        _wrapApp(
          ManageDevicesScreen(
            key: UniqueKey(),
            localeController: locale,
            sessionController: activeSession,
            authRepository: sessionsWriteFailRepo,
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.byType(PopupMenuButton<String>).first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('إزالة الجهاز'));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'Pass1234');
      await tester.tap(find.text('تأكيد'));
      await tester.pumpAndSettle();

      expect(find.text('انت غير متصل بالانترنت'), findsOneWidget);
      final beforeRemoveCalls = sessionsWriteFailRepo.removeDeviceCalls;
      await tester.tap(find.text('حاول مرة أخرى'));
      await tester.pumpAndSettle();
      expect(sessionsWriteFailRepo.removeDeviceCalls, beforeRemoveCalls);
    },
  );

  // 9. MOB-COM-03
  test(
    'MOB-COM-03: Camera lmkd recovery restores SharedPreferences draft & lost photo in VerifyIdentityController and UpgradeBusinessController',
    () async {
      final tempDir = await Directory.systemTemp.createTemp('hamoola_lmkd_');
      addTearDown(() => tempDir.delete(recursive: true));
      final lostFile = File('${tempDir.path}/lost.png');
      await lostFile.writeAsBytes(_kTestPngBytes);

      final fakePicker = _FakeLostImagePicker(lostFile.path);
      final lostResp = await fakePicker.retrieveLostData();
      expect(lostResp.file?.path, lostFile.path);

      final captureService = _MatrixCaptureService()
        ..lostIdPhoto = CapturedIdentityPhoto(
          slot: IdentityPhotoSlot.front,
          bytes: _kTestPngBytes,
          fileName: 'idFront.jpg',
        )
        ..lostCompanyPhoto = CapturedCompanyDocument(
          slot: CompanyPhotoSlot.crFront,
          bytes: _kTestPngBytes,
          fileName: 'crFront.jpg',
        );

      // VerifyIdentityController recovery
      SharedPreferences.setMockInitialValues(<String, Object>{
        VerifyIdentityController.pendingSlotPrefKey: IdentityPhotoSlot.front.name,
        VerifyIdentityController.pendingDraftPrefKey: jsonEncode(<String, dynamic>{
          'firstName': 'أحمد',
          'secondName': 'علي',
          'thirdName': 'حسن',
          'lastName': 'صالح',
          'nationalityCode': 'YE',
          'idNumber': '12345678',
          'issuingAuthority': 'الأحوال المدنية',
          'placeOfBirth': 'صنعاء',
          'issueDate': '2022-01-01T00:00:00.000',
          'expiryDate': '2030-01-01T00:00:00.000',
          'birthDate': '1995-05-10T00:00:00.000',
        }),
      });

      final verifyCtrl = VerifyIdentityController();
      await verifyCtrl.recoverPendingPhotoIfNeeded(captureService);

      expect(verifyCtrl.firstNameController.text, 'أحمد');
      expect(verifyCtrl.idNumberController.text, '12345678');
      expect(verifyCtrl.nationalityCode, 'YE');
      expect(verifyCtrl.frontPhotoAttached, isTrue);

      final prefsAfterVerify = await SharedPreferences.getInstance();
      expect(prefsAfterVerify.getString(VerifyIdentityController.pendingSlotPrefKey), isNull);
      verifyCtrl.dispose();

      // UpgradeBusinessController recovery
      SharedPreferences.setMockInitialValues(<String, Object>{
        UpgradeBusinessController.pendingSlotPrefKey: CompanyPhotoSlot.crFront.name,
        UpgradeBusinessController.pendingDraftPrefKey: jsonEncode(<String, dynamic>{
          'enterpriseName': 'مؤسسة الشحن السريع',
          'crNumber': 'CR-555',
          'crExpiryDate': '2031-03-15T00:00:00.000',
        }),
      });

      final upgradeCtrl = UpgradeBusinessController(
        repository: _MatrixVerificationRepo(),
        photoCaptureService: captureService,
      );
      await upgradeCtrl.recoverPendingPhotoIfNeeded();

      expect(upgradeCtrl.enterpriseController.text, 'مؤسسة الشحن السريع');
      expect(upgradeCtrl.crNumberController.text, 'CR-555');
      expect(upgradeCtrl.crExpiryDate, DateTime(2031, 3, 15));
      expect(upgradeCtrl.hasPhotoFor(CompanyPhotoSlot.crFront), isTrue);

      final prefsAfterUpgrade = await SharedPreferences.getInstance();
      expect(prefsAfterUpgrade.getString(UpgradeBusinessController.pendingSlotPrefKey), isNull);
      upgradeCtrl.dispose();
    },
  );

  // 10. MOB-COM-04
  testWidgets(
    'MOB-COM-04: Language toggle AR RTL <-> EN LTR in AccountTabView, Dark Mode, and 320px narrow viewport zero overflow across Home/Verification/Upgrade/Documents/Sessions',
    (tester) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      final locale = LocaleController(initialLocale: const Locale('ar'));
      final session = await _createAuthenticatedSession(
        accountStatus: 'ACTIVE',
        verificationStatus: 'APPROVED',
      );
      final repo = _MatrixVerificationRepo()
        ..personalIdResult = const Ok(PersonalIdVerificationState(status: 'NOT_SUBMITTED'))
        ..companyResult = const Ok(
          CompanyVerificationState(
            status: 'NOT_SUBMITTED',
            isPersonalIdVerified: true,
          ),
        );
      final authRepo = _MatrixAuthRepo();

      // 1) AccountTabView language toggle AR RTL <-> EN LTR in Dark Mode at 320px
      await tester.pumpWidget(
        ListenableBuilder(
          listenable: locale,
          builder: (context, _) => _wrapApp(
            Scaffold(
              body: AccountTabView(
                localeController: locale,
                sessionController: session,
              ),
            ),
            locale: locale.locale,
            themeMode: ThemeMode.dark,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(locale.locale.languageCode, 'ar');

      final customTile = find.text('تخصيص التطبيق');
      await tester.ensureVisible(customTile);
      await tester.pumpAndSettle();
      await tester.tap(customTile);
      await tester.pumpAndSettle();

      final switcher = find.byType(LanguageSwitcherPill);
      await tester.ensureVisible(switcher);
      await tester.pumpAndSettle();
      await tester.tap(switcher);
      await tester.pumpAndSettle();
      expect(locale.locale.languageCode, 'en');
      expect(tester.takeException(), isNull);

      await tester.tap(find.byType(LanguageSwitcherPill));
      await tester.pumpAndSettle();
      expect(locale.locale.languageCode, 'ar');
      expect(tester.takeException(), isNull);

      // 2) Home, Verification, Upgrade, Documents, Sessions in Dark Mode at 320px
      final screens = <Widget>[
        Scaffold(
          body: HomeTabView(
            sessionController: session,
            onOpenShipmentsTab: () {},
          ),
        ),
        VerifyIdentityScreen(
          localeController: locale,
          sessionController: session,
          verificationRepository: repo,
          photoCaptureService: _MatrixCaptureService(),
          loadRemoteOnInit: true,
        ),
        UpgradeBusinessScreen(
          localeController: locale,
          sessionController: session,
          verificationRepository: repo,
          photoCaptureService: _MatrixCaptureService(),
          loadRemoteOnInit: true,
        ),
        ProfileDocumentsScreen(sessionController: session),
        ManageDevicesScreen(
          localeController: locale,
          sessionController: session,
          authRepository: authRepo,
        ),
      ];

      for (final screen in screens) {
        await tester.pumpWidget(
          _wrapApp(
            screen,
            locale: const Locale('ar'),
            themeMode: ThemeMode.dark,
          ),
        );
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      }
    },
  );
}
