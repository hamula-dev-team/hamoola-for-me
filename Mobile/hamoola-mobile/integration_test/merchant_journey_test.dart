import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';

import 'package:flutter_application/features/auth/domain/models/auth_simulation_store.dart';
import 'package:flutter_application/features/merchant/presentation/screens/commercial_verification_screen.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    AuthSimulationStore.instance.resetToInitialState();
  });

  group('Merchant User Journey Integration Tests (رحلة التاجر)', () {
    testWidgets('Merchant completes commercial verification with optional tax fields',
        (WidgetTester tester) async {
      bool completed = false;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: CommercialVerificationScreen(
              role: 'تاجر',
              userName: 'محمد التاجر',
              userPhone: '771234567',
              onVerificationComplete: (_) => completed = true,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Check fields
      expect(find.text('رقم السجل التجاري'), findsOneWidget);
      expect(find.text('جهة إصدار السجل التجاري'), findsOneWidget);
      expect(find.text('الرقم الضريبي (اختياري)'), findsOneWidget);
      expect(find.text('صورة البطاقة الضريبية (اختياري)'), findsOneWidget);

      // Submit verification with CR only
      final submitBtn = find.text('توثيق الحساب');
      expect(submitBtn, findsOneWidget);
      await tester.tap(submitBtn, warnIfMissed: false);
      await tester.pumpAndSettle(const Duration(milliseconds: 800));

      expect(find.text('تم توثيق السجل التجاري بنجاح ✓'), findsOneWidget);
      await tester.tap(find.text('متابعة إلى الرئيسية'));
      await tester.pumpAndSettle();
      expect(completed, isTrue);
    });
  });
}
