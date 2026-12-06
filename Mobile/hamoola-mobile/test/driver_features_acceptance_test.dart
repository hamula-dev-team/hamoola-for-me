import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application/features/driver/domain/models/driver_simulation_store.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_available_orders_screen.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_cargo_map_screen.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_home_screen.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_orders_screen.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_trip_tracking_screen.dart';
import 'package:flutter_application/features/driver/presentation/screens/driver_trips_screen.dart';

Widget _wrap(Widget child) => MaterialApp(
  home: Directionality(textDirection: TextDirection.rtl, child: child),
);

void main() {
  setUp(DriverSimulationStore.instance.resetToInitialState);

  testWidgets('driver home does not show seeded profile or trip content', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(const DriverHomeScreen()));
    await tester.pumpAndSettle();

    expect(find.text('TRP-4091'), findsNothing);
    expect(find.text('أدوية ومستلزمات طبية مبردة (12 طن)'), findsNothing);
    expect(find.text('أحمد عبدالله'), findsNothing);
    expect(
      find.text('معتمد حساب موثق ومؤهل لتقديم عروض الأسعار'),
      findsNothing,
    );
  });

  testWidgets('driver orders show empty states without seeded offers', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(const DriverOrdersScreen()));
    await tester.pumpAndSettle();

    expect(find.text('طلباتي'), findsOneWidget);
    expect(find.text('BID-701'), findsNothing);
    expect(find.text('REQ-4091'), findsNothing);
    expect(find.text('لا توجد عروض أسعار نشطة'), findsOneWidget);
  });

  testWidgets('driver trips show empty states without seeded trips', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(const DriverTripsScreen()));
    await tester.pumpAndSettle();

    expect(find.text('رحلاتي'), findsOneWidget);
    expect(find.text('TRP-4091'), findsNothing);
    expect(find.text('TRP-4090'), findsNothing);
    expect(find.text('لا توجد رحلة جارية حالياً'), findsOneWidget);
  });

  testWidgets('driver tracking stays unavailable without Trips/GPS API', (
    tester,
  ) async {
    await tester.pumpWidget(
      _wrap(const DriverTripTrackingScreen(tripId: 'TRP-4091')),
    );

    expect(find.text('تتبع الرحلة غير متاح حالياً.'), findsOneWidget);
    expect(find.text('TRP-4091'), findsNothing);
    expect(find.text('تأكيد والمتابعة'), findsNothing);
  });

  testWidgets('cargo map and marketplace remain empty without API data', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap(const DriverCargoMapScreen()));
    await tester.pumpAndSettle();
    expect(find.text('لا توجد فرص نقل متاحة حالياً.'), findsOneWidget);
    expect(find.text('صنعاء'), findsNothing);

    await tester.pumpWidget(_wrap(const DriverAvailableOrdersScreen()));
    await tester.pumpAndSettle();
    expect(find.text('لا توجد حمولات مطابقة للمرشح الحالي'), findsOneWidget);
    expect(find.text('أسمنت'), findsNothing);
  });
}
