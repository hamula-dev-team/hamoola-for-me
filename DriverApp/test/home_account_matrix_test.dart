import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/router/app_router.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/session/secure_token_storage.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/home/presentation/widgets/account_tab_view.dart';
import 'package:driver_app/features/home/presentation/widgets/account_verification_banner.dart';
import 'package:driver_app/features/home/presentation/widgets/home_tab_view.dart';
import 'package:driver_app/features/home/presentation/widgets/unverified_orders_dialog.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';
import 'package:driver_app/shared/widgets/approval_toast_overlay.dart';
import 'package:driver_app/shared/widgets/language_switcher_pill.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _InMemorySecureStore implements SecureKeyValueStore {
  final Map<String, String> values = <String, String>{};

  @override
  Future<void> delete({required String key}) async => values.remove(key);

  @override
  Future<void> deleteAll() async => values.clear();

  @override
  Future<String?> read({required String key}) async => values[key];

  @override
  Future<void> write({required String key, required String? value}) async {
    if (value == null) {
      values.remove(key);
    } else {
      values[key] = value;
    }
  }
}

Future<DriverSessionController> _createAuthedSession({
  String fullName = 'سالم محمد القحطاني',
  String countryCode = '+967',
  String phoneNumber = '771234567',
  String verificationStatus = 'NOT_SUBMITTED',
  String? driverType,
  bool? isAlreadyVerified,
  List<DriverVerificationSectionStatus>? sections,
}) async {
  final session = DriverSessionController(
    enforceAuthRedirect: true,
    tokenStorage: SecureTokenStorage(store: _InMemorySecureStore()),
  );
  session.setProfileSynchronizer(
    () async => DriverIdentityUserSnapshot(
      fullName: fullName,
      countryCode: countryCode,
      phoneNumber: phoneNumber,
      verificationStatus: verificationStatus,
      driverType: driverType,
      isAlreadyVerified: isAlreadyVerified,
      verificationSections: sections,
    ),
  );
  await session.applyAuthenticatedEnvelope(
    IdentityAuthEnvelope(
      accessToken: 'test-access-token',
      expiresAt: DateTime.now().toUtc().add(const Duration(hours: 1)),
      refreshToken: 'test-refresh-token',
      fullName: fullName,
      countryCode: countryCode,
      phoneNumber: phoneNumber,
      verificationStatus: verificationStatus,
    ),
  );
  await session.syncCurrentUserProfile();
  return session;
}

Widget _wrapWithMaterial({
  required LocaleController localeController,
  required Widget home,
  ThemeMode themeMode = ThemeMode.light,
}) {
  return ListenableBuilder(
    listenable: localeController,
    builder: (context, _) {
      return MaterialApp(
        locale: localeController.locale,
        theme: DriverTheme.light(),
        darkTheme: DriverTheme.dark(),
        themeMode: themeMode,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        home: home,
      );
    },
  );
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  testWidgets('MOB-HOME-01: HomeTabView displays 1 name only and falls back when empty',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final session = await _createAuthedSession(fullName: 'سالم محمد القحطاني');
    addTearDown(session.dispose);

    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        home: Scaffold(
          body: HomeTabView(
            sessionController: session,
            onOpenTripsTab: () {},
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('أهلاً، سالم'), findsOneWidget);
    expect(find.textContaining('محمد'), findsNothing);
    expect(find.textContaining('القحطاني'), findsNothing);

    final emptySession = await _createAuthedSession(fullName: '');
    addTearDown(emptySession.dispose);

    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        home: Scaffold(
          body: HomeTabView(
            sessionController: emptySession,
            onOpenTripsTab: () {},
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('أهلاً، أحمد محمد'), findsOneWidget);
  });

  testWidgets('MOB-HOME-02: AccountVerificationBanner in NOT_SUBMITTED taps through to /verify-driver',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final session = await _createAuthedSession(verificationStatus: 'NOT_SUBMITTED');
    addTearDown(session.dispose);

    final router = GoRouter(
      initialLocation: '/home',
      routes: [
        GoRoute(
          path: '/home',
          builder: (context, state) => Scaffold(
            body: AccountVerificationBanner(
              status: DriverAccountStatus.unverified,
              onVerifyTap: () => context.push('/verify-driver'),
            ),
          ),
        ),
        GoRoute(
          path: '/verify-driver',
          builder: (context, state) => const Scaffold(
            body: Text('VERIFY_DRIVER_ROUTE'),
          ),
        ),
      ],
    );
    addTearDown(router.dispose);

    await tester.pumpWidget(
      MaterialApp.router(
        locale: localeController.locale,
        theme: DriverTheme.light(),
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        routerConfig: router,
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('حسابك غير موثق بعد'), findsOneWidget);
    await tester.tap(find.text('قم بتوثيق حسابك الآن'));
    await tester.pumpAndSettle();

    expect(find.text('VERIFY_DRIVER_ROUTE'), findsOneWidget);
  });

  testWidgets(
      'MOB-HOME-04: DriverApprovalToastTrigger fires one-time general rejection toast',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));

    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        home: const Scaffold(
          body: DriverApprovalToastTrigger(
            isActive: false,
            accountKey: '+967771234567',
            accountStatus: DriverAccountStatus.rejected,
            message: 'تم تفعيل حسابك',
            sections: [
              DriverVerificationSectionStatus(
                sectionType: 'DRIVER_LICENSE',
                status: 'REJECTED',
                rejectType: 'RETRY',
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(find.text('تم رفض طلب التوثيق — راجع الإشعارات'), findsOneWidget);

    await tester.pump(const Duration(seconds: 5));
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        home: const Scaffold(
          body: DriverApprovalToastTrigger(
            isActive: false,
            accountKey: '+967771234567',
            accountStatus: DriverAccountStatus.rejected,
            message: 'تم تفعيل حسابك',
            sections: [
              DriverVerificationSectionStatus(
                sectionType: 'DRIVER_LICENSE',
                status: 'REJECTED',
                rejectType: 'RETRY',
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(find.text('تم رفض طلب التوثيق — راجع الإشعارات'), findsNothing);
  });

  testWidgets(
      'MOB-HOME-05: DriverApprovalToastTrigger fires one-time initial approval toast and does not repeat on renewal',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));

    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        home: Scaffold(
          body: DriverApprovalToastTrigger(
            isActive: true,
            accountKey: '+967771234567',
            accountStatus: DriverAccountStatus.active,
            message: 'تم تفعيل حسابك بنجاح',
            sections: [
              DriverVerificationSectionStatus(
                sectionType: 'PERSONAL_ID',
                status: 'APPROVED',
                reviewedAt: DateTime.utc(2026, 1, 1),
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(find.text('تم تفعيل حسابك بنجاح'), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));

    // Re-mount after post-approval section renewal -> must NOT repeat initial approval toast
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        home: Scaffold(
          body: DriverApprovalToastTrigger(
            isActive: true,
            accountKey: '+967771234567',
            accountStatus: DriverAccountStatus.active,
            message: 'تم تفعيل حسابك بنجاح',
            sectionLabelBuilder: (t) => t == 'DRIVER_LICENSE' ? 'رخصة القيادة' : t,
            sections: [
              DriverVerificationSectionStatus(
                sectionType: 'PERSONAL_ID',
                status: 'APPROVED',
                reviewedAt: DateTime.utc(2026, 1, 1),
              ),
              DriverVerificationSectionStatus(
                sectionType: 'DRIVER_LICENSE',
                status: 'APPROVED',
                reviewedAt: DateTime.utc(2026, 2, 1),
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(find.text('تم تفعيل حسابك بنجاح'), findsNothing);
    expect(find.text('تم اعتماد تحديث رخصة القيادة بنجاح'), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets(
      'MOB-HOME-06: DriverApprovalToastTrigger fires one-time EXPIRING_SOON and EXPIRED general toasts',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));

    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        home: const Scaffold(
          body: DriverApprovalToastTrigger(
            isActive: false,
            accountKey: '+967771234567',
            message: 'تم تفعيل حسابك',
            sections: [
              DriverVerificationSectionStatus(
                sectionType: 'DRIVER_LICENSE',
                status: 'APPROVED',
                expiryStatus: 'EXPIRING_SOON',
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(
      find.text('تنتهي صلاحية إحدى وثائقك قريباً — راجع الإشعارات'),
      findsOneWidget,
    );
    await tester.pump(const Duration(seconds: 5));

    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        home: const Scaffold(
          body: DriverApprovalToastTrigger(
            isActive: false,
            accountKey: '+967771234567',
            message: 'تم تفعيل حسابك',
            sections: [
              DriverVerificationSectionStatus(
                sectionType: 'PERSONAL_ID',
                status: 'APPROVED',
                expiryStatus: 'EXPIRED',
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(
      find.text('انتهت صلاحية إحدى وثائقك — راجع الإشعارات'),
      findsOneWidget,
    );
    await tester.pump(const Duration(seconds: 5));
  });

  testWidgets('MOB-HOME-07: showUnverifiedOrdersGuardDialog has single dismiss button ONLY with zero redirects',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    var navigatedAway = false;

    final router = GoRouter(
      initialLocation: '/home',
      routes: [
        GoRoute(
          path: '/home',
          builder: (context, state) => Scaffold(
            body: Center(
              child: ElevatedButton(
                onPressed: () => showUnverifiedOrdersGuardDialog(
                  context: context,
                  status: DriverAccountStatus.unverified,
                ),
                child: const Text('OPEN_GUARD'),
              ),
            ),
          ),
        ),
        GoRoute(
          path: '/verify-driver',
          builder: (context, state) {
            navigatedAway = true;
            return const Scaffold(body: Text('VERIFY'));
          },
        ),
        GoRoute(
          path: '/notifications',
          builder: (context, state) {
            navigatedAway = true;
            return const Scaffold(body: Text('NOTIFS'));
          },
        ),
      ],
    );
    addTearDown(router.dispose);

    await tester.pumpWidget(
      MaterialApp.router(
        locale: localeController.locale,
        theme: DriverTheme.light(),
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        routerConfig: router,
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('OPEN_GUARD'));
    await tester.pumpAndSettle();

    expect(find.byType(AlertDialog), findsOneWidget);
    // Single dismiss button only inside AlertDialog
    expect(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.byType(OutlinedButton),
      ),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: find.byType(AlertDialog),
        matching: find.byType(ElevatedButton),
      ),
      findsNothing,
    );

    await tester.tap(find.text('لاحقاً'));
    await tester.pumpAndSettle();

    expect(find.byType(AlertDialog), findsNothing);
    expect(navigatedAway, isFalse);
  });

  testWidgets(
      'MOB-DRV-01: AccountTabView hides COMMERCIAL_GUARANTEE for FLEET and app_router redirects /profile/commercial-guarantee to /home',
      (WidgetTester tester) async {
    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final fleetSession = await _createAuthedSession(
      verificationStatus: 'VERIFIED',
      driverType: 'FLEET',
      isAlreadyVerified: true,
      sections: const [
        DriverVerificationSectionStatus(
          sectionType: 'PERSONAL_ID',
          status: 'APPROVED',
          expiryStatus: 'VALID',
        ),
        DriverVerificationSectionStatus(
          sectionType: 'DRIVER_LICENSE',
          status: 'APPROVED',
          expiryStatus: 'VALID',
        ),
      ],
    );
    addTearDown(fleetSession.dispose);

    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        home: Scaffold(
          body: AccountTabView(
            localeController: localeController,
            sessionController: fleetSession,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.text('ملف السائق'));
    await tester.pumpAndSettle();

    expect(find.text('البطاقة الشخصية'), findsOneWidget);
    expect(find.text('رخصة القيادة'), findsOneWidget);
    expect(find.text('الضمان التجاري'), findsNothing);

    // Router redirect check for /profile/commercial-guarantee when FLEET
    final router = createAppRouter(
      localeController,
      fleetSession,
      initialLocation: '/profile/commercial-guarantee',
    );
    addTearDown(router.dispose);

    await tester.pumpWidget(
      MaterialApp.router(
        locale: localeController.locale,
        theme: DriverTheme.light(),
        localizationsDelegates: const [
          AppLocalizations.delegate,
          ...GlobalMaterialLocalizations.delegates,
        ],
        supportedLocales: AppLocalizations.supportedLocales,
        routerConfig: router,
      ),
    );
    await tester.pumpAndSettle();

    expect(
      router.routeInformationProvider.value.uri.path,
      '/home',
    );
  });

  testWidgets('MOB-COM-01: AccountTabView displays displayFirstAndLastName and phone copy button copies + shows SnackBar',
      (WidgetTester tester) async {
    String? copiedClipboardText;
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') {
        final args = call.arguments as Map<dynamic, dynamic>?;
        copiedClipboardText = args?['text'] as String?;
      }
      return null;
    });
    addTearDown(() {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, null);
    });

    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final session = await _createAuthedSession(
      fullName: 'سالم محمد علي القحطاني',
      countryCode: '+967',
      phoneNumber: '771234567',
    );
    addTearDown(session.dispose);

    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        home: Scaffold(
          body: AccountTabView(
            localeController: localeController,
            sessionController: session,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('سالم القحطاني'), findsOneWidget);
    expect(find.text('+967 771234567'), findsOneWidget);

    await tester.tap(find.text('+967 771234567'));
    await tester.pumpAndSettle();

    expect(copiedClipboardText, '+967 771234567');
    expect(find.text('تم نسخ رقم الهاتف'), findsOneWidget);
  });

  testWidgets(
      'MOB-COM-04: Language toggle AR RTL <-> EN LTR, Dark Mode, and 320px narrow viewport zero overflow on HomeTabView',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(320, 720);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final localeController = LocaleController(initialLocale: const Locale('ar'));
    final session = await _createAuthedSession(
      fullName: 'سالم القحطاني',
      verificationStatus: 'NOT_SUBMITTED',
    );
    addTearDown(session.dispose);

    // 1. AccountTabView AR RTL <-> EN LTR toggle under Dark Mode
    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        themeMode: ThemeMode.dark,
        home: Scaffold(
          body: AccountTabView(
            localeController: localeController,
            sessionController: session,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(
      Directionality.of(tester.element(find.byType(AccountTabView))),
      TextDirection.rtl,
    );

    // Scroll down to customization accordion and expand it
    await tester.ensureVisible(find.text('تخصيص التطبيق'));
    await tester.tap(find.text('تخصيص التطبيق'));
    await tester.pumpAndSettle();

    await tester.tap(find.byType(LanguageSwitcherPill));
    await tester.pumpAndSettle();

    expect(localeController.locale.languageCode, 'en');
    expect(
      Directionality.of(tester.element(find.byType(AccountTabView))),
      TextDirection.ltr,
    );
    expect(find.text('My Account'), findsOneWidget);

    await tester.tap(find.byType(LanguageSwitcherPill));
    await tester.pumpAndSettle();
    expect(localeController.locale.languageCode, 'ar');
    expect(
      Directionality.of(tester.element(find.byType(AccountTabView))),
      TextDirection.rtl,
    );

    // 2. HomeTabView at 320px width in Dark Mode -> zero overflow
    await tester.pumpWidget(
      _wrapWithMaterial(
        localeController: localeController,
        themeMode: ThemeMode.dark,
        home: Scaffold(
          body: HomeTabView(
            sessionController: session,
            onOpenTripsTab: () {},
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
