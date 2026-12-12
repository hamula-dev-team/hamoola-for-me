/// Supported workflows for [SetPasswordScreen].
enum PasswordPurpose {
  createAccount,
  resetPassword,
}

/// Route arguments passed to [SetPasswordScreen].
class SetPasswordArgs {
  const SetPasswordArgs({
    required this.purpose,
    this.shipperName,
  });

  final PasswordPurpose purpose;
  final String? shipperName;
}
