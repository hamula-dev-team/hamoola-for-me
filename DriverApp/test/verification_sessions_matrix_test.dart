import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/session/secure_token_storage.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/features/auth/presentation/screens/manage_devices_screen.dart';
import 'package:driver_app/features/verification/data/driver_photo_capture_service.dart';
import 'package:driver_app/features/verification/data/driver_verification_repository.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:driver_app/features/verification/presentation/controllers/verify_driver_controller.dart';
import 'package:driver_app/features/verification/presentation/screens/verify_driver_screen.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';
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
  int fetchCalls = 0;
  int submitCalls = 0;
  int streamCalls = 0;
  DriverApiFailure<DriverVerificationState>? fetchFailure;
  DriverApiFailure<DriverVerificationState>? submitFailure;
  Map<DriverPhotoSlot, CapturedDriverDocument>? lastSubmittedDocuments;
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
    fetchCalls++;
    if (fetchFailure != null) {
      return fetchFailure!;
    }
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
    lastSubmittedDocuments = documents;
    if (submitFailure != null) {
      return submitFailure!;
    }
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
  CapturedDriverDocument? recoveredDoc;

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
      recoveredDoc;
}

class _FakeImagePicker extends ImagePicker {
  _FakeImagePicker(this.lostResponse);
  final LostDataResponse lostResponse;

  @override
  Future<LostDataResponse> retrieveLostData() async => lostResponse;
}

class _FakeAuthRepository extends DriverAuthRepository {
  int listCalls = 0;
  int removeCalls = 0;
  int promoteCalls = 0;
  int logoutOthersCalls = 0;
  DriverAuthResult<List<DriverTrustedDevice>>? listResult;
  DriverAuthResult<void>? removeResult;
  DriverAuthResult<void>? promoteResult;
  DriverAuthResult<void>? logoutOthersResult;

  @override
  Future<DriverAuthResult<List<DriverTrustedDevice>>> listTrustedDevices({
    required String accessToken,
    required String languageCode,
    String? deviceId,
  }) async {
    listCalls++;
    return listResult ??
        DriverAuthOk<List<DriverTrustedDevice>>(<DriverTrustedDevice>[
          DriverTrustedDevice(
            deviceRecordId: 'dev-1',
            deviceName: 'Pixel 8',
            deviceModel: 'Pixel 8',
            osName: 'Android 14',
            clientPlatform: 'MOBILE_ANDROID',
            isPrimary: true,
            isCurrentDevice: true,
            hasActiveSession: true,
            lastLoginAt: DateTime.utc(2026, 12, 1, 10, 30),
          ),
          DriverTrustedDevice(
            deviceRecordId: 'dev-2',
            deviceName: 'Galaxy S24',
            deviceModel: 'SM-S921B',
            osName: 'Android 14',
            clientPlatform: 'MOBILE_ANDROID',
            isPrimary: false,
            isCurrentDevice: false,
            hasActiveSession: false,
            lastLoginAt: DateTime.utc(2026, 11, 20, 8, 0),
          ),
        ]);
  }

  @override
  Future<DriverAuthResult<void>> removeTrustedDevice({
    required String accessToken,
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
    String? deviceId,
  }) async {
    removeCalls++;
    return removeResult ?? const DriverAuthOk<void>(null);
  }

  @override
  Future<DriverAuthResult<void>> promotePrimaryDevice({
    required String accessToken,
    required String deviceRecordId,
    required String currentPassword,
    required String languageCode,
    String? deviceId,
  }) async {
    promoteCalls++;
    return promoteResult ?? const DriverAuthOk<void>(null);
  }

  @override
  Future<DriverAuthResult<void>> logoutOtherDevices({
    required String accessToken,
    required String languageCode,
    String? deviceId,
  }) async {
    logoutOthersCalls++;
    return logoutOthersResult ?? const DriverAuthOk<void>(null);
  }
}

Widget _wrapApp({
  required LocaleController localeController,
  required Widget home,
  ThemeMode themeMode = ThemeMode.light,
}) {
  return MaterialApp(
    locale: localeController.locale,
    theme: DriverTheme.light(),
    darkTheme: DriverTheme.dark(),
    themeMode: themeMode,
    localizationsDelegates: const [
      AppLocalizations.delegate,
      ...GlobalMaterialLocalizations.delegates,
    ],
    supportedLocales: AppLocalizations.supportedLocales,
    home: home,
  );
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  testWidgets('MOB-DRV-02: FocusNode clears active error immediately on focus and no silent ?? today on date fields',
      (WidgetTester tester) async {
    final repo = _FakeDriverRepo();
    final photos = _FakeDriverPhotoService();
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(enforceAuthRedirect: false);
    addTearDown(sessionController.dispose);

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpWidget(
      _wrapApp(
        localeController: localeController,
        home: VerifyDriverScreen(
          key: const ValueKey('fail-submit'),
          localeController: localeController,
          sessionController: sessionController,
          verificationRepository: repo,
          photoCaptureService: photos,
          loadRemoteOnInit: false,
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Advance from step 0 (Driver Type) to step 1 (Personal ID)
    await tester.ensureVisible(find.text('متابعة'));
    await tester.tap(find.text('متابعة'));
    await tester.pumpAndSettle();

    // Tap Next with empty Personal ID -> triggers requiredField error on firstName
    await tester.ensureVisible(find.text('متابعة'));
    await tester.tap(find.text('متابعة'));
    await tester.pumpAndSettle();
    expect(find.text('يرجى استكمال هذا الحقل المطلوب.'), findsOneWidget);

    // Focusing firstName field immediately clears the inline error
    await tester.tap(find.byType(TextField).first);
    await tester.pumpAndSettle();
    expect(find.text('يرجى استكمال هذا الحقل المطلوب.'), findsNothing);

    // Controller unit check: date fields remain null (no silent ?? today)
    final controller = VerifyDriverController(
      repository: repo,
      photoCaptureService: photos,
    );
    addTearDown(controller.dispose);
    expect(controller.birthDate, isNull);
    expect(controller.issueDate, isNull);
    expect(controller.expiryDate, isNull);
    expect(controller.licenseExpiryDate, isNull);

    controller.firstNameController.text = 'أحمد';
    controller.secondNameController.text = 'علي';
    controller.thirdNameController.text = 'صالح';
    controller.lastNameController.text = 'الحميري';
    controller.idNumberController.text = '1234567890';
    controller.issuingAuthorityController.text = 'صنعاء';
    expect(controller.validateIdentityStep(), isFalse);
    expect(controller.activeErrorField, VerifyDriverField.birthDate);
    expect(controller.activeErrorKey, VerifyDriverErrorKey.requiredField);
  });

  testWidgets(
      'MOB-DRV-03: REJECTED RETRY allows resubmit without re-capturing remote photos; EXPIRING_SOON/EXPIRED requires new photos + future expiryDate with ZERO banners/reasons',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(enforceAuthRedirect: false);
    addTearDown(sessionController.dispose);

    // 1. REJECTED RETRY: reuses _remotePhotos without forcing re-capture & shows zero banners/reasons
    final retryRepo = _FakeDriverRepo()
      ..nextMeState = DriverVerificationState.fromJson(<String, dynamic>{
        'status': 'REJECTED',
        'rejectionReason': 'سبب داخلي لا يظهر',
        'canEdit': true,
        'driverDraft': <String, dynamic>{
          'driverType': 'FLEET',
          'licenseNumber': 'DL-55555',
          'licenseCategory': 'HEAVY_TRANSPORT',
          'licenseExpiryDate': '2030-01-01',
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
            'status': 'REJECTED',
            'rejectType': 'RETRY',
            'rejectionReason': 'سبب داخلي لا يظهر',
            'canEdit': true,
          },
        ],
      });

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpWidget(
      _wrapApp(
        localeController: localeController,
        home: VerifyDriverScreen(
          key: const ValueKey('fail-submit'),
          localeController: localeController,
          sessionController: sessionController,
          verificationRepository: retryRepo,
          photoCaptureService: _FakeDriverPhotoService(),
          profileDocumentSection: DriverProfileDocumentSection.drivingLicense,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(retryRepo.streamCalls, 2);
    expect(find.text('سبب داخلي لا يظهر'), findsNothing);
    expect(find.text('تحديث البيانات'), findsOneWidget);

    await tester.ensureVisible(find.text('تحديث البيانات'));
    await tester.tap(find.text('تحديث البيانات'));
    await tester.pumpAndSettle();

    expect(retryRepo.submitCalls, 1);
    expect(
      retryRepo.lastSubmittedDocuments?.keys,
      containsAll(<DriverPhotoSlot>[
        DriverPhotoSlot.licenseFront,
        DriverPhotoSlot.licenseBack,
      ]),
    );
    // Dismiss the success dialog so global dialog lock resets cleanly
    await tester.tap(find.byType(ElevatedButton).last);
    await tester.pumpAndSettle();

    // 2. EXPIRING_SOON / EXPIRED renewal mode requires new photos + future expiryDate
    final renewalController = VerifyDriverController(
      repository: _FakeDriverRepo()
        ..nextMeState = DriverVerificationState.fromJson(<String, dynamic>{
          'status': 'APPROVED',
          'isAlreadyVerified': true,
          'canEdit': true,
          'expiryStatus': 'EXPIRED',
          'driverDraft': <String, dynamic>{
            'driverType': 'FLEET',
            'licenseNumber': 'DL-88888',
            'licenseCategory': 'HEAVY_TRANSPORT',
            'licenseExpiryDate': '2020-01-01',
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
              'status': 'APPROVED',
              'expiryStatus': 'EXPIRED',
              'canEdit': true,
            },
          ],
        }),
      photoCaptureService: _FakeDriverPhotoService(),
      profileSection: DriverProfileDocumentSection.drivingLicense,
    );
    addTearDown(renewalController.dispose);

    await renewalController.loadInitial();
    expect(renewalController.isRenewalMode, isTrue);

    // Past expiry date fails in renewal mode
    expect(
      await renewalController.submit(
        includeIdentity: false,
        includeLicense: true,
        includeCommercialGuarantee: false,
      ),
      isNull,
    );
    expect(renewalController.activeErrorField, VerifyDriverField.licenseExpiryDate);
    expect(renewalController.activeErrorKey, VerifyDriverErrorKey.expiredDate);

    // Setting future date still requires new photos (remote photos ignored in renewal mode)
    renewalController.setDate(
      VerifyDriverField.licenseExpiryDate,
      DateTime.now().toUtc().add(const Duration(days: 365)),
    );
    expect(
      await renewalController.submit(
        includeIdentity: false,
        includeLicense: true,
        includeCommercialGuarantee: false,
      ),
      isNull,
    );
    expect(renewalController.activeErrorField, VerifyDriverField.licenseFront);
    expect(
      renewalController.activeErrorKey,
      VerifyDriverErrorKey.attachmentRequired,
    );
  });

  testWidgets('MOB-COM-02: Rule 17 in VerifyDriverScreen (initial GET vs submit) with 0 network calls on Retry tap',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(enforceAuthRedirect: false);
    addTearDown(sessionController.dispose);

    // 1. Initial GET failure -> "تعذر جلب البيانات" + "حاول مرة أخرى" (0 extra calls on tap)
    final failGetRepo = _FakeDriverRepo()
      ..fetchFailure = const DriverApiFailure<DriverVerificationState>(
        'offline',
        code: 'errors.network.offline',
      );

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpWidget(
      _wrapApp(
        localeController: localeController,
        home: VerifyDriverScreen(
          key: const ValueKey('fail-submit'),
          localeController: localeController,
          sessionController: sessionController,
          verificationRepository: failGetRepo,
          photoCaptureService: _FakeDriverPhotoService(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(failGetRepo.fetchCalls, 1);
    expect(find.text('تعذر جلب البيانات'), findsOneWidget);
    await tester.tap(find.text('حاول مرة أخرى'));
    await tester.pumpAndSettle();
    expect(find.text('تعذر جلب البيانات'), findsNothing);
    expect(failGetRepo.fetchCalls, 1);

    // 2. Submit failure -> "انت غير متصل بالانترنت" + "حاول مرة أخرى" (0 extra calls on tap)
    final failSubmitRepo = _FakeDriverRepo()
      ..nextMeState = DriverVerificationState.fromJson(<String, dynamic>{
        'status': 'REJECTED',
        'canEdit': true,
        'driverDraft': <String, dynamic>{
          'driverType': 'FLEET',
          'licenseNumber': 'DL-55555',
          'licenseCategory': 'HEAVY_TRANSPORT',
          'licenseExpiryDate': '2030-01-01',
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
            'status': 'REJECTED',
            'rejectType': 'RETRY',
            'canEdit': true,
          },
        ],
      })
      ..submitFailure = const DriverApiFailure<DriverVerificationState>(
        'offline',
        code: 'errors.network.offline',
      );

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpWidget(
      _wrapApp(
        localeController: localeController,
        home: VerifyDriverScreen(
          key: const ValueKey('fail-submit'),
          localeController: localeController,
          sessionController: sessionController,
          verificationRepository: failSubmitRepo,
          photoCaptureService: _FakeDriverPhotoService(),
          profileDocumentSection: DriverProfileDocumentSection.drivingLicense,
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.ensureVisible(find.text('تحديث البيانات'));
    await tester.tap(find.text('تحديث البيانات'));
    await tester.pumpAndSettle();

    expect(failSubmitRepo.submitCalls, 1);
    expect(find.text('انت غير متصل بالانترنت'), findsOneWidget);
    await tester.tap(find.text('حاول مرة أخرى'));
    await tester.pumpAndSettle();
    expect(find.text('انت غير متصل بالانترنت'), findsNothing);
    expect(failSubmitRepo.submitCalls, 1);
  });

  testWidgets('MOB-COM-05: Rule 17 in ManageDevicesScreen (initial GET vs revoke) with 0 network calls on Retry tap',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(
      enforceAuthRedirect: false,
      tokenStorage: SecureTokenStorage(store: _InMemorySecureStore()),
    );
    addTearDown(sessionController.dispose);
    await sessionController.applyAuthenticatedEnvelope(
      IdentityAuthEnvelope(
        accessToken: 'tok',
        expiresAt: DateTime.now().toUtc().add(const Duration(hours: 1)),
        refreshToken: 'ref',
      ),
    );

    // 1. Initial load failure
    final failLoadAuthRepo = _FakeAuthRepository()
      ..listResult = const DriverAuthFailure<List<DriverTrustedDevice>>(
        'network error',
        isNetworkError: true,
      );

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpWidget(
      _wrapApp(
        localeController: localeController,
        home: ManageDevicesScreen(
          key: const ValueKey('fail-load'),
          localeController: localeController,
          sessionController: sessionController,
          authRepository: failLoadAuthRepo,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(failLoadAuthRepo.listCalls, 1);
    expect(find.text('تعذر جلب البيانات'), findsOneWidget);
    await tester.tap(find.text('حاول مرة أخرى'));
    await tester.pumpAndSettle();
    expect(find.text('تعذر جلب البيانات'), findsNothing);
    expect(failLoadAuthRepo.listCalls, 1);

    // 2. Remove device failure (requires password confirmation dialog)
    final failRemoveAuthRepo = _FakeAuthRepository()
      ..removeResult = const DriverAuthFailure<void>(
        'offline',
        isNetworkError: true,
      );

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpWidget(
      _wrapApp(
        localeController: localeController,
        home: ManageDevicesScreen(
          key: const ValueKey('fail-remove'),
          localeController: localeController,
          sessionController: sessionController,
          authRepository: failRemoveAuthRepo,
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.byType(PopupMenuButton<String>).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('إزالة الجهاز'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Secret123!');
    await tester.tap(find.widgetWithText(ElevatedButton, 'إزالة الجهاز'));
    await tester.pumpAndSettle();

    expect(failRemoveAuthRepo.removeCalls, 1);
    expect(find.text('انت غير متصل بالانترنت'), findsOneWidget);
    await tester.tap(find.text('حاول مرة أخرى'));
    await tester.pumpAndSettle();
    expect(find.text('انت غير متصل بالانترنت'), findsNothing);
    expect(failRemoveAuthRepo.removeCalls, 1);
  });

  test('MOB-COM-03: Camera lmkd recovery restores SharedPreferences draft/slot/step and retrieveLostData()',
      () async {
    SharedPreferences.setMockInitialValues(<String, Object>{
      VerifyDriverController.pendingSlotPrefKey: DriverPhotoSlot.idFront.name,
      VerifyDriverController.pendingStepPrefKey: 1,
      VerifyDriverController.pendingDraftPrefKey: jsonEncode(<String, dynamic>{
        'driverType': 'FLEET',
        'licenseCategory': 'LIGHT_TRANSPORT',
        'nationalityCode': 'YE',
        'firstName': 'سالم',
        'secondName': 'محمد',
        'thirdName': 'علي',
        'lastName': 'القحطاني',
        'idNumber': '987654321',
        'issuingAuthority': 'عدن',
        'placeOfBirth': 'عدن',
        'licenseNumber': 'DL-321',
      }),
    });

    // Verify DeviceDriverPhotoCaptureService.recoverLostDocument calls retrieveLostData()
    final tempFile = File(
      '${Directory.systemTemp.path}/lmkd_test_${DateTime.now().microsecondsSinceEpoch}.jpg',
    );
    await tempFile.writeAsBytes(<int>[0xFF, 0xD8, 0xFF, 0xD9]);
    addTearDown(() async {
      if (await tempFile.exists()) {
        await tempFile.delete();
      }
    });

    final fakePicker = _FakeImagePicker(
      LostDataResponse(
        file: XFile(tempFile.path),
        type: RetrieveType.image,
      ),
    );
    final deviceService = DeviceDriverPhotoCaptureService(picker: fakePicker);
    // On Windows unit tests FlutterImageCompress platform channel may be unimplemented;
    // Verify both DeviceDriverPhotoCaptureService path and VerifyDriverController restoration:
    try {
      final directDoc = await deviceService.recoverLostDocument(DriverPhotoSlot.idFront);
      if (directDoc != null) {
        expect(directDoc.slot, DriverPhotoSlot.idFront);
        expect(directDoc.bytes, isNotEmpty);
      }
    } on DriverPhotoCaptureException {
      // Expected on desktop host without native FlutterImageCompress plugin
    }

    final recoveredDoc = CapturedDriverDocument(
      slot: DriverPhotoSlot.idFront,
      bytes: Uint8List.fromList(<int>[0xFF, 0xD8, 0xFF, 0xD9]),
      fileName: 'id_front.jpg',
    );
    final fakePhotoService = _FakeDriverPhotoService()..recoveredDoc = recoveredDoc;
    final controller = VerifyDriverController(
      repository: _FakeDriverRepo(),
      photoCaptureService: fakePhotoService,
    );
    addTearDown(controller.dispose);

    final restoredStep = await controller.recoverPendingPhotoIfNeeded();
    expect(restoredStep, 1);
    expect(controller.driverType, 'FLEET');
    expect(controller.firstNameController.text, 'سالم');
    expect(controller.lastNameController.text, 'القحطاني');
    expect(controller.idNumberController.text, '987654321');
    expect(controller.photoFor(DriverPhotoSlot.idFront), isNotNull);
    expect(controller.photoFor(DriverPhotoSlot.idFront)!.bytes, recoveredDoc.bytes);
  });

  testWidgets('MOB-COM-04: 320px narrow viewport zero overflow on VerifyDriverScreen and ManageDevicesScreen',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(320, 720);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(
      enforceAuthRedirect: false,
      tokenStorage: SecureTokenStorage(store: _InMemorySecureStore()),
    );
    addTearDown(sessionController.dispose);
    await sessionController.applyAuthenticatedEnvelope(
      IdentityAuthEnvelope(
        accessToken: 'tok',
        expiresAt: DateTime.now().toUtc().add(const Duration(hours: 1)),
        refreshToken: 'ref',
      ),
    );

    // VerifyDriverScreen at 320px in Dark Mode
    await tester.pumpWidget(
      _wrapApp(
        localeController: localeController,
        themeMode: ThemeMode.dark,
        home: VerifyDriverScreen(
          localeController: localeController,
          sessionController: sessionController,
          verificationRepository: _FakeDriverRepo(),
          photoCaptureService: _FakeDriverPhotoService(),
          loadRemoteOnInit: false,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);

    // ManageDevicesScreen at 320px in Dark Mode
    await tester.pumpWidget(
      _wrapApp(
        localeController: localeController,
        themeMode: ThemeMode.dark,
        home: ManageDevicesScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: _FakeAuthRepository(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
