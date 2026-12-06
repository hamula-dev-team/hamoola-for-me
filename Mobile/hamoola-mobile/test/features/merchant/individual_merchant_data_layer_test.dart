import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:flutter_application/core/database/app_database.dart';
import 'package:flutter_application/core/database/database_tables.dart';
import 'package:flutter_application/core/database/driver_local_draft_cache.dart';
import 'package:flutter_application/core/network/api_client.dart';
import 'package:flutter_application/core/network/api_constants.dart';
import 'package:flutter_application/core/network/api_exceptions.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/features/auth/data/repositories/registration_repository.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/merchant/data/models/individual_merchant_draft_dtos.dart';
import 'package:flutter_application/features/merchant/data/repositories/merchant_commercial_repository.dart';

http.Response _jsonResponse(Map<String, dynamic> body, [int statusCode = 200]) =>
    http.Response.bytes(
      utf8.encode(jsonEncode(body)),
      statusCode,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );

void main() {
  late SecureTokenStorage tokenStorage;
  late AppDatabase appDb;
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
    appDb = AppDatabase.instance;
    await appDb.close();
    await appDb.initDatabase(isInMemory: true);
    localCache = DriverLocalDraftCache(
      database: appDb,
      secureStorage: tokenStorage,
    );
  });

  tearDown(() async {
    await appDb.close();
  });

  group('IndividualMerchant DTOs JSON Serialization', () {
    test('CommercialMerchantDraftViewDto round-trips JSON cleanly', () {
      final raw = {
        'draftId': 'draft-ind-1',
        'userProfileId': 'prof-ind-1',
        'accountType': 'IndividualMerchant',
        'draftStatus': 'ActionRequired',
        'editVersion': 3,
        'isCommercialApproved': false,
        'individualMerchant': {
          'businessName': 'متجر النور',
          'commercialRegistrationNumber': 'CR-123',
          'issuingOffice': 'مكتب الصناعة',
          'registrationDate': '2024-01-01',
          'renewalOrExpiryDate': '2028-01-01',
          'registeredAddress': 'شارع الزبيري',
          'city': 'صنعاء',
          'taxNumber': 'TAX-123',
        },
        'selectedActivityIds': <String>[],
        'documents': [
          {
            'documentId': 'doc-1',
            'documentType': 'CommercialRegistryPdf',
            'fileName': 'registry.pdf',
            'mimeType': 'application/pdf',
            'fileSizeBytes': 2048,
            'documentStatus': 'Rejected',
            'rejectionReason': 'غير واضح',
            'uploadedAtUtc': '2026-11-30T10:00:00Z',
          },
        ],
        'updatedAtUtc': '2026-11-30T10:05:00Z',
      };

      final dto = CommercialMerchantDraftViewDto.fromJson(raw);
      expect(dto.draftId, 'draft-ind-1');
      expect(dto.isActionRequired, isTrue);
      expect(dto.isEditable, isTrue);
      expect(dto.editVersion, 3);
      expect(dto.individualMerchant?.businessName, 'متجر النور');
      expect(dto.documents, hasLength(1));
      expect(dto.documents.first.isRejected, isTrue);
      expect(dto.documents.first.rejectionReason, 'غير واضح');

      final encoded = dto.toJson();
      final reparsed = CommercialMerchantDraftViewDto.fromJson(encoded);
      expect(reparsed.draftId, dto.draftId);
      expect(reparsed.individualMerchant?.taxNumber, 'TAX-123');
      expect(reparsed.documents.first.documentId, 'doc-1');
    });

    test('UpdateIndividualMerchantDraftRequestDto omits cancelled activity fields', () {
      const req = UpdateIndividualMerchantDraftRequestDto(
        expectedEditVersion: 2,
        businessName: 'متجر السلام',
        commercialRegistrationNumber: 'CR-999',
        city: 'عدن',
      );
      final json = req.toJson();
      expect(json['expectedEditVersion'], 2);
      expect(json['businessName'], 'متجر السلام');
      expect(json.containsKey('primaryActivityCode'), isFalse);
      expect(json.containsKey('businessActivityName'), isFalse);
      expect(json.containsKey('businessDescription'), isFalse);
      expect(json.containsKey('selectedActivityIds'), isFalse);
    });

    test('CommercialDraftReadinessDto & CommercialSubmissionResultDto parse JSON', () {
      final readiness = CommercialDraftReadinessDto.fromJson({
        'isReady': false,
        'draftStatus': 'Draft',
        'editVersion': 2,
        'missingFields': ['taxNumber'],
        'missingDocuments': ['CommercialRegistryPdf'],
        'validationErrors': [],
      });
      expect(readiness.isReady, isFalse);
      expect(readiness.missingFields, ['taxNumber']);
      expect(readiness.missingDocuments, ['CommercialRegistryPdf']);

      final submission = CommercialSubmissionResultDto.fromJson({
        'verificationRequestId': 'vr-1',
        'snapshotId': 'snap-1',
        'submissionNumber': 1,
        'requestStatus': 'Submitted',
        'editVersion': 4,
        'submittedAtUtc': '2026-11-30T12:00:00Z',
      });
      expect(submission.verificationRequestId, 'vr-1');
      expect(submission.requestStatus, 'Submitted');
      expect(submission.editVersion, 4);
    });
  });

  group('RegistrationRepository IndividualMerchant Contract', () {
    test('sends IndividualMerchant and Mobile channel without requesterProfileType', () async {
      final capturedBodies = <Map<String, dynamic>>[];
      final capturedHeaders = <Map<String, String>>[];

      final mockClient = MockClient((request) async {
        capturedHeaders.add(Map<String, String>.from(request.headers));
        capturedBodies.add(jsonDecode(request.body) as Map<String, dynamic>);
        return _jsonResponse({
          'registrationBindingId': 'bind-ind-1',
          'registrationAccessToken': 'tok-ind-1',
          'status': 'PendingOtpVerification',
        });
      });

      final repo = RegistrationRepository.forTesting(
        apiClient: ApiClient.forTesting(
          client: mockClient,
          tokenStorage: tokenStorage,
        ),
        tokenStorage: tokenStorage,
      );

      await repo.startRegistration(
        role: AuthUserRole.merchant,
        fullName: 'تاجر فردي',
        phoneNumber: '+967771234567',
        termsAccepted: true,
      );

      expect(capturedBodies, hasLength(1));
      expect(capturedBodies.first['accountType'], 'IndividualMerchant');
      expect(capturedBodies.first.containsKey('requesterProfileType'), isFalse);
      expect(
        capturedHeaders.first[ApiConstants.headerClientChannel],
        ApiConstants.clientChannelMobile,
      );
    });
  });

  group('MerchantCommercialRepository Operations & Error Mapping', () {
    Map<String, dynamic> sampleDraftJson({
      int editVersion = 1,
      String draftStatus = 'Draft',
      List<Map<String, dynamic>> docs = const [],
    }) =>
        {
          'data': {
            'draftId': 'draft-1',
            'userProfileId': 'prof-1',
            'accountType': 'IndividualMerchant',
            'draftStatus': draftStatus,
            'editVersion': editVersion,
            'isCommercialApproved': false,
            'individualMerchant': {
              'businessName': 'متجر النور',
              'commercialRegistrationNumber': 'CR-101',
            },
            'selectedActivityIds': <String>[],
            'documents': docs,
            'updatedAtUtc': '2026-11-30T11:00:00Z',
          },
        };

    test('supports get, save, upload/replace, delete, preview, readiness, and submit', () async {
      final calls = <String>[];
      final mockClient = MockClient((request) async {
        calls.add('${request.method} ${request.url.path}${request.url.hasQuery ? '?${request.url.query}' : ''}');
        if (request.method == 'GET' &&
            request.url.path == ApiConstants.merchantCommercialDraft) {
          return _jsonResponse(sampleDraftJson(editVersion: 2));
        }
        if (request.method == 'PUT' &&
            request.url.path == ApiConstants.merchantIndividualCommercialDraft) {
          return _jsonResponse(sampleDraftJson(editVersion: 2));
        }
        if (request.method == 'POST' &&
            request.url.path == ApiConstants.merchantCommercialDocuments) {
          return _jsonResponse({
            'data': {
              'documentId': 'doc-99',
              'documentType': 'CommercialRegistryPdf',
              'fileName': 'reg.pdf',
              'mimeType': 'application/pdf',
              'fileSizeBytes': 1024,
              'documentStatus': 'Pending',
              'uploadedAtUtc': '2026-11-30T11:01:00Z',
            },
          });
        }
        if (request.method == 'DELETE' &&
            request.url.path ==
                ApiConstants.deleteMerchantCommercialDocument('doc-99')) {
          expect(request.url.queryParameters['expectedEditVersion'], '2');
          return _jsonResponse(sampleDraftJson(editVersion: 3));
        }
        if (request.method == 'GET' &&
            request.url.path ==
                ApiConstants.userManagementDocumentStream('doc-99')) {
          return http.Response.bytes([1, 2, 3, 4], 200);
        }
        if (request.method == 'GET' &&
            request.url.path == ApiConstants.merchantCommercialReadiness) {
          return _jsonResponse({
            'data': {
              'isReady': true,
              'draftStatus': 'Draft',
              'editVersion': 3,
              'missingFields': <String>[],
              'missingDocuments': <String>[],
              'validationErrors': <String>[],
            },
          });
        }
        if (request.method == 'POST' &&
            request.url.path == ApiConstants.submitMerchantCommercialDraft) {
          return _jsonResponse({
            'data': {
              'verificationRequestId': 'vr-100',
              'snapshotId': 'snap-100',
              'submissionNumber': 1,
              'requestStatus': 'Submitted',
              'editVersion': 4,
              'submittedAtUtc': '2026-11-30T11:05:00Z',
            },
          });
        }
        return _jsonResponse({'message': 'unexpected'}, 404);
      });

      final repo = MerchantCommercialRepository.forTesting(
        apiClient: ApiClient.forTesting(
          client: mockClient,
          tokenStorage: tokenStorage,
        ),
        tokenStorage: tokenStorage,
        localCache: localCache,
      );

      final draft = await repo.getCommercialDraft();
      expect(draft.editVersion, 2);

      final saved = await repo.saveIndividualMerchantDraft(
        const UpdateIndividualMerchantDraftRequestDto(
          expectedEditVersion: 2,
          businessName: 'متجر النور',
        ),
      );
      expect(saved.editVersion, 2);

      final uploaded = await repo.uploadOrReplaceCommercialDocument(
        documentType: 'CommercialRegistryPdf',
        fileBytes: [1, 2, 3],
        fileName: 'reg.pdf',
        contentType: 'application/pdf',
        expectedEditVersion: 2,
      );
      expect(uploaded.document.documentId, 'doc-99');

      final afterDelete = await repo.deleteCommercialDocument(
        documentId: 'doc-99',
        expectedEditVersion: 2,
      );
      expect(afterDelete.editVersion, 3);

      final preview = await repo.previewDocument('doc-99');
      expect(preview.bodyBytes, [1, 2, 3, 4]);

      final readiness = await repo.getReadiness();
      expect(readiness.isReady, isTrue);

      final submitted = await repo.submitCommercialDraft(expectedEditVersion: 3);
      expect(submitted.verificationRequestId, 'vr-100');

      expect(calls, contains('POST /api/user-management/merchants/me/draft/commercial/documents'));
      expect(calls, contains('DELETE /api/user-management/merchants/me/draft/commercial/documents/doc-99?expectedEditVersion=2'));
      expect(calls, contains('GET /api/user-management/documents/doc-99'));
    });

    test('maps CONCURRENCY_CONFLICT, DRAFT_APPROVED, DRAFT_FROZEN, ALREADY_SUBMITTED, DRAFT_NOT_READY, FORBIDDEN_ACCOUNT_TYPE', () async {
      Future<void> expectMapped({
        required int statusCode,
        required String errorCode,
        required Type exceptionType,
        required Future<void> Function(MerchantCommercialRepository repo) act,
      }) async {
        final mockClient = MockClient((_) async => _jsonResponse(
              {
                'message': 'err',
                'errors': [errorCode],
              },
              statusCode,
            ));
        final repo = MerchantCommercialRepository.forTesting(
          apiClient: ApiClient.forTesting(
            client: mockClient,
            tokenStorage: tokenStorage,
          ),
          tokenStorage: tokenStorage,
          localCache: localCache,
        );
        await expectLater(
          () => act(repo),
          throwsA(
            predicate(
              (e) => e.runtimeType == exceptionType && (e as ApiException).code == errorCode,
            ),
          ),
        );
      }

      await expectMapped(
        statusCode: 409,
        errorCode: 'CONCURRENCY_CONFLICT',
        exceptionType: ConflictException,
        act: (r) => r.deleteCommercialDocument(documentId: 'd1', expectedEditVersion: 1),
      );
      await expectMapped(
        statusCode: 409,
        errorCode: 'DRAFT_APPROVED',
        exceptionType: ConflictException,
        act: (r) => r.saveIndividualMerchantDraft(
          const UpdateIndividualMerchantDraftRequestDto(expectedEditVersion: 1),
        ),
      );
      await expectMapped(
        statusCode: 409,
        errorCode: 'DRAFT_FROZEN',
        exceptionType: ConflictException,
        act: (r) => r.saveIndividualMerchantDraft(
          const UpdateIndividualMerchantDraftRequestDto(expectedEditVersion: 1),
        ),
      );
      await expectMapped(
        statusCode: 409,
        errorCode: 'ALREADY_SUBMITTED',
        exceptionType: ConflictException,
        act: (r) => r.saveIndividualMerchantDraft(
          const UpdateIndividualMerchantDraftRequestDto(expectedEditVersion: 1),
        ),
      );
      await expectMapped(
        statusCode: 422,
        errorCode: 'DRAFT_NOT_READY',
        exceptionType: ValidationException,
        act: (r) => r.submitCommercialDraft(expectedEditVersion: 1),
      );
      await expectMapped(
        statusCode: 403,
        errorCode: 'FORBIDDEN_ACCOUNT_TYPE',
        exceptionType: ForbiddenException,
        act: (r) => r.getCommercialDraft(),
      );
    });
  });

  group('Encrypted Local Storage Isolation (Merchant vs Driver)', () {
    test('merchant_commercial is encrypted at rest and isolated from driver_license', () async {
      await localCache.save(
        userId: 'merchant-user-1',
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
        payload: {'licenseNumber': 'DRV-SECRET-1'},
        serverRevision: 2,
      );
      await localCache.save(
        userId: 'merchant-user-1',
        sectionType: DriverLocalDraftCache.sectionMerchantCommercial,
        draftScopeId: DriverLocalDraftCache.defaultMerchantCommercialScope,
        payload: {
          'draftId': 'merch-d1',
          'userProfileId': 'prof-1',
          'accountType': 'IndividualMerchant',
          'draftStatus': 'Draft',
          'editVersion': 5,
          'isCommercialApproved': false,
          'individualMerchant': {
            'businessName': 'متجر سري مشفر',
            'taxNumber': 'TAX-SECRET-99',
          },
          'updatedAtUtc': '2026-11-30T11:00:00Z',
        },
        serverRevision: 5,
      );

      // Verify SQLite stores ciphertext, not plaintext
      final db = await appDb.database;
      final rows = await db.query(
        DatabaseTables.tableDriverDrafts,
        where: '${DatabaseTables.colDriverDraftSectionType} = ?',
        whereArgs: [DriverLocalDraftCache.sectionMerchantCommercial],
      );
      expect(rows, hasLength(1));
      final rawEncrypted = rows.first[DatabaseTables.colDriverDraftEncryptedPayload] as String;
      expect(rawEncrypted.contains('TAX-SECRET-99'), isFalse);
      expect(rawEncrypted.contains('متجر سري مشفر'), isFalse);

      // Verify driver_license remains untouched when merchant_commercial is deleted
      await localCache.delete(
        userId: 'merchant-user-1',
        sectionType: DriverLocalDraftCache.sectionMerchantCommercial,
        draftScopeId: DriverLocalDraftCache.defaultMerchantCommercialScope,
      );
      final driverRead = await localCache.read(
        userId: 'merchant-user-1',
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
      );
      expect(driverRead?.payload['licenseNumber'], 'DRV-SECRET-1');
    });
  });
}
