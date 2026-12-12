import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/validation/form_validators.dart';
import 'package:driver_app/features/auth/domain/country_code_option.dart';

/// Registration fields ordered strictly by on-screen visual reading order.
enum RegisterField {
  firstName,
  secondName,
  thirdName,
  lastName,
  phone,
  terms,
}

/// State controller for Driver registration enforcing Rule 09 sequential validation.
class RegisterController extends ChangeNotifier {
  RegisterController() {
    firstNameFocusNode.addListener(_onFirstNameFocus);
    secondNameFocusNode.addListener(_onSecondNameFocus);
    thirdNameFocusNode.addListener(_onThirdNameFocus);
    lastNameFocusNode.addListener(_onLastNameFocus);
    phoneFocusNode.addListener(_onPhoneFocus);
  }

  final TextEditingController firstNameController = TextEditingController();
  final TextEditingController secondNameController = TextEditingController();
  final TextEditingController thirdNameController = TextEditingController();
  final TextEditingController lastNameController = TextEditingController();
  final TextEditingController phoneController = TextEditingController();

  final FocusNode firstNameFocusNode = FocusNode();
  final FocusNode secondNameFocusNode = FocusNode();
  final FocusNode thirdNameFocusNode = FocusNode();
  final FocusNode lastNameFocusNode = FocusNode();
  final FocusNode phoneFocusNode = FocusNode();

  CountryCodeOption _selectedCountry = CountryCodeOption.yemen;
  bool _isCountrySelectorActive = false;
  bool _acceptedTerms = false;
  RegisterField? _activeErrorField;
  ValidationErrorKey? _activeErrorKey;
  int _termsShakeTick = 0;

  CountryCodeOption get selectedCountry => _selectedCountry;
  bool get isCountrySelectorActive => _isCountrySelectorActive;
  bool get acceptedTerms => _acceptedTerms;
  RegisterField? get activeErrorField => _activeErrorField;
  ValidationErrorKey? get activeErrorKey => _activeErrorKey;
  int get termsShakeTick => _termsShakeTick;

  ValidationErrorKey? errorKeyFor(RegisterField field) {
    return _activeErrorField == field ? _activeErrorKey : null;
  }

  void _onFirstNameFocus() {
    if (firstNameFocusNode.hasFocus) {
      clearErrorIfField(RegisterField.firstName);
    }
  }

  void _onSecondNameFocus() {
    if (secondNameFocusNode.hasFocus) {
      clearErrorIfField(RegisterField.secondName);
    }
  }

  void _onThirdNameFocus() {
    if (thirdNameFocusNode.hasFocus) {
      clearErrorIfField(RegisterField.thirdName);
    }
  }

  void _onLastNameFocus() {
    if (lastNameFocusNode.hasFocus) {
      clearErrorIfField(RegisterField.lastName);
    }
  }

  void _onPhoneFocus() {
    if (phoneFocusNode.hasFocus) {
      clearErrorIfField(RegisterField.phone);
    }
  }

  /// Clears the active validation alert immediately if it belongs to [field].
  void clearErrorIfField(RegisterField field) {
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
    if (_activeErrorField == RegisterField.phone) {
      _activeErrorField = null;
      _activeErrorKey = null;
    }
    notifyListeners();
  }

  void toggleTerms() {
    _acceptedTerms = !_acceptedTerms;
    if (_activeErrorField == RegisterField.terms) {
      _activeErrorField = null;
      _activeErrorKey = null;
    }
    notifyListeners();
  }

  void acceptTermsFromModal() {
    _acceptedTerms = true;
    if (_activeErrorField == RegisterField.terms) {
      _activeErrorField = null;
      _activeErrorKey = null;
    }
    notifyListeners();
  }

  /// Evaluates fields strictly in visual reading order and surfaces at most one error.
  bool submit() {
    final checks = <(RegisterField, ValidationErrorKey?)>[
      (
        RegisterField.firstName,
        FormValidators.validateIdentityName(firstNameController.text),
      ),
      (
        RegisterField.secondName,
        FormValidators.validateIdentityName(secondNameController.text),
      ),
      (
        RegisterField.thirdName,
        FormValidators.validateIdentityName(thirdNameController.text),
      ),
      (
        RegisterField.lastName,
        FormValidators.validateIdentityName(lastNameController.text),
      ),
      (
        RegisterField.phone,
        FormValidators.validatePhoneNumber(
          value: phoneController.text,
          dialCode: _selectedCountry.dialCode,
        ),
      ),
      (
        RegisterField.terms,
        _acceptedTerms ? null : ValidationErrorKey.termsRequired,
      ),
    ];

    for (final (field, errorKey) in checks) {
      if (errorKey != null) {
        _activeErrorField = field;
        _activeErrorKey = errorKey;
        if (field == RegisterField.terms) {
          _termsShakeTick++;
        }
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
    firstNameFocusNode.removeListener(_onFirstNameFocus);
    secondNameFocusNode.removeListener(_onSecondNameFocus);
    thirdNameFocusNode.removeListener(_onThirdNameFocus);
    lastNameFocusNode.removeListener(_onLastNameFocus);
    phoneFocusNode.removeListener(_onPhoneFocus);

    firstNameFocusNode.dispose();
    secondNameFocusNode.dispose();
    thirdNameFocusNode.dispose();
    lastNameFocusNode.dispose();
    phoneFocusNode.dispose();

    firstNameController.dispose();
    secondNameController.dispose();
    thirdNameController.dispose();
    lastNameController.dispose();
    phoneController.dispose();
    super.dispose();
  }
}
