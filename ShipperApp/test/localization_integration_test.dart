import 'package:flutter_test/flutter_test.dart';
import 'package:hamoola_auth/hamoola_auth.dart';
import 'package:hamoola_core/hamoola_core.dart';
import 'package:hamoola_shipper_app/main.dart';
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

    await tester.pumpWidget(HamoolaShipperApp(localeController: controller));
    await tester.pumpAndSettle();

    expect(find.text('مرحبا بك في حمولة'), findsOneWidget);
    expect(find.text('قم بإنشاء حسابك'), findsOneWidget);
    expect(find.text('+967'), findsOneWidget);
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
    expect(
      Directionality.of(tester.element(find.text('Welcome to Hamoola'))),
      TextDirection.ltr,
    );
  });

  testWidgets('validates inputs, preserves fields across Terms screen, and submits PrimaryIntent.shipper', (
    WidgetTester tester,
  ) async {
    final controller = LocaleController();
    await controller.initialize();

    FirstRegistrationSubmission? captured;

    await tester.pumpWidget(
      HamoolaShipperApp(
        localeController: controller,
        onSubmitRegistration: (FirstRegistrationSubmission submission) async {
          captured = submission;
        },
      ),
    );
    await tester.pumpAndSettle();

    final submitBtnFinder = find.byKey(const Key('reg_submit_button'));
    expect(tester.widget<ElevatedButton>(submitBtnFinder).onPressed, isNull);

    await tester.enterText(
      find.byKey(const Key('reg_fullname_input')),
      'سالم محمد',
    );
    await tester.enterText(
      find.byKey(const Key('reg_phone_input')),
      '0771234567',
    );
    await tester.pumpAndSettle();

    await tester.ensureVisible(find.byKey(const Key('reg_terms_trigger')));
    await tester.tap(find.byKey(const Key('reg_terms_trigger')));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('terms_agree_button')));
    await tester.pumpAndSettle();

    expect(tester.widget<ElevatedButton>(submitBtnFinder).onPressed, isNotNull);
    await tester.ensureVisible(submitBtnFinder);
    await tester.tap(submitBtnFinder);
    await tester.pumpAndSettle();

    expect(captured, isNotNull);
    expect(captured!.primaryIntent, PrimaryIntent.shipper);
    expect(captured!.fullName, 'سالم محمد');
    expect(captured!.phoneNumber, '+967771234567');
  });
}
