import 'package:http/http.dart' as http;

import '../../../../core/database/driver_local_draft_cache.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_constants.dart';
import '../../../../core/network/api_exceptions.dart';
import '../../../../core/storage/secure_token_storage.dart';
import '../../../auth/data/models/profile_dtos.dart';
import '../models/driver_license_draft_dtos.dart';
import '../models/driver_operational_eligibility_dto.dart';
import '../models/driver_verification_enums.dart';

class DriverLicenseRepository {
  static final DriverLicenseRepository instance =
      DriverLicenseRepository._internal();
  factory DriverLicenseRepository() => instance;

  DriverLicenseRepository._internal({
    ApiClient? apiClient,
    SecureTokenStorage? tokenStorage,
    DriverLocalDraftCache? localCache,
  })  : _apiClient = apiClient ?? ApiClient.instance,
        _tokenStorage = tokenStorage ?? SecureTokenStorage.instance,
        _localCache = localCache ?? DriverLocalDraftCache();

  DriverLicenseRepository.forTesting({
    required ApiClient apiClient,
    required SecureTokenStorage tokenStorage,
    required DriverLocalDraftCache localCache,
  })  : _apiClient = apiClient,
        _tokenStorage = tokenStorage,
        _localCache = localCache;

  final ApiClient _apiClient;
  final SecureTokenStorage _tokenStorage;
  final DriverLocalDraftCache _localCache;

  DriverLicenseDraftViewDto? _cachedDraft;
  DriverOperationalEligibilityDto? _cachedEligibility;

  DriverLicenseDraftViewDto? get cachedDraft => _cachedDraft;
  DriverOperationalEligibilityDto? get cachedEligibility => _cachedEligibility;

  Future<DriverLicenseDraftViewDto> getDraft({bool forceRefresh = false}) async {
    final userId = await _requireUserId();
    try {
      final response = await _apiClient.get(ApiConstants.driverLicenseDraft);
      final remote = DriverLicenseDraftViewDto.fromJson(_dataMap(response));
      await _persistSynced(userId, remote);
      return remote;
    } on NetworkException {
      final local = await _localCache.read(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
      );
      if (local != null) {
        final recovered = _draftFromLocal(local, userId);
        _cachedDraft = recovered;
        return recovered;
      }
      rethrow;
    }
  }

  Future<DriverLicenseDraftViewDto> saveDraft(
    UpdateDriverLicenseDraftRequestDto request,
  ) async {
    final userId = await _requireUserId();
    try {
      final response = await _apiClient.put(
        ApiConstants.driverLicenseDraft,
        body: request.toJson(),
      );
      final saved = DriverLicenseDraftViewDto.fromJson(_dataMap(response));
      await _persistSynced(userId, saved);
      return saved;
    } on NetworkException {
      await _localCache.save(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
        payload: {
          ...?_cachedDraft?.toJson(),
          'licenseNumber': request.licenseNumber,
          if (request.licenseType != null)
            'licenseType': request.licenseType!.apiValue,
          'issueDate': request.issueDate,
          'expiryDate': request.expiryDate,
          'issuingAuthority': request.issuingAuthority,
          '_editedDirectly': true,
        },
        serverRevision: request.expectedEditVersion,
        syncState: 'pending',
      );
      rethrow;
    } on ConflictException catch (error) {
      throw _mapConflict(error);
    }
  }

  Future<DriverLicenseReadinessDto> getReadiness() async {
    final response = await _apiClient.get(ApiConstants.driverLicenseReadiness);
    return DriverLicenseReadinessDto.fromJson(_dataMap(response));
  }

  /// Uploads via `POST /documents` or replaces via `PUT /documents/{documentId}`
  /// when an active non-pending document already exists, followed by `GET` sync
  /// so `editVersion` and `pendingUploadOperations` stay authoritative.
  Future<({ProfileDocumentDto document, DriverLicenseDraftViewDto latestDraft})>
      uploadOrReplaceDocument({
    required String documentType,
    required List<int> fileBytes,
    required String fileName,
    required String contentType,
    required int expectedEditVersion,
    String? existingDocumentId,
  }) async {
    try {
      final dynamic response;
      if (existingDocumentId != null && existingDocumentId.isNotEmpty) {
        response = await _apiClient.uploadMultipart(
          ApiConstants.replaceDriverLicenseDocument(existingDocumentId),
          method: 'PUT',
          fileField: 'file',
          fileBytes: fileBytes,
          fileName: fileName,
          contentType: contentType,
          fields: {'expectedEditVersion': expectedEditVersion.toString()},
        );
      } else {
        response = await _apiClient.uploadMultipart(
          ApiConstants.driverLicenseDocuments,
          method: 'POST',
          fileField: 'file',
          fileBytes: fileBytes,
          fileName: fileName,
          contentType: contentType,
          fields: {
            'documentType': documentType,
            'expectedEditVersion': expectedEditVersion.toString(),
          },
        );
      }
      final doc = ProfileDocumentDto.fromJson(_dataMap(response));
      final refreshed = await getDraft(forceRefresh: true);
      return (document: doc, latestDraft: refreshed);
    } on ConflictException catch (error) {
      if (_hasCode(error, 'DOCUMENT_ALREADY_EXISTS')) {
        final refreshed = await getDraft(forceRefresh: true);
        final match = _findActiveDocument(refreshed, documentType);
        if (match != null) {
          return uploadOrReplaceDocument(
            documentType: documentType,
            fileBytes: fileBytes,
            fileName: fileName,
            contentType: contentType,
            expectedEditVersion: refreshed.editVersion,
            existingDocumentId: match.id,
          );
        }
      }
      throw _mapConflict(error);
    }
  }

  Future<DriverLicenseDraftViewDto> deleteDocument({
    required String documentId,
    required int expectedEditVersion,
  }) async {
    try {
      await _apiClient.delete(
        ApiConstants.deleteDriverLicenseDocument(documentId),
        queryParameters: {'expectedEditVersion': expectedEditVersion},
      );
      return await getDraft(forceRefresh: true);
    } on ConflictException catch (error) {
      throw _mapConflict(error);
    }
  }

  Future<http.Response> streamDocument(
    String documentId, {
    bool download = false,
  }) =>
      _apiClient.getBytes(
        ApiConstants.getDriverLicenseDocumentStream(documentId),
        queryParameters: download ? {'download': true} : null,
      );

  Future<SubmitDriverLicenseDraftResponseDto> submitDraft({
    required int expectedEditVersion,
  }) async {
    final userId = await _requireUserId();
    try {
      final response = await _apiClient.post(
        ApiConstants.submitDriverLicenseDraft,
        body: {'expectedEditVersion': expectedEditVersion},
      );
      final submitted =
          SubmitDriverLicenseDraftResponseDto.fromJson(_dataMap(response));
      await _localCache.delete(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionDriverLicense,
        draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
      );
      return submitted;
    } on ConflictException catch (error) {
      throw _mapConflict(error);
    }
  }

  Future<DriverOperationalEligibilityDto> getOperationalEligibility({
    bool forceRefresh = true,
  }) async {
    if (!forceRefresh && _cachedEligibility != null) {
      return _cachedEligibility!;
    }
    final response =
        await _apiClient.get(ApiConstants.driverOperationalEligibility);
    final eligibility =
        DriverOperationalEligibilityDto.fromJson(_dataMap(response));
    _cachedEligibility = eligibility;
    return eligibility;
  }

  void clearCache() {
    _cachedDraft = null;
    _cachedEligibility = null;
  }

  Future<void> _persistSynced(
    String userId,
    DriverLicenseDraftViewDto draft,
  ) async {
    _cachedDraft = draft;
    await _localCache.save(
      userId: userId,
      sectionType: DriverLocalDraftCache.sectionDriverLicense,
      draftScopeId: DriverLocalDraftCache.defaultLicenseScope,
      payload: draft.toJson(),
      serverRevision: draft.editVersion,
      syncState: 'synced',
      updatedAtUtc: draft.lastActivityAtUtc,
    );
  }

  DriverLicenseDraftViewDto _draftFromLocal(
    LocalDriverDraft local,
    String userId,
  ) {
    final payload = local.payload;
    if (payload.containsKey('draftId')) {
      return DriverLicenseDraftViewDto.fromJson({
        ...payload,
        'editVersion': local.serverRevision,
      });
    }
    final migratedRaw = payload['licenseData'];
    final map = migratedRaw is Map<String, dynamic>
        ? migratedRaw
        : payload;
    return DriverLicenseDraftViewDto(
      draftId: '',
      userProfileId: userId,
      draftStatus: 'Draft',
      licenseNumber: map['licenseNumber']?.toString(),
      licenseType: DriverLicenseType.tryParse(
        map['licenseType']?.toString() ?? map['category']?.toString(),
      ),
      issueDate: map['issueDate']?.toString(),
      expiryDate: map['expiryDate']?.toString(),
      issuingAuthority: map['issuingAuthority']?.toString(),
      editVersion: local.serverRevision > 0 ? local.serverRevision : 1,
      lastActivityAtUtc: local.updatedAt,
    );
  }

  ProfileDocumentDto? _findActiveDocument(
    DriverLicenseDraftViewDto draft,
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

  ConflictException _mapConflict(ConflictException error) {
    if (_hasCode(error, 'DRAFT_APPROVED')) {
      return ConflictException(
        code: 'DRAFT_APPROVED',
        message: 'تم اعتماد رخصة القيادة نهائياً ولا يمكن تعديلها.',
        errors: error.errors,
      );
    }
    if (_hasCode(error, 'DRAFT_FROZEN')) {
      return ConflictException(
        code: 'DRAFT_FROZEN',
        message: 'مسودة رخصة القيادة مجمدة حالياً للمعاينة فقط.',
        errors: error.errors,
      );
    }
    if (_hasCode(error, 'DRAFT_LOCKED') ||
        _hasCode(error, 'DRAFT_ALREADY_SUBMITTED')) {
      return ConflictException(
        code: error.code,
        message: 'مسودة رخصة القيادة مرسلة وقيد المراجعة ولا يمكن تعديلها حالياً.',
        errors: error.errors,
      );
    }
    return error;
  }

  bool _hasCode(ConflictException error, String target) =>
      error.code == target ||
      (error.errors?.any((e) => e == target) ?? false);

  Future<String> _requireUserId() async {
    final userId = await _tokenStorage.getUserId();
    if (userId == null || userId.trim().isEmpty) {
      throw const UnauthorizedException(message: 'يلزم تسجيل الدخول أولاً.');
    }
    return userId.trim();
  }

  Map<String, dynamic> _dataMap(dynamic response) {
    if (response is Map<String, dynamic>) {
      final data = response['data'];
      if (data is Map<String, dynamic>) return data;
      return response;
    }
    throw const ServerException(message: 'استجابة غير صالحة من الخادم.');
  }
}
