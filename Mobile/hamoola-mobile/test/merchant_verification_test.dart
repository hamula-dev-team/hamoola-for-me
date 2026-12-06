import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flutter_application/core/constants/app_strings.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_verification_screen.dart';

void main() {
  setUpAll(() {
    TestWidgetsFlutterBinding.ensureInitialized();
  });

  Widget wrapWidget(Widget child) {
    return MaterialApp(
      theme: AppTheme.lightTheme,
      locale: const Locale('ar'),
      home: child,
    );
  }

  testWidgets(
    'MerchantVerificationScreen starts empty and does not simulate verification',
    (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      bool backTapped = false;
      bool? verifiedStatus;

      await tester.pumpWidget(
        wrapWidget(
          MerchantVerificationScreen(
            onBack: () => backTapped = true,
            onVerificationComplete: (val) => verifiedStatus = val,
          ),
        ),
      );
      await tester.pump();

      // Verify title and status pill
      expect(find.text(AppStrings.merchantKycTitle), findsOneWidget);
      expect(find.text('غير مكتمل'), findsOneWidget);

      // Verify step tracker items
      expect(find.text('الهاتف'), findsOneWidget);
      expect(find.text('بيانات المنشأة'), findsOneWidget);
      expect(find.text('الاعتماد'), findsOneWidget);

      // Verify form fields
      expect(find.text(AppStrings.companyNameField), findsOneWidget);
      expect(find.text(AppStrings.crNumberField), findsOneWidget);
      expect(find.text(AppStrings.taxNumberField), findsOneWidget);
      expect(find.text(AppStrings.authorizedPersonField), findsOneWidget);

      // Verify document cards
      expect(find.text(AppStrings.crDocTitle), findsOneWidget);
      expect(find.text(AppStrings.nationalIdDocTitle), findsOneWidget);
      expect(find.text(AppStrings.authorizationDocTitle), findsOneWidget);
      expect(find.text('مؤسسة الأمل التجارية والاستيراد'), findsNothing);
      expect(find.text('CR-108249'), findsNothing);
      expect(find.text('اعتماد فوري'), findsNothing);

      // Verify back action
      await tester.tap(find.byIcon(Icons.arrow_forward_ios_rounded));
      expect(backTapped, isTrue);

      // Submission stays unavailable until the verification API is connected.
      await tester.ensureVisible(find.text(AppStrings.submitKycBtn));
      await tester.tap(find.text(AppStrings.submitKycBtn));
      await tester.pump();

      expect(find.text('إرسال طلب التوثيق غير متاح حالياً.'), findsOneWidget);
      expect(find.text('غير مكتمل'), findsOneWidget);
      expect(find.text(AppStrings.kycPendingReviewStatus), findsNothing);
      expect(verifiedStatus, isNull);
    },
  );
}
