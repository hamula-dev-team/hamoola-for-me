import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/validation/form_validators.dart';

/// Fields on [SetPasswordScreen] ordered top-to-bottom.
enum SetPasswordField {
  password,
  confirmPassword,
}

/// State controller for [SetPasswordScreen] enforcing Rule 09 sequential validation.
class SetPasswordController extends ChangeNotifier {
  SetPasswordController({this.minLength = 8}) {
    passwordFocusNode.addListener(_onPasswordFocus);
    confirmPasswordFocusNode.addListener(_onConfirmPasswordFocus);
  }

  int minLength;

  final TextEditingController passwordController = TextEditingController();
  final TextEditingController confirmPasswordController =
      TextEditingController();

  final FocusNode passwordFocusNode = FocusNode();
  final FocusNode confirmPasswordFocusNode = FocusNode();

  bool _obscurePassword = true;
  bool _obscureConfirmPassword = true;
  SetPasswordField? _activeErrorField;
  ValidationErrorKey? _activeErrorKey;

  bool get obscurePassword => _obscurePassword;
  bool get obscureConfirmPassword => _obscureConfirmPassword;
  SetPasswordField? get activeErrorField => _activeErrorField;
  ValidationErrorKey? get activeErrorKey => _activeErrorKey;

  ValidationErrorKey? errorKeyFor(SetPasswordField field) {
    return _activeErrorField == field ? _activeErrorKey : null;
  }

  void _onPasswordFocus() {
    if (passwordFocusNode.hasFocus) {
      clearErrorIfField(SetPasswordField.password);
    }
  }

  void _onConfirmPasswordFocus() {
    if (confirmPasswordFocusNode.hasFocus) {
      clearErrorIfField(SetPasswordField.confirmPassword);
    }
  }

  /// Dismisses active validation alert if it belongs to [field].
  void clearErrorIfField(SetPasswordField field) {
    if (_activeErrorField != field) return;
    _activeErrorField = null;
    _activeErrorKey = null;
    notifyListeners();
  }

  void togglePasswordVisibility() {
    _obscurePassword = !_obscurePassword;
    notifyListeners();
  }

  void toggleConfirmPasswordVisibility() {
    _obscureConfirmPassword = !_obscureConfirmPassword;
    notifyListeners();
  }

  /// Validates password then confirmPassword sequentially and surfaces max 1 error.
  bool submit() {
    final checks = <(SetPasswordField, ValidationErrorKey?)>[
      (
        SetPasswordField.password,
        FormValidators.validateStrongPassword(
          passwordController.text,
          minLength: minLength,
        ),
      ),
      (
        SetPasswordField.confirmPassword,
        FormValidators.validateConfirmPassword(
          password: passwordController.text,
          confirmPassword: confirmPasswordController.text,
        ),
      ),
    ];

    for (final (field, errorKey) in checks) {
      if (errorKey != null) {
        _activeErrorField = field;
        _activeErrorKey = errorKey;
        notifyListeners();
        return false;
      }
    }

    _activeErrorField = null;
    _activeErrorKey = null;
    notifyListeners();
    return true;
  }

  @override
  void dispose() {
    passwordFocusNode.removeListener(_onPasswordFocus);
    confirmPasswordFocusNode.removeListener(_onConfirmPasswordFocus);

    passwordFocusNode.dispose();
    confirmPasswordFocusNode.dispose();
    passwordController.dispose();
    confirmPasswordController.dispose();
    super.dispose();
  }
}
