/// Supported workflows that require 6-digit OTP verification.
enum OtpPurpose {
  registration,
  passwordReset,
}

/// Route arguments passed to [OtpVerificationScreen].
class OtpVerificationArgs {
  const OtpVerificationArgs({
    required this.purpose,
    required this.formattedPhone,
    required this.requestId,
    this.shipperName,
  });

  final OtpPurpose purpose;
  final String formattedPhone;
  final String requestId;
  final String? shipperName;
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
