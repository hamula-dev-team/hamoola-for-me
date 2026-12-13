import 'dart:typed_data';

import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/data/local_shipments_repository.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';
import 'package:shipper_app/features/shipments/presentation/screens/create_shipment_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/my_shipments_screen.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';
import 'package:shipper_app/main.dart';

class _InMemoryTileProvider extends TileProvider {
  _InMemoryTileProvider();

  static final Uint8List _transparentPng = Uint8List.fromList(<int>[
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D,
    0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, 0x89, 0x00, 0x00, 0x00,
    0x0A, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
    0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00, 0x00, 0x00, 0x00, 0x49,
    0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82,
  ]);

  @override
  ImageProvider getImage(TileCoordinates coordinates, TileLayer options) {
    return MemoryImage(_transparentPng);
  }
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  testWidgets(
      'HomeShellScreen keeps original 4 tabs and renders MyShipmentsScreen on Tab 2',
      (WidgetTester tester) async {
    await tester.pumpWidget(const ShipperApp(initialLocation: '/home'));
    await tester.pumpAndSettle();

    expect(find.text('الرئيسية'), findsOneWidget);
    expect(find.text('شحناتي'), findsOneWidget);
    expect(find.text('المحفظة'), findsOneWidget);
    expect(find.text('حسابي'), findsOneWidget);

    await tester.tap(find.text('شحناتي'));
    await tester.pumpAndSettle();

    expect(find.byType(MyShipmentsScreen), findsOneWidget);
    expect(find.text('مسودات الشحنات'), findsOneWidget);
    expect(find.text('+ طلب شحنة'), findsOneWidget);
    expect(find.text('شحنة #408'), findsOneWidget);

    // Verify unverified user can open CreateShipmentScreen directly with no blocking dialog
    await tester.tap(find.text('+ طلب شحنة'));
    await tester.pumpAndSettle();

    expect(find.byType(CreateShipmentScreen), findsOneWidget);
    expect(find.text('طلب شحنة جديدة'), findsOneWidget);

    // Save partial/empty draft via top AppBar [حفظ كمسودة]
    await tester.tap(find.text('حفظ كمسودة'));
    await tester.pumpAndSettle();
    expect(find.text('تم حفظ المسودة بنجاح'), findsOneWidget);
  });

  testWidgets(
      'Drafts Portal opens ShipmentDraftsScreen and resumes a local draft',
      (WidgetTester tester) async {
    await tester.pumpWidget(const ShipperApp(initialLocation: '/home'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('شحناتي'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('مسودات الشحنات'));
    await tester.pumpAndSettle();

    expect(find.text('محفوظة على الجهاز فقط'), findsAtLeastNWidgets(1));
    expect(find.text('المسودات الرسمية'), findsOneWidget);

    await tester.tap(find.text('استكمال المسودة').first);
    await tester.pumpAndSettle();

    expect(find.byType(CreateShipmentScreen), findsOneWidget);
  });

  testWidgets(
      'Zero RenderFlex overflow on all 4 steps of CreateShipmentScreen across viewports',
      (WidgetTester tester) async {
    const viewports = <Size>[
      Size(320, 568),
      Size(375, 812),
      Size(412, 915),
    ];

    final session = ShipperSessionController();
    final prefs = await SharedPreferences.getInstance();
    final repo = LocalShipmentsRepository(preferences: prefs);

    for (final size in viewports) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;

      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('ar'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          theme: ShipperTheme.light(),
          home: CreateShipmentScreen(
            sessionController: session,
            repository: repo,
            tileProvider: _InMemoryTileProvider(),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull, reason: 'Step 1 at $size');

      for (final (tab, expectedLabel) in [
        ('2. المواقع', 'موقع التحميل (البداية)'),
        ('3. التشغيل', 'مواصفات الشاحنة المطلوبة'),
        ('4. المرفقات', 'صور البضاعة - مطلوب'),
      ]) {
        final tabFinder = find.text(tab);
        await tester.ensureVisible(tabFinder);
        await tester.tap(tabFinder);
        await tester.pumpAndSettle();
        expect(find.text(expectedLabel), findsOneWidget);
        expect(tester.takeException(), isNull, reason: '$tab at $size');
      }
    }

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
  });

  testWidgets(
      'CreateShipmentScreen supports free 4-step navigation, conditional truck filtering, and non-blocking verification banner',
      (WidgetTester tester) async {
    final session = ShipperSessionController();
    final prefs = await SharedPreferences.getInstance();
    final repo = LocalShipmentsRepository(preferences: prefs);

    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        theme: ShipperTheme.light(),
        home: CreateShipmentScreen(
          sessionController: session,
          repository: repo,
          tileProvider: _InMemoryTileProvider(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    // Jump freely from Step 1 to Step 4
    await tester.tap(find.text('4. المرفقات'));
    await tester.pumpAndSettle();
    expect(
      find.text('النشر في السوق يتطلب إكمال توثيق الحساب'),
      findsOneWidget,
    );
    expect(find.text('توثيق الآن'), findsOneWidget);

    // Jump freely to Step 3 and verify progressive truck filtering
    await tester.tap(find.text('3. التشغيل'));
    await tester.pumpAndSettle();
    expect(find.text('نوع المقطورة / الهيكل'), findsOneWidget);

    // Jump freely to Step 2 (interactive map + stops)
    await tester.tap(find.text('2. المواقع'));
    await tester.pumpAndSettle();
    expect(find.byType(FlutterMap), findsOneWidget);
    expect(find.text('موقع التحميل (البداية)'), findsOneWidget);
    expect(find.text('موقع التفريغ (الوصول)'), findsOneWidget);
  });

  test(
      'CreateShipmentController enforces conditional truck/body rules and sequential single-error validation',
      () async {
    final prefs = await SharedPreferences.getInstance();
    final repo = LocalShipmentsRepository(preferences: prefs);
    final controller = CreateShipmentController(repository: repo);
    await controller.initialize();

    // Conditional filtering checks
    controller.setTruckType(TruckTypeOption.tractorTrailer);
    expect(
      ShipmentDraft.showsTrailerDropdown(controller.draft.truckType),
      isTrue,
    );
    expect(
      ShipmentDraft.allowedBodiesForTruck(TruckTypeOption.tractorTrailer),
      contains(TrailerOrBodyOption.flatbed136),
    );

    controller.setTruckType(TruckTypeOption.dyna);
    expect(
      ShipmentDraft.showsTrailerDropdown(controller.draft.truckType),
      isFalse,
    );
    expect(
      ShipmentDraft.showsMatchingBodyDropdown(controller.draft.truckType),
      isTrue,
    );
    expect(
      ShipmentDraft.allowedBodiesForTruck(TruckTypeOption.dyna),
      contains(TrailerOrBodyOption.closedBox),
    );

    controller.setTruckType(TruckTypeOption.other);
    expect(
      ShipmentDraft.showsCustomVehicleInput(controller.draft.truckType),
      isTrue,
    );

    // Sequential validation check: missing description/items surfaces ONLY cargoDetails error
    expect(controller.activeErrorField, isNull);
    final valid = await controller.validateAndSaveForReview();
    expect(valid, isFalse);
    expect(
      controller.activeErrorField,
      CreateShipmentValidationField.cargoDetails,
    );
    expect(controller.currentStep, CreateShipmentStep.cargo);

    // Dismiss error immediately on field focus/clearing
    controller.clearErrorIfField(CreateShipmentValidationField.cargoDetails);
    expect(controller.activeErrorField, isNull);

    controller.dispose();
  });

  testWidgets(
      'Zero RenderFlex overflow on MyShipmentsScreen across viewports',
      (WidgetTester tester) async {
    const viewports = <Size>[
      Size(320, 568),
      Size(375, 812),
      Size(412, 915),
    ];

    final session = ShipperSessionController();
    final prefs = await SharedPreferences.getInstance();
    final repo = LocalShipmentsRepository(preferences: prefs);

    for (final size in viewports) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;

      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('ar'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          theme: ShipperTheme.light(),
          home: Scaffold(
            body: MyShipmentsScreen(
              sessionController: session,
              repository: repo,
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(
        tester.takeException(),
        isNull,
        reason: 'Overflow on MyShipmentsScreen at $size',
      );
    }

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
  });
}
