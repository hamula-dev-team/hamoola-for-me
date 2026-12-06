import 'package:flutter_application/core/constants/app_strings.dart';
import 'package:flutter_application/core/network/api_exceptions.dart';
import 'package:flutter_application/core/utils/password_policy.dart';
import 'package:flutter_application/features/auth/presentation/screens/register_screen.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

void main() {
  group('PasswordPolicy.validate', () {
    test('rejects empty, short, and overly long passwords in Arabic', () {
      expect(PasswordPolicy.validate(null), AppStrings.passwordRequiredError);
      expect(PasswordPolicy.validate(''), AppStrings.passwordRequiredError);
      expect(PasswordPolicy.validate('12345'), AppStrings.passwordMinLengthError);
      expect(
        PasswordPolicy.validate('a' * 65),
        PasswordPolicy.passwordTooLongError,
      );
    });

    test('rejects spaces and non-ASCII characters in Arabic', () {
      expect(
        PasswordPolicy.validate('pass 123'),
        PasswordPolicy.passwordCharactersNotAllowedError,
      );
      expect(
        PasswordPolicy.validate('كلمة1234'),
        PasswordPolicy.passwordCharactersNotAllowedError,
      );
    });

    test('rejects common, repeated, and sequential passwords in Arabic', () {
      for (final weak in [
        '123456',
        'password',
        'abcdef',
        'qwerty',
        '123456a',
        '111111',
        'aaaaaa',
        '111-111',
        '234567',
        '876543',
        'bcdefg',
        'fedcba',
        'x234567y',
      ]) {
        expect(
          PasswordPolicy.validate(weak),
          PasswordPolicy.passwordTooWeakError,
          reason: 'Expected "$weak" to be rejected',
        );
      }
    });

    test('accepts strong compliant passwords', () {
      expect(PasswordPolicy.validate('Hamoola#2026'), isNull);
      expect(PasswordPolicy.validate('Dr1v3r!99'), isNull);
      expect(PasswordPolicy.validate('aB3\$xy'), isNull);
    });
  });

  group('PasswordPolicy.localizeBackendError', () {
    test('translates backend password codes and English messages to Arabic', () {
      expect(
        PasswordPolicy.localizeBackendError(
          const BadRequestException(
            code: 'PasswordTooShort',
            message: 'Passwords must be at least 6 characters.',
          ),
        ),
        AppStrings.passwordMinLengthError,
      );
      expect(
        PasswordPolicy.localizeBackendError(
          const BadRequestException(
            code: 'PasswordTooLong',
            message: 'PasswordTooLong',
          ),
        ),
        PasswordPolicy.passwordTooLongError,
      );
      expect(
        PasswordPolicy.localizeBackendError(
          const BadRequestException(
            code: 'PasswordCharactersNotAllowed',
            message: 'PasswordCharactersNotAllowed',
          ),
        ),
        PasswordPolicy.passwordCharactersNotAllowedError,
      );
      expect(
        PasswordPolicy.localizeBackendError(
          const BadRequestException(
            code: 'PasswordTooCommon',
            message: 'PasswordTooCommon',
          ),
        ),
        PasswordPolicy.passwordTooWeakError,
      );
      expect(
        PasswordPolicy.localizeBackendError(
          const BadRequestException(
            code: 'InvalidOtp',
            message: 'Invalid OTP code.',
          ),
        ),
        isNull,
      );
    });
  });

  testWidgets(
    'RegisterScreen rejects weak password immediately in Arabic before OTP',
    (tester) async {
      var submitted = false;

      await tester.pumpWidget(
        MaterialApp(
          home: RegisterScreen(
            onSubmitRegister: (_, _, _, _) => submitted = true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      final textFields = find.byType(TextFormField);
      expect(textFields, findsNWidgets(4));

      await tester.enterText(textFields.at(0), 'سائق اختبار');
      await tester.enterText(textFields.at(1), '771234567');
      await tester.enterText(textFields.at(2), '123456');
      await tester.enterText(textFields.at(3), '123456');

      await tester.ensureVisible(find.byType(Checkbox));
      await tester.tap(find.byType(Checkbox));
      await tester.pumpAndSettle();

      final submitButton = find.text('إنشاء الحساب');
      await tester.ensureVisible(submitButton);
      await tester.tap(submitButton);
      await tester.pumpAndSettle();

      expect(submitted, isFalse);
      expect(find.text(PasswordPolicy.passwordTooWeakError), findsWidgets);
      await tester.pump(const Duration(seconds: 3));
    },
  );
}
