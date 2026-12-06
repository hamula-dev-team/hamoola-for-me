import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application/features/driver/domain/models/driver_simulation_store.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_home_screen.dart';

void main() {
  setUp(() => DriverSimulationStore.instance.resetToInitialState());

  Widget createTestWidget({
    VoidCallback? onNotifications,
    VoidCallback? onSwitchToMerchant,
    VoidCallback? onWallet,
    VoidCallback? onSupport,
    VoidCallback? onLogout,
    ValueChanged<String>? onTripDetails,
  }) {
    return MaterialApp(
      home: Directionality(
        textDirection: TextDirection.rtl,
        child: DriverHomeScreen(
          onNotifications: onNotifications,
          onSwitchToMerchant: onSwitchToMerchant,
          onWallet: onWallet,
          onSupport: onSupport,
          onLogout: onLogout,
          onTripDetails: onTripDetails,
        ),
      ),
    );
  }

  group('DriverHomeScreen Tests', () {
    testWidgets(
      'renders driver home with no seeded identity, trip, or orders',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(430, 932));

        await tester.pumpWidget(createTestWidget());
        await tester.pumpAndSettle();

        expect(find.text('أهلاً'), findsOneWidget);
        expect(find.textContaining('عبد الله'), findsNothing);
        expect(find.textContaining('مرسيدس'), findsNothing);

        // Status Bar
        expect(
          find.textContaining('غير متاح لاستقبال الطلبات'),
          findsOneWidget,
        );
        expect(find.byType(Switch), findsOneWidget);

        expect(find.text('رحلة جارية الآن'), findsNothing);
        expect(find.textContaining('TRP-4091'), findsNothing);
        expect(find.text('85,000 ر.ي'), findsNothing);

        // Marketplace Section
        expect(find.text('سوق الحمولات المتاحة'), findsOneWidget);
        expect(find.text('الكل'), findsOneWidget);
        expect(find.text('مطابق لشاحنتي'), findsOneWidget);
        expect(find.widgetWithText(ChoiceChip, 'تحميل فوري'), findsOneWidget);

        expect(find.text('لا توجد طلبات مناسبة حاليًا'), findsOneWidget);
        expect(find.text('تقديم عرض سعر'), findsNothing);
      },
    );

    testWidgets('requires registered vehicle before enabling availability', (
      tester,
    ) async {
      await tester.binding.setSurfaceSize(const Size(430, 932));

      await tester.pumpWidget(createTestWidget());
      await tester.pumpAndSettle();

      final switchFinder = find.byType(Switch);
      expect(switchFinder, findsOneWidget);

      // The driver has no vehicle data, so the switch cannot enable availability.
      await tester.tap(switchFinder);
      await tester.pumpAndSettle();

      expect(
        find.text('إضافة مركبة مطلوبة لتفعيل وضع الاستعداد'),
        findsOneWidget,
      );
      expect(tester.widget<Switch>(switchFinder).value, isFalse);
    });

    testWidgets('filters cargo marketplace by criteria chips', (tester) async {
      await tester.binding.setSurfaceSize(const Size(430, 932));

      await tester.pumpWidget(createTestWidget());
      await tester.pumpAndSettle();

      // Tap 'تحميل فوري'
      final urgentFilter = find.widgetWithText(ChoiceChip, 'تحميل فوري');
      expect(urgentFilter, findsOneWidget);
      await tester.ensureVisible(urgentFilter);
      await tester.pumpAndSettle();
      await tester.tap(urgentFilter);
      await tester.pumpAndSettle();

      expect(find.text('تحميل فوري اليوم'), findsNothing);

      // Tap 'مطابق لشاحنتي'
      final matchFilter = find.widgetWithText(ChoiceChip, 'مطابق لشاحنتي');
      expect(matchFilter, findsOneWidget);
      await tester.ensureVisible(matchFilter);
      await tester.pumpAndSettle();
      await tester.tap(matchFilter);
      await tester.pumpAndSettle();

      expect(find.textContaining('براد'), findsNothing);
      expect(find.text('لا توجد طلبات مناسبة حاليًا'), findsOneWidget);
    });

    testWidgets('does not offer bidding without a real cargo opportunity', (
      tester,
    ) async {
      await tester.binding.setSurfaceSize(const Size(430, 932));

      await tester.pumpWidget(createTestWidget());
      await tester.pumpAndSettle();

      expect(find.text('تقديم عرض سعر'), findsNothing);
      expect(find.text('لا توجد طلبات مناسبة حاليًا'), findsOneWidget);
    });

    testWidgets('opens drawer and triggers onSwitchToMerchant callback', (
      tester,
    ) async {
      await tester.binding.setSurfaceSize(const Size(430, 932));

      bool switchedToMerchant = false;

      await tester.pumpWidget(
        createTestWidget(onSwitchToMerchant: () => switchedToMerchant = true),
      );
      await tester.pumpAndSettle();

      // Open drawer using menu icon
      final menuBtn = find.byTooltip('القائمة الرئيسية');
      expect(menuBtn, findsOneWidget);
      await tester.tap(menuBtn);
      await tester.pumpAndSettle();

      // Drawer should be open
      expect(find.text('التبديل إلى واجهة التاجر'), findsOneWidget);

      // Tap switch to merchant
      await tester.tap(find.text('التبديل إلى واجهة التاجر'));
      await tester.pumpAndSettle();

      expect(switchedToMerchant, isTrue);
    });
  });
}
