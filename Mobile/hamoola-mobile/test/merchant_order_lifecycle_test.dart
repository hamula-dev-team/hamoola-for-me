import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flutter_application/core/constants/app_strings.dart';
import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/merchant/domain/models/merchant_order.dart';
import 'package:flutter_application/features/merchant/domain/models/merchant_simulation_store.dart';
import 'package:flutter_application/features/merchant/domain/models/transport_order_draft.dart';
import 'package:flutter_application/features/merchant/presentation/screens/driver_profile_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/merchant_create_order_screen.dart';
import 'package:flutter_application/features/merchant/presentation/screens/select_driver_screen.dart';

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

  group('MerchantCreateOrderScreen Tests', () {
    testWidgets(
      'renders the order form with manual locations and no seeded route',
      (tester) async {
        bool backTapped = false;

        tester.view.physicalSize = const Size(800, 2400);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        await tester.pumpWidget(
          wrapWidget(
            MerchantCreateOrderScreen(onBack: () => backTapped = true),
          ),
        );
        await tester.pumpAndSettle();

        // Verify Header: strictly «إضافة طلب»
        expect(find.text(AppStrings.createOrderTitle), findsOneWidget);
        expect(find.text(AppStrings.createOrderSubtitle), findsOneWidget);

        // Verify 5 Cards
        expect(find.textContaining('1. مواقع النقل'), findsOneWidget);
        expect(find.textContaining('2. الحمولة المطلوب نقلها'), findsOneWidget);
        expect(find.textContaining('3. متطلبات النقل'), findsOneWidget);
        expect(
          find.textContaining('4. الميزانية المتوقعة (اختياري)'),
          findsOneWidget,
        );
        expect(
          find.textContaining('5. ملاحظات إضافية (اختياري)'),
          findsOneWidget,
        );

        expect(find.text('المسافة التقديرية'), findsNothing);
        expect(find.text('المدة التقديرية'), findsNothing);
        expect(find.text('عرض المسار الكامل'), findsNothing);
        expect(find.text('الخريطة'), findsNothing);
        expect(find.text('صنعاء'), findsNothing);
        expect(find.text('الرياض'), findsNothing);
        expect(find.text('اكتب اسم المدينة'), findsNWidgets(2));

        // Verify Bottom Buttons
        expect(find.text('حفظ الطلب'), findsOneWidget);
        expect(find.text('نشر الطلب'), findsOneWidget);

        // Verify Back action
        await tester.tap(find.byTooltip(AppStrings.back));
        expect(backTapped, isTrue);
      },
    );

    testWidgets('saves a draft without injecting default cities or coordinates', (
      tester,
    ) async {
      TransportOrderDraft? submittedDraft;

      tester.view.physicalSize = const Size(800, 2000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(
        wrapWidget(
          MerchantCreateOrderScreen(
            onSubmitOrder: (draft) => submittedDraft = draft,
          ),
        ),
      );
      await tester.pumpAndSettle();

      final initialDraftCount = MerchantSimulationStore.instance.orders
          .where((o) => o.status == MerchantOrderStatus.draft)
          .length;

      // Find and tap «حفظ الطلب»
      final saveDraftBtn = find.text('حفظ الطلب');
      expect(saveDraftBtn, findsOneWidget);
      await tester.ensureVisible(saveDraftBtn);
      await tester.tap(saveDraftBtn);
      await tester.pumpAndSettle();

      // Verify draft callback carries only the location data entered by the user.
      expect(submittedDraft, isNotNull);
      expect(submittedDraft!.originCity, isEmpty);
      expect(submittedDraft!.destCity, isEmpty);
      expect(submittedDraft!.originLatitude, isNull);
      expect(submittedDraft!.originLongitude, isNull);
      expect(submittedDraft!.destLatitude, isNull);
      expect(submittedDraft!.destLongitude, isNull);
      expect(submittedDraft!.cargo, isNull);

      // Verify draft exists in MerchantSimulationStore
      final newDraftCount = MerchantSimulationStore.instance.orders
          .where((o) => o.status == MerchantOrderStatus.draft)
          .length;
      expect(newDraftCount, equals(initialDraftCount + 1));

      // SnackBar should confirm draft saved
      expect(find.textContaining('تم حفظ مسودة الطلب بنجاح'), findsOneWidget);
    });

    testWidgets(
      'stores the approved vehicle type code and shows its Arabic label',
      (tester) async {
        TransportOrderDraft? submittedDraft;

        tester.view.physicalSize = const Size(800, 2000);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        await tester.pumpWidget(
          wrapWidget(
            MerchantCreateOrderScreen(
              onSubmitOrder: (draft) => submittedDraft = draft,
            ),
          ),
        );
        await tester.pumpAndSettle();

        final vehicleDropdown = find.byType(DropdownButton<String>);
        expect(find.text('شاحنة ثقيلة'), findsOneWidget);
        await tester.ensureVisible(vehicleDropdown);
        await tester.tap(vehicleDropdown);
        await tester.pumpAndSettle();
        await tester.tap(find.text('جرار مع مقطورة').last);
        await tester.pumpAndSettle();

        final saveDraftButton = find.text('حفظ الطلب');
        await tester.ensureVisible(saveDraftButton);
        await tester.tap(saveDraftButton);
        await tester.pumpAndSettle();

        expect(submittedDraft?.vehicleType, 'TractorWithTrailer');
        expect(
          TransportOrderDraft.vehicleTypeLabelFor(submittedDraft!.vehicleType),
          'جرار مع مقطورة',
        );
        expect(
          MerchantSimulationStore.instance.orders.last.vehicleType,
          'TractorWithTrailer',
        );
      },
    );

    testWidgets('does not publish an incomplete order', (tester) async {
      tester.view.physicalSize = const Size(800, 2000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(wrapWidget(const MerchantCreateOrderScreen()));
      await tester.pumpAndSettle();

      // Tap «نشر الطلب»
      final publishBtn = find.text('نشر الطلب');
      await tester.ensureVisible(publishBtn);
      await tester.tap(publishBtn);
      await tester.pumpAndSettle();

      expect(find.text('نشر طلب النقل'), findsNothing);
      expect(find.textContaining('يرجى اختيار الحمولة'), findsOneWidget);
    });

    testWidgets(
      'validates min budget cannot exceed max budget and displays inline error',
      (tester) async {
        tester.view.physicalSize = const Size(800, 2000);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(() => tester.view.resetPhysicalSize());

        await tester.pumpWidget(wrapWidget(const MerchantCreateOrderScreen()));
        await tester.pumpAndSettle();

        // Enter min budget > max budget
        final textFields = find.byType(TextField);
        // First four fields are the two manual city/address pairs, then date and budget.
        await tester.enterText(textFields.at(5), '5000');
        await tester.enterText(textFields.at(6), '2000');
        await tester.pumpAndSettle();

        // Tap «نشر الطلب»
        final publishBtn = find.text('نشر الطلب');
        await tester.ensureVisible(publishBtn);
        await tester.tap(publishBtn);
        await tester.pumpAndSettle();

        // Verify inline error message is shown
        expect(
          find.textContaining(
            'الحد الأدنى للميزانية لا يمكن أن يتجاوز الحد الأعلى',
          ),
          findsWidgets,
        );

        // Publish Target Modal must NOT open
        expect(find.text('نشر طلب النقل'), findsNothing);
      },
    );

    testWidgets('accepts manual city and address without adding coordinates', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(800, 1600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(wrapWidget(const MerchantCreateOrderScreen()));
      await tester.pumpAndSettle();

      final fields = find.byType(TextField);
      expect(fields, findsAtLeastNWidgets(4));
      await tester.enterText(fields.at(0), 'صنعاء');
      await tester.enterText(fields.at(1), 'شارع الستين');
      await tester.enterText(fields.at(2), 'عدن');
      await tester.enterText(fields.at(3), 'خور مكسر');

      final saveDraftBtn = find.text('حفظ الطلب');
      await tester.ensureVisible(saveDraftBtn);
      await tester.tap(saveDraftBtn);
      await tester.pumpAndSettle();

      expect(find.text('الخريطة'), findsNothing);
    });
  });

  group('SelectDriverScreen Tests', () {
    testWidgets('shows no drivers until real driver data is available', (
      tester,
    ) async {
      bool backTapped = false;

      tester.view.physicalSize = const Size(800, 1600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(
        wrapWidget(SelectDriverScreen(onBack: () => backTapped = true)),
      );
      await tester.pumpAndSettle();

      // Verify Header and Search Field
      expect(find.text('اختيار سائق محدد'), findsOneWidget);
      expect(find.byType(TextField), findsOneWidget);

      // No prototype driver profiles are shown.
      expect(find.text('أحمد القحطاني'), findsNothing);
      expect(find.text('محمد العتيبي'), findsNothing);
      expect(find.text('خالد الشهري'), findsNothing);
      expect(find.text('سالم الدوسري'), findsNothing);
      expect(find.text('لا يوجد سائقين مطابقين للبحث'), findsOneWidget);

      // Test Back button
      await tester.tap(find.byTooltip(AppStrings.back));
      expect(backTapped, isTrue);
    });

    testWidgets('toggles list and map views without seeded driver markers', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(800, 1600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(wrapWidget(const SelectDriverScreen()));
      await tester.pumpAndSettle();

      // Switch to Map View via button
      final mapToggle = find.text('الخريطة');
      await tester.tap(mapToggle);
      await tester.pumpAndSettle();

      // Verify map mode with "عرض في القائمة" button
      expect(find.text('عرض في القائمة'), findsOneWidget);

      // Switch back to list view
      await tester.tap(find.text('عرض في القائمة'));
      await tester.pumpAndSettle();

      expect(find.text('أحمد القحطاني'), findsNothing);
      expect(find.text('لا يوجد سائقين مطابقين للبحث'), findsOneWidget);
    });
  });

  group('DriverProfileScreen Tests', () {
    testWidgets('shows an empty driver profile when no payload exists', (
      tester,
    ) async {
      bool backTapped = false;

      tester.view.physicalSize = const Size(800, 1600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(
        wrapWidget(DriverProfileScreen(onBack: () => backTapped = true)),
      );
      await tester.pumpAndSettle();

      expect(find.text('لا تتوفر بيانات السائق حالياً'), findsOneWidget);
      expect(find.text('أحمد عبدالله'), findsNothing);

      // Tap Back Button
      await tester.tap(find.byTooltip(AppStrings.back));
      expect(backTapped, isTrue);
    });

    testWidgets('renders the empty profile on narrow mobile without overflow', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(360, 780);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(() => tester.view.resetPhysicalSize());

      await tester.pumpWidget(wrapWidget(const DriverProfileScreen()));
      await tester.pumpAndSettle();

      expect(tester.takeException(), isNull);
      expect(find.text('لا تتوفر بيانات السائق حالياً'), findsOneWidget);
    });
  });
}
