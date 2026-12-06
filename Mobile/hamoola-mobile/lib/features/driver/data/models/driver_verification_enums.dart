/// Canonical Backend Enums and DocumentType constants for Driver License & Vehicles.
library;

enum DriverLicenseType {
  heavyTransport('HeavyTransport', 'نقل ثقيل'),
  publicWorksVehicles('PublicWorksVehicles', 'مركبات أشغال عامة'),
  lightTransport('LightTransport', 'نقل خفيف');

  const DriverLicenseType(this.apiValue, this.arabicLabel);
  final String apiValue;
  final String arabicLabel;

  static DriverLicenseType? tryParse(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final clean = raw.trim();
    for (final value in DriverLicenseType.values) {
      if (value.apiValue.toLowerCase() == clean.toLowerCase() ||
          value.arabicLabel == clean) {
        return value;
      }
    }
    return null;
  }
}

enum DraftSubjectType {
  vehicleIntegrated('VehicleIntegrated', 'شاحنة متكاملة'),
  vehicleTractor('VehicleTractor', 'قاطرة'),
  vehicleTrailer('VehicleTrailer', 'مقطورة');

  const DraftSubjectType(this.apiValue, this.arabicLabel);
  final String apiValue;
  final String arabicLabel;

  static DraftSubjectType? tryParse(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final clean = raw.trim();
    for (final value in DraftSubjectType.values) {
      if (value.apiValue.toLowerCase() == clean.toLowerCase()) {
        return value;
      }
    }
    return null;
  }
}

enum VehicleType {
  tractorOnly('TractorOnly', 'رأس قاطرة فقط'),
  tractorWithTrailer('TractorWithTrailer', 'قاطرة مع مقطورة'),
  heavyTruck('HeavyTruck', 'شاحنة نقل ثقيل'),
  dumpTruck('DumpTruck', 'شاحنة قلاب'),
  refrigeratedTruck('RefrigeratedTruck', 'شاحنة مبردة'),
  dyna('Dyna', 'دينا'),
  tanker('Tanker', 'صهريج'),
  heavyEquipmentCarrier('HeavyEquipmentCarrier', 'ناقلة معدات ثقيلة');

  const VehicleType(this.apiValue, this.arabicLabel);
  final String apiValue;
  final String arabicLabel;

  static VehicleType? tryParse(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final clean = raw.trim();
    for (final value in VehicleType.values) {
      if (value.apiValue.toLowerCase() == clean.toLowerCase()) {
        return value;
      }
    }
    return null;
  }
}

enum VehicleBodyType {
  closedBox('ClosedBox', 'صندوق مغلق'),
  openSideBox('OpenSideBox', 'جوانب مفتوحة'),
  flatbed('Flatbed', 'سطحة'),
  refrigerated('Refrigerated', 'ثلاجة / مبرد'),
  liquidTanker('LiquidTanker', 'تانكر سوائل'),
  heavyEquipmentCarrier('HeavyEquipmentCarrier', 'حاملة معدات ثقيلة'),
  containerCarrier('ContainerCarrier', 'حاملة حاويات'),
  tipper('Tipper', 'قلاب'),
  custom('Custom', 'نوع مخصص');

  const VehicleBodyType(this.apiValue, this.arabicLabel);
  final String apiValue;
  final String arabicLabel;

  static VehicleBodyType? tryParse(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final clean = raw.trim();
    for (final value in VehicleBodyType.values) {
      if (value.apiValue.toLowerCase() == clean.toLowerCase()) {
        return value;
      }
    }
    return null;
  }
}

enum TrailerType {
  flatbed('Flatbed', 'سطحة'),
  box('Box', 'صندوق'),
  refrigerated('Refrigerated', 'مبردة'),
  tanker('Tanker', 'صهريج'),
  tipper('Tipper', 'قلابة'),
  lowbed('Lowbed', 'لوبد / منخفضة'),
  containerChassis('ContainerChassis', 'شاسيه حاويات'),
  curtainsider('Curtainsider', 'ستارة جانبية'),
  custom('Custom', 'نوع مخصص');

  const TrailerType(this.apiValue, this.arabicLabel);
  final String apiValue;
  final String arabicLabel;

  static TrailerType? tryParse(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final clean = raw.trim();
    for (final value in TrailerType.values) {
      if (value.apiValue.toLowerCase() == clean.toLowerCase()) {
        return value;
      }
    }
    return null;
  }
}

enum PayloadUnit {
  ton('Ton', 'طن'),
  kilogram('Kilogram', 'كيلوجرام');

  const PayloadUnit(this.apiValue, this.arabicLabel);
  final String apiValue;
  final String arabicLabel;

  static PayloadUnit? tryParse(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final clean = raw.trim();
    for (final value in PayloadUnit.values) {
      if (value.apiValue.toLowerCase() == clean.toLowerCase()) {
        return value;
      }
    }
    return null;
  }
}

enum OwnershipProofType {
  ownershipDeed('OwnershipDeed', 'سند ملكية'),
  saleContract('SaleContract', 'عقد بيع'),
  officialOwnershipDocument('OfficialOwnershipDocument', 'وثيقة ملكية رسمية');

  const OwnershipProofType(this.apiValue, this.arabicLabel);
  final String apiValue;
  final String arabicLabel;

  static OwnershipProofType? tryParse(String? raw) {
    if (raw == null || raw.trim().isEmpty) return null;
    final clean = raw.trim();
    for (final value in OwnershipProofType.values) {
      if (value.apiValue.toLowerCase() == clean.toLowerCase()) {
        return value;
      }
    }
    return null;
  }
}

abstract final class DriverLicenseDocumentTypes {
  static const String licenseFrontImage = 'LicenseFrontImage';
  static const String licenseBackImage = 'LicenseBackImage';

  static const List<String> all = [licenseFrontImage, licenseBackImage];
}

abstract final class VehicleDocumentTypes {
  static const String vehicleFrontImage = 'VehicleFrontImage';
  static const String vehicleBackImage = 'VehicleBackImage';
  static const String vehicleSideImage = 'VehicleSideImage';
  static const String vehiclePlateImage = 'VehiclePlateImage';
  static const String registrationCardFront = 'RegistrationCardFront';
  static const String registrationCardBack = 'RegistrationCardBack';
  static const String ownershipProofDocument = 'OwnershipProofDocument';

  static const List<String> imageOnlyTypes = [
    vehicleFrontImage,
    vehicleBackImage,
    vehicleSideImage,
    vehiclePlateImage,
  ];

  static const List<String> pdfCapableTypes = [
    registrationCardFront,
    registrationCardBack,
    ownershipProofDocument,
  ];

  static const List<String> all = [
    ...imageOnlyTypes,
    ...pdfCapableTypes,
  ];

  static bool supportsPdf(String documentType) =>
      pdfCapableTypes.contains(documentType);

  static String arabicTitle(String documentType) => switch (documentType) {
        vehicleFrontImage => 'صورة المركبة من الأمام',
        vehicleBackImage => 'صورة المركبة من الخلف',
        vehicleSideImage => 'صورة المركبة من الجانب',
        vehiclePlateImage => 'صورة لوحة المركبة',
        registrationCardFront => 'بطاقة التسجيل (الوجه الأمامي)',
        registrationCardBack => 'بطاقة التسجيل (الوجه الخلفي)',
        ownershipProofDocument => 'إثبات ملكية المركبة',
        _ => documentType,
      };
}
