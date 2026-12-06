import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application/features/driver/domain/models/driver_simulation_store.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_home_screen.dart';

void main() {
  setUp(() => DriverSimulationStore.instance.resetToInitialState());

  Widget createDriverApp({
    VoidCallback? onNotifications,
    VoidCallback? onSwitchToMerchant,
    VoidCallback? onWallet,
    VoidCallback? onSupport,
    VoidCallback? onLogout,
    ValueChanged<String>? onTripDetails,
    VoidCallback? onVerifyLicense,
  }) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Directionality(
        textDirection: TextDirection.rtl,
        child: DriverHomeScreen(
          onNotifications: onNotifications,
          onSwitchToMerchant: onSwitchToMerchant,
          onWallet: onWallet,
          onSupport: onSupport,
          onLogout: onLogout,
          onTripDetails: onTripDetails,
          onVerifyLicense: onVerifyLicense,
        ),
      ),
    );
  }

  group('Driver Home Screen Tests', () {
    testWidgets('renders operational sections with clean empty data', (
      tester,
    ) async {
      await tester.binding.setSurfaceSize(const Size(430, 932));

      await tester.pumpWidget(createDriverApp());
      await tester.pumpAndSettle();

      // Header has no seeded name, badge, or avatar.
      expect(find.text('حمولة'), findsOneWidget);
      expect(find.text('أهلاً'), findsOneWidget);
      expect(find.text('سائق في منصة حمولة'), findsOneWidget);
      expect(find.text('أحمد'), findsNothing);
      expect(find.text('3'), findsNothing);

      // Availability defaults to offline until a driver profile is loaded.
      expect(find.text('غير متاح'), findsOneWidget);
      expect(find.byType(Switch), findsOneWidget);

      expect(find.text('رحلة جارية الآن'), findsNothing);
      expect(find.text('TRP-4091'), findsNothing);
      expect(find.text('فرص نقل جديدة بانتظارك'), findsNothing);

      // 5. 3 Statistics Cards
      expect(find.text('الطلبات المتاحة'), findsWidgets);
      expect(find.text('الطلبات النشطة'), findsOneWidget);
      expect(find.text('الرحلات المكتملة'), findsOneWidget);

      // 6. Quick Services (4 items)
      expect(find.text('رحلاتي'), findsOneWidget);
      expect(find.text('خريطة الحمولات'), findsOneWidget);
      expect(find.text('محفظتي'), findsWidgets);
      expect(find.text('أرباحي'), findsOneWidget);

      // 7. Available Orders Section & Filter Chips
      expect(find.text('الطلبات المتاحة لك'), findsOneWidget);
      expect(find.text('لا توجد طلبات مناسبة حاليًا'), findsOneWidget);
      expect(find.text('عرض التفاصيل'), findsNothing);
      expect(find.text('الكل'), findsOneWidget);
      expect(find.text('العامة'), findsOneWidget);
      expect(find.text('الخاصة'), findsOneWidget);

      // 8. Bottom Navigation Bar items
      expect(find.text('الرئيسية'), findsOneWidget);
      expect(find.text('الخريطة'), findsOneWidget);
      expect(find.text('طلباتي'), findsOneWidget);
      expect(find.text('حسابي'), findsOneWidget);
    });

    testWidgets('availability cannot be enabled without a vehicle', (
      tester,
    ) async {
      await tester.binding.setSurfaceSize(const Size(430, 932));

      await tester.pumpWidget(createDriverApp());
      await tester.pumpAndSettle();

      final switchFinder = find.byType(Switch);
      expect(switchFinder, findsOneWidget);

      // Toggle attempts to go online without a registered vehicle.
      await tester.tap(switchFinder);
      await tester.pumpAndSettle();

      expect(
        find.text('إضافة مركبة مطلوبة لتفعيل وضع الاستعداد'),
        findsOneWidget,
      );
      expect(tester.widget<Switch>(switchFinder).value, isFalse);
    });

    testWidgets(
      'Quick Actions (+) opens dark navy quadrant card with 4 specific actions and (x) button',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(430, 932));

        await tester.pumpWidget(createDriverApp());
        await tester.pumpAndSettle();

        // Find center (+) button in bottom navigation
        final plusBtn = find.byIcon(Icons.add_rounded);
        expect(plusBtn, findsOneWidget);

        // Tap (+) to open Quick Actions modal
        await tester.tap(plusBtn);
        await tester.pumpAndSettle();

        // The icon should now be transformed to (x)
        expect(find.byIcon(Icons.close_rounded), findsOneWidget);

        // 4 Quadrant actions are visible
        expect(find.text('تحديث الحالة'), findsOneWidget);
        expect(find.text('الطلبات المتاحة'), findsWidgets);
        expect(find.text('طلب مساعدة'), findsOneWidget);
        expect(find.text('الإبلاغ عن مشكلة'), findsOneWidget);

        // Tap (x) to close the modal
        final closeBtn = find.byIcon(Icons.close_rounded);
        await tester.tap(closeBtn);
        await tester.pumpAndSettle();

        // Quick actions closed, icon restored to (+)
        expect(find.byIcon(Icons.add_rounded), findsOneWidget);
        expect(find.byIcon(Icons.close_rounded), findsNothing);
      },
    );

    testWidgets('Quick Actions quadrant options open interactive dialogs', (
      tester,
    ) async {
      await tester.binding.setSurfaceSize(const Size(430, 932));

      await tester.pumpWidget(createDriverApp());
      await tester.pumpAndSettle();

      // 1. Open (+) and tap "الإبلاغ عن مشكلة"
      await tester.tap(find.byIcon(Icons.add_rounded));
      await tester.pumpAndSettle();

      final reportIssueOption = find.text('الإبلاغ عن مشكلة');
      expect(reportIssueOption, findsOneWidget);
      await tester.tap(reportIssueOption);
      await tester.pumpAndSettle();

      // Dialog for reporting an issue is displayed
      expect(find.text('نوع المشكلة'), findsOneWidget);
      expect(find.text('إرسال البلاغ'), findsOneWidget);

      // Close dialog
      await tester.tap(find.text('إلغاء'));
      await tester.pumpAndSettle();

      // 2. Open (+) and tap "طلب مساعدة"
      await tester.tap(find.byIcon(Icons.add_rounded));
      await tester.pumpAndSettle();

      final requestHelpOption = find.text('طلب مساعدة');
      expect(requestHelpOption, findsOneWidget);
      await tester.tap(requestHelpOption);
      await tester.pumpAndSettle();

      // Dialog for help request is displayed
      expect(find.text('مركز المساعدة والدعم'), findsOneWidget);
      expect(find.text('الأسئلة الشائعة للسائقين'), findsOneWidget);

      // Close modal
      await tester.tap(find.text('الأسئلة الشائعة للسائقين'));
      await tester.pumpAndSettle();

      // 3. Open (+) and tap "تحديث الحالة"
      await tester.tap(find.byIcon(Icons.add_rounded));
      await tester.pumpAndSettle();

      final updateStatusOption = find.text('تحديث الحالة');
      expect(updateStatusOption, findsOneWidget);
      await tester.tap(updateStatusOption);
      await tester.pumpAndSettle();

      // Dialog for status update is displayed
      expect(find.text('تحديث حالة التوفر'), findsOneWidget);
      expect(find.text('متاح الآن لاستقبال الطلبات'), findsOneWidget);
      expect(find.text('غير متاح حالياً (استراحة)'), findsOneWidget);

      // Confirm and close modal
      await tester.tap(find.text('تأكيد وحفظ الحالة'));
      await tester.pumpAndSettle();
      await tester.pumpAndSettle();
    });

    testWidgets('does not render a seeded marketplace hero banner', (
      tester,
    ) async {
      await tester.binding.setSurfaceSize(const Size(430, 932));

      await tester.pumpWidget(createDriverApp());
      await tester.pumpAndSettle();

      expect(find.text('عرض الطلبات'), findsNothing);
      expect(find.text('الطلبات المتاحة لك'), findsOneWidget);
    });
  });
}
