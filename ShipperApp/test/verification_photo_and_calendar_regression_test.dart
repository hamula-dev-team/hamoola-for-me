import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/verification/data/identity_photo_capture_service.dart';
import 'package:shipper_app/features/verification/data/verification_repository.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';
import 'package:shipper_app/features/verification/presentation/controllers/upgrade_business_controller.dart';
import 'package:shipper_app/features/verification/presentation/controllers/verify_identity_controller.dart';
import 'package:shipper_app/features/verification/presentation/screens/upgrade_business_screen.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';

class _FakeVerificationRepository implements VerificationRepository {
  @override
  Future<ApiResult<Uint8List>> fetchDocumentBytes({
    required String attachmentIdOrUrl,
  }) async =>
      Failure<Uint8List>('not_found', code: 'http.404');

  @override
  Future<ApiResult<CompanyVerificationState>> fetchMyCompanyVerification({
    required String languageCode,
  }) async =>
      const Ok<CompanyVerificationState>(
        CompanyVerificationState(status: 'NOT_SUBMITTED'),
      );

  @override
  Future<ApiResult<PersonalIdVerificationState>> fetchMyPersonalIdVerification({
    required String languageCode,
  }) async =>
      const Ok<PersonalIdVerificationState>(
        PersonalIdVerificationState(status: 'NOT_SUBMITTED'),
      );

  @override
  Future<ApiResult<List<NationalityCatalogItem>>> fetchNationalities({
    required String languageCode,
  }) async =>
      const Ok<List<NationalityCatalogItem>>([]);

  @override
  Future<ApiResult<CompanyVerificationState>> submitCompanyVerification({
    required String enterpriseName,
    required String commercialRegistrationNumber,
    required String crExpiryDate,
    required Map<CompanyPhotoSlot, CapturedCompanyDocument> documents,
    required String languageCode,
  }) async =>
      const Ok<CompanyVerificationState>(
        CompanyVerificationState(status: 'SUBMITTED'),
      );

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
  }) async =>
      const Ok<PersonalIdVerificationState>(
        PersonalIdVerificationState(status: 'SUBMITTED'),
      );
}

class _FakePhotoCaptureService implements IdentityPhotoCaptureService {
  _FakePhotoCaptureService({this.lostCompanyPhoto, this.lostIdentityPhoto});

  final CapturedCompanyDocument? lostCompanyPhoto;
  final CapturedIdentityPhoto? lostIdentityPhoto;

  @override
  Future<CapturedCompanyDocument?> captureCompanyPhoto({
    required CompanyPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async {
    return CapturedCompanyDocument(
      slot: slot,
      bytes: Uint8List.fromList(<int>[1, 2, 3, slot.index + 10]),
      fileName: '${slot.formFieldName}.jpg',
    );
  }

  @override
  Future<CapturedIdentityPhoto?> capturePhoto({
    required IdentityPhotoSlot slot,
    required PhotoCaptureSource source,
  }) async {
    return CapturedIdentityPhoto(
      slot: slot,
      bytes: Uint8List.fromList(<int>[4, 5, 6, slot.index + 20]),
      fileName: '${slot.formFieldName}.jpg',
    );
  }

  @override
  Future<CapturedCompanyDocument?> recoverLostCompanyPhoto(
    CompanyPhotoSlot slot,
  ) async {
    if (lostCompanyPhoto?.slot == slot) return lostCompanyPhoto;
    return null;
  }

  @override
  Future<CapturedIdentityPhoto?> recoverLostPhoto(
    IdentityPhotoSlot slot,
  ) async {
    if (lostIdentityPhoto?.slot == slot) return lostIdentityPhoto;
    return null;
  }
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  testWidgets('UpgradeBusinessScreen calendar suffixIcon stays compact (20x20)', (
    tester,
  ) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = ShipperSessionController(
      languageCodeProvider: () => 'ar',
    );
    sessionController.setAccountStatus(ShipperAccountStatus.active);

    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        localizationsDelegates: [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        theme: ShipperTheme.light(),
        home: UpgradeBusinessScreen(
          localeController: localeController,
          sessionController: sessionController,
          verificationRepository: _FakeVerificationRepository(),
          photoCaptureService: _FakePhotoCaptureService(),
          loadRemoteOnInit: false,
        ),
      ),
    );
    await tester.pumpAndSettle();

    final calendarFinder = find.byWidgetPredicate(
      (w) => w is AppIcon && w.name == AppIconName.calendar,
    );
    expect(calendarFinder, findsOneWidget);
    final size = tester.getSize(calendarFinder);
    expect(size.width, 20.0);
    expect(size.height, 20.0);

    sessionController.dispose();
    localeController.dispose();
  });

  test(
    'UpgradeBusinessController preserves previously picked photos across low-RAM recovery',
    () async {
      final repo = _FakeVerificationRepository();
      final service = _FakePhotoCaptureService(
        lostCompanyPhoto: CapturedCompanyDocument(
          slot: CompanyPhotoSlot.crBack,
          bytes: Uint8List.fromList(<int>[9, 9, 9]),
          fileName: 'crBack.jpg',
        ),
      );
      final controller1 = UpgradeBusinessController(
        repository: repo,
        photoCaptureService: service,
      );

      await controller1.attachPhoto(
        slot: CompanyPhotoSlot.crFront,
        source: PhotoCaptureSource.gallery,
      );
      expect(controller1.hasPhotoFor(CompanyPhotoSlot.crFront), isTrue);

      // Simulate Android killing the activity while picking crBack.
      await controller1.savePendingCameraContext(CompanyPhotoSlot.crBack);
      final prefs = await SharedPreferences.getInstance();
      final savedPathsJson = prefs.getString(
        UpgradeBusinessController.pendingPhotoPathsPrefKey,
      );
      expect(savedPathsJson, isNotNull);
      final savedPaths = jsonDecode(savedPathsJson!) as Map<String, dynamic>;
      final crFrontTempPath = savedPaths[CompanyPhotoSlot.crFront.name] as String;
      expect(File(crFrontTempPath).existsSync(), isTrue);
      controller1.dispose();

      final controller2 = UpgradeBusinessController(
        repository: repo,
        photoCaptureService: service,
      );
      final recovered = await controller2.recoverPendingPhotoIfNeeded();
      expect(recovered, isTrue);

      expect(controller2.hasPhotoFor(CompanyPhotoSlot.crFront), isTrue);
      expect(controller2.hasPhotoFor(CompanyPhotoSlot.crBack), isTrue);

      await controller2.attachPhoto(
        slot: CompanyPhotoSlot.taxCard,
        source: PhotoCaptureSource.camera,
      );
      expect(controller2.hasPhotoFor(CompanyPhotoSlot.crFront), isTrue);
      expect(controller2.hasPhotoFor(CompanyPhotoSlot.crBack), isTrue);
      expect(controller2.hasPhotoFor(CompanyPhotoSlot.taxCard), isTrue);
      controller2.dispose();
    },
  );

  test(
    'VerifyIdentityController preserves previously picked photos across low-RAM recovery',
    () async {
      final service = _FakePhotoCaptureService(
        lostIdentityPhoto: CapturedIdentityPhoto(
          slot: IdentityPhotoSlot.back,
          bytes: Uint8List.fromList(<int>[7, 7, 7]),
          fileName: 'idBack.jpg',
        ),
      );
      final controller1 = VerifyIdentityController();
      final frontPhoto = (await service.capturePhoto(
        slot: IdentityPhotoSlot.front,
        source: PhotoCaptureSource.camera,
      ))!;
      controller1.setCapturedPhoto(VerifyIdentityField.frontPhoto, frontPhoto);

      await controller1.savePendingCameraContext(IdentityPhotoSlot.back);
      final prefs = await SharedPreferences.getInstance();
      final savedPathsJson = prefs.getString(
        VerifyIdentityController.pendingPhotoPathsPrefKey,
      );
      expect(savedPathsJson, isNotNull);
      final savedPaths = jsonDecode(savedPathsJson!) as Map<String, dynamic>;
      final frontTempPath = savedPaths[IdentityPhotoSlot.front.name] as String;
      expect(File(frontTempPath).existsSync(), isTrue);
      controller1.dispose();

      final controller2 = VerifyIdentityController();
      final recovered = await controller2.recoverPendingPhotoIfNeeded(service);
      expect(recovered, isTrue);

      expect(controller2.frontPhotoAttached, isTrue);
      expect(controller2.backPhotoAttached, isTrue);

      final selfiePhoto = (await service.capturePhoto(
        slot: IdentityPhotoSlot.selfie,
        source: PhotoCaptureSource.gallery,
      ))!;
      controller2.setCapturedPhoto(
        VerifyIdentityField.selfiePhoto,
        selfiePhoto,
      );
      expect(controller2.frontPhotoAttached, isTrue);
      expect(controller2.backPhotoAttached, isTrue);
      expect(controller2.selfiePhotoAttached, isTrue);
      controller2.dispose();
    },
  );
}
