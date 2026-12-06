import '../../../auth/data/models/profile_dtos.dart';
import 'driver_verification_enums.dart';

class OfficialDriverLicenseViewDto {
  final bool isDriverLicenseApproved;
  final String? driverLicenseNumber;
  final String? licenseType;
  final String? issueDate;
  final String? expiryDate;
  final String? issuingAuthority;
  final String? approvedLicenseSnapshotId;
  final int officialLicenseVersion;

  const OfficialDriverLicenseViewDto({
    required this.isDriverLicenseApproved,
    this.driverLicenseNumber,
    this.licenseType,
    this.issueDate,
    this.expiryDate,
    this.issuingAuthority,
    this.approvedLicenseSnapshotId,
    this.officialLicenseVersion = 0,
  });

  factory OfficialDriverLicenseViewDto.fromJson(Map<String, dynamic> json) =>
      OfficialDriverLicenseViewDto(
        isDriverLicenseApproved:
            json['isDriverLicenseApproved'] as bool? ?? false,
        driverLicenseNumber: json['driverLicenseNumber']?.toString(),
        licenseType: json['licenseType']?.toString(),
        issueDate: json['issueDate']?.toString(),
        expiryDate: json['expiryDate']?.toString(),
        issuingAuthority: json['issuingAuthority']?.toString(),
        approvedLicenseSnapshotId:
            json['approvedLicenseSnapshotId']?.toString(),
        officialLicenseVersion:
            (json['officialLicenseVersion'] as num?)?.toInt() ?? 0,
      );

  Map<String, dynamic> toJson() => {
        'isDriverLicenseApproved': isDriverLicenseApproved,
        if (driverLicenseNumber != null)
          'driverLicenseNumber': driverLicenseNumber,
        if (licenseType != null) 'licenseType': licenseType,
        if (issueDate != null) 'issueDate': issueDate,
        if (expiryDate != null) 'expiryDate': expiryDate,
        if (issuingAuthority != null) 'issuingAuthority': issuingAuthority,
        if (approvedLicenseSnapshotId != null)
          'approvedLicenseSnapshotId': approvedLicenseSnapshotId,
        'officialLicenseVersion': officialLicenseVersion,
      };
}

class DriverLicenseDraftViewDto {
  final String draftId;
  final String userProfileId;
  final String draftStatus;
  final String? licenseNumber;
  final DriverLicenseType? licenseType;
  final String? issueDate;
  final String? expiryDate;
  final String? issuingAuthority;
  final int editVersion;
  final DateTime lastActivityAtUtc;
  final List<ProfileDocumentDto> documents;
  final OfficialDriverLicenseViewDto? officialLicense;
  final String? rejectionReasonSummary;
  final List<PendingDocumentUploadOperationDto> pendingUploadOperations;

  const DriverLicenseDraftViewDto({
    required this.draftId,
    required this.userProfileId,
    required this.draftStatus,
    this.licenseNumber,
    this.licenseType,
    this.issueDate,
    this.expiryDate,
    this.issuingAuthority,
    required this.editVersion,
    required this.lastActivityAtUtc,
    this.documents = const [],
    this.officialLicense,
    this.rejectionReasonSummary,
    this.pendingUploadOperations = const [],
  });

  bool get isSubmitted =>
      draftStatus == 'Submitted' || draftStatus == 'UnderReview';
  bool get isFrozen => draftStatus == 'Frozen';
  bool get isApproved => draftStatus == 'Approved';
  bool get isActionRequired => draftStatus == 'ActionRequired';
  bool get isEditable =>
      draftStatus == 'Draft' || draftStatus == 'ActionRequired';

  factory DriverLicenseDraftViewDto.fromJson(Map<String, dynamic> json) =>
      DriverLicenseDraftViewDto(
        draftId: json['draftId']?.toString() ?? '',
        userProfileId: json['userProfileId']?.toString() ?? '',
        draftStatus: json['draftStatus']?.toString() ?? 'Draft',
        licenseNumber: json['licenseNumber']?.toString(),
        licenseType: DriverLicenseType.tryParse(json['licenseType']?.toString()),
        issueDate: json['issueDate']?.toString(),
        expiryDate: json['expiryDate']?.toString(),
        issuingAuthority: json['issuingAuthority']?.toString(),
        editVersion: (json['editVersion'] as num?)?.toInt() ?? 1,
        lastActivityAtUtc: DateTime.tryParse(
                  json['lastActivityAtUtc']?.toString() ?? '',
                )?.toUtc() ??
            DateTime.now().toUtc(),
        documents: (json['documents'] as List<dynamic>?)
                ?.whereType<Map<String, dynamic>>()
                .map(ProfileDocumentDto.fromJson)
                .toList() ??
            const [],
        officialLicense: json['officialLicense'] is Map<String, dynamic>
            ? OfficialDriverLicenseViewDto.fromJson(
                json['officialLicense'] as Map<String, dynamic>,
              )
            : null,
        rejectionReasonSummary: json['rejectionReasonSummary']?.toString(),
        pendingUploadOperations: (json['pendingUploadOperations'] as List<dynamic>?)
                ?.whereType<Map<String, dynamic>>()
                .map(PendingDocumentUploadOperationDto.fromJson)
                .toList() ??
            const [],
      );

  Map<String, dynamic> toJson() => {
        'draftId': draftId,
        'userProfileId': userProfileId,
        'draftStatus': draftStatus,
        if (licenseNumber != null) 'licenseNumber': licenseNumber,
        if (licenseType != null) 'licenseType': licenseType!.apiValue,
        if (issueDate != null) 'issueDate': issueDate,
        if (expiryDate != null) 'expiryDate': expiryDate,
        if (issuingAuthority != null) 'issuingAuthority': issuingAuthority,
        'editVersion': editVersion,
        'lastActivityAtUtc': lastActivityAtUtc.toUtc().toIso8601String(),
        'documents': documents.map((d) => d.toJson()).toList(),
        if (officialLicense != null)
          'officialLicense': officialLicense!.toJson(),
        if (rejectionReasonSummary != null)
          'rejectionReasonSummary': rejectionReasonSummary,
        if (pendingUploadOperations.isNotEmpty)
          'pendingUploadOperations':
              pendingUploadOperations.map((op) => op.toJson()).toList(),
      };

  DriverLicenseDraftViewDto copyWith({
    String? draftId,
    String? userProfileId,
    String? draftStatus,
    String? licenseNumber,
    DriverLicenseType? licenseType,
    String? issueDate,
    String? expiryDate,
    String? issuingAuthority,
    int? editVersion,
    DateTime? lastActivityAtUtc,
    List<ProfileDocumentDto>? documents,
    OfficialDriverLicenseViewDto? officialLicense,
    String? rejectionReasonSummary,
    List<PendingDocumentUploadOperationDto>? pendingUploadOperations,
  }) =>
      DriverLicenseDraftViewDto(
        draftId: draftId ?? this.draftId,
        userProfileId: userProfileId ?? this.userProfileId,
        draftStatus: draftStatus ?? this.draftStatus,
        licenseNumber: licenseNumber ?? this.licenseNumber,
        licenseType: licenseType ?? this.licenseType,
        issueDate: issueDate ?? this.issueDate,
        expiryDate: expiryDate ?? this.expiryDate,
        issuingAuthority: issuingAuthority ?? this.issuingAuthority,
        editVersion: editVersion ?? this.editVersion,
        lastActivityAtUtc: lastActivityAtUtc ?? this.lastActivityAtUtc,
        documents: documents ?? this.documents,
        officialLicense: officialLicense ?? this.officialLicense,
        rejectionReasonSummary:
            rejectionReasonSummary ?? this.rejectionReasonSummary,
        pendingUploadOperations:
            pendingUploadOperations ?? this.pendingUploadOperations,
      );
}

class UpdateDriverLicenseDraftRequestDto {
  final int expectedEditVersion;
  final String? licenseNumber;
  final DriverLicenseType? licenseType;
  final String? issueDate;
  final String? expiryDate;
  final String? issuingAuthority;

  const UpdateDriverLicenseDraftRequestDto({
    required this.expectedEditVersion,
    this.licenseNumber,
    this.licenseType,
    this.issueDate,
    this.expiryDate,
    this.issuingAuthority,
  });

  Map<String, dynamic> toJson() => {
        'expectedEditVersion': expectedEditVersion,
        if (licenseNumber != null && licenseNumber!.trim().isNotEmpty)
          'licenseNumber': licenseNumber!.trim(),
        if (licenseType != null) 'licenseType': licenseType!.apiValue,
        if (issueDate != null && issueDate!.trim().isNotEmpty)
          'issueDate': issueDate!.trim(),
        if (expiryDate != null && expiryDate!.trim().isNotEmpty)
          'expiryDate': expiryDate!.trim(),
        if (issuingAuthority != null && issuingAuthority!.trim().isNotEmpty)
          'issuingAuthority': issuingAuthority!.trim(),
      };
}

class DriverLicenseReadinessDto {
  final bool isReady;
  final List<String> missingFields;
  final List<String> missingDocuments;
  final List<String> rejectedDocumentsToReplace;

  const DriverLicenseReadinessDto({
    required this.isReady,
    this.missingFields = const [],
    this.missingDocuments = const [],
    this.rejectedDocumentsToReplace = const [],
  });

  factory DriverLicenseReadinessDto.fromJson(Map<String, dynamic> json) =>
      DriverLicenseReadinessDto(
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
      );
}

class SubmitDriverLicenseDraftResponseDto {
  final String snapshotId;
  final String requestId;
  final String? verificationCaseId;
  final String status;
  final int submissionNumber;

  const SubmitDriverLicenseDraftResponseDto({
    required this.snapshotId,
    required this.requestId,
    this.verificationCaseId,
    required this.status,
    required this.submissionNumber,
  });

  factory SubmitDriverLicenseDraftResponseDto.fromJson(
    Map<String, dynamic> json,
  ) =>
      SubmitDriverLicenseDraftResponseDto(
        snapshotId: json['snapshotId']?.toString() ?? '',
        requestId: json['requestId']?.toString() ?? '',
        verificationCaseId: json['verificationCaseId']?.toString(),
        status: json['status']?.toString() ?? 'Submitted',
        submissionNumber: (json['submissionNumber'] as num?)?.toInt() ?? 1,
      );
}
