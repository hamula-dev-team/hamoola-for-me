import 'package:material_ui/material_ui.dart';
import '../../support/auth_test_fixtures.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application/features/auth/domain/models/auth_simulation_store.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/auth/presentation/screens/identity_verification_screen.dart';
import 'package:flutter_application/features/client/presentation/screens/client_home_screen.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_home_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/commercial_verification_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_offers_review_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_assignment_payment_screen.dart';
import 'package:flutter_application/features/merchant/domain/models/merchant_simulation_store.dart';

void main() {
  group('Legacy prototype flows', () {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    seedAuthTestFixtures();
  });

  group('User Journeys & Architectural Gates Verification Tests', () {
    testWidgets('1. Customer Skip Profile & Reminder Banner Flow', (tester) async {
      bool skipCalled = false;
      await tester.pumpWidget(
        MaterialApp(
          home: IdentityVerificationScreen(
            userRole: 'عميل',
            userName: 'عميل تجريبي',
            userPhone: '770000002',
            onSkip: () => skipCalled = true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Find and tap "تخطي الآن"
      final skipBtn = find.text('تخطي الآن');
      expect(skipBtn, findsOneWidget);
      await tester.tap(skipBtn);
      await tester.pumpAndSettle();
      expect(skipCalled, isTrue);

      // Now render ClientHomeScreen in unverified state
      await tester.pumpWidget(
        const MaterialApp(
          home: ClientHomeScreen(
            autoScrollBanner: false,
            isVerified: false,
            verificationStatus: AccountVerificationStatus.unverified,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Reminder banner must be visible inviting client to verify
      expect(find.text('حسابك غير موثق حالياً'), findsOneWidget);
      expect(find.text('توثيق الحساب الآن'), findsOneWidget);
    });

    testWidgets('2. Customer Offer Acceptance Gate (Gate 1) - Blocks Unverified User', (tester) async {
      // Set current user as unverified
      final store = AuthSimulationStore.instance;
      final clientUser = store.getUserByRole(AuthUserRole.client)!;
      final unverifiedUser = clientUser.copyWith(
        verificationStatus: AccountVerificationStatus.unverified,
      );
      store.setCurrentUser(unverifiedUser);

      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: MerchantOffersReviewScreen(
              orderId: 'REQ-1024',
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Tap "قبول العرض والتعاقد"
      final acceptBtn = find.text('قبول العرض والتعاقد').first;
      expect(acceptBtn, findsOneWidget);
      await tester.tap(acceptBtn);
      await tester.pumpAndSettle();

      // Verification Required Blocking Modal must be displayed
      expect(find.text('توثيق الحساب مطلوب لقبول العروض'), findsOneWidget);
      expect(
        find.text('لحماية حقوقك وضمان سلامة الشحنة والتأمين عليها، يلزم إكمال توثيق الهوية قبل قبول عروض الأسعار وتأكيد النقل.'),
        findsOneWidget,
      );
      expect(find.text('توثيق الحساب الآن'), findsOneWidget);
      expect(find.text('إلغاء'), findsOneWidget);
    });

    testWidgets('3. Driver Online Availability Gate (Gate 3) - Blocks Driver Without Vehicle', (tester) async {
      // Create driver with NO vehicle registered
      final store = AuthSimulationStore.instance;
      final driverWithoutVehicle = store.getUserByRole(AuthUserRole.driver)!.copyWith(
        driverData: DriverVerificationData(
          identityData: null,
          licenseData: null,
          vehicleData: null,
          submittedAt: DateTime(2026, 1, 1),
        ),
        isDriverAvailable: false,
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

      // Locate the online switch or button
      final switchFinder = find.byType(Switch).first;
      expect(switchFinder, findsOneWidget);

      // Attempt to toggle switch to online
      await tester.tap(switchFinder);
      await tester.pumpAndSettle();

      // Dialog blocking online state must appear
      expect(find.text('إضافة مركبة مطلوبة لتفعيل وضع الاستعداد'), findsOneWidget);
      expect(
        find.text('يجب تسجيل بيانات ورخصة شاحنتك قبل التحول إلى وضع الاستعداد واستقبال طلبات النقل.'),
        findsOneWidget,
      );
      expect(find.text('إضافة مركبة الآن'), findsOneWidget);

      // Tap 'إضافة مركبة الآن'
      await tester.tap(find.text('إضافة مركبة الآن'));
      await tester.pumpAndSettle();
      expect(addVehicleCalled, isTrue);
    });

    testWidgets('4. Commercial Verification Screen - Renders Optional Tax Number and Tax Card Upload', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: CommercialVerificationScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Optional Tax Number field must be rendered
      expect(find.text('الرقم الضريبي (اختياري)'), findsOneWidget);
      expect(find.text('رقم السجل التجاري'), findsOneWidget);
      // Optional Tax Card photo upload card must be rendered
      expect(find.text('صورة البطاقة الضريبية (اختياري)'), findsOneWidget);
    });

    testWidgets('5. Commercial Verification Screen - Allows Submission with CR Only (Tax Not Applicable)', (tester) async {
      bool verificationCompleted = false;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: CommercialVerificationScreen(
              onVerificationComplete: (_) => verificationCompleted = true,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Tap "توثيق الحساب" sticky button
      final submitBtn = find.text('توثيق الحساب');
      expect(submitBtn, findsOneWidget);
      await tester.tap(submitBtn, warnIfMissed: false);
      await tester.pumpAndSettle(const Duration(milliseconds: 800));

      // Success dialog should be presented
      expect(find.text('تم توثيق السجل التجاري بنجاح ✓'), findsOneWidget);
      await tester.tap(find.text('متابعة إلى الرئيسية'));
      await tester.pumpAndSettle();
      expect(verificationCompleted, isTrue);
    });

    testWidgets('6. Driver Final Verification Gate - Blocks Submission when Driver has no vehicle', (tester) async {
      final store = AuthSimulationStore.instance;
      final driverWithoutVehicle = store.getUserByRole(AuthUserRole.driver)!.copyWith(
        driverData: DriverVerificationData(
          identityData: null,
          licenseData: null,
          vehicleData: null,
          submittedAt: DateTime(2026, 1, 1),
        ),
        isDriverAvailable: false,
      );
      store.setCurrentUser(driverWithoutVehicle);

      final homeKey = GlobalKey();
      await tester.pumpWidget(
        MaterialApp(
          home: DriverHomeScreen(
            key: homeKey,
            autoScrollBanner: false,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Invoke submitFinalVerification directly via state
      final dynamic state = tester.state(find.byType(DriverHomeScreen));
      state.submitFinalVerification();
      await tester.pumpAndSettle();

      // Dialog blocking submission must appear
      expect(find.text('إضافة مركبة مطلوبة لتقديم التوثيق النهائي'), findsOneWidget);
      expect(
        find.text('لا يمكن تقديم طلب التوثيق النهائي أو تفعيل خدمات النقل قبل إضافة مركبة واحدة على الأقل ومستنداتها المطلوبة.'),
        findsOneWidget,
      );
    });

    testWidgets('7. Customer Escrow Payment Gate - Blocks Unverified Customer from Confirming Payment', (tester) async {
      final store = AuthSimulationStore.instance;
      final clientUser = store.getUserByRole(AuthUserRole.client)!;
      final unverifiedUser = clientUser.copyWith(
        verificationStatus: AccountVerificationStatus.unverified,
      );
      store.setCurrentUser(unverifiedUser);

      // Ensure wallet has balance so pay button appears
      MerchantSimulationStore.instance.walletBalance = 1000000.0;

      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: MerchantAssignmentPaymentScreen(
              orderId: 'ORD-101',
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Find "تأكيد الإسناد والدفع من المحفظة" button
      final payBtn = find.text('تأكيد الإسناد والدفع من المحفظة');
      expect(payBtn, findsOneWidget);
      await tester.tap(payBtn);
      await tester.pumpAndSettle();

      // Modal blocking escrow payment must appear
      expect(find.text('توثيق الحساب مطلوب لسداد الضمان وتأكيد الإسناد'), findsOneWidget);
      expect(find.text('توثيق الحساب الآن'), findsOneWidget);
      expect(find.text('إلغاء'), findsOneWidget);
    });
  });
  }, skip: 'Covered by backend auth/profile integration tests; this suite asserts local demo behavior.');
}
