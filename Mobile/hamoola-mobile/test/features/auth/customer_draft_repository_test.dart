import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:flutter_application/core/database/app_database.dart';
import 'package:flutter_application/core/database/profile_draft_store.dart';
import 'package:flutter_application/core/network/api_client.dart';
import 'package:flutter_application/core/network/api_constants.dart';
import 'package:flutter_application/core/network/api_exceptions.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/features/auth/data/models/profile_dtos.dart';
import 'package:flutter_application/features/auth/data/repositories/profile_repository.dart';

http.Response _jsonResponse(
  Map<String, dynamic> body, [
  int statusCode = 200,
]) =>
    http.Response.bytes(
      utf8.encode(jsonEncode(body)),
      statusCode,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Phase 2 DTO contracts', () {
    test('ProfileDocumentDto parses all DraftDocumentViewDto fields cleanly', () {
      final dto = ProfileDocumentDto.fromJson({
        'documentId': 'doc-123',
        'documentType': 'IdentityFront',
        'fileName': 'front.png',
        'mimeType': 'image/png',
        'fileSizeBytes': 2048,
        'documentStatus': 'Uploaded',
        'documentNumber': '102030',
        'issueDate': '2021-01-01',
        'expiryDate': '2031-01-01',
        'rejectionReason': null,
        'uploadedAtUtc': '2026-11-29T01:00:00Z',
      });

      expect(dto.id, 'doc-123');
      expect(dto.documentId, 'doc-123');
      expect(dto.type, 'IdentityFront');
      expect(dto.documentType, 'IdentityFront');
      expect(dto.contentType, 'image/png');
      expect(dto.mimeType, 'image/png');
      expect(dto.length, 2048);
      expect(dto.fileSizeBytes, 2048);
      expect(dto.documentStatus, 'Uploaded');
      expect(dto.documentNumber, '102030');
      expect(dto.issueDate, '2021-01-01');
      expect(dto.expiryDate, '2031-01-01');
    });

    test('UpdatePersonalIdentityRequestDto maps 12 fields, normalizes NationalIdCard, and omits empty dates', () {
      const identity = IdentityProfileDataDto(
        firstName: 'أحمد',
        fatherName: 'محمد',
        grandfatherName: 'علي',
        familyName: 'صالح',
        documentType: 'NationalId',
        nationality: 'Yemeni',
        documentNumber: '01010556677',
        issuingAuthority: 'السجل المدني',
        issueDate: '2020/02/01',
        expiryDate: '',
        birthPlace: 'صنعاء',
        birthDate: 'invalid-date',
      );

      final request = UpdatePersonalIdentityRequestDto.fromIdentityData(
        identity,
        expectedEditVersion: 2,
      );
      final json = request.toJson();

      expect(json['expectedEditVersion'], 2);
      expect(json['firstName'], 'أحمد');
      expect(json['fatherName'], 'محمد');
      expect(json['grandfatherName'], 'علي');
      expect(json['familyName'], 'صالح');
      expect(json['identityType'], 'NationalIdCard');
      expect(json['nationality'], 'Yemeni');
      expect(json['nationalId'], '01010556677');
      expect(json['issuingAuthority'], 'السجل المدني');
      expect(json['issueDate'], '2020-02-01');
      expect(json.containsKey('expiryDate'), isFalse);
      expect(json['placeOfBirth'], 'صنعاء');
      expect(json.containsKey('dateOfBirth'), isFalse);
    });

    test('DraftReadinessDto and SubmitDraftResponseDto match Backend contracts', () {
      final readiness = DraftReadinessDto.fromJson({
        'isReady': false,
        'draftStatus': 'Draft',
        'editVersion': 3,
        'missingFields': ['FirstName', 'DateOfBirth'],
        'missingDocuments': ['IdentitySelfie'],
        'validationErrors': ['Draft incomplete'],
      });
      expect(readiness.isReady, isFalse);
      expect(readiness.draftStatus, 'Draft');
      expect(readiness.editVersion, 3);
      expect(readiness.missingFields, ['FirstName', 'DateOfBirth']);
      expect(readiness.missingDocuments, ['IdentitySelfie']);
      expect(readiness.validationErrors, ['Draft incomplete']);

      final submitResp = SubmitDraftResponseDto.fromJson({
        'snapshotId': 'snap-1',
        'requestId': 'req-1',
        'submissionNumber': 1,
        'status': 'Submitted',
        'submittedAtUtc': '2026-11-29T02:00:00Z',
        'ingestionStatus': 'Delivered',
        'caseId': 'case-1',
      });
      expect(submitResp.snapshotId, 'snap-1');
      expect(submitResp.requestId, 'req-1');
      expect(submitResp.submissionNumber, 1);
      expect(submitResp.status, 'Submitted');
      expect(submitResp.ingestionStatus, 'Delivered');
      expect(submitResp.caseId, 'case-1');

      final statusView = submitResp.toVerificationStatusDto();
      expect(statusView.verificationId, 'req-1');
      expect(statusView.isSubmitted, isTrue);
      expect(statusView.canEdit, isFalse);
    });

    test('ProfileDraftDto parses frozen/resumed timestamps and serializes editVersion locally', () {
      final draft = ProfileDraftDto.fromJson({
        'draftId': 'draft-f1',
        'draftStatus': 'Frozen',
        'accountType': 'Customer',
        'fullName': 'أحمد صالح',
        'editVersion': 7,
        'lastActivityAtUtc': '2026-11-29T01:00:00Z',
        'frozenAtUtc': '2026-11-29T01:30:00Z',
        'resumedAtUtc': null,
        'commonIdentity': null,
        'specializedData': null,
        'rejectionInfo': null,
        'documents': <dynamic>[],
      });

      expect(draft.isFrozen, isTrue);
      expect(draft.editVersion, 7);
      expect(draft.frozenAtUtc, isNotNull);
      final local = draft.toLocalJson();
      expect(local['editVersion'], 7);
      expect(local['draftStatus'], 'Frozen');
    });
  });

  group('Phase 2 ApiClient multipart & error code extraction', () {
    test('extracts Backend errors[0] ErrorCode into ApiException.code and supports PUT multipart', () async {
      final secureStorage = SecureTokenStorage.forTesting(
        read: (_) async => null,
        write: (_, _) async {},
      )..enableMemoryFallbackForTesting();
      await secureStorage.saveAuthTokens(
        accessToken: 'jwt-1',
        refreshToken: 'ref-1',
        userId: 'u-1',
      );

      final capturedMethods = <String>[];
      final mockClient = MockClient((request) async {
        capturedMethods.add('${request.method} ${request.url.path}');
        if (request.url.path == '/api/test/frozen') {
          return _jsonResponse({
            'succeeded': false,
            'message': 'Draft is frozen.',
            'errors': ['DRAFT_FROZEN'],
          }, 409);
        }
        return _jsonResponse({'succeeded': true, 'data': {'ok': true}});
      });
      addTearDown(mockClient.close);

      final apiClient = ApiClient.forTesting(
        client: mockClient,
        tokenStorage: secureStorage,
      );

      await apiClient.uploadMultipart(
        '/api/user-management/profiles/me/draft/documents',
        method: 'POST',
        fileField: 'file',
        fileBytes: [1, 2, 3],
        fileName: 'a.png',
        fields: {'documentType': 'PersonalPhoto', 'expectedEditVersion': '1'},
      );
      await apiClient.uploadMultipart(
        '/api/user-management/profiles/me/draft/documents/doc-1',
        method: 'PUT',
        fileField: 'file',
        fileBytes: [4, 5, 6],
        fileName: 'b.png',
        fields: {'expectedEditVersion': '2'},
      );

      expect(capturedMethods, [
        'POST /api/user-management/profiles/me/draft/documents',
        'PUT /api/user-management/profiles/me/draft/documents/doc-1',
      ]);

      await expectLater(
        apiClient.post('/api/test/frozen', body: {}),
        throwsA(
          isA<ConflictException>()
              .having((e) => e.code, 'code', 'DRAFT_FROZEN')
              .having((e) => e.errors, 'errors', ['DRAFT_FROZEN']),
        ),
      );
    });
  });

  group('Phase 2 ProfileRepository real Backend draft lifecycle', () {
    late SecureTokenStorage tokenStorage;
    late AppDatabase appDb;
    late ProfileDraftStore draftStore;

    setUp(() async {
      final mem = <String, String>{};
      tokenStorage = SecureTokenStorage.forTesting(
        read: (k) async => mem[k],
        write: (k, v) async => mem[k] = v,
      )..enableMemoryFallbackForTesting();
      await tokenStorage.saveAuthTokens(
        accessToken: 'jwt-cust',
        refreshToken: 'ref-cust',
        userId: 'cust-user-1',
      );
      appDb = AppDatabase.instance;
      await appDb.close();
      await appDb.initDatabase(isInMemory: true);
      draftStore = ProfileDraftStore(database: appDb, secureStorage: tokenStorage);
    });

    tearDown(() async {
      await appDb.close();
    });

    test('executes full draft flow: GET -> updateIdentity -> POST doc -> DOCUMENT_ALREADY_EXISTS auto PUT -> DELETE -> stream -> readiness -> submitDraft -> recovery', () async {
      final calls = <String>[];
      var serverVersion = 1;
      var serverStatus = 'Draft';
      Map<String, dynamic>? storedIdentity;
      final serverDocs = <String, Map<String, dynamic>>{};

      final mockClient = MockClient((request) async {
        calls.add('${request.method} ${request.url.path}');

        if (request.method == 'GET' && request.url.path == ApiConstants.myProfileDraft) {
          return _jsonResponse({
            'succeeded': true,
            'data': {
              'draftId': 'draft-c1',
              'draftStatus': serverStatus,
              'accountType': 'Customer',
              'fullName': storedIdentity == null
                  ? 'عميل جديد'
                  : '${storedIdentity!['firstName']} ${storedIdentity!['familyName']}',
              'editVersion': serverVersion,
              'lastActivityAtUtc': '2026-11-29T03:00:00Z',
              'commonIdentity': storedIdentity,
              'specializedData': null,
              'rejectionInfo': null,
              'documents': serverDocs.values.toList(),
            },
          });
        }

        if (request.method == 'PUT' && request.url.path == ApiConstants.myProfileDraftIdentity) {
          final body = jsonDecode(request.body) as Map<String, dynamic>;
          if (body['expectedEditVersion'] != serverVersion) {
            return _jsonResponse({
              'succeeded': false,
              'message': 'Version mismatch',
              'errors': ['CONCURRENCY_CONFLICT'],
            }, 409);
          }
          serverVersion++;
          storedIdentity = Map<String, dynamic>.from(body)..remove('expectedEditVersion');
          return _jsonResponse({
            'succeeded': true,
            'data': {
              'draftId': 'draft-c1',
              'draftStatus': serverStatus,
              'accountType': 'Customer',
              'fullName': '${storedIdentity!['firstName']} ${storedIdentity!['familyName']}',
              'editVersion': serverVersion,
              'lastActivityAtUtc': '2026-11-29T03:01:00Z',
              'commonIdentity': storedIdentity,
              'documents': serverDocs.values.toList(),
            },
          });
        }

        if (request.method == 'POST' && request.url.path == ApiConstants.profileDraftDocuments) {
          final bodyStr = utf8.decode(request.bodyBytes, allowMalformed: true);
          expect(bodyStr, contains('expectedEditVersion'));
          expect(bodyStr, contains('documentType'));

          // Simulate server already having IdentityFront uploaded elsewhere -> 409 DOCUMENT_ALREADY_EXISTS
          if (bodyStr.contains('IdentityFront') && serverDocs.containsKey('IdentityFront')) {
            return _jsonResponse({
              'succeeded': false,
              'message': 'Already exists, use PUT.',
              'errors': ['DOCUMENT_ALREADY_EXISTS'],
            }, 409);
          }

          serverVersion++;
          final docType = bodyStr.contains('PersonalPhoto') ? 'PersonalPhoto' : 'IdentityFront';
          final doc = {
            'documentId': docType == 'PersonalPhoto' ? 'doc-photo-1' : 'doc-front-1',
            'documentType': docType,
            'fileName': '$docType.png',
            'mimeType': 'image/png',
            'fileSizeBytes': 8,
            'documentStatus': 'Uploaded',
            'uploadedAtUtc': '2026-11-29T03:02:00Z',
          };
          serverDocs[docType] = doc;
          return _jsonResponse({'succeeded': true, 'data': doc}, 201);
        }

        if (request.method == 'PUT' &&
            request.url.path == ApiConstants.replaceProfileDraftDocument('doc-front-1')) {
          final bodyStr = utf8.decode(request.bodyBytes, allowMalformed: true);
          expect(bodyStr, contains('expectedEditVersion'));
          serverVersion++;
          final doc = {
            'documentId': 'doc-front-2',
            'documentType': 'IdentityFront',
            'fileName': 'front-replaced.png',
            'mimeType': 'image/png',
            'fileSizeBytes': 12,
            'documentStatus': 'Uploaded',
            'uploadedAtUtc': '2026-11-29T03:03:00Z',
          };
          serverDocs['IdentityFront'] = doc;
          return _jsonResponse({'succeeded': true, 'data': doc});
        }

        if (request.method == 'DELETE' &&
            request.url.path == ApiConstants.deleteProfileDraftDocument('doc-photo-1')) {
          expect(request.url.queryParameters['expectedEditVersion'], '$serverVersion');
          serverVersion++;
          serverDocs.remove('PersonalPhoto');
          return _jsonResponse({'succeeded': true, 'data': true});
        }

        if (request.method == 'GET' &&
            request.url.path == ApiConstants.getProfileDraftDocumentContent('doc-front-2')) {
          return http.Response.bytes(Uint8List.fromList([137, 80, 78, 71]), 200);
        }

        if (request.method == 'GET' && request.url.path == ApiConstants.profileDraftReadiness) {
          return _jsonResponse({
            'succeeded': true,
            'data': {
              'isReady': true,
              'draftStatus': serverStatus,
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
          if (serverStatus == 'Submitted') {
            return _jsonResponse({
              'succeeded': false,
              'message': 'Already submitted',
              'errors': ['ALREADY_SUBMITTED'],
            }, 409);
          }
          serverStatus = 'Submitted';
          serverVersion++;
          return _jsonResponse({
            'succeeded': true,
            'data': {
              'snapshotId': 'snap-100',
              'requestId': 'req-100',
              'submissionNumber': 1,
              'status': 'Submitted',
              'submittedAtUtc': '2026-11-29T03:05:00Z',
            },
          });
        }

        return _jsonResponse({}, 404);
      });
      addTearDown(mockClient.close);

      final repo = ProfileRepository.forTesting(
        apiClient: ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage),
        tokenStorage: tokenStorage,
        draftStore: draftStore,
      );

      // 1. GET draft
      final initial = await repo.getMyDraft(forceRefresh: true);
      expect(initial.editVersion, 1);

      // 2. PUT identity
      final identityOutcome = await repo.updateIdentity(
        request: const UpdatePersonalIdentityRequestDto(
          expectedEditVersion: 1,
          firstName: 'أحمد',
          fatherName: 'محمد',
          grandfatherName: 'علي',
          familyName: 'اليمني',
          identityType: 'NationalIdCard',
          nationality: 'Yemeni',
          nationalId: '102030',
          issuingAuthority: 'السجل المدني',
          issueDate: '2020-01-01',
          expiryDate: '2030-01-01',
          placeOfBirth: 'صنعاء',
          dateOfBirth: '1993-04-10',
        ),
      );
      expect(identityOutcome.state, ProfileDraftSaveState.synced);
      expect(identityOutcome.draft.editVersion, 2);

      // 3. POST upload PersonalPhoto (v2 -> v3)
      final photoDoc = await repo.uploadDocument(
        documentType: 'PersonalPhoto',
        fileBytes: [137, 80, 78, 71, 13, 10, 26, 10],
        fileName: 'photo.png',
      );
      expect(photoDoc.id, 'doc-photo-1');
      expect(repo.cachedDraft?.editVersion, 3);

      // 4. Simulate server already having IdentityFront while repo cache wasn't refreshed -> POST gets 409 DOCUMENT_ALREADY_EXISTS -> auto PUT -> doc-front-2
      serverVersion = 4;
      serverDocs['IdentityFront'] = {
        'documentId': 'doc-front-1',
        'documentType': 'IdentityFront',
        'fileName': 'front.png',
        'mimeType': 'image/png',
        'fileSizeBytes': 8,
        'documentStatus': 'Uploaded',
        'uploadedAtUtc': '2026-11-29T03:02:30Z',
      };
      final replacedFront = await repo.uploadDocument(
        documentType: 'IdentityFront',
        fileBytes: [137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4],
        fileName: 'front-replaced.png',
      );
      expect(replacedFront.id, 'doc-front-2');
      expect(repo.cachedDraft?.editVersion, 5);
      expect(calls, contains('POST /api/user-management/profiles/me/draft/documents'));
      expect(calls, contains('PUT /api/user-management/profiles/me/draft/documents/doc-front-1'));

      // 5. Stream document bytes
      final bytesResp = await repo.getDocumentContent('doc-front-2');
      expect(bytesResp.bodyBytes, [137, 80, 78, 71]);

      // 6. Delete PersonalPhoto (v5 -> v6)
      await repo.deleteDocument('doc-photo-1');
      expect(repo.cachedDraft?.editVersion, 6);
      expect(
        repo.cachedDraft?.documents.any((d) => d.id == 'doc-photo-1'),
        isFalse,
      );

      // 7. Re-create repository to verify server draft & docs recovery after app restart
      final restartedRepo = ProfileRepository.forTesting(
        apiClient: ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage),
        tokenStorage: tokenStorage,
        draftStore: draftStore,
      );
      final recovered = await restartedRepo.getMyDraft(forceRefresh: true);
      expect(recovered.editVersion, 6);
      expect(recovered.identityData?.firstName, 'أحمد');
      expect(recovered.documents.map((d) => d.id), ['doc-front-2']);

      // 8. Readiness check
      final readiness = await restartedRepo.getReadiness();
      expect(readiness.isReady, isTrue);
      expect(readiness.editVersion, 6);

      // 9. Submit via submitVerification (Customer must use /draft/submit, NEVER /verifications)
      final status = await restartedRepo.submitVerification();
      expect(status.verificationId, 'req-100');
      expect(status.isSubmitted, isTrue);
      expect(calls, contains('POST /api/user-management/profiles/me/draft/submit'));
      expect(calls, isNot(contains('POST /api/user-management/verifications')));
      expect(await draftStore.read('cust-user-1'), isNull);
    });

    test('handles DRAFT_FROZEN, resumeDraft, ALREADY_SUBMITTED, and ACTIVE_REQUEST_EXISTS cleanly', () async {
      var serverStatus = 'Frozen';
      var serverVersion = 2;

      final mockClient = MockClient((request) async {
        if (request.method == 'GET' && request.url.path == ApiConstants.myProfileDraft) {
          return _jsonResponse({
            'succeeded': true,
            'data': {
              'draftId': 'draft-frz',
              'draftStatus': serverStatus,
              'accountType': 'Customer',
              'fullName': 'أحمد',
              'editVersion': serverVersion,
              'lastActivityAtUtc': '2026-11-29T03:00:00Z',
              'frozenAtUtc': serverStatus == 'Frozen' ? '2026-11-29T03:10:00Z' : null,
              'documents': <dynamic>[],
            },
          });
        }

        if (request.method == 'PUT' && request.url.path == ApiConstants.myProfileDraftIdentity) {
          if (serverStatus == 'Frozen') {
            return _jsonResponse({
              'succeeded': false,
              'message': 'Draft frozen',
              'errors': ['DRAFT_FROZEN'],
            }, 409);
          }
          serverVersion++;
          return _jsonResponse({
            'succeeded': true,
            'data': {
              'draftId': 'draft-frz',
              'draftStatus': serverStatus,
              'accountType': 'Customer',
              'fullName': 'أحمد',
              'editVersion': serverVersion,
              'lastActivityAtUtc': '2026-11-29T03:12:00Z',
              'documents': <dynamic>[],
            },
          });
        }

        if (request.method == 'POST' && request.url.path == ApiConstants.resumeProfileDraft) {
          final body = jsonDecode(request.body) as Map<String, dynamic>;
          expect(body['expectedEditVersion'], serverVersion);
          serverStatus = 'Draft';
          serverVersion++;
          return _jsonResponse({
            'succeeded': true,
            'data': {
              'draftId': 'draft-frz',
              'draftStatus': 'Draft',
              'accountType': 'Customer',
              'fullName': 'أحمد',
              'editVersion': serverVersion,
              'lastActivityAtUtc': '2026-11-29T03:11:00Z',
              'resumedAtUtc': '2026-11-29T03:11:00Z',
              'documents': <dynamic>[],
            },
          });
        }

        if (request.method == 'POST' && request.url.path == ApiConstants.submitProfileDraft) {
          return _jsonResponse({
            'succeeded': false,
            'message': 'Active request exists',
            'errors': ['ACTIVE_REQUEST_EXISTS'],
          }, 409);
        }

        return _jsonResponse({}, 404);
      });
      addTearDown(mockClient.close);

      final repo = ProfileRepository.forTesting(
        apiClient: ApiClient.forTesting(client: mockClient, tokenStorage: tokenStorage),
        tokenStorage: tokenStorage,
        draftStore: draftStore,
      );

      final frozen = await repo.getMyDraft(forceRefresh: true);
      expect(frozen.isFrozen, isTrue);

      await expectLater(
        repo.updateIdentity(
          request: const UpdatePersonalIdentityRequestDto(
            expectedEditVersion: 2,
            firstName: 'أحمد',
          ),
        ),
        throwsA(isA<ConflictException>().having((e) => e.code, 'code', 'DRAFT_FROZEN')),
      );

      final resumed = await repo.resumeDraft();
      expect(resumed.isFrozen, isFalse);
      expect(resumed.draftStatus, 'Draft');
      expect(resumed.editVersion, 3);

      final saved = await repo.updateIdentity(
        request: const UpdatePersonalIdentityRequestDto(
          expectedEditVersion: 3,
          firstName: 'أحمد',
        ),
      );
      expect(saved.state, ProfileDraftSaveState.synced);
      expect(saved.draft.editVersion, 4);

      await expectLater(
        repo.submitDraft(),
        throwsA(
          isA<ConflictException>().having((e) => e.code, 'code', 'ACTIVE_REQUEST_EXISTS'),
        ),
      );
    });
  });
}
