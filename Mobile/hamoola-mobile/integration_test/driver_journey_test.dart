import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:flutter_application/features/auth/domain/models/auth_simulation_store.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_home_screen.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    AuthSimulationStore.instance.resetToInitialState();
  });

  group('Driver User Journey Integration Tests (رحلة السائق)', () {
    testWidgets('Driver skips vehicle, reminder banner appears, and vehicle gate blocks online activation',
        (WidgetTester tester) async {
      final store = AuthSimulationStore.instance;
      final driverWithoutVehicle = AuthUser(
        id: 'USR-DRIVER-TEST',
        name: 'سائق تجريبي',
        phone: '770000003',
        countryCode: '+967',
        password: 'password123',
        role: AuthUserRole.driver,
        driverData: DriverVerificationData(
          identityData: null,
          licenseData: null,
          vehicleData: null,
          submittedAt: DateTime(2026, 1, 1),
        ),
        isDriverAvailable: false,
        verificationStatus: AccountVerificationStatus.unverified,
        isPhoneVerified: true,
        createdAt: DateTime(2026, 1, 1),
      );
      store.setCurrentUser(driverWithoutVehicle);

      bool addVehicleCalled = false;
      await tester.pumpWidget(
        MaterialApp(
          home: DriverHomeScreen(
            autoScrollBanner: false,
            onAddVehicle: () => addVehicleCalled = true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Check reminder banner
      expect(find.text('حسابك غير موثق'), findsOneWidget);
      expect(find.text('استكمال التوثيق'), findsOneWidget);

      // Gate 3: Online toggle blocked
      final switchFinder = find.byType(Switch).first;
      expect(switchFinder, findsOneWidget);
      await tester.tap(switchFinder);
      await tester.pumpAndSettle();

      expect(find.text('إضافة مركبة مطلوبة لتفعيل وضع الاستعداد'), findsOneWidget);
      expect(
        find.text('يجب تسجيل بيانات ورخصة شاحنتك قبل التحول إلى وضع الاستعداد واستقبال طلبات النقل.'),
        findsOneWidget,
      );
      expect(find.text('إضافة مركبة الآن'), findsOneWidget);

      await tester.tap(find.text('إضافة مركبة الآن'));
      await tester.pumpAndSettle();
      expect(addVehicleCalled, isTrue);

      // Final verification submission gate
      final dynamic state = tester.state(find.byType(DriverHomeScreen));
      state.submitFinalVerification();
      await tester.pumpAndSettle();

      expect(find.text('إضافة مركبة مطلوبة لتقديم التوثيق النهائي'), findsOneWidget);
    });
  });
}
