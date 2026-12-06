import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/core/database/app_database.dart';
import 'package:flutter_application/core/database/profile_draft_store.dart';
import 'package:flutter_application/core/network/api_client.dart';
import 'package:flutter_application/features/auth/data/models/profile_dtos.dart';
import 'package:flutter_application/features/auth/data/repositories/profile_repository.dart';
import 'package:flutter_application/features/auth/data/repositories/registration_repository.dart';
import 'package:flutter_application/core/network/api_exceptions.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SecureTokenStorage.instance.enableMemoryFallbackForTesting();
  });

  group('Secure profile draft recovery', () {
    test('draft encryption key is stable and has AES-256 length in explicit test storage', () async {
      final storage = SecureTokenStorage.instance;
      final first = await storage.getOrCreateProfileDraftEncryptionKey();
      final second = await storage.getOrCreateProfileDraftEncryptionKey();

      expect(first, hasLength(32));
      expect(second, first);
    });
  });

  group('Registration backend contract', () {
    test('account creation is blocked until the backend OTP step is verified', () async {
      await SecureTokenStorage.instance.clearRegistrationSession();

      await expectLater(
        RegistrationRepository.instance.completeRegistration('StrongPass!123'),
        throwsA(isA<BadRequestException>()),
      );
    });
  });

  group('Profile draft DTO contract', () {
    test('serializes approved transport types as stable wire codes', () {
      const unit = DriverTransportUnitDataDto(
        manufacturer: 'Maker',
        model: 'Model',
        year: 2024,
        plateNumber: '1234',
        chassisNumber: 'CHASSIS-1',
        color: 'أبيض',
        bodyType: 'سطحة مكشوفة',
      );
      const trailer = DriverTransportUnitDataDto(
        trailerType: 'مسطحة',
        year: 2022,
        plateNumber: '5678',
        chassisNumber: 'CHASSIS-2',
        bodyType: 'سطحة مكشوفة',
      );
      const vehicle = DriverVehicleDataDto(
        vehicleType: 'TractorWithTrailer',
        maximumCapacityKg: 24000,
        volumeM3: 61,
        unit: unit,
        trailer: trailer,
      );

      final json = vehicle.toJson();
      expect(json['vehicleType'], 'TractorWithTrailer');
      expect(json['maximumCapacityKg'], 24000);
      expect(json['unit'], isA<Map<String, dynamic>>());
      expect(json['trailer'], isA<Map<String, dynamic>>());
      expect(json.containsKey('cargoTypes'), isFalse);
      expect(json.containsKey('serviceAreas'), isFalse);
    });

    test('stale backend editVersion returns CONCURRENCY_CONFLICT and keeps the local draft', () async {
      final secureValues = <String, String>{};
      final tokenStorage = SecureTokenStorage.forTesting(
        read: (key) async => secureValues[key],
        write: (key, value) async => secureValues[key] = value,
      )..enableMemoryFallbackForTesting();
      await tokenStorage.saveUserId('profile-user-1');

      final appDatabase = AppDatabase.instance;
      await appDatabase.close();
      await appDatabase.initDatabase(isInMemory: true);
      final draftStore = ProfileDraftStore(
        database: appDatabase,
        secureStorage: tokenStorage,
      );

      var draftReads = 0;
      var expectedEditVersion = -1;
      var putPath = '';
      final client = MockClient((request) async {
        if (request.method == 'GET') {
          final editVersion = draftReads++ == 0 ? 4 : 5;
          return http.Response(
            jsonEncode({
              'succeeded': true,
              'data': _draftJson(editVersion: editVersion),
            }),
            200,
            headers: {'content-type': 'application/json'},
          );
        }
        if (request.method == 'PUT') {
          putPath = request.url.path;
          expectedEditVersion =
              (jsonDecode(request.body) as Map<String, dynamic>)['expectedEditVersion']
                  as int;
          return http.Response(
            jsonEncode({
              'succeeded': false,
              'message': 'A newer editVersion exists.',
              'errors': ['CONCURRENCY_CONFLICT'],
            }),
            409,
            headers: {'content-type': 'application/json'},
          );
        }
        return http.Response('{}', 404);
      });
      addTearDown(() async {
        client.close();
        await appDatabase.close();
      });

      final repository = ProfileRepository.forTesting(
        apiClient: ApiClient.forTesting(
          client: client,
          tokenStorage: tokenStorage,
        ),
        tokenStorage: tokenStorage,
        draftStore: draftStore,
      );
      final current = await repository.getMyDraft(forceRefresh: true);
      final outcome = await repository.saveDraft(current.copyWith(fullName: 'Local edit'));

      expect(putPath, '/api/user-management/profiles/me/draft/identity');
      expect(expectedEditVersion, 4);
      expect(outcome.state, ProfileDraftSaveState.conflict);
      expect(outcome.draft.fullName, 'Local edit');
      expect(outcome.latestServerDraft?.editVersion, 5);
      expect(repository.hasDraftConflict, isTrue);

      final retained = await repository.keepLocalDraft();
      expect(retained.fullName, 'Local edit');
      expect(retained.editVersion, 5);
      expect(repository.hasUnsyncedDraft, isTrue);
    });

    test('keeps clarification targets and prior-verification history from the server', () {
      final status = ProfileVerificationStatusDto.fromJson({
        'verificationId': 'verification-1',
        'status': 'ClarificationRequested',
        'submissionNumber': 2,
        'canEdit': true,
        'publicNotes': 'أعد رفع صورة المقطورة.',
        'targetedFields': ['vehicleData.trailer.year'],
        'targetedDocuments': ['TrailerFront'],
        'previousVerificationId': 'verification-0',
      });

      expect(status.isClarificationRequested, isTrue);
      expect(status.targetedFields, ['vehicleData.trailer.year']);
      expect(status.targetedDocuments, ['TrailerFront']);
      expect(status.previousVerificationId, 'verification-0');
    });
  });
}

Map<String, dynamic> _draftJson({required int editVersion}) => {
      'draftId': 'draft-1',
      'draftStatus': 'Draft',
      'accountType': 'Customer',
      'editVersion': editVersion,
      'lastActivityAtUtc': '2026-11-25T10:00:00Z',
      'fullName': 'Server name',
      'commonIdentity': null,
      'specializedData': null,
      'rejectionInfo': null,
      'documents': <dynamic>[],
    };
