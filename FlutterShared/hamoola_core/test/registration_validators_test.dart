import 'package:flutter_test/flutter_test.dart';
import 'package:hamoola_core/hamoola_core.dart';

void main() {
  group('validateFullName', () {
    test('accepts valid Arabic and Latin names and normalizes spaces', () {
      expect(normalizeFullName('  أحمد   علي  '), 'أحمد علي');
      expect(validateFullName('أحمد'), isNull);
      expect(validateFullName('أحمد محمد علي'), isNull);
      expect(validateFullName("John O'Connor-Smith"), isNull);
    });

    test('rejects empty, too short, too long, and digits/symbols', () {
      expect(validateFullName('   '), FullNameValidationError.required);
      expect(validateFullName('أح'), FullNameValidationError.tooShort);
      expect(
        validateFullName('أ' * 201),
        FullNameValidationError.tooLong,
      );
      expect(
        validateFullName('أحمد 123'),
        FullNameValidationError.invalidCharacters,
      );
      expect(
        validateFullName('أحمد @'),
        FullNameValidationError.invalidCharacters,
      );
    });
  });

  group('validateYemeniPhone', () {
    test('accepts valid Yemeni mobile and landline numbers and normalizes E.164', () {
      expect(validateYemeniPhone('771234567'), isNull);
      expect(normalizeYemeniPhone('771234567'), '+967771234567');
      expect(validateYemeniPhone('0771234567'), isNull);
      expect(normalizeYemeniPhone('0771234567'), '+967771234567');
      expect(validateYemeniPhone('+967 771 234 567'), isNull);
      expect(validateYemeniPhone('012345678'), isNull);
    });

    test('rejects empty or non-Yemeni / invalid phone numbers', () {
      expect(validateYemeniPhone(''), YemeniPhoneValidationError.required);
      expect(
        validateYemeniPhone('+966501234567'),
        YemeniPhoneValidationError.invalidFormat,
      );
      expect(
        validateYemeniPhone('77123'),
        YemeniPhoneValidationError.invalidFormat,
      );
      expect(
        validateYemeniPhone('77123abc7'),
        YemeniPhoneValidationError.invalidFormat,
      );
    });
  });
}
