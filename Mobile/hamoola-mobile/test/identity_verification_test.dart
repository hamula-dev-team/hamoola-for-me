import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flutter_application/core/theme/app_theme.dart';
import 'package:flutter_application/features/auth/presentation/screens/identity_verification_screen.dart';
import 'package:flutter_application/features/onboarding/presentation/screens/onboarding_3_screen.dart';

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

  group('Onboarding3Screen Visual & Functional Tests (Image 1)', () {
    testWidgets('renders hero content, badge, title, and buttons accurately',
        (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 3.0;
      addTearDown(() {
        tester.view.resetPhysicalSize();
        tester.view.resetDevicePixelRatio();
      });

      bool startTapped = false;
      bool skipTapped = false;

      await tester.pumpWidget(
        wrapWidget(
          Onboarding3Screen(
            onStartNow: () => startTapped = true,
            onSkip: () => skipTapped = true,
          ),
        ),
      );
      await tester.pump();

      // Verify Screen Elements matching Image 1
      expect(find.text('ØªØ®Ø·ÙŠ'), findsOneWidget);
      expect(find.text('Ø§Ù†Ø·Ù„Ø§Ù‚ ÙˆÙˆØµÙˆÙ„ Ù…ÙˆØ«ÙˆÙ‚'), findsOneWidget);
      expect(find.text('Ø§Ø¨Ø¯Ø£ Ø±Ø­Ù„ØªÙƒ Ù…Ø¹ Ø­Ù…ÙˆÙ„Ø©'), findsOneWidget);
      expect(find.text('Ø£Ù†Ø´Ø¦ Ø­Ø³Ø§Ø¨Ùƒ ÙˆØ§Ø¨Ø¯Ø£ ÙÙŠ Ù†Ù‚Ù„ Ø­Ù…ÙˆÙ„Ø§ØªÙƒ Ø¨Ø³Ù‡ÙˆÙ„Ø©.'), findsOneWidget);
      expect(find.text('Ø§Ø¨Ø¯Ø£ Ø§Ù„Ø¢Ù†'), findsOneWidget);

      // Tap 'Ø§Ø¨Ø¯Ø£ Ø§Ù„Ø¢Ù†'
      await tester.tap(find.text('Ø§Ø¨Ø¯Ø£ Ø§Ù„Ø¢Ù†'));
      expect(startTapped, isTrue);

      // Tap 'ØªØ®Ø·ÙŠ'
      await tester.tap(find.text('ØªØ®Ø·ÙŠ'));
      expect(skipTapped, isTrue);
    });
}
