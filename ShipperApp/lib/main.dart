import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/router/app_router.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';

void main() {
  runApp(const ShipperApp());
}

/// Root widget for Hamoula ShipperApp.
class ShipperApp extends StatefulWidget {
  const ShipperApp({
    super.key,
    this.initialLocale = const Locale('ar'),
    this.initialLocation = '/login',
  });

  final Locale initialLocale;
  final String initialLocation;

  @override
  State<ShipperApp> createState() => _ShipperAppState();
}

class _ShipperAppState extends State<ShipperApp> {
  late final LocaleController _localeController;
  late final ShipperSessionController _sessionController;
  late final GoRouter _router;

  @override
  void initState() {
    super.initState();
    _localeController = LocaleController(initialLocale: widget.initialLocale);
    _sessionController = ShipperSessionController();
    _router = createAppRouter(
      _localeController,
      _sessionController,
      initialLocation: widget.initialLocation,
    );
  }

  @override
  void dispose() {
    _router.dispose();
    _sessionController.dispose();
    _localeController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _localeController,
      builder: (context, _) {
        return MaterialApp.router(
          debugShowCheckedModeBanner: false,
          onGenerateTitle: (context) => AppLocalizations.of(context).appTitle,
          locale: _localeController.locale,
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
            AppLocalizations.delegate,
            ...GlobalMaterialLocalizations.delegates,
          ],
          theme: ShipperTheme.light().copyWith(
            textTheme: ShipperTheme.light().textTheme.apply(
                  fontFamily: ShipperTheme.fontFamily,
                ),
          ),
          routerConfig: _router,
        );
      },
    );
  }
}
