import 'package:flutter/services.dart';
import 'package:shipper_app/features/auth/domain/country_code_option.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';

/// Structured validation keys emitted by client-side form validators.
enum ValidationErrorKey {
  fieldRequired,
  nameTooShort,
  nameTooLong,
  phoneRequired,
  yemenPhoneInvalid,
  phoneInvalid,
  termsRequired,
  passwordRequired,
  passwordTooShort,
  passwordStrengthInvalid,
  confirmPasswordRequired,
  passwordsDoNotMatch,
  invalidIdNumber,
  underAge,
  issueDateBeforeBirth,
  issueDateInFuture,
  expiryBeforeIssue,
  documentExpired,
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
  static final RegExp _digitsOnlyRegex = RegExp(r'^\d+$');
  static final RegExp _englishLettersOrDigitsRegex = RegExp(r'^[A-Za-z0-9]+$');

  static ValidationErrorKey? validateIdentityName(String? value) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.isEmpty) {
      return ValidationErrorKey.fieldRequired;
    }
    if (trimmed.length < 2) {
      return ValidationErrorKey.nameTooShort;
    }
    if (trimmed.length > 50) {
      return ValidationErrorKey.nameTooLong;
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
    if (!_digitsOnlyRegex.hasMatch(digits)) {
      return ValidationErrorKey.phoneInvalid;
    }
    final country = CountryCodeOption.fromDialCode(dialCode);
    return (digits.length >= country.minLength &&
            digits.length <= country.maxLength)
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
        !_englishLettersOrDigitsRegex.hasMatch(password)) {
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
      ValidationErrorKey.nameTooLong => l10n.errorValidationNameTooLong,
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
      ValidationErrorKey.invalidIdNumber =>
        l10n.errorValidationInvalidIdNumber,
      ValidationErrorKey.underAge => l10n.errorValidationUnderAge,
      ValidationErrorKey.issueDateBeforeBirth =>
        l10n.errorValidationIssueBeforeBirth,
      ValidationErrorKey.issueDateInFuture =>
        l10n.errorValidationIssueInFuture,
      ValidationErrorKey.expiryBeforeIssue =>
        l10n.errorValidationExpiryBeforeIssue,
      ValidationErrorKey.documentExpired => l10n.errorValidationDocumentExpired,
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

/// Normalizes Arabic-Indic (`٠-٩`) and Persian (`۰-۹`) digits to ASCII `0-9`.
class AsciiDigitsInputFormatter extends TextInputFormatter {
  const AsciiDigitsInputFormatter();

  static String normalize(String input) {
    final buf = StringBuffer();
    for (final rune in input.runes) {
      if (rune >= 0x30 && rune <= 0x39) {
        buf.writeCharCode(rune);
      } else if (rune >= 0x0660 && rune <= 0x0669) {
        buf.writeCharCode(0x30 + (rune - 0x0660));
      } else if (rune >= 0x06F0 && rune <= 0x06F9) {
        buf.writeCharCode(0x30 + (rune - 0x06F0));
      }
    }
    return buf.toString();
  }

  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    final normalized = normalize(newValue.text);
    return TextEditingValue(
      text: normalized,
      selection: TextSelection.collapsed(offset: normalized.length),
    );
  }
}
