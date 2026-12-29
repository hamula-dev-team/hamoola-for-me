/// Supported workflows that require 6-digit OTP verification in DriverApp.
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
    this.driverName,
    this.countryCode = '+967',
    this.rawPhoneNumber = '',
    this.challengeId = '',
    this.resendCooldownSeconds = 60,
    this.devPreviewCode,
  });

  final OtpPurpose purpose;
  final String formattedPhone;
  final String requestId;
  final String? driverName;
  final String countryCode;
  final String rawPhoneNumber;
  final String challengeId;
  final int resendCooldownSeconds;
  final String? devPreviewCode;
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
