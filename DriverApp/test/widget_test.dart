import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/presentation/screens/login_screen.dart';
import 'package:driver_app/main.dart';

void main() {
  testWidgets(
      'DriverApp LoginScreen renders Arabic RTL with Cairo font and zero initial errors',
      (WidgetTester tester) async {
    await tester.pumpWidget(const DriverApp());
    await tester.pumpAndSettle();

    final screenContext = tester.element(find.byType(LoginScreen));
    expect(Directionality.of(screenContext), TextDirection.rtl);
    expect(
      Theme.of(screenContext).textTheme.headlineSmall?.fontFamily,
      DriverTheme.fontFamily,
    );

    expect(find.text('حمولة'), findsOneWidget);
    expect(find.text('عربي / EN'), findsOneWidget);
    expect(find.text('مرحباً بعودتك إلى حمولة'), findsOneWidget);
    expect(find.text('يرجى إدخال رقم الموبايل.'), findsNothing);
    expect(find.text('يرجى إدخال كلمة المرور.'), findsNothing);
    expect(find.byType(AppIcon), findsAtLeastNWidgets(4));
  });
}
