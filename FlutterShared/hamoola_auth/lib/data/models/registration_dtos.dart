/// DTOs matching Hamoola.UserManagement Registration contracts
library;

class PhoneValidationDto {
  final bool isValid;
  final bool isAvailable;
  final String? phoneNumberE164;

  const PhoneValidationDto({
    required this.isValid,
    required this.isAvailable,
    this.phoneNumberE164,
  });

  factory PhoneValidationDto.fromJson(Map<String, dynamic> json) {
    return PhoneValidationDto(
      isValid: json['isValid'] as bool? ?? false,
      isAvailable: json['isAvailable'] as bool? ?? false,
      phoneNumberE164: json['phoneNumberE164'] as String?,
    );
  }
}

class StartRegistrationResultDto {
  final String registrationBindingId;
  final String registrationAccessToken;
  final DateTime? registrationAccessTokenExpiresAtUtc;
  final String status;
  final String maskedPhoneNumber;
  final DateTime? otpExpiresAtUtc;
  final DateTime? resendAvailableAtUtc;

  const StartRegistrationResultDto({
    required this.registrationBindingId,
    required this.registrationAccessToken,
    this.registrationAccessTokenExpiresAtUtc,
    required this.status,
    required this.maskedPhoneNumber,
    this.otpExpiresAtUtc,
    this.resendAvailableAtUtc,
  });

  factory StartRegistrationResultDto.fromJson(Map<String, dynamic> json) {
    return StartRegistrationResultDto(
      registrationBindingId: json['registrationBindingId'] as String,
      registrationAccessToken: json['registrationAccessToken'] as String,
      registrationAccessTokenExpiresAtUtc: json['registrationAccessTokenExpiresAtUtc'] != null
          ? DateTime.tryParse(json['registrationAccessTokenExpiresAtUtc'] as String)
          : null,
      status: json['status'] as String? ?? 'PendingVerification',
      maskedPhoneNumber: json['maskedPhoneNumber'] as String? ?? '',
      otpExpiresAtUtc: json['otpExpiresAtUtc'] != null
          ? DateTime.tryParse(json['otpExpiresAtUtc'] as String)
          : null,
      resendAvailableAtUtc: json['resendAvailableAtUtc'] != null
          ? DateTime.tryParse(json['resendAvailableAtUtc'] as String)
          : null,
    );
  }
}

class OtpVerificationResultDto {
  final String registrationBindingId;
  final String status;
  final String? maskedPhoneNumber;
  final DateTime? otpExpiresAtUtc;
  final DateTime? resendAvailableAtUtc;
  final int failedAttempts;

  const OtpVerificationResultDto({
    required this.registrationBindingId,
    required this.status,
    this.maskedPhoneNumber,
    this.otpExpiresAtUtc,
    this.resendAvailableAtUtc,
    this.failedAttempts = 0,
  });

  factory OtpVerificationResultDto.fromJson(Map<String, dynamic> json) {
    return OtpVerificationResultDto(
      registrationBindingId: json['registrationBindingId'] as String,
      status: json['status'] as String? ?? 'Verified',
      maskedPhoneNumber: json['maskedPhoneNumber'] as String?,
      otpExpiresAtUtc: json['otpExpiresAtUtc'] != null
          ? DateTime.tryParse(json['otpExpiresAtUtc'] as String)
          : null,
      resendAvailableAtUtc: json['resendAvailableAtUtc'] != null
          ? DateTime.tryParse(json['resendAvailableAtUtc'] as String)
          : null,
      failedAttempts: json['failedAttempts'] as int? ?? 0,
    );
  }
}

class CompleteRegistrationResultDto {
  final String registrationBindingId;
  final String status;
  final String? identityUserId;
  final int retryCount;
  final DateTime? nextRetryAtUtc;

  const CompleteRegistrationResultDto({
    required this.registrationBindingId,
    required this.status,
    this.identityUserId,
    this.retryCount = 0,
    this.nextRetryAtUtc,
  });

  factory CompleteRegistrationResultDto.fromJson(Map<String, dynamic> json) {
    return CompleteRegistrationResultDto(
      registrationBindingId: json['registrationBindingId'] as String,
      status: json['status'] as String? ?? 'Completed',
      identityUserId: json['identityUserId'] as String?,
      retryCount: json['retryCount'] as int? ?? 0,
      nextRetryAtUtc: json['nextRetryAtUtc'] != null
          ? DateTime.tryParse(json['nextRetryAtUtc'] as String)
          : null,
    );
  }
}
