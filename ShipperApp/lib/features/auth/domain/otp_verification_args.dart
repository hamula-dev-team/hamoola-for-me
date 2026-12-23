/// Supported workflows that require dynamic OTP verification.
enum OtpPurpose {
  registration,
  passwordReset,
  deviceVerification,
}

/// Route arguments passed to [OtpVerificationScreen].
class OtpVerificationArgs {
  const OtpVerificationArgs({
    required this.purpose,
    required this.formattedPhone,
    required this.requestId,
    this.countryCode = '+967',
    this.rawPhoneNumber = '',
    this.otpLength = 6,
    this.resendCooldownSeconds = 60,
    this.otpExpiresInSeconds = 300,
    this.deliveryProvider,
    this.devPreviewCode,
    this.shipperName,
    this.firstName,
    this.secondName,
    this.thirdName,
    this.lastName,
  });

  final OtpPurpose purpose;
  final String formattedPhone;
  final String requestId;
  final String countryCode;
  final String rawPhoneNumber;
  final int otpLength;
  final int resendCooldownSeconds;
  final int otpExpiresInSeconds;
  final String? deliveryProvider;
  final String? devPreviewCode;
  final String? shipperName;
  final String? firstName;
  final String? secondName;
  final String? thirdName;
  final String? lastName;
}

/// Formats dial code and digits cleanly for read-only OTP phone display.
String formatDisplayPhoneNumber({
  required String dialCode,
  required String rawDigits,
}) {
  final digits = rawDigits.replaceAll(RegExp(r'\D'), '');
  if (digits.isEmpty) return dialCode;
  if (digits.length == 9) {
    return '$dialCode ${digits.substring(0, 3)} ${digits.substring(3, 6)} ${digits.substring(6)}';
  }
  return '$dialCode $digits';
}
