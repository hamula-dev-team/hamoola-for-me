import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/validation/form_validators.dart';
import 'package:shipper_app/features/auth/domain/country_code_option.dart';

/// Login fields ordered strictly by top-to-bottom visual reading order.
enum LoginField {
  phone,
  password,
}

/// State controller for Shipper Login screen with sequential single-error validation.
class LoginController extends ChangeNotifier {
  LoginController() {
    phoneFocusNode.addListener(_onPhoneFocus);
    passwordFocusNode.addListener(_onPasswordFocus);
  }

  final TextEditingController phoneController = TextEditingController();
  final TextEditingController passwordController = TextEditingController();

  final FocusNode phoneFocusNode = FocusNode();
  final FocusNode passwordFocusNode = FocusNode();

  CountryCodeOption _selectedCountry = CountryCodeOption.yemen;
  bool _obscurePassword = true;
  LoginField? _activeErrorField;
  ValidationErrorKey? _activeErrorKey;

  CountryCodeOption get selectedCountry => _selectedCountry;
  bool get obscurePassword => _obscurePassword;
  LoginField? get activeErrorField => _activeErrorField;
  ValidationErrorKey? get activeErrorKey => _activeErrorKey;

  ValidationErrorKey? errorKeyFor(LoginField field) {
    return _activeErrorField == field ? _activeErrorKey : null;
  }

  String get formattedPhoneForReset {
    final raw = phoneController.text.trim();
    if (raw.isEmpty) return '';
    return '${_selectedCountry.dialCode}$raw';
  }

  void _onPhoneFocus() {
    if (phoneFocusNode.hasFocus) {
      clearErrorIfField(LoginField.phone);
    }
  }

  void _onPasswordFocus() {
    if (passwordFocusNode.hasFocus) {
      clearErrorIfField(LoginField.password);
    }
  }

  /// Dismisses the active error immediately if it belongs to [field].
  void clearErrorIfField(LoginField field) {
    if (_activeErrorField != field) return;
    _activeErrorField = null;
    _activeErrorKey = null;
    notifyListeners();
  }

  void selectCountry(CountryCodeOption country) {
    if (_selectedCountry.isoCode == country.isoCode) return;
    _selectedCountry = country;
    if (_activeErrorField == LoginField.phone) {
      _activeErrorField = null;
      _activeErrorKey = null;
    }
    notifyListeners();
  }

  void togglePasswordVisibility() {
    _obscurePassword = !_obscurePassword;
    notifyListeners();
  }

  /// Evaluates phone then password in visual order and displays at most one error.
  bool submit() {
    final checks = <(LoginField, ValidationErrorKey?)>[
      (
        LoginField.phone,
        FormValidators.validatePhoneNumber(
          value: phoneController.text,
          dialCode: _selectedCountry.dialCode,
        ),
      ),
      (
        LoginField.password,
        FormValidators.validatePassword(passwordController.text),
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
    phoneFocusNode.removeListener(_onPhoneFocus);
    passwordFocusNode.removeListener(_onPasswordFocus);

    phoneFocusNode.dispose();
    passwordFocusNode.dispose();
    phoneController.dispose();
    passwordController.dispose();
    super.dispose();
  }
}
