class IndividualMerchantDraftDataDto {
  final String? businessName;
  final String? commercialRegistrationNumber;
  final String? primaryActivityCode;
  final String? businessActivityName;
  final String? issuingOffice;
  final String? registrationDate;
  final String? renewalOrExpiryDate;
  final String? registeredAddress;
  final String? city;
  final String? businessDescription;
  final String? taxNumber;

  const IndividualMerchantDraftDataDto({
    this.businessName,
    this.commercialRegistrationNumber,
    this.primaryActivityCode,
    this.businessActivityName,
    this.issuingOffice,
    this.registrationDate,
    this.renewalOrExpiryDate,
    this.registeredAddress,
    this.city,
    this.businessDescription,
    this.taxNumber,
  });

  factory IndividualMerchantDraftDataDto.fromJson(Map<String, dynamic> json) =>
      IndividualMerchantDraftDataDto(
        businessName: json['businessName']?.toString(),
        commercialRegistrationNumber:
            json['commercialRegistrationNumber']?.toString(),
        primaryActivityCode: json['primaryActivityCode']?.toString(),
        businessActivityName: json['businessActivityName']?.toString(),
        issuingOffice: json['issuingOffice']?.toString(),
        registrationDate: json['registrationDate']?.toString(),
        renewalOrExpiryDate: json['renewalOrExpiryDate']?.toString(),
        registeredAddress: json['registeredAddress']?.toString(),
        city: json['city']?.toString(),
        businessDescription: json['businessDescription']?.toString(),
        taxNumber: json['taxNumber']?.toString(),
      );

  Map<String, dynamic> toJson() => {
        if (businessName != null) 'businessName': businessName,
        if (commercialRegistrationNumber != null)
          'commercialRegistrationNumber': commercialRegistrationNumber,
        if (primaryActivityCode != null)
          'primaryActivityCode': primaryActivityCode,
        if (businessActivityName != null)
          'businessActivityName': businessActivityName,
        if (issuingOffice != null) 'issuingOffice': issuingOffice,
        if (registrationDate != null) 'registrationDate': registrationDate,
        if (renewalOrExpiryDate != null)
          'renewalOrExpiryDate': renewalOrExpiryDate,
        if (registeredAddress != null) 'registeredAddress': registeredAddress,
        if (city != null) 'city': city,
        if (businessDescription != null)
          'businessDescription': businessDescription,
        if (taxNumber != null) 'taxNumber': taxNumber,
      };
}

class CommercialDraftDocumentDto {
  final String documentId;
  final String documentType;
  final String fileName;
  final String mimeType;
  final int fileSizeBytes;
  final String documentStatus;
  final String? documentNumber;
  final String? issueDate;
  final String? expiryDate;
  final String? rejectionReason;
  final DateTime uploadedAtUtc;

  const CommercialDraftDocumentDto({
    required this.documentId,
    required this.documentType,
    required this.fileName,
    required this.mimeType,
    required this.fileSizeBytes,
    required this.documentStatus,
    this.documentNumber,
    this.issueDate,
    this.expiryDate,
    this.rejectionReason,
    required this.uploadedAtUtc,
  });

  bool get isRejected => documentStatus == 'Rejected';
  bool get isSuperseded => documentStatus == 'Superseded';
  bool get isApproved => documentStatus == 'Approved';

  factory CommercialDraftDocumentDto.fromJson(Map<String, dynamic> json) =>
      CommercialDraftDocumentDto(
        documentId: json['documentId']?.toString() ?? '',
        documentType: json['documentType']?.toString() ?? '',
        fileName: json['fileName']?.toString() ?? '',
        mimeType: json['mimeType']?.toString() ?? '',
        fileSizeBytes: (json['fileSizeBytes'] as num?)?.toInt() ?? 0,
        documentStatus: json['documentStatus']?.toString() ?? 'Pending',
        documentNumber: json['documentNumber']?.toString(),
        issueDate: json['issueDate']?.toString(),
        expiryDate: json['expiryDate']?.toString(),
        rejectionReason: json['rejectionReason']?.toString(),
        uploadedAtUtc: DateTime.tryParse(
              json['uploadedAtUtc']?.toString() ?? '',
            )?.toUtc() ??
            DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
      );

  Map<String, dynamic> toJson() => {
        'documentId': documentId,
        'documentType': documentType,
        'fileName': fileName,
        'mimeType': mimeType,
        'fileSizeBytes': fileSizeBytes,
        'documentStatus': documentStatus,
        if (documentNumber != null) 'documentNumber': documentNumber,
        if (issueDate != null) 'issueDate': issueDate,
        if (expiryDate != null) 'expiryDate': expiryDate,
        if (rejectionReason != null) 'rejectionReason': rejectionReason,
        'uploadedAtUtc': uploadedAtUtc.toUtc().toIso8601String(),
      };
}

class CommercialMerchantDraftViewDto {
  final String draftId;
  final String userProfileId;
  final String accountType;
  final String draftStatus;
  final int editVersion;
  final bool isCommercialApproved;
  final IndividualMerchantDraftDataDto? individualMerchant;
  final List<String> selectedActivityIds;
  final List<CommercialDraftDocumentDto> documents;
  final DateTime updatedAtUtc;

  const CommercialMerchantDraftViewDto({
    required this.draftId,
    required this.userProfileId,
    required this.accountType,
    required this.draftStatus,
    required this.editVersion,
    required this.isCommercialApproved,
    this.individualMerchant,
    this.selectedActivityIds = const [],
    this.documents = const [],
    required this.updatedAtUtc,
  });

  bool get isSubmitted =>
      draftStatus == 'Submitted' || draftStatus == 'UnderReview';
  bool get isFrozen => draftStatus == 'Frozen';
  bool get isApproved => isCommercialApproved || draftStatus == 'Approved';
  bool get isActionRequired => draftStatus == 'ActionRequired';
  bool get isEditable =>
      !isCommercialApproved &&
      (draftStatus == 'Draft' ||
          draftStatus == 'NotStarted' ||
          draftStatus == 'ActionRequired');

  factory CommercialMerchantDraftViewDto.fromJson(
    Map<String, dynamic> json,
  ) =>
      CommercialMerchantDraftViewDto(
        draftId: json['draftId']?.toString() ?? '',
        userProfileId: json['userProfileId']?.toString() ?? '',
        accountType: json['accountType']?.toString() ?? 'IndividualMerchant',
        draftStatus: json['draftStatus']?.toString() ?? 'Draft',
        editVersion: (json['editVersion'] as num?)?.toInt() ?? 0,
        isCommercialApproved: json['isCommercialApproved'] as bool? ?? false,
        individualMerchant: json['individualMerchant'] is Map<String, dynamic>
            ? IndividualMerchantDraftDataDto.fromJson(
                json['individualMerchant'] as Map<String, dynamic>,
              )
            : null,
        selectedActivityIds: (json['selectedActivityIds'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList() ??
            const [],
        documents: (json['documents'] as List<dynamic>?)
                ?.whereType<Map<String, dynamic>>()
                .map(CommercialDraftDocumentDto.fromJson)
                .toList() ??
            const [],
        updatedAtUtc: DateTime.tryParse(
              json['updatedAtUtc']?.toString() ?? '',
            )?.toUtc() ??
            DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
      );

  Map<String, dynamic> toJson() => {
        'draftId': draftId,
        'userProfileId': userProfileId,
        'accountType': accountType,
        'draftStatus': draftStatus,
        'editVersion': editVersion,
        'isCommercialApproved': isCommercialApproved,
        if (individualMerchant != null)
          'individualMerchant': individualMerchant!.toJson(),
        'selectedActivityIds': selectedActivityIds,
        'documents': documents.map((d) => d.toJson()).toList(),
        'updatedAtUtc': updatedAtUtc.toUtc().toIso8601String(),
      };
}

class UpdateIndividualMerchantDraftRequestDto {
  final int expectedEditVersion;
  final String? businessName;
  final String? commercialRegistrationNumber;
  final String? issuingOffice;
  final String? registrationDate;
  final String? renewalOrExpiryDate;
  final String? registeredAddress;
  final String? city;
  final String? taxNumber;

  const UpdateIndividualMerchantDraftRequestDto({
    required this.expectedEditVersion,
    this.businessName,
    this.commercialRegistrationNumber,
    this.issuingOffice,
    this.registrationDate,
    this.renewalOrExpiryDate,
    this.registeredAddress,
    this.city,
    this.taxNumber,
  });

  Map<String, dynamic> toJson() => {
        'expectedEditVersion': expectedEditVersion,
        if (businessName != null) 'businessName': businessName,
        if (commercialRegistrationNumber != null)
          'commercialRegistrationNumber': commercialRegistrationNumber,
        if (issuingOffice != null) 'issuingOffice': issuingOffice,
        if (registrationDate != null) 'registrationDate': registrationDate,
        if (renewalOrExpiryDate != null)
          'renewalOrExpiryDate': renewalOrExpiryDate,
        if (registeredAddress != null) 'registeredAddress': registeredAddress,
        if (city != null) 'city': city,
        if (taxNumber != null) 'taxNumber': taxNumber,
      };
}

class CommercialDraftReadinessDto {
  final bool isReady;
  final String draftStatus;
  final int editVersion;
  final List<String> missingFields;
  final List<String> missingDocuments;
  final List<String> validationErrors;

  const CommercialDraftReadinessDto({
    required this.isReady,
    required this.draftStatus,
    required this.editVersion,
    this.missingFields = const [],
    this.missingDocuments = const [],
    this.validationErrors = const [],
  });

  factory CommercialDraftReadinessDto.fromJson(Map<String, dynamic> json) =>
      CommercialDraftReadinessDto(
        isReady: json['isReady'] as bool? ?? false,
        draftStatus: json['draftStatus']?.toString() ?? 'Draft',
        editVersion: (json['editVersion'] as num?)?.toInt() ?? 0,
        missingFields: (json['missingFields'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList() ??
            const [],
        missingDocuments: (json['missingDocuments'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList() ??
            const [],
        validationErrors: (json['validationErrors'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList() ??
            const [],
      );

  Map<String, dynamic> toJson() => {
        'isReady': isReady,
        'draftStatus': draftStatus,
        'editVersion': editVersion,
        'missingFields': missingFields,
        'missingDocuments': missingDocuments,
        'validationErrors': validationErrors,
      };
}

class CommercialSubmissionResultDto {
  final String verificationRequestId;
  final String snapshotId;
  final int submissionNumber;
  final String requestStatus;
  final int editVersion;
  final DateTime submittedAtUtc;

  const CommercialSubmissionResultDto({
    required this.verificationRequestId,
    required this.snapshotId,
    required this.submissionNumber,
    required this.requestStatus,
    required this.editVersion,
    required this.submittedAtUtc,
  });

  factory CommercialSubmissionResultDto.fromJson(Map<String, dynamic> json) =>
      CommercialSubmissionResultDto(
        verificationRequestId:
            json['verificationRequestId']?.toString() ?? '',
        snapshotId: json['snapshotId']?.toString() ?? '',
        submissionNumber: (json['submissionNumber'] as num?)?.toInt() ?? 0,
        requestStatus: json['requestStatus']?.toString() ?? 'Submitted',
        editVersion: (json['editVersion'] as num?)?.toInt() ?? 0,
        submittedAtUtc: DateTime.tryParse(
              json['submittedAtUtc']?.toString() ?? '',
            )?.toUtc() ??
            DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
      );

  Map<String, dynamic> toJson() => {
        'verificationRequestId': verificationRequestId,
        'snapshotId': snapshotId,
        'submissionNumber': submissionNumber,
        'requestStatus': requestStatus,
        'editVersion': editVersion,
        'submittedAtUtc': submittedAtUtc.toUtc().toIso8601String(),
      };
}
