import '../constants/app_strings.dart';
import '../network/api_exceptions.dart';

/// Client-side mirror of Backend `IdentityPasswordValidator` and Arabic
/// localization for password validation errors.
abstract final class PasswordPolicy {
  static const int minimumLength = 6;
  static const int maximumLength = 64;

  static const String passwordTooLongError =
      'كلمة المرور يجب ألا تزيد عن 64 خانة';
  static const String passwordCharactersNotAllowedError =
      'كلمة المرور يجب أن تحتوي على أحرف إنجليزية أو أرقام أو رموز صالحة فقط بدون مسافات';
  static const String passwordTooWeakError =
      'كلمة المرور ضعيفة جداً أو شائعة، اختر كلمة مرور أقوى (تجنب التكرار أو التسلسل مثل 123456)';

  static const Set<String> _commonPasswords = {
    '123456',
    '1234567',
    '12345678',
    '123456789',
    '1234567890',
    '123123',
    '654321',
    '0987654321',
    '000000',
    '111111',
    '222222',
    '123456a',
    'password',
    'password1',
    'password12',
    'password123',
    'passw0rd',
    'p@ssw0rd',
    'letmein',
    'letmein1',
    'letmein123',
    'welcome',
    'welcome1',
    'welcome123',
    'iloveyou',
    'monkey',
    'dragon',
    'sunshine',
    'princess',
    'football',
    'baseball',
    'master',
    'login',
    'admin',
    'admin123',
    'root123',
    'test123',
    'qwertyuiop',
    'qwerty',
    'qwerty123',
    '1q2w3e4r',
    '1q2w3e',
    'zaq12wsx',
    'asdfgh',
    'asdfghjkl',
    'zxcvbn',
    'abc123',
    'abcdef',
    'football1',
    'trustno1',
  };

  /// Validates [password] against the exact Backend `IdentityPasswordValidator`
  /// rules and returns an Arabic error message, or `null` if valid.
  static String? validate(String? password) {
    if (password == null || password.isEmpty) {
      return AppStrings.passwordRequiredError;
    }
    if (password.length < minimumLength) {
      return AppStrings.passwordMinLengthError;
    }
    if (password.length > maximumLength) {
      return passwordTooLongError;
    }
    for (final unit in password.codeUnits) {
      if (unit < 0x21 || unit > 0x7E) {
        return passwordCharactersNotAllowedError;
      }
    }
    if (_isVeryWeak(password)) {
      return passwordTooWeakError;
    }
    return null;
  }

  /// Translates Backend Identity password error codes/messages to Arabic.
  /// Returns `null` if [exception] is not a recognized password error.
  static String? localizeBackendError(ApiException exception) {
    final code = exception.code.trim();
    final msg = exception.message.trim();
    final combined = '$code $msg'.toLowerCase();

    if (code == 'PasswordTooShort' ||
        combined.contains('passwordtooshort') ||
        combined.contains('at least 6 characters') ||
        combined.contains('too short')) {
      return AppStrings.passwordMinLengthError;
    }
    if (code == 'PasswordTooLong' ||
        combined.contains('passwordtoolong') ||
        combined.contains('too long') ||
        combined.contains('64 characters')) {
      return passwordTooLongError;
    }
    if (code == 'PasswordCharactersNotAllowed' ||
        combined.contains('passwordcharactersnotallowed') ||
        combined.contains('characters not allowed')) {
      return passwordCharactersNotAllowedError;
    }
    if (code == 'PasswordTooCommon' ||
        combined.contains('passwordtoocommon') ||
        combined.contains('too common') ||
        combined.contains('too weak') ||
        combined.contains('unique chars')) {
      return passwordTooWeakError;
    }
    return null;
  }

  static bool _isVeryWeak(String password) {
    final buffer = StringBuffer();
    for (final unit in password.codeUnits) {
      final isDigit = unit >= 0x30 && unit <= 0x39;
      final isUpper = unit >= 0x41 && unit <= 0x5A;
      final isLower = unit >= 0x61 && unit <= 0x7A;
      if (isDigit || isUpper || isLower) {
        buffer.writeCharCode(isUpper ? unit + 32 : unit);
      }
    }
    final normalized = buffer.toString();
    if (normalized.isEmpty) {
      return false;
    }
    if (_commonPasswords.contains(normalized)) {
      return true;
    }
    if (normalized.length >= 6) {
      final first = normalized.codeUnitAt(0);
      var allSame = true;
      for (var i = 1; i < normalized.length; i++) {
        if (normalized.codeUnitAt(i) != first) {
          allSame = false;
          break;
        }
      }
      if (allSame) {
        return true;
      }
    }
    return _containsSequence(normalized, '01234567890123456789', 6) ||
        _containsSequence(normalized, '98765432109876543210', 6) ||
        _containsSequence(
          normalized,
          'abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz',
          6,
        ) ||
        _containsSequence(
          normalized,
          'zyxwvutsrqponmlkjihgfedcbazyxwvutsrqponmlkjihgfedcba',
          6,
        );
  }

  static bool _containsSequence(String value, String alphabet, int length) {
    if (value.length < length) {
      return false;
    }
    for (var i = 0; i <= value.length - length; i++) {
      final slice = value.substring(i, i + length);
      if (alphabet.contains(slice)) {
        return true;
      }
    }
    return false;
  }
}
