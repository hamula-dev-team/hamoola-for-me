import 'driver_verification_enums.dart';

class VehicleDraftPayloadDto {
  final VehicleType? vehicleType;
  final String? make;
  final String? model;
  final int? manufactureYear;
  final String? plateNumber;
  final String? chassisNumber;
  final String? color;
  final TrailerType? trailerType;
  final VehicleBodyType? bodyType;
  final double? maxPayload;
  final PayloadUnit? payloadUnit;
  final double? volumeCapacityCubicMeters;
  final String? registrationCardNumber;
  final String? registrationIssuingAuthority;
  final String? registrationIssueDate;
  final String? registrationExpiryDate;
  final OwnershipProofType? ownershipProofType;

  const VehicleDraftPayloadDto({
    this.vehicleType,
    this.make,
    this.model,
    this.manufactureYear,
    this.plateNumber,
    this.chassisNumber,
    this.color,
    this.trailerType,
    this.bodyType,
    this.maxPayload,
    this.payloadUnit,
    this.volumeCapacityCubicMeters,
    this.registrationCardNumber,
    this.registrationIssuingAuthority,
    this.registrationIssueDate,
    this.registrationExpiryDate,
    this.ownershipProofType,
  });

  factory VehicleDraftPayloadDto.fromJson(Map<String, dynamic> json) =>
      VehicleDraftPayloadDto(
        vehicleType: VehicleType.tryParse(json['vehicleType']?.toString()),
        make: json['make']?.toString(),
        model: json['model']?.toString(),
        manufactureYear: (json['manufactureYear'] as num?)?.toInt(),
        plateNumber: json['plateNumber']?.toString(),
        chassisNumber: json['chassisNumber']?.toString(),
        color: json['color']?.toString(),
        trailerType: TrailerType.tryParse(json['trailerType']?.toString()),
        bodyType: VehicleBodyType.tryParse(json['bodyType']?.toString()),
        maxPayload: (json['maxPayload'] as num?)?.toDouble(),
        payloadUnit: PayloadUnit.tryParse(json['payloadUnit']?.toString()),
        volumeCapacityCubicMeters:
            (json['volumeCapacityCubicMeters'] as num?)?.toDouble(),
        registrationCardNumber: json['registrationCardNumber']?.toString(),
        registrationIssuingAuthority:
            json['registrationIssuingAuthority']?.toString(),
        registrationIssueDate: json['registrationIssueDate']?.toString(),
        registrationExpiryDate: json['registrationExpiryDate']?.toString(),
        ownershipProofType: OwnershipProofType.tryParse(
          json['ownershipProofType']?.toString(),
        ),
      );

  Map<String, dynamic> toJson() => {
        if (vehicleType != null) 'vehicleType': vehicleType!.apiValue,
        if (make != null && make!.trim().isNotEmpty) 'make': make!.trim(),
        if (model != null && model!.trim().isNotEmpty) 'model': model!.trim(),
        if (manufactureYear != null) 'manufactureYear': manufactureYear,
        if (plateNumber != null && plateNumber!.trim().isNotEmpty)
          'plateNumber': plateNumber!.trim(),
        if (chassisNumber != null && chassisNumber!.trim().isNotEmpty)
          'chassisNumber': chassisNumber!.trim(),
        if (color != null && color!.trim().isNotEmpty) 'color': color!.trim(),
        if (trailerType != null) 'trailerType': trailerType!.apiValue,
        if (bodyType != null) 'bodyType': bodyType!.apiValue,
        if (maxPayload != null) 'maxPayload': maxPayload,
        if (payloadUnit != null) 'payloadUnit': payloadUnit!.apiValue,
        if (volumeCapacityCubicMeters != null)
          'volumeCapacityCubicMeters': volumeCapacityCubicMeters,
        if (registrationCardNumber != null &&
            registrationCardNumber!.trim().isNotEmpty)
          'registrationCardNumber': registrationCardNumber!.trim(),
        if (registrationIssuingAuthority != null &&
            registrationIssuingAuthority!.trim().isNotEmpty)
          'registrationIssuingAuthority': registrationIssuingAuthority!.trim(),
        if (registrationIssueDate != null &&
            registrationIssueDate!.trim().isNotEmpty)
          'registrationIssueDate': registrationIssueDate!.trim(),
        if (registrationExpiryDate != null &&
            registrationExpiryDate!.trim().isNotEmpty)
          'registrationExpiryDate': registrationExpiryDate!.trim(),
        if (ownershipProofType != null)
          'ownershipProofType': ownershipProofType!.apiValue,
      };
}

class VehicleDocumentDto {
  final String documentId;
  final String documentType;
  final String fileName;
  final String mimeType;
  final int fileSizeBytes;
  final String documentStatus;
  final String? rejectionReason;
  final DateTime updatedAtUtc;

  const VehicleDocumentDto({
    required this.documentId,
    required this.documentType,
    required this.fileName,
    required this.mimeType,
    required this.fileSizeBytes,
    required this.documentStatus,
    this.rejectionReason,
    required this.updatedAtUtc,
  });

  factory VehicleDocumentDto.fromJson(Map<String, dynamic> json) =>
      VehicleDocumentDto(
        documentId: (json['documentId'] ?? json['id'])?.toString() ?? '',
        documentType: json['documentType']?.toString() ?? '',
        fileName: json['fileName']?.toString() ?? '',
        mimeType: json['mimeType']?.toString() ?? 'application/octet-stream',
        fileSizeBytes: (json['fileSizeBytes'] as num?)?.toInt() ?? 0,
        documentStatus: json['documentStatus']?.toString() ?? 'Uploaded',
        rejectionReason: json['rejectionReason']?.toString(),
        updatedAtUtc:
            DateTime.tryParse(json['updatedAtUtc']?.toString() ?? '')?.toUtc() ??
                DateTime.now().toUtc(),
      );

  Map<String, dynamic> toJson() => {
        'documentId': documentId,
        'documentType': documentType,
        'fileName': fileName,
        'mimeType': mimeType,
        'fileSizeBytes': fileSizeBytes,
        'documentStatus': documentStatus,
        if (rejectionReason != null) 'rejectionReason': rejectionReason,
        'updatedAtUtc': updatedAtUtc.toUtc().toIso8601String(),
      };
}

class VehicleDraftViewDto {
  final String draftId;
  final String ownerUserProfileId;
  final DraftSubjectType draftSubjectType;
  final String? targetVehicleId;
  final String? targetCombinationId;
  final String draftStatus;
  final VehicleDraftPayloadDto? payload;
  final int editVersion;
  final List<VehicleDocumentDto> documents;
  final String? rejectionReasonSummary;

  const VehicleDraftViewDto({
    required this.draftId,
    required this.ownerUserProfileId,
    required this.draftSubjectType,
    this.targetVehicleId,
    this.targetCombinationId,
    required this.draftStatus,
    this.payload,
    required this.editVersion,
    this.documents = const [],
    this.rejectionReasonSummary,
  });

  bool get isSubmitted =>
      draftStatus == 'Submitted' || draftStatus == 'UnderReview';
  bool get isFrozen => draftStatus == 'Frozen';
  bool get isApproved => draftStatus == 'Approved';
  bool get isActionRequired => draftStatus == 'ActionRequired';
  bool get isEditable =>
      draftStatus == 'Draft' || draftStatus == 'ActionRequired';

  factory VehicleDraftViewDto.fromJson(Map<String, dynamic> json) =>
      VehicleDraftViewDto(
        draftId: json['draftId']?.toString() ?? '',
        ownerUserProfileId: json['ownerUserProfileId']?.toString() ?? '',
        draftSubjectType: DraftSubjectType.tryParse(
              json['draftSubjectType']?.toString(),
            ) ??
            DraftSubjectType.vehicleIntegrated,
        targetVehicleId: json['targetVehicleId']?.toString(),
        targetCombinationId: json['targetCombinationId']?.toString(),
        draftStatus: json['draftStatus']?.toString() ?? 'Draft',
        payload: json['payload'] is Map<String, dynamic>
            ? VehicleDraftPayloadDto.fromJson(
                json['payload'] as Map<String, dynamic>,
              )
            : null,
        editVersion: (json['editVersion'] as num?)?.toInt() ?? 1,
        documents: (json['documents'] as List<dynamic>?)
                ?.whereType<Map<String, dynamic>>()
                .map(VehicleDocumentDto.fromJson)
                .toList() ??
            const [],
        rejectionReasonSummary: json['rejectionReasonSummary']?.toString(),
      );

  Map<String, dynamic> toJson() => {
        'draftId': draftId,
        'ownerUserProfileId': ownerUserProfileId,
        'draftSubjectType': draftSubjectType.apiValue,
        if (targetVehicleId != null) 'targetVehicleId': targetVehicleId,
        if (targetCombinationId != null)
          'targetCombinationId': targetCombinationId,
        'draftStatus': draftStatus,
        if (payload != null) 'payload': payload!.toJson(),
        'editVersion': editVersion,
        'documents': documents.map((d) => d.toJson()).toList(),
        if (rejectionReasonSummary != null)
          'rejectionReasonSummary': rejectionReasonSummary,
      };
}

class UpdateVehicleDraftRequestDto {
  final int expectedEditVersion;
  final VehicleDraftPayloadDto payload;

  const UpdateVehicleDraftRequestDto({
    required this.expectedEditVersion,
    required this.payload,
  });

  Map<String, dynamic> toJson() => {
        'expectedEditVersion': expectedEditVersion,
        ...payload.toJson(),
      };
}

class VehicleReadinessDto {
  final bool isReady;
  final List<String> missingFields;
  final List<String> missingDocuments;
  final List<String> rejectedDocumentsToReplace;
  final List<String> validationErrors;

  const VehicleReadinessDto({
    required this.isReady,
    this.missingFields = const [],
    this.missingDocuments = const [],
    this.rejectedDocumentsToReplace = const [],
    this.validationErrors = const [],
  });

  factory VehicleReadinessDto.fromJson(Map<String, dynamic> json) =>
      VehicleReadinessDto(
        isReady: json['isReady'] as bool? ?? false,
        missingFields: (json['missingFields'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList() ??
            const [],
        missingDocuments: (json['missingDocuments'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList() ??
            const [],
        rejectedDocumentsToReplace:
            (json['rejectedDocumentsToReplace'] as List<dynamic>?)
                    ?.map((e) => e.toString())
                    .toList() ??
                const [],
        validationErrors: (json['validationErrors'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList() ??
            const [],
      );
}

class SubmitVehicleDraftResponseDto {
  final String snapshotId;
  final String requestId;
  final String? verificationCaseId;
  final String? vehicleCombinationId;
  final DraftSubjectType draftSubjectType;
  final String status;
  final int submissionNumber;

  const SubmitVehicleDraftResponseDto({
    required this.snapshotId,
    required this.requestId,
    this.verificationCaseId,
    this.vehicleCombinationId,
    required this.draftSubjectType,
    required this.status,
    required this.submissionNumber,
  });

  factory SubmitVehicleDraftResponseDto.fromJson(Map<String, dynamic> json) =>
      SubmitVehicleDraftResponseDto(
        snapshotId: json['snapshotId']?.toString() ?? '',
        requestId: json['requestId']?.toString() ?? '',
        verificationCaseId: json['verificationCaseId']?.toString(),
        vehicleCombinationId: json['vehicleCombinationId']?.toString(),
        draftSubjectType: DraftSubjectType.tryParse(
              json['draftSubjectType']?.toString(),
            ) ??
            DraftSubjectType.vehicleIntegrated,
        status: json['status']?.toString() ?? 'Submitted',
        submissionNumber: (json['submissionNumber'] as num?)?.toInt() ?? 1,
      );
}

class VehicleRecordDto {
  final String id;
  final String unitRole;
  final VehicleType? vehicleType;
  final String? make;
  final String? model;
  final int manufactureYear;
  final String plateNumber;
  final String chassisNumber;
  final String? color;
  final TrailerType? trailerType;
  final VehicleBodyType? bodyType;
  final double maxPayloadKg;
  final PayloadUnit? inputPayloadUnit;
  final double volumeCapacityCubicMeters;
  final bool isApproved;
  final bool isActive;
  final int officialVersion;

  const VehicleRecordDto({
    required this.id,
    required this.unitRole,
    this.vehicleType,
    this.make,
    this.model,
    required this.manufactureYear,
    required this.plateNumber,
    required this.chassisNumber,
    this.color,
    this.trailerType,
    this.bodyType,
    required this.maxPayloadKg,
    this.inputPayloadUnit,
    required this.volumeCapacityCubicMeters,
    required this.isApproved,
    required this.isActive,
    required this.officialVersion,
  });

  factory VehicleRecordDto.fromJson(Map<String, dynamic> json) =>
      VehicleRecordDto(
        id: json['id']?.toString() ?? '',
        unitRole: json['unitRole']?.toString() ?? 'Integrated',
        vehicleType: VehicleType.tryParse(json['vehicleType']?.toString()),
        make: json['make']?.toString(),
        model: json['model']?.toString(),
        manufactureYear: (json['manufactureYear'] as num?)?.toInt() ?? 0,
        plateNumber: json['plateNumber']?.toString() ?? '',
        chassisNumber: json['chassisNumber']?.toString() ?? '',
        color: json['color']?.toString(),
        trailerType: TrailerType.tryParse(json['trailerType']?.toString()),
        bodyType: VehicleBodyType.tryParse(json['bodyType']?.toString()),
        maxPayloadKg: (json['maxPayloadKg'] as num?)?.toDouble() ?? 0,
        inputPayloadUnit:
            PayloadUnit.tryParse(json['inputPayloadUnit']?.toString()),
        volumeCapacityCubicMeters:
            (json['volumeCapacityCubicMeters'] as num?)?.toDouble() ?? 0,
        isApproved: json['isApproved'] as bool? ?? false,
        isActive: json['isActive'] as bool? ?? false,
        officialVersion: (json['officialVersion'] as num?)?.toInt() ?? 0,
      );
}

class VehicleCombinationDto {
  final String id;
  final String ownerUserProfileId;
  final String tractorVehicleId;
  final String trailerVehicleId;
  final String compatibilityStatus;
  final String? compatibilityNotes;
  final bool isActive;
  final int officialVersion;

  const VehicleCombinationDto({
    required this.id,
    required this.ownerUserProfileId,
    required this.tractorVehicleId,
    required this.trailerVehicleId,
    required this.compatibilityStatus,
    this.compatibilityNotes,
    required this.isActive,
    required this.officialVersion,
  });

  static const String emptyGuid = '00000000-0000-0000-0000-000000000000';

  bool get hasNoTrailer => trailerVehicleId.isEmpty || trailerVehicleId == emptyGuid;

  factory VehicleCombinationDto.fromJson(Map<String, dynamic> json) =>
      VehicleCombinationDto(
        id: json['id']?.toString() ?? '',
        ownerUserProfileId: json['ownerUserProfileId']?.toString() ?? '',
        tractorVehicleId: json['tractorVehicleId']?.toString() ?? '',
        trailerVehicleId: json['trailerVehicleId']?.toString() ?? emptyGuid,
        compatibilityStatus:
            json['compatibilityStatus']?.toString() ?? 'PendingReview',
        compatibilityNotes: json['compatibilityNotes']?.toString(),
        isActive: json['isActive'] as bool? ?? false,
        officialVersion: (json['officialVersion'] as num?)?.toInt() ?? 0,
      );
}

class DriverVehiclesOverviewDto {
  final List<VehicleRecordDto> vehicles;
  final List<VehicleCombinationDto> combinations;

  const DriverVehiclesOverviewDto({
    this.vehicles = const [],
    this.combinations = const [],
  });

  factory DriverVehiclesOverviewDto.fromJson(Map<String, dynamic> json) =>
      DriverVehiclesOverviewDto(
        vehicles: (json['vehicles'] as List<dynamic>?)
                ?.whereType<Map<String, dynamic>>()
                .map(VehicleRecordDto.fromJson)
                .toList() ??
            const [],
        combinations: (json['combinations'] as List<dynamic>?)
                ?.whereType<Map<String, dynamic>>()
                .map(VehicleCombinationDto.fromJson)
                .toList() ??
            const [],
      );
}
