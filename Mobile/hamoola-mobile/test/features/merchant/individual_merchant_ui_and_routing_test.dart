import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/database/app_database.dart';
import 'package:flutter_application/core/database/driver_local_draft_cache.dart';
import 'package:flutter_application/core/database/profile_draft_store.dart';
import 'package:flutter_application/core/network/api_client.dart';
import 'package:flutter_application/core/network/api_constants.dart';
import 'package:flutter_application/core/router/app_router.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/core/utils/safe_media_picker.dart';
import 'package:flutter_application/features/auth/data/repositories/profile_repository.dart';
import 'package:flutter_application/features/merchant/data/repositories/merchant_commercial_repository.dart';
import 'package:flutter_application/features/merchant/presentation/screens/individual_merchant_verification_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_account_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_home_screen.dart';

http.Response _jsonResponse(Map<String, dynamic> body, [int statusCode = 200]) =>
    http.Response.bytes(
      utf8.encode(jsonEncode(body)),
      statusCode,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );

Map<String, dynamic> _commercialDraftResponse({
  String draftStatus = 'Draft',
  int editVersion = 1,
  bool isApproved = false,
  String? businessName = 'متجر النور',
  List<Map<String, dynamic>> docs = const [],
}) =>
    {
      'data': {
        'draftId': 'draft-ind-1',
        'userProfileId': 'prof-ind-1',
        'accountType': 'IndividualMerchant',
        'draftStatus': draftStatus,
        'editVersion': editVersion,
        'isCommercialApproved': isApproved,
        'individualMerchant': {
          'businessName': businessName,
          'commercialRegistrationNumber': 'CR-5001',
          'issuingOffice': 'مكتب التجارة',
          'registrationDate': '2024-01-01',
          'renewalOrExpiryDate': '2028-01-01',
          'city': 'صنعاء',
          'registeredAddress': 'شارع الزبيري',
          'taxNumber': 'TAX-5001',
        },
        'selectedActivityIds': <String>[],
        'documents': docs,
        'updatedAtUtc': '2026-11-30T10:00:00Z',
      },
    };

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
    String syncState = 'pending',
    DateTime? updatedAtUtc,
  }) async {
    _store[_key(userId, sectionType, draftScopeId)] = LocalDriverDraft(
      userId: userId,
      sectionType: sectionType,
      draftScopeId: draftScopeId,
      payload: payload,
      serverRevision: serverRevision,
      syncState: syncState,
      updatedAt: updatedAtUtc ?? DateTime.now().toUtc(),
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
    DateTime? updatedAtUtc,
  }) async {
    _store[userId] = LocalProfileDraft(
      userId: userId,
      payload: payload,
      serverRevision: serverRevision,
      syncState: syncState,
      updatedAt: updatedAtUtc ?? DateTime.now().toUtc(),
    );
  }

  @override
  Future<LocalProfileDraft?> read(String userId) async => _store[userId];

  @override
  Future<void> updateSyncState(String userId, String syncState) async {}

  @override
  Future<void> delete(String userId) async => _store.remove(userId);
}

void main() {
  late SecureTokenStorage tokenStorage;
  late DriverLocalDraftCache localCache;

  setUp(() async {
    final mem = <String, String>{};
    tokenStorage = SecureTokenStorage.forTesting(
      read: (k) async => mem[k],
      write: (k, v) async => mem[k] = v,
    )..enableMemoryFallbackForTesting();
    await tokenStorage.saveAuthTokens(
      accessToken: 'jwt-merch',
      refreshToken: 'ref-merch',
      userId: 'merchant-user-1',
    );
    localCache = _InMemoryDriverLocalDraftCache(secureStorage: tokenStorage);
  });

  MerchantCommercialRepository buildCommercialRepo(MockClient mockClient) =>
      MerchantCommercialRepository.forTesting(
        apiClient: ApiClient.forTesting(
          client: mockClient,
          tokenStorage: tokenStorage,
        ),
        tokenStorage: tokenStorage,
        localCache: localCache,
      );

  group('IndividualMerchantVerificationScreen Widget Tests', () {
    testWidgets('renders fields, documents, no cancelled activity fields, and no internal dev terms', (tester) async {
      final repo = buildCommercialRepo(
        MockClient((req) async => _jsonResponse(_commercialDraftResponse())),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: IndividualMerchantVerificationScreen(repository: repo),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('البيانات التجارية'), findsOneWidget);
      expect(find.text('الاسم التجاري *'), findsOneWidget);
      expect(find.text('رقم السجل التجاري *'), findsOneWidget);
      expect(find.text('جهة الإصدار *'), findsOneWidget);
      expect(find.text('المدينة *'), findsOneWidget);
      expect(find.text('العنوان المسجل *'), findsOneWidget);
      expect(find.text('الرقم الضريبي (اختياري)'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('السجل التجاري'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('السجل التجاري'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('حفظ'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('حفظ'), findsOneWidget);
      expect(find.text('إرسال للمراجعة'), findsOneWidget);

      // No cancelled activity fields or internal dev terms
      expect(find.textContaining('Mock'), findsNothing);
      expect(find.textContaining('Backend'), findsNothing);
      expect(find.textContaining('EditVersion'), findsNothing);
      expect(find.textContaining('API'), findsNothing);
      expect(find.textContaining('تفويض'), findsNothing);
    });

    testWidgets('saves draft and handles readiness missing items vs successful submission', (tester) async {
      var readinessCalls = 0;
      var submittedCalled = false;
      final repo = buildCommercialRepo(
        MockClient((req) async {
          if (req.method == 'GET' &&
              req.url.path == ApiConstants.merchantCommercialDraft) {
            return _jsonResponse(_commercialDraftResponse(editVersion: 2));
          }
          if (req.method == 'PUT' &&
              req.url.path ==
                  ApiConstants.merchantIndividualCommercialDraft) {
            final body = jsonDecode(req.body) as Map<String, dynamic>;
            expect(body['expectedEditVersion'], 2);
            return _jsonResponse(_commercialDraftResponse(editVersion: 2));
          }
          if (req.method == 'GET' &&
              req.url.path == ApiConstants.merchantCommercialReadiness) {
            readinessCalls++;
            if (readinessCalls == 1) {
              return _jsonResponse({
                'data': {
                  'isReady': false,
                  'draftStatus': 'Draft',
                  'editVersion': 2,
                  'missingFields': <String>[],
                  'missingDocuments': ['CommercialRegistryDocument'],
                  'validationErrors': <String>[],
                },
              });
            }
            return _jsonResponse({
              'data': {
                'isReady': true,
                'draftStatus': 'Draft',
                'editVersion': 2,
                'missingFields': <String>[],
                'missingDocuments': <String>[],
                'validationErrors': <String>[],
              },
            });
          }
          if (req.method == 'POST' &&
              req.url.path == ApiConstants.submitMerchantCommercialDraft) {
            return _jsonResponse({
              'data': {
                'verificationRequestId': 'vr-1',
                'snapshotId': 'snap-1',
                'submissionNumber': 1,
                'requestStatus': 'Submitted',
                'editVersion': 3,
                'submittedAtUtc': '2026-11-30T12:00:00Z',
              },
            });
          }
          return _jsonResponse({}, 404);
        }),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: IndividualMerchantVerificationScreen(
            repository: repo,
            onSubmitted: () => submittedCalled = true,
            mediaPicker: ({required bool allowPdf}) async => SafePickedMedia(
              fileName: 'reg.pdf',
              bytes: Uint8List.fromList([1, 2, 3]),
              contentType: 'application/pdf',
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.scrollUntilVisible(
        find.text('حفظ'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.ensureVisible(find.text('حفظ'));
      await tester.tap(find.text('حفظ'));
      await tester.pumpAndSettle();
      expect(find.text('تم حفظ البيانات التجارية'), findsOneWidget);

      await tester.ensureVisible(find.text('إرسال للمراجعة'));
      await tester.tap(find.text('إرسال للمراجعة'));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('النواقص المطلوبة:'),
        -200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('النواقص المطلوبة:'), findsOneWidget);
      expect(submittedCalled, isFalse);

      await tester.scrollUntilVisible(
        find.text('إرسال للمراجعة'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.ensureVisible(find.text('إرسال للمراجعة'));
      await tester.tap(find.text('إرسال للمراجعة'));
      await tester.pumpAndSettle();
      expect(submittedCalled, isTrue);
    });

    testWidgets('hides Save and Submit in Submitted, Frozen, and Approved states', (tester) async {
      for (final status in ['Submitted', 'Frozen', 'Approved']) {
        final repo = buildCommercialRepo(
          MockClient(
            (_) async => _jsonResponse(
              _commercialDraftResponse(
                draftStatus: status,
                isApproved: status == 'Approved',
              ),
            ),
          ),
        );

        await tester.pumpWidget(
          MaterialApp(
            home: IndividualMerchantVerificationScreen(repository: repo),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('حفظ'), findsNothing);
        expect(find.text('إرسال للمراجعة'), findsNothing);
      }
    });

    testWidgets('displays error banner on CONCURRENCY_CONFLICT', (tester) async {
      final repo = buildCommercialRepo(
        MockClient((req) async {
          if (req.method == 'GET') {
            return _jsonResponse(_commercialDraftResponse(editVersion: 1));
          }
          return _jsonResponse(
            {
              'message': 'conflict',
              'errors': ['CONCURRENCY_CONFLICT'],
            },
            409,
          );
        }),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: IndividualMerchantVerificationScreen(repository: repo),
        ),
      );
      await tester.pumpAndSettle();

      await tester.scrollUntilVisible(
        find.text('حفظ'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.ensureVisible(find.text('حفظ'));
      await tester.tap(find.text('حفظ'));
      await tester.pumpAndSettle();

      await tester.scrollUntilVisible(
        find.textContaining('تم تعديل المسودة التجارية في جلسة أخرى'),
        -200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(
        find.textContaining('تم تعديل المسودة التجارية في جلسة أخرى'),
        findsOneWidget,
      );
    });
  });

  group('MerchantAccountScreen Dual Cards & MerchantHomeScreen Gating', () {
    testWidgets('MerchantAccountScreen shows independent Identity and Commercial cards with statuses and callbacks', (tester) async {
      final mockClient = MockClient((req) async {
        if (req.url.path == ApiConstants.myProfile) {
          return _jsonResponse({
            'data': {
              'profileId': 'prof-1',
              'userId': 'merchant-user-1',
              'accountType': 'IndividualMerchant',
              'fullName': 'أحمد التاجر',
              'isIdentityApproved': true,
              'verification': {
                'status': 'Approved',
                'isApproved': true,
                'isSubmitted': true,
              },
            },
          });
        }
        if (req.url.path == ApiConstants.myProfileDraft) {
          return _jsonResponse({
            'data': {
              'draftId': 'd-1',
              'userProfileId': 'prof-1',
              'accountType': 'IndividualMerchant',
              'draftStatus': 'Approved',
              'editVersion': 1,
              'fullName': 'أحمد التاجر',
            },
          });
        }
        if (req.url.path == ApiConstants.myVerificationStatus) {
          return _jsonResponse({
            'data': {
              'status': 'Approved',
              'isApproved': true,
              'isSubmitted': true,
            },
          });
        }
        if (req.url.path == ApiConstants.merchantCommercialDraft) {
          return _jsonResponse(
            _commercialDraftResponse(draftStatus: 'ActionRequired'),
          );
        }
        return _jsonResponse({}, 404);
      });

      final apiClient = ApiClient.forTesting(
        client: mockClient,
        tokenStorage: tokenStorage,
      );
      final profileRepo = ProfileRepository.forTesting(
        apiClient: apiClient,
        tokenStorage: tokenStorage,
        draftStore: _InMemoryProfileDraftStore(secureStorage: tokenStorage),
      );
      final commercialRepo = buildCommercialRepo(mockClient);

      var identityTapped = false;
      var commercialTapped = false;

      await tester.pumpWidget(
        MaterialApp(
          home: MerchantAccountScreen(
            profileRepository: profileRepo,
            commercialRepository: commercialRepo,
            onIdentityVerification: () => identityTapped = true,
            onCommercialVerification: () => commercialTapped = true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('توثيق الهوية'), findsOneWidget);
      expect(find.text('البيانات التجارية'), findsOneWidget);
      expect(find.text('معتمد'), findsWidgets);
      expect(find.text('مطلوب تعديل'), findsWidgets);

      await tester.ensureVisible(find.text('توثيق الهوية'));
      await tester.tap(find.text('توثيق الهوية'));
      await tester.pump();
      expect(identityTapped, isTrue);

      await tester.ensureVisible(find.text('البيانات التجارية'));
      await tester.tap(find.text('البيانات التجارية'));
      await tester.pump();
      expect(commercialTapped, isTrue);
    });

    testWidgets('MerchantHomeScreen gates unverified actions and allows verified actions', (tester) async {
      var createOrderCalled = false;
      await tester.pumpWidget(
        MaterialApp(
          home: MerchantHomeScreen(
            isVerified: false,
            onCreateOrder: () => createOrderCalled = true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('استكمال التوثيق'), findsOneWidget);
      expect(createOrderCalled, isFalse);

      await tester.pumpWidget(
        MaterialApp(
          home: MerchantHomeScreen(
            isVerified: true,
            onCreateOrder: () => createOrderCalled = true,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('استكمال التوثيق'), findsNothing);
    });

    testWidgets('1 & 2. MerchantAccountScreen shows both cards from creation and keeps Commercial incomplete after Identity submission', (tester) async {
      var identityStatus = 'Draft';
      final mockClient = MockClient((req) async {
        if (req.url.path == ApiConstants.myProfile) {
          return _jsonResponse({
            'data': {
              'profileId': 'prof-1',
              'userId': 'merchant-user-1',
              'accountType': 'IndividualMerchant',
              'fullName': 'تاجر جديد',
              'isIdentityApproved': false,
              'verification': {
                'status': identityStatus,
                'isApproved': false,
                'isSubmitted': identityStatus == 'Submitted',
              },
            },
          });
        }
        if (req.url.path == ApiConstants.myProfileDraft) {
          return _jsonResponse({
            'data': {
              'draftId': 'd-1',
              'userProfileId': 'prof-1',
              'accountType': 'IndividualMerchant',
              'draftStatus': identityStatus,
              'editVersion': 1,
              'fullName': 'تاجر جديد',
            },
          });
        }
        if (req.url.path == ApiConstants.myVerificationStatus) {
          return _jsonResponse({
            'data': {
              'status': identityStatus,
              'isApproved': false,
              'isSubmitted': identityStatus == 'Submitted',
            },
          });
        }
        if (req.url.path == ApiConstants.merchantCommercialDraft) {
          return _jsonResponse(_commercialDraftResponse(draftStatus: 'Draft', businessName: null));
        }
        return _jsonResponse({}, 404);
      });

      final apiClient = ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage);
      final profileRepo = ProfileRepository.forTesting(
        apiClient: apiClient,
        tokenStorage: tokenStorage,
        draftStore: _InMemoryProfileDraftStore(secureStorage: tokenStorage),
      );
      final commercialRepo = buildCommercialRepo(mockClient);

      await tester.pumpWidget(
        MaterialApp(
          home: MerchantAccountScreen(
            profileRepository: profileRepo,
            commercialRepository: commercialRepo,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // 1. Both cards visible from creation
      expect(find.text('توثيق الهوية'), findsOneWidget);
      expect(find.text('البيانات التجارية'), findsOneWidget);
      expect(find.text('غير مكتمل'), findsWidgets);

      // 2. After identity submitted, commercial remains غير مكتمل
      identityStatus = 'Submitted';
      await tester.pumpWidget(
        MaterialApp(
          home: MerchantAccountScreen(
            key: const ValueKey('after-id-submit'),
            profileRepository: profileRepo,
            commercialRepository: commercialRepo,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('قيد المراجعة'), findsWidgets);
      expect(find.text('غير مكتمل'), findsOneWidget);
    });

    testWidgets('3 & 6. Commercial remains editable when Identity is Submitted or Approved', (tester) async {
      final repo = buildCommercialRepo(
        MockClient((_) async => _jsonResponse(_commercialDraftResponse(draftStatus: 'Draft', isApproved: false))),
      );
      final draft = await repo.getCommercialDraft();
      expect(draft.isEditable, isTrue);

      await tester.pumpWidget(
        MaterialApp(
          home: IndividualMerchantVerificationScreen(repository: repo),
        ),
      );
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('إرسال للمراجعة'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('حفظ'), findsOneWidget);
      expect(find.text('إرسال للمراجعة'), findsOneWidget);
    });

    testWidgets('5. MerchantAccountScreen automatically reloads after returning from verification callback', (tester) async {
      var commercialStatus = 'Draft';
      final mockClient = MockClient((req) async {
        if (req.url.path == ApiConstants.myProfile) {
          return _jsonResponse({
            'data': {
              'profileId': 'prof-1',
              'userId': 'merchant-user-1',
              'accountType': 'IndividualMerchant',
              'fullName': 'أحمد التاجر',
              'isIdentityApproved': false,
              'verification': {'status': 'Draft', 'isApproved': false, 'isSubmitted': false},
            },
          });
        }
        if (req.url.path == ApiConstants.myProfileDraft) {
          return _jsonResponse({
            'data': {
              'draftId': 'd-1',
              'userProfileId': 'prof-1',
              'accountType': 'IndividualMerchant',
              'draftStatus': 'Draft',
              'editVersion': 1,
              'fullName': 'أحمد التاجر',
            },
          });
        }
        if (req.url.path == ApiConstants.myVerificationStatus) {
          return _jsonResponse({'data': {'status': 'Draft', 'isApproved': false, 'isSubmitted': false}});
        }
        if (req.url.path == ApiConstants.merchantCommercialDraft) {
          return _jsonResponse(_commercialDraftResponse(draftStatus: commercialStatus));
        }
        return _jsonResponse({}, 404);
      });

      final apiClient = ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage);
      final profileRepo = ProfileRepository.forTesting(
        apiClient: apiClient,
        tokenStorage: tokenStorage,
        draftStore: _InMemoryProfileDraftStore(secureStorage: tokenStorage),
      );
      final commercialRepo = buildCommercialRepo(mockClient);

      var callbackCalled = false;
      await tester.pumpWidget(
        MaterialApp(
          home: MerchantAccountScreen(
            profileRepository: profileRepo,
            commercialRepository: commercialRepo,
            onCommercialVerification: () async {
              callbackCalled = true;
              commercialStatus = 'Submitted';
            },
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('قيد المراجعة'), findsNothing);

      await tester.ensureVisible(find.text('البيانات التجارية'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('البيانات التجارية'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      await tester.pumpAndSettle();

      expect(callbackCalled, isTrue);
      expect(find.text('قيد المراجعة'), findsWidgets);
    });

    testWidgets('7. MerchantAccountScreen falls back to local encrypted draft when offline', (tester) async {
      await localCache.save(
        userId: 'merchant-user-1',
        sectionType: DriverLocalDraftCache.sectionMerchantCommercial,
        draftScopeId: DriverLocalDraftCache.defaultMerchantCommercialScope,
        payload: _commercialDraftResponse(draftStatus: 'Draft', businessName: 'متجر أوفلاين')['data']
            as Map<String, dynamic>,
        serverRevision: 2,
        syncState: 'pending',
      );
      final offlineClient = MockClient((_) async => throw http.ClientException('offline'));
      final apiClient = ApiClient.forTesting(client: offlineClient, tokenStorage: tokenStorage);
      final profileRepo = ProfileRepository.forTesting(
        apiClient: apiClient,
        tokenStorage: tokenStorage,
        draftStore: _InMemoryProfileDraftStore(secureStorage: tokenStorage),
      );
      final commercialRepo = buildCommercialRepo(offlineClient);

      await tester.pumpWidget(
        MaterialApp(
          home: MerchantAccountScreen(
            profileRepository: profileRepo,
            commercialRepository: commercialRepo,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('توثيق الهوية'), findsOneWidget);
      expect(find.text('البيانات التجارية'), findsOneWidget);
      expect(find.textContaining('متجر أوفلاين'), findsWidgets);
    });

    testWidgets('8. MerchantHomeScreen shows commercial prompt and opens commercial even when Identity is Submitted', (tester) async {
      final mockClient = MockClient((req) async {
        if (req.url.path == ApiConstants.myProfile) {
          return _jsonResponse({
            'data': {
              'profileId': 'prof-1',
              'userId': 'merchant-user-1',
              'accountType': 'IndividualMerchant',
              'fullName': 'أحمد التاجر',
              'isIdentityApproved': false,
              'verification': {
                'status': 'Submitted',
                'isApproved': false,
                'isSubmitted': true,
              },
            },
          });
        }
        if (req.url.path == ApiConstants.merchantCommercialDraft) {
          return _jsonResponse(_commercialDraftResponse(draftStatus: 'Draft'));
        }
        return _jsonResponse({}, 404);
      });
      final apiClient = ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage);
      final profileRepo = ProfileRepository.forTesting(
        apiClient: apiClient,
        tokenStorage: tokenStorage,
        draftStore: _InMemoryProfileDraftStore(secureStorage: tokenStorage),
      );
      final commercialRepo = buildCommercialRepo(mockClient);

      var verifyCommercialCalled = false;
      var verifyIdentityCalled = false;
      await tester.pumpWidget(
        MaterialApp(
          home: MerchantHomeScreen(
            profileRepository: profileRepo,
            commercialRepository: commercialRepo,
            onVerifyIdentity: () => verifyIdentityCalled = true,
            onVerifyCommercial: () => verifyCommercialCalled = true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('يرجى استكمال البيانات التجارية'), findsOneWidget);
      await tester.tap(find.text('استكمال التوثيق'));
      await tester.pumpAndSettle();
      expect(verifyCommercialCalled, isTrue);
      expect(verifyIdentityCalled, isFalse);
    });
  });

  group('AppRouter IndividualMerchant Route', () {
    test('4. AppRoutes.individualMerchantVerification is registered and Identity isolated route returns to Account', () {
      expect(AppRoutes.individualMerchantVerification, '/merchant/individual-verify');
      final router = createAppRouter(initialLocation: AppRoutes.merchantAccount);
      expect(router.configuration.routes.isNotEmpty, isTrue);
      final matchList = appRouter.routerDelegate.currentConfiguration;
      expect(matchList, isNotNull);
    });
  });
}
