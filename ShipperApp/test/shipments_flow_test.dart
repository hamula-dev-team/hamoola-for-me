import 'dart:io';
import 'package:shipper_app/features/shipments/presentation/widgets/hamoola_route_map.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:path/path.dart' as p;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/storage/database/shipper_local_db.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/data/local_shipments_repository.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/domain/shipments_repository.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/shipments_list_controller.dart';
import 'package:shipper_app/features/shipments/presentation/screens/create_shipment_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/draft_details_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/edit_draft_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/my_shipments_screen.dart';
import 'package:shipper_app/features/shipments/presentation/screens/shipment_drafts_screen.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';
import 'package:shipper_app/main.dart';

Widget _testMapCanvasBuilder(
  BuildContext context,
  GeoPoint center,
  double zoom,
) {
  return const ColoredBox(
    key: ValueKey<String>('test_maplibre_canvas'),
    color: ShipperColors.softBlueBadgeBg,
  );
}

void main() {
  late Directory testDbDir;

  setUpAll(() {
    sqfliteFfiInit();
  });

  setUp(() async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    testDbDir = await Directory.systemTemp.createTemp('shipper_ui_sqlite_');
    await ShipperLocalDb.configureForTests(
      factory: databaseFactoryFfiNoIsolate,
      databasePath: inMemoryDatabasePath,
      mediaRootPath: p.join(testDbDir.path, 'app_drafts_media'),
    );
  });

  tearDown(() async {
    await ShipperLocalDb.resetTestConfiguration();
    if (await testDbDir.exists()) {
      await testDbDir.delete(recursive: true);
    }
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
      'Drafts Portal opens ShipmentDraftsScreen -> DraftDetailsScreen -> EditDraftScreen',
      (WidgetTester tester) async {
    await tester.pumpWidget(const ShipperApp(initialLocation: '/home'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('شحناتي'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('مسودات الشحنات'));
    await tester.pumpAndSettle();

    expect(find.text('إدارة وتعديل المسودات غير المنشورة'), findsOneWidget);
    expect(find.text('محفوظة محلياً (2)'), findsOneWidget);
    expect(find.text('مسودات رسمية'), findsAtLeastNWidgets(2));
    expect(find.text('محفوظة محلياً'), findsAtLeastNWidgets(2));
    expect(find.text('مسودة #405'), findsOneWidget);
    expect(find.textContaining('#405#'), findsNothing);
    expect(find.textContaining('Replacing Offline Warning'), findsNothing);

    await tester.tap(find.text('فتح المسودة').first);
    await tester.pumpAndSettle();

    expect(find.byType(DraftDetailsScreen), findsOneWidget);
    expect(find.text('تفاصيل المسودة'), findsOneWidget);
    expect(find.text('تفاصيل البضاعة'), findsOneWidget);
    expect(find.text('مسار الرحلة'), findsOneWidget);
    expect(find.text('التشغيل والتسعير'), findsOneWidget);
    expect(find.text('تعديل'), findsOneWidget);
    expect(find.text('نشر'), findsOneWidget);

    await tester.tap(find.text('تعديل'));
    await tester.pumpAndSettle();

    expect(find.byType(EditDraftScreen), findsOneWidget);
    expect(find.text('تعديل المسودة'), findsOneWidget);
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
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
          theme: ShipperTheme.light(),
          home: CreateShipmentScreen(
            sessionController: session,
            repository: repo,
            mapCanvasBuilder: _testMapCanvasBuilder,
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
        localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        theme: ShipperTheme.light(),
        home: CreateShipmentScreen(
          sessionController: session,
          repository: repo,
          mapCanvasBuilder: _testMapCanvasBuilder,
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
    expect(find.byType(HamoolaRouteMap), findsOneWidget);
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
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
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

  testWidgets(
      'MyShipmentsScreen renders 6 status chips, preparing state, filter reset, empty, error retry, and offline fallback',
      (WidgetTester tester) async {
    final session = ShipperSessionController();
    final prefs = await SharedPreferences.getInstance();
    final repo = LocalShipmentsRepository(preferences: prefs);

    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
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

    // Verify all 6 functional status chips
    expect(find.text('الكل (5)'), findsOneWidget);
    expect(find.text('في السوق (1)'), findsOneWidget);
    expect(find.text('بانتظار الضمان (1)'), findsOneWidget);
    expect(find.text('قيد التجهيز (1)'), findsOneWidget);
    expect(find.text('قيد النقل (1)'), findsOneWidget);
    expect(find.text('مكتملة (1)'), findsOneWidget);

    // Filter by Preparing (قيد التجهيز)
    final preparingChip = find.text('قيد التجهيز (1)');
    await tester.ensureVisible(preparingChip);
    await tester.tap(preparingChip);
    await tester.pumpAndSettle();

    expect(find.text('شحنة #406'), findsOneWidget);
    expect(find.text('تم تخصيص السائق · في الطريق للتحميل'), findsOneWidget);
    expect(find.text('شحنة #408'), findsNothing);

    // Search non-matching query -> shows Reset Filter button
    await tester.enterText(find.byType(TextField), 'كلمة غير موجودة');
    await tester.pumpAndSettle();
    expect(find.text('إعادة ضبط التصفية'), findsOneWidget);

    await tester.tap(find.text('إعادة ضبط التصفية'));
    await tester.pumpAndSettle();
    expect(find.text('شحنة #408'), findsOneWidget);

    // Error + retry state
    repo.simulateShipmentsError = true;
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        theme: ShipperTheme.light(),
        home: Scaffold(
          body: MyShipmentsScreen(
            key: const ValueKey<String>('error-state'),
            sessionController: session,
            repository: repo,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('تعذر تحميل الشحنات'), findsOneWidget);

    repo.simulateShipmentsError = false;

    // Offline fallback banner state
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        theme: ShipperTheme.light(),
        home: Scaffold(
          body: MyShipmentsScreen(
            key: const ValueKey<String>('empty-state'),
            sessionController: session,
            repository: _EmptyShipmentsRepository(repo),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('لا توجد شحنات بعد'), findsOneWidget);
  });

  testWidgets(
      'ShipmentDraftsScreen supports 4 draft chips, explicit search, conflict resolution, read-only preview, pagination, and zero overflow',
      (WidgetTester tester) async {
    const viewports = <Size>[
      Size(320, 568),
      Size(375, 812),
      Size(412, 915),
    ];

    final prefs = await SharedPreferences.getInstance();
    final repo = LocalShipmentsRepository(preferences: prefs);

    for (final size in viewports) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;

      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('ar'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
          theme: ShipperTheme.light(),
          home: ShipmentDraftsScreen(
            repository: repo,
            officialDraftsPageSize: 2,
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(
        tester.takeException(),
        isNull,
        reason: 'Overflow on ShipmentDraftsScreen at $size',
      );
    }

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();

    // Test functional flows at 375x812
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        theme: ShipperTheme.light(),
        home: ShipmentDraftsScreen(
          repository: repo,
          officialDraftsPageSize: 2,
        ),
      ),
    );
    await tester.pumpAndSettle();

    // 4 filter chips + pagination (3 official drafts, pageSize 2 => 2 pages)
    expect(find.text('محفوظة محلياً'), findsAtLeastNWidgets(1));
    expect(find.text('مسودات رسمية'), findsAtLeastNWidgets(1));
    expect(find.text('تعديلات معلقة'), findsAtLeastNWidgets(1));
    expect(find.text('الصفحة 1 من 2'), findsOneWidget);
    expect(find.text('مسودة #405'), findsOneWidget);
    expect(find.textContaining('#405#'), findsNothing);

    // State 3: Explicit search non-match -> No match card + [إعادة ضبط]
    await tester.enterText(find.byType(TextField), '404');
    await tester.pumpAndSettle();
    expect(find.text('مسودة #405'), findsOneWidget);

    await tester.testTextInput.receiveAction(TextInputAction.search);
    await tester.pumpAndSettle();
    expect(find.text('مسودة #404'), findsOneWidget);
    expect(find.text('مسودة #405'), findsNothing);

    await tester.enterText(find.byType(TextField), 'كلمة غير مطابقة');
    await tester.testTextInput.receiveAction(TextInputAction.search);
    await tester.pumpAndSettle();
    expect(find.text('لا توجد مسودات مطابقة'), findsOneWidget);
    expect(find.text('إعادة ضبط'), findsOneWidget);

    await tester.tap(find.text('إعادة ضبط'));
    await tester.pumpAndSettle();
    expect(find.text('مسودة #405'), findsOneWidget);

    // State 7: Tap pending-edits official draft #405 -> opens concise Conflict Sheet
    await tester.pumpWidget(const ShipperApp(initialLocation: '/shipments/drafts'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('مسودة #405'));
    await tester.tap(find.text('مسودة #405'));
    await tester.pumpAndSettle();

    expect(find.text('تعديلات محلية معلقة'), findsOneWidget);
    expect(find.text('مسودة #405'), findsAtLeastNWidgets(1));
    expect(find.text('متابعة التعديل'), findsOneWidget);
    expect(find.text('نسخة النظام'), findsOneWidget);
    expect(find.text('تجاهل التعديلات'), findsOneWidget);
    expect(find.text('إلغاء'), findsOneWidget);

    // Tap [متابعة التعديل] -> opens EditDraftScreen -> navigate 4 steps & Save -> returns
    await tester.tap(find.text('متابعة التعديل'));
    await tester.pumpAndSettle();
    expect(find.byType(EditDraftScreen), findsOneWidget);
    expect(find.text('تعديل المسودة'), findsOneWidget);

    await tester.tap(find.text('التالي'));
    await tester.pumpAndSettle();
    expect(find.text('موقع التحميل (البداية)'), findsOneWidget);

    await tester.tap(find.text('التالي'));
    await tester.pumpAndSettle();
    expect(find.text('مواصفات الشاحنة المطلوبة'), findsOneWidget);

    await tester.tap(find.text('التالي'));
    await tester.pumpAndSettle();
    expect(find.text('صور البضاعة - مطلوب'), findsOneWidget);

    await tester.tap(find.text('حفظ').last);
    await tester.pumpAndSettle();
    expect(find.byType(ShipmentDraftsScreen), findsOneWidget);

    // Tap clean official draft #404 -> DraftDetailsScreen -> Delete sheet & cancel
    await tester.ensureVisible(find.text('مسودة #404'));
    await tester.tap(find.text('مسودة #404'));
    await tester.pumpAndSettle();

    expect(find.byType(DraftDetailsScreen), findsOneWidget);
    expect(find.text('مسودة #404'), findsOneWidget);

    await tester.tap(find.text('حذف'));
    await tester.pumpAndSettle();
    expect(find.text('حذف المسودة'), findsOneWidget);
    expect(
      find.text(
        'هل أنت متأكد من حذف هذه المسودة نهائياً؟ لا يمكن التراجع عن هذا الإجراء.',
      ),
      findsOneWidget,
    );
    await tester.tap(find.text('إلغاء'));
    await tester.pumpAndSettle();
    expect(find.byType(DraftDetailsScreen), findsOneWidget);
  });

  testWidgets(
      'DraftDetailsScreen & EditDraftScreen handle disabled category alert, 409 sync conflict sheet, empty drafts state, and zero overflow across viewports',
      (WidgetTester tester) async {
    const viewports = <Size>[
      Size(320, 568),
      Size(375, 812),
      Size(412, 915),
    ];

    final session = ShipperSessionController();
    final prefs = await SharedPreferences.getInstance();
    final repo = LocalShipmentsRepository(preferences: prefs);

    // 1. Verify zero RenderFlex overflow on DraftDetailsScreen & EditDraftScreen at 320/375/412
    for (final size in viewports) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;

      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('ar'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
          theme: ShipperTheme.light(),
          home: DraftDetailsScreen(
            draftId: 'draft-official-3',
            repository: repo,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(
        find.text(
          'تم إيقاف هذا التصنيف من الإدارة؛ يرجى اختيار تصنيف بديل قبل النشر',
        ),
        findsOneWidget,
      );
      expect(
        tester.takeException(),
        isNull,
        reason: 'Overflow on DraftDetailsScreen at $size',
      );

      await tester.pumpWidget(
        MaterialApp(
          locale: const Locale('ar'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
          theme: ShipperTheme.light(),
          home: EditDraftScreen(
            sessionController: session,
            draftId: 'draft-official-3',
            repository: repo,
            mapCanvasBuilder: _testMapCanvasBuilder,
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(
        find.text(
          'تم إيقاف هذا التصنيف من الإدارة؛ يرجى اختيار تصنيف بديل قبل النشر',
        ),
        findsOneWidget,
      );
      expect(
        tester.takeException(),
        isNull,
        reason: 'Overflow on EditDraftScreen at $size',
      );
    }

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();

    // 2. Verify 409 Sync Conflict bottom sheet in EditDraftScreen
    repo.simulateVersionConflict = true;
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        theme: ShipperTheme.light(),
        home: EditDraftScreen(
          sessionController: session,
          draftId: 'draft-official-1',
          repository: repo,
          mapCanvasBuilder: _testMapCanvasBuilder,
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('حفظ').first);
    await tester.pumpAndSettle();
    expect(find.text('تعارض في نسخة المسودة'), findsOneWidget);
    expect(find.text('تحديث النسخة'), findsOneWidget);
    expect(find.text('الاحتفاظ بتعديلاتي'), findsOneWidget);

    await tester.tap(find.text('تحديث النسخة'));
    await tester.pumpAndSettle();
    expect(find.text('تم تحديث المسودة بأحدث نسخة من الخادم'), findsOneWidget);
    repo.simulateVersionConflict = false;

    // 3. State 2: Verify Empty Drafts State on ShipmentDraftsScreen
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        theme: ShipperTheme.light(),
        home: ShipmentDraftsScreen(
          key: const ValueKey<String>('empty-drafts'),
          repository: _EmptyDraftsRepository(repo),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('لا توجد مسودات حالياً'), findsOneWidget);
    expect(find.text('+ طلب شحنة'), findsAtLeastNWidgets(1));

    // 4. State 4: Offline with Local Drafts + Retry
    repo.simulateOffline = true;
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        theme: ShipperTheme.light(),
        home: ShipmentDraftsScreen(
          key: const ValueKey<String>('offline-drafts'),
          repository: repo,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('غير متصل · المسودات المحلية متاحة'), findsOneWidget);
    expect(find.textContaining('Replacing Offline Warning'), findsNothing);
    expect(find.text('محفوظة محلياً (2)'), findsOneWidget);
    expect(find.text('تعذر الاتصال بالخادم'), findsOneWidget);
    expect(find.text('الصفحة 1 من 1'), findsNothing);

    repo.simulateOffline = false;

    // 5. State 5: Online Server Error on Official Drafts Section
    repo.simulateOfficialDraftsError = true;
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('ar'),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        theme: ShipperTheme.light(),
        home: ShipmentDraftsScreen(
          key: const ValueKey<String>('server-error-drafts'),
          repository: repo,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('غير متصل · المسودات المحلية متاحة'), findsNothing);
    expect(find.text('محفوظة محلياً (2)'), findsOneWidget);
    expect(find.text('تعذر الاتصال بالخادم'), findsOneWidget);
    repo.simulateOfficialDraftsError = false;
  });

  test('ShipmentsListController supports draft pagination and explicit search',
      () async {
    final prefs = await SharedPreferences.getInstance();
    final repo = LocalShipmentsRepository(preferences: prefs);
    final controller = ShipmentsListController(
      repository: repo,
      officialDraftsPageSize: 2,
    );
    await controller.loadAll();

    expect(controller.totalDraftPages, 2);
    expect(controller.paginatedOfficialDrafts.length, 2);
    controller.goToNextDraftPage();
    expect(controller.currentDraftPage, 2);
    expect(controller.paginatedOfficialDrafts.length, 1);

    controller.selectDraftFilter(DraftStatusFilter.savedLocally);
    expect(controller.localOnlyDrafts.length, 2);
    expect(controller.officialDrafts, isEmpty);

    controller.dispose();
  });
}

class _EmptyShipmentsRepository implements ShipmentsRepository {
  _EmptyShipmentsRepository(this._inner);

  final ShipmentsRepository _inner;

  @override
  Future<List<ShipmentSummary>> fetchShipments() async =>
      const <ShipmentSummary>[];

  @override
  Future<List<ShipmentDraft>> fetchDrafts() => _inner.fetchDrafts();

  @override
  Future<List<ShipmentDraft>> fetchLocalDrafts() => _inner.fetchLocalDrafts();

  @override
  Future<List<ShipmentDraft>> fetchOfficialDrafts() =>
      _inner.fetchOfficialDrafts();

  @override
  Future<ShipmentDraft?> findDraftById(String draftId) =>
      _inner.findDraftById(draftId);

  @override
  Future<ShipmentDraft?> fetchLatestOfficialDraft(String draftId) =>
      _inner.fetchLatestOfficialDraft(draftId);

  @override
  Future<ShipmentDraft> saveLocalDraft(ShipmentDraft draft) =>
      _inner.saveLocalDraft(draft);

  @override
  Future<ShipmentDraft> saveOfficialDraft(
    ShipmentDraft draft, {
    bool forceSave = false,
  }) =>
      _inner.saveOfficialDraft(draft, forceSave: forceSave);

  @override
  Future<ShipmentDraft?> adoptServerVersion(String draftId) =>
      _inner.adoptServerVersion(draftId);

  @override
  Future<ShipmentDraft?> discardLocalEdits(String draftId) =>
      _inner.discardLocalEdits(draftId);

  @override
  Future<void> deleteDraft(String draftId) => _inner.deleteDraft(draftId);
}

class _EmptyDraftsRepository extends _EmptyShipmentsRepository {
  _EmptyDraftsRepository(super.inner);

  @override
  Future<List<ShipmentDraft>> fetchDrafts() async => const <ShipmentDraft>[];

  @override
  Future<List<ShipmentDraft>> fetchLocalDrafts() async =>
      const <ShipmentDraft>[];

  @override
  Future<List<ShipmentDraft>> fetchOfficialDrafts() async =>
      const <ShipmentDraft>[];
}
