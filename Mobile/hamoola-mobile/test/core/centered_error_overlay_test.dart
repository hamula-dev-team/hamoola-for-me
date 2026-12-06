import 'package:flutter/material.dart';
import 'package:flutter_application/core/theme/app_colors.dart';
import 'package:flutter_application/core/utils/error_localizer.dart';
import 'package:flutter_application/core/utils/form_validation_controller.dart';
import 'package:flutter_application/core/widgets/centered_error_overlay.dart';
import 'package:flutter_application/features/driver/presentation/widgets/document_upload_card.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('ErrorLocalizer', () {
    test('translates technical document and field keys to Arabic', () {
      expect(
        ErrorLocalizer.labelFor('LicenseFrontImage'),
        'صورة رخصة القيادة الأمامية',
      );
      expect(
        ErrorLocalizer.labelFor('LicenseBackImage'),
        'صورة رخصة القيادة الخلفية',
      );
      expect(
        ErrorLocalizer.localize(
          'وثائق مطلوبة غير مرفوعة: LicenseFrontImage, LicenseBackImage',
        ),
        'وثائق مطلوبة غير مرفوعة: صورة رخصة القيادة الأمامية, صورة رخصة القيادة الخلفية',
      );
    });

    test('translates English network/server errors to Arabic', () {
      expect(
        ErrorLocalizer.localize('SocketException: Connection refused'),
        contains('تعذر الاتصال بالخادم'),
      );
      expect(
        ErrorLocalizer.localize('Unexpected internal failure'),
        'تعذر إتمام العملية. يرجى التحقق من البيانات والمحاولة مجدداً.',
      );
    });
  });

  testWidgets(
    'CenteredErrorOverlay shows Arabic message in center and auto-dismisses',
    (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => ElevatedButton(
                onPressed: () => CenteredErrorOverlay.showMissingFields(context),
                child: const Text('Trigger'),
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('Trigger'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 250));

      expect(find.text('هناك بيانات لم تدخلها بعد !'), findsOneWidget);

      await tester.pump(const Duration(seconds: 3));
      expect(find.text('هناك بيانات لم تدخلها بعد !'), findsNothing);
    },
  );

  testWidgets('DocumentUploadCard shows subtle red highlight when hasError is true',
      (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: DocumentUploadCard(
            title: 'صورة الرخصة',
            allowedFormatsHint: 'JPG/PNG',
            hasError: true,
          ),
        ),
      ),
    );

    final container = tester.widget<Container>(find.byType(Container).first);
    final decoration = container.decoration! as BoxDecoration;
    expect(decoration.color, const Color(0xFFFFF5F5));
    expect((decoration.border! as Border).top.color, AppColors.error);
  });

  testWidgets(
    'FormValidationController clears field error on tap and restores on next submit',
    (tester) async {
      final validation = FormValidationController();
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Form(
              key: validation.formKey,
              child: Column(
                children: [
                  TextFormField(
                    key: validation.fieldKey<String>('field1'),
                    onTap: () => validation.clearErrorOnTap('field1'),
                    validator: validation.wrap<String>(
                      'field1',
                      (v) => (v == null || v.isEmpty) ? 'يرجى الإدخال' : null,
                    ),
                  ),
                  ElevatedButton(
                    onPressed: () => validation.validateOnSubmit(),
                    child: const Text('Submit'),
                  ),
                ],
              ),
            ),
          ),
        ),
      );

      expect(find.text('يرجى الإدخال'), findsNothing);

      await tester.tap(find.text('Submit'));
      await tester.pumpAndSettle();
      expect(find.text('يرجى الإدخال'), findsOneWidget);

      await tester.tap(find.byType(TextFormField));
      await tester.pumpAndSettle();
      expect(find.text('يرجى الإدخال'), findsNothing);

      await tester.enterText(find.byType(TextFormField), '');
      await tester.pumpAndSettle();
      expect(find.text('يرجى الإدخال'), findsNothing);

      await tester.tap(find.text('Submit'));
      await tester.pumpAndSettle();
      expect(find.text('يرجى الإدخال'), findsOneWidget);
    },
  );
}
