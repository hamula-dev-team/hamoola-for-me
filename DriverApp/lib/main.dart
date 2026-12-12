import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/router/app_router.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';

void main() {
  runApp(const DriverApp());
}

/// Root widget for Hamoula DriverApp.
class DriverApp extends StatefulWidget {
  const DriverApp({
    super.key,
    this.initialLocale = const Locale('ar'),
    this.initialLocation = '/login',
  });

  final Locale initialLocale;
  final String initialLocation;

  @override
  State<DriverApp> createState() => _DriverAppState();
}

class _DriverAppState extends State<DriverApp> {
  late final LocaleController _localeController;
  late final DriverSessionController _sessionController;
  late final GoRouter _router;

  @override
  void initState() {
    super.initState();
    _localeController = LocaleController(initialLocale: widget.initialLocale);
    _sessionController = DriverSessionController();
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
        final theme = DriverTheme.light();
        return MaterialApp.router(
          debugShowCheckedModeBanner: false,
          onGenerateTitle: (context) => AppLocalizations.of(context).appTitle,
          locale: _localeController.locale,
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const <LocalizationsDelegate<dynamic>>[
            AppLocalizations.delegate,
            ...GlobalMaterialLocalizations.delegates,
          ],
          theme: theme.copyWith(
            textTheme: theme.textTheme.apply(
              fontFamily: DriverTheme.fontFamily,
            ),
          ),
          routerConfig: _router,
        );
      },
    );
  }
}
