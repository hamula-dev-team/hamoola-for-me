import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/network/connectivity_service.dart';
import 'package:driver_app/core/router/app_router.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';
import 'package:driver_app/shared/widgets/connectivity_banner.dart';
import 'package:driver_app/shared/widgets/session_expired_reauth_sheet.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final localeController = LocaleController();
  final sessionController = DriverSessionController(
    languageCodeProvider: () => localeController.locale.languageCode,
    enforceAuthRedirect: true,
  );
  final connectivityService = ConnectivityService();

  await Future.wait<void>([
    sessionController.restoreSession(),
    connectivityService.start(),
  ]);

  runApp(
    DriverApp(
      localeController: localeController,
      sessionController: sessionController,
      connectivityService: connectivityService,
      ownsControllers: true,
    ),
  );
}

/// Root widget for Hamoula DriverApp.
class DriverApp extends StatefulWidget {
  const DriverApp({
    super.key,
    this.initialLocale = const Locale('ar'),
    this.initialLocation = '/login',
    this.localeController,
    this.sessionController,
    this.connectivityService,
    this.ownsControllers = false,
  });

  final Locale initialLocale;
  final String initialLocation;
  final LocaleController? localeController;
  final DriverSessionController? sessionController;
  final ConnectivityService? connectivityService;
  final bool ownsControllers;

  @override
  State<DriverApp> createState() => _DriverAppState();
}

class _DriverAppState extends State<DriverApp> with WidgetsBindingObserver {
  final GlobalKey<NavigatorState> _rootNavigatorKey =
      GlobalKey<NavigatorState>();

  late final LocaleController _localeController;
  late final DriverSessionController _sessionController;
  late final ConnectivityService _connectivityService;
  late final AuthHttpClient _authHttpClient;
  late final GoRouter _router;

  late final bool _ownsLocale;
  late final bool _ownsSession;
  late final bool _ownsConnectivity;
  bool _isReauthSheetOpen = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    _ownsLocale = widget.localeController == null;
    _ownsSession = widget.sessionController == null;
    _ownsConnectivity = widget.connectivityService == null;

    _localeController = widget.localeController ??
        LocaleController(initialLocale: widget.initialLocale);
    _sessionController = widget.sessionController ??
        DriverSessionController(
          languageCodeProvider: () => _localeController.locale.languageCode,
        );
    _connectivityService =
        widget.connectivityService ?? ConnectivityService();

    _authHttpClient = AuthHttpClient(
      tokenDelegate: _sessionController,
      languageCodeProvider: () => _localeController.locale.languageCode,
    );

    _router = createAppRouter(
      _localeController,
      _sessionController,
      initialLocation: widget.initialLocation,
      navigatorKey: _rootNavigatorKey,
    );

    _sessionController.addListener(_onSessionStateChanged);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(_connectivityService.refreshNow());
      if (!_connectivityService.isOffline) {
        unawaited(_sessionController.refreshIfExpiringOnResume());
      }
    }
  }

  void _onSessionStateChanged() {
    if (!mounted) return;
    if (_sessionController.authStatus == SessionAuthStatus.reauthRequired &&
        !_isReauthSheetOpen) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _openReauthSheet());
    }
  }

  Future<void> _openReauthSheet() async {
    if (!mounted ||
        _isReauthSheetOpen ||
        _sessionController.authStatus != SessionAuthStatus.reauthRequired) {
      return;
    }

    final navContext = _rootNavigatorKey.currentContext;
    if (navContext == null || !navContext.mounted) return;

    _isReauthSheetOpen = true;
    try {
      await showSessionExpiredReauthSheet(
        context: navContext,
        sessionController: _sessionController,
        onSignedOutNavigate: () => _router.go('/login'),
      );
    } finally {
      _isReauthSheetOpen = false;
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _sessionController.removeListener(_onSessionStateChanged);
    _authHttpClient.close();
    _router.dispose();
    if (_ownsSession || widget.ownsControllers) {
      _sessionController.dispose();
    }
    if (_ownsConnectivity || widget.ownsControllers) {
      _connectivityService.dispose();
    }
    if (_ownsLocale || widget.ownsControllers) {
      _localeController.dispose();
    }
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
          builder: (context, child) => Column(
            children: [
              ConnectivityBanner(connectivityService: _connectivityService),
              Expanded(child: child ?? const SizedBox.shrink()),
            ],
          ),
          routerConfig: _router,
        );
      },
    );
  }
}
