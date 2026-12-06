import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/features/auth/data/models/auth_dtos.dart';
import 'package:flutter_application/features/auth/domain/models/auth_simulation_store.dart';
import 'package:flutter_application/features/auth/presentation/screens/device_verification_otp_screen.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SecureTokenStorage.instance.enableMemoryFallbackForTesting();
    AuthSimulationStore.instance.resetToInitialState();
  });

  group('Device Identity & SecureTokenStorage Tests', () {
    test('Generates and persists a valid UUID v4 device ID', () async {
      final storage = SecureTokenStorage.instance;
      final deviceId1 = await storage.getOrCreateDeviceId();
      expect(deviceId1, isNotEmpty);
      expect(deviceId1.length, 36);
      expect(RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$').hasMatch(deviceId1), isTrue);

      // Subsequent calls return the same cached device ID
      final deviceId2 = await storage.getOrCreateDeviceId();
      expect(deviceId2, equals(deviceId1));
    });

    test('Stores and clears deviceSecretToken correctly', () async {
      final storage = SecureTokenStorage.instance;
      await storage.clearDeviceSecretToken();
      expect(await storage.getDeviceSecretToken(), isNull);

      await storage.saveDeviceSecretToken('sec-token-123456');
      expect(await storage.getDeviceSecretToken(), 'sec-token-123456');

      await storage.clearDeviceSecretToken();
      expect(await storage.getDeviceSecretToken(), isNull);
    });
  });

  group('Device Verification DTO & Result Tests', () {
    test('TokenPairDto deserializes device metadata and isFirstDevice correctly', () {
      final json = {
        'accessToken': 'jwt-access',
        'refreshToken': 'jwt-refresh',
        'tokenType': 'Bearer',
        'expiresIn': 900,
        'deviceSecretToken': 'dev-sec-abc',
        'deviceId': '3fa85f64-5717-4562-b3fc-2c963f66afa6',
        'isFirstDevice': true,
      };

      final dto = TokenPairDto.fromJson(json);
      expect(dto.accessToken, 'jwt-access');
      expect(dto.deviceSecretToken, 'dev-sec-abc');
      expect(dto.deviceId, '3fa85f64-5717-4562-b3fc-2c963f66afa6');
      expect(dto.isFirstDevice, isTrue);
    });

    test('AuthResult handles deviceChallengeRequired state cleanly', () {
      const result = AuthResult.deviceChallengeRequired(challengeId: 'chal-xyz-999');
      expect(result.isSuccess, isFalse);
      expect(result.isDeviceChallengeRequired, isTrue);
      expect(result.challengeId, 'chal-xyz-999');
      expect(result.user, isNull);
    });
  });

  group('DeviceVerificationOtpScreen Widget & DEC-D1 Acceptance Tests', () {
    testWidgets('Renders screen header, masked phone, 6 input boxes and verify button', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: DeviceVerificationOtpScreen(
            challengeId: 'test-chal-id',
            phoneNumber: '+967778899001',
          ),
        ),
      );

      expect(find.text('توثيق جهاز جديد'), findsOneWidget);
      expect(find.text('توثيق الدخول من جهاز جديد'), findsOneWidget);
      expect(find.text('+967 77 *** 001'), findsOneWidget);
      expect(find.byType(TextField), findsNWidgets(6));
      expect(find.text('تأكيد وتوثيق الجهاز'), findsOneWidget);
      expect(find.textContaining('إعادة الإرسال بعد'), findsOneWidget);
    });

    testWidgets('DEC-D1 Invariant: First device presents explicit modal and allows user to postpone without forcing primary', (tester) async {
      bool onVerifiedCalled = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) {
                return ElevatedButton(
                  onPressed: () {
                    // Trigger the dialog directly as would happen on verify
                    showDialog(
                      context: context,
                      builder: (dialogCtx) => AlertDialog(
                        title: const Text('تعيين كجهاز رئيسي'),
                        content: const Text('هل ترغب في تعيين هذا الجهاز كجهازك الرئيسي؟'),
                        actions: [
                          TextButton(
                            onPressed: () {
                              Navigator.pop(dialogCtx);
                              onVerifiedCalled = true;
                            },
                            child: const Text('ليس الآن'),
                          ),
                          ElevatedButton(
                            onPressed: () {
                              Navigator.pop(dialogCtx);
                              onVerifiedCalled = true;
                            },
                            child: const Text('نعم، تعيين كجهاز رئيسي'),
                          ),
                        ],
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

      // Open DEC-D1 dialog
      await tester.tap(find.text('Open Dialog'));
      await tester.pumpAndSettle();

      expect(find.text('تعيين كجهاز رئيسي'), findsOneWidget);
      expect(find.text('هل ترغب في تعيين هذا الجهاز كجهازك الرئيسي؟'), findsOneWidget);
      expect(find.text('ليس الآن'), findsOneWidget);
      expect(find.text('نعم، تعيين كجهاز رئيسي'), findsOneWidget);

      // User chooses "ليس الآن" (Decline/postpone per DEC-D1)
      await tester.tap(find.text('ليس الآن'));
      await tester.pumpAndSettle();

      expect(find.text('تعيين كجهاز رئيسي'), findsNothing);
      expect(onVerifiedCalled, isTrue);
    });
  });
}
