import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flutter_application/core/constants/app_strings.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/merchant/domain/models/merchant_simulation_store.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_offers_review_screen.dart';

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

  setUp(() => MerchantSimulationStore.instance.resetToInitialState());

  testWidgets(
    'MerchantOffersReviewScreen renders an empty state without seeded order or offers',
    (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(
        wrapWidget(MerchantOffersReviewScreen(orderId: '')),
      );
      await tester.pump();

      expect(find.text(AppStrings.offersReviewTitle), findsOneWidget);
      expect(find.text('REQ-1024'), findsNothing);
      expect(find.text(AppStrings.cargoFoodstuff), findsNothing);
      expect(find.text('صنعاء ← عدن'), findsNothing);
      expect(find.text('الميزانية: 450,000 ر.ي'), findsNothing);
      expect(find.text('وفر حتى 40,000 ر.ي'), findsNothing);
      expect(find.text(AppStrings.filterLowestPrice), findsOneWidget);
      expect(find.text(AppStrings.filterHighestRating), findsWidgets);
      expect(find.text('لا توجد عروض لهذا الطلب بعد'), findsOneWidget);
      expect(find.text('كابتن سالم العولقي'), findsNothing);
      expect(find.text(AppStrings.acceptOfferBtn), findsNothing);
    },
  );

  testWidgets('MerchantOffersReviewScreen filters offers by criteria', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(800, 1400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() => tester.view.resetPhysicalSize());

    await tester.pumpWidget(wrapWidget(const MerchantOffersReviewScreen()));
    await tester.pump();

    // Tap filter fastest
    await tester.tap(find.text(AppStrings.filterFastestPickup));
    await tester.pumpAndSettle();

    expect(find.text('كابتن عادل باوزير'), findsNothing);
    expect(find.text('لا توجد عروض لهذا الطلب بعد'), findsOneWidget);
  });
}
