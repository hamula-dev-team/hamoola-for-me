import 'dart:convert';
import 'dart:typed_data';

import 'package:cupertino_ui/cupertino_ui.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/database/profile_draft_store.dart';
import 'package:flutter_application/core/network/api_client.dart';
import 'package:flutter_application/core/network/api_constants.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/auth/data/repositories/profile_repository.dart';
import 'package:flutter_application/features/auth/presentation/screens/identity_verification_screen.dart';

http.Response _utf8Json(Map<String, dynamic> body, [int statusCode = 200]) =>
    http.Response.bytes(
      utf8.encode(jsonEncode(body)),
      statusCode,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );

Uint8List _validPngBytes([int totalBytes = 64]) {
  const pngHeader = [137, 80, 78, 71, 13, 10, 26, 10];
  // Use a real minimal 1x1 transparent PNG so Image.memory decodes without error
  const minimalPng = [
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
    0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
    0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
    0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
    0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
    0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
    0x42, 0x60, 0x82,
  ];
  if (totalBytes <= minimalPng.length) {
    return Uint8List.fromList(minimalPng);
  }
  final out = Uint8List(totalBytes);
  out.setAll(0, minimalPng);
  out.setRange(0, pngHeader.length, pngHeader);
  return out;
}

Widget _wrapScreen(Widget child) => MaterialApp(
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
  TestWidgetsFlutterBinding.ensureInitialized();

  late SecureTokenStorage tokenStorage;
  late _InMemoryProfileDraftStore draftStore;

  setUp(() async {
    final mem = <String, String>{};
    tokenStorage = SecureTokenStorage.forTesting(
      read: (k) async => mem[k],
      write: (k, v) async => mem[k] = v,
    )..enableMemoryFallbackForTesting();
    await tokenStorage.saveAuthTokens(
      accessToken: 'jwt-cust',
      refreshToken: 'ref-cust',
      userId: 'cust-ui-user-1',
    );
    draftStore = _InMemoryProfileDraftStore();
  });

  Future<void> pickDateValue(
    WidgetTester tester,
    Key fieldKey,
    int dayToPick,
  ) async {
    final target = find.byKey(fieldKey);
    await tester.ensureVisible(target);
    await tester.tap(target);
    await tester.pumpAndSettle();
    await tester.tap(find.text('$dayToPick').first);
    await tester.pumpAndSettle();
    await tester.tap(find.byType(TextButton).last);
    await tester.pumpAndSettle();
  }

  testWidgets('Full Customer E2E UI journey: 12 fields -> save -> 4 uploads with retry -> reopen -> replace & delete -> readiness review -> submitDraft -> read-only persistence', (tester) async {
    var serverVersion = 1;
    var draftStatus = 'Draft';
    var failNextUpload = false;
    var docCounter = 0;
    Map<String, dynamic>? savedIdentity;
    final serverDocs = <String, Map<String, dynamic>>{};
    final docBytesMap = <String, Uint8List>{};
    final calls = <String>[];

    final mockClient = MockClient((request) async {
      calls.add('${request.method} ${request.url.path}');

      if (request.method == 'GET' && request.url.path == ApiConstants.myProfile) {
        return _utf8Json({
          'succeeded': true,
          'data': {
            'profileId': 'prof-1',
            'userId': 'cust-ui-user-1',
            'fullName': savedIdentity == null
                ? 'عميل الاختبار'
                : '${savedIdentity!['firstName']} ${savedIdentity!['fatherName']} ${savedIdentity!['grandfatherName']} ${savedIdentity!['familyName']}',
            'accountType': 'Customer',
            'profileType': 'Customer',
            'documents': <dynamic>[],
            'verification': {
              'verificationId': draftStatus == 'Submitted' ? 'req-1' : null,
              'status': draftStatus == 'Submitted' ? 'Submitted' : draftStatus,
              'submissionNumber': draftStatus == 'Submitted' ? 1 : 0,
              'canEdit': draftStatus != 'Submitted',
            },
          },
        });
      }

      if (request.method == 'GET' && request.url.path == ApiConstants.myVerificationStatus) {
        return _utf8Json({
          'succeeded': true,
          'data': {
            'verificationId': draftStatus == 'Submitted' ? 'req-1' : null,
            'status': draftStatus == 'Submitted' ? 'Submitted' : 'Draft',
            'submissionNumber': draftStatus == 'Submitted' ? 1 : 0,
            'canEdit': draftStatus != 'Submitted',
          },
        });
      }

      if (request.method == 'GET' && request.url.path == ApiConstants.myProfileDraft) {
        return _utf8Json({
          'succeeded': true,
          'data': {
            'draftId': 'draft-ui-1',
            'draftStatus': draftStatus,
            'accountType': 'Customer',
            'fullName': savedIdentity == null
                ? 'عميل الاختبار'
                : '${savedIdentity!['firstName']} ${savedIdentity!['fatherName']} ${savedIdentity!['grandfatherName']} ${savedIdentity!['familyName']}',
            'editVersion': serverVersion,
            'lastActivityAtUtc': '2026-11-29T04:00:00Z',
            'commonIdentity': savedIdentity,
            'documents': serverDocs.values.toList(),
          },
        });
      }

      if (request.method == 'PUT' && request.url.path == ApiConstants.myProfileDraftIdentity) {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        expect(body['expectedEditVersion'], serverVersion);
        expect(body['identityType'], 'NationalIdCard');
        expect(body['nationality'], 'Yemeni');
        serverVersion++;
        savedIdentity = Map<String, dynamic>.from(body)..remove('expectedEditVersion');
        return _utf8Json({
          'succeeded': true,
          'data': {
            'draftId': 'draft-ui-1',
            'draftStatus': draftStatus,
            'accountType': 'Customer',
            'fullName':
                '${savedIdentity!['firstName']} ${savedIdentity!['fatherName']} ${savedIdentity!['grandfatherName']} ${savedIdentity!['familyName']}',
            'editVersion': serverVersion,
            'lastActivityAtUtc': '2026-11-29T04:01:00Z',
            'commonIdentity': savedIdentity,
            'documents': serverDocs.values.toList(),
          },
        });
      }

      if (request.method == 'POST' && request.url.path == ApiConstants.profileDraftDocuments) {
        if (failNextUpload) {
          failNextUpload = false;
          return _utf8Json({
            'succeeded': false,
            'message': 'Temporary storage failure',
            'errors': ['INTERNAL_ERROR'],
          }, 500);
        }
        final bodyStr = utf8.decode(request.bodyBytes, allowMalformed: true);
        String docType = 'PersonalPhoto';
        for (final t in ['IdentityFront', 'IdentityBack', 'IdentitySelfie', 'PersonalPhoto']) {
          if (bodyStr.contains(t)) {
            docType = t;
            break;
          }
        }
        docCounter++;
        serverVersion++;
        final docId = 'doc-$docType-$docCounter';
        final doc = {
          'documentId': docId,
          'documentType': docType,
          'fileName': '$docType.png',
          'mimeType': 'image/png',
          'fileSizeBytes': 68,
          'documentStatus': 'Uploaded',
          'uploadedAtUtc': '2026-11-29T04:02:00Z',
        };
        serverDocs[docType] = doc;
        docBytesMap[docId] = _validPngBytes();
        return _utf8Json({'succeeded': true, 'data': doc}, 201);
      }

      if (request.method == 'PUT' &&
          request.url.path.startsWith('/api/user-management/profiles/me/draft/documents/')) {
        final oldId = request.url.pathSegments.last;
        final existingEntry = serverDocs.entries.firstWhere((e) => e.value['documentId'] == oldId);
        docCounter++;
        serverVersion++;
        final newId = 'doc-${existingEntry.key}-$docCounter';
        final doc = {
          'documentId': newId,
          'documentType': existingEntry.key,
          'fileName': '${existingEntry.key}_replaced.png',
          'mimeType': 'image/png',
          'fileSizeBytes': 68,
          'documentStatus': 'Uploaded',
          'uploadedAtUtc': '2026-11-29T04:03:00Z',
        };
        serverDocs[existingEntry.key] = doc;
        docBytesMap[newId] = _validPngBytes();
        return _utf8Json({'succeeded': true, 'data': doc});
      }

      if (request.method == 'DELETE' &&
          request.url.path.startsWith('/api/user-management/profiles/me/draft/documents/')) {
        expect(request.url.queryParameters['expectedEditVersion'], '$serverVersion');
        final docId = request.url.pathSegments.last;
        serverVersion++;
        serverDocs.removeWhere((_, v) => v['documentId'] == docId);
        return _utf8Json({'succeeded': true, 'data': true});
      }

      if (request.method == 'GET' && request.url.path.endsWith('/stream')) {
        final docId = request.url.pathSegments[request.url.pathSegments.length - 2];
        final bytes = docBytesMap[docId] ?? _validPngBytes();
        return http.Response.bytes(bytes, 200, headers: {'content-type': 'image/png'});
      }

      if (request.method == 'GET' && request.url.path == ApiConstants.profileDraftReadiness) {
        return _utf8Json({
          'succeeded': true,
          'data': {
            'isReady': true,
            'draftStatus': draftStatus,
            'editVersion': serverVersion,
            'missingFields': <String>[],
            'missingDocuments': <String>[],
            'validationErrors': <String>[],
          },
        });
      }

      if (request.method == 'POST' && request.url.path == ApiConstants.submitProfileDraft) {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        expect(body['expectedEditVersion'], serverVersion);
        draftStatus = 'Submitted';
        serverVersion++;
        return _utf8Json({
          'succeeded': true,
          'data': {
            'snapshotId': 'snap-ui-1',
            'requestId': 'req-1',
            'submissionNumber': 1,
            'status': 'Submitted',
            'submittedAtUtc': '2026-11-29T04:05:00Z',
          },
        });
      }

      return _utf8Json({}, 404);
    });
    addTearDown(mockClient.close);

    final repo = ProfileRepository.forTesting(
      apiClient: ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage),
      tokenStorage: tokenStorage,
      draftStore: draftStore,
    );

    final pngPick = PickedIdentityPhoto(
      fileName: 'sample.png',
      bytes: _validPngBytes(),
      localPath: '/tmp/sample.png',
    );
    var nextPicked = pngPick;

    await tester.pumpWidget(
      _wrapScreen(
        IdentityVerificationScreen(
          userRole: 'عميل',
          userName: 'عميل الاختبار',
          profileRepository: repo,
          photoPicker: (_) async => nextPicked,
        ),
      ),
    );
    await tester.pumpAndSettle();

    // 1. Fill 4-part name + text fields
    await tester.enterText(find.byType(TextFormField).at(0), 'أحمد');
    await tester.enterText(find.byType(TextFormField).at(1), 'محمد');
    await tester.enterText(find.byType(TextFormField).at(2), 'علي');
    await tester.enterText(find.byType(TextFormField).at(3), 'اليمني');
    await tester.enterText(find.byType(TextFormField).at(4), '01010556677');
    await tester.enterText(find.byType(TextFormField).at(5), 'الأحوال المدنية');
    await tester.enterText(find.byType(TextFormField).at(6), 'صنعاء');
    await tester.pumpAndSettle();

    // Pick dates (issueDate < expiryDate; we can test by setting distinct days)
    // First set birthDate, issueDate (day 1), expiryDate (day 20)
    await pickDateValue(tester, const Key('date_issue'), 1);
    await pickDateValue(tester, const Key('date_expiry'), 20);
    await pickDateValue(tester, const Key('date_birth'), 10);

    // Auto-save on back/exit -> PUT .../draft/identity
    await tester.tap(find.byIcon(Icons.arrow_forward_ios_rounded));
    await tester.pumpAndSettle();
    expect(savedIdentity?['firstName'], 'أحمد');
    expect(savedIdentity?['familyName'], 'اليمني');

    // 2. Reject invalid file format client-side (.pdf) before hitting network
    nextPicked = PickedIdentityPhoto(
      fileName: 'bad.pdf',
      bytes: Uint8List.fromList(utf8.encode('%PDF-1.4\n%%EOF')),
      localPath: '/tmp/bad.pdf',
    );
    await tester.ensureVisible(find.byKey(const Key('upload_photo_front')));
    await tester.tap(find.byKey(const Key('upload_photo_front')));
    await tester.pumpAndSettle();
    expect(find.textContaining('JPG أو JPEG أو PNG'), findsWidgets);

    // 3. Upload PersonalPhoto, IdentityFront, failed IdentityBack -> Retry -> succeeds, IdentitySelfie
    nextPicked = pngPick;
    await tester.ensureVisible(find.byKey(const Key('upload_photo_avatar')));
    await tester.tap(find.byKey(const Key('upload_photo_avatar')));
    await tester.pumpAndSettle();

    await tester.ensureVisible(find.byKey(const Key('upload_photo_front')));
    await tester.tap(find.byKey(const Key('upload_photo_front')));
    await tester.pumpAndSettle();

    failNextUpload = true;
    await tester.ensureVisible(find.byKey(const Key('upload_photo_back')));
    await tester.tap(find.byKey(const Key('upload_photo_back')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('retry_photo_back')), findsOneWidget);

    await tester.ensureVisible(find.byKey(const Key('retry_photo_back')));
    await tester.tap(find.byKey(const Key('retry_photo_back')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('retry_photo_back')), findsNothing);

    await tester.ensureVisible(find.byKey(const Key('upload_photo_selfie')));
    await tester.tap(find.byKey(const Key('upload_photo_selfie')));
    await tester.pumpAndSettle();

    expect(serverDocs.keys, containsAll(['PersonalPhoto', 'IdentityFront', 'IdentityBack', 'IdentitySelfie']));

    // 4. Close & Reopen app (fresh widget & fresh ProfileRepository instance) -> restores 12 fields & 4 photos + delete buttons!
    await tester.pumpWidget(_wrapScreen(const SizedBox.shrink()));
    await tester.pumpAndSettle();

    final reopenedRepo = ProfileRepository.forTesting(
      apiClient: ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage),
      tokenStorage: tokenStorage,
      draftStore: draftStore,
    );

    await tester.pumpWidget(
      _wrapScreen(
        IdentityVerificationScreen(
          userRole: 'عميل',
          profileRepository: reopenedRepo,
          photoPicker: (_) async => pngPick,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('أحمد محمد علي اليمني'), findsOneWidget);
    expect(find.text('01010556677'), findsOneWidget);
    // Restored photos (localPath == null!) MUST still show delete (X) buttons!
    expect(find.byKey(const Key('delete_photo_avatar')), findsOneWidget);
    expect(find.byKey(const Key('delete_photo_front')), findsOneWidget);
    expect(find.byKey(const Key('delete_photo_back')), findsOneWidget);
    expect(find.byKey(const Key('delete_photo_selfie')), findsOneWidget);

    // 5. Replace IdentityFront (PUT) and Delete + Re-upload IdentitySelfie (DELETE -> POST)
    await tester.ensureVisible(find.byKey(const Key('upload_photo_front')));
    await tester.tap(find.byKey(const Key('upload_photo_front')));
    await tester.pumpAndSettle();
    expect(calls.any((c) => c.startsWith('PUT /api/user-management/profiles/me/draft/documents/')), isTrue);

    await tester.ensureVisible(find.byKey(const Key('delete_photo_selfie')));
    await tester.tap(find.byKey(const Key('delete_photo_selfie')));
    await tester.pumpAndSettle();
    expect(serverDocs.containsKey('IdentitySelfie'), isFalse);

    await tester.ensureVisible(find.byKey(const Key('upload_photo_selfie')));
    await tester.tap(find.byKey(const Key('upload_photo_selfie')));
    await tester.pumpAndSettle();
    expect(serverDocs.containsKey('IdentitySelfie'), isTrue);

    // 6. Readiness + Pre-submit Review + Confirm -> Submit via /draft/submit ONLY
    await tester.tap(find.text('توثيق الحساب'));
    await tester.pumpAndSettle();

    expect(find.text('مراجعة طلب التوثيق قبل الإرسال'), findsOneWidget);
    expect(find.text('الوثائق المرفقة (4/4)'), findsOneWidget);
    await tester.tap(find.text('تأكيد وإرسال'));
    await tester.pumpAndSettle();

    expect(find.text('تم إرسال طلب التوثيق'), findsOneWidget);
    await tester.tap(find.text('موافق'));
    await tester.pumpAndSettle();

    expect(calls, contains('GET /api/user-management/profiles/me/draft/readiness'));
    expect(calls, contains('POST /api/user-management/profiles/me/draft/submit'));
    expect(calls, isNot(contains('POST /api/user-management/verifications')));

    // Verify screen entered read-only Submitted state & persists after reopen
    expect(find.text('طلب التوثيق قيد المراجعة'), findsOneWidget);

    await tester.pumpWidget(_wrapScreen(const SizedBox.shrink()));
    await tester.pumpAndSettle();

    final postSubmitRepo = ProfileRepository.forTesting(
      apiClient: ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage),
      tokenStorage: tokenStorage,
      draftStore: draftStore,
    );
    await tester.pumpWidget(
      _wrapScreen(
        IdentityVerificationScreen(
          userRole: 'عميل',
          profileRepository: postSubmitRepo,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('طلب التوثيق قيد المراجعة'), findsOneWidget);
    expect(find.text('العودة'), findsOneWidget);
    expect(find.text('توثيق الحساب'), findsNothing);
  });

  testWidgets('Handles Frozen draft with explicit resumeDraft and preserves offline local draft', (tester) async {
    var draftStatus = 'Frozen';
    var editVersion = 2;
    var simulateOffline = false;

    final mockClient = MockClient((request) async {
      if (simulateOffline) {
        throw http.ClientException('Connection closed');
      }
      if (request.method == 'GET' && request.url.path == ApiConstants.myProfileDraft) {
        return _utf8Json({
          'succeeded': true,
          'data': {
            'draftId': 'draft-frz-ui',
            'draftStatus': draftStatus,
            'accountType': 'Customer',
            'fullName': 'خالد صالح',
            'editVersion': editVersion,
            'lastActivityAtUtc': '2026-11-29T04:00:00Z',
            'frozenAtUtc': draftStatus == 'Frozen' ? '2026-11-29T04:05:00Z' : null,
            'commonIdentity': {'firstName': 'خالد', 'familyName': 'صالح'},
            'documents': <dynamic>[],
          },
        });
      }
      if (request.method == 'GET' && request.url.path == ApiConstants.myVerificationStatus) {
        return _utf8Json({
          'succeeded': true,
          'data': {'status': 'Draft', 'submissionNumber': 0, 'canEdit': false},
        });
      }
      if (request.method == 'POST' && request.url.path == ApiConstants.resumeProfileDraft) {
        draftStatus = 'Draft';
        editVersion++;
        return _utf8Json({
          'succeeded': true,
          'data': {
            'draftId': 'draft-frz-ui',
            'draftStatus': 'Draft',
            'accountType': 'Customer',
            'fullName': 'خالد صالح',
            'editVersion': editVersion,
            'lastActivityAtUtc': '2026-11-29T04:10:00Z',
            'resumedAtUtc': '2026-11-29T04:10:00Z',
            'commonIdentity': {'firstName': 'خالد', 'familyName': 'صالح'},
            'documents': <dynamic>[],
          },
        });
      }
      return _utf8Json({}, 404);
    });
    addTearDown(mockClient.close);

    final repo = ProfileRepository.forTesting(
      apiClient: ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage),
      tokenStorage: tokenStorage,
      draftStore: draftStore,
    );

    await tester.pumpWidget(
      _wrapScreen(
        IdentityVerificationScreen(
          userRole: 'عميل',
          profileRepository: repo,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('المسودة مجمدة'), findsOneWidget);
    expect(find.text('استئناف المسودة الآن'), findsOneWidget);

    await tester.tap(find.text('استئناف المسودة الآن'));
    await tester.pumpAndSettle();
    expect(find.textContaining('تم استئناف المسودة بنجاح'), findsOneWidget);
    expect(repo.cachedDraft?.editVersion, 3);

    // Offline auto-save on back/exit preserves edited data in encrypted SQLite
    simulateOffline = true;
    await tester.enterText(find.byType(TextFormField).at(0), 'محمود');
    await tester.tap(find.byIcon(Icons.arrow_forward_ios_rounded));
    await tester.pumpAndSettle();

    await tester.pumpWidget(_wrapScreen(const SizedBox.shrink()));
    await tester.pumpAndSettle();

    final offlineRepo = ProfileRepository.forTesting(
      apiClient: ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage),
      tokenStorage: tokenStorage,
      draftStore: draftStore,
    );
    await tester.pumpWidget(
      _wrapScreen(
        IdentityVerificationScreen(
          userRole: 'عميل',
          profileRepository: offlineRepo,
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('محمود'), findsOneWidget);
  });
}

class _InMemoryProfileDraftStore extends ProfileDraftStore {
  _InMemoryProfileDraftStore();

  final Map<String, LocalProfileDraft> _items = {};

  @override
  Future<void> save({
    required String userId,
    required Map<String, dynamic> payload,
    required int serverRevision,
    String syncState = 'pending',
  }) async {
    _items[userId] = LocalProfileDraft(
      userId: userId,
      payload: Map<String, dynamic>.from(payload),
      serverRevision: serverRevision,
      syncState: syncState,
      updatedAt: DateTime.now().toUtc(),
    );
  }

  @override
  Future<LocalProfileDraft?> read(String userId) async => _items[userId];

  @override
  Future<void> updateSyncState(String userId, String syncState) async {
    final existing = _items[userId];
    if (existing != null) {
      _items[userId] = LocalProfileDraft(
        userId: existing.userId,
        payload: existing.payload,
        serverRevision: existing.serverRevision,
        syncState: syncState,
        updatedAt: DateTime.now().toUtc(),
      );
    }
  }

  @override
  Future<void> delete(String userId) async {
    _items.remove(userId);
  }
}

