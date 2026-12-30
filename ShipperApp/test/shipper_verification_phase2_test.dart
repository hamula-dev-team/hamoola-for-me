import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/home/presentation/widgets/account_verification_banner.dart';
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

class _FakeCompanyRepo implements VerificationRepository {
  int submitCalls = 0;
  int docFetchCalls = 0;
  PersonalIdVerificationState personalIdState =
      const PersonalIdVerificationState(status: 'APPROVED');
  CompanyVerificationState companyState =
      const CompanyVerificationState(status: 'NOT_SUBMITTED');

  // Minimal 1x1 transparent PNG bytes.
  static final Uint8List validPng = Uint8List.fromList(<int>[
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

  @override
  Future<ApiResult<List<NationalityCatalogItem>>> fetchNationalities({
    required String languageCode,
  }) async => const Ok(<NationalityCatalogItem>[
    NationalityCatalogItem(code: 'YE', nameAr: 'اليمن', nameEn: 'Yemen'),
  ]);

  @override
  Future<ApiResult<PersonalIdVerificationState>> fetchMyPersonalIdVerification({
    required String languageCode,
  }) async => Ok(personalIdState);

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
  }) async => Ok(personalIdState);

  @override
  Future<ApiResult<CompanyVerificationState>> fetchMyCompanyVerification({
    required String languageCode,
  }) async => Ok(companyState);

  @override
  Future<ApiResult<CompanyVerificationState>> submitCompanyVerification({
    required String enterpriseName,
    required String commercialRegistrationNumber,
    required String crExpiryDate,
    required Map<CompanyPhotoSlot, CapturedCompanyDocument> documents,
    required String languageCode,
  }) async {
    submitCalls++;
    return Ok(
      CompanyVerificationState(
        requestId: 'cmp-1',
        status: 'SUBMITTED',
        attemptNumber: 1,
        isLockedForReview: true,
        canEdit: false,
        draft: CompanyDraft(
          enterpriseName: enterpriseName,
          commercialRegistrationNumber: commercialRegistrationNumber,
          crExpiryDate: DateTime.tryParse(crExpiryDate),
        ),
      ),
    );
  }

  @override
  Future<ApiResult<Uint8List>> fetchDocumentBytes({
    required String attachmentIdOrUrl,
  }) async {
    docFetchCalls++;
    return Ok(validPng);
  }
}

class _FakeCapture implements IdentityPhotoCaptureService {
  @override
  Future<CapturedIdentityPhoto?> capturePhoto({
    required IdentityPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async => null;

  @override
  Future<CapturedCompanyDocument?> captureCompanyPhoto({
    required CompanyPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async => CapturedCompanyDocument(
    slot: slot,
    bytes: Uint8List.fromList(<int>[1, 2, 3]),
    fileName: '${slot.formFieldName}.jpg',
  );

  @override
  Future<CapturedIdentityPhoto?> recoverLostPhoto(
    IdentityPhotoSlot slot,
  ) async => null;

  @override
  Future<CapturedCompanyDocument?> recoverLostCompanyPhoto(
    CompanyPhotoSlot slot,
  ) async => null;
}

Widget _wrapWithApp(Widget child) {
  return MaterialApp(
    locale: const Locale('ar'),
    localizationsDelegates: const [
      AppLocalizations.delegate,
      ...GlobalMaterialLocalizations.delegates,
    ],
    supportedLocales: AppLocalizations.supportedLocales,
    home: child,
  );
}

void main() {
  test('UpgradeBusinessController enforces Rule 09 sequential validation and locks on SUBMITTED', () async {
    final repo = _FakeCompanyRepo();
    final ctrl = UpgradeBusinessController(
      repository: repo,
      photoCaptureService: _FakeCapture(),
    );

    expect(await ctrl.submit(languageCode: 'ar'), isNull);
    expect(ctrl.activeErrorField, UpgradeBusinessField.enterpriseName);
    ctrl.clearErrorIfField(UpgradeBusinessField.enterpriseName);
    expect(ctrl.activeErrorField, isNull);

    ctrl.enterpriseController.text = 'شركة الحميري';
    ctrl.crNumberController.text = 'CR-12345';
    ctrl.setCrExpiryDate(DateTime.now().toUtc().add(const Duration(days: 365)));
    await ctrl.attachPhoto(
      slot: CompanyPhotoSlot.crFront,
      source: PhotoCaptureSource.gallery,
    );
    await ctrl.attachPhoto(
      slot: CompanyPhotoSlot.crBack,
      source: PhotoCaptureSource.gallery,
    );
    await ctrl.attachPhoto(
      slot: CompanyPhotoSlot.taxCard,
      source: PhotoCaptureSource.gallery,
    );

    final res = await ctrl.submit(languageCode: 'ar');
    expect(res, isA<Ok<CompanyVerificationState>>());
    expect(repo.submitCalls, 1);
    expect(ctrl.isLocked, isTrue);
    ctrl.dispose();
  });

  test('VerifyIdentityController locks on SUBMITTED, FINAL, VERIFIED+VALID, and unlocks on RETRY & EXPIRING_SOON', () {
    final ctrl = VerifyIdentityController();

    ctrl.hydrateFromVerificationState(
      const PersonalIdVerificationState(
        status: 'SUBMITTED',
        isLockedForReview: true,
        canEdit: false,
      ),
    );
    expect(ctrl.isLocked, isTrue);
    expect(ctrl.showPhotosSection, isTrue);
    expect(ctrl.showSubmitButton, isFalse);

    ctrl.hydrateFromVerificationState(
      const PersonalIdVerificationState(
        status: 'REJECTED',
        canEdit: false,
        sections: [
          VerificationSectionStatus(
            sectionType: 'PERSONAL_ID',
            status: 'REJECTED',
            rejectType: 'FINAL',
            canEdit: false,
          ),
        ],
      ),
    );
    expect(ctrl.isLocked, isTrue);
    expect(ctrl.showPhotosSection, isTrue);
    expect(ctrl.showSubmitButton, isFalse);

    ctrl.hydrateFromVerificationState(
      const PersonalIdVerificationState(
        status: 'REJECTED',
        canEdit: true,
        documents: [
          VerificationDocumentSummary(
            id: 'att-1',
            documentType: 'ID_FRONT',
            mimeType: 'image/jpeg',
            fileSizeBytes: 100,
          ),
        ],
        sections: [
          VerificationSectionStatus(
            sectionType: 'PERSONAL_ID',
            status: 'REJECTED',
            rejectType: 'RETRY',
            canEdit: true,
          ),
        ],
      ),
    );
    expect(ctrl.isLocked, isFalse);
    expect(ctrl.hasPhotoFor(IdentityPhotoSlot.front), isTrue);
    expect(ctrl.showSubmitButton, isTrue);

    ctrl.hydrateFromVerificationState(
      const PersonalIdVerificationState(
        status: 'APPROVED',
        expiryStatus: 'VALID',
        canEdit: false,
      ),
    );
    expect(ctrl.isLocked, isTrue);
    expect(ctrl.showPhotosSection, isFalse);
    expect(ctrl.showSubmitButton, isFalse);

    ctrl.hydrateFromVerificationState(
      const PersonalIdVerificationState(
        status: 'APPROVED',
        expiryStatus: 'EXPIRING_SOON',
        canEdit: true,
      ),
    );
    expect(ctrl.isLocked, isFalse);
    expect(ctrl.isRenewalMode, isTrue);
    expect(ctrl.showPhotosSection, isTrue);
    expect(ctrl.hasPhotoFor(IdentityPhotoSlot.front), isFalse);
    ctrl.dispose();
  });

  testWidgets('VerifyIdentityScreen hides photos in VERIFIED+VALID and hides rejectionReason in REJECTED', (tester) async {
    final repo = _FakeCompanyRepo();
    final session = ShipperSessionController();
    final locale = LocaleController(initialLocale: const Locale('ar'));

    repo.personalIdState = PersonalIdVerificationState(
      requestId: 'pid-1',
      status: 'APPROVED',
      expiryStatus: 'VALID',
      canEdit: false,
      draft: PersonalIdDraft(
        firstName: 'أحمد',
        lastName: 'صالح',
        idNumber: '123456',
      ),
      documents: const [
        VerificationDocumentSummary(
          id: 'att-1',
          documentType: 'ID_FRONT',
          mimeType: 'image/png',
          fileSizeBytes: 67,
        ),
      ],
    );

    await tester.pumpWidget(
      _wrapWithApp(
        VerifyIdentityScreen(
          localeController: locale,
          sessionController: session,
          verificationRepository: repo,
          loadRemoteOnInit: true,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('صور البطاقة الشخصية'), findsNothing);
    expect(find.text('تحديث البيانات'), findsNothing);

    repo.personalIdState = const PersonalIdVerificationState(
      requestId: 'pid-2',
      status: 'REJECTED',
      rejectionReason: 'الصورة غير واضحة نهائياً',
      canEdit: true,
      sections: [
        VerificationSectionStatus(
          sectionType: 'PERSONAL_ID',
          status: 'REJECTED',
          rejectType: 'RETRY',
          rejectionReason: 'الصورة غير واضحة نهائياً',
        ),
      ],
      documents: [
        VerificationDocumentSummary(
          id: 'att-2',
          documentType: 'ID_FRONT',
          mimeType: 'image/png',
          fileSizeBytes: 67,
        ),
      ],
    );

    await tester.pumpWidget(
      _wrapWithApp(
        VerifyIdentityScreen(
          key: UniqueKey(),
          localeController: locale,
          sessionController: session,
          verificationRepository: repo,
          loadRemoteOnInit: true,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('الصورة غير واضحة نهائياً'), findsNothing);
    expect(find.text('صور البطاقة الشخصية'), findsOneWidget);
    expect(repo.docFetchCalls, greaterThan(0));
  });

  testWidgets('UpgradeBusinessScreen guards unverified PERSONAL_ID', (tester) async {
    final repo = _FakeCompanyRepo()
      ..companyState = const CompanyVerificationState(
        status: 'NOT_SUBMITTED',
        isPersonalIdVerified: false,
      );
    final session = ShipperSessionController();
    session.setAccountStatus(ShipperAccountStatus.unverified);
    final locale = LocaleController(initialLocale: const Locale('ar'));

    await tester.pumpWidget(
      _wrapWithApp(
        UpgradeBusinessScreen(
          localeController: locale,
          sessionController: session,
          verificationRepository: repo,
          loadRemoteOnInit: true,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(
      find.text('يمكنك الترقية إلى شاحن تجاري بعد اعتماد الهوية الوطنية.'),
      findsOneWidget,
    );
    expect(find.text('إرسال طلب الترقية'), findsNothing);
  });

  testWidgets('ProfileDocumentsScreen shows 4 concise badges and hides Update button on VALID/SUBMITTED/FINAL', (tester) async {
    final session = ShipperSessionController();
    session.setAccountStatus(ShipperAccountStatus.active);
    session.setVerificationSections(const [
      VerificationSectionStatus(
        sectionType: 'PERSONAL_ID',
        status: 'APPROVED',
        expiryStatus: 'VALID',
      ),
    ]);

    await tester.pumpWidget(
      _wrapWithApp(ProfileDocumentsScreen(sessionController: session)),
    );
    await tester.pumpAndSettle();

    expect(find.text('معتمد'), findsOneWidget);
    expect(find.text('تحديث الوثيقة'), findsNothing);
    expect(find.text('الترقية إلى شاحن تجاري'), findsOneWidget);

    session.setVerificationSections(const [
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
    expect(find.text('تحديث الوثيقة'), findsNWidgets(2));
  });

  testWidgets('ShipperApprovalToastTrigger shows one-time expiry toast for EXPIRING_SOON', (tester) async {
    SharedPreferences.setMockInitialValues(<String, Object>{
      'hamoola_shipper_approval_toast_shown_+967771234567': true,
    });
    await tester.pumpWidget(
      _wrapWithApp(
        const Scaffold(
          body: ShipperApprovalToastTrigger(
            isActive: true,
            accountStatus: ShipperAccountStatus.active,
            accountKey: '+967771234567',
            message: 'أهلاً، تم توثيق حسابك بنجاح',
            sections: [
              VerificationSectionStatus(
                sectionType: 'PERSONAL_ID',
                status: 'APPROVED',
                expiryStatus: 'EXPIRING_SOON',
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    expect(
      find.text('تنتهي صلاحية إحدى وثائقك قريباً — يرجى التحديث'),
      findsOneWidget,
    );

    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
  });

  testWidgets('AccountVerificationBanner hides rejected reason and hides on active', (tester) async {
    await tester.pumpWidget(
      _wrapWithApp(
        Scaffold(
          body: Column(
            children: [
              AccountVerificationBanner(
                status: ShipperAccountStatus.rejected,
                rejectionReason: 'البطاقة منتهية',
                onVerifyTap: () {},
              ),
              AccountVerificationBanner(
                status: ShipperAccountStatus.active,
                onVerifyTap: () {},
              ),
            ],
          ),
        ),
      ),
    );
    expect(find.text('البطاقة منتهية'), findsNothing);
  });
}
