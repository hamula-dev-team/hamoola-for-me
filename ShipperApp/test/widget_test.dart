import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/auth/presentation/screens/login_screen.dart';
import 'package:shipper_app/features/auth/presentation/screens/register_screen.dart';
import 'package:shipper_app/main.dart';

void main() {
  testWidgets(
      'RegisterScreen renders in Arabic RTL with Cairo font and zero initial errors',
      (WidgetTester tester) async {
    await tester.pumpWidget(const ShipperApp(initialLocation: '/register'));
    await tester.pumpAndSettle();

    final screenContext = tester.element(find.byType(RegisterScreen));
    expect(Directionality.of(screenContext), TextDirection.rtl);
    expect(
      Theme.of(screenContext).textTheme.headlineSmall?.fontFamily,
      ShipperTheme.fontFamily,
    );

    expect(find.text('حمولة'), findsOneWidget);
    expect(find.text('عربي / EN'), findsOneWidget);
    expect(find.text('مرحباً بك في حمولة'), findsOneWidget);
    expect(find.text('قم بإنشاء حسابك الآن'), findsOneWidget);
    expect(find.text('قم بإدخال الاسم كما في الهوية'), findsOneWidget);
    expect(find.text('هذا الحقل مطلوب.'), findsNothing);
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);
    expect(find.text('يرجى الموافقة على الشروط والأحكام للمتابعة.'), findsNothing);
    expect(find.byType(AppIcon), findsAtLeastNWidgets(5));
  });

  testWidgets(
      'Language toggle switches live between Arabic RTL and English LTR while preserving inputs',
      (WidgetTester tester) async {
    await tester.pumpWidget(const ShipperApp(initialLocation: '/register'));
    await tester.pumpAndSettle();

    final firstField = find.byType(TextField).first;
    await tester.enterText(firstField, 'أحمد');
    await tester.pump();

    await tester.tap(find.text('عربي / EN'));
    await tester.pumpAndSettle();

    final screenContext = tester.element(find.byType(RegisterScreen));
    expect(Directionality.of(screenContext), TextDirection.ltr);
    expect(find.text('Welcome to Hamoula'), findsOneWidget);
    expect(find.text('Create Account'), findsOneWidget);
    expect(find.text('أحمد'), findsOneWidget);
  });

  testWidgets(
      'Enforces sequential single-error validation in visual order and dismisses immediately on focus/interaction',
      (WidgetTester tester) async {
    await tester.pumpWidget(const ShipperApp(initialLocation: '/register'));
    await tester.pumpAndSettle();

    final fields = find.byType(TextField);
    final submitBtn = find.widgetWithText(ElevatedButton, 'إنشاء الحساب');

    // 1. Submit with all fields empty -> ONLY first error (firstName) appears
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();

    expect(find.text('هذا الحقل مطلوب.'), findsOneWidget);
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);
    expect(find.text('يرجى الموافقة على الشروط والأحكام للمتابعة.'), findsNothing);

    // 2. Tap inside alerted firstName field -> error disappears immediately and stays hidden on blur
    await tester.ensureVisible(fields.at(0));
    await tester.tap(fields.at(0));
    await tester.pumpAndSettle();
    expect(find.text('هذا الحقل مطلوب.'), findsNothing);

    // Blur by tapping secondName while firstName is still empty -> error stays hidden
    await tester.tap(fields.at(1));
    await tester.pumpAndSettle();
    expect(find.text('هذا الحقل مطلوب.'), findsNothing);

    // 3. Fill firstName, submit -> ONLY secondName error appears
    await tester.enterText(fields.at(0), 'أحمد');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('هذا الحقل مطلوب.'), findsOneWidget);

    // 4. Fill remaining name fields, submit -> ONLY phone required error appears
    await tester.enterText(fields.at(1), 'محمد');
    await tester.enterText(fields.at(2), 'علي');
    await tester.enterText(fields.at(3), 'العامري');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('هذا الحقل مطلوب.'), findsNothing);
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsOneWidget);

    // 5. Enter invalid Yemeni prefix 79, submit -> Yemeni phone error appears, dismissed on focus
    await tester.enterText(fields.at(4), '791234567');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(
      find.text(
        'أدخل رقم موبايل يمني صحيح مكوّن من 9 أرقام يبدأ بـ 70 أو 71 أو 73 أو 77 أو 78.',
      ),
      findsOneWidget,
    );

    await tester.ensureVisible(fields.at(4));
    await tester.tap(fields.at(4));
    await tester.pumpAndSettle();
    expect(
      find.text(
        'أدخل رقم موبايل يمني صحيح مكوّن من 9 أرقام يبدأ بـ 70 أو 71 أو 73 أو 77 أو 78.',
      ),
      findsNothing,
    );

    // 6. Enter valid Yemeni phone, submit without terms -> ONLY terms error appears
    await tester.enterText(fields.at(4), '771234567');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(
      find.text('يرجى الموافقة على الشروط والأحكام للمتابعة.'),
      findsOneWidget,
    );

    // 7. Tap Terms toggle -> terms error disappears immediately
    final termsToggle = find.bySemanticsLabel('الموافقة على الشروط والأحكام');
    await tester.ensureVisible(termsToggle);
    await tester.tap(termsToggle);
    await tester.pumpAndSettle();
    expect(
      find.text('يرجى الموافقة على الشروط والأحكام للمتابعة.'),
      findsNothing,
    );

    // 8. Submit with all valid -> confirmation shown
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(
      find.text('تم التحقق من جميع البيانات بنجاح وجاهز لإرسال طلب إنشاء الحساب.'),
      findsOneWidget,
    );
  });

  testWidgets('Country selector sheet updates selected code cleanly',
      (WidgetTester tester) async {
    await tester.pumpWidget(const ShipperApp(initialLocation: '/register'));
    await tester.pumpAndSettle();

    final countrySelector = find.text('+967');
    await tester.ensureVisible(countrySelector);
    await tester.tap(countrySelector);
    await tester.pumpAndSettle();

    expect(find.text('اختر رمز الدولة'), findsOneWidget);
    await tester.tap(find.text('+966'));
    await tester.pumpAndSettle();
    expect(find.text('+966'), findsOneWidget);
  });

  testWidgets('Terms modal preserves inputs and Login link navigates to Login route',
      (WidgetTester tester) async {
    await tester.pumpWidget(const ShipperApp(initialLocation: '/register'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).first, 'خالد');
    await tester.pump();

    final termsRichText = find.byWidgetPredicate(
      (widget) =>
          widget is RichText &&
          widget.text.toPlainText().contains('الشروط والأحكام'),
    );
    await tester.ensureVisible(termsRichText);
    await tester.tap(termsRichText);
    await tester.pumpAndSettle();

    if (find.text('موافق وإغلاق').evaluate().isEmpty) {
      final box = tester.getRect(termsRichText);
      await tester.tapAt(Offset(box.left + 20, box.center.dy));
      await tester.pumpAndSettle();
    }

    expect(find.text('موافق وإغلاق'), findsOneWidget);
    await tester.tap(find.text('موافق وإغلاق'));
    await tester.pumpAndSettle();

    expect(find.text('خالد'), findsOneWidget);

    final loginRichText = find.byWidgetPredicate(
      (widget) =>
          widget is RichText &&
          widget.text.toPlainText().contains('تسجيل الدخول'),
    );
    await tester.ensureVisible(loginRichText);
    final loginBox = tester.getRect(loginRichText);
    await tester.tapAt(Offset(loginBox.left + 20, loginBox.center.dy));
    await tester.pumpAndSettle();

    expect(find.text('مرحباً بعودتك إلى حمولة'), findsOneWidget);
    expect(find.text('ليس لديك حساب؟ إنشاء حساب جديد'), findsOneWidget);

    // Navigate back to RegisterScreen via inline link
    final registerRichText = find.byWidgetPredicate(
      (widget) =>
          widget is RichText &&
          widget.text.toPlainText().contains('إنشاء حساب جديد'),
    );
    await tester.ensureVisible(registerRichText);
    final registerBox = tester.getRect(registerRichText);
    await tester.tapAt(Offset(registerBox.left + 20, registerBox.center.dy));
    await tester.pumpAndSettle();

    expect(find.text('مرحباً بك في حمولة'), findsOneWidget);
  });

  testWidgets(
      'LoginScreen renders Arabic RTL, toggles password visibility, enforces sequential validation, and passes phone to PasswordReset',
      (WidgetTester tester) async {
    await tester.pumpWidget(const ShipperApp());
    await tester.pumpAndSettle();

    final screenContext = tester.element(find.byType(LoginScreen));
    expect(Directionality.of(screenContext), TextDirection.rtl);
    expect(
      Theme.of(screenContext).textTheme.headlineSmall?.fontFamily,
      ShipperTheme.fontFamily,
    );

    final forgotAlign = tester.widget<Align>(
      find
          .ancestor(
            of: find.widgetWithText(TextButton, 'نسيت كلمة المرور؟'),
            matching: find.byType(Align),
          )
          .first,
    );
    expect(forgotAlign.alignment, AlignmentDirectional.centerStart);

    expect(find.text('حمولة'), findsOneWidget);
    expect(find.text('عربي / EN'), findsOneWidget);
    expect(find.text('مرحباً بعودتك إلى حمولة'), findsOneWidget);
    expect(find.text('سجّل الدخول للمتابعة وإدارة شحناتك'), findsOneWidget);
    expect(find.text('رقم الموبايل'), findsOneWidget);
    expect(find.text('+967'), findsOneWidget);
    expect(find.text('كلمة المرور'), findsOneWidget);
    expect(find.text('نسيت كلمة المرور؟'), findsOneWidget);
    expect(find.text('أو تواصل مع الدعم'), findsOneWidget);

    // No premature errors on load
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);
    expect(find.text('يرجى إدخال كلمة المرور.'), findsNothing);

    final fields = find.byType(TextField);
    final submitBtn = find.widgetWithText(ElevatedButton, 'تسجيل الدخول');

    // 1. Submit empty -> ONLY phone error appears
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsOneWidget);
    expect(find.text('يرجى إدخال كلمة المرور.'), findsNothing);

    // 2. Focus phone field -> phone error disappears immediately
    await tester.ensureVisible(fields.at(0));
    await tester.tap(fields.at(0));
    await tester.pumpAndSettle();
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);

    // 3. Enter valid Yemeni phone, submit with empty password -> ONLY password error appears
    await tester.enterText(fields.at(0), '771234567');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);
    expect(find.text('يرجى إدخال كلمة المرور.'), findsOneWidget);

    // 4. Focus password field -> password error disappears immediately
    await tester.ensureVisible(fields.at(1));
    await tester.tap(fields.at(1));
    await tester.pumpAndSettle();
    expect(find.text('يرجى إدخال كلمة المرور.'), findsNothing);

    // 5. Toggle password visibility eye/eyeOff
    expect(tester.widget<TextField>(fields.at(1)).obscureText, isTrue);
    await tester.tap(find.bySemanticsLabel('إظهار كلمة المرور'));
    await tester.pumpAndSettle();
    expect(tester.widget<TextField>(fields.at(1)).obscureText, isFalse);
    await tester.tap(find.bySemanticsLabel('إخفاء كلمة المرور'));
    await tester.pumpAndSettle();
    expect(tester.widget<TextField>(fields.at(1)).obscureText, isTrue);

    // 6. Short password -> minimum length error
    await tester.enterText(fields.at(1), '123');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(
      find.text('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.'),
      findsOneWidget,
    );

    // 7. Valid password -> ready confirmation
    await tester.enterText(fields.at(1), 'secret123');
    await tester.ensureVisible(submitBtn);
    await tester.tap(submitBtn);
    await tester.pumpAndSettle();
    expect(
      find.text('تم التحقق من بيانات الدخول بنجاح وجاهز لإرسال طلب تسجيل الدخول.'),
      findsOneWidget,
    );

    // 8. Forgot password passes entered phone to PasswordResetScreen
    await tester.tap(find.text('نسيت كلمة المرور؟'));
    await tester.pumpAndSettle();
    expect(find.text('استعادة كلمة المرور'), findsOneWidget);
    expect(find.textContaining('+967771234567'), findsOneWidget);
  });

  testWidgets(
      'Zero RenderFlex overflow on RegisterScreen and LoginScreen across viewports',
      (WidgetTester tester) async {
    const viewports = <Size>[
      Size(320, 568),
      Size(375, 812),
      Size(412, 915),
      Size(667, 375),
      Size(768, 1024),
    ];

    for (final location in ['/register', '/login']) {
      for (final size in viewports) {
        tester.view.physicalSize = size;
        tester.view.devicePixelRatio = 1.0;

        if (size.width == 667) {
          tester.view.viewInsets = const FakeViewPadding(bottom: 200);
        } else {
          tester.view.viewInsets = FakeViewPadding.zero;
        }

        await tester.pumpWidget(ShipperApp(initialLocation: location));
        await tester.pumpAndSettle();

        expect(
          tester.takeException(),
          isNull,
          reason: 'Overflow on $location at viewport $size',
        );
      }
    }

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
    tester.view.resetViewInsets();
  });
}
