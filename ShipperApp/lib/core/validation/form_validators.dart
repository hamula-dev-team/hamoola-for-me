import 'package:shipper_app/l10n/generated/app_localizations.dart';

/// Structured validation keys emitted by client-side form validators.
enum ValidationErrorKey {
  fieldRequired,
  nameTooShort,
  phoneRequired,
  yemenPhoneInvalid,
  phoneInvalid,
  termsRequired,
  passwordRequired,
  passwordTooShort,
  passwordStrengthInvalid,
  confirmPasswordRequired,
  passwordsDoNotMatch,
}

/// Centralized system, network, and HTTP error keys.
enum SystemErrorKey {
  networkOffline,
  networkTimeout,
  httpUnauthorized,
  httpForbidden,
  httpNotFound,
  httpConflict,
  httpServerError,
  unknown,
}

/// Pure key-emitting validators and localization resolvers (zero hardcoded copy).
abstract final class FormValidators {
  static final RegExp _yemenPhoneRegex = RegExp(r'^(70|71|73|77|78)\d{7}$');
  static final RegExp _genericPhoneRegex = RegExp(r'^\d{8,12}$');
  static final RegExp _hasLetterRegex = RegExp(r'[A-Za-z\u0600-\u06FF]');
  static final RegExp _hasDigitRegex = RegExp(r'\d');

  static ValidationErrorKey? validateIdentityName(String? value) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.isEmpty) {
      return ValidationErrorKey.fieldRequired;
    }
    if (trimmed.length < 2) {
      return ValidationErrorKey.nameTooShort;
    }
    return null;
  }

  static ValidationErrorKey? validatePhoneNumber({
    required String? value,
    required String dialCode,
  }) {
    final digits = (value ?? '').replaceAll(RegExp(r'\s+'), '');
    if (digits.isEmpty) {
      return ValidationErrorKey.phoneRequired;
    }
    if (dialCode == '+967') {
      return _yemenPhoneRegex.hasMatch(digits)
          ? null
          : ValidationErrorKey.yemenPhoneInvalid;
    }
    return _genericPhoneRegex.hasMatch(digits)
        ? null
        : ValidationErrorKey.phoneInvalid;
  }

  static ValidationErrorKey? validatePassword(String? value) {
    final password = value ?? '';
    if (password.trim().isEmpty) {
      return ValidationErrorKey.passwordRequired;
    }
    if (password.length < 6) {
      return ValidationErrorKey.passwordTooShort;
    }
    return null;
  }

  static ValidationErrorKey? validateStrongPassword(
    String? value, {
    int minLength = 8,
  }) {
    final password = value ?? '';
    if (password.trim().isEmpty) {
      return ValidationErrorKey.passwordRequired;
    }
    if (password.length < minLength ||
        !_hasLetterRegex.hasMatch(password) ||
        !_hasDigitRegex.hasMatch(password)) {
      return ValidationErrorKey.passwordStrengthInvalid;
    }
    return null;
  }

  static ValidationErrorKey? validateConfirmPassword({
    required String? password,
    required String? confirmPassword,
  }) {
    final confirm = confirmPassword ?? '';
    if (confirm.trim().isEmpty) {
      return ValidationErrorKey.confirmPasswordRequired;
    }
    if (confirm != (password ?? '')) {
      return ValidationErrorKey.passwordsDoNotMatch;
    }
    return null;
  }

  static String? resolveValidationError(
    AppLocalizations l10n,
    ValidationErrorKey? key, {
    int passwordMinLength = 8,
  }) {
    if (key == null) return null;
    return switch (key) {
      ValidationErrorKey.fieldRequired => l10n.errorValidationFieldRequired,
      ValidationErrorKey.nameTooShort => l10n.errorValidationNameTooShort,
      ValidationErrorKey.phoneRequired => l10n.errorValidationPhoneRequired,
      ValidationErrorKey.yemenPhoneInvalid =>
        l10n.errorValidationYemenPhoneInvalid,
      ValidationErrorKey.phoneInvalid => l10n.errorValidationPhoneInvalid,
      ValidationErrorKey.termsRequired => l10n.errorValidationTermsRequired,
      ValidationErrorKey.passwordRequired =>
        l10n.errorValidationPasswordRequired,
      ValidationErrorKey.passwordTooShort =>
        l10n.errorValidationPasswordTooShort,
      ValidationErrorKey.passwordStrengthInvalid =>
        l10n.errorValidationPasswordMinLengthDynamic(passwordMinLength),
      ValidationErrorKey.confirmPasswordRequired =>
        l10n.errorValidationConfirmPasswordRequired,
      ValidationErrorKey.passwordsDoNotMatch =>
        l10n.errorValidationPasswordsDoNotMatch,
    };
  }

  static String resolveSystemError(
    AppLocalizations l10n,
    SystemErrorKey key,
  ) {
    return switch (key) {
      SystemErrorKey.networkOffline => l10n.errorNetworkOffline,
      SystemErrorKey.networkTimeout => l10n.errorNetworkTimeout,
      SystemErrorKey.httpUnauthorized => l10n.errorHttpUnauthorized,
      SystemErrorKey.httpForbidden => l10n.errorHttpForbidden,
      SystemErrorKey.httpNotFound => l10n.errorHttpNotFound,
      SystemErrorKey.httpConflict => l10n.errorHttpConflict,
      SystemErrorKey.httpServerError => l10n.errorHttpServerError,
      SystemErrorKey.unknown => l10n.errorUnknown,
    };
  }
}
