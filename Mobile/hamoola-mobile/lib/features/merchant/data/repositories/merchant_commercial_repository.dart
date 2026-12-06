import 'package:http/http.dart' as http;

import '../../../../core/database/driver_local_draft_cache.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_constants.dart';
import '../../../../core/network/api_exceptions.dart';
import '../../../../core/storage/secure_token_storage.dart';
import '../models/individual_merchant_draft_dtos.dart';

class MerchantCommercialRepository {
  static final MerchantCommercialRepository instance =
      MerchantCommercialRepository._internal();
  factory MerchantCommercialRepository() => instance;

  MerchantCommercialRepository._internal({
    ApiClient? apiClient,
    SecureTokenStorage? tokenStorage,
    DriverLocalDraftCache? localCache,
  })  : _apiClient = apiClient ?? ApiClient.instance,
        _tokenStorage = tokenStorage ?? SecureTokenStorage.instance,
        _localCache = localCache ?? DriverLocalDraftCache();

  MerchantCommercialRepository.forTesting({
    required ApiClient apiClient,
    required SecureTokenStorage tokenStorage,
    required DriverLocalDraftCache localCache,
  })  : _apiClient = apiClient,
        _tokenStorage = tokenStorage,
        _localCache = localCache;

  final ApiClient _apiClient;
  final SecureTokenStorage _tokenStorage;
  final DriverLocalDraftCache _localCache;

  CommercialMerchantDraftViewDto? _cachedDraft;
  CommercialMerchantDraftViewDto? get cachedDraft => _cachedDraft;

  Future<CommercialMerchantDraftViewDto> getCommercialDraft() async {
    final userId = await _requireUserId();
    try {
      final response =
          await _apiClient.get(ApiConstants.merchantCommercialDraft);
      final remote =
          CommercialMerchantDraftViewDto.fromJson(_dataMap(response));
      await _persistSynced(userId, remote);
      return remote;
    } on NetworkException {
      final local = await _localCache.read(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionMerchantCommercial,
        draftScopeId: DriverLocalDraftCache.defaultMerchantCommercialScope,
      );
      if (local != null) {
        final recovered = CommercialMerchantDraftViewDto.fromJson({
          ...local.payload,
          'editVersion': local.serverRevision,
        });
        _cachedDraft = recovered;
        return recovered;
      }
      rethrow;
    } on ForbiddenException catch (error) {
      throw _mapForbidden(error);
    } on ConflictException catch (error) {
      throw _mapConflict(error);
    }
  }

  Future<CommercialMerchantDraftViewDto> saveIndividualMerchantDraft(
    UpdateIndividualMerchantDraftRequestDto request,
  ) async {
    final userId = await _requireUserId();
    try {
      final response = await _apiClient.put(
        ApiConstants.merchantIndividualCommercialDraft,
        body: request.toJson(),
      );
      final saved =
          CommercialMerchantDraftViewDto.fromJson(_dataMap(response));
      await _persistSynced(userId, saved);
      return saved;
    } on NetworkException {
      final base = _cachedDraft?.toJson() ?? <String, dynamic>{};
      final existingInd = base['individualMerchant'] is Map<String, dynamic>
          ? Map<String, dynamic>.from(
              base['individualMerchant'] as Map<String, dynamic>,
            )
          : <String, dynamic>{};
      final pendingPayload = {
        ...base,
        'individualMerchant': {
          ...existingInd,
          if (request.businessName != null)
            'businessName': request.businessName,
          if (request.commercialRegistrationNumber != null)
            'commercialRegistrationNumber':
                request.commercialRegistrationNumber,
          if (request.issuingOffice != null)
            'issuingOffice': request.issuingOffice,
          if (request.registrationDate != null)
            'registrationDate': request.registrationDate,
          if (request.renewalOrExpiryDate != null)
            'renewalOrExpiryDate': request.renewalOrExpiryDate,
          if (request.registeredAddress != null)
            'registeredAddress': request.registeredAddress,
          if (request.city != null) 'city': request.city,
          if (request.taxNumber != null) 'taxNumber': request.taxNumber,
        },
      };
      await _localCache.save(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionMerchantCommercial,
        draftScopeId: DriverLocalDraftCache.defaultMerchantCommercialScope,
        payload: pendingPayload,
        serverRevision: request.expectedEditVersion,
        syncState: 'pending',
      );
      rethrow;
    } on ForbiddenException catch (error) {
      throw _mapForbidden(error);
    } on ConflictException catch (error) {
      throw _mapConflict(error);
    } on ValidationException catch (error) {
      throw _mapValidation(error);
    }
  }

  /// Uploads or replaces a commercial document using the single POST endpoint
  /// (`/api/user-management/merchants/me/draft/commercial/documents`), then
  /// refreshes the commercial draft so `editVersion` and document list match server state.
  Future<
      ({
        CommercialDraftDocumentDto document,
        CommercialMerchantDraftViewDto latestDraft,
      })> uploadOrReplaceCommercialDocument({
    required String documentType,
    required List<int> fileBytes,
    required String fileName,
    required String contentType,
    required int expectedEditVersion,
  }) async {
    try {
      final response = await _apiClient.uploadMultipart(
        ApiConstants.merchantCommercialDocuments,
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
      final doc = CommercialDraftDocumentDto.fromJson(_dataMap(response));
      final latestDraft = await getCommercialDraft();
      return (document: doc, latestDraft: latestDraft);
    } on ForbiddenException catch (error) {
      throw _mapForbidden(error);
    } on ConflictException catch (error) {
      throw _mapConflict(error);
    } on ValidationException catch (error) {
      throw _mapValidation(error);
    }
  }

  Future<CommercialMerchantDraftViewDto> deleteCommercialDocument({
    required String documentId,
    required int expectedEditVersion,
  }) async {
    final userId = await _requireUserId();
    try {
      final response = await _apiClient.delete(
        ApiConstants.deleteMerchantCommercialDocument(documentId),
        queryParameters: {'expectedEditVersion': expectedEditVersion},
      );
      final updated =
          CommercialMerchantDraftViewDto.fromJson(_dataMap(response));
      await _persistSynced(userId, updated);
      return updated;
    } on ForbiddenException catch (error) {
      throw _mapForbidden(error);
    } on ConflictException catch (error) {
      throw _mapConflict(error);
    }
  }

  Future<http.Response> previewDocument(
    String documentId, {
    bool download = false,
  }) async {
    try {
      return await _apiClient.getBytes(
        ApiConstants.userManagementDocumentStream(documentId),
        queryParameters: download ? {'download': true} : null,
      );
    } on ForbiddenException catch (error) {
      throw _mapForbidden(error);
    }
  }

  Future<CommercialDraftReadinessDto> getReadiness() async {
    try {
      final response =
          await _apiClient.get(ApiConstants.merchantCommercialReadiness);
      return CommercialDraftReadinessDto.fromJson(_dataMap(response));
    } on ForbiddenException catch (error) {
      throw _mapForbidden(error);
    } on ConflictException catch (error) {
      throw _mapConflict(error);
    }
  }

  Future<CommercialSubmissionResultDto> submitCommercialDraft({
    required int expectedEditVersion,
  }) async {
    final userId = await _requireUserId();
    try {
      final response = await _apiClient.post(
        ApiConstants.submitMerchantCommercialDraft,
        body: {'expectedEditVersion': expectedEditVersion},
      );
      final submitted =
          CommercialSubmissionResultDto.fromJson(_dataMap(response));
      await _localCache.delete(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionMerchantCommercial,
        draftScopeId: DriverLocalDraftCache.defaultMerchantCommercialScope,
      );
      _cachedDraft = null;
      return submitted;
    } on ForbiddenException catch (error) {
      throw _mapForbidden(error);
    } on ConflictException catch (error) {
      throw _mapConflict(error);
    } on ValidationException catch (error) {
      throw _mapValidation(error);
    }
  }

  void clearMemoryCache() {
    _cachedDraft = null;
  }

  Future<void> _persistSynced(
    String userId,
    CommercialMerchantDraftViewDto draft,
  ) async {
    _cachedDraft = draft;
    await _localCache.save(
      userId: userId,
      sectionType: DriverLocalDraftCache.sectionMerchantCommercial,
      draftScopeId: DriverLocalDraftCache.defaultMerchantCommercialScope,
      payload: draft.toJson(),
      serverRevision: draft.editVersion,
      syncState: 'synced',
      updatedAtUtc: draft.updatedAtUtc,
    );
  }

  ConflictException _mapConflict(ConflictException error) {
    if (_hasCode(error, 'CONCURRENCY_CONFLICT')) {
      return ConflictException(
        code: 'CONCURRENCY_CONFLICT',
        message: 'تم تعديل المسودة التجارية في جلسة أخرى. يرجى تحديث البيانات والمحاولة مجدداً.',
        errors: error.errors,
      );
    }
    if (_hasCode(error, 'DRAFT_APPROVED')) {
      return ConflictException(
        code: 'DRAFT_APPROVED',
        message: 'تم اعتماد التوثيق التجاري نهائياً ولا يمكن تعديله.',
        errors: error.errors,
      );
    }
    if (_hasCode(error, 'DRAFT_FROZEN')) {
      return ConflictException(
        code: 'DRAFT_FROZEN',
        message: 'المسودة التجارية مجمدة حالياً ولا يمكن تعديلها.',
        errors: error.errors,
      );
    }
    if (_hasCode(error, 'ALREADY_SUBMITTED')) {
      return ConflictException(
        code: 'ALREADY_SUBMITTED',
        message: 'تم إرسال المسودة التجارية للمراجعة ولا يمكن تعديلها حالياً.',
        errors: error.errors,
      );
    }
    if (_hasCode(error, 'DRAFT_NOT_READY')) {
      return ConflictException(
        code: 'DRAFT_NOT_READY',
        message: 'المسودة التجارية غير مكتملة لإرسال طلب التوثيق.',
        errors: error.errors,
      );
    }
    return error;
  }

  ValidationException _mapValidation(ValidationException error) {
    if (_hasCode(error, 'DRAFT_NOT_READY')) {
      return ValidationException(
        code: 'DRAFT_NOT_READY',
        message: 'المسودة التجارية غير مكتملة لإرسال طلب التوثيق.',
        errors: error.errors,
      );
    }
    return error;
  }

  ForbiddenException _mapForbidden(ForbiddenException error) {
    if (_hasCode(error, 'FORBIDDEN_ACCOUNT_TYPE')) {
      return ForbiddenException(
        code: 'FORBIDDEN_ACCOUNT_TYPE',
        message: 'هذا الإجراء غير متاح لنوع الحساب الحالي.',
        errors: error.errors,
      );
    }
    return error;
  }

  bool _hasCode(ApiException error, String target) =>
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
