import 'dart:math';

import 'package:http/http.dart' as http;

import '../../../../core/database/driver_local_draft_cache.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_constants.dart';
import '../../../../core/network/api_exceptions.dart';
import '../../../../core/storage/secure_token_storage.dart';
import '../models/driver_verification_enums.dart';
import '../models/vehicle_draft_dtos.dart';

class DriverVehicleRepository {
  static final DriverVehicleRepository instance =
      DriverVehicleRepository._internal();
  factory DriverVehicleRepository() => instance;

  DriverVehicleRepository._internal({
    ApiClient? apiClient,
    SecureTokenStorage? tokenStorage,
    DriverLocalDraftCache? localCache,
  })  : _apiClient = apiClient ?? ApiClient.instance,
        _tokenStorage = tokenStorage ?? SecureTokenStorage.instance,
        _localCache = localCache ?? DriverLocalDraftCache();

  DriverVehicleRepository.forTesting({
    required ApiClient apiClient,
    required SecureTokenStorage tokenStorage,
    required DriverLocalDraftCache localCache,
  })  : _apiClient = apiClient,
        _tokenStorage = tokenStorage,
        _localCache = localCache;

  final ApiClient _apiClient;
  final SecureTokenStorage _tokenStorage;
  final DriverLocalDraftCache _localCache;

  /// Enforces the exact 4 approved preconditions for showing "إضافة مقطورة لهذه القاطرة".
  static bool canAddTrailerToCombination(
    VehicleCombinationDto combo,
    List<VehicleDraftViewDto> allDrafts,
  ) {
    if (!combo.hasNoTrailer) return false;
    if (combo.isActive) return false;
    if (combo.officialVersion != 0) return false;

    final hasExistingTrailerDraft = allDrafts.any(
      (draft) =>
          draft.draftSubjectType == DraftSubjectType.vehicleTrailer &&
          draft.targetCombinationId == combo.id,
    );
    return !hasExistingTrailerDraft;
  }

  static String generateLocalSlotId() {
    final random = Random.secure();
    final bytes = List<int>.generate(16, (_) => random.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex =
        bytes.map((value) => value.toRadixString(16).padLeft(2, '0')).join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }

  Future<DriverVehiclesOverviewDto> getVehiclesOverview() async {
    final response = await _apiClient.get(ApiConstants.driverVehicles);
    return DriverVehiclesOverviewDto.fromJson(_dataMap(response));
  }

  Future<List<VehicleDraftViewDto>> getDrafts() async {
    final userId = await _requireUserId();
    try {
      final response = await _apiClient.get(ApiConstants.driverVehicleDrafts);
      final items = _dataList(response)
          .whereType<Map<String, dynamic>>()
          .map(VehicleDraftViewDto.fromJson)
          .toList();
      for (final draft in items) {
        if (draft.draftId.isNotEmpty) {
          await _localCache.save(
            userId: userId,
            sectionType: DriverLocalDraftCache.sectionDriverVehicle,
            draftScopeId: draft.draftId,
            payload: draft.toJson(),
            serverRevision: draft.editVersion,
            syncState: 'synced',
          );
        }
      }
      return items;
    } on NetworkException {
      final locals = await _localCache.listSection(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionDriverVehicle,
      );
      if (locals.isNotEmpty) {
        return locals
            .where((l) => l.payload.containsKey('draftId'))
            .map(
              (l) => VehicleDraftViewDto.fromJson({
                ...l.payload,
                'editVersion': l.serverRevision,
              }),
            )
            .toList();
      }
      rethrow;
    }
  }

  Future<VehicleDraftViewDto> createDraft({
    required DraftSubjectType subjectType,
    String? targetVehicleId,
    String? targetCombinationId,
    String? localSlotId,
  }) async {
    final userId = await _requireUserId();
    final response = await _apiClient.post(
      ApiConstants.driverVehicleDrafts,
      body: {
        'draftSubjectType': subjectType.apiValue,
        if (targetVehicleId != null && targetVehicleId.isNotEmpty)
          'targetVehicleId': targetVehicleId,
        if (targetCombinationId != null && targetCombinationId.isNotEmpty)
          'targetCombinationId': targetCombinationId,
      },
    );
    final created = VehicleDraftViewDto.fromJson(_dataMap(response));
    if (localSlotId != null && localSlotId.isNotEmpty && created.draftId.isNotEmpty) {
      await _localCache.replaceScopeId(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionDriverVehicle,
        oldScopeId: localSlotId,
        newScopeId: created.draftId,
        updatedPayload: created.toJson(),
        serverRevision: created.editVersion,
        syncState: 'synced',
      );
    } else if (created.draftId.isNotEmpty) {
      await _localCache.save(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionDriverVehicle,
        draftScopeId: created.draftId,
        payload: created.toJson(),
        serverRevision: created.editVersion,
        syncState: 'synced',
      );
    }
    return created;
  }

  Future<VehicleDraftViewDto> saveDraft({
    required String draftId,
    required UpdateVehicleDraftRequestDto request,
  }) async {
    final userId = await _requireUserId();
    try {
      final response = await _apiClient.put(
        ApiConstants.driverVehicleDraft(draftId),
        body: request.toJson(),
      );
      final saved = VehicleDraftViewDto.fromJson(_dataMap(response));
      await _localCache.save(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionDriverVehicle,
        draftScopeId: draftId,
        payload: saved.toJson(),
        serverRevision: saved.editVersion,
        syncState: 'synced',
      );
      return saved;
    } on NetworkException {
      await _localCache.save(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionDriverVehicle,
        draftScopeId: draftId,
        payload: {
          'payload': request.payload.toJson(),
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

  Future<VehicleReadinessDto> getReadiness(String draftId) async {
    final response = await _apiClient.get(
      ApiConstants.driverVehicleDraftReadiness(draftId),
    );
    return VehicleReadinessDto.fromJson(_dataMap(response));
  }

  Future<({VehicleDocumentDto document, VehicleDraftViewDto? latestDraft})>
      uploadOrReplaceDocument({
    required String draftId,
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
          ApiConstants.replaceDriverVehicleDraftDocument(
            draftId,
            existingDocumentId,
          ),
          method: 'PUT',
          fileField: 'file',
          fileBytes: fileBytes,
          fileName: fileName,
          contentType: contentType,
          fields: {'expectedEditVersion': expectedEditVersion.toString()},
        );
      } else {
        response = await _apiClient.uploadMultipart(
          ApiConstants.driverVehicleDraftDocuments(draftId),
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
      final doc = VehicleDocumentDto.fromJson(_dataMap(response));
      final latest = await _findDraftById(draftId);
      return (document: doc, latestDraft: latest);
    } on ConflictException catch (error) {
      if (_hasCode(error, 'DOCUMENT_ALREADY_EXISTS')) {
        final latest = await _findDraftById(draftId);
        if (latest != null) {
          final existing = _findActiveDocument(latest, documentType);
          if (existing != null) {
            return uploadOrReplaceDocument(
              draftId: draftId,
              documentType: documentType,
              fileBytes: fileBytes,
              fileName: fileName,
              contentType: contentType,
              expectedEditVersion: latest.editVersion,
              existingDocumentId: existing.documentId,
            );
          }
        }
      }
      throw _mapConflict(error);
    }
  }

  Future<VehicleDraftViewDto?> deleteDocument({
    required String draftId,
    required String documentId,
    required int expectedEditVersion,
  }) async {
    try {
      await _apiClient.delete(
        ApiConstants.deleteDriverVehicleDraftDocument(draftId, documentId),
        queryParameters: {'expectedEditVersion': expectedEditVersion},
      );
      return await _findDraftById(draftId);
    } on ConflictException catch (error) {
      throw _mapConflict(error);
    }
  }

  Future<http.Response> streamDocument(
    String draftId,
    String documentId, {
    bool download = false,
  }) =>
      _apiClient.getBytes(
        ApiConstants.getDriverVehicleDraftDocumentStream(draftId, documentId),
        queryParameters: download ? {'download': true} : null,
      );

  Future<SubmitVehicleDraftResponseDto> submitDraft({
    required String draftId,
    required int expectedEditVersion,
    String ownerFullName = '',
    String ownerPhoneNumber = '',
  }) async {
    final userId = await _requireUserId();
    try {
      final response = await _apiClient.post(
        ApiConstants.submitDriverVehicleDraft(draftId),
        body: {
          'expectedEditVersion': expectedEditVersion,
          'ownerFullName': ownerFullName,
          'ownerPhoneNumber': ownerPhoneNumber,
        },
      );
      final submitted =
          SubmitVehicleDraftResponseDto.fromJson(_dataMap(response));
      await _localCache.delete(
        userId: userId,
        sectionType: DriverLocalDraftCache.sectionDriverVehicle,
        draftScopeId: draftId,
      );
      return submitted;
    } on ConflictException catch (error) {
      throw _mapConflict(error);
    }
  }

  Future<VehicleDraftViewDto?> _findDraftById(String draftId) async {
    final all = await getDrafts();
    for (final d in all) {
      if (d.draftId == draftId) return d;
    }
    return null;
  }

  VehicleDocumentDto? _findActiveDocument(
    VehicleDraftViewDto draft,
    String documentType,
  ) {
    for (final doc in draft.documents) {
      if (doc.documentType == documentType &&
          doc.documentStatus != 'Superseded' &&
          doc.documentId.isNotEmpty) {
        return doc;
      }
    }
    return null;
  }

  ConflictException _mapConflict(ConflictException error) {
    if (_hasCode(error, 'DRAFT_APPROVED')) {
      return ConflictException(
        code: 'DRAFT_APPROVED',
        message: 'تم اعتماد هذه المركبة نهائياً ولا يمكن تعديلها.',
        errors: error.errors,
      );
    }
    if (_hasCode(error, 'DRAFT_FROZEN')) {
      return ConflictException(
        code: 'DRAFT_FROZEN',
        message: 'مسودة المركبة مجمدة حالياً للمعاينة فقط.',
        errors: error.errors,
      );
    }
    if (_hasCode(error, 'DRAFT_LOCKED') ||
        _hasCode(error, 'DRAFT_ALREADY_SUBMITTED')) {
      return ConflictException(
        code: error.code,
        message: 'مسودة المركبة مرسلة وقيد المراجعة ولا يمكن تعديلها حالياً.',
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

  List<dynamic> _dataList(dynamic response) {
    if (response is List) return response;
    if (response is Map<String, dynamic>) {
      final data = response['data'];
      if (data is List) return data;
    }
    return const [];
  }
}
