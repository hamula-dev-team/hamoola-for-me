import 'dart:math';

import 'package:http/http.dart' as http;

import '../../../../core/database/profile_draft_store.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_constants.dart';
import '../../../../core/network/api_exceptions.dart';
import '../../../../core/storage/secure_token_storage.dart';
import '../models/profile_dtos.dart';

enum ProfileDraftSaveState { synced, savedLocally, conflict }

class ProfileDraftSaveOutcome {
  final ProfileDraftSaveState state;
  final ProfileDraftDto draft;
  final ProfileDraftDto? latestServerDraft;

  const ProfileDraftSaveOutcome({
    required this.state,
    required this.draft,
    this.latestServerDraft,
  });
}

/// UserManagement profile and verification integration. The backend is the
/// authority; SQLite stores only an encrypted, account-scoped draft for recovery.
class ProfileRepository {
  static final ProfileRepository instance = ProfileRepository._internal();
  factory ProfileRepository() => instance;

  ProfileRepository._internal({
    ApiClient? apiClient,
    SecureTokenStorage? tokenStorage,
    ProfileDraftStore? draftStore,
  })  : _apiClient = apiClient ?? ApiClient.instance,
        _tokenStorage = tokenStorage ?? SecureTokenStorage.instance,
        _draftStore = draftStore ?? ProfileDraftStore();

  ProfileRepository.forTesting({
    required ApiClient apiClient,
    required SecureTokenStorage tokenStorage,
    required ProfileDraftStore draftStore,
  })  : _apiClient = apiClient,
        _tokenStorage = tokenStorage,
        _draftStore = draftStore;

  final ApiClient _apiClient;
  final SecureTokenStorage _tokenStorage;
  final ProfileDraftStore _draftStore;

  UserProfileViewDto? _cachedProfile;
  ProfileDraftDto? _cachedDraft;
  ProfileDraftDto? _latestServerDraft;
  String? _draftSyncState;

  UserProfileViewDto? get cachedProfile => _cachedProfile;
  ProfileDraftDto? get cachedDraft => _cachedDraft;
  ProfileDraftDto? get latestServerDraft => _latestServerDraft;
  bool get hasDraftConflict => _draftSyncState == 'conflict';
  bool get hasUnsyncedDraft => _draftSyncState == 'pending';

  Future<UserProfileViewDto?> getMyProfile({bool forceRefresh = false}) async {
    if (!forceRefresh && _cachedProfile != null) return _cachedProfile;
    final response = await _apiClient.get(ApiConstants.myProfile);
    final profile = UserProfileViewDto.fromJson(_dataObject(response));
    _cachedProfile = profile;
    await _tokenStorage.saveUserId(profile.userId);
    return profile;
  }

  Future<ProfileDraftDto> getMyDraft({bool forceRefresh = false}) async {
    final userId = await _currentUserId();
    final local = await _draftStore.read(userId);
    final dynamic response;
    try {
      response = await _apiClient.get(ApiConstants.myProfileDraft);
    } on NetworkException {
      if (local != null) {
        final localDraft = _draftFromLocal(local);
        _cachedDraft = localDraft;
        _draftSyncState = local.syncState;
        return localDraft;
      }
      rethrow;
    }
    final remote = ProfileDraftDto.fromJson(_dataObject(response));
    _latestServerDraft = null;

    if (local != null &&
        (local.syncState == 'pending' || local.syncState == 'conflict')) {
      if (remote.isSubmitted || remote.draftStatus == 'Approved') {
        await _recordDraft(userId, remote, state: 'synced');
        return remote;
      }

      final localDraft = _draftFromLocal(local);
      if (local.syncState == 'conflict' ||
          local.serverRevision != remote.editVersion) {
        _latestServerDraft = remote;
        _draftSyncState = 'conflict';
        _cachedDraft = localDraft;
        await _draftStore.updateSyncState(userId, 'conflict');
        return localDraft;
      }

      try {
        final saved = await _putDraft(
          localDraft,
          expectedEditVersion: remote.editVersion,
        );
        await _recordDraft(userId, saved, state: 'synced');
        return saved;
      } on ConflictException catch (error) {
        if (_isConcurrencyConflict(error)) {
          await _captureConflict(userId, localDraft);
          return localDraft;
        }
        if (_hasErrorCode(error, 'DRAFT_APPROVED')) {
          _latestServerDraft = remote;
          _cachedDraft = remote.copyWith(draftStatus: 'Approved');
          throw ConflictException(
            code: 'DRAFT_APPROVED',
            message: 'تم اعتماد الهوية الشخصية نهائياً ولا يمكن تعديلها.',
            errors: error.errors,
          );
        }
    if (_hasErrorCode(error, 'DRAFT_FROZEN')) {
          final frozenLocal = localDraft.copyWith(draftStatus: 'Frozen');
          _latestServerDraft = remote;
          _cachedDraft = frozenLocal;
          _draftSyncState = 'pending';
          return frozenLocal;
        }
        rethrow;
      } on NetworkException {
        _draftSyncState = 'pending';
        _cachedDraft = localDraft;
        return localDraft;
      }
    }

    if (forceRefresh || local == null || local.syncState == 'synced') {
      await _recordDraft(userId, remote, state: 'synced');
      return remote;
    }
    return remote;
  }

  /// Saves structured personal identity fields using `PUT /profiles/me/draft/identity`
  /// with optimistic `expectedEditVersion` and encrypted local recovery fallback.
  Future<ProfileDraftSaveOutcome> updateIdentity({
    required UpdatePersonalIdentityRequestDto request,
    IdentityProfileDataDto? identityData,
    String? fullName,
  }) async {
    final base = _cachedDraft;
    final composedName = [
      request.firstName,
      request.fatherName,
      request.grandfatherName,
      request.familyName,
    ]
        .where((part) => part != null && part.trim().isNotEmpty)
        .map((part) => part!.trim())
        .join(' ');

    final nextIdentity = identityData ??
        IdentityProfileDataDto(
          fullName: fullName ??
              (composedName.isNotEmpty
                  ? composedName
                  : base?.identityData?.fullName),
          firstName: request.firstName ?? base?.identityData?.firstName,
          fatherName: request.fatherName ?? base?.identityData?.fatherName,
          grandfatherName:
              request.grandfatherName ?? base?.identityData?.grandfatherName,
          familyName: request.familyName ?? base?.identityData?.familyName,
          documentType: request.identityType ?? base?.identityData?.documentType,
          nationality: request.nationality ?? base?.identityData?.nationality,
          documentNumber: request.nationalId ?? base?.identityData?.documentNumber,
          issuingAuthority:
              request.issuingAuthority ?? base?.identityData?.issuingAuthority,
          issueDate: request.issueDate ?? base?.identityData?.issueDate,
          expiryDate: request.expiryDate ?? base?.identityData?.expiryDate,
          birthPlace: request.placeOfBirth ?? base?.identityData?.birthPlace,
          birthDate: request.dateOfBirth ?? base?.identityData?.birthDate,
          personalPhotoDocumentId:
              base?.identityData?.personalPhotoDocumentId,
          identityFrontDocumentId:
              base?.identityData?.identityFrontDocumentId,
          identityBackDocumentId: base?.identityData?.identityBackDocumentId,
          selfieDocumentId: base?.identityData?.selfieDocumentId,
        );

    final draftSnapshot = ProfileDraftDto(
      draftId: base?.draftId,
      draftStatus: base?.draftStatus ?? 'Draft',
      accountType: base?.accountType ?? 'Customer',
      revision: request.expectedEditVersion,
      updatedAtUtc: DateTime.now().toUtc(),
      frozenAtUtc: base?.frozenAtUtc,
      resumedAtUtc: base?.resumedAtUtc,
      fullName: fullName ??
          (composedName.isNotEmpty ? composedName : (base?.fullName ?? '')),
      identityData: nextIdentity,
      specializedData: base?.specializedData,
      rejectionInfo: base?.rejectionInfo,
      documents: base?.documents ?? const [],
    );

    return _syncDraftUpdate(
      draftSnapshot,
      expectedEditVersion: request.expectedEditVersion,
      sendRequest: (expectedVersion) async {
        final payload = UpdatePersonalIdentityRequestDto(
          expectedEditVersion: expectedVersion,
          firstName: request.firstName,
          fatherName: request.fatherName,
          grandfatherName: request.grandfatherName,
          familyName: request.familyName,
          identityType: request.identityType,
          nationality: request.nationality,
          nationalId: request.nationalId,
          issuingAuthority: request.issuingAuthority,
          issueDate: request.issueDate,
          expiryDate: request.expiryDate,
          placeOfBirth: request.placeOfBirth,
          dateOfBirth: request.dateOfBirth,
        );
        final response = await _apiClient.put(
          ApiConstants.myProfileDraftIdentity,
          body: payload.toJson(),
        );
        return ProfileDraftDto.fromJson(_dataObject(response));
      },
    );
  }

  /// Saves the encrypted local version first, then performs an optimistic PUT
  /// against the appropriate draft endpoint (`draft/identity` or `draft/specialized`).
  Future<ProfileDraftSaveOutcome> saveDraft(ProfileDraftDto draft) async {
    final expectedEditVersion = _cachedDraft?.editVersion ?? draft.editVersion;
    return _syncDraftUpdate(
      draft,
      expectedEditVersion: expectedEditVersion,
      sendRequest: (version) =>
          _putDraft(draft, expectedEditVersion: version),
    );
  }

  /// Resumes a frozen draft back into editable `Draft` status.
  Future<ProfileDraftDto> resumeDraft({int? expectedEditVersion}) async {
    final userId = await _currentUserId();
    final draft = _cachedDraft;
    final version = expectedEditVersion ?? draft?.editVersion;

    try {
      final response = await _apiClient.post(
        ApiConstants.resumeProfileDraft,
        body: {
          'expectedEditVersion': ?version,
        },
      );
      final resumed = ProfileDraftDto.fromJson(_dataObject(response));
      await _recordDraft(userId, resumed, state: 'synced');
      return resumed;
    } on ConflictException catch (error) {
      if (_isConcurrencyConflict(error) && draft != null) {
        await _captureConflict(userId, draft);
      }
      rethrow;
    }
  }

  /// Evaluates submission readiness without mutating draft state.
  Future<DraftReadinessDto> getReadiness() async {
    final response = await _apiClient.get(ApiConstants.profileDraftReadiness);
    final readiness = DraftReadinessDto.fromJson(_dataObject(response));
    if (_cachedDraft != null &&
        (_cachedDraft!.editVersion != readiness.editVersion ||
            _cachedDraft!.draftStatus != readiness.draftStatus)) {
      _cachedDraft = _cachedDraft!.copyWith(
        revision: readiness.editVersion,
        draftStatus: readiness.draftStatus,
      );
    }
    return readiness;
  }

  /// Conflict choice: use the latest server snapshot and discard the local copy.
  Future<ProfileDraftDto> reloadLatestDraft() async {
    final userId = await _currentUserId();
    final latest = _latestServerDraft ?? await _fetchDraft();
    await _recordDraft(userId, latest, state: 'synced');
    _latestServerDraft = null;
    return latest;
  }

  /// Conflict choice: retain the local content and explicitly base its next save
  /// on the editVersion just shown to the user. No request is sent by this method.
  Future<ProfileDraftDto> keepLocalDraft() async {
    final userId = await _currentUserId();
    final latest = _latestServerDraft ?? await _fetchDraft();
    final local = await _draftStore.read(userId);
    if (local == null) return reloadLatestDraft();
    final rebased =
        _draftFromLocal(local).copyWith(revision: latest.editVersion);
    await _draftStore.save(
      userId: userId,
      payload: rebased.toLocalJson(),
      serverRevision: latest.editVersion,
      syncState: 'pending',
    );
    _cachedDraft = rebased;
    _latestServerDraft = null;
    _draftSyncState = 'pending';
    return rebased;
  }

  /// Compatibility helper for callers that update a single profile section.
  Future<UserProfileViewDto> updateMyProfile({
    required String fullName,
    IdentityProfileDataDto? identityData,
    CommercialRegistryDataDto? commercialRegistryData,
    RepresentativeDataDto? representativeData,
    DriverLicenseDataDto? driverLicenseData,
    DriverVehicleDataDto? vehicleData,
  }) async {
    final existing = _cachedDraft ?? await getMyDraft();
    final updated = ProfileDraftDto(
      draftId: existing.draftId,
      draftStatus: existing.draftStatus,
      accountType: existing.accountType,
      revision: existing.editVersion,
      updatedAtUtc: existing.updatedAtUtc,
      fullName: fullName,
      identityData: identityData ?? existing.identityData,
      specializedData: existing.specializedData,
      rejectionInfo: existing.rejectionInfo,
      commercialRegistryData:
          commercialRegistryData ?? existing.commercialRegistryData,
      representativeData: representativeData ?? existing.representativeData,
      driverLicenseData: driverLicenseData ?? existing.driverLicenseData,
      vehicleData: vehicleData ?? existing.vehicleData,
      documents: existing.documents,
    );
    final outcome = await saveDraft(updated);
    if (outcome.state == ProfileDraftSaveState.conflict) {
      throw ConflictException(
        code: 'CONCURRENCY_CONFLICT',
        message:
            'تغيّرت المسودة على جهاز آخر. اختر النسخة التي تريد متابعتها.',
      );
    }
    if (outcome.state == ProfileDraftSaveState.savedLocally) {
      throw const NetworkException(
        message: 'حُفظت المسودة على هذا الجهاز، وتعذرت مزامنتها مع الخادم.',
      );
    }
    return _profileFromDraft(outcome.draft);
  }

  /// Uploads a document via `POST /profiles/me/draft/documents`, automatically
  /// routing to `PUT /profiles/me/draft/documents/{documentId}` when replacing
  /// an existing active document or on `DOCUMENT_ALREADY_EXISTS`.
  Future<ProfileDocumentDto> uploadDocument({
    required String documentType,
    required List<int> fileBytes,
    required String fileName,
    String? contentType,
    int? expectedEditVersion,
  }) async {
    final draft = _cachedDraft ?? await getMyDraft();
    final userId = await _currentUserId();
    final version = expectedEditVersion ?? draft.editVersion;

    final existingActive = _findActiveDocumentByType(draft, documentType);
    if (existingActive != null) {
      return replaceDocument(
        documentId: existingActive.id,
        fileBytes: fileBytes,
        fileName: fileName,
        contentType: contentType,
        expectedEditVersion: version,
      );
    }

    try {
      final response = await _apiClient.uploadMultipart(
        ApiConstants.profileDraftDocuments,
        method: 'POST',
        fileField: 'file',
        fileBytes: fileBytes,
        fileName: fileName,
        contentType: contentType,
        fields: {
          'documentType': documentType,
          'expectedEditVersion': version.toString(),
        },
      );
      return await _recordUploadedDocument(
        userId: userId,
        draft: draft,
        usedVersion: version,
        response: response,
      );
    } on ConflictException catch (error) {
      if (_hasErrorCode(error, 'DOCUMENT_ALREADY_EXISTS')) {
        final latest = await _fetchDraft();
        await _recordDraft(userId, latest, state: 'synced');
        final existing = _findActiveDocumentByType(latest, documentType);
        if (existing != null) {
          return replaceDocument(
            documentId: existing.id,
            fileBytes: fileBytes,
            fileName: fileName,
            contentType: contentType,
            expectedEditVersion: latest.editVersion,
          );
        }
      }
      await _handleMutationConflict(userId, draft, error);
      rethrow;
    }
  }

  /// Replaces an existing active draft document via `PUT /profiles/me/draft/documents/{documentId}`.
  Future<ProfileDocumentDto> replaceDocument({
    required String documentId,
    required List<int> fileBytes,
    required String fileName,
    String? contentType,
    int? expectedEditVersion,
  }) async {
    final draft = _cachedDraft ?? await getMyDraft();
    final userId = await _currentUserId();
    final version = expectedEditVersion ?? draft.editVersion;

    try {
      final response = await _apiClient.uploadMultipart(
        ApiConstants.replaceProfileDraftDocument(documentId),
        method: 'PUT',
        fileField: 'file',
        fileBytes: fileBytes,
        fileName: fileName,
        contentType: contentType,
        fields: {
          'expectedEditVersion': version.toString(),
        },
      );
      return await _recordUploadedDocument(
        userId: userId,
        draft: draft,
        usedVersion: version,
        response: response,
        replacedDocumentId: documentId,
      );
    } on ConflictException catch (error) {
      await _handleMutationConflict(userId, draft, error);
      rethrow;
    }
  }

  /// Deletes a draft document via `DELETE /profiles/me/draft/documents/{documentId}?expectedEditVersion=`.
  Future<void> deleteDocument(
    String documentId, {
    int? expectedEditVersion,
  }) async {
    final draft = _cachedDraft ?? await getMyDraft();
    final userId = await _currentUserId();
    final version = expectedEditVersion ?? draft.editVersion;

    try {
      await _apiClient.delete(
        ApiConstants.deleteProfileDraftDocument(documentId),
        queryParameters: {'expectedEditVersion': version},
      );
      final updated = draft.copyWith(
        revision: version + 1,
        updatedAtUtc: DateTime.now().toUtc(),
        documents:
            draft.documents.where((item) => item.id != documentId).toList(),
      );
      await _recordDraft(userId, updated, state: 'synced');
    } on ConflictException catch (error) {
      await _handleMutationConflict(userId, draft, error);
      rethrow;
    }
  }

  Future<http.Response> getDocumentContent(String documentId) =>
      _apiClient.getBytes(
        ApiConstants.getProfileDraftDocumentContent(documentId),
      );

  Future<ProfileVerificationStatusDto> getVerificationStatus() async {
    final response = await _apiClient.get(ApiConstants.myVerificationStatus);
    return ProfileVerificationStatusDto.fromJson(_dataObject(response));
  }

  /// Submits the persistent draft for verification review via `POST /profiles/me/draft/submit`.
  Future<SubmitDraftResponseDto> submitDraft({int? expectedEditVersion}) async {
    final draft = _cachedDraft ?? await getMyDraft();
    if (hasUnsyncedDraft || hasDraftConflict) {
      throw const ConflictException(
        code: 'DraftNotSynced',
        message: 'زامن المسودة مع الخادم قبل إرسال طلب التوثيق.',
      );
    }
    final userId = await _currentUserId();
    final version = expectedEditVersion ?? draft.editVersion;

    try {
      final response = await _apiClient.post(
        ApiConstants.submitProfileDraft,
        body: {'expectedEditVersion': version},
      );
      final result = SubmitDraftResponseDto.fromJson(_dataObject(response));
      _cachedDraft = null;
      _draftSyncState = 'synced';
      await _draftStore.delete(userId);
      if (_cachedProfile != null) {
        _cachedProfile = _profileWithVerification(
          _cachedProfile!,
          result.toVerificationStatusDto(),
        );
      }
      return result;
    } on ConflictException catch (error) {
      if (_hasErrorCode(error, 'DRAFT_APPROVED')) {
        _cachedDraft = draft.copyWith(
          revision: expectedEditVersion,
          draftStatus: 'Approved',
        );
        throw ConflictException(
          code: 'DRAFT_APPROVED',
          message: 'تم اعتماد الهوية الشخصية نهائياً ولا يمكن تعديلها.',
          errors: error.errors,
        );
      }
      if (_hasErrorCode(error, 'ALREADY_SUBMITTED') ||
          _hasErrorCode(error, 'ACTIVE_REQUEST_EXISTS')) {
        _cachedDraft = draft.copyWith(draftStatus: 'Submitted');
        _draftSyncState = 'synced';
        await _draftStore.delete(userId);
        final code = _hasErrorCode(error, 'ALREADY_SUBMITTED')
            ? 'ALREADY_SUBMITTED'
            : 'ACTIVE_REQUEST_EXISTS';
        throw ConflictException(
          code: code,
          message: 'تم إرسال طلب التوثيق مسبقاً وهو قيد المراجعة حالياً.',
          errors: error.errors,
        );
      }
      await _handleMutationConflict(userId, draft, error);
      rethrow;
    }
  }

  /// Submits verification via `submitDraft()` for personal identity flows
  /// (`Customer` and `Driver`); keeps legacy fallback strictly for unmigrated
  /// non-identity callers.
  Future<ProfileVerificationStatusDto> submitVerification() async {
    final isIdentityDraftFlow = (_cachedProfile?.isClient ?? false) ||
        (_cachedProfile?.isDriver ?? false) ||
        (_cachedDraft?.accountType == 'Customer') ||
        (_cachedDraft?.accountType == 'Driver') ||
        (_cachedProfile == null && _cachedDraft?.accountType == null);
    if (isIdentityDraftFlow) {
      final submitted = await submitDraft();
      return submitted.toVerificationStatusDto();
    }

    final draft = _cachedDraft ?? await getMyDraft();
    if (hasUnsyncedDraft || hasDraftConflict) {
      throw const ConflictException(
        code: 'DraftNotSynced',
        message: 'زامن المسودة مع الخادم قبل إرسال طلب التوثيق.',
      );
    }
    final userId = await _currentUserId();
    final local = await _draftStore.read(userId);
    final key = await _submissionKey(userId, draft.editVersion, local);
    final response = await _apiClient.post(
      ApiConstants.submitVerification,
      headers: {'Idempotency-Key': key},
    );
    final data = _dataObject(response);
    final status = ProfileVerificationStatusDto.fromJson(data);
    _cachedDraft = null;
    _draftSyncState = 'synced';
    await _draftStore.delete(userId);
    if (_cachedProfile != null) {
      _cachedProfile = _profileWithVerification(_cachedProfile!, status);
    }
    return status;
  }

  void clearCache() {
    _cachedProfile = null;
    _cachedDraft = null;
    _latestServerDraft = null;
    _draftSyncState = null;
  }

  Future<ProfileDraftSaveOutcome> _syncDraftUpdate(
    ProfileDraftDto draft, {
    required int expectedEditVersion,
    required Future<ProfileDraftDto> Function(int expectedVersion) sendRequest,
  }) async {
    final userId = await _currentUserId();
    await _draftStore.save(
      userId: userId,
      payload: draft.toLocalJson(),
      serverRevision: expectedEditVersion,
      syncState: 'pending',
    );
    _cachedDraft = draft.copyWith(revision: expectedEditVersion);
    _draftSyncState = 'pending';

    try {
      final saved = await sendRequest(expectedEditVersion);
      await _recordDraft(userId, saved, state: 'synced');
      return ProfileDraftSaveOutcome(
        state: ProfileDraftSaveState.synced,
        draft: saved,
      );
    } on ConflictException catch (error) {
      if (_isConcurrencyConflict(error)) {
        final localDraft = draft.copyWith(revision: expectedEditVersion);
        final latest = await _captureConflict(userId, localDraft);
        return ProfileDraftSaveOutcome(
          state: ProfileDraftSaveState.conflict,
          draft: localDraft,
          latestServerDraft: latest,
        );
      }
      if (_hasErrorCode(error, 'DRAFT_APPROVED')) {
      _cachedDraft = draft.copyWith(draftStatus: 'Approved');
      throw ConflictException(
        code: 'DRAFT_APPROVED',
        message: 'تم اعتماد الهوية الشخصية نهائياً ولا يمكن تعديلها.',
        errors: error.errors,
      );
    }
    if (_hasErrorCode(error, 'DRAFT_FROZEN')) {
        _cachedDraft =
            draft.copyWith(revision: expectedEditVersion, draftStatus: 'Frozen');
        throw ConflictException(
          code: 'DRAFT_FROZEN',
          message:
              'المسودة مجمدة بسبب عدم النشاط. يرجى استئناف المسودة قبل المتابعة.',
          errors: error.errors,
        );
      }
      if (_hasErrorCode(error, 'DRAFT_APPROVED')) {
        _cachedDraft = draft.copyWith(
          revision: expectedEditVersion,
          draftStatus: 'Approved',
        );
        throw ConflictException(
          code: 'DRAFT_APPROVED',
          message: 'تم اعتماد الهوية الشخصية نهائياً ولا يمكن تعديلها.',
          errors: error.errors,
        );
      }
      if (_hasErrorCode(error, 'ALREADY_SUBMITTED') ||
          _hasErrorCode(error, 'ACTIVE_REQUEST_EXISTS') ||
          _hasErrorCode(error, 'DRAFT_LOCKED')) {
        _cachedDraft = draft.copyWith(
          revision: expectedEditVersion,
          draftStatus: 'Submitted',
        );
      }
      rethrow;
    } on NetworkException {
      return ProfileDraftSaveOutcome(
        state: ProfileDraftSaveState.savedLocally,
        draft: draft.copyWith(revision: expectedEditVersion),
      );
    }
  }

  Future<ProfileDocumentDto> _recordUploadedDocument({
    required String userId,
    required ProfileDraftDto draft,
    required int usedVersion,
    required dynamic response,
    String? replacedDocumentId,
  }) async {
    final data = _dataObject(response);
    final rawDoc = data['document'];
    final Map<String, dynamic> docMap;
    if (rawDoc is Map<String, dynamic>) {
      docMap = rawDoc;
    } else if (data.containsKey('documentId') || data.containsKey('id')) {
      docMap = data;
    } else {
      throw const ServerException(message: 'استجابة رفع المستند غير صالحة.');
    }

    final document = ProfileDocumentDto.fromJson(docMap);
    final updated = draft.copyWith(
      revision: (data['editVersion'] as num?)?.toInt() ??
          (data['revision'] as num?)?.toInt() ??
          (usedVersion + 1),
      updatedAtUtc: DateTime.tryParse(data['updatedAtUtc']?.toString() ?? '') ??
          DateTime.now().toUtc(),
      documents: [
        ...draft.documents.where(
          (item) =>
              item.id != document.id &&
              item.id != replacedDocumentId &&
              item.type != document.type,
        ),
        document,
      ],
    );
    await _recordDraft(userId, updated, state: 'synced');
    return document;
  }

  Future<void> _handleMutationConflict(
    String userId,
    ProfileDraftDto draft,
    ConflictException error,
  ) async {
    if (_isConcurrencyConflict(error)) {
      await _captureConflict(userId, draft);
      return;
    }
    if (_hasErrorCode(error, 'DRAFT_APPROVED')) {
      _cachedDraft = draft.copyWith(draftStatus: 'Approved');
      throw ConflictException(
        code: 'DRAFT_APPROVED',
        message: 'تم اعتماد الهوية الشخصية نهائياً ولا يمكن تعديلها.',
        errors: error.errors,
      );
    }
    if (_hasErrorCode(error, 'DRAFT_FROZEN')) {
      _cachedDraft = draft.copyWith(draftStatus: 'Frozen');
      throw ConflictException(
        code: 'DRAFT_FROZEN',
        message:
            'المسودة مجمدة بسبب عدم النشاط. يرجى استئناف المسودة قبل المتابعة.',
        errors: error.errors,
      );
    }
  }

  ProfileDocumentDto? _findActiveDocumentByType(
    ProfileDraftDto draft,
    String documentType,
  ) {
    for (final doc in draft.documents) {
      if (doc.type == documentType &&
          doc.documentStatus != 'Superseded' &&
          doc.id.isNotEmpty) {
        return doc;
      }
    }
    return null;
  }

  bool _isConcurrencyConflict(ConflictException error) =>
      _hasErrorCode(error, 'CONCURRENCY_CONFLICT') ||
      _hasErrorCode(error, 'DraftRevisionConflict');

  bool _hasErrorCode(ConflictException error, String expectedCode) =>
      error.code == expectedCode ||
      (error.errors?.any((entry) => entry == expectedCode) ?? false);

  Future<ProfileDraftDto> _fetchDraft() async {
    final response = await _apiClient.get(ApiConstants.myProfileDraft);
    return ProfileDraftDto.fromJson(_dataObject(response));
  }

  Future<ProfileDraftDto> _putDraft(
    ProfileDraftDto draft, {
    required int expectedEditVersion,
  }) async {
    final useSpecializedEndpoint =
        draft.specializedData != null && draft.identityData == null;
    if (useSpecializedEndpoint) {
      final response = await _apiClient.put(
        ApiConstants.myProfileDraftSpecialized,
        body: draft.toSpecializedRequestJson(
          expectedEditVersion: expectedEditVersion,
        ),
      );
      return ProfileDraftDto.fromJson(_dataObject(response));
    }

    final response = await _apiClient.put(
      ApiConstants.myProfileDraftIdentity,
      body: draft.toIdentityRequestJson(
        expectedEditVersion: expectedEditVersion,
      ),
    );
    return ProfileDraftDto.fromJson(_dataObject(response));
  }

  Future<ProfileDraftDto> _captureConflict(
    String userId,
    ProfileDraftDto localDraft,
  ) async {
    final latest = await _fetchDraft();
    _latestServerDraft = latest;
    _cachedDraft = localDraft;
    _draftSyncState = 'conflict';
    await _draftStore.save(
      userId: userId,
      payload: localDraft.toLocalJson(),
      serverRevision: localDraft.editVersion,
      syncState: 'conflict',
    );
    return latest;
  }

  Future<void> _recordDraft(
    String userId,
    ProfileDraftDto draft, {
    required String state,
  }) async {
    _cachedDraft = draft;
    _draftSyncState = state;
    _latestServerDraft = null;
    await _draftStore.save(
      userId: userId,
      payload: draft.toLocalJson(),
      serverRevision: draft.editVersion,
      syncState: state,
    );
  }

  ProfileDraftDto _draftFromLocal(LocalProfileDraft local) =>
      ProfileDraftDto.fromJson({
        ...local.payload,
        'editVersion': local.serverRevision,
      });

  Future<String> _currentUserId() async {
    final stored = await _tokenStorage.getUserId();
    if (stored != null && stored.isNotEmpty) return stored;
    final profile = await getMyProfile(forceRefresh: true);
    if (profile == null) {
      throw const UnauthorizedException(message: 'سجّل الدخول أولاً.');
    }
    return profile.userId;
  }

  Map<String, dynamic> _dataObject(dynamic response) {
    if (response is Map<String, dynamic>) {
      final data = response['data'];
      if (data is Map<String, dynamic>) return data;
      return response;
    }
    throw const ServerException(message: 'استجابة غير صالحة من الخادم.');
  }

  Future<String> _submissionKey(
    String userId,
    int revision,
    LocalProfileDraft? local,
  ) async {
    final existingKey = local?.payload['_submissionKey'] as String?;
    final existingRevision = local?.payload['_submissionRevision'] as int?;
    if (existingKey != null && existingRevision == revision) return existingKey;

    final key = _newUuid();
    final payload = <String, dynamic>{
      ...(local?.payload ?? _cachedDraft!.toLocalJson()),
      '_submissionKey': key,
      '_submissionRevision': revision,
    };
    await _draftStore.save(
      userId: userId,
      payload: payload,
      serverRevision: revision,
      syncState: 'synced',
    );
    return key;
  }

  UserProfileViewDto _profileFromDraft(ProfileDraftDto draft) {
    final profile = _cachedProfile;
    if (profile == null) {
      throw const ServerException(message: 'تعذر تحميل ملف الحساب من الخادم.');
    }
    return UserProfileViewDto(
      profileId: profile.profileId,
      userId: profile.userId,
      fullName: draft.fullName,
      accountType: profile.accountType,
      requesterProfileType: profile.requesterProfileType,
      profileType: profile.profileType,
      identityData: draft.identityData,
      commercialRequester: draft.commercialRegistryData,
      representativeData: draft.representativeData,
      driverLicense: draft.driverLicenseData,
      driverVehicle: draft.vehicleData,
      documents: draft.documents,
      verification: profile.verification,
      createdAtUtc: profile.createdAtUtc,
      updatedAtUtc: draft.updatedAtUtc,
    );
  }

  UserProfileViewDto _profileWithVerification(
    UserProfileViewDto profile,
    ProfileVerificationStatusDto verification,
  ) =>
      UserProfileViewDto(
        profileId: profile.profileId,
        userId: profile.userId,
        fullName: profile.fullName,
        accountType: profile.accountType,
        requesterProfileType: profile.requesterProfileType,
        profileType: profile.profileType,
        identityData: profile.identityData,
        commercialRequester: profile.commercialRequester,
        representativeData: profile.representativeData,
        driverLicense: profile.driverLicense,
        driverVehicle: profile.driverVehicle,
        documents: profile.documents,
        verification: verification,
        createdAtUtc: profile.createdAtUtc,
        updatedAtUtc: DateTime.now().toUtc(),
      );

  static String _newUuid() {
    final random = Random.secure();
    final bytes = List<int>.generate(16, (_) => random.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex =
        bytes.map((value) => value.toRadixString(16).padLeft(2, '0')).join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }
}
