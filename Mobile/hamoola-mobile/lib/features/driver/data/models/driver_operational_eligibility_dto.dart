class DriverOperationalEligibilityDto {
  final bool isEligible;
  final bool isDriverVerified;
  final bool isIdentityApproved;
  final bool isDriverLicenseValid;
  final bool hasAtLeastOneValidVehicle;
  final List<String> blockingReasons;

  const DriverOperationalEligibilityDto({
    required this.isEligible,
    required this.isDriverVerified,
    required this.isIdentityApproved,
    required this.isDriverLicenseValid,
    required this.hasAtLeastOneValidVehicle,
    this.blockingReasons = const [],
  });

  factory DriverOperationalEligibilityDto.fromJson(Map<String, dynamic> json) =>
      DriverOperationalEligibilityDto(
        isEligible: json['isEligible'] as bool? ?? false,
        isDriverVerified: json['isDriverVerified'] as bool? ?? false,
        isIdentityApproved: json['isIdentityApproved'] as bool? ?? false,
        isDriverLicenseValid: json['isDriverLicenseValid'] as bool? ?? false,
        hasAtLeastOneValidVehicle:
            json['hasAtLeastOneValidVehicle'] as bool? ?? false,
        blockingReasons: (json['blockingReasons'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList() ??
            const [],
      );

  static String localizedReason(String code) => switch (code) {
        'DRIVER_PROFILE_NOT_FOUND' => 'لم يتم العثور على ملف السائق في الخادم.',
        'DRIVER_NOT_VERIFIED' => 'حساب السائق غير موثق تشغيلياً بعد.',
        'IDENTITY_NOT_APPROVED' => 'لم يتم اعتماد الهوية الشخصية بعد.',
        'DRIVER_LICENSE_NOT_APPROVED' => 'لم يتم اعتماد رخصة القيادة بعد.',
        'DRIVER_LICENSE_EXPIRED' =>
          'رخصة القيادة منتهية الصلاحية ويلزم تجديدها.',
        'VEHICLE_STATUS_UNAVAILABLE' =>
          'تعذر التحقق من حالة المركبات حالياً، أعد المحاولة.',
        'NO_APPROVED_VALID_VEHICLE' =>
          'لا توجد مركبة (أو توليفة قاطرة/مقطورة) معتمدة وفعالة للتشغيل.',
        _ => code,
      };
}
