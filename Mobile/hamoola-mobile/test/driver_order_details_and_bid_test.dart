import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flutter_application/features/driver/domain/models/cargo_bid_opportunity.dart';
import 'package:flutter_application/features/driver/domain/models/driver_simulation_store.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_order_details_screen.dart';
import 'package:flutter_application/features/driver/presentation/widgets/driver_submit_bid_sheet.dart';

CargoBidOpportunity _createCargo() => const CargoBidOpportunity(
  id: 'REQ-4091',
  title: 'نقل مواد بناء (أسمنت)',
  merchantName: 'شركة الأسمنت الوطنية',
  merchantRating: 4.9,
  originCity: 'صنعاء',
  destinationCity: 'تعز',
  distanceKm: 92,
  durationHours: 2,
  weightTons: 12,
  requiredTruckType: 'شاحنة طن (مغلقة أو مفتوحة)',
  urgencyLabel: 'متاح للتقديم',
  isUrgent: false,
  targetBudgetYmr: 55000,
  offersCount: 3,
  loadingWindow: '2025/05/20',
  paymentTerms: 'دفع مؤمن عبر محفظة حمولة',
  isInsuranceRequired: true,
  notes: 'الحمولة جاهزة في الموقع.',
  imageAsset: 'assets/images/cement_sacks_pallet.jpg',
  pickupArea: 'صنعاء - منطقة الحصبة',
  dropoffArea: 'تعز - منطقة الحوبان',
  cargoCategory: 'مواد بناء',
  cargoSubCategory: 'أسمنت',
  packagingType: 'أكياس',
  loadingMethod: 'من الموقع',
  truckRequirements: 'شاحنة طن (مغلقة أو مفتوحة)',
  galleryImages: [
    'assets/images/cement_sacks_pallet.jpg',
    'assets/images/cargo_ref_2.jpg',
    'assets/images/cargo_ref_3.jpg',
  ],
  terms: [
    'الالتزام بموعد التحميل والتسليم.',
    'الحفاظ على سلامة الحمولة.',
    'أي تكاليف إضافية يجب أن تكون واضحة في العرض.',
  ],
);

void main() {
  setUp(() {
    DriverSimulationStore.instance.resetToInitialState();
  });

  Widget buildTestWidget(Widget child) {
    return MaterialApp(
      home: Directionality(
        textDirection: TextDirection.rtl,
        child: MediaQuery(
          data: const MediaQueryData(size: Size(420, 900)),
          child: child,
        ),
      ),
    );
  }

  testWidgets(
    'DriverOrderDetailsScreen renders all required sections matching reference image',
    (tester) async {
      tester.view.physicalSize = const Size(500, 1000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final cargo = _createCargo();

      await tester.pumpWidget(
        buildTestWidget(DriverOrderDetailsScreen(cargo: cargo)),
      );
      await tester.pumpAndSettle();

      // 1. Top Bar
      expect(find.text('تفاصيل الطلب'), findsOneWidget);
      expect(find.byIcon(Icons.share_outlined), findsOneWidget);
      expect(find.byIcon(Icons.favorite_border_rounded), findsOneWidget);

      // 2. Header Info
      expect(find.text('طلب عام'), findsOneWidget);
      expect(find.text('رقم الطلب: REQ-4091'), findsOneWidget);
      expect(find.text('نقل مواد بناء (أسمنت)'), findsOneWidget);
      expect(find.text('مواد بناء'), findsOneWidget);
      expect(find.text('أسمنت'), findsOneWidget);
      expect(find.text('12 طن'), findsWidgets);
      expect(find.textContaining('2025/05/20'), findsOneWidget);

      // 3. Image carousel count
      expect(find.text('1/3'), findsOneWidget);

      // 4. Transport route section
      expect(find.text('مسار النقل'), findsOneWidget);
      expect(find.text('فتح في الخرائط'), findsOneWidget);
      expect(find.text('92 كيلومتر'), findsOneWidget);
      expect(find.text('2 ساعة تقريباً'), findsOneWidget);
      expect(find.text('نقطة التحميل'), findsOneWidget);
      expect(find.text('صنعاء - منطقة الحصبة'), findsOneWidget);
      expect(find.text('وجهة التسليم'), findsOneWidget);
      expect(find.text('تعز - منطقة الحوبان'), findsOneWidget);

      // 5. Specs Table
      expect(find.text('بيانات الحمولة'), findsOneWidget);
      expect(find.text('نوع الحمولة'), findsOneWidget);
      expect(find.text('الكمية / الوزن'), findsOneWidget);
      expect(find.text('نوع التعبئة'), findsOneWidget);
      expect(find.text('طريقة التحميل'), findsOneWidget);
      expect(find.text('متطلبات الناقلة'), findsOneWidget);

      // 6. Additional Details & Terms
      expect(find.text('تفاصيل إضافية'), findsOneWidget);
      expect(find.text('تعليمات وشروط النقل'), findsOneWidget);
      expect(find.text('الالتزام بموعد التحميل والتسليم.'), findsOneWidget);

      // 7. Pre-bid notice verbatim
      expect(
        find.text(
          'تأكد من ملاءمة الحمولة لناقلتك وقدرتك على تنفيذ متطلبات الطلب. السعر الذي تقدمه هو السعر الإجمالي للنقل وفق الشروط الموضحة.',
        ),
        findsOneWidget,
      );

      // 8. Bottom Action Button
      expect(find.text('تقديم عرض سعر'), findsOneWidget);
    },
  );

  testWidgets(
    'Favorite button toggles visually and updates DriverSimulationStore',
    (tester) async {
      final cargo = _createCargo();

      await tester.pumpWidget(
        buildTestWidget(DriverOrderDetailsScreen(cargo: cargo)),
      );
      await tester.pumpAndSettle();

      expect(DriverSimulationStore.instance.isFavorite(cargo.id), isFalse);

      // Tap favorite icon
      await tester.tap(find.byIcon(Icons.favorite_border_rounded));
      await tester.pumpAndSettle();

      expect(DriverSimulationStore.instance.isFavorite(cargo.id), isTrue);
      expect(find.byIcon(Icons.favorite_rounded), findsOneWidget);

      // Tap again to unfavorite
      await tester.tap(find.byIcon(Icons.favorite_rounded));
      await tester.pumpAndSettle();

      expect(DriverSimulationStore.instance.isFavorite(cargo.id), isFalse);
      expect(find.byIcon(Icons.favorite_border_rounded), findsOneWidget);
    },
  );

  testWidgets(
    'Private order displays Accept and Decline buttons instead of Bidding',
    (tester) async {
      const privateCargo = CargoBidOpportunity(
        id: 'REQ-PRIV-99',
        title: 'نقل مواد خاصة',
        merchantName: 'شركة النور',
        merchantRating: 4.8,
        originCity: 'صنعاء',
        destinationCity: 'عدن',
        distanceKm: 380,
        durationHours: 6.0,
        weightTons: 10.0,
        requiredTruckType: 'دينا مغلقة',
        urgencyLabel: 'طلب خاص',
        isUrgent: false,
        targetBudgetYmr: 120000,
        offersCount: 1,
        loadingWindow: '2025/05/22',
        paymentTerms: 'دفع مؤمن',
        isInsuranceRequired: true,
        notes: 'طلب مباشر للسائق',
        isPrivate: true,
      );

      await tester.pumpWidget(
        buildTestWidget(const DriverOrderDetailsScreen(cargo: privateCargo)),
      );
      await tester.pumpAndSettle();

      expect(find.text('طلب خاص'), findsOneWidget);
      expect(find.text('قبول الطلب'), findsOneWidget);
      expect(find.text('اعتذار'), findsOneWidget);
      expect(find.text('تقديم عرض سعر'), findsNothing);
    },
  );

  testWidgets('Driver offer submission stays unavailable until an API exists', (
    tester,
  ) async {
    final cargo = _createCargo();
    await tester.pumpWidget(
      buildTestWidget(
        Scaffold(
          body: Center(
            child: Builder(
              builder: (ctx) => ElevatedButton(
                onPressed: () => DriverSubmitBidSheet.show(ctx, cargo: cargo),
                child: const Text('افتح النموذج'),
              ),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('افتح النموذج'));
    await tester.pump();

    expect(find.text('تقديم العروض غير متاح حالياً.'), findsOneWidget);
    expect(DriverSimulationStore.instance.hasBidOnCargo(cargo.id), isFalse);
  });
}
