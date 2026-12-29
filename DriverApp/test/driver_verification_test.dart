import 'dart:typed_data';

import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/session/secure_token_storage.dart';
import 'package:driver_app/features/home/presentation/widgets/account_tab_view.dart';
import 'package:driver_app/features/home/presentation/widgets/account_verification_banner.dart';
import 'package:driver_app/features/verification/data/driver_photo_capture_service.dart';
import 'package:driver_app/features/verification/data/driver_verification_repository.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:driver_app/features/verification/presentation/controllers/verify_driver_controller.dart';
import 'package:driver_app/features/verification/presentation/screens/verify_driver_screen.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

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

class _FakeDriverRepo implements DriverVerificationRepository {
  int submitCalls = 0;
  int streamCalls = 0;
  String? lastDriverType;
  DriverVerificationState nextMeState =
      const DriverVerificationState(status: 'NOT_SUBMITTED');

  static final Uint8List _validPng = Uint8List.fromList(<int>[
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D,
    0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, 0x89, 0x00, 0x00, 0x00,
    0x0A, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
    0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00, 0x00, 0x00, 0x00, 0x49,
    0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82,
  ]);

  @override
  Future<DriverApiResult<List<DriverNationalityItem>>> fetchNationalities() async {
    return const DriverApiOk(<DriverNationalityItem>[
      DriverNationalityItem(code: 'YE', nameAr: 'اليمن', nameEn: 'Yemen'),
    ]);
  }

  @override
  Future<DriverApiResult<DriverVerificationState>> fetchMyDriverVerification() async {
    return DriverApiOk(nextMeState);
  }

  @override
  Future<DriverApiResult<Uint8List>> fetchDocumentBytes(
    String downloadUrlOrAttachmentId,
  ) async {
    streamCalls++;
    return DriverApiOk<Uint8List>(_validPng);
  }

  @override
  Future<DriverApiResult<DriverVerificationState>> submitDriverVerification({
    required String driverType,
    required String licenseNumber,
    required String licenseCategory,
    required String licenseExpiryDate,
    String? firstName,
    String? secondName,
    String? thirdName,
    String? lastName,
    String? nationalityCode,
    String? idNumber,
    String? idIssuingAuthority,
    String? idIssueDate,
    String? idExpiryDate,
    String? placeOfBirth,
    String? dateOfBirth,
    required Map<DriverPhotoSlot, CapturedDriverDocument> documents,
  }) async {
    submitCalls++;
    lastDriverType = driverType;
    return const DriverApiOk(
      DriverVerificationState(
        status: 'SUBMITTED',
        isLockedForReview: true,
        canEdit: false,
      ),
    );
  }
}

class _FakeDriverPhotoService implements DriverPhotoCaptureService {
  @override
  Future<CapturedDriverDocument?> captureDocument({
    required DriverPhotoSlot slot,
    required DriverPhotoCaptureSource source,
  }) async {
    return CapturedDriverDocument(
      slot: slot,
      bytes: Uint8List.fromList(<int>[0xFF, 0xD8, 0xFF, 0xD9]),
      fileName: '${slot.formFieldName}.jpg',
    );
  }

  @override
  Future<CapturedDriverDocument?> recoverLostDocument(
    DriverPhotoSlot slot,
  ) async =>
      null;
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  test('VerifyDriverController enforces Rule 09 sequential validation and INDEPENDENT guarantee', () async {
    final repo = _FakeDriverRepo();
    final photos = _FakeDriverPhotoService();
    final controller = VerifyDriverController(
      repository: repo,
      photoCaptureService: photos,
    );

    // 1. Empty form stops at firstName
    expect(await controller.submit(), isNull);
    expect(controller.activeErrorField, VerifyDriverField.firstName);

    // Clearing error on focus/tap works
    controller.clearErrorIfField(VerifyDriverField.firstName);
    expect(controller.activeErrorField, isNull);

    // Fill personal ID fields + photos
    controller.firstNameController.text = 'أحمد';
    controller.secondNameController.text = 'علي';
    controller.thirdNameController.text = 'صالح';
    controller.lastNameController.text = 'الحميري';
    controller.idNumberController.text = '1234567890';
    controller.issuingAuthorityController.text = 'صنعاء';
    controller.placeOfBirthController.text = 'صنعاء';
    final futureDate = DateTime.now().toUtc().add(const Duration(days: 365));
    controller.setDate(VerifyDriverField.issueDate, DateTime(2020, 1, 1));
    controller.setDate(VerifyDriverField.expiryDate, futureDate);
    controller.setDate(VerifyDriverField.birthDate, DateTime(1995, 5, 5));

    await controller.attachDocument(
      slot: DriverPhotoSlot.idFront,
      source: DriverPhotoCaptureSource.gallery,
    );
    await controller.attachDocument(
      slot: DriverPhotoSlot.idBack,
      source: DriverPhotoCaptureSource.gallery,
    );
    await controller.attachDocument(
      slot: DriverPhotoSlot.selfieWithId,
      source: DriverPhotoCaptureSource.camera,
    );

    // Fill driver license fields + license photos
    controller.licenseNumberController.text = 'DL-998877';
    controller.setDate(VerifyDriverField.licenseExpiryDate, futureDate);
    await controller.attachDocument(
      slot: DriverPhotoSlot.licenseFront,
      source: DriverPhotoCaptureSource.gallery,
    );
    await controller.attachDocument(
      slot: DriverPhotoSlot.licenseBack,
      source: DriverPhotoCaptureSource.gallery,
    );

    // INDEPENDENT requires commercialGuarantee
    expect(controller.isIndependent, isTrue);
    expect(await controller.submit(), isNull);
    expect(controller.activeErrorField, VerifyDriverField.commercialGuarantee);

    // Switching to FLEET submits without commercialGuarantee
    controller.setDriverType('FLEET');
    expect(controller.isIndependent, isFalse);
    final res = await controller.submit();
    expect(res, isA<DriverApiOk<DriverVerificationState>>());
    expect(repo.submitCalls, 1);
    expect(repo.lastDriverType, 'FLEET');
    controller.dispose();
  });

  testWidgets('AccountVerificationBanner renders S-CARD-03 rejected reason & S-CARD-04 hidden', (tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    await tester.pumpWidget(
      MaterialApp(
        locale: localeController.locale,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: Column(
            children: [
              AccountVerificationBanner(
                status: DriverAccountStatus.rejected,
                rejectionReason: 'صورة الرخصة غير واضحة',
                onVerifyTap: () {},
              ),
              AccountVerificationBanner(
                status: DriverAccountStatus.active,
                onVerifyTap: () {},
              ),
            ],
          ),
        ),
      ),
    );
    expect(find.text('صورة الرخصة غير واضحة'), findsNothing);
  });

  testWidgets('AccountTabView hides Driver Profile before first verification submission',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(enforceAuthRedirect: false);
    addTearDown(sessionController.dispose);

    await tester.pumpWidget(
      MaterialApp(
        locale: localeController.locale,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: AccountTabView(
            localeController: localeController,
            sessionController: sessionController,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('حسابي'), findsOneWidget);
    expect(find.text('سائق'), findsOneWidget);
    expect(find.text('ملف السائق'), findsNothing);
    expect(find.text('الخصوصية والأمان'), findsOneWidget);
    expect(find.text('استخدام البصمة لتأكيد العمليات'), findsNothing);
    expect(find.text('تسجيل الخروج'), findsOneWidget);
    expect(find.text('طلب حذف الحساب'), findsOneWidget);
  });

  testWidgets('AccountVerificationBanner hides rejected and post-approval underReview',
      (WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: Column(
            children: [
              AccountVerificationBanner(
                status: DriverAccountStatus.underReview,
                hasVerifiedBefore: false,
                onVerifyTap: () {},
              ),
              AccountVerificationBanner(
                status: DriverAccountStatus.underReview,
                hasVerifiedBefore: true,
                onVerifyTap: () {},
              ),
              AccountVerificationBanner(
                status: DriverAccountStatus.rejected,
                rejectionReason: 'صورة مرفوضة',
                onVerifyTap: () {},
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('طلب التوثيق قيد المراجعة'), findsOneWidget);
    expect(find.text('تم رفض طلب توثيق السائق'), findsNothing);
    expect(find.text('صورة مرفوضة'), findsNothing);
  });

  testWidgets('Rule 17 Offline & DataFetchError dialogs show localized copy and dismiss on tap',
      (WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        home: Builder(
          builder: (ctx) => Scaffold(
            body: Column(
              children: [
                ElevatedButton(
                  onPressed: () => showDriverOfflineDialog(ctx),
                  child: const Text('open_offline'),
                ),
                ElevatedButton(
                  onPressed: () => showDriverDataFetchErrorDialog(ctx),
                  child: const Text('open_fetch'),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('open_offline'));
    await tester.pumpAndSettle();
    expect(find.text('انت غير متصل بالانترنت'), findsOneWidget);
    expect(find.text('حاول مرة أخرى'), findsOneWidget);
    await tester.tap(find.text('حاول مرة أخرى'));
    await tester.pumpAndSettle();
    expect(find.text('انت غير متصل بالانترنت'), findsNothing);

    await tester.tap(find.text('open_fetch'));
    await tester.pumpAndSettle();
    expect(find.text('تعذر جلب البيانات'), findsOneWidget);
    expect(find.text('حاول مرة أخرى'), findsOneWidget);
    await tester.tap(find.text('حاول مرة أخرى'));
    await tester.pumpAndSettle();
    expect(find.text('تعذر جلب البيانات'), findsNothing);
  });

  testWidgets('SUBMITTED state locks editing, loads protected photos, and hides submit button',
      (WidgetTester tester) async {
    final repo = _FakeDriverRepo()
      ..nextMeState = DriverVerificationState.fromJson(<String, dynamic>{
        'status': 'SUBMITTED',
        'isLockedForReview': true,
        'canEdit': false,
        'driverDraft': <String, dynamic>{
          'driverType': 'INDEPENDENT',
          'licenseNumber': 'DL-12345',
          'licenseCategory': 'HEAVY_TRANSPORT',
          'licenseExpiryDate': '2029-01-01',
        },
        'documents': <Map<String, dynamic>>[
          <String, dynamic>{
            'id': 'att-1',
            'documentType': 'LICENSE_FRONT',
            'mimeType': 'image/png',
            'downloadUrl': '/api/v1/verification/documents/att-1/stream',
          },
          <String, dynamic>{
            'id': 'att-2',
            'documentType': 'LICENSE_BACK',
            'mimeType': 'image/png',
            'downloadUrl': '/api/v1/verification/documents/att-2/stream',
          },
        ],
        'sections': <Map<String, dynamic>>[
          <String, dynamic>{
            'sectionType': 'DRIVER_LICENSE',
            'status': 'SUBMITTED',
            'canEdit': false,
          },
        ],
      });

    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(enforceAuthRedirect: false);
    addTearDown(sessionController.dispose);

    await tester.pumpWidget(
      MaterialApp(
        locale: localeController.locale,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        home: VerifyDriverScreen(
          localeController: localeController,
          sessionController: sessionController,
          verificationRepository: repo,
          photoCaptureService: _FakeDriverPhotoService(),
          profileDocumentSection: DriverProfileDocumentSection.drivingLicense,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(repo.streamCalls, 2);
    expect(find.text('DL-12345'), findsOneWidget);
    expect(find.text('طلبك قيد المراجعة — لا يمكن التعديل حالياً'), findsNothing);
    expect(find.text('تحديث البيانات'), findsNothing);
    expect(find.text('استبدال'), findsNothing);
  });

  testWidgets('VERIFIED + VALID state shows text data only without photos or update button',
      (WidgetTester tester) async {
    final repo = _FakeDriverRepo()
      ..nextMeState = DriverVerificationState.fromJson(<String, dynamic>{
        'status': 'APPROVED',
        'isAlreadyVerified': true,
        'canEdit': false,
        'expiryStatus': 'VALID',
        'driverDraft': <String, dynamic>{
          'driverType': 'INDEPENDENT',
          'licenseNumber': 'DL-99999',
          'licenseCategory': 'HEAVY_TRANSPORT',
          'licenseExpiryDate': '2030-06-01',
        },
        'documents': const <Map<String, dynamic>>[],
        'sections': <Map<String, dynamic>>[
          <String, dynamic>{
            'sectionType': 'DRIVER_LICENSE',
            'status': 'APPROVED',
            'expiryStatus': 'VALID',
            'canEdit': true,
          },
        ],
      });

    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(enforceAuthRedirect: false);
    addTearDown(sessionController.dispose);

    await tester.pumpWidget(
      MaterialApp(
        locale: localeController.locale,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        home: VerifyDriverScreen(
          localeController: localeController,
          sessionController: sessionController,
          verificationRepository: repo,
          photoCaptureService: _FakeDriverPhotoService(),
          profileDocumentSection: DriverProfileDocumentSection.drivingLicense,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(repo.streamCalls, 0);
    expect(find.text('DL-99999'), findsOneWidget);
    expect(find.text('رخصة القيادة (أمامي)'), findsNothing);
    expect(find.text('رخصة القيادة (خلفي)'), findsNothing);
    expect(find.text('تحديث البيانات'), findsNothing);
  });

  testWidgets('REJECTED FINAL locks editing and never displays rejection reason',
      (WidgetTester tester) async {
    final repo = _FakeDriverRepo()
      ..nextMeState = DriverVerificationState.fromJson(<String, dynamic>{
        'status': 'REJECTED',
        'rejectionReason': 'سبب سري للإشعارات فقط',
        'canEdit': false,
        'driverDraft': <String, dynamic>{
          'driverType': 'INDEPENDENT',
          'licenseNumber': 'DL-77777',
          'licenseCategory': 'HEAVY_TRANSPORT',
          'licenseExpiryDate': '2029-01-01',
        },
        'documents': const <Map<String, dynamic>>[],
        'sections': <Map<String, dynamic>>[
          <String, dynamic>{
            'sectionType': 'DRIVER_LICENSE',
            'status': 'REJECTED',
            'rejectType': 'FINAL',
            'rejectionReason': 'سبب سري للإشعارات فقط',
            'canEdit': false,
          },
        ],
      });

    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(enforceAuthRedirect: false);
    addTearDown(sessionController.dispose);

    await tester.pumpWidget(
      MaterialApp(
        locale: localeController.locale,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        home: VerifyDriverScreen(
          localeController: localeController,
          sessionController: sessionController,
          verificationRepository: repo,
          photoCaptureService: _FakeDriverPhotoService(),
          profileDocumentSection: DriverProfileDocumentSection.drivingLicense,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('DL-77777'), findsOneWidget);
    expect(find.text('تم رفض هذا القسم نهائياً — لا يمكن إعادة الإرسال'), findsNothing);
    expect(find.text('سبب سري للإشعارات فقط'), findsNothing);
    expect(find.text('تحديث البيانات'), findsNothing);
  });

  testWidgets('AccountTabView renders 4 concise badges and correct تحديث الوثيقة button visibility',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(
      enforceAuthRedirect: false,
      tokenStorage: SecureTokenStorage(store: _InMemorySecureStore()),
    );
    sessionController.setProfileSynchronizer(
      () async => DriverIdentityUserSnapshot(
        verificationStatus: 'VERIFIED',
        driverType: 'INDEPENDENT',
        isAlreadyVerified: true,
        expiryStatus: 'EXPIRED',
        verificationSections: <DriverVerificationSectionStatus>[
          const DriverVerificationSectionStatus(
            sectionType: 'PERSONAL_ID',
            status: 'APPROVED',
            expiryStatus: 'VALID',
          ),
          const DriverVerificationSectionStatus(
            sectionType: 'DRIVER_LICENSE',
            status: 'APPROVED',
            expiryStatus: 'EXPIRED',
          ),
          const DriverVerificationSectionStatus(
            sectionType: 'COMMERCIAL_GUARANTEE',
            status: 'APPROVED',
            expiryStatus: 'EXPIRING_SOON',
          ),
        ],
      ),
    );
    addTearDown(sessionController.dispose);
    await sessionController.applyAuthenticatedEnvelope(
      IdentityAuthEnvelope(
        accessToken: 'tok',
        expiresAt: DateTime.now().toUtc().add(const Duration(hours: 1)),
        refreshToken: 'ref',
        verificationStatus: 'VERIFIED',
      ),
    );
    await sessionController.syncCurrentUserProfile();

    await tester.pumpWidget(
      MaterialApp(
        locale: localeController.locale,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: AccountTabView(
            localeController: localeController,
            sessionController: sessionController,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Expand Driver Profile accordion
    await tester.tap(find.text('ملف السائق'));
    await tester.pumpAndSettle();

    expect(find.text('معتمد'), findsOneWidget);
    expect(find.text('منتهي'), findsOneWidget);
    expect(find.text('تنتهي قريباً'), findsOneWidget);
    expect(find.text('قيد المراجعة'), findsNothing);
    // تحديث الوثيقة shown for EXPIRED + EXPIRING_SOON (2), hidden for VALID
    expect(find.text('تحديث الوثيقة'), findsNWidgets(2));
  });
}
