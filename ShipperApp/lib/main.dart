import 'package:cupertino_ui/cupertino_ui.dart';
import 'package:flutter_localizations/flutter_localizations.dart'
    show GlobalWidgetsLocalizations;
import 'package:go_router/go_router.dart';
import 'package:hamoola_auth/hamoola_auth.dart';
import 'package:hamoola_core/hamoola_core.dart';
import 'package:hamoola_design_system/hamoola_design_system.dart';
import 'package:material_ui/material_ui.dart';

import 'l10n/generated/shipper_localizations.dart';

/// ShipperApp Blue & Gold Design System tokens.
const RegistrationThemeConfig shipperRegistrationTheme =
    RegistrationThemeConfig(
  primaryColor: Color(0xFF0B5ED7),
  accentColor: Color(0xFFFFC107),
  softSurfaceColor: Color(0xFFE7F1FF),
  backgroundColor: Color(0xFFFFFFFF),
  textPrimaryColor: Color(0xFF0F172A),
  textSecondaryColor: Color(0xFF64748B),
  borderColor: Color(0xFFCBD5E1),
  errorColor: Color(0xFFEF4444),
  successColor: Color(0xFF10B981),
  fontFamily: 'Cairo',
  inputHeight: 48,
  buttonHeight: 50,
  borderRadius: 12,
);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final localeController = LocaleController();
  await localeController.initialize();
  runApp(HamoolaShipperApp(localeController: localeController));
}

class HamoolaShipperApp extends StatefulWidget {
  const HamoolaShipperApp({
    super.key,
    this.localeController,
    this.onSubmitRegistration,
  });

  final LocaleController? localeController;
  final FirstRegistrationSubmitCallback? onSubmitRegistration;

  @override
  State<HamoolaShipperApp> createState() => _HamoolaShipperAppState();
}

class _HamoolaShipperAppState extends State<HamoolaShipperApp> {
  late final LocaleController _controller;
  late final bool _ownsController;
  late final GoRouter _router;

  @override
  void initState() {
    super.initState();
    _ownsController = widget.localeController == null;
    _controller = widget.localeController ?? LocaleController();
    _router = GoRouter(
      initialLocation: '/register',
      routes: <RouteBase>[
        GoRoute(
          path: '/register',
          builder: (BuildContext context, GoRouterState state) {
            return FirstRegistrationScreen(
              primaryIntent: PrimaryIntent.shipper,
              theme: shipperRegistrationTheme,
              headerTrailing: LanguageSwitcher(controller: _controller),
              onOpenTerms: () async {
                final approved = await context.push<bool>('/register/terms');
                return approved ?? false;
              },
              onNavigateToLogin: () => context.go('/login'),
              onSubmit: widget.onSubmitRegistration,
            );
          },
          routes: <RouteBase>[
            GoRoute(
              path: 'terms',
              builder: (BuildContext context, GoRouterState state) {
                return TermsConditionsScreen(
                  theme: shipperRegistrationTheme,
                  onAgree: () => context.pop(true),
                );
              },
            ),
          ],
        ),
        GoRoute(
          path: '/login',
          builder: (BuildContext context, GoRouterState state) {
            final authL10n = HamoolaAuthLocalizations.of(context);
            final appL10n = ShipperLocalizations.of(context);
            return Scaffold(
              backgroundColor: shipperRegistrationTheme.backgroundColor,
              body: SafeArea(
                child: Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      LanguageSwitcher(controller: _controller),
                      const SizedBox(height: 16),
                      Text(appL10n.shipperAppTitle),
                      Text(authL10n.authLoginTitle),
                      TextButton(
                        onPressed: () => context.go('/register'),
                        child: Text(authL10n.authRegisterTitle),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ],
    );
  }

  @override
  void dispose() {
    _router.dispose();
    if (_ownsController) {
      _controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _controller,
      builder: (BuildContext context, _) {
        return MaterialApp.router(
          debugShowCheckedModeBanner: false,
          locale: _controller.locale,
          supportedLocales: HamoolaLocaleCodes.supportedLocales,
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
            ShipperLocalizations.delegate,
            HamoolaAuthLocalizations.delegate,
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          routerConfig: _router,
        );
      },
    );
  }
}
