import 'package:material_ui/material_ui.dart';
import 'support/auth_test_fixtures.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/auth/domain/models/auth_simulation_store.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/auth/presentation/screens/login_screen.dart';
import 'package:flutter_application/features/auth/presentation/screens/register_screen.dart';
import 'package:flutter_application/features/auth/presentation/screens/otp_verify_screen.dart';

void main() {
  setUpAll(() {
    TestWidgetsFlutterBinding.ensureInitialized();
  });

  setUp(() {
    seedAuthTestFixtures();
  });

  Widget wrapWidget(Widget child, {Size size = const Size(1080, 2400)}) {
    return MaterialApp(
      theme: AppTheme.lightTheme,
      locale: const Locale('ar'),
      home: Directionality(
        textDirection: TextDirection.rtl,
        child: child,
      ),
    );
  }

  group('Authentication requires the backend', () {
    test('the legacy in-memory store cannot authenticate, register, or verify OTP', () {
      final store = AuthSimulationStore.instance;
      store.resetToInitialState();

      expect(
        store.login(role: 'تاجر', phone: '770000000', password: 'test-password').isSuccess,
        isFalse,
      );
      expect(
        store.register(
          role: AuthUserRole.merchant,
          fullName: 'Test Merchant',
          phone: '770000000',
          password: 'test-password',
        ).isSuccess,
        isFalse,
      );
      expect(store.verifyOtp('770000000', '000000'), isFalse);
      expect(store.users, isEmpty);
    });
  });

  group('Prompt 01 - LoginScreen Tests', () {
    testWidgets('8. LoginScreen renders correctly with 2 role tabs', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 3.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      await tester.pumpWidget(
        wrapWidget(const LoginScreen()),
      );
      await tester.pump();

      // Verify title & subtitle
      expect(find.text('مرحباً بعودتك'), findsOneWidget);
      expect(find.text('قم بتسجيل الدخول للمتابعة'), findsOneWidget);

      // Verify 3 role options exist (عميل, تاجر, سائق)
      expect(find.text('عميل'), findsOneWidget);
      expect(find.text('تاجر'), findsOneWidget);
      expect(find.text('سائق'), findsOneWidget);
      expect(find.text('مكتب نقل'), findsNothing);
    });

    testWidgets('9. Successful login triggers onSubmitLogin callback', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 3.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      String? loggedRole;
      String? loggedPhone;

      await tester.pumpWidget(
        wrapWidget(
          LoginScreen(
            onSubmitLogin: (role, phone, pass, isOffline) {
              loggedRole = role;
              loggedPhone = phone;
            },
          ),
        ),
      );
      await tester.pump();

      // Tap on 'تاجر' role
      await tester.tap(find.text('تاجر'));
      await tester.pump();

      // Fill in credentials
      final textFields = find.byType(TextFormField);
      await tester.enterText(textFields.at(0), '771234567');
      await tester.enterText(textFields.at(1), 'password123');
      await tester.pump();

      // Submit
      final submitBtn = find.widgetWithText(ElevatedButton, 'تسجيل الدخول');
      await tester.ensureVisible(submitBtn);
      await tester.tap(submitBtn);
      await tester.pump();

      expect(loggedRole, 'تاجر');
      expect(loggedPhone, '771234567');
    });
  });

  group('Prompt 01 - RegisterScreen Tests', () {
    testWidgets('10. RegisterScreen renders correctly with merchant and driver', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 3.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      HamulaUserRole? regRole;
      String? regPhone;

      await tester.pumpWidget(
        wrapWidget(
          RegisterScreen(
            onSubmitRegister: (role, name, phone, pass) {
              regRole = role;
              regPhone = phone;
            },
          ),
        ),
      );
      await tester.pump();

      expect(find.text('إنشاء حساب جديد'), findsOneWidget);

      // Select 'تاجر'
      await tester.tap(find.text('تاجر'));
      await tester.pump();

      // Fill in fields
      final fields = find.byType(TextFormField);
      await tester.enterText(fields.at(0), 'سامي باوزير');
      await tester.enterText(fields.at(1), '779911223');
      await tester.enterText(fields.at(2), 'password123');
      await tester.enterText(fields.at(3), 'password123');
      await tester.pump();

      // Agree to terms
      await tester.tap(find.byType(Checkbox));
      await tester.pump();

      final submitBtn = find.widgetWithText(ElevatedButton, 'إنشاء الحساب');
      await tester.ensureVisible(submitBtn);
      await tester.tap(submitBtn);
      await tester.pump();

      expect(regRole, HamulaUserRole.merchant);
      expect(regPhone, '779911223');

      // Verify stored in simulation store
      final savedUser = AuthSimulationStore.instance.getUserByPhone('779911223');
      expect(savedUser, isNotNull);
      expect(savedUser?.name, 'سامي باوزير');
      expect(savedUser?.verificationStatus, AccountVerificationStatus.unverified);
    });
  });

  group('Prompt 01 - OtpVerifyScreen Tests', () {
    testWidgets('11. OtpVerifyScreen displays phone and role, and verifies successfully', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 3.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      bool verifiedCalled = false;

      await tester.pumpWidget(
        wrapWidget(
          OtpVerifyScreen(
            phoneNumber: '779911223',
            userRole: 'تاجر',
            userName: 'سامي باوزير',
            onVerified: () => verifiedCalled = true,
          ),
        ),
      );
      await tester.pump();

      // Displays masked phone and role
      expect(find.textContaining('***'), findsOneWidget);
      expect(find.text('نوع الحساب: تاجر'), findsOneWidget);

      // Enter 6 OTP digits ('123456')
      const code = '123456';
      final textFields = find.byType(TextField);
      for (int i = 0; i < 6; i++) {
        await tester.enterText(textFields.at(i), code[i]);
      }
      await tester.pump();

      expect(verifiedCalled, isTrue);
    });
  });
}
