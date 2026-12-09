import 'package:flutter_test/flutter_test.dart';
import 'package:hamoola_auth/hamoola_auth.dart';
import 'package:hamoola_core/hamoola_core.dart';
import 'package:hamoola_driver_app/main.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  testWidgets('defaults to Arabic RTL, enforces LTR phone, and switches to English LTR', (
    WidgetTester tester,
  ) async {
    final controller = LocaleController();
    await controller.initialize();

    await tester.pumpWidget(HamoolaDriverApp(localeController: controller));
    await tester.pumpAndSettle();

    expect(find.text('مرحبا بك في حمولة'), findsOneWidget);
    expect(find.text('قم بإنشاء حسابك'), findsOneWidget);
    expect(find.text('+967'), findsOneWidget);
    expect(find.text('الرقم المجاني'), findsOneWidget);
    expect(find.text('خدمة العملاء'), findsOneWidget);

    expect(
      Directionality.of(tester.element(find.text('مرحبا بك في حمولة'))),
      TextDirection.rtl,
    );
    expect(
      Directionality.of(tester.element(find.byKey(const Key('reg_phone_input')))),
      TextDirection.ltr,
    );

    await tester.tap(find.text('English'));
    await tester.pumpAndSettle();

    expect(find.text('Welcome to Hamoola'), findsOneWidget);
    expect(find.text('Create your account'), findsOneWidget);
    expect(
      Directionality.of(tester.element(find.text('Welcome to Hamoola'))),
      TextDirection.ltr,
    );
    expect(
      Directionality.of(tester.element(find.byKey(const Key('reg_phone_input')))),
      TextDirection.ltr,
    );
  });

  testWidgets('validates inputs, preserves fields across Terms screen, and submits PrimaryIntent.driver', (
    WidgetTester tester,
  ) async {
    final controller = LocaleController();
    await controller.initialize();

    FirstRegistrationSubmission? captured;

    await tester.pumpWidget(
      HamoolaDriverApp(
        localeController: controller,
        onSubmitRegistration: (FirstRegistrationSubmission submission) async {
          captured = submission;
        },
      ),
    );
    await tester.pumpAndSettle();

    // Submit button initially disabled
    final submitBtnFinder = find.byKey(const Key('reg_submit_button'));
    expect(tester.widget<ElevatedButton>(submitBtnFinder).onPressed, isNull);

    // Enter name and Yemeni phone
    await tester.enterText(
      find.byKey(const Key('reg_fullname_input')),
      '  أحمد   علي  ',
    );
    await tester.enterText(
      find.byKey(const Key('reg_phone_input')),
      '771234567',
    );
    await tester.pumpAndSettle();

    // Still disabled without Terms approval
    expect(tester.widget<ElevatedButton>(submitBtnFinder).onPressed, isNull);

    // Open Terms & Conditions and go back WITHOUT pressing Agree
    await tester.ensureVisible(find.byKey(const Key('reg_terms_trigger')));
    await tester.tap(find.byKey(const Key('reg_terms_trigger')));
    await tester.pumpAndSettle();

    expect(find.text('الشروط والأحكام'), findsOneWidget);
    await tester.tap(find.byKey(const Key('terms_back_button')));
    await tester.pumpAndSettle();

    // Still not approved, inputs preserved
    expect(tester.widget<ElevatedButton>(submitBtnFinder).onPressed, isNull);

    // Open Terms & Conditions and press Agree
    await tester.ensureVisible(find.byKey(const Key('reg_terms_trigger')));
    await tester.tap(find.byKey(const Key('reg_terms_trigger')));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('terms_agree_button')));
    await tester.pumpAndSettle();

    // Inputs preserved & submit enabled
    expect(find.text('  أحمد   علي  '), findsOneWidget);
    expect(find.text('771234567'), findsOneWidget);
    expect(find.text('تمت الموافقة'), findsOneWidget);
    expect(tester.widget<ElevatedButton>(submitBtnFinder).onPressed, isNotNull);

    await tester.ensureVisible(submitBtnFinder);
    await tester.tap(submitBtnFinder);
    await tester.pumpAndSettle();

    expect(captured, isNotNull);
    expect(captured!.primaryIntent, PrimaryIntent.driver);
    expect(captured!.fullName, 'أحمد علي');
    expect(captured!.phoneNumber, '+967771234567');
    expect(captured!.termsAccepted, isTrue);

    // Navigate to Login
    await tester.ensureVisible(find.byKey(const Key('reg_login_link')));
    await tester.tap(find.byKey(const Key('reg_login_link')));
    await tester.pumpAndSettle();
    expect(find.text('تسجيل الدخول'), findsOneWidget);
  });
}
