import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/validation/form_validators.dart';
import 'package:driver_app/features/auth/domain/country_code_option.dart';

/// Driver Login fields ordered strictly top-to-bottom.
enum LoginField {
  phone,
  password,
}

/// State controller for Driver Login screen with Rule 09 sequential validation.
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
  bool _isCountrySelectorActive = false;
  LoginField? _activeErrorField;
  ValidationErrorKey? _activeErrorKey;

  CountryCodeOption get selectedCountry => _selectedCountry;
  bool get obscurePassword => _obscurePassword;
  bool get isCountrySelectorActive => _isCountrySelectorActive;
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

  /// Immediately clears the active alert if it belongs to [field].
  void clearErrorIfField(LoginField field) {
    if (_activeErrorField != field) return;
    _activeErrorField = null;
    _activeErrorKey = null;
    notifyListeners();
  }

  void setCountrySelectorActive(bool active) {
    if (_isCountrySelectorActive == active) return;
    _isCountrySelectorActive = active;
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

  /// Evaluates mobile number then password sequentially, surfacing max 1 alert.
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
