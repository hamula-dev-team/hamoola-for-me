/// DTOs matching Hamoola.UserManagement Profile & Verification contracts
library;

import '../../domain/models/auth_user.dart';

class ProfileVerificationStatusDto {
  final String? verificationId;
  final String? status; // Draft, Submitted, Approved, Rejected, ClarificationRequested
  final int submissionNumber;
  final bool canEdit;
  final DateTime? submittedAtUtc;
  final DateTime? reviewedAtUtc;
  final String? publicNotes;
  final List<String> targetedFields;
  final List<String> targetedDocuments;
  final String? previousVerificationId;

  const ProfileVerificationStatusDto({
    this.verificationId,
    this.status,
    this.submissionNumber = 0,
    this.canEdit = true,
    this.submittedAtUtc,
    this.reviewedAtUtc,
    this.publicNotes,
    this.targetedFields = const [],
    this.targetedDocuments = const [],
    this.previousVerificationId,
  });

  bool get isDraft => status == null || status == 'Draft';
  bool get isSubmitted {
    final normalized = status?.trim().toLowerCase();
    return normalized == 'submitted' ||
        normalized == 'underreview' ||
        normalized == 'pendingreview' ||
        normalized == 'inreview';
  }

  bool get isApproved => status?.trim().toLowerCase() == 'approved';
  bool get isRejected => status == 'Rejected';
  bool get isClarificationRequested => status == 'ClarificationRequested';
  bool get isActionRequired =>
      status == 'ActionRequired' || status == 'ClarificationRequested';

  factory ProfileVerificationStatusDto.fromJson(Map<String, dynamic> json) {
    return ProfileVerificationStatusDto(
      verificationId: json['verificationId'] as String?,
      status: json['status'] as String?,
      submissionNumber: json['submissionNumber'] as int? ?? 0,
      canEdit: json['canEdit'] as bool? ?? true,
      submittedAtUtc: json['submittedAtUtc'] != null
          ? DateTime.tryParse(json['submittedAtUtc'] as String)
          : null,
      reviewedAtUtc: json['reviewedAtUtc'] != null
          ? DateTime.tryParse(json['reviewedAtUtc'] as String)
          : null,
      publicNotes: json['publicNotes'] as String?,
      targetedFields: (json['targetedFields'] as List<dynamic>?)
              ?.map((value) => value.toString()).toList() ??
          const [],
      targetedDocuments: (json['targetedDocuments'] as List<dynamic>?)
              ?.map((value) => value.toString()).toList() ??
          const [],
      previousVerificationId: json['previousVerificationId']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'verificationId': verificationId,
      'status': status,
      'submissionNumber': submissionNumber,
      'canEdit': canEdit,
      'submittedAtUtc': submittedAtUtc?.toIso8601String(),
      'reviewedAtUtc': reviewedAtUtc?.toIso8601String(),
      'publicNotes': publicNotes,
      'targetedFields': targetedFields,
      'targetedDocuments': targetedDocuments,
      'previousVerificationId': previousVerificationId,
    };
  }
}

class ProfileDocumentDto {
  final String id;
  final String type;
  final String contentType;
  final int length;
  final DateTime uploadedAtUtc;
  final String? fileName;
  final String? documentStatus;
  final String? documentNumber;
  final String? issueDate;
  final String? expiryDate;
  final String? rejectionReason;

  String get documentId => id;
  String get documentType => type;
  String get mimeType => contentType;
  int get fileSizeBytes => length;

  const ProfileDocumentDto({
    required this.id,
    required this.type,
    required this.contentType,
    required this.length,
    required this.uploadedAtUtc,
    this.fileName,
    this.documentStatus,
    this.documentNumber,
    this.issueDate,
    this.expiryDate,
    this.rejectionReason,
  });

  factory ProfileDocumentDto.fromJson(Map<String, dynamic> json) {
    return ProfileDocumentDto(
      id: (json['id'] ?? json['documentId'])?.toString() ?? '',
      type: (json['type'] ?? json['documentType'])?.toString() ?? '',
      contentType:
          (json['contentType'] ?? json['mimeType'])?.toString() ??
          'application/octet-stream',
      length:
          (json['length'] as num?)?.toInt() ??
          (json['fileSizeBytes'] as num?)?.toInt() ??
          0,
      uploadedAtUtc:
          DateTime.tryParse(json['uploadedAtUtc']?.toString() ?? '') ??
          DateTime.now().toUtc(),
      fileName: json['fileName']?.toString(),
      documentStatus: json['documentStatus']?.toString(),
      documentNumber: json['documentNumber']?.toString(),
      issueDate: json['issueDate']?.toString(),
      expiryDate: json['expiryDate']?.toString(),
      rejectionReason: json['rejectionReason']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'documentId': id,
    'type': type,
    'documentType': type,
    'contentType': contentType,
    'mimeType': contentType,
    'length': length,
    'fileSizeBytes': length,
    'uploadedAtUtc': uploadedAtUtc.toUtc().toIso8601String(),
    if (fileName != null) 'fileName': fileName,
    if (documentStatus != null) 'documentStatus': documentStatus,
    if (documentNumber != null) 'documentNumber': documentNumber,
    if (issueDate != null) 'issueDate': issueDate,
    if (expiryDate != null) 'expiryDate': expiryDate,
    if (rejectionReason != null) 'rejectionReason': rejectionReason,
  };
}

class DraftRejectionInfoDto {
  final DateTime? rejectedAtUtc;
  final String? rejectionReasonSummary;
  final int submissionNumber;

  const DraftRejectionInfoDto({
    this.rejectedAtUtc,
    this.rejectionReasonSummary,
    this.submissionNumber = 0,
  });

  factory DraftRejectionInfoDto.fromJson(Map<String, dynamic> json) =>
      DraftRejectionInfoDto(
        rejectedAtUtc: json['rejectedAtUtc'] != null
            ? DateTime.tryParse(json['rejectedAtUtc'].toString())
            : null,
        rejectionReasonSummary: json['rejectionReasonSummary']?.toString(),
        submissionNumber: (json['submissionNumber'] as num?)?.toInt() ?? 0,
      );

  Map<String, dynamic> toJson() => {
    if (rejectedAtUtc != null)
      'rejectedAtUtc': rejectedAtUtc!.toUtc().toIso8601String(),
    if (rejectionReasonSummary != null)
      'rejectionReasonSummary': rejectionReasonSummary,
    'submissionNumber': submissionNumber,
  };
}

class IdentityProfileDataDto {
  final String? fullName;
  final String? firstName;
  final String? fatherName;
  final String? grandfatherName;
  final String? familyName;
  final String? documentType; // NationalId, NationalIdCard, Passport
  final String? nationality;
  final String? documentNumber;
  final String? issuingAuthority;
  final String? issueDate;
  final String? expiryDate;
  final String? birthPlace;
  final String? birthDate;
  final String? personalPhotoDocumentId;
  final String? identityFrontDocumentId;
  final String? identityBackDocumentId;
  final String? selfieDocumentId;

  const IdentityProfileDataDto({
    this.fullName,
    this.firstName,
    this.fatherName,
    this.grandfatherName,
    this.familyName,
    this.documentType,
    this.nationality,
    this.documentNumber,
    this.issuingAuthority,
    this.issueDate,
    this.expiryDate,
    this.birthPlace,
    this.birthDate,
    this.personalPhotoDocumentId,
    this.identityFrontDocumentId,
    this.identityBackDocumentId,
    this.selfieDocumentId,
  });

  factory IdentityProfileDataDto.fromJson(Map<String, dynamic> json) {
    final first = json['firstName']?.toString().trim();
    final father = json['fatherName']?.toString().trim();
    final grandfather = json['grandfatherName']?.toString().trim();
    final family = json['familyName']?.toString().trim();
    final composedFullName = [
      first,
      father,
      grandfather,
      family,
    ].where((part) => part != null && part.isNotEmpty).join(' ');
    final explicitFullName = json['fullName']?.toString();

    return IdentityProfileDataDto(
      fullName: (explicitFullName != null && explicitFullName.trim().isNotEmpty)
          ? explicitFullName
          : (composedFullName.isNotEmpty ? composedFullName : null),
      firstName: first?.isNotEmpty == true ? first : null,
      fatherName: father?.isNotEmpty == true ? father : null,
      grandfatherName: grandfather?.isNotEmpty == true ? grandfather : null,
      familyName: family?.isNotEmpty == true ? family : null,
      documentType:
          json['documentType']?.toString() ?? json['identityType']?.toString(),
      nationality: json['nationality']?.toString(),
      documentNumber:
          json['documentNumber']?.toString() ?? json['nationalId']?.toString(),
      issuingAuthority: json['issuingAuthority']?.toString(),
      issueDate: json['issueDate']?.toString(),
      expiryDate: json['expiryDate']?.toString(),
      birthPlace:
          json['birthPlace']?.toString() ?? json['placeOfBirth']?.toString(),
      birthDate:
          json['birthDate']?.toString() ?? json['dateOfBirth']?.toString(),
      personalPhotoDocumentId: json['personalPhotoDocumentId']?.toString(),
      identityFrontDocumentId: json['identityFrontDocumentId']?.toString(),
      identityBackDocumentId: json['identityBackDocumentId']?.toString(),
      selfieDocumentId: json['selfieDocumentId']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      if (fullName != null) 'fullName': fullName,
      if (firstName != null) 'firstName': firstName,
      if (fatherName != null) 'fatherName': fatherName,
      if (grandfatherName != null) 'grandfatherName': grandfatherName,
      if (familyName != null) 'familyName': familyName,
      if (documentType != null) 'documentType': documentType,
      if (nationality != null) 'nationality': nationality,
      if (documentNumber != null) 'documentNumber': documentNumber,
      if (issuingAuthority != null) 'issuingAuthority': issuingAuthority,
      if (issueDate != null) 'issueDate': issueDate,
      if (expiryDate != null) 'expiryDate': expiryDate,
      if (birthPlace != null) 'birthPlace': birthPlace,
      if (birthDate != null) 'birthDate': birthDate,
      if (personalPhotoDocumentId != null)
        'personalPhotoDocumentId': personalPhotoDocumentId,
      if (identityFrontDocumentId != null)
        'identityFrontDocumentId': identityFrontDocumentId,
      if (identityBackDocumentId != null)
        'identityBackDocumentId': identityBackDocumentId,
      if (selfieDocumentId != null) 'selfieDocumentId': selfieDocumentId,
    };
  }
}

class CommercialRegistryDataDto {
  final String? businessName;
  final String? registrationNumber;
  final String? legalForm;
  final String? businessActivity;
  final String? issuingOffice;
  final String? registrationDate;
  final String? renewalOrExpiryDate;
  final String? registeredAddress;
  final String? businessDescription;
  final String? taxNumber;
  final String? taxCardDocumentId;
  final bool? applicantIsRegisteredOwnerOrManager;
  final String? registryFrontDocumentId;
  final String? registryBackDocumentId;
  final String? registryPdfDocumentId;

  const CommercialRegistryDataDto({
    this.businessName,
    this.registrationNumber,
    this.legalForm,
    this.businessActivity,
    this.issuingOffice,
    this.registrationDate,
    this.renewalOrExpiryDate,
    this.registeredAddress,
    this.businessDescription,
    this.taxNumber,
    this.taxCardDocumentId,
    this.applicantIsRegisteredOwnerOrManager,
    this.registryFrontDocumentId,
    this.registryBackDocumentId,
    this.registryPdfDocumentId,
  });

  factory CommercialRegistryDataDto.fromJson(Map<String, dynamic> json) {
    return CommercialRegistryDataDto(
      businessName: json['businessName'] as String?,
      registrationNumber: json['registrationNumber'] as String?,
      legalForm: json['legalForm'] as String?,
      businessActivity: json['businessActivity'] as String?,
      issuingOffice: json['issuingOffice'] as String?,
      registrationDate: json['registrationDate'] as String?,
      renewalOrExpiryDate: json['renewalOrExpiryDate'] as String?,
      registeredAddress: json['registeredAddress'] as String?,
      businessDescription: json['businessDescription'] as String?,
      taxNumber: json['taxNumber'] as String?,
      taxCardDocumentId: json['taxCardDocumentId'] as String?,
      applicantIsRegisteredOwnerOrManager: json['applicantIsRegisteredOwnerOrManager'] as bool?,
      registryFrontDocumentId: json['registryFrontDocumentId'] as String?,
      registryBackDocumentId: json['registryBackDocumentId'] as String?,
      registryPdfDocumentId: json['registryPdfDocumentId'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      if (businessName != null) 'businessName': businessName,
      if (registrationNumber != null) 'registrationNumber': registrationNumber,
      if (legalForm != null) 'legalForm': legalForm,
      if (businessActivity != null) 'businessActivity': businessActivity,
      if (issuingOffice != null) 'issuingOffice': issuingOffice,
      if (registrationDate != null) 'registrationDate': registrationDate,
      if (renewalOrExpiryDate != null) 'renewalOrExpiryDate': renewalOrExpiryDate,
      if (registeredAddress != null) 'registeredAddress': registeredAddress,
      if (businessDescription != null) 'businessDescription': businessDescription,
      if (taxNumber != null) 'taxNumber': taxNumber,
      if (taxCardDocumentId != null) 'taxCardDocumentId': taxCardDocumentId,
      if (applicantIsRegisteredOwnerOrManager != null)
        'applicantIsRegisteredOwnerOrManager': applicantIsRegisteredOwnerOrManager,
      if (registryFrontDocumentId != null) 'registryFrontDocumentId': registryFrontDocumentId,
      if (registryBackDocumentId != null) 'registryBackDocumentId': registryBackDocumentId,
      if (registryPdfDocumentId != null) 'registryPdfDocumentId': registryPdfDocumentId,
    };
  }
}

class RepresentativeDataDto {
  final String? fullName;
  final String? identityDocumentType;
  final String? identityDocumentNumber;
  final String? authorizationDocumentId;

  const RepresentativeDataDto({
    this.fullName,
    this.identityDocumentType,
    this.identityDocumentNumber,
    this.authorizationDocumentId,
  });

  factory RepresentativeDataDto.fromJson(Map<String, dynamic> json) =>
      RepresentativeDataDto(
        fullName: json['fullName'] as String?,
        identityDocumentType: json['identityDocumentType'] as String?,
        identityDocumentNumber: json['identityDocumentNumber'] as String?,
        authorizationDocumentId: json['authorizationDocumentId']?.toString(),
      );

  Map<String, dynamic> toJson() => {
        if (fullName != null) 'fullName': fullName,
        if (identityDocumentType != null)
          'identityDocumentType': identityDocumentType,
        if (identityDocumentNumber != null)
          'identityDocumentNumber': identityDocumentNumber,
        if (authorizationDocumentId != null)
          'authorizationDocumentId': authorizationDocumentId,
      };
}

class DriverLicenseDataDto {
  final String? licenseNumber;
  final String? licenseType;
  final String? licenseStatus;
  // Kept as a read-only alias for older presentation code during migration.
  final String? category;
  final String? issuingAuthority;
  final String? issueDate;
  final String? expiryDate;
  final String? frontDocumentId;
  final String? backDocumentId;

  const DriverLicenseDataDto({
    this.licenseNumber,
    this.licenseType,
    this.licenseStatus,
    this.category,
    this.issuingAuthority,
    this.issueDate,
    this.expiryDate,
    this.frontDocumentId,
    this.backDocumentId,
  });

  factory DriverLicenseDataDto.fromJson(Map<String, dynamic> json) {
    return DriverLicenseDataDto(
      licenseNumber: json['licenseNumber'] as String?,
      licenseType: json['licenseType'] as String? ?? json['category'] as String?,
      licenseStatus: json['licenseStatus'] as String?,
      category: json['licenseType'] as String? ?? json['category'] as String?,
      issuingAuthority: json['issuingAuthority'] as String?,
      issueDate: json['issueDate'] as String?,
      expiryDate: json['expiryDate'] as String?,
      frontDocumentId: json['frontDocumentId'] as String?,
      backDocumentId: json['backDocumentId'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      if (licenseNumber != null) 'licenseNumber': licenseNumber,
      if ((licenseType ?? category) != null)
        'licenseType': licenseType ?? category,
      if (licenseStatus != null) 'licenseStatus': licenseStatus,
      if (issuingAuthority != null) 'issuingAuthority': issuingAuthority,
      if (issueDate != null) 'issueDate': issueDate,
      if (expiryDate != null) 'expiryDate': expiryDate,
      if (frontDocumentId != null) 'frontDocumentId': frontDocumentId,
      if (backDocumentId != null) 'backDocumentId': backDocumentId,
    };
  }
}

class DriverTransportUnitDataDto {
  final String? trailerType;
  final String? manufacturer;
  final String? model;
  final int? year;
  final String? plateNumber;
  final String? chassisNumber;
  final String? color;
  final String? bodyType;
  final String? registrationCardNumber;
  final String? registrationIssueDate;
  final String? registrationExpiryDate;
  final String? registrationIssuingAuthority;
  final String? frontDocumentId;
  final String? backDocumentId;
  final String? sideDocumentId;
  final String? plateDocumentId;
  final String? registrationFrontDocumentId;
  final String? registrationBackDocumentId;
  final String? ownershipDocumentId;
  final String? verificationStatus;

  const DriverTransportUnitDataDto({
    this.trailerType,
    this.manufacturer,
    this.model,
    this.year,
    this.plateNumber,
    this.chassisNumber,
    this.color,
    this.bodyType,
    this.registrationCardNumber,
    this.registrationIssueDate,
    this.registrationExpiryDate,
    this.registrationIssuingAuthority,
    this.frontDocumentId,
    this.backDocumentId,
    this.sideDocumentId,
    this.plateDocumentId,
    this.registrationFrontDocumentId,
    this.registrationBackDocumentId,
    this.ownershipDocumentId,
    this.verificationStatus,
  });

  factory DriverTransportUnitDataDto.fromJson(Map<String, dynamic> json) =>
      DriverTransportUnitDataDto(
        trailerType: json['trailerType'] as String?,
        manufacturer: json['manufacturer'] as String?,
        model: json['model'] as String?,
        year: json['year'] as int?,
        plateNumber: json['plateNumber'] as String?,
        chassisNumber: json['chassisNumber'] as String?,
        color: json['color'] as String?,
        bodyType: json['bodyType'] as String?,
        registrationCardNumber: json['registrationCardNumber'] as String?,
        registrationIssueDate: json['registrationIssueDate'] as String?,
        registrationExpiryDate: json['registrationExpiryDate'] as String?,
        registrationIssuingAuthority:
            json['registrationIssuingAuthority'] as String?,
        frontDocumentId: json['frontDocumentId']?.toString(),
        backDocumentId: json['backDocumentId']?.toString(),
        sideDocumentId: json['sideDocumentId']?.toString(),
        plateDocumentId: json['plateDocumentId']?.toString(),
        registrationFrontDocumentId:
            json['registrationFrontDocumentId']?.toString(),
        registrationBackDocumentId:
            json['registrationBackDocumentId']?.toString(),
        ownershipDocumentId: json['ownershipDocumentId']?.toString(),
        verificationStatus: json['verificationStatus']?.toString(),
      );

  Map<String, dynamic> toJson() => {
        if (trailerType != null) 'trailerType': trailerType,
        if (manufacturer != null) 'manufacturer': manufacturer,
        if (model != null) 'model': model,
        if (year != null) 'year': year,
        if (plateNumber != null) 'plateNumber': plateNumber,
        if (chassisNumber != null) 'chassisNumber': chassisNumber,
        if (color != null) 'color': color,
        if (bodyType != null) 'bodyType': bodyType,
        if (registrationCardNumber != null)
          'registrationCardNumber': registrationCardNumber,
        if (registrationIssueDate != null)
          'registrationIssueDate': registrationIssueDate,
        if (registrationExpiryDate != null)
          'registrationExpiryDate': registrationExpiryDate,
        if (registrationIssuingAuthority != null)
          'registrationIssuingAuthority': registrationIssuingAuthority,
        if (frontDocumentId != null) 'frontDocumentId': frontDocumentId,
        if (backDocumentId != null) 'backDocumentId': backDocumentId,
        if (sideDocumentId != null) 'sideDocumentId': sideDocumentId,
        if (plateDocumentId != null) 'plateDocumentId': plateDocumentId,
        if (registrationFrontDocumentId != null)
          'registrationFrontDocumentId': registrationFrontDocumentId,
        if (registrationBackDocumentId != null)
          'registrationBackDocumentId': registrationBackDocumentId,
        if (ownershipDocumentId != null)
          'ownershipDocumentId': ownershipDocumentId,
      };
}

class DriverVehicleDataDto {
  final String? vehicleType;
  final double? maximumCapacityKg;
  final double? volumeM3;
  final DriverTransportUnitDataDto? unit;
  final DriverTransportUnitDataDto? trailer;
  // Legacy display aliases; never serialized to the backend.
  final String? category;
  final String? manufacturer;
  final String? model;
  final int? year;
  final String? plateNumber;
  final String? color;
  final double? maximumCapacity;
  final String? capacityUnit;
  final String? bodyType;
  final double? volume;
  final int? trailersCount;
  final List<String> cargoTypes;
  final List<String> serviceAreas;
  final String? operatingNotes;
  final String? frontDocumentId;
  final String? backDocumentId;
  final String? sideDocumentId;
  final String? plateDocumentId;

  const DriverVehicleDataDto({
    this.vehicleType,
    this.maximumCapacityKg,
    this.volumeM3,
    this.unit,
    this.trailer,
    this.category,
    this.manufacturer,
    this.model,
    this.year,
    this.plateNumber,
    this.color,
    this.maximumCapacity,
    this.capacityUnit,
    this.bodyType,
    this.volume,
    this.trailersCount,
    this.cargoTypes = const [],
    this.serviceAreas = const [],
    this.operatingNotes,
    this.frontDocumentId,
    this.backDocumentId,
    this.sideDocumentId,
    this.plateDocumentId,
  });

  factory DriverVehicleDataDto.fromJson(Map<String, dynamic> json) {
    DriverTransportUnitDataDto? unit;
    DriverTransportUnitDataDto? trailer;
    if (json['unit'] is Map<String, dynamic>) {
      unit = DriverTransportUnitDataDto.fromJson(
        json['unit'] as Map<String, dynamic>,
      );
    } else {
      unit = DriverTransportUnitDataDto(
        manufacturer: json['manufacturer'] as String?,
        model: json['model'] as String?,
        year: json['year'] as int?,
        plateNumber: json['plateNumber'] as String?,
        color: json['color'] as String?,
        bodyType: json['bodyType'] as String?,
        frontDocumentId: json['frontDocumentId']?.toString(),
        backDocumentId: json['backDocumentId']?.toString(),
        sideDocumentId: json['sideDocumentId']?.toString(),
        plateDocumentId: json['plateDocumentId']?.toString(),
      );
    }
    if (json['trailer'] is Map<String, dynamic>) {
      trailer = DriverTransportUnitDataDto.fromJson(
        json['trailer'] as Map<String, dynamic>,
      );
    }
    return DriverVehicleDataDto(
      vehicleType: json['vehicleType'] as String?,
      maximumCapacityKg:
          (json['maximumCapacityKg'] as num?)?.toDouble() ??
          (json['maximumCapacity'] as num?)?.toDouble(),
      volumeM3: (json['volumeM3'] as num?)?.toDouble() ??
          (json['volume'] as num?)?.toDouble(),
      unit: unit,
      trailer: trailer,
      category: json['category'] as String?,
      manufacturer: json['manufacturer'] as String?,
      model: json['model'] as String?,
      year: json['year'] as int?,
      plateNumber: json['plateNumber'] as String?,
      color: json['color'] as String?,
      maximumCapacity: (json['maximumCapacity'] as num?)?.toDouble(),
      capacityUnit: json['capacityUnit'] as String?,
      bodyType: json['bodyType'] as String?,
      volume: (json['volume'] as num?)?.toDouble(),
      trailersCount: json['trailersCount'] as int?,
      cargoTypes: (json['cargoTypes'] as List<dynamic>?)?.map((e) => e.toString()).toList() ?? [],
      serviceAreas: (json['serviceAreas'] as List<dynamic>?)?.map((e) => e.toString()).toList() ?? [],
      operatingNotes: json['operatingNotes'] as String?,
      frontDocumentId: json['frontDocumentId'] as String?,
      backDocumentId: json['backDocumentId'] as String?,
      sideDocumentId: json['sideDocumentId'] as String?,
      plateDocumentId: json['plateDocumentId'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      if (vehicleType != null) 'vehicleType': vehicleType,
      if (maximumCapacityKg != null) 'maximumCapacityKg': maximumCapacityKg,
      if (volumeM3 != null) 'volumeM3': volumeM3,
      if (unit != null) 'unit': unit!.toJson(),
      if (trailer != null) 'trailer': trailer!.toJson(),
    };
  }
}

class UserProfileViewDto {
  final String profileId;
  final String userId;
  final String fullName;
  final String accountType; // ServiceRequester, Driver, TransportOffice
  final String? requesterProfileType; // IndividualRequester, CommercialRequester
  final String profileType; // IndividualRequester, CommercialRequester, Driver
  final IdentityProfileDataDto? identityData;
  final CommercialRegistryDataDto? commercialRequester;
  final RepresentativeDataDto? representativeData;
  final DriverLicenseDataDto? driverLicense;
  final DriverVehicleDataDto? driverVehicle;
  final List<ProfileDocumentDto> documents;
  final ProfileVerificationStatusDto verification;
  final DateTime createdAtUtc;
  final DateTime updatedAtUtc;

  const UserProfileViewDto({
    required this.profileId,
    required this.userId,
    required this.fullName,
    required this.accountType,
    this.requesterProfileType,
    required this.profileType,
    this.identityData,
    this.commercialRequester,
    this.representativeData,
    this.driverLicense,
    this.driverVehicle,
    this.documents = const [],
    required this.verification,
    required this.createdAtUtc,
    required this.updatedAtUtc,
  });

  bool get isClient =>
      accountType == 'Customer' ||
      profileType == 'Customer' ||
      profileType == 'IndividualRequester' ||
      requesterProfileType == 'IndividualRequester';
  bool get isMerchant =>
      accountType == 'IndividualMerchant' ||
      profileType == 'IndividualMerchant' ||
      profileType == 'CommercialRequester' ||
      requesterProfileType == 'CommercialRequester';
  bool get isShipper =>
      isClient ||
      isMerchant ||
      accountType == 'Shipper' ||
      profileType == 'Shipper';
  bool get isDriver => profileType == 'Driver' || accountType == 'Driver';
  AuthUserRole get authRole => isDriver
      ? AuthUserRole.driver
      : (isMerchant ? AuthUserRole.merchant : AuthUserRole.client);

  factory UserProfileViewDto.fromJson(Map<String, dynamic> json) {
    CommercialRegistryDataDto? commercialReg;
    RepresentativeDataDto? representative;
    if (json['commercialRequester'] is Map<String, dynamic>) {
      final comm = json['commercialRequester'] as Map<String, dynamic>;
      if (comm['registryData'] is Map<String, dynamic>) {
        commercialReg = CommercialRegistryDataDto.fromJson(comm['registryData'] as Map<String, dynamic>);
      } else {
        commercialReg = CommercialRegistryDataDto.fromJson(comm);
      }
      if (comm['representativeData'] is Map<String, dynamic>) {
        representative = RepresentativeDataDto.fromJson(
          comm['representativeData'] as Map<String, dynamic>,
        );
      }
    }

    DriverLicenseDataDto? driverLic;
    DriverVehicleDataDto? driverVeh;
    if (json['driver'] is Map<String, dynamic>) {
      final drv = json['driver'] as Map<String, dynamic>;
      if (drv['licenseData'] is Map<String, dynamic>) {
        driverLic = DriverLicenseDataDto.fromJson(drv['licenseData'] as Map<String, dynamic>);
      }
      if (drv['vehicleData'] is Map<String, dynamic>) {
        driverVeh = DriverVehicleDataDto.fromJson(drv['vehicleData'] as Map<String, dynamic>);
      }
    }

    return UserProfileViewDto(
      profileId: json['profileId'] as String,
      userId: json['userId'] as String,
      fullName: json['fullName'] as String? ?? '',
      accountType: json['accountType'] as String? ?? 'Customer',
      requesterProfileType: json['requesterProfileType'] as String?,
      profileType: json['profileType'] as String? ?? 'Customer',
      identityData: json['identityData'] is Map<String, dynamic>
          ? IdentityProfileDataDto.fromJson(json['identityData'] as Map<String, dynamic>)
          : null,
      commercialRequester: commercialReg,
      representativeData: representative,
      driverLicense: driverLic,
      driverVehicle: driverVeh,
      documents: (json['documents'] as List<dynamic>?)
              ?.map((e) => ProfileDocumentDto.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
      verification: json['verification'] is Map<String, dynamic>
          ? ProfileVerificationStatusDto.fromJson(json['verification'] as Map<String, dynamic>)
          : const ProfileVerificationStatusDto(),
      createdAtUtc: json['createdAtUtc'] != null
          ? DateTime.parse(json['createdAtUtc'] as String)
          : DateTime.now(),
      updatedAtUtc: json['updatedAtUtc'] != null
          ? DateTime.parse(json['updatedAtUtc'] as String)
          : DateTime.now(),
    );
  }
}

class PendingDocumentUploadOperationDto {
  final String operationId;
  final String documentType;
  final String operationKind;
  final String targetDocumentId;
  final String? replacedDocumentId;
  final String status;
  final bool isPendingPromotion;
  final String? failureReason;
  final bool isPermanentFailure;
  final bool isExhausted;
  final int retryCount;
  final DateTime? nextRetryAtUtc;
  final DateTime updatedAtUtc;
  final DateTime? completedAtUtc;
  final DateTime? compensatedAtUtc;

  const PendingDocumentUploadOperationDto({
    required this.operationId,
    required this.documentType,
    required this.operationKind,
    required this.targetDocumentId,
    this.replacedDocumentId,
    required this.status,
    required this.isPendingPromotion,
    this.failureReason,
    this.isPermanentFailure = false,
    this.isExhausted = false,
    this.retryCount = 0,
    this.nextRetryAtUtc,
    required this.updatedAtUtc,
    this.completedAtUtc,
    this.compensatedAtUtc,
  });

  bool get isCompensated => status == 'Compensated';
  bool get isCompleted => status == 'Completed';
  bool get isTerminalFailure =>
      !isPendingPromotion && (isCompensated || isPermanentFailure || isExhausted);

  factory PendingDocumentUploadOperationDto.fromJson(Map<String, dynamic> json) =>
      PendingDocumentUploadOperationDto(
        operationId: json['operationId']?.toString() ?? '',
        documentType: json['documentType']?.toString() ?? '',
        operationKind: json['operationKind']?.toString() ?? 'DraftUpload',
        targetDocumentId: json['targetDocumentId']?.toString() ?? '',
        replacedDocumentId: json['replacedDocumentId']?.toString(),
        status: json['status']?.toString() ?? '',
        isPendingPromotion: json['isPendingPromotion'] as bool? ?? false,
        failureReason: json['failureReason']?.toString(),
        isPermanentFailure: json['isPermanentFailure'] as bool? ?? false,
        isExhausted: json['isExhausted'] as bool? ?? false,
        retryCount: (json['retryCount'] as num?)?.toInt() ?? 0,
        nextRetryAtUtc: json['nextRetryAtUtc'] != null
            ? DateTime.tryParse(json['nextRetryAtUtc'].toString())?.toUtc()
            : null,
        updatedAtUtc: DateTime.tryParse(json['updatedAtUtc']?.toString() ?? '')
                ?.toUtc() ??
            DateTime.now().toUtc(),
        completedAtUtc: json['completedAtUtc'] != null
            ? DateTime.tryParse(json['completedAtUtc'].toString())?.toUtc()
            : null,
        compensatedAtUtc: json['compensatedAtUtc'] != null
            ? DateTime.tryParse(json['compensatedAtUtc'].toString())?.toUtc()
            : null,
      );

  Map<String, dynamic> toJson() => {
        'operationId': operationId,
        'documentType': documentType,
        'operationKind': operationKind,
        'targetDocumentId': targetDocumentId,
        if (replacedDocumentId != null)
          'replacedDocumentId': replacedDocumentId,
        'status': status,
        'isPendingPromotion': isPendingPromotion,
        if (failureReason != null) 'failureReason': failureReason,
        'isPermanentFailure': isPermanentFailure,
        'isExhausted': isExhausted,
        'retryCount': retryCount,
        if (nextRetryAtUtc != null)
          'nextRetryAtUtc': nextRetryAtUtc!.toUtc().toIso8601String(),
        'updatedAtUtc': updatedAtUtc.toUtc().toIso8601String(),
        if (completedAtUtc != null)
          'completedAtUtc': completedAtUtc!.toUtc().toIso8601String(),
        if (compensatedAtUtc != null)
          'compensatedAtUtc': compensatedAtUtc!.toUtc().toIso8601String(),
      };
}

class ProfileDraftDto {
  final String? draftId;
  final String? draftStatus;
  final String? accountType;
  final int revision;
  final DateTime updatedAtUtc;
  final DateTime? frozenAtUtc;
  final DateTime? resumedAtUtc;
  final String fullName;
  final IdentityProfileDataDto? identityData;
  final Map<String, dynamic>? specializedData;
  final DraftRejectionInfoDto? rejectionInfo;
  final CommercialRegistryDataDto? commercialRegistryData;
  final RepresentativeDataDto? representativeData;
  final DriverLicenseDataDto? driverLicenseData;
  final DriverVehicleDataDto? vehicleData;
  final List<ProfileDocumentDto> documents;
  final List<PendingDocumentUploadOperationDto> pendingUploadOperations;

  int get editVersion => revision;
  bool get isFrozen => draftStatus == 'Frozen';
  bool get isSubmitted =>
      draftStatus == 'Submitted' || draftStatus == 'UnderReview';
  bool get isApproved => draftStatus == 'Approved';
  bool get isActionRequired =>
      draftStatus == 'ActionRequired' ||
      draftStatus == 'ClarificationRequested';

  const ProfileDraftDto({
    this.draftId,
    this.draftStatus,
    this.accountType,
    required this.revision,
    required this.updatedAtUtc,
    this.frozenAtUtc,
    this.resumedAtUtc,
    required this.fullName,
    this.identityData,
    this.specializedData,
    this.rejectionInfo,
    this.commercialRegistryData,
    this.representativeData,
    this.driverLicenseData,
    this.vehicleData,
    this.documents = const [],
    this.pendingUploadOperations = const [],
  });

  factory ProfileDraftDto.fromJson(Map<String, dynamic> json) {
    final rawIdentity = json['identityData'] is Map<String, dynamic>
        ? json['identityData'] as Map<String, dynamic>
        : (json['commonIdentity'] is Map<String, dynamic>
            ? json['commonIdentity'] as Map<String, dynamic>
            : null);

    return ProfileDraftDto(
      draftId: json['draftId']?.toString(),
      draftStatus: json['draftStatus']?.toString(),
      accountType: json['accountType']?.toString(),
      revision: (json['editVersion'] as num?)?.toInt() ??
          (json['revision'] as num?)?.toInt() ??
          0,
      updatedAtUtc: DateTime.tryParse(json['updatedAtUtc']?.toString() ?? '') ??
          DateTime.tryParse(json['lastActivityAtUtc']?.toString() ?? '') ??
          DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
      frozenAtUtc: json['frozenAtUtc'] != null
          ? DateTime.tryParse(json['frozenAtUtc'].toString())
          : null,
      resumedAtUtc: json['resumedAtUtc'] != null
          ? DateTime.tryParse(json['resumedAtUtc'].toString())
          : null,
      fullName: json['fullName']?.toString() ?? '',
      identityData: rawIdentity != null
          ? IdentityProfileDataDto.fromJson(rawIdentity)
          : null,
      specializedData: json['specializedData'] is Map<String, dynamic>
          ? Map<String, dynamic>.from(
              json['specializedData'] as Map<String, dynamic>,
            )
          : null,
      rejectionInfo: json['rejectionInfo'] is Map<String, dynamic>
          ? DraftRejectionInfoDto.fromJson(
              json['rejectionInfo'] as Map<String, dynamic>,
            )
          : null,
      commercialRegistryData:
          json['commercialRegistryData'] is Map<String, dynamic>
              ? CommercialRegistryDataDto.fromJson(
                  json['commercialRegistryData'] as Map<String, dynamic>,
                )
              : null,
      representativeData: json['representativeData'] is Map<String, dynamic>
          ? RepresentativeDataDto.fromJson(
              json['representativeData'] as Map<String, dynamic>,
            )
          : null,
      driverLicenseData: json['driverLicenseData'] is Map<String, dynamic>
          ? DriverLicenseDataDto.fromJson(
              json['driverLicenseData'] as Map<String, dynamic>,
            )
          : null,
      vehicleData: json['vehicleData'] is Map<String, dynamic>
          ? DriverVehicleDataDto.fromJson(
              json['vehicleData'] as Map<String, dynamic>,
            )
          : null,
      documents: (json['documents'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map(ProfileDocumentDto.fromJson)
              .toList() ??
          const [],
      pendingUploadOperations: (json['pendingUploadOperations'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map(PendingDocumentUploadOperationDto.fromJson)
              .toList() ??
          const [],
    );
  }

  factory ProfileDraftDto.fromProfile(UserProfileViewDto profile) =>
      ProfileDraftDto(
        revision: 0,
        updatedAtUtc: profile.updatedAtUtc,
        fullName: profile.fullName,
        identityData: profile.identityData,
        commercialRegistryData: profile.commercialRequester,
        representativeData: profile.representativeData,
        driverLicenseData: profile.driverLicense,
        vehicleData: profile.driverVehicle,
        documents: profile.documents,
      );

  ProfileDraftDto copyWith({
    String? draftId,
    String? draftStatus,
    String? accountType,
    int? revision,
    DateTime? updatedAtUtc,
    DateTime? frozenAtUtc,
    DateTime? resumedAtUtc,
    String? fullName,
    IdentityProfileDataDto? identityData,
    Map<String, dynamic>? specializedData,
    DraftRejectionInfoDto? rejectionInfo,
    CommercialRegistryDataDto? commercialRegistryData,
    RepresentativeDataDto? representativeData,
    DriverLicenseDataDto? driverLicenseData,
    DriverVehicleDataDto? vehicleData,
    List<ProfileDocumentDto>? documents,
    List<PendingDocumentUploadOperationDto>? pendingUploadOperations,
  }) =>
      ProfileDraftDto(
        draftId: draftId ?? this.draftId,
        draftStatus: draftStatus ?? this.draftStatus,
        accountType: accountType ?? this.accountType,
        revision: revision ?? this.revision,
        updatedAtUtc: updatedAtUtc ?? this.updatedAtUtc,
        frozenAtUtc: frozenAtUtc ?? this.frozenAtUtc,
        resumedAtUtc: resumedAtUtc ?? this.resumedAtUtc,
        fullName: fullName ?? this.fullName,
        identityData: identityData ?? this.identityData,
        specializedData: specializedData ?? this.specializedData,
        rejectionInfo: rejectionInfo ?? this.rejectionInfo,
        commercialRegistryData:
            commercialRegistryData ?? this.commercialRegistryData,
        representativeData: representativeData ?? this.representativeData,
        driverLicenseData: driverLicenseData ?? this.driverLicenseData,
        vehicleData: vehicleData ?? this.vehicleData,
        documents: documents ?? this.documents,
        pendingUploadOperations:
            pendingUploadOperations ?? this.pendingUploadOperations,
      );

  Map<String, dynamic> toIdentityRequestJson({
    required int expectedEditVersion,
  }) =>
      UpdatePersonalIdentityRequestDto.fromIdentityData(
        identityData,
        expectedEditVersion: expectedEditVersion,
      ).toJson();

  Map<String, dynamic> toSpecializedRequestJson({
    required int expectedEditVersion,
  }) => {
    'expectedEditVersion': expectedEditVersion,
    'specializedData': specializedData ?? <String, dynamic>{},
  };

  Map<String, dynamic> toSaveJson({required int expectedRevision}) =>
      toIdentityRequestJson(expectedEditVersion: expectedRevision);

  Map<String, dynamic> toLocalJson() => {
        if (draftId != null) 'draftId': draftId,
        if (draftStatus != null) 'draftStatus': draftStatus,
        if (accountType != null) 'accountType': accountType,
        'editVersion': revision,
        'lastActivityAtUtc': updatedAtUtc.toUtc().toIso8601String(),
        if (frozenAtUtc != null)
          'frozenAtUtc': frozenAtUtc!.toUtc().toIso8601String(),
        if (resumedAtUtc != null)
          'resumedAtUtc': resumedAtUtc!.toUtc().toIso8601String(),
        'fullName': fullName,
        if (identityData != null) 'commonIdentity': identityData!.toJson(),
        if (specializedData != null) 'specializedData': specializedData,
        if (rejectionInfo != null) 'rejectionInfo': rejectionInfo!.toJson(),
        if (commercialRegistryData != null)
          'commercialRegistryData': commercialRegistryData!.toJson(),
        if (representativeData != null)
          'representativeData': representativeData!.toJson(),
        if (driverLicenseData != null)
          'driverLicenseData': driverLicenseData!.toJson(),
        if (vehicleData != null) 'vehicleData': vehicleData!.toJson(),
        'documents': documents.map((document) => document.toJson()).toList(),
        if (pendingUploadOperations.isNotEmpty)
          'pendingUploadOperations':
              pendingUploadOperations.map((op) => op.toJson()).toList(),
      };
}

class UpdatePersonalIdentityRequestDto {
  final int expectedEditVersion;
  final String? firstName;
  final String? fatherName;
  final String? grandfatherName;
  final String? familyName;
  final String? identityType;
  final String? nationality;
  final String? nationalId;
  final String? issuingAuthority;
  final String? issueDate;
  final String? expiryDate;
  final String? placeOfBirth;
  final String? dateOfBirth;

  const UpdatePersonalIdentityRequestDto({
    required this.expectedEditVersion,
    this.firstName,
    this.fatherName,
    this.grandfatherName,
    this.familyName,
    this.identityType,
    this.nationality,
    this.nationalId,
    this.issuingAuthority,
    this.issueDate,
    this.expiryDate,
    this.placeOfBirth,
    this.dateOfBirth,
  });

  factory UpdatePersonalIdentityRequestDto.fromIdentityData(
    IdentityProfileDataDto? data, {
    required int expectedEditVersion,
  }) {
    final normalizedType = _normalizeIdentityType(data?.documentType);
    return UpdatePersonalIdentityRequestDto(
      expectedEditVersion: expectedEditVersion,
      firstName: _trimOrNull(data?.firstName),
      fatherName: _trimOrNull(data?.fatherName),
      grandfatherName: _trimOrNull(data?.grandfatherName),
      familyName: _trimOrNull(data?.familyName),
      identityType: normalizedType,
      nationality: _trimOrNull(data?.nationality),
      nationalId: _trimOrNull(data?.documentNumber),
      issuingAuthority: _trimOrNull(data?.issuingAuthority),
      issueDate: _normalizeDateOnly(data?.issueDate),
      expiryDate: _normalizeDateOnly(data?.expiryDate),
      placeOfBirth: _trimOrNull(data?.birthPlace),
      dateOfBirth: _normalizeDateOnly(data?.birthDate),
    );
  }

  Map<String, dynamic> toJson() => {
    'expectedEditVersion': expectedEditVersion,
    if (_trimOrNull(firstName) != null) 'firstName': firstName!.trim(),
    if (_trimOrNull(fatherName) != null) 'fatherName': fatherName!.trim(),
    if (_trimOrNull(grandfatherName) != null)
      'grandfatherName': grandfatherName!.trim(),
    if (_trimOrNull(familyName) != null) 'familyName': familyName!.trim(),
    if (_trimOrNull(identityType) != null) 'identityType': identityType!.trim(),
    if (_trimOrNull(nationality) != null) 'nationality': nationality!.trim(),
    if (_trimOrNull(nationalId) != null) 'nationalId': nationalId!.trim(),
    if (_trimOrNull(issuingAuthority) != null)
      'issuingAuthority': issuingAuthority!.trim(),
    if (_normalizeDateOnly(issueDate) != null)
      'issueDate': _normalizeDateOnly(issueDate),
    if (_normalizeDateOnly(expiryDate) != null)
      'expiryDate': _normalizeDateOnly(expiryDate),
    if (_trimOrNull(placeOfBirth) != null) 'placeOfBirth': placeOfBirth!.trim(),
    if (_normalizeDateOnly(dateOfBirth) != null)
      'dateOfBirth': _normalizeDateOnly(dateOfBirth),
  };

  static String? _trimOrNull(String? value) {
    final trimmed = value?.trim();
    return (trimmed == null || trimmed.isEmpty) ? null : trimmed;
  }

  static String? _normalizeIdentityType(String? raw) {
    final trimmed = _trimOrNull(raw);
    if (trimmed == null) return null;
    if (trimmed == 'NationalId' || trimmed == 'NationalIdCard') {
      return 'NationalIdCard';
    }
    return trimmed;
  }

  static String? _normalizeDateOnly(String? raw) {
    final trimmed = _trimOrNull(raw);
    if (trimmed == null) return null;
    final slashFixed = trimmed.replaceAll('/', '-');
    if (RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(slashFixed)) {
      return slashFixed;
    }
    final parsed = DateTime.tryParse(slashFixed);
    if (parsed == null) return null;
    final y = parsed.year.toString().padLeft(4, '0');
    final m = parsed.month.toString().padLeft(2, '0');
    final d = parsed.day.toString().padLeft(2, '0');
    return '$y-$m-$d';
  }
}

class DraftReadinessDto {
  final bool isReady;
  final String draftStatus;
  final int editVersion;
  final List<String> missingFields;
  final List<String> missingDocuments;
  final List<String> validationErrors;

  const DraftReadinessDto({
    required this.isReady,
    required this.draftStatus,
    required this.editVersion,
    this.missingFields = const [],
    this.missingDocuments = const [],
    this.validationErrors = const [],
  });

  factory DraftReadinessDto.fromJson(Map<String, dynamic> json) =>
      DraftReadinessDto(
        isReady: json['isReady'] as bool? ?? false,
        draftStatus: json['draftStatus']?.toString() ?? 'Draft',
        editVersion: (json['editVersion'] as num?)?.toInt() ?? 0,
        missingFields:
            (json['missingFields'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList() ??
            const [],
        missingDocuments:
            (json['missingDocuments'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList() ??
            const [],
        validationErrors:
            (json['validationErrors'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList() ??
            const [],
      );
}

class SubmitDraftResponseDto {
  final String snapshotId;
  final String requestId;
  final int submissionNumber;
  final String status;
  final DateTime submittedAtUtc;
  final String? ingestionStatus;
  final String? caseId;

  const SubmitDraftResponseDto({
    required this.snapshotId,
    required this.requestId,
    required this.submissionNumber,
    required this.status,
    required this.submittedAtUtc,
    this.ingestionStatus,
    this.caseId,
  });

  factory SubmitDraftResponseDto.fromJson(Map<String, dynamic> json) =>
      SubmitDraftResponseDto(
        snapshotId: json['snapshotId']?.toString() ?? '',
        requestId: json['requestId']?.toString() ?? '',
        submissionNumber: (json['submissionNumber'] as num?)?.toInt() ?? 1,
        status: json['status']?.toString() ?? 'Submitted',
        submittedAtUtc:
            DateTime.tryParse(json['submittedAtUtc']?.toString() ?? '') ??
            DateTime.now().toUtc(),
        ingestionStatus: json['ingestionStatus']?.toString(),
        caseId: json['caseId']?.toString(),
      );

  ProfileVerificationStatusDto toVerificationStatusDto() =>
      ProfileVerificationStatusDto(
        verificationId: requestId.isNotEmpty ? requestId : null,
        status: status,
        submissionNumber: submissionNumber,
        canEdit: false,
        submittedAtUtc: submittedAtUtc,
      );
}
