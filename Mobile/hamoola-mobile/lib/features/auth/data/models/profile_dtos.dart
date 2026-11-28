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
  bool get isSubmitted => status == 'Submitted' || status == 'UnderReview';
  bool get isApproved => status == 'Approved';
  bool get isRejected => status == 'Rejected';
  bool get isClarificationRequested => status == 'ClarificationRequested';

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

  const ProfileDocumentDto({
    required this.id,
    required this.type,
    required this.contentType,
    required this.length,
    required this.uploadedAtUtc,
  });

  factory ProfileDocumentDto.fromJson(Map<String, dynamic> json) {
    return ProfileDocumentDto(
      id: json['id'] as String,
      type: json['type'] as String,
      contentType: json['contentType'] as String? ?? 'application/octet-stream',
      length: json['length'] as int? ?? 0,
      uploadedAtUtc: json['uploadedAtUtc'] != null
          ? DateTime.parse(json['uploadedAtUtc'] as String)
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'type': type,
        'contentType': contentType,
        'length': length,
        'uploadedAtUtc': uploadedAtUtc.toUtc().toIso8601String(),
      };
}

class IdentityProfileDataDto {
  final String? fullName;
  final String? documentType; // NationalId, Passport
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
    return IdentityProfileDataDto(
      fullName: json['fullName'] as String?,
      documentType: json['documentType'] as String?,
      nationality: json['nationality'] as String?,
      documentNumber: json['documentNumber'] as String?,
      issuingAuthority: json['issuingAuthority'] as String?,
      issueDate: json['issueDate'] as String?,
      expiryDate: json['expiryDate'] as String?,
      birthPlace: json['birthPlace'] as String?,
      birthDate: json['birthDate'] as String?,
      personalPhotoDocumentId: json['personalPhotoDocumentId'] as String?,
      identityFrontDocumentId: json['identityFrontDocumentId'] as String?,
      identityBackDocumentId: json['identityBackDocumentId'] as String?,
      selfieDocumentId: json['selfieDocumentId'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      if (fullName != null) 'fullName': fullName,
      if (documentType != null) 'documentType': documentType,
      if (nationality != null) 'nationality': nationality,
      if (documentNumber != null) 'documentNumber': documentNumber,
      if (issuingAuthority != null) 'issuingAuthority': issuingAuthority,
      if (issueDate != null) 'issueDate': issueDate,
      if (expiryDate != null) 'expiryDate': expiryDate,
      if (birthPlace != null) 'birthPlace': birthPlace,
      if (birthDate != null) 'birthDate': birthDate,
      if (personalPhotoDocumentId != null) 'personalPhotoDocumentId': personalPhotoDocumentId,
      if (identityFrontDocumentId != null) 'identityFrontDocumentId': identityFrontDocumentId,
      if (identityBackDocumentId != null) 'identityBackDocumentId': identityBackDocumentId,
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

  bool get isClient => profileType == 'IndividualRequester' || requesterProfileType == 'IndividualRequester';
  bool get isMerchant => profileType == 'CommercialRequester' || requesterProfileType == 'CommercialRequester';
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
      accountType: json['accountType'] as String? ?? 'ServiceRequester',
      requesterProfileType: json['requesterProfileType'] as String?,
      profileType: json['profileType'] as String? ?? 'IndividualRequester',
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

class ProfileDraftDto {
  final String? draftId;
  final int revision;
  final DateTime updatedAtUtc;
  final String fullName;
  final IdentityProfileDataDto? identityData;
  final CommercialRegistryDataDto? commercialRegistryData;
  final RepresentativeDataDto? representativeData;
  final DriverLicenseDataDto? driverLicenseData;
  final DriverVehicleDataDto? vehicleData;
  final List<ProfileDocumentDto> documents;

  const ProfileDraftDto({
    this.draftId,
    required this.revision,
    required this.updatedAtUtc,
    required this.fullName,
    this.identityData,
    this.commercialRegistryData,
    this.representativeData,
    this.driverLicenseData,
    this.vehicleData,
    this.documents = const [],
  });

  factory ProfileDraftDto.fromJson(Map<String, dynamic> json) => ProfileDraftDto(
        draftId: json['draftId']?.toString(),
        revision: json['revision'] as int? ?? 0,
        updatedAtUtc: DateTime.tryParse(json['updatedAtUtc']?.toString() ?? '') ??
            DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
        fullName: json['fullName'] as String? ?? '',
        identityData: json['identityData'] is Map<String, dynamic>
            ? IdentityProfileDataDto.fromJson(
                json['identityData'] as Map<String, dynamic>,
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
      );

  factory ProfileDraftDto.fromProfile(UserProfileViewDto profile) => ProfileDraftDto(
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
    int? revision,
    DateTime? updatedAtUtc,
    String? fullName,
    IdentityProfileDataDto? identityData,
    CommercialRegistryDataDto? commercialRegistryData,
    RepresentativeDataDto? representativeData,
    DriverLicenseDataDto? driverLicenseData,
    DriverVehicleDataDto? vehicleData,
    List<ProfileDocumentDto>? documents,
  }) => ProfileDraftDto(
        draftId: draftId ?? this.draftId,
        revision: revision ?? this.revision,
        updatedAtUtc: updatedAtUtc ?? this.updatedAtUtc,
        fullName: fullName ?? this.fullName,
        identityData: identityData ?? this.identityData,
        commercialRegistryData:
            commercialRegistryData ?? this.commercialRegistryData,
        representativeData: representativeData ?? this.representativeData,
        driverLicenseData: driverLicenseData ?? this.driverLicenseData,
        vehicleData: vehicleData ?? this.vehicleData,
        documents: documents ?? this.documents,
      );

  Map<String, dynamic> toSaveJson({required int expectedRevision}) => {
        'expectedRevision': expectedRevision,
        'fullName': fullName,
        'identityData': identityData?.toJson(),
        'commercialRegistryData': commercialRegistryData?.toJson(),
        'representativeData': representativeData?.toJson(),
        'driverLicenseData': driverLicenseData?.toJson(),
        'vehicleData': vehicleData?.toJson(),
      };

  Map<String, dynamic> toLocalJson() => {
        'fullName': fullName,
        if (identityData != null) 'identityData': identityData!.toJson(),
        if (commercialRegistryData != null)
          'commercialRegistryData': commercialRegistryData!.toJson(),
        if (representativeData != null)
          'representativeData': representativeData!.toJson(),
        if (driverLicenseData != null)
          'driverLicenseData': driverLicenseData!.toJson(),
        if (vehicleData != null) 'vehicleData': vehicleData!.toJson(),
        'documents': documents.map((document) => document.toJson()).toList(),
      };
}
