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
  });

  final String id;
  final String documentType;
  final String mimeType;
  final int fileSizeBytes;
  final DateTime? updatedAt;

  factory VerificationDocumentSummary.fromJson(Map<String, dynamic> json) {
    return VerificationDocumentSummary(
      id: (json['id'] ?? '').toString(),
      documentType: (json['documentType'] ?? '').toString(),
      mimeType: (json['mimeType'] ?? '').toString(),
      fileSizeBytes: (json['fileSizeBytes'] as num?)?.toInt() ?? 0,
      updatedAt: json['updatedAt'] != null
          ? DateTime.tryParse(json['updatedAt'].toString())?.toUtc()
          : null,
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

  bool get isApproved => status.toUpperCase() == 'APPROVED';
  bool get isUnderReview => status.toUpperCase() == 'SUBMITTED';
  bool get isRejected => status.toUpperCase() == 'REJECTED';

  factory PersonalIdVerificationState.fromJson(Map<String, dynamic> json) {
    final draftRaw = json['draft'];
    final docsRaw = json['documents'];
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
