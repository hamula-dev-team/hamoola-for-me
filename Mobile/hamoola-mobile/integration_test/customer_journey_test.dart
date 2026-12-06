import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:flutter_application/features/auth/domain/models/auth_simulation_store.dart';
import 'package:flutter_application/features/auth/domain/models/auth_user.dart';
import 'package:flutter_application/features/auth/presentation/screens/identity_verification_screen.dart';
import 'package:flutter_application/features/client/presentation/screens/client_home_screen.dart';
import 'package:flutter_application/features/merchant/domain/models/merchant_simulation_store.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_assignment_payment_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_offers_review_screen.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    AuthSimulationStore.instance.resetToInitialState();
    MerchantSimulationStore.instance.resetToInitialState();
  });

  group('Customer User Journey Integration Tests (رحلة العميل)', () {
    testWidgets('Customer skips profile, receives reminder banner, and offer acceptance is gated',
        (WidgetTester tester) async {
      bool skipTriggered = false;
      await tester.pumpWidget(
        MaterialApp(
          home: IdentityVerificationScreen(
            userRole: 'عميل',
            userName: 'عميل تجريبي',
            userPhone: '770000002',
            onSkip: () => skipTriggered = true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Verify "تخطي الآن"
      final skipBtn = find.text('تخطي الآن');
      expect(skipBtn, findsOneWidget);
      await tester.tap(skipBtn);
      await tester.pumpAndSettle();
      expect(skipTriggered, isTrue);

      // Verify ClientHomeScreen reminder banner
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
      expect(find.text('حسابك غير موثق حالياً'), findsOneWidget);
      expect(find.text('توثيق الحساب الآن'), findsOneWidget);

      // Verify Gate 1: Offer Acceptance strictly blocks unverified client
      final store = AuthSimulationStore.instance;
      final clientUser = AuthUser(
        id: 'USR-CLIENT-TEST',
        name: 'عميل تجريبي',
        phone: '770000002',
        countryCode: '+967',
        password: 'password123',
        role: AuthUserRole.client,
        accountType: 'شخصي',
        verificationStatus: AccountVerificationStatus.unverified,
        isPhoneVerified: true,
        createdAt: DateTime(2026, 1, 1),
      );
      store.setCurrentUser(clientUser);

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

      final acceptBtn = find.text('قبول العرض والتعاقد').first;
      expect(acceptBtn, findsOneWidget);
      await tester.tap(acceptBtn);
      await tester.pumpAndSettle();

      expect(find.text('توثيق الحساب مطلوب لقبول العروض'), findsOneWidget);
      expect(
        find.text('لحماية حقوقك وضمان سلامة الشحنة والتأمين عليها، يلزم إكمال توثيق الهوية قبل قبول عروض الأسعار وتأكيد النقل.'),
        findsOneWidget,
      );
      expect(find.text('توثيق الحساب الآن'), findsOneWidget);
      expect(find.text('إلغاء'), findsOneWidget);

      // Verify Escrow Payment Gate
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

      expect(find.text('توثيق الحساب مطلوب لسداد الضمان وتأكيد الإسناد'), findsOneWidget);
      expect(find.text('توثيق الحساب الآن'), findsOneWidget);
      expect(find.text('إلغاء'), findsOneWidget);
    });
  });
}
