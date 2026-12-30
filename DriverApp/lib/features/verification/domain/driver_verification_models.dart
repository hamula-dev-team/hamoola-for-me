import 'dart:typed_data';

/// Optional single-document mode when opened from Driver Profile (`ملف السائق`).
enum DriverProfileDocumentSection {
  nationalId('PERSONAL_ID'),
  drivingLicense('DRIVER_LICENSE'),
  commercialGuarantee('COMMERCIAL_GUARANTEE');

  const DriverProfileDocumentSection(this.sectionType);
  final String sectionType;
}

/// Attachment slots for Driver parallel verification (`PERSONAL_ID + DRIVER`).
enum DriverPhotoSlot {
  idFront(formFieldName: 'idFront', documentType: 'ID_FRONT'),
  idBack(formFieldName: 'idBack', documentType: 'ID_BACK'),
  selfieWithId(formFieldName: 'selfieWithId', documentType: 'SELFIE_WITH_ID'),
  licenseFront(formFieldName: 'licenseFront', documentType: 'LICENSE_FRONT'),
  licenseBack(formFieldName: 'licenseBack', documentType: 'LICENSE_BACK'),
  commercialGuarantee(
    formFieldName: 'commercialGuarantee',
    documentType: 'COMMERCIAL_GUARANTEE',
  );

  const DriverPhotoSlot({
    required this.formFieldName,
    required this.documentType,
  });

  final String formFieldName;
  final String documentType;
}

enum DriverPhotoCaptureSource { camera, gallery }

class DriverNationalityItem {
  const DriverNationalityItem({
    required this.code,
    required this.nameAr,
    required this.nameEn,
  });

  final String code;
  final String nameAr;
  final String nameEn;

  String localizedName(String languageCode) {
    if (languageCode.trim().toLowerCase() == 'en' && nameEn.trim().isNotEmpty) {
      return nameEn.trim();
    }
    return nameAr.trim().isNotEmpty ? nameAr.trim() : nameEn.trim();
  }

  factory DriverNationalityItem.fromJson(Map<String, dynamic> json) {
    return DriverNationalityItem(
      code: (json['code'] ?? '').toString().trim().toUpperCase(),
      nameAr: (json['nameAr'] ?? '').toString(),
      nameEn: (json['nameEn'] ?? '').toString(),
    );
  }
}

class DriverPersonalIdDraft {
  const DriverPersonalIdDraft({
    this.firstName,
    this.secondName,
    this.thirdName,
    this.lastName,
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
  final String? nationalityCode;
  final String? idNumber;
  final String? idIssuingAuthority;
  final DateTime? idIssueDate;
  final DateTime? idExpiryDate;
  final String? placeOfBirth;
  final DateTime? dateOfBirth;

  factory DriverPersonalIdDraft.fromJson(Map<String, dynamic> json) {
    return DriverPersonalIdDraft(
      firstName: json['firstName'] as String?,
      secondName: json['secondName'] as String?,
      thirdName: json['thirdName'] as String?,
      lastName: json['lastName'] as String?,
      nationalityCode: json['nationalityCode'] as String?,
      idNumber: json['idNumber'] as String?,
      idIssuingAuthority: json['idIssuingAuthority'] as String?,
      idIssueDate: json['idIssueDate'] != null
          ? DateTime.tryParse(json['idIssueDate'].toString())
          : null,
      idExpiryDate: json['idExpiryDate'] != null
          ? DateTime.tryParse(json['idExpiryDate'].toString())
          : null,
      placeOfBirth: json['placeOfBirth'] as String?,
      dateOfBirth: json['dateOfBirth'] != null
          ? DateTime.tryParse(json['dateOfBirth'].toString())
          : null,
    );
  }
}

class DriverLicenseDraft {
  const DriverLicenseDraft({
    this.driverType,
    this.licenseNumber,
    this.licenseCategory,
    this.licenseExpiryDate,
  });

  final String? driverType;
  final String? licenseNumber;
  final String? licenseCategory;
  final DateTime? licenseExpiryDate;

  factory DriverLicenseDraft.fromJson(Map<String, dynamic> json) {
    return DriverLicenseDraft(
      driverType: json['driverType'] as String?,
      licenseNumber: json['licenseNumber'] as String?,
      licenseCategory: json['licenseCategory'] as String?,
      licenseExpiryDate: json['licenseExpiryDate'] != null
          ? DateTime.tryParse(json['licenseExpiryDate'].toString())
          : null,
    );
  }
}

class DriverVerificationDocument {
  const DriverVerificationDocument({
    required this.id,
    required this.documentType,
    this.sectionType,
    this.mimeType = 'image/jpeg',
    this.fileSizeBytes = 0,
    this.downloadUrl,
    this.updatedAt,
  });

  final String id;
  final String documentType;
  final String? sectionType;
  final String mimeType;
  final int fileSizeBytes;
  final String? downloadUrl;
  final DateTime? updatedAt;

  String get effectiveStreamPath {
    final trimmedUrl = downloadUrl?.trim() ?? '';
    if (trimmedUrl.isNotEmpty) return trimmedUrl;
    final trimmedId = id.trim();
    if (trimmedId.isNotEmpty) {
      return '/api/v1/verification/documents/$trimmedId/stream';
    }
    return '';
  }

  factory DriverVerificationDocument.fromJson(Map<String, dynamic> json) {
    final rawId = (json['attachmentId'] ?? json['id'] ?? '').toString().trim();
    return DriverVerificationDocument(
      id: rawId,
      documentType:
          (json['documentType'] ?? '').toString().trim().toUpperCase(),
      sectionType: json['sectionType']?.toString().trim().toUpperCase(),
      mimeType: (json['mimeType'] ?? 'image/jpeg').toString(),
      fileSizeBytes: (json['fileSizeBytes'] as num?)?.toInt() ?? 0,
      downloadUrl: json['downloadUrl']?.toString(),
      updatedAt: json['updatedAt'] != null
          ? DateTime.tryParse(json['updatedAt'].toString())
          : null,
    );
  }
}

class DriverVerificationSectionStatus {
  const DriverVerificationSectionStatus({
    required this.sectionType,
    required this.status,
    this.rejectionReason,
    this.submittedAt,
    this.reviewedAt,
    this.canEdit = true,
    this.rejectType,
    this.expiryStatus,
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
  final String? expiryStatus;
  final DateTime? expiryDate;
  final bool? canUpdate;

  bool get isApproved => status.toUpperCase() == 'APPROVED';
  bool get isUnderReview => status.toUpperCase() == 'SUBMITTED';
  bool get isRejected => status.toUpperCase() == 'REJECTED';
  bool get isFinalRejection =>
      isRejected && (rejectType?.trim().toUpperCase() == 'FINAL');
  bool get isRetryRejection => isRejected && !isFinalRejection;
  bool get isExpiringSoon =>
      (expiryStatus?.trim().toUpperCase() == 'EXPIRING_SOON') ||
      status.toUpperCase() == 'EXPIRING_SOON';
  bool get isExpired =>
      (expiryStatus?.trim().toUpperCase() == 'EXPIRED') ||
      status.toUpperCase() == 'EXPIRED';
  bool get isValidApproved => isApproved && !isExpiringSoon && !isExpired;
  bool get canUpdateDocument =>
      canUpdate ?? (isRetryRejection || isExpiringSoon || isExpired);

  DriverVerificationSectionStatus copyWith({
    String? status,
    bool? canEdit,
    String? rejectType,
    String? expiryStatus,
    DateTime? expiryDate,
    bool? canUpdate,
  }) {
    return DriverVerificationSectionStatus(
      sectionType: sectionType,
      status: status ?? this.status,
      rejectionReason: rejectionReason,
      submittedAt: submittedAt,
      reviewedAt: reviewedAt,
      canEdit: canEdit ?? this.canEdit,
      rejectType: rejectType ?? this.rejectType,
      expiryStatus: expiryStatus ?? this.expiryStatus,
      expiryDate: expiryDate ?? this.expiryDate,
      canUpdate: canUpdate ?? this.canUpdate,
    );
  }

  factory DriverVerificationSectionStatus.fromJson(Map<String, dynamic> json) {
    return DriverVerificationSectionStatus(
      sectionType: (json['sectionType'] ?? '').toString().trim().toUpperCase(),
      status: (json['status'] ?? 'NOT_SUBMITTED').toString().trim().toUpperCase(),
      rejectionReason: json['rejectionReason'] as String?,
      submittedAt: json['submittedAt'] != null
          ? DateTime.tryParse(json['submittedAt'].toString())
          : null,
      reviewedAt: json['reviewedAt'] != null
          ? DateTime.tryParse(json['reviewedAt'].toString())
          : null,
      canEdit: json['canEdit'] as bool? ?? true,
      rejectType: json['rejectType']?.toString().trim().toUpperCase(),
      expiryStatus: json['expiryStatus']?.toString().trim().toUpperCase(),
      expiryDate: json['expiryDate'] != null
          ? DateTime.tryParse(json['expiryDate'].toString())
          : null,
      canUpdate: json['canUpdate'] as bool?,
    );
  }
}

class DriverVerificationState {
  const DriverVerificationState({
    required this.status,
    this.rejectionReason,
    this.isLockedForReview = false,
    this.canEdit = true,
    this.canUpdate,
    this.isAlreadyVerified = false,
    this.expiryStatus = 'VALID',
    this.nextDocumentExpiry,
    this.personalIdDraft,
    this.driverDraft,
    this.documents = const <DriverVerificationDocument>[],
    this.existingDocumentTypes = const <String>{},
    this.sections = const <DriverVerificationSectionStatus>[],
  });

  final String status;
  final String? rejectionReason;
  final bool isLockedForReview;
  final bool canEdit;
  final bool? canUpdate;
  final bool isAlreadyVerified;
  final String expiryStatus;
  final DateTime? nextDocumentExpiry;
  final DriverPersonalIdDraft? personalIdDraft;
  final DriverLicenseDraft? driverDraft;
  final List<DriverVerificationDocument> documents;
  final Set<String> existingDocumentTypes;
  final List<DriverVerificationSectionStatus> sections;

  bool get isApproved =>
      status.toUpperCase() == 'APPROVED' || isAlreadyVerified;
  bool get isUnderReview => status.toUpperCase() == 'SUBMITTED';
  bool get isRejected =>
      status.toUpperCase() == 'REJECTED' ||
      status.toUpperCase() == 'PARTIALLY_REJECTED';
  bool get isExpiringSoon => expiryStatus.toUpperCase() == 'EXPIRING_SOON';
  bool get isExpired => expiryStatus.toUpperCase() == 'EXPIRED';

  DriverVerificationDocument? documentFor(DriverPhotoSlot slot) {
    final target = slot.documentType.toUpperCase();
    for (final doc in documents) {
      if (doc.documentType.toUpperCase() == target) return doc;
    }
    return null;
  }

  DriverVerificationSectionStatus? sectionFor(String sectionType) {
    final upper = sectionType.trim().toUpperCase();
    for (final s in sections) {
      if (s.sectionType == upper) return s;
    }
    return null;
  }

  List<DriverVerificationSectionStatus> get rejectedSections =>
      sections.where((s) => s.isRejected).toList(growable: false);

  factory DriverVerificationState.fromJson(Map<String, dynamic> json) {
    final idRaw = json['personalIdDraft'];
    final drvRaw = json['driverDraft'];
    final docsRaw = json['documents'];
    final parsedDocs = <DriverVerificationDocument>[];
    final docTypes = <String>{};
    if (docsRaw is List) {
      for (final d in docsRaw) {
        if (d is Map<String, dynamic>) {
          final parsed = DriverVerificationDocument.fromJson(d);
          parsedDocs.add(parsed);
          if (parsed.documentType.isNotEmpty) {
            docTypes.add(parsed.documentType);
          }
        }
      }
    }
    final sectionsRaw = json['sections'];
    final parsedSections = <DriverVerificationSectionStatus>[];
    if (sectionsRaw is List) {
      for (final s in sectionsRaw) {
        if (s is Map<String, dynamic>) {
          parsedSections.add(DriverVerificationSectionStatus.fromJson(s));
        }
      }
    }
    return DriverVerificationState(
      status: (json['status'] ?? 'NOT_SUBMITTED').toString(),
      rejectionReason: json['rejectionReason'] as String?,
      isLockedForReview: json['isLockedForReview'] as bool? ?? false,
      canEdit: json['canEdit'] as bool? ?? true,
      canUpdate: json['canUpdate'] as bool?,
      isAlreadyVerified: json['isAlreadyVerified'] as bool? ?? false,
      expiryStatus:
          (json['expiryStatus'] ?? 'VALID').toString().trim().toUpperCase(),
      nextDocumentExpiry: json['nextDocumentExpiry'] != null
          ? DateTime.tryParse(json['nextDocumentExpiry'].toString())
          : null,
      personalIdDraft: idRaw is Map<String, dynamic>
          ? DriverPersonalIdDraft.fromJson(idRaw)
          : null,
      driverDraft: drvRaw is Map<String, dynamic>
          ? DriverLicenseDraft.fromJson(drvRaw)
          : null,
      documents: parsedDocs,
      existingDocumentTypes: docTypes,
      sections: parsedSections,
    );
  }
}

class CapturedDriverDocument {
  const CapturedDriverDocument({
    required this.slot,
    required this.bytes,
    this.mimeType = 'image/jpeg',
    required this.fileName,
  });

  final DriverPhotoSlot slot;
  final Uint8List bytes;
  final String mimeType;
  final String fileName;
}
