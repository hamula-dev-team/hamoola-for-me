import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:flutter_application/features/auth/domain/models/auth_simulation_store.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/auth/presentation/screens/identity_verification_screen.dart';
import 'package:flutter_application/features/client/presentation/screens/client_home_screen.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_home_screen.dart';
import 'package:flutter_application/features/merchant/domain/models/merchant_simulation_store.dart';
import 'package:flutter_application/features/merchant/presentation/screens/commercial_verification_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_assignment_payment_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_offers_review_screen.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    AuthSimulationStore.instance.resetToInitialState();
    MerchantSimulationStore.instance.resetToInitialState();
  });

  group('Hamoola Mobile End-to-End User Journeys (Integration Tests)', () {
    // =========================================================================
    // Journey 1: Customer Journey (رحلة العميل)
    // Registration, Profile Skip, Reminder Banner, Request & Offer Acceptance Gate
    // =========================================================================
    testWidgets(
      'Journey 1: Customer Journey - Profile Skip, Reminder Banner, and Offer Acceptance Gate',
      (WidgetTester tester) async {
        // Step 1: Customer on Identity Verification Screen after OTP
        bool skipTriggered = false;
        await tester.pumpWidget(
          MaterialApp(
            home: IdentityVerificationScreen(
              userRole: 'عميل',
              userName: 'عبدالله العميل',
              userPhone: '770000002',
              onSkip: () => skipTriggered = true,
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Verify both "استكمال البيانات الآن" and "تخطي الآن" options exist
        expect(find.text('استكمال البيانات الآن'), findsOneWidget);
        final skipBtn = find.text('تخطي الآن');
        expect(skipBtn, findsOneWidget);

        // Tap "تخطي الآن" (Skip)
        await tester.tap(skipBtn);
        await tester.pumpAndSettle();
        expect(skipTriggered, isTrue);

        // Step 2: Customer arrives at ClientHomeScreen in unverified state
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

        // Verify reminder banner at top of ClientHomeScreen
        expect(find.text('حسابك غير موثق حالياً'), findsOneWidget);
        expect(find.text('توثيق الحساب الآن'), findsOneWidget);

        // Step 3: Unverified Customer browses offers but is blocked from accepting
        final store = AuthSimulationStore.instance;
        final unverifiedClient = AuthUser(
          id: 'USR-CLIENT-TEST',
          name: 'عبدالله العميل',
          phone: '770000002',
          countryCode: '+967',
          password: 'password123',
          role: AuthUserRole.client,
          accountType: 'شخصي',
          verificationStatus: AccountVerificationStatus.unverified,
          isPhoneVerified: true,
          createdAt: DateTime(2026, 1, 1),
        );
        store.setCurrentUser(unverifiedClient);

        bool verifyNowTriggered = false;
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: MerchantOffersReviewScreen(
                orderId: 'REQ-1024',
                onVerifyNow: () => verifyNowTriggered = true,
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

        // Architectural Gate 1: Offer Acceptance Blocking Modal must appear
        expect(find.text('توثيق الحساب مطلوب لقبول العروض'), findsOneWidget);
        expect(
          find.text('لحماية حقوقك وضمان سلامة الشحنة والتأمين عليها، يلزم إكمال توثيق الهوية قبل قبول عروض الأسعار وتأكيد النقل.'),
          findsOneWidget,
        );
        expect(find.text('توثيق الحساب الآن'), findsOneWidget);
        expect(find.text('إلغاء'), findsOneWidget);

        // Tap "توثيق الحساب الآن" in modal
        await tester.tap(find.text('توثيق الحساب الآن'));
        await tester.pumpAndSettle();
        expect(verifyNowTriggered, isTrue);

        // Step 4: Escrow Payment Gate: Block unverified customer in payment screen
        MerchantSimulationStore.instance.walletBalance = 1000000.0;
        await tester.pumpWidget(
          const MaterialApp(
            home: Scaffold(
              body: MerchantAssignmentPaymentScreen(
                orderId: 'REQ-1024',
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        final payBtn = find.text('تأكيد الإسناد والدفع من المحفظة');
        expect(payBtn, findsOneWidget);
        await tester.tap(payBtn);
        await tester.pumpAndSettle();

        // Blocking Modal for Escrow Payment
        expect(find.text('توثيق الحساب مطلوب لسداد الضمان وتأكيد الإسناد'), findsOneWidget);
        expect(find.text('توثيق الحساب الآن'), findsOneWidget);
        expect(find.text('إلغاء'), findsOneWidget);

        // Dismiss modal
        await tester.tap(find.text('إلغاء'));
        await tester.pumpAndSettle();
      },
    );

    // =========================================================================
    // Journey 2: Merchant Journey (رحلة التاجر)
    // Commercial Registration, Conditional Tax Fields, and Verification Submission
    // =========================================================================
    testWidgets(
      'Journey 2: Merchant Journey - Commercial Verification with Conditional Tax & Submission',
      (WidgetTester tester) async {
        // Step 1: Render CommercialVerificationScreen
        bool verificationCompleted = false;
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: CommercialVerificationScreen(
                role: 'تاجر',
                userName: 'محمد التاجر',
                userPhone: '771234567',
                onVerificationComplete: (_) => verificationCompleted = true,
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        // Verify Commercial Registration core fields exist
        expect(find.text('رقم السجل التجاري'), findsOneWidget);
        expect(find.text('جهة إصدار السجل التجاري'), findsOneWidget);

        // Verify Approved Rule: Optional and Conditional Tax Fields
        expect(find.text('الرقم الضريبي (اختياري)'), findsOneWidget);
        expect(find.text('صورة البطاقة الضريبية (اختياري)'), findsOneWidget);

        // Verify Document photo cards
        expect(find.text('صورة الهوية من الأمام'), findsOneWidget);
        expect(find.text('صورة الهوية من الخلف'), findsOneWidget);
        expect(find.text('صورة شخصية مع الهوية'), findsOneWidget);
        expect(find.text('صورة السجل التجاري'), findsOneWidget);

        // Step 2: Submit with CR Only (Tax Not Applicable)
        final submitBtn = find.text('توثيق الحساب');
        expect(submitBtn, findsOneWidget);
        await tester.tap(submitBtn, warnIfMissed: false);
        await tester.pumpAndSettle(const Duration(milliseconds: 800));

        // Success verification dialog appears
        expect(find.text('تم توثيق السجل التجاري بنجاح ✓'), findsOneWidget);
        expect(
          find.text('تم استلام بيانات التوثيق والسجل التجاري وهوية المنشأة، وهي قيد المراجعة والتدقيق حالياً.'),
          findsOneWidget,
        );

        // Tap "متابعة إلى الرئيسية"
        await tester.tap(find.text('متابعة إلى الرئيسية'));
        await tester.pumpAndSettle();
        expect(verificationCompleted, isTrue);
      },
    );

    // =========================================================================
    // Journey 3: Driver Journey (رحلة السائق)
    // Vehicle Skip, Reminder Banner, Availability Toggle Gate & Final Submission Gate
    // =========================================================================
    testWidgets(
      'Journey 3: Driver Journey - Vehicle Skip, Online Toggle Gate, and Final Verification Enforcement',
      (WidgetTester tester) async {
        // Step 1: Driver skips vehicle during registration
        final store = AuthSimulationStore.instance;
        final unverifiedDriverWithoutVehicle = AuthUser(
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
        store.setCurrentUser(unverifiedDriverWithoutVehicle);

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

        // Verify reminder banner appears inviting driver to complete verification
        expect(find.text('حسابك غير موثق'), findsOneWidget);
        expect(find.text('استكمال التوثيق'), findsOneWidget);

        // Step 2: Architectural Gate 3 - Driver attempts to toggle online switch without vehicle
        final switchFinder = find.byType(Switch).first;
        expect(switchFinder, findsOneWidget);

        await tester.tap(switchFinder);
        await tester.pumpAndSettle();

        // Guidance dialog blocking online state must appear
        expect(find.text('إضافة مركبة مطلوبة لتفعيل وضع الاستعداد'), findsOneWidget);
        expect(
          find.text('يجب تسجيل بيانات ورخصة شاحنتك قبل التحول إلى وضع الاستعداد واستقبال طلبات النقل.'),
          findsOneWidget,
        );
        expect(find.text('إضافة مركبة الآن'), findsOneWidget);
        expect(find.text('إلغاء'), findsOneWidget);

        // Tap "إضافة مركبة الآن"
        await tester.tap(find.text('إضافة مركبة الآن'));
        await tester.pumpAndSettle();
        expect(addVehicleCalled, isTrue);

        // Step 3: Driver attempts to submit final verification without vehicle
        final dynamic state = tester.state(find.byType(DriverHomeScreen));
        state.submitFinalVerification();
        await tester.pumpAndSettle();

        // Guidance dialog blocking final verification must appear
        expect(find.text('إضافة مركبة مطلوبة لتقديم التوثيق النهائي'), findsOneWidget);
        expect(
          find.text('لا يمكن تقديم طلب التوثيق النهائي أو تفعيل خدمات النقل قبل إضافة مركبة واحدة على الأقل ومستنداتها المطلوبة.'),
          findsOneWidget,
        );
      },
    );
  });
}
