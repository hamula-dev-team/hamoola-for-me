import 'dart:typed_data';

/// Required national identity attachment slots aligned with Hamoola-Backend.
enum IdentityPhotoSlot {
  front(formFieldName: 'idFront', documentType: 'ID_FRONT'),
  back(formFieldName: 'idBack', documentType: 'ID_BACK'),
  selfie(formFieldName: 'selfieWithId', documentType: 'SELFIE_WITH_ID');

  const IdentityPhotoSlot({
    required this.formFieldName,
    required this.documentType,
  });

  final String formFieldName;
  final String documentType;
}

/// Source used to attach a verification photo.
enum PhotoCaptureSource {
  camera,
  gallery,
}

/// Bilingual Arab nationality catalog item from Identity API.
class NationalityCatalogItem {
  const NationalityCatalogItem({
    required this.code,
    required this.nameAr,
    required this.nameEn,
    this.isActive = true,
  });

  final String code;
  final String nameAr;
  final String nameEn;
  final bool isActive;

  String localizedName(String languageCode) {
    if (languageCode.trim().toLowerCase() == 'en' && nameEn.trim().isNotEmpty) {
      return nameEn.trim();
    }
    return nameAr.trim().isNotEmpty ? nameAr.trim() : nameEn.trim();
  }

  factory NationalityCatalogItem.fromJson(Map<String, dynamic> json) {
    return NationalityCatalogItem(
      code: (json['code'] ?? '').toString().trim().toUpperCase(),
      nameAr: (json['nameAr'] ?? '').toString(),
      nameEn: (json['nameEn'] ?? '').toString(),
      isActive: json['isActive'] as bool? ?? true,
    );
  }
}

/// Metadata for a saved verification attachment returned by the backend.
class VerificationDocumentSummary {
  const VerificationDocumentSummary({
    required this.id,
    required this.documentType,
    required this.mimeType,
    required this.fileSizeBytes,
    this.updatedAt,
    this.sectionType,
    this.downloadUrl,
    this.checksumSha256,
  });

  final String id;
  final String documentType;
  final String mimeType;
  final int fileSizeBytes;
  final DateTime? updatedAt;
  final String? sectionType;
  final String? downloadUrl;
  final String? checksumSha256;

  String get attachmentId => id;

  String get streamPath {
    final url = downloadUrl?.trim();
    if (url != null && url.isNotEmpty) return url;
    return '/api/v1/verification/documents/$id/stream';
  }

  factory VerificationDocumentSummary.fromJson(Map<String, dynamic> json) {
    return VerificationDocumentSummary(
      id: (json['id'] ?? json['attachmentId'] ?? '').toString(),
      documentType: (json['documentType'] ?? '').toString(),
      mimeType: (json['mimeType'] ?? '').toString(),
      fileSizeBytes: (json['fileSizeBytes'] as num?)?.toInt() ?? 0,
      updatedAt: json['updatedAt'] != null
          ? DateTime.tryParse(json['updatedAt'].toString())?.toUtc()
          : null,
      sectionType: json['sectionType']?.toString(),
      downloadUrl: json['downloadUrl']?.toString(),
      checksumSha256: json['checksumSha256']?.toString(),
    );
  }
}

/// Applicant personal ID draft returned by GET /api/v1/verification/personal-id/me.
class PersonalIdDraft {
  const PersonalIdDraft({
    this.firstName,
    this.secondName,
    this.thirdName,
    this.lastName,
    this.idDocumentType,
    this.nationalityCode,
    this.idNumber,
    this.idIssuingAuthority,
    this.idIssueDate,
    this.idExpiryDate,
    this.placeOfBirth,
    this.dateOfBirth,
  });

  final String? firstName;
  final String? secondName;
  final String? thirdName;
  final String? lastName;
  final String? idDocumentType;
  final String? nationalityCode;
  final String? idNumber;
  final String? idIssuingAuthority;
  final DateTime? idIssueDate;
  final DateTime? idExpiryDate;
  final String? placeOfBirth;
  final DateTime? dateOfBirth;

  factory PersonalIdDraft.fromJson(Map<String, dynamic> json) {
    return PersonalIdDraft(
      firstName: json['firstName'] as String?,
      secondName: json['secondName'] as String?,
      thirdName: json['thirdName'] as String?,
      lastName: json['lastName'] as String?,
      idDocumentType: json['idDocumentType'] as String?,
      nationalityCode: json['nationalityCode'] as String?,
      idNumber: json['idNumber'] as String?,
      idIssuingAuthority: json['idIssuingAuthority'] as String?,
      idIssueDate: _tryParseDate(json['idIssueDate']),
      idExpiryDate: _tryParseDate(json['idExpiryDate']),
      placeOfBirth: json['placeOfBirth'] as String?,
      dateOfBirth: _tryParseDate(json['dateOfBirth']),
    );
  }

  static DateTime? _tryParseDate(dynamic raw) {
    if (raw == null) return null;
    final parsed = DateTime.tryParse(raw.toString());
    if (parsed == null) return null;
    return DateTime(parsed.year, parsed.month, parsed.day);
  }
}

/// Per-section verification state inside a unified dossier.
class VerificationSectionStatus {
  const VerificationSectionStatus({
    required this.sectionType,
    required this.status,
    this.rejectionReason,
    this.submittedAt,
    this.reviewedAt,
    this.canEdit = true,
    this.rejectType,
    this.rejectionCode,
    this.expiryStatus = 'VALID',
    this.expiryDate,
    this.canUpdate,
  });

  final String sectionType;
  final String status;
  final String? rejectionReason;
  final DateTime? submittedAt;
  final DateTime? reviewedAt;
  final bool canEdit;
  final String? rejectType;
  final String? rejectionCode;
  final String expiryStatus;
  final DateTime? expiryDate;
  final bool? canUpdate;

  bool get isApproved => status.toUpperCase() == 'APPROVED';
  bool get isUnderReview => status.toUpperCase() == 'SUBMITTED';
  bool get isRejected => status.toUpperCase() == 'REJECTED';
  bool get isFinalRejection =>
      isRejected && rejectType?.trim().toUpperCase() == 'FINAL';
  bool get isRetryRejection => isRejected && !isFinalRejection;
  bool get isExpiringSoon =>
      expiryStatus.trim().toUpperCase() == 'EXPIRING_SOON';
  bool get isExpired => expiryStatus.trim().toUpperCase() == 'EXPIRED';
  bool get isValidExpiry => !isExpiringSoon && !isExpired;
  bool get showUpdateButton =>
      canUpdate ??
      (isRetryRejection || (isApproved && (isExpiringSoon || isExpired)));

  VerificationSectionStatus copyWith({
    String? sectionType,
    String? status,
    String? rejectionReason,
    DateTime? submittedAt,
    DateTime? reviewedAt,
    bool? canEdit,
    String? rejectType,
    String? rejectionCode,
    String? expiryStatus,
    DateTime? expiryDate,
    bool? canUpdate,
  }) {
    return VerificationSectionStatus(
      sectionType: sectionType ?? this.sectionType,
      status: status ?? this.status,
      rejectionReason: rejectionReason ?? this.rejectionReason,
      submittedAt: submittedAt ?? this.submittedAt,
      reviewedAt: reviewedAt ?? this.reviewedAt,
      canEdit: canEdit ?? this.canEdit,
      rejectType: rejectType ?? this.rejectType,
      rejectionCode: rejectionCode ?? this.rejectionCode,
      expiryStatus: expiryStatus ?? this.expiryStatus,
      expiryDate: expiryDate ?? this.expiryDate,
      canUpdate: canUpdate ?? this.canUpdate,
    );
  }

  factory VerificationSectionStatus.fromJson(Map<String, dynamic> json) {
    final rawRejectType = json['rejectType']?.toString().trim().toUpperCase();
    final rawExpiryStatus =
        (json['expiryStatus'] ?? 'VALID').toString().trim().toUpperCase();
    return VerificationSectionStatus(
      sectionType: (json['sectionType'] ?? '').toString().trim().toUpperCase(),
      status: (json['status'] ?? 'NOT_SUBMITTED').toString().trim().toUpperCase(),
      rejectionReason: json['rejectionReason'] as String?,
      submittedAt: json['submittedAt'] != null
          ? DateTime.tryParse(json['submittedAt'].toString())?.toUtc()
          : null,
      reviewedAt: json['reviewedAt'] != null
          ? DateTime.tryParse(json['reviewedAt'].toString())?.toUtc()
          : null,
      canEdit: json['canEdit'] as bool? ?? true,
      rejectType: (rawRejectType == null || rawRejectType.isEmpty)
          ? null
          : rawRejectType,
      rejectionCode: json['rejectionCode'] as String?,
      expiryStatus: rawExpiryStatus.isEmpty ? 'VALID' : rawExpiryStatus,
      expiryDate: PersonalIdDraft._tryParseDate(
        json['expiryDate'] ?? json['nextDocumentExpiry'],
      ),
      canUpdate: json['canUpdate'] as bool?,
    );
  }
}

/// Complete personal ID verification status + saved draft returned by the API.
class PersonalIdVerificationState {
  const PersonalIdVerificationState({
    this.requestId,
    required this.status,
    this.attemptNumber = 0,
    this.submittedAt,
    this.reviewedAt,
    this.rejectionReason,
    this.isLockedForReview = false,
    this.canEdit = true,
    this.draft,
    this.documents = const <VerificationDocumentSummary>[],
    this.sections = const <VerificationSectionStatus>[],
    this.expiryStatus = 'VALID',
    this.nextDocumentExpiry,
    this.canUpdate,
  });

  final String? requestId;
  final String status;
  final int attemptNumber;
  final DateTime? submittedAt;
  final DateTime? reviewedAt;
  final String? rejectionReason;
  final bool isLockedForReview;
  final bool canEdit;
  final PersonalIdDraft? draft;
  final List<VerificationDocumentSummary> documents;
  final List<VerificationSectionStatus> sections;
  final String expiryStatus;
  final DateTime? nextDocumentExpiry;
  final bool? canUpdate;

  bool get isApproved => status.toUpperCase() == 'APPROVED';
  bool get isUnderReview => status.toUpperCase() == 'SUBMITTED';
  bool get isRejected =>
      status.toUpperCase() == 'REJECTED' ||
      status.toUpperCase() == 'PARTIALLY_REJECTED';

  VerificationSectionStatus? get personalIdSection {
    for (final s in sections) {
      if (s.sectionType == 'PERSONAL_ID') return s;
    }
    return null;
  }

  String? get rejectType => personalIdSection?.rejectType;
  bool get isFinalRejection =>
      isRejected &&
      (rejectType == 'FINAL' || (!canEdit && rejectType == null));
  bool get isRetryRejection => isRejected && !isFinalRejection;
  bool get isExpiringSoon =>
      expiryStatus.trim().toUpperCase() == 'EXPIRING_SOON';
  bool get isExpired => expiryStatus.trim().toUpperCase() == 'EXPIRED';
  bool get isVerifiedValid => isApproved && !isExpiringSoon && !isExpired;
  bool get isRenewalEligible =>
      isApproved && (isExpiringSoon || isExpired) && !isLockedForReview;

  bool get effectiveIsLocked {
    if (isLockedForReview || isUnderReview) return true;
    if (isApproved) return isVerifiedValid;
    if (isRejected) return isFinalRejection;
    return false;
  }

  bool get showPhotosSection => !isVerifiedValid;
  bool get showSubmitButton => !effectiveIsLocked;

  factory PersonalIdVerificationState.fromJson(Map<String, dynamic> json) {
    final draftRaw = json['draft'];
    final docsRaw = json['documents'];
    final sectionsRaw = json['sections'];
    final rawExpiryStatus =
        (json['expiryStatus'] ?? 'VALID').toString().trim().toUpperCase();
    return PersonalIdVerificationState(
      requestId: json['requestId']?.toString(),
      status: (json['status'] ?? 'NOT_SUBMITTED').toString(),
      attemptNumber: (json['attemptNumber'] as num?)?.toInt() ?? 0,
      submittedAt: json['submittedAt'] != null
          ? DateTime.tryParse(json['submittedAt'].toString())?.toUtc()
          : null,
      reviewedAt: json['reviewedAt'] != null
          ? DateTime.tryParse(json['reviewedAt'].toString())?.toUtc()
          : null,
      rejectionReason: json['rejectionReason'] as String?,
      isLockedForReview: json['isLockedForReview'] as bool? ?? false,
      canEdit: json['canEdit'] as bool? ?? true,
      draft: draftRaw is Map<String, dynamic>
          ? PersonalIdDraft.fromJson(draftRaw)
          : null,
      documents: docsRaw is List
          ? docsRaw
              .whereType<Map<String, dynamic>>()
              .map(VerificationDocumentSummary.fromJson)
              .toList()
          : const <VerificationDocumentSummary>[],
      sections: sectionsRaw is List
          ? sectionsRaw
              .whereType<Map<String, dynamic>>()
              .map(VerificationSectionStatus.fromJson)
              .toList()
          : const <VerificationSectionStatus>[],
      expiryStatus: rawExpiryStatus.isEmpty ? 'VALID' : rawExpiryStatus,
      nextDocumentExpiry: PersonalIdDraft._tryParseDate(
        json['nextDocumentExpiry'] ?? json['expiryDate'],
      ),
      canUpdate: json['canUpdate'] as bool?,
    );
  }
}

/// EXIF-stripped compressed identity image payload ready for multipart upload.
class CapturedIdentityPhoto {
  const CapturedIdentityPhoto({
    required this.slot,
    required this.bytes,
    this.mimeType = 'image/jpeg',
    required this.fileName,
  });

  final IdentityPhotoSlot slot;
  final Uint8List bytes;
  final String mimeType;
  final String fileName;
}

/// Company upgrade attachment slots aligned with Hamoola-Backend (`/company/submit`).
enum CompanyPhotoSlot {
  crFront(formFieldName: 'crFront', documentType: 'CR_FRONT'),
  crBack(formFieldName: 'crBack', documentType: 'CR_BACK'),
  taxCard(formFieldName: 'taxCard', documentType: 'TAX_CARD');

  const CompanyPhotoSlot({
    required this.formFieldName,
    required this.documentType,
  });

  final String formFieldName;
  final String documentType;
}

/// Applicant company draft returned by GET /api/v1/verification/company/me.
class CompanyDraft {
  const CompanyDraft({
    this.companyRole,
    this.enterpriseName,
    this.commercialRegistrationNumber,
    this.crExpiryDate,
  });

  final String? companyRole;
  final String? enterpriseName;
  final String? commercialRegistrationNumber;
  final DateTime? crExpiryDate;

  factory CompanyDraft.fromJson(Map<String, dynamic> json) {
    return CompanyDraft(
      companyRole: json['companyRole'] as String?,
      enterpriseName: json['enterpriseName'] as String?,
      commercialRegistrationNumber:
          json['commercialRegistrationNumber'] as String?,
      crExpiryDate: json['crExpiryDate'] != null
          ? DateTime.tryParse(json['crExpiryDate'].toString())
          : null,
    );
  }
}

/// Remote state returned by GET/POST /api/v1/verification/company/*.
class CompanyVerificationState {
  const CompanyVerificationState({
    this.requestId,
    required this.status,
    this.attemptNumber = 0,
    this.submittedAt,
    this.reviewedAt,
    this.rejectionReason,
    this.isLockedForReview = false,
    this.canEdit = true,
    this.isAlreadyVerified = false,
    this.isPersonalIdVerified = true,
    this.draft,
    this.documents = const <VerificationDocumentSummary>[],
    this.sections = const <VerificationSectionStatus>[],
    this.expiryStatus = 'VALID',
    this.nextDocumentExpiry,
    this.canUpdate,
  });

  final String? requestId;
  final String status;
  final int attemptNumber;
  final DateTime? submittedAt;
  final DateTime? reviewedAt;
  final String? rejectionReason;
  final bool isLockedForReview;
  final bool canEdit;
  final bool isAlreadyVerified;
  final bool isPersonalIdVerified;
  final CompanyDraft? draft;
  final List<VerificationDocumentSummary> documents;
  final List<VerificationSectionStatus> sections;
  final String expiryStatus;
  final DateTime? nextDocumentExpiry;
  final bool? canUpdate;

  bool get isApproved => status.toUpperCase() == 'APPROVED';
  bool get isUnderReview => status.toUpperCase() == 'SUBMITTED';
  bool get isRejected =>
      status.toUpperCase() == 'REJECTED' ||
      status.toUpperCase() == 'PARTIALLY_REJECTED';

  VerificationSectionStatus? get companySection {
    for (final s in sections) {
      if (s.sectionType == 'COMPANY_DOCS') return s;
    }
    return null;
  }

  String? get rejectType => companySection?.rejectType;
  bool get isFinalRejection =>
      isRejected &&
      (rejectType == 'FINAL' || (!canEdit && rejectType == null));
  bool get isRetryRejection => isRejected && !isFinalRejection;
  bool get isExpiringSoon =>
      expiryStatus.trim().toUpperCase() == 'EXPIRING_SOON';
  bool get isExpired => expiryStatus.trim().toUpperCase() == 'EXPIRED';
  bool get isVerifiedValid => isApproved && !isExpiringSoon && !isExpired;
  bool get isRenewalEligible =>
      isApproved && (isExpiringSoon || isExpired) && !isLockedForReview;

  bool get effectiveIsLocked {
    if (!isPersonalIdVerified) return true;
    if (isLockedForReview || isUnderReview) return true;
    if (isApproved) return isVerifiedValid;
    if (isRejected) return isFinalRejection;
    return false;
  }

  bool get showPhotosSection => !isVerifiedValid;
  bool get showSubmitButton => isPersonalIdVerified && !effectiveIsLocked;

  factory CompanyVerificationState.fromJson(Map<String, dynamic> json) {
    final draftRaw = json['draft'];
    final docsRaw = json['documents'];
    final sectionsRaw = json['sections'];
    final rawExpiryStatus =
        (json['expiryStatus'] ?? 'VALID').toString().trim().toUpperCase();
    return CompanyVerificationState(
      requestId: json['requestId']?.toString(),
      status: (json['status'] ?? 'NOT_SUBMITTED').toString(),
      attemptNumber: (json['attemptNumber'] as num?)?.toInt() ?? 0,
      submittedAt: json['submittedAt'] != null
          ? DateTime.tryParse(json['submittedAt'].toString())?.toUtc()
          : null,
      reviewedAt: json['reviewedAt'] != null
          ? DateTime.tryParse(json['reviewedAt'].toString())?.toUtc()
          : null,
      rejectionReason: json['rejectionReason'] as String?,
      isLockedForReview: json['isLockedForReview'] as bool? ?? false,
      canEdit: json['canEdit'] as bool? ?? true,
      isAlreadyVerified: json['isAlreadyVerified'] as bool? ?? false,
      isPersonalIdVerified: json['isPersonalIdVerified'] as bool? ?? true,
      draft: draftRaw is Map<String, dynamic>
          ? CompanyDraft.fromJson(draftRaw)
          : null,
      documents: docsRaw is List
          ? docsRaw
              .whereType<Map<String, dynamic>>()
              .map(VerificationDocumentSummary.fromJson)
              .toList()
          : const <VerificationDocumentSummary>[],
      sections: sectionsRaw is List
          ? sectionsRaw
              .whereType<Map<String, dynamic>>()
              .map(VerificationSectionStatus.fromJson)
              .toList()
          : const <VerificationSectionStatus>[],
      expiryStatus: rawExpiryStatus.isEmpty ? 'VALID' : rawExpiryStatus,
      nextDocumentExpiry: PersonalIdDraft._tryParseDate(
        json['nextDocumentExpiry'] ?? json['expiryDate'],
      ),
      canUpdate: json['canUpdate'] as bool?,
    );
  }
}

/// EXIF-stripped compressed company image payload ready for multipart upload.
class CapturedCompanyDocument {
  const CapturedCompanyDocument({
    required this.slot,
    required this.bytes,
    this.mimeType = 'image/jpeg',
    required this.fileName,
  });

  final CompanyPhotoSlot slot;
  final Uint8List bytes;
  final String mimeType;
  final String fileName;
}
