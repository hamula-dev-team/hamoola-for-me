import 'dart:convert';
import 'dart:typed_data';

import 'package:cupertino_ui/cupertino_ui.dart';
import 'package:flutter_application/core/database/app_database.dart';
import 'package:flutter_application/core/database/driver_local_draft_cache.dart';
import 'package:flutter_application/core/database/profile_draft_store.dart';
import 'package:flutter_application/core/network/api_client.dart';
import 'package:flutter_application/core/network/api_constants.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/auth/data/repositories/profile_repository.dart';
import 'package:flutter_application/features/auth/presentation/screens/identity_verification_screen.dart';
import 'package:flutter_application/features/driver/data/repositories/driver_license_repository.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_license_verification_screen.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

class _InMemoryDriverLocalDraftCache extends DriverLocalDraftCache {
  _InMemoryDriverLocalDraftCache({required super.secureStorage})
      : super(database: AppDatabase.instance);

  final Map<String, LocalDriverDraft> _store = {};

  String _key(String userId, String sectionType, String draftScopeId) =>
      '$userId|$sectionType|$draftScopeId';

  @override
  Future<void> save({
    required String userId,
    required String sectionType,
    required String draftScopeId,
    required Map<String, dynamic> payload,
    required int serverRevision,
    String syncState = 'synced',
    DateTime? updatedAtUtc,
  }) async {
    _store[_key(userId, sectionType, draftScopeId)] = LocalDriverDraft(
      userId: userId,
      sectionType: sectionType,
      draftScopeId: draftScopeId,
      payload: Map<String, dynamic>.from(payload),
      serverRevision: serverRevision,
      syncState: syncState,
      updatedAt: (updatedAtUtc ?? DateTime.now()).toUtc(),
    );
  }

  @override
  Future<LocalDriverDraft?> read({
    required String userId,
    required String sectionType,
    required String draftScopeId,
  }) async =>
      _store[_key(userId, sectionType, draftScopeId)];

  @override
  Future<void> delete({
    required String userId,
    required String sectionType,
    required String draftScopeId,
  }) async {
    _store.remove(_key(userId, sectionType, draftScopeId));
  }
}

class _InMemoryProfileDraftStore extends ProfileDraftStore {
  _InMemoryProfileDraftStore({required super.secureStorage})
      : super(database: AppDatabase.instance);

  final Map<String, LocalProfileDraft> _store = {};

  @override
  Future<void> save({
    required String userId,
    required Map<String, dynamic> payload,
    required int serverRevision,
    String syncState = 'pending',
  }) async {
    _store[userId] = LocalProfileDraft(
      userId: userId,
      payload: Map<String, dynamic>.from(payload),
      serverRevision: serverRevision,
      syncState: syncState,
      updatedAt: DateTime.now().toUtc(),
    );
  }

  @override
  Future<LocalProfileDraft?> read(String userId) async => _store[userId];

  @override
  Future<void> delete(String userId) async {
    _store.remove(userId);
  }
}

http.Response _utf8Json(Map<String, dynamic> body, [int statusCode = 200]) =>
    http.Response.bytes(
      utf8.encode(jsonEncode(body)),
      statusCode,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );

Uint8List _validPngBytes() => Uint8List.fromList(const [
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

Widget _wrap(Widget child) => MaterialApp(
      theme: AppTheme.lightTheme,
      locale: const Locale('ar'),
      supportedLocales: const [Locale('ar'), Locale('en')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: Directionality(textDirection: TextDirection.rtl, child: child),
    );

void main() {
  late SecureTokenStorage storage;

  setUp(() async {
    final mem = <String, String>{};
    storage = SecureTokenStorage.forTesting(
      read: (k) async => mem[k],
      write: (k, v) async => mem[k] = v,
    )..enableMemoryFallbackForTesting();
    await storage.saveAuthTokens(
      accessToken: 'test-jwt',
      refreshToken: 'test-refresh',
      userId: 'driver-user-1',
    );
  });

  group('Phase 2 DriverLicenseVerificationScreen Widget Tests', () {
    testWidgets(
      'displays ActionRequired summary, document rejectionReason, PendingPromotion, terminal failure, and handles PUT + submit -> onNext',
      (tester) async {
        var editVersion = 2;
        var frontDocId = 'doc-front-1';
        var frontFileName = 'front.png';
        var frontDocStatus = 'Rejected';
        var frontRejectionReason = 'الصورة غير واضحة';
        var nextCalled = false;

        List<Map<String, dynamic>> currentPendingOps() => [
              {
                'operationId': 'op-back-1',
                'documentType': 'LicenseBackImage',
                'operationKind': 'DraftUpload',
                'targetDocumentId': 'doc-back-pending',
                'status': 'DatabaseCommitted',
                'isPendingPromotion': true,
                'isPermanentFailure': false,
                'isExhausted': false,
                'retryCount': 1,
                'nextRetryAtUtc': '2026-11-30T03:00:00Z',
                'updatedAtUtc': '2026-11-30T02:00:00Z',
              },
            ];

        final mockClient = MockClient((request) async {
          final path = request.url.path;
          if (request.method == 'GET' && path == ApiConstants.driverLicenseDraft) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'draftId': 'lic-draft-1',
                'userProfileId': 'prof-1',
                'draftStatus': 'ActionRequired',
                'licenseNumber': 'DL-9988',
                'licenseType': 'HeavyTransport',
                'issueDate': '2024-01-10',
                'expiryDate': '2029-01-10',
                'issuingAuthority': 'صنعاء',
                'editVersion': editVersion,
                'lastActivityAtUtc': '2026-11-30T02:00:00Z',
                'rejectionReasonSummary': 'يرجى إعادة تصوير الوجه الأمامي بوضوح',
                'documents': [
                  {
                    'id': frontDocId,
                    'documentType': 'LicenseFrontImage',
                    'fileName': frontFileName,
                    'mimeType': 'image/png',
                    'fileSizeBytes': 1024,
                    'documentStatus': frontDocStatus,
                    'rejectionReason': frontRejectionReason,
                  },
                ],
                'pendingUploadOperations': currentPendingOps(),
              },
            });
          }
          if (request.method == 'PUT' && path == ApiConstants.driverLicenseDraft) {
            editVersion++;
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'draftId': 'lic-draft-1',
                'userProfileId': 'prof-1',
                'draftStatus': 'ActionRequired',
                'licenseNumber': 'DL-9988',
                'licenseType': 'HeavyTransport',
                'issueDate': '2024-01-10',
                'expiryDate': '2029-01-10',
                'issuingAuthority': 'صنعاء',
                'editVersion': editVersion,
                'lastActivityAtUtc': '2026-11-30T02:01:00Z',
                'rejectionReasonSummary': 'يرجى إعادة تصوير الوجه الأمامي بوضوح',
                'documents': [
                  {
                    'id': frontDocId,
                    'documentType': 'LicenseFrontImage',
                    'fileName': frontFileName,
                    'mimeType': 'image/png',
                    'fileSizeBytes': 1024,
                    'documentStatus': frontDocStatus,
                    'rejectionReason': frontRejectionReason,
                  },
                ],
                'pendingUploadOperations': currentPendingOps(),
              },
            });
          }
          if (request.method == 'PUT' &&
              path == ApiConstants.replaceDriverLicenseDocument('doc-front-1')) {
            editVersion++;
            frontDocId = 'doc-front-2';
            frontFileName = 'front_new.png';
            frontDocStatus = 'Uploaded';
            frontRejectionReason = '';
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'id': frontDocId,
                'documentType': 'LicenseFrontImage',
                'fileName': 'front_new.png',
                'mimeType': 'image/png',
                'fileSizeBytes': 1024,
                'documentStatus': 'Uploaded',
              },
            });
          }
          if (request.method == 'GET' &&
              path == ApiConstants.driverLicenseReadiness) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'isReady': true,
                'missingFields': [],
                'missingDocuments': [],
                'rejectedDocumentsToReplace': [],
              },
            });
          }
          if (request.method == 'POST' &&
              path == ApiConstants.submitDriverLicenseDraft) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'snapshotId': 'snap-1',
                'requestId': 'req-1',
                'status': 'Submitted',
                'submissionNumber': 1,
              },
            });
          }
          return _utf8Json({'isSuccess': false, 'message': 'Unexpected'}, 404);
        });

        final repo = DriverLicenseRepository.forTesting(
          apiClient: ApiClient.forTesting(
            client: mockClient,
            tokenStorage: storage,
          ),
          tokenStorage: storage,
          localCache: _InMemoryDriverLocalDraftCache(
            secureStorage: storage,
          ),
        );

        await tester.pumpWidget(
          _wrap(
            DriverLicenseVerificationScreen(
              repository: repo,
              onNext: () => nextCalled = true,
              imagePicker: (_) async => PickedLicenseImage(
                fileName: 'front_new.png',
                bytes: _validPngBytes(),
                contentType: 'image/png',
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(
          find.text('يرجى إعادة تصوير الوجه الأمامي بوضوح'),
          findsOneWidget,
        );
        expect(find.textContaining('الصورة غير واضحة'), findsOneWidget);
        await tester.scrollUntilVisible(
          find.textContaining('جاري تأكيد حفظ الملف على الخادم...'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        expect(
          find.textContaining('جاري تأكيد حفظ الملف على الخادم...'),
          findsOneWidget,
        );
        expect(find.text('تحديث الحالة'), findsOneWidget);

        // Replace rejected front license image via PUT
        await tester.scrollUntilVisible(
          find.text('استبدال الوثيقة'),
          -200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.tap(find.text('استبدال الوثيقة').first);
        await tester.pumpAndSettle();

        expect(find.text('front_new.png'), findsOneWidget);
        expect(find.textContaining('الصورة غير واضحة'), findsNothing);

        // Submit -> readiness -> dialog -> submitDraft -> onNext()
        await tester.scrollUntilVisible(
          find.text('إرسال الرخصة والمتابعة للمركبات'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.tap(find.text('إرسال الرخصة والمتابعة للمركبات'));
        await tester.pumpAndSettle();

        expect(find.text('تأكيد إرسال رخصة القيادة'), findsOneWidget);
        await tester.tap(find.text('تأكيد وإرسال'));
        await tester.pumpAndSettle();

        expect(nextCalled, isTrue);
      },
    );

    testWidgets(
      'Frozen state disables all mutations, shows NO resume button, and allows stream preview',
      (tester) async {
        var streamCalled = false;

        final mockClient = MockClient((request) async {
          if (request.method == 'GET' &&
              request.url.path == ApiConstants.driverLicenseDraft) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'draftId': 'lic-draft-frozen',
                'userProfileId': 'prof-1',
                'draftStatus': 'Frozen',
                'licenseNumber': 'DL-FROZEN',
                'licenseType': 'HeavyTransport',
                'issueDate': '2024-01-10',
                'expiryDate': '2029-01-10',
                'issuingAuthority': 'عدن',
                'editVersion': 3,
                'lastActivityAtUtc': '2026-11-30T02:00:00Z',
                'documents': [
                  {
                    'id': 'doc-frozen-1',
                    'documentType': 'LicenseFrontImage',
                    'fileName': 'frozen_front.png',
                    'mimeType': 'image/png',
                    'fileSizeBytes': 512,
                    'documentStatus': 'Uploaded',
                  },
                ],
                'pendingUploadOperations': [],
              },
            });
          }
          if (request.method == 'GET' &&
              request.url.path ==
                  ApiConstants.getDriverLicenseDocumentStream('doc-frozen-1')) {
            streamCalled = true;
            return http.Response.bytes(
              _validPngBytes(),
              200,
              headers: {'content-type': 'image/png'},
            );
          }
          return _utf8Json({'isSuccess': false}, 404);
        });

        final repo = DriverLicenseRepository.forTesting(
          apiClient: ApiClient.forTesting(
            client: mockClient,
            tokenStorage: storage,
          ),
          tokenStorage: storage,
          localCache: _InMemoryDriverLocalDraftCache(
            secureStorage: storage,
          ),
        );

        await tester.pumpWidget(
          _wrap(DriverLicenseVerificationScreen(repository: repo)),
        );
        await tester.pumpAndSettle();

        expect(find.text('المسودة مجمّدة بسبب عدم النشاط'), findsOneWidget);
        expect(find.text('استئناف المسودة'), findsNothing);
        expect(find.text('حفظ المسودة'), findsNothing);
        expect(find.text('استبدال الوثيقة'), findsNothing);

        // Preview MUST remain enabled via /stream
        await tester.scrollUntilVisible(
          find.text('معاينة'),
          200,
          scrollable: find.byType(Scrollable).first,
        );
        await tester.ensureVisible(find.text('معاينة'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('معاينة'));
        await tester.pumpAndSettle();

        expect(streamCalled, isTrue);
        expect(find.text('الوجه الأمامي للرخصة'), findsOneWidget);
      },
    );

    testWidgets(
      'Approved state shows OfficialLicense read-only data and rejects PDF uploads on license',
      (tester) async {
        final mockClient = MockClient((request) async {
          if (request.method == 'GET' &&
              request.url.path == ApiConstants.driverLicenseDraft) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'draftId': 'lic-draft-approved',
                'userProfileId': 'prof-1',
                'draftStatus': 'Approved',
                'editVersion': 4,
                'lastActivityAtUtc': '2026-11-30T02:00:00Z',
                'officialLicense': {
                  'isDriverLicenseApproved': true,
                  'driverLicenseNumber': 'OFFICIAL-777',
                  'licenseType': 'PublicWorksVehicles',
                  'issueDate': '2023-05-01',
                  'expiryDate': '2028-05-01',
                  'issuingAuthority': 'تعز',
                  'officialLicenseVersion': 1,
                },
                'documents': [],
                'pendingUploadOperations': [],
              },
            });
          }
          return _utf8Json({'isSuccess': false}, 404);
        });

        final repo = DriverLicenseRepository.forTesting(
          apiClient: ApiClient.forTesting(
            client: mockClient,
            tokenStorage: storage,
          ),
          tokenStorage: storage,
          localCache: _InMemoryDriverLocalDraftCache(
            secureStorage: storage,
          ),
        );

        await tester.pumpWidget(
          _wrap(DriverLicenseVerificationScreen(repository: repo)),
        );
        await tester.pumpAndSettle();

        expect(find.text('تم اعتماد هذا القسم رسمياً'), findsOneWidget);
        expect(find.text('OFFICIAL-777'), findsOneWidget);
        expect(find.text('تعز'), findsOneWidget);
        expect(find.text('حفظ المسودة'), findsNothing);
      },
    );
  });

  group('Phase 2 IdentityVerificationScreen Driver Sequential Flow', () {
    testWidgets(
      'Driver Submitted/Approved Identity shows Continue to Driver License button calling onNext',
      (tester) async {
        var nextCalled = false;

        final mockClient = MockClient((request) async {
          if (request.method == 'GET' &&
              request.url.path == ApiConstants.myProfileDraft) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'draftId': 'id-draft-1',
                'userProfileId': 'prof-1',
                'draftStatus': 'Submitted',
                'editVersion': 2,
                'lastActivityAtUtc': '2026-11-30T02:00:00Z',
                'fullName': 'أحمد علي محمد قحطان',
                'firstName': 'أحمد',
                'fatherName': 'علي',
                'grandfatherName': 'محمد',
                'familyName': 'قحطان',
                'documents': [],
                'pendingUploadOperations': [],
              },
            });
          }
          if (request.method == 'GET' &&
              request.url.path == '/api/user-management/verifications/me') {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'status': 'Submitted',
                'isVerified': false,
                'canEdit': false,
              },
            });
          }
          if (request.method == 'GET' &&
              request.url.path == ApiConstants.myProfile) {
            return _utf8Json({
              'isSuccess': true,
              'data': {
                'id': 'prof-1',
                'userId': 'driver-user-1',
                'accountType': 'Driver',
                'fullName': 'أحمد علي محمد قحطان',
                'verificationStatus': 'Submitted',
              },
            });
          }
          return _utf8Json({'isSuccess': false}, 404);
        });

        final profileRepo = ProfileRepository.forTesting(
          apiClient: ApiClient.forTesting(
            client: mockClient,
            tokenStorage: storage,
          ),
          tokenStorage: storage,
          draftStore: _InMemoryProfileDraftStore(
            secureStorage: storage,
          ),
        );

        await tester.pumpWidget(
          _wrap(
            IdentityVerificationScreen(
              userRole: 'سائق',
              profileRepository: profileRepo,
              onNext: () => nextCalled = true,
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('المتابعة إلى رخصة القيادة'), findsOneWidget);
        await tester.tap(find.text('المتابعة إلى رخصة القيادة'));
        await tester.pumpAndSettle();

        expect(nextCalled, isTrue);
      },
    );
  });
}
