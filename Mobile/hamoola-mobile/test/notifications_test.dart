import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flutter_application/core/constants/app_strings.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/common/presentation/screens/notifications_screen.dart';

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
    'NotificationsScreen stays empty until notification data is available',
    (tester) async {
      tester.view.physicalSize = const Size(800, 1400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      bool backTapped = false;
      await tester.pumpWidget(
        wrapWidget(NotificationsScreen(onBack: () => backTapped = true)),
      );
      await tester.pump();

      // Verify title and empty state without seeded notifications.
      expect(find.text(AppStrings.notificationsTitle), findsOneWidget);
      expect(find.text(AppStrings.markAllAsReadBtn), findsNothing);
      expect(find.text(AppStrings.emptyNotificationsTitle), findsOneWidget);

      // Verify filter tabs
      expect(find.text(AppStrings.notifFilterBids), findsOneWidget);
      expect(find.text(AppStrings.notifFilterTracking), findsOneWidget);
      expect(find.text(AppStrings.notifFilterFinance), findsOneWidget);

      expect(find.text('عرض سعر جديد على الشحنة REQ-1024'), findsNothing);
      expect(find.text('الشاحنة وصلت إلى نقطة التحميل'), findsNothing);

      // Verify back action
      await tester.tap(find.byIcon(Icons.arrow_forward_ios_rounded));
      expect(backTapped, isTrue);
    },
  );

  testWidgets('NotificationsScreen filters notifications by category', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(800, 1400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() => tester.view.resetPhysicalSize());

    await tester.pumpWidget(wrapWidget(const NotificationsScreen()));
    await tester.pump();

    // Tap filter bids
    await tester.tap(find.text(AppStrings.notifFilterBids));
    await tester.pumpAndSettle();

    expect(find.text(AppStrings.emptyNotificationsTitle), findsOneWidget);
    expect(find.text('عرض سعر جديد على الشحنة REQ-1024'), findsNothing);
    expect(find.text('الشاحنة وصلت إلى نقطة التحميل'), findsNothing);
  });
}
