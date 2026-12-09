/// Validation error codes for first-step account registration (Q3.1 & Q3.2).
enum FullNameValidationError {
  required,
  tooShort,
  tooLong,
  invalidCharacters,
}

enum YemeniPhoneValidationError {
  required,
  invalidFormat,
}

/// Normalizes full name per CAND-001 Q3.2:
/// trims outer whitespace and collapses consecutive internal spaces.
String normalizeFullName(String raw) {
  return raw.trim().replaceAll(RegExp(r'\s+'), ' ');
}

/// Validates full name per CAND-001 Q3.2:
/// - 3..200 characters after normalization
/// - Arabic & Latin letters, Arabic diacritics, spaces, hyphen (-), apostrophe (')
/// - Rejects digits, emojis, control characters, and other symbols
/// - Does not require a specific number of words
FullNameValidationError? validateFullName(String raw) {
  final normalized = normalizeFullName(raw);
  if (normalized.isEmpty) {
    return FullNameValidationError.required;
  }
  if (normalized.length < 3) {
    return FullNameValidationError.tooShort;
  }
  if (normalized.length > 200) {
    return FullNameValidationError.tooLong;
  }

  final allowedPattern = RegExp(
    r"^[\u0621-\u064A\u064B-\u065F\u0670\u0671-\u06D3A-Za-z\s\-']+$",
  );
  if (!allowedPattern.hasMatch(normalized)) {
    return FullNameValidationError.invalidCharacters;
  }
  return null;
}

/// Normalizes a Yemeni local or +967 phone input to E.164 (+967XXXXXXXXX)
/// when possible, or strips formatting characters for inspection.
String normalizeYemeniPhone(String raw) {
  final stripped = raw.replaceAll(RegExp(r'[\s\-().]'), '').trim();
  if (stripped.isEmpty) return '';

  var digits = stripped;
  if (digits.startsWith('+967')) {
    digits = digits.substring(4);
  } else if (digits.startsWith('00967')) {
    digits = digits.substring(5);
  } else if (digits.startsWith('967') && digits.length >= 11) {
    digits = digits.substring(3);
  }

  // Strip leading trunk 0 if user typed 07xxxxxxxx or 01xxxxxxx
  if (digits.startsWith('0') && digits.length >= 8 && digits.length <= 10) {
    digits = digits.substring(1);
  }

  return '+967$digits';
}

/// Validates Yemeni phone number per CAND-001 Q3.1 (+967 only).
/// Accepts 9-digit Yemeni mobile numbers (7XXXXXXXX) or 8-9 digit landlines.
YemeniPhoneValidationError? validateYemeniPhone(String raw) {
  final stripped = raw.replaceAll(RegExp(r'[\s\-().]'), '').trim();
  if (stripped.isEmpty) {
    return YemeniPhoneValidationError.required;
  }

  // Reject any non-digit / non-leading-+ characters
  if (!RegExp(r'^\+?[0-9]+$').hasMatch(stripped)) {
    return YemeniPhoneValidationError.invalidFormat;
  }

  final normalized = normalizeYemeniPhone(stripped);
  // +967 followed by 9-digit mobile (7XXXXXXXX) or 7-8 digit landline (1-6XXXXXX[X])
  final validYe = RegExp(r'^\+967(?:7[0-9]{8}|[1-6][0-9]{6,7})$');
  if (!validYe.hasMatch(normalized)) {
    return YemeniPhoneValidationError.invalidFormat;
  }
  return null;
}
