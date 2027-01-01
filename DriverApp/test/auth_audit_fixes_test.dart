import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/session/secure_token_storage.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/features/auth/domain/otp_verification_args.dart';
import 'package:driver_app/features/auth/presentation/screens/login_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/otp_verification_screen.dart';
import 'package:driver_app/features/auth/presentation/screens/password_reset_screen.dart';
import 'package:driver_app/features/verification/data/driver_verification_repository.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';

class _InMemorySecureStore implements SecureKeyValueStore {
  final Map<String, String> _values = <String, String>{};

  @override
  Future<void> delete({required String key}) async => _values.remove(key);

  @override
  Future<void> deleteAll() async => _values.clear();

  @override
  Future<String?> read({required String key}) async => _values[key];

  @override
  Future<void> write({required String key, required String? value}) async {
    if (value == null) {
      _values.remove(key);
    } else {
      _values[key] = value;
    }
  }
}

class _StubTokenDelegate implements SessionTokenDelegate {
  @override
  AuthTokenSnapshot? get currentTokens => null;

  @override
  String? get deviceId => 'test-device';

  @override
  bool get isReauthRequired => false;

  @override
  Future<bool> waitForReauthCompletion() async => false;

  @override
  void handleTerminalUnauthorized({
    String? code,
    bool requiresDeviceOtp = false,
  }) {}

  @override
  void handleSecurityBlock({required String reason, int minutes = 0}) {}

  @override
  Future<String?> refreshAccessTokenSingleFlight({
    String? failedWithToken,
  }) async =>
      null;

  @override
  int get tokenSessionGeneration => 0;
}

Widget _wrapScreen({
  required Locale locale,
  required Widget child,
}) {
  return MaterialApp(
    locale: locale,
    supportedLocales: AppLocalizations.supportedLocales,
    localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
      AppLocalizations.delegate,
      ...GlobalMaterialLocalizations.delegates,
    ],
    theme: DriverTheme.light(),
    darkTheme: DriverTheme.dark(),
    home: child,
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  testWidgets(
      'LoginScreen disables submit button and shows CircularProgressIndicator while submitting',
      (WidgetTester tester) async {
    final loginCompleter = Completer<http.Response>();
    final mockClient = MockClient((request) async {
      if (request.url.path.endsWith('/countries')) {
        return http.Response(jsonEncode({'success': true, 'data': []}), 200);
      }
      return loginCompleter.future;
    });

    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(
      tokenStorage: SecureTokenStorage(store: _InMemorySecureStore()),
      languageCodeProvider: () => localeController.locale.languageCode,
    );
    addTearDown(() {
      localeController.dispose();
      sessionController.dispose();
      mockClient.close();
    });

    await tester.pumpWidget(
      _wrapScreen(
        locale: const Locale('ar'),
        child: LoginScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: DriverAuthRepository(client: mockClient),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final fields = find.byType(TextField);
    await tester.enterText(fields.at(0), '771234567');
    await tester.enterText(fields.at(1), 'Pass1234!');
    await tester.pump();

    final submitBtnFinder = find.byType(ElevatedButton);
    expect(
      tester.widget<ElevatedButton>(submitBtnFinder).onPressed,
      isNotNull,
    );

    await tester.tap(submitBtnFinder);
    await tester.pump();

    expect(
      tester.widget<ElevatedButton>(submitBtnFinder).onPressed,
      isNull,
    );
    expect(
      find.descendant(
        of: submitBtnFinder,
        matching: find.byType(CircularProgressIndicator),
      ),
      findsOneWidget,
    );

    loginCompleter.complete(
      http.Response(
        jsonEncode({'success': false, 'message': 'Invalid credentials'}),
        401,
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Invalid credentials'), findsOneWidget);
  });

  testWidgets(
      'OtpVerificationScreen renders dedicated deviceVerification copy in AR and EN',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    addTearDown(localeController.dispose);

    final args = const OtpVerificationArgs(
      purpose: OtpPurpose.deviceVerification,
      formattedPhone: '+967 771 234 567',
      requestId: 'req-1',
      countryCode: '+967',
      rawPhoneNumber: '771234567',
      challengeId: 'ch-1',
    );

    await tester.pumpWidget(
      _wrapScreen(
        locale: const Locale('ar'),
        child: OtpVerificationScreen(
          localeController: localeController,
          args: args,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('التحقق من الجهاز'), findsOneWidget);
    expect(find.text('تحقق وسجّل الدخول'), findsOneWidget);

    await tester.pumpWidget(
      _wrapScreen(
        locale: const Locale('en'),
        child: OtpVerificationScreen(
          localeController: LocaleController(initialLocale: const Locale('en')),
          args: args,
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Verify Device'), findsOneWidget);
    expect(find.text('Verify & Sign In'), findsOneWidget);
  });

  testWidgets(
      'DriverPasswordResetScreen Step 1 OTP field clears inline error on focus (Rule 09)',
      (WidgetTester tester) async {
    final mockClient = MockClient((request) async {
      if (request.url.path.endsWith('/countries')) {
        return http.Response(jsonEncode({'success': true, 'data': []}), 200);
      }
      if (request.url.path.endsWith('/forgot-password/start')) {
        return http.Response(
          jsonEncode({
            'success': true,
            'data': {
              'challengeId': 'ch-reset-1',
              'otpLength': 6,
              'resendCooldownSeconds': 60,
            },
          }),
          200,
        );
      }
      return http.Response('{}', 400);
    });

    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final sessionController = DriverSessionController(
      tokenStorage: SecureTokenStorage(store: _InMemorySecureStore()),
      languageCodeProvider: () => localeController.locale.languageCode,
    );
    addTearDown(() {
      localeController.dispose();
      sessionController.dispose();
      mockClient.close();
    });

    await tester.pumpWidget(
      _wrapScreen(
        locale: const Locale('ar'),
        child: DriverPasswordResetScreen(
          localeController: localeController,
          sessionController: sessionController,
          authRepository: DriverAuthRepository(client: mockClient),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).first, '771234567');
    await tester.tap(find.byType(ElevatedButton));
    await tester.pumpAndSettle();

    // Now on Step 1 (OTP input). Submit empty to trigger inline error.
    await tester.tap(find.byType(ElevatedButton));
    await tester.pumpAndSettle();

    final otpFieldFinder = find.byType(TextField).first;
    final otpFieldBeforeFocus = tester.widget<TextField>(otpFieldFinder);
    expect(otpFieldBeforeFocus.decoration?.errorText, isNotNull);
    expect(otpFieldBeforeFocus.textDirection, TextDirection.ltr);

    // Focusing the OTP field must immediately clear the inline error.
    await tester.tap(otpFieldFinder);
    await tester.pumpAndSettle();

    final otpFieldAfterFocus = tester.widget<TextField>(otpFieldFinder);
    expect(otpFieldAfterFocus.decoration?.errorText, isNull);
  });

  test('429 Retry-After parsing surfaces localized wait guidance in auth and verification repositories',
      () async {
    expect(parseRetryAfterSeconds({'Retry-After': '45'}), 45);
    expect(parseRetryAfterSeconds({'retry-after': '0'}), 1);

    final authClient = MockClient((request) async {
      return http.Response(
        jsonEncode({'success': false, 'message': 'Too many requests'}),
        429,
        headers: {'Retry-After': '30'},
      );
    });
    final authRepo = DriverAuthRepository(client: authClient);
    final authRes = await authRepo.loginWithPassword(
      countryCode: '+967',
      phoneNumber: '771234567',
      password: 'Password123!',
      languageCode: 'en',
    );
    expect(authRes, isA<DriverAuthFailure<DriverLoginOutcome>>());
    final authFailure = authRes as DriverAuthFailure<DriverLoginOutcome>;
    expect(authFailure.code, 'http.429');
    expect(authFailure.retryAfterSeconds, 30);
    expect(authFailure.message, contains('30'));

    final verClient = AuthHttpClient(
      tokenDelegate: _StubTokenDelegate(),
      languageCodeProvider: () => 'ar',
      innerClient: MockClient((request) async {
        return http.Response(
          jsonEncode({'success': false}),
          429,
          headers: {'Retry-After': '15'},
        );
      }),
    );
    final verRepo = HttpDriverVerificationRepository(httpClient: verClient);
    final verRes = await verRepo.fetchMyDriverVerification();
    expect(verRes, isA<DriverApiFailure<dynamic>>());
    final verFailure = verRes as DriverApiFailure<dynamic>;
    expect(verFailure.code, 'http.429');
    expect(verFailure.retryAfterSeconds, 15);
    expect(verFailure.message, contains('15'));
  });
}
