import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flutter_application/core/constants/app_strings.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/merchant/domain/models/merchant_simulation_store.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_map_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_orders_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_trip_tracking_screen.dart';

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

  group('MerchantMapScreen Tests', () {
    testWidgets('renders map controls without seeded truck markers', (
      tester,
    ) async {
      bool backTapped = false;

      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(
        wrapWidget(
          MerchantMapScreen(
            enableTileNetwork: false,
            onBack: () => backTapped = true,
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Verify Header
      expect(find.text(AppStrings.merchantMapTitle), findsOneWidget);

      // Verify Search hint
      expect(find.text(AppStrings.searchDriversHint), findsOneWidget);

      // Verify Category Chips
      expect(find.text('الكل'), findsOneWidget);
      expect(find.text(AppStrings.categoryTrucks), findsOneWidget);
      expect(find.text(AppStrings.categoryTrailers), findsOneWidget);

      // Verify Back Button
      await tester.tap(find.byTooltip(AppStrings.back));
      expect(backTapped, isTrue);

      // Verify tapping a Category Chip filters
      await tester.tap(find.text(AppStrings.categoryTrucks));
      await tester.pumpAndSettle();

      expect(find.text('عرض الملف'), findsNothing);
      expect(find.text('لا توجد شاحنات متاحة'), findsNothing);
    });

    testWidgets('locate action does not claim a simulated current location', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(
        wrapWidget(const MerchantMapScreen(enableTileNetwork: false)),
      );
      await tester.pumpAndSettle();

      // Tap locate button
      final locateFinder = find.byTooltip('موقعي الحالي');
      expect(locateFinder, findsOneWidget);
      await tester.tap(locateFinder);
      await tester.pumpAndSettle();

      expect(find.text('خدمة تحديد الموقع غير متاحة حالياً'), findsOneWidget);
    });

    testWidgets(
      'opens DriverFilterModal, selects filter criteria, and applies',
      (tester) async {
        tester.view.physicalSize = const Size(800, 1600);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        await tester.pumpWidget(
          wrapWidget(const MerchantMapScreen(enableTileNetwork: false)),
        );
        await tester.pumpAndSettle();

        // Tap filter icon button in search bar
        final filterBtn = find.byTooltip('تصفية السائقين');
        expect(filterBtn, findsOneWidget);
        await tester.tap(filterBtn);
        await tester.pumpAndSettle();

        // Verify DriverFilterModal is displayed (Image 1)
        expect(find.text('تصفية السائقين'), findsOneWidget);
        expect(find.text('نوع المركبة'), findsOneWidget);
        expect(find.text('حالة السائق'), findsOneWidget);
        expect(find.text('المحافظة'), findsOneWidget);
        expect(find.text('تطبيق الفلتر'), findsOneWidget);
        expect(find.text('إعادة تعيين'), findsOneWidget);

        // Tap 'تطبيق الفلتر'
        await tester.tap(find.text('تطبيق الفلتر'));
        await tester.pumpAndSettle();

        // Modal closed, filter applied
        expect(find.text('تصفية السائقين'), findsNothing);
      },
    );

    testWidgets(
      'opens DriverSearchModal, searches, and selects location & driver',
      (tester) async {
        tester.view.physicalSize = const Size(800, 1600);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        await tester.pumpWidget(
          wrapWidget(const MerchantMapScreen(enableTileNetwork: false)),
        );
        await tester.pumpAndSettle();

        // Tap search field to open DriverSearchModal
        await tester.tap(find.text(AppStrings.searchDriversHint));
        await tester.pumpAndSettle();

        // Verify DriverSearchModal is displayed
        expect(find.text('البحث'), findsOneWidget);
        expect(find.textContaining('الكل'), findsWidgets);
        expect(find.textContaining('السائقون'), findsWidgets);
        expect(find.textContaining('المدن والمناطق'), findsWidgets);
        expect(find.textContaining('المحافظات'), findsWidgets);
        expect(find.text('عرض جميع النتائج على الخريطة'), findsOneWidget);

        // Tap 'عرض جميع النتائج على الخريطة'
        await tester.tap(find.text('عرض جميع النتائج على الخريطة'));
        await tester.pumpAndSettle();

        // Modal closed and map is displayed
        expect(find.text('البحث'), findsNothing);
      },
    );
  });

  group('MerchantOrdersScreen Tests', () {
    testWidgets('renders empty orders state without demo orders', (
      tester,
    ) async {
      bool createTapped = false;
      MerchantSimulationStore.instance.resetToInitialState();

      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(
        wrapWidget(
          MerchantOrdersScreen(onCreateOrder: () => createTapped = true),
        ),
      );
      await tester.pumpAndSettle();

      // Verify header and bottom nav bar contain 'طلباتي'
      expect(find.text('طلباتي'), findsNWidgets(2));

      // Verify status filter tabs
      expect(find.text('الكل'), findsOneWidget);
      expect(find.text('بانتظار سائق'), findsOneWidget);
      expect(find.text('مسند لسائق'), findsOneWidget);

      expect(find.text('مواد غذائية'), findsNothing);
      expect(find.text('لا توجد طلبات نقل مطابقة'), findsOneWidget);

      // Verify Create Order button
      final createBtn = find.text('إنشاء طلب نقل جديد');
      expect(createBtn, findsOneWidget);
      await tester.tap(createBtn);
      expect(createTapped, isTrue);
    });
  });

  group('MerchantTripTrackingScreen Tests', () {
    testWidgets('shows an empty state when no trip payload is provided', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(800, 1800);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(
        wrapWidget(
          const MerchantTripTrackingScreen(orderId: 'ORDER-WITHOUT-TRIP'),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('بيانات التتبع غير متاحة حالياً.'), findsOneWidget);
      expect(find.text('ORDER-WITHOUT-TRIP'), findsNothing);
      expect(find.text('كابتن أحمد صالح النجار'), findsNothing);
      expect(find.text('تشغيل المحاكاة الحية'), findsNothing);
    });
  });
}
