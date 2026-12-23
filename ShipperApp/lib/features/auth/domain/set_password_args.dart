/// Supported workflows for [SetPasswordScreen].
enum PasswordPurpose {
  createAccount,
  resetPassword,
}

/// Route arguments passed to [SetPasswordScreen].
class SetPasswordArgs {
  const SetPasswordArgs({
    required this.purpose,
    this.setupToken = '',
    this.passwordMinLength = 8,
    this.shipperName,
    this.formattedPhone,
    this.firstName,
    this.secondName,
    this.thirdName,
    this.lastName,
  });

  final PasswordPurpose purpose;
  final String setupToken;
  final int passwordMinLength;
  final String? shipperName;
  final String? formattedPhone;
  final String? firstName;
  final String? secondName;
  final String? thirdName;
  final String? lastName;
}
