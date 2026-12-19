import 'package:flutter_test/flutter_test.dart';

import 'package:driver_app/main.dart';

void main() {
  testWidgets('DriverApp renders Arabic login screen cleanly',
      (WidgetTester tester) async {
    await tester.pumpWidget(const DriverApp());
    await tester.pumpAndSettle();

    expect(find.text('مرحباً بعودتك إلى حمولة'), findsOneWidget);
    expect(find.text('تسجيل الدخول'), findsWidgets);
  });
}
