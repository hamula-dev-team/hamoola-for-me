/// Supported workflows for [SetPasswordScreen] in DriverApp.
enum PasswordPurpose {
  createAccount,
  resetPassword,
}

/// Route arguments passed to [SetPasswordScreen].
class SetPasswordArgs {
  const SetPasswordArgs({
    required this.purpose,
    this.driverName,
    this.setupToken,
    this.passwordMinLength = 8,
  });

  final PasswordPurpose purpose;
  final String? driverName;
  final String? setupToken;
  final int passwordMinLength;
}
