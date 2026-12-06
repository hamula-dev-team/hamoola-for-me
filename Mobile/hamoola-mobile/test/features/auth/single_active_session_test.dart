import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application/core/network/api_exceptions.dart';
import 'package:flutter_application/core/network/session_eviction_notifier.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/features/auth/presentation/widgets/session_eviction_dialog.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SecureTokenStorage.instance.enableMemoryFallbackForTesting();
    SessionEvictionNotifier.instance.clear();
  });

  group('SessionEvictionException & Notifier Tests', () {
    test('SessionEvictionException holds eviction metadata accurately', () {
      final now = DateTime.now();
      final ex = SessionEvictionException(
        errorCode: 'SESSION_TERMINATED_BY_NEW_LOGIN',
        reason: 'SessionTerminatedByNewLogin',
        message: 'تم إنهاء جلستك بسبب تسجيل الدخول من جهاز آخر.',
        replacementDeviceName: 'Pixel 8 Pro',
        replacedAtUtc: now,
      );

      expect(ex.isTerminatedByNewLogin, isTrue);
      expect(ex.isRevokedByAdmin, isFalse);
      expect(ex.isExpired, isFalse);
      expect(ex.replacementDeviceName, 'Pixel 8 Pro');
      expect(ex.replacedAtUtc, now);
      expect(ex.statusCode, 401);
    });

    test('SessionEvictionNotifier notifies listeners cleanly', () {
      final ex = SessionEvictionException(
        errorCode: 'SESSION_REVOKED_BY_ADMIN',
        reason: 'SessionRevokedByAdmin',
        message: 'تم إنهاء الجلسة إدارياً.',
      );

      SessionEvictionException? received;
      SessionEvictionNotifier.instance.evictionNotifier.addListener(() {
        received = SessionEvictionNotifier.instance.evictionNotifier.value;
      });

      SessionEvictionNotifier.instance.notifyEviction(ex);
      expect(received, equals(ex));
      expect(received!.isRevokedByAdmin, isTrue);

      SessionEvictionNotifier.instance.clear();
      expect(SessionEvictionNotifier.instance.evictionNotifier.value, isNull);
    });
  });

  group('SessionEvictionDialog Widget Tests', () {
    testWidgets('Renders SessionEvictionDialog for new login eviction with replacement device name and security advice', (tester) async {
      final now = DateTime(2026, 11, 24, 21, 30);
      final ex = SessionEvictionException(
        errorCode: 'SESSION_TERMINATED_BY_NEW_LOGIN',
        reason: 'SessionTerminatedByNewLogin',
        message: 'تم إنهاء جلستك بسبب تسجيل الدخول من جهاز آخر.',
        replacementDeviceName: 'iPhone 15 Pro Max',
        replacedAtUtc: now,
      );

      bool dismissed = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) {
                return ElevatedButton(
                  onPressed: () {
                    showDialog(
                      context: context,
                      barrierDismissible: false,
                      builder: (ctx) => SessionEvictionDialog(
                        eviction: ex,
                        onDismiss: () => dismissed = true,
                      ),
                    );
                  },
                  child: const Text('Open Dialog'),
                );
              },
            ),
          ),
        ),
      );

      await tester.tap(find.text('Open Dialog'));
      await tester.pumpAndSettle();

      expect(find.text('تسجيل دخول من جهاز آخر'), findsOneWidget);
      expect(find.text('iPhone 15 Pro Max'), findsOneWidget);
      expect(find.text('إذا لم تكن أنت، قم بتغيير كلمة المرور فوراً لحماية حسابك.'), findsOneWidget);
      expect(find.text('الانتقال لتسجيل الدخول'), findsOneWidget);

      await tester.tap(find.text('الانتقال لتسجيل الدخول'));
      await tester.pumpAndSettle();

      expect(dismissed, isTrue);
    });

    testWidgets('Renders SessionEvictionDialog for admin revocation without replacement device card', (tester) async {
      final ex = SessionEvictionException(
        errorCode: 'SESSION_REVOKED_BY_ADMIN',
        reason: 'SessionRevokedByAdmin',
        message: 'تم إنهاء جلستك بواسطة إدارة منصة حمولة.',
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) {
                return ElevatedButton(
                  onPressed: () {
                    showDialog(
                      context: context,
                      barrierDismissible: false,
                      builder: (ctx) => SessionEvictionDialog(eviction: ex),
                    );
                  },
                  child: const Text('Open Admin Dialog'),
                );
              },
            ),
          ),
        ),
      );

      await tester.tap(find.text('Open Admin Dialog'));
      await tester.pumpAndSettle();

      expect(find.text('تم إنهاء الجلسة إدارياً'), findsOneWidget);
      expect(find.text('تم إنهاء جلستك بواسطة إدارة منصة حمولة. يرجى التواصل مع الدعم الفني لمزيد من التفاصيل.'), findsOneWidget);
      expect(find.byIcon(Icons.devices_rounded), findsNothing);
    });
  });
}
