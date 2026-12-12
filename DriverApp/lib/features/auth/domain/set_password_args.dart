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
  });

  final PasswordPurpose purpose;
  final String? driverName;
}
