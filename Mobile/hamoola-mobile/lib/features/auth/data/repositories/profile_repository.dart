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
    final response = await _apiClient.get(ApiConstants.myProfileDraft);
    final remote = ProfileDraftDto.fromJson(_dataObject(response));
    _latestServerDraft = null;

    if (local != null && (local.syncState == 'pending' || local.syncState == 'conflict')) {
      final localDraft = _draftFromLocal(local);
      if (local.syncState == 'conflict' || local.serverRevision != remote.revision) {
        _latestServerDraft = remote;
        _draftSyncState = 'conflict';
        _cachedDraft = localDraft;
        await _draftStore.updateSyncState(userId, 'conflict');
        return localDraft;
      }

      try {
        final saved = await _putDraft(localDraft, expectedRevision: remote.revision);
        await _recordDraft(userId, saved, state: 'synced');
        return saved;
      } on ConflictException catch (error) {
        if (error.code == 'DraftRevisionConflict') {
          return await _captureConflict(userId, localDraft);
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

  /// Saves the encrypted local version first, then performs an optimistic PUT.
  /// Network failures leave a recoverable local draft and are reported distinctly.
  Future<ProfileDraftSaveOutcome> saveDraft(ProfileDraftDto draft) async {
    final userId = await _currentUserId();
    final expectedRevision = _cachedDraft?.revision ?? draft.revision;
    await _draftStore.save(
      userId: userId,
      payload: draft.toLocalJson(),
      serverRevision: expectedRevision,
      syncState: 'pending',
    );
    _cachedDraft = draft.copyWith(revision: expectedRevision);
    _draftSyncState = 'pending';

    try {
      final saved = await _putDraft(draft, expectedRevision: expectedRevision);
      await _recordDraft(userId, saved, state: 'synced');
      return ProfileDraftSaveOutcome(
        state: ProfileDraftSaveState.synced,
        draft: saved,
      );
    } on ConflictException catch (error) {
      if (error.code != 'DraftRevisionConflict') rethrow;
      final localDraft = draft.copyWith(revision: expectedRevision);
      final latest = await _captureConflict(userId, localDraft);
      return ProfileDraftSaveOutcome(
        state: ProfileDraftSaveState.conflict,
        draft: localDraft,
        latestServerDraft: latest,
      );
    } on NetworkException {
      return ProfileDraftSaveOutcome(
        state: ProfileDraftSaveState.savedLocally,
        draft: draft.copyWith(revision: expectedRevision),
      );
    }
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
  /// on the revision just shown to the user. No request is sent by this method.
  Future<ProfileDraftDto> keepLocalDraft() async {
    final userId = await _currentUserId();
    final latest = _latestServerDraft ?? await _fetchDraft();
    final local = await _draftStore.read(userId);
    if (local == null) return reloadLatestDraft();
    final rebased = _draftFromLocal(local).copyWith(revision: latest.revision);
    await _draftStore.save(
      userId: userId,
      payload: rebased.toLocalJson(),
      serverRevision: latest.revision,
      syncState: 'pending',
    );
    _cachedDraft = rebased;
    _latestServerDraft = null;
    _draftSyncState = 'pending';
    return rebased;
  }

  /// Compatibility helper for callers that update a single profile section.
  /// New form flows should call [saveDraft] and handle its explicit outcome.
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
      revision: existing.revision,
      updatedAtUtc: existing.updatedAtUtc,
      fullName: fullName,
      identityData: identityData ?? existing.identityData,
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
        code: 'DraftRevisionConflict',
        message: 'تغيّرت المسودة على جهاز آخر. اختر النسخة التي تريد متابعتها.',
      );
    }
    if (outcome.state == ProfileDraftSaveState.savedLocally) {
      throw const NetworkException(
        message: 'حُفظت المسودة على هذا الجهاز، وتعذرت مزامنتها مع الخادم.',
      );
    }
    return _profileFromDraft(outcome.draft);
  }

  Future<ProfileDocumentDto> uploadDocument({
    required String documentType,
    required List<int> fileBytes,
    required String fileName,
    String? contentType,
  }) async {
    final draft = _cachedDraft ?? await getMyDraft();
    final userId = await _currentUserId();
    try {
      final response = await _apiClient.uploadMultipart(
        ApiConstants.uploadProfileDraftDocument(documentType),
        fileField: 'file',
        fileBytes: fileBytes,
        fileName: fileName,
        fields: {'expectedRevision': draft.revision.toString()},
      );
      final data = _dataObject(response);
      final documentJson = data['document'] as Map<String, dynamic>?;
      if (documentJson == null) {
        throw const ServerException(message: 'استجابة رفع المستند غير صالحة.');
      }
      final document = ProfileDocumentDto.fromJson(documentJson);
      final updated = draft.copyWith(
        revision: data['revision'] as int? ?? draft.revision + 1,
        updatedAtUtc: DateTime.tryParse(data['updatedAtUtc']?.toString() ?? '') ??
            DateTime.now().toUtc(),
        documents: [
          ...draft.documents.where((item) => item.id != document.id),
          document,
        ],
      );
      await _recordDraft(userId, updated, state: 'synced');
      return document;
    } on ConflictException catch (error) {
      if (error.code == 'DraftRevisionConflict') {
        await _captureConflict(userId, draft);
      }
      rethrow;
    }
  }

  Future<void> deleteDocument(String documentId) async {
    final draft = _cachedDraft ?? await getMyDraft();
    final userId = await _currentUserId();
    try {
      final response = await _apiClient.delete(
        ApiConstants.deleteProfileDraftDocument(documentId),
        queryParameters: {'expectedRevision': draft.revision},
      );
      final data = response == null ? <String, dynamic>{} : _dataObject(response);
      final updated = draft.copyWith(
        revision: data['revision'] as int? ?? draft.revision + 1,
        updatedAtUtc: DateTime.tryParse(data['updatedAtUtc']?.toString() ?? '') ??
            DateTime.now().toUtc(),
        documents: draft.documents.where((item) => item.id != documentId).toList(),
      );
      await _recordDraft(userId, updated, state: 'synced');
    } on ConflictException catch (error) {
      if (error.code == 'DraftRevisionConflict') {
        await _captureConflict(userId, draft);
      }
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

  Future<ProfileVerificationStatusDto> submitVerification() async {
    final draft = _cachedDraft ?? await getMyDraft();
    if (hasUnsyncedDraft || hasDraftConflict) {
      throw const ConflictException(
        code: 'DraftNotSynced',
        message: 'زامن المسودة مع الخادم قبل إرسال طلب التوثيق.',
      );
    }
    final userId = await _currentUserId();
    final local = await _draftStore.read(userId);
    final key = await _submissionKey(userId, draft.revision, local);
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

  Future<ProfileDraftDto> _fetchDraft() async {
    final response = await _apiClient.get(ApiConstants.myProfileDraft);
    return ProfileDraftDto.fromJson(_dataObject(response));
  }

  Future<ProfileDraftDto> _putDraft(
    ProfileDraftDto draft, {
    required int expectedRevision,
  }) async {
    final response = await _apiClient.put(
      ApiConstants.myProfileDraft,
      body: draft.toSaveJson(expectedRevision: expectedRevision),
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
      serverRevision: localDraft.revision,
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
      serverRevision: draft.revision,
      syncState: state,
    );
  }

  ProfileDraftDto _draftFromLocal(LocalProfileDraft local) =>
      ProfileDraftDto.fromJson({
        ...local.payload,
        'revision': local.serverRevision,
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
    final hex = bytes.map((value) => value.toRadixString(16).padLeft(2, '0')).join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }
}
